// The whole vault as one encrypted blob. See ARCHITECTURE.md, section 4.
import { decrypt, encrypt, recordAad, type Sealed } from '../crypto/aead.ts';
import { utf8 } from '../crypto/encoding.ts';
import { DecryptionError } from '../crypto/errors.ts';
import type { VaultData } from '../model/types.ts';

/** The format of the plaintext inside the blob. */
export const BLOB_VERSION = 1;

export interface VaultBlob extends Sealed {
  id: 'vault';
  v: typeof BLOB_VERSION;
}

const aad = () => recordAad('vault', 'vault', BLOB_VERSION);

export function emptyVaultData(): VaultData {
  return { profiles: [], sections: [], entries: [], pairedDevices: [], deletions: [] };
}

export async function sealVault(key: CryptoKey, data: VaultData): Promise<VaultBlob> {
  const plaintext = utf8(JSON.stringify(data));
  try {
    return { id: 'vault', v: BLOB_VERSION, ...(await encrypt(key, plaintext, aad())) };
  } finally {
    plaintext.fill(0);
  }
}

/** Throws `DecryptionError` if the blob was damaged, tampered with or sealed with another key. */
export async function openVaultBlob(key: CryptoKey, blob: VaultBlob): Promise<VaultData> {
  // The AAD uses this app's version, so a relabelled `v` cannot change how the data is read.
  if ((blob.v as number) !== BLOB_VERSION) throw new DecryptionError();
  const plaintext = await decrypt(key, blob, aad());
  try {
    // Authenticated by AES-GCM, so only a holder of the vault key can have written it.
    return JSON.parse(new TextDecoder().decode(plaintext)) as VaultData;
  } finally {
    plaintext.fill(0);
  }
}
