import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, recordAad } from '../../src/crypto/aead.ts';
import { fromBase64, randomBytes, toBase64, utf8 } from '../../src/crypto/encoding.ts';
import { DecryptionError } from '../../src/crypto/errors.ts';
import { tamper } from './helpers.ts';

const newKey = () =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

const aad = recordAad('id-1', 'entry', 1);
const plaintext = utf8('{"password":"hunter2 ✓"}');

describe('encrypt / decrypt', () => {
  it('round-trips', async () => {
    const key = await newKey();
    const sealed = await encrypt(key, plaintext, aad);
    expect(await decrypt(key, sealed, aad)).toEqual(plaintext);
  });

  it('round-trips empty and large data', async () => {
    const key = await newKey();
    const large = new Uint8Array(1_000_000);
    for (let i = 0; i < large.length; i += 65536) large.set(randomBytes(32), i);
    for (const data of [new Uint8Array(0), large]) {
      const sealed = await encrypt(key, data, aad);
      expect(Buffer.from(await decrypt(key, sealed, aad)).equals(data)).toBe(true);
    }
  });

  it('uses a fresh 96-bit IV for every write, even of identical data', async () => {
    const key = await newKey();
    const writes = await Promise.all(
      Array.from({ length: 200 }, () => encrypt(key, plaintext, aad)),
    );
    expect(new Set(writes.map((w) => w.iv)).size).toBe(writes.length);
    expect(new Set(writes.map((w) => w.ct)).size).toBe(writes.length);
    expect(fromBase64(writes[0]?.iv ?? '')).toHaveLength(12);
  });

  it('does not contain the plaintext', async () => {
    const sealed = await encrypt(await newKey(), plaintext, aad);
    expect(Buffer.from(sealed.ct, 'base64').toString('utf8')).not.toContain('hunter2');
  });

  it('fails with the wrong key', async () => {
    const sealed = await encrypt(await newKey(), plaintext, aad);
    await expect(decrypt(await newKey(), sealed, aad)).rejects.toThrow(DecryptionError);
  });

  it('fails if the ciphertext, tag or IV is tampered with', async () => {
    const key = await newKey();
    const sealed = await encrypt(key, plaintext, aad);
    const tampered = [
      { ...sealed, ct: tamper(sealed.ct, 0) },
      { ...sealed, ct: tamper(sealed.ct, -1) },
      { ...sealed, iv: tamper(sealed.iv) },
      { ...sealed, ct: toBase64(fromBase64(sealed.ct).subarray(0, -1)) },
      { ...sealed, ct: '' },
      { ...sealed, ct: 'not base64!' },
      { ...sealed, iv: toBase64(new Uint8Array(16)) },
    ];
    for (const bad of tampered) {
      await expect(decrypt(key, bad, aad)).rejects.toThrow(DecryptionError);
    }
  });

  it('fails if a record is moved to another ID, kind or version', async () => {
    const key = await newKey();
    const sealed = await encrypt(key, plaintext, aad);
    for (const other of [
      recordAad('id-2', 'entry', 1),
      recordAad('id-1', 'profile', 1),
      recordAad('id-1', 'entry', 2),
    ]) {
      await expect(decrypt(key, sealed, other)).rejects.toThrow(DecryptionError);
    }
  });
});
