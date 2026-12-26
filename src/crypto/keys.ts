// The vault key: random, generated once, and only ever stored wrapped by the password's KEK.
import { IV_BYTES, type Sealed } from './aead.ts';
import { fromBase64, randomBytes, toBase64, utf8, type Bytes } from './encoding.ts';
import { InvalidHeaderError, isAuthFailure, WrongPasswordError } from './errors.ts';
import { createKdfParams, deriveKek, parseKdfParams, type KdfCost, type KdfParams } from './kdf.ts';

export const VAULT_VERSION = 1;

// A 32-byte key plus the 16-byte GCM tag.
const WRAPPED_KEY_BYTES = 48;

/** Everything needed to open a vault with its master password. Nothing in it is secret. */
export interface VaultHeader {
  id: 'vault';
  version: typeof VAULT_VERSION;
  kdf: KdfParams;
  wrappedVaultKey: Sealed;
  createdAt: number;
  /** Changes with the master password, so sync can tell which header is newer. */
  updatedAt: number;
}

export interface UnlockedVault {
  header: VaultHeader;
  /** Non-extractable: it can encrypt and decrypt, but its bytes cannot be read. */
  vaultKey: CryptoKey;
}

function wrapAlgorithm(iv: Bytes): AesGcmParams {
  const additionalData = utf8(JSON.stringify(['secure-store', 'vault-key', VAULT_VERSION]));
  return { name: 'AES-GCM', iv, additionalData };
}

async function wrapVaultKey(vaultKey: CryptoKey, kek: CryptoKey): Promise<Sealed> {
  const iv = randomBytes(IV_BYTES);
  const ct = await crypto.subtle.wrapKey('raw', vaultKey, kek, wrapAlgorithm(iv));
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}

function unwrapWithKek(wrapped: Sealed, kek: CryptoKey, extractable = false): Promise<CryptoKey> {
  return crypto.subtle.unwrapKey(
    'raw',
    fromBase64(wrapped.ct),
    kek,
    wrapAlgorithm(fromBase64(wrapped.iv)),
    'AES-GCM',
    extractable,
    ['encrypt', 'decrypt'],
  );
}

async function unwrapWithPassword(
  header: VaultHeader,
  password: string,
  extractable: boolean,
): Promise<CryptoKey> {
  // Checked here too, so a caller cannot skip it and run absurd KDF parameters.
  const { kdf, wrappedVaultKey } = parseVaultHeader(header);
  const kek = await deriveKek(password, kdf);
  try {
    return await unwrapWithKek(wrappedVaultKey, kek, extractable);
  } catch (error) {
    if (isAuthFailure(error)) throw new WrongPasswordError();
    throw error;
  }
}

/** Creates a vault key and a header that protects it with `password`. */
export async function createVault(password: string, cost?: KdfCost): Promise<UnlockedVault> {
  const kdf = createKdfParams(cost);
  const kek = await deriveKek(password, kdf);
  // Extractable only so that it can be wrapped. This handle is never returned.
  const exportable = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
  const wrappedVaultKey = await wrapVaultKey(exportable, kek);
  const now = Date.now();
  const header: VaultHeader = {
    id: 'vault',
    version: VAULT_VERSION,
    kdf,
    wrappedVaultKey,
    createdAt: now,
    updatedAt: now,
  };
  return { header, vaultKey: await unwrapWithKek(wrappedVaultKey, kek) };
}

/** Returns the vault key, or throws `WrongPasswordError`. */
export function unlockVault(header: VaultHeader, password: string): Promise<CryptoKey> {
  return unwrapWithPassword(header, password, false);
}

/**
 * Re-wraps the same vault key under a new password, with a new salt and the current KDF cost.
 * Stored records stay valid, because the vault key does not change.
 */
export async function changeMasterPassword(
  header: VaultHeader,
  currentPassword: string,
  newPassword: string,
  cost?: KdfCost,
): Promise<UnlockedVault> {
  const exportable = await unwrapWithPassword(header, currentPassword, true);
  const kdf = createKdfParams(cost);
  const kek = await deriveKek(newPassword, kdf);
  const wrappedVaultKey = await wrapVaultKey(exportable, kek);
  return {
    header: { ...header, kdf, wrappedVaultKey, updatedAt: Date.now() },
    vaultKey: await unwrapWithKek(wrappedVaultKey, kek),
  };
}

function decodedLength(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  try {
    return fromBase64(value).length;
  } catch {
    return null;
  }
}

/** Validates a header read from storage, a backup file or a sync, keeping only known fields. */
export function parseVaultHeader(input: unknown): VaultHeader {
  if (typeof input !== 'object' || input === null) {
    throw new InvalidHeaderError('The vault header is missing.');
  }
  const raw = input as Record<string, unknown>;
  const { id, version, createdAt, updatedAt } = raw;
  if (id !== 'vault') throw new InvalidHeaderError('This is not a vault header.');
  if (version !== VAULT_VERSION) {
    throw new InvalidHeaderError('This vault was made by a different version of the app.');
  }
  if (!Number.isSafeInteger(createdAt) || !Number.isSafeInteger(updatedAt)) {
    throw new InvalidHeaderError('Invalid vault header dates.');
  }

  const wrapped = (raw.wrappedVaultKey ?? {}) as Record<string, unknown>;
  const { iv, ct } = wrapped;
  if (decodedLength(iv) !== IV_BYTES || decodedLength(ct) !== WRAPPED_KEY_BYTES) {
    throw new InvalidHeaderError('Invalid wrapped vault key.');
  }

  return {
    id,
    version,
    kdf: parseKdfParams(raw.kdf),
    wrappedVaultKey: { iv: iv as string, ct: ct as string },
    createdAt: createdAt as number,
    updatedAt: updatedAt as number,
  };
}
