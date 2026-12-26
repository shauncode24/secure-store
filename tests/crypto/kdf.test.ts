import { argon2id } from 'hash-wasm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromBase64, utf8 } from '../../src/crypto/encoding.ts';
import { InvalidHeaderError } from '../../src/crypto/errors.ts';
import {
  ARGON2ID_COST,
  createKdfParams,
  defaultKdfCost,
  deriveKek,
  isWasmAvailable,
  parseKdfParams,
  PBKDF2_COST,
  type KdfParams,
} from '../../src/crypto/kdf.ts';
import { FAST_ARGON2, FAST_PBKDF2 } from './helpers.ts';

/** Keys are non-extractable, so compare them by wrapping the same key with each. */
async function fingerprint(kek: CryptoKey): Promise<string> {
  const probe = await crypto.subtle.importKey('raw', new Uint8Array(32), 'AES-GCM', true, [
    'encrypt',
  ]);
  const wrapped = await crypto.subtle.wrapKey('raw', probe, kek, {
    name: 'AES-GCM',
    iv: new Uint8Array(12),
  });
  return Buffer.from(wrapped).toString('hex');
}

const derive = async (password: string, params: KdfParams) =>
  fingerprint(await deriveKek(password, params));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createKdfParams', () => {
  it('defaults to Argon2id with 64 MiB and 3 iterations', () => {
    expect(createKdfParams()).toMatchObject({
      alg: 'argon2id',
      memKiB: 65536,
      iterations: 3,
      parallelism: 1,
    });
  });

  it('uses a new 16-byte salt every time', () => {
    const salts = Array.from({ length: 50 }, () => createKdfParams().salt);
    expect(new Set(salts).size).toBe(50);
    expect(fromBase64(salts[0] ?? '')).toHaveLength(16);
  });

  it('falls back to PBKDF2 only when WebAssembly is unavailable', () => {
    expect(isWasmAvailable()).toBe(true);
    expect(defaultKdfCost()).toBe(ARGON2ID_COST);
    vi.stubGlobal('WebAssembly', undefined);
    expect(isWasmAvailable()).toBe(false);
    expect(defaultKdfCost()).toBe(PBKDF2_COST);
    expect(PBKDF2_COST.iterations).toBe(600_000);
  });
});

describe.each([
  ['argon2id', FAST_ARGON2],
  ['pbkdf2-sha256', FAST_PBKDF2],
])('deriveKek with %s', (_name, cost) => {
  const params = createKdfParams(cost);

  it('is repeatable for the same password and salt', async () => {
    expect(await derive('correct horse', params)).toBe(await derive('correct horse', params));
  });

  it('changes with the password and with the salt', async () => {
    const base = await derive('correct horse', params);
    expect(await derive('correct horsf', params)).not.toBe(base);
    expect(await derive('correct horse', createKdfParams(cost))).not.toBe(base);
  });

  it('returns a non-extractable key that can only wrap and unwrap', async () => {
    const kek = await deriveKek('pw', params);
    expect(kek.extractable).toBe(false);
    expect([...kek.usages].sort()).toEqual(['unwrapKey', 'wrapKey']);
  });

  it('treats composed and decomposed Unicode as the same password', async () => {
    expect(await derive('caf\u00e9', params)).toBe(await derive('cafe\u0301', params));
  });

  it('rejects an empty password', async () => {
    await expect(deriveKek('', params)).rejects.toThrow(RangeError);
  });
});

describe('default cost', () => {
  it('runs real Argon2id at full strength and matches hash-wasm directly', async () => {
    const params = createKdfParams(ARGON2ID_COST);
    const expected = await argon2id({
      password: utf8('correct horse'),
      salt: fromBase64(params.salt),
      memorySize: 65536,
      iterations: 3,
      parallelism: 1,
      hashLength: 32,
      outputType: 'binary',
    });
    const reference = await crypto.subtle.importKey(
      'raw',
      new Uint8Array(expected),
      'AES-GCM',
      false,
      ['wrapKey'],
    );
    expect(await derive('correct horse', params)).toBe(await fingerprint(reference));
  });
});

describe('parseKdfParams', () => {
  const good = createKdfParams(ARGON2ID_COST);

  it('accepts valid parameters and drops unknown fields', () => {
    expect(parseKdfParams({ ...good, extra: 1 })).toEqual(good);
    const pbkdf2 = createKdfParams(PBKDF2_COST);
    expect(parseKdfParams(pbkdf2)).toEqual(pbkdf2);
  });

  it.each([
    ['not an object', 'nope'],
    ['null', null],
    ['unknown algorithm', { ...good, alg: 'md5' }],
    ['missing salt', { ...good, salt: undefined }],
    ['short salt', { ...good, salt: 'AAAA' }],
    ['salt that is not base64', { ...good, salt: '!!!' }],
    ['huge memory', { ...good, memKiB: 2 ** 31 }],
    ['huge iterations', { ...good, iterations: 1000 }],
    ['fractional iterations', { ...good, iterations: 1.5 }],
    ['zero parallelism', { ...good, parallelism: 0 }],
    ['string memory', { ...good, memKiB: '65536' }],
  ])('rejects %s', (_name, input) => {
    expect(() => parseKdfParams(input)).toThrow(InvalidHeaderError);
  });
});
