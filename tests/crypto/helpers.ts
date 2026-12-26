// Cheap KDF costs so the tests run quickly. Never use these in the app.
import type { KdfCost } from '../../src/crypto/kdf.ts';

export const FAST_ARGON2: KdfCost = {
  alg: 'argon2id',
  memKiB: 256,
  iterations: 1,
  parallelism: 1,
};

export const FAST_PBKDF2: KdfCost = { alg: 'pbkdf2-sha256', iterations: 1000 };

/** Flips one bit of a base64 value. */
export function tamper(base64: string, index = 0): string {
  const bytes = Buffer.from(base64, 'base64');
  const at = (index + bytes.length) % bytes.length;
  bytes.writeUInt8(bytes.readUInt8(at) ^ 1, at);
  return bytes.toString('base64');
}
