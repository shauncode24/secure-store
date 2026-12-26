// AES-256-GCM. Every call to `encrypt` picks its own random IV: callers cannot supply one.
import { fromBase64, randomBytes, toBase64, utf8, type Bytes } from './encoding.ts';
import { DecryptionError, isAuthFailure } from './errors.ts';

export const IV_BYTES = 12;

/** An IV and ciphertext (with the GCM tag appended), both base64, ready to store as JSON. */
export interface Sealed {
  iv: string;
  ct: string;
}

export type RecordKind = 'vault' | 'profile' | 'section' | 'entry';

/**
 * Additional authenticated data for a stored record. It binds the ciphertext to its ID, kind
 * and format version, so records cannot be swapped or relabelled (SECURITY.md, section 3).
 */
export function recordAad(id: string, kind: RecordKind, version: number): Bytes {
  // A JSON array keeps the parts unambiguous, which plain concatenation would not.
  return utf8(JSON.stringify(['secure-store', 'record', version, kind, id]));
}

export async function encrypt(key: CryptoKey, plaintext: Bytes, aad: Bytes): Promise<Sealed> {
  const iv = randomBytes(IV_BYTES);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    plaintext,
  );
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}

/** Throws `DecryptionError` if anything does not match. It never returns partial data. */
export async function decrypt(key: CryptoKey, sealed: Sealed, aad: Bytes): Promise<Bytes> {
  let iv: Bytes;
  let ct: Bytes;
  try {
    iv = fromBase64(sealed.iv);
    ct = fromBase64(sealed.ct);
  } catch {
    throw new DecryptionError();
  }
  if (iv.length !== IV_BYTES) throw new DecryptionError();

  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      key,
      ct,
    );
    return new Uint8Array(plaintext);
  } catch (error) {
    if (isAuthFailure(error)) throw new DecryptionError();
    throw error;
  }
}
