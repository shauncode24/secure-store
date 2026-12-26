/**
 * The key derived from the password could not unwrap the vault key. AES-GCM cannot tell a
 * wrong password apart from a tampered header, so this covers both.
 */
export class WrongPasswordError extends Error {
  override name = 'WrongPasswordError';
  constructor() {
    super('Wrong master password, or the vault header is damaged.');
  }
}

/** Ciphertext, IV or additional data do not match: the data was damaged or tampered with. */
export class DecryptionError extends Error {
  override name = 'DecryptionError';
  constructor() {
    super('Could not decrypt: the data is damaged or has been tampered with.');
  }
}

/** A vault header (from storage, a backup file or a sync) is not one this app can read. */
export class InvalidHeaderError extends Error {
  override name = 'InvalidHeaderError';
}

/** WebCrypto reports a failed authentication tag as an `OperationError`. */
export function isAuthFailure(error: unknown): boolean {
  return error instanceof Error && error.name === 'OperationError';
}
