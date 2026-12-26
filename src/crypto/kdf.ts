// Turns the master password into the key-encryption key (KEK). See SECURITY.md, section 3.
import { argon2id } from 'hash-wasm';
import { fromBase64, randomBytes, toBase64, utf8, type Bytes } from './encoding.ts';
import { InvalidHeaderError } from './errors.ts';

/** How expensive the derivation is. Stored in the vault header so it can be raised later. */
export type KdfCost =
  | { alg: 'argon2id'; memKiB: number; iterations: number; parallelism: number }
  | { alg: 'pbkdf2-sha256'; iterations: number };

export type KdfParams = KdfCost & { salt: string };

export const ARGON2ID_COST = {
  alg: 'argon2id',
  memKiB: 64 * 1024,
  iterations: 3,
  parallelism: 1,
} as const satisfies KdfCost;

/** Fallback for devices where WebAssembly is unavailable (PLAN.md, decision D3). */
export const PBKDF2_COST = {
  alg: 'pbkdf2-sha256',
  iterations: 600_000,
} as const satisfies KdfCost;

const SALT_BYTES = 16;
const KEY_BYTES = 32;

// Headers can come from a backup file, so reject values that would freeze or crash the app.
const MAX_ARGON2_MEM_KIB = 1024 * 1024;
const MAX_ARGON2_ITERATIONS = 16;
const MAX_ARGON2_PARALLELISM = 4;
const MAX_PBKDF2_ITERATIONS = 10_000_000;

/** True if WebAssembly can compile. A CSP without 'wasm-unsafe-eval' also makes this false. */
export function isWasmAvailable(): boolean {
  try {
    // The smallest valid module: the "\0asm" magic number and version 1.
    new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]));
    return true;
  } catch {
    return false;
  }
}

/** The cost to use for a new vault or a new master password on this device. */
export function defaultKdfCost(): KdfCost {
  return isWasmAvailable() ? ARGON2ID_COST : PBKDF2_COST;
}

export function createKdfParams(cost: KdfCost = defaultKdfCost()): KdfParams {
  return { ...cost, salt: toBase64(randomBytes(SALT_BYTES)) };
}

function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

/** Validates KDF parameters read from untrusted JSON, keeping only the known fields. */
export function parseKdfParams(input: unknown): KdfParams {
  const invalid = () => new InvalidHeaderError('Invalid key derivation parameters.');
  if (typeof input !== 'object' || input === null) throw invalid();
  const raw = input as Record<string, unknown>;

  const { alg, salt, iterations } = raw;
  if (typeof salt !== 'string') throw invalid();
  let saltBytes: Bytes;
  try {
    saltBytes = fromBase64(salt);
  } catch {
    throw invalid();
  }
  if (saltBytes.length !== SALT_BYTES) throw invalid();

  if (alg === 'argon2id') {
    const { memKiB, parallelism } = raw;
    if (
      !isIntegerIn(parallelism, 1, MAX_ARGON2_PARALLELISM) ||
      !isIntegerIn(memKiB, 8 * parallelism, MAX_ARGON2_MEM_KIB) ||
      !isIntegerIn(iterations, 1, MAX_ARGON2_ITERATIONS)
    ) {
      throw invalid();
    }
    return { alg, memKiB, iterations, parallelism, salt };
  }
  if (alg === 'pbkdf2-sha256') {
    if (!isIntegerIn(iterations, 1, MAX_PBKDF2_ITERATIONS)) throw invalid();
    return { alg, iterations, salt };
  }
  throw new InvalidHeaderError('Unknown key derivation algorithm.');
}

/**
 * Derives the non-extractable AES-256-GCM key that wraps the vault key. It never falls back to
 * another algorithm: the parameters say which one this vault uses.
 */
export async function deriveKek(password: string, params: KdfParams): Promise<CryptoKey> {
  if (password === '') throw new RangeError('The master password must not be empty.');
  // iOS and Windows keyboards can encode the same accented character differently.
  const passwordBytes = utf8(password.normalize('NFC'));
  const salt = fromBase64(params.salt);
  const usages: KeyUsage[] = ['wrapKey', 'unwrapKey'];

  try {
    if (params.alg === 'pbkdf2-sha256') {
      const material = await crypto.subtle.importKey('raw', passwordBytes, 'PBKDF2', false, [
        'deriveKey',
      ]);
      return await crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: params.iterations },
        material,
        { name: 'AES-GCM', length: KEY_BYTES * 8 },
        false,
        usages,
      );
    }

    const hash = await argon2id({
      password: passwordBytes,
      salt,
      memorySize: params.memKiB,
      iterations: params.iterations,
      parallelism: params.parallelism,
      hashLength: KEY_BYTES,
      outputType: 'binary',
    });
    const raw = new Uint8Array(hash);
    hash.fill(0);
    try {
      return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, usages);
    } finally {
      raw.fill(0);
    }
  } finally {
    passwordBytes.fill(0);
  }
}
