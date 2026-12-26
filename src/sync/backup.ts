// The encrypted backup file: the vault header and the encrypted blob, as they are on disk. The
// same text is what a new device receives in "Set up from another device".
import { parseVaultHeader, unlockVault, type VaultHeader } from '../crypto/keys.ts';
import { openVaultBlob, type VaultBlob } from '../storage/blob.ts';
import { parseSnapshot, type Snapshot } from './snapshot.ts';

const FORMAT = 'secure-store-backup';
const FORMAT_VERSION = 1;

export interface VaultBundle {
  header: VaultHeader;
  blob: VaultBlob;
}

/** A bundle that was opened with its master password. */
export interface OpenedBackup {
  header: VaultHeader;
  vaultKey: CryptoKey;
  data: Snapshot;
}

export class InvalidBackupError extends Error {
  override name = 'InvalidBackupError';
  constructor() {
    super('That is not a Secure Store backup file.');
  }
}

export function serializeBackup({ header, blob }: VaultBundle): string {
  return JSON.stringify({ format: FORMAT, version: FORMAT_VERSION, header, blob });
}

/** Reads a backup without its password. Throws `InvalidBackupError` or `InvalidHeaderError`. */
export function parseBackup(text: string): VaultBundle {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new InvalidBackupError();
  }
  if (typeof raw !== 'object' || raw === null) throw new InvalidBackupError();
  const { format, version, header, blob } = raw as Record<string, unknown>;
  if (format !== FORMAT || version !== FORMAT_VERSION) throw new InvalidBackupError();
  const { id, v, iv, ct } = (blob ?? {}) as Record<string, unknown>;
  if (id !== 'vault' || v !== 1 || typeof iv !== 'string' || typeof ct !== 'string') {
    throw new InvalidBackupError();
  }
  return { header: parseVaultHeader(header), blob: { id, v, iv, ct } };
}

/** Throws `WrongPasswordError` or `DecryptionError` as well as what `parseBackup` throws. */
export async function openBackup(text: string, password: string): Promise<OpenedBackup> {
  const { header, blob } = parseBackup(text);
  const vaultKey = await unlockVault(header, password);
  // Paired devices are dropped here even if a file has them.
  const data = parseSnapshot(await openVaultBlob(vaultKey, blob));
  return { header, vaultKey, data };
}

export function backupFileName(date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return `secure-store-${day}.sstore`;
}
