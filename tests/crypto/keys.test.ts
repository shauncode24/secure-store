import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, recordAad } from '../../src/crypto/aead.ts';
import { utf8 } from '../../src/crypto/encoding.ts';
import { InvalidHeaderError, WrongPasswordError } from '../../src/crypto/errors.ts';
import {
  changeMasterPassword,
  createVault,
  parseVaultHeader,
  unlockVault,
  type VaultHeader,
} from '../../src/crypto/keys.ts';
import { FAST_ARGON2, FAST_PBKDF2, tamper } from './helpers.ts';

const PASSWORD = 'correct horse battery staple';
const aad = recordAad('vault', 'vault', 1);
const secret = utf8('top secret');

/** What a header looks like after being saved and loaded again. */
const reload = (header: VaultHeader) => parseVaultHeader(JSON.parse(JSON.stringify(header)));

describe.each([
  ['argon2id', FAST_ARGON2],
  ['pbkdf2-sha256', FAST_PBKDF2],
])('vault key with %s', (_name, cost) => {
  it('unlocks with the password and decrypts earlier data', async () => {
    const { header, vaultKey } = await createVault(PASSWORD, cost);
    const sealed = await encrypt(vaultKey, secret, aad);
    const reopened = await unlockVault(reload(header), PASSWORD);
    expect(await decrypt(reopened, sealed, aad)).toEqual(secret);
  });

  it('refuses a wrong password', async () => {
    const { header } = await createVault(PASSWORD, cost);
    await expect(unlockVault(header, `${PASSWORD} `)).rejects.toThrow(WrongPasswordError);
  });
});

describe('createVault', () => {
  it('uses full-strength Argon2id by default', async () => {
    const { header } = await createVault(PASSWORD);
    expect(header.kdf).toMatchObject({ alg: 'argon2id', memKiB: 65536, iterations: 3 });
    await expect(unlockVault(header, PASSWORD)).resolves.toBeDefined();
  });

  it('only ever hands out non-extractable keys', async () => {
    const created = await createVault(PASSWORD, FAST_ARGON2);
    const unlocked = await unlockVault(created.header, PASSWORD);
    const changed = await changeMasterPassword(created.header, PASSWORD, 'new', FAST_ARGON2);
    for (const key of [created.vaultKey, unlocked, changed.vaultKey]) {
      expect(key.extractable).toBe(false);
      await expect(crypto.subtle.exportKey('raw', key)).rejects.toThrow();
    }
  });

  it('gives each vault its own key, salt and IV', async () => {
    const a = await createVault(PASSWORD, FAST_ARGON2);
    const b = await createVault(PASSWORD, FAST_ARGON2);
    expect(a.header.kdf.salt).not.toBe(b.header.kdf.salt);
    expect(a.header.wrappedVaultKey.iv).not.toBe(b.header.wrappedVaultKey.iv);
    const sealed = await encrypt(a.vaultKey, secret, aad);
    await expect(decrypt(b.vaultKey, sealed, aad)).rejects.toThrow();
  });

  it('keeps the password out of the header', async () => {
    const { header } = await createVault(PASSWORD, FAST_ARGON2);
    expect(JSON.stringify(header)).not.toContain('horse');
  });
});

describe('tampered header', () => {
  it('cannot be unlocked', async () => {
    const { header } = await createVault(PASSWORD, FAST_ARGON2);
    const { iv, ct } = header.wrappedVaultKey;
    const tampered: VaultHeader[] = [
      { ...header, wrappedVaultKey: { iv, ct: tamper(ct) } },
      { ...header, wrappedVaultKey: { iv: tamper(iv), ct } },
      { ...header, kdf: { ...header.kdf, salt: tamper(header.kdf.salt) } },
      { ...header, kdf: { ...header.kdf, ...FAST_ARGON2, iterations: 2 } },
    ];
    for (const bad of tampered) {
      await expect(unlockVault(bad, PASSWORD)).rejects.toThrow(WrongPasswordError);
    }
  });

  it('is rejected before deriving a key if the parameters are absurd', async () => {
    const { header } = await createVault(PASSWORD, FAST_ARGON2);
    const bad = { ...header, kdf: { ...header.kdf, ...FAST_ARGON2, memKiB: 2 ** 31 } };
    await expect(unlockVault(bad, PASSWORD)).rejects.toThrow(InvalidHeaderError);
  });
});

describe('changeMasterPassword', () => {
  it('keeps the vault key, so existing data still opens', async () => {
    const { header, vaultKey } = await createVault(PASSWORD, FAST_ARGON2);
    const sealed = await encrypt(vaultKey, secret, aad);

    const changed = await changeMasterPassword(header, PASSWORD, 'a new passphrase', FAST_ARGON2);
    const reopened = await unlockVault(reload(changed.header), 'a new passphrase');

    expect(await decrypt(reopened, sealed, aad)).toEqual(secret);
    expect(await decrypt(changed.vaultKey, sealed, aad)).toEqual(secret);
    await expect(unlockVault(changed.header, PASSWORD)).rejects.toThrow(WrongPasswordError);
  });

  it('uses a new salt and IV, and upgrades to the given cost', async () => {
    const { header } = await createVault(PASSWORD, FAST_PBKDF2);
    const changed = await changeMasterPassword(header, PASSWORD, 'new', FAST_ARGON2);
    expect(changed.header.kdf.alg).toBe('argon2id');
    expect(changed.header.kdf.salt).not.toBe(header.kdf.salt);
    expect(changed.header.wrappedVaultKey.iv).not.toBe(header.wrappedVaultKey.iv);
    expect(changed.header.createdAt).toBe(header.createdAt);
    expect(changed.header.updatedAt).toBeGreaterThanOrEqual(header.updatedAt);
  });

  it('refuses a wrong current password', async () => {
    const { header } = await createVault(PASSWORD, FAST_ARGON2);
    await expect(changeMasterPassword(header, 'nope', 'new', FAST_ARGON2)).rejects.toThrow(
      WrongPasswordError,
    );
  });
});

describe('parseVaultHeader', () => {
  it('rejects anything that is not a current vault header', async () => {
    const { header } = await createVault(PASSWORD, FAST_ARGON2);
    const bad: unknown[] = [
      null,
      'vault',
      {},
      { ...header, id: 'other' },
      { ...header, version: 2 },
      { ...header, createdAt: 'yesterday' },
      { ...header, wrappedVaultKey: undefined },
      { ...header, wrappedVaultKey: { ...header.wrappedVaultKey, ct: 'AAAA' } },
      { ...header, kdf: undefined },
    ];
    for (const input of bad) {
      expect(() => parseVaultHeader(input)).toThrow(InvalidHeaderError);
    }
  });
});
