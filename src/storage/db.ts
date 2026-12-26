// IndexedDB: `meta` holds what is not secret, `vault` holds the encrypted blob.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { VaultHeader } from '../crypto/keys.ts';
import type { VaultBlob } from './blob.ts';
import { NoVaultError, VaultChangedError, VaultExistsError } from './errors.ts';

export const DB_NAME = 'secure-store';
const DB_VERSION = 1;

/** Kept apart from the header, which is copied to other devices and into backup files. */
export interface DeviceRecord {
  id: 'device';
  deviceId: string;
}

export interface SettingsRecord {
  id: 'settings';
  autoLockMinutes?: number;
  lastExportAt?: number;
}

interface Schema extends DBSchema {
  meta: { key: string; value: VaultHeader | DeviceRecord | SettingsRecord };
  vault: { key: string; value: VaultBlob };
}

export type VaultDb = IDBPDatabase<Schema>;

export function openVaultDb(name: string = DB_NAME): Promise<VaultDb> {
  return openDB<Schema>(name, DB_VERSION, {
    upgrade(db) {
      db.createObjectStore('meta', { keyPath: 'id' });
      db.createObjectStore('vault', { keyPath: 'id' });
    },
    // A newer version of the app in another tab needs this connection gone to upgrade.
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
    },
  });
}

export async function hasVault(db: VaultDb): Promise<boolean> {
  return (await db.count('vault', 'vault')) > 0;
}

export interface StoredVault {
  header: VaultHeader;
  device: DeviceRecord;
  blob: VaultBlob;
}

/** Writes a new vault in one transaction. Throws `VaultExistsError` rather than overwrite. */
export async function insertVault(db: VaultDb, stored: StoredVault): Promise<void> {
  const tx = db.transaction(['meta', 'vault'], 'readwrite');
  if ((await tx.objectStore('vault').count('vault')) > 0) {
    await tx.done;
    throw new VaultExistsError();
  }
  await Promise.all([
    tx.objectStore('meta').put(stored.header),
    tx.objectStore('meta').put(stored.device),
    tx.objectStore('vault').put(stored.blob),
    tx.done,
  ]);
}

export async function readVault(db: VaultDb): Promise<StoredVault> {
  const tx = db.transaction(['meta', 'vault']);
  const [header, device, blob] = await Promise.all([
    tx.objectStore('meta').get('vault'),
    tx.objectStore('meta').get('device'),
    tx.objectStore('vault').get('vault'),
    tx.done,
  ]);
  if (!header || !device || !blob) throw new NoVaultError();
  return { header: header as VaultHeader, device: device as DeviceRecord, blob };
}

/**
 * Saves a new blob, but only over the one with `previousIv`. The check and the write share a
 * transaction, so two tabs cannot silently overwrite each other's changes.
 */
export async function replaceBlob(db: VaultDb, previousIv: string, blob: VaultBlob): Promise<void> {
  const tx = db.transaction('vault', 'readwrite');
  const current = await tx.store.get('vault');
  if (current?.iv !== previousIv) {
    await tx.done;
    throw new VaultChangedError();
  }
  await Promise.all([tx.store.put(blob), tx.done]);
}

/** Swaps in another vault, header and all, over the one with `previousIv`. */
export async function replaceVault(
  db: VaultDb,
  previousIv: string,
  header: VaultHeader,
  blob: VaultBlob,
): Promise<void> {
  const tx = db.transaction(['meta', 'vault'], 'readwrite');
  const current = await tx.objectStore('vault').get('vault');
  if (current?.iv !== previousIv) {
    await tx.done;
    throw new VaultChangedError();
  }
  await Promise.all([
    tx.objectStore('meta').put(header),
    tx.objectStore('vault').put(blob),
    tx.done,
  ]);
}
