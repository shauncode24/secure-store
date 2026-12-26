// Preferences of this device. They are not secret, so they sit in `meta`, outside the vault.
import type { SettingsRecord, VaultDb } from './db.ts';

export const AUTO_LOCK_MINUTES = [1, 5, 15] as const;
export type AutoLockMinutes = (typeof AUTO_LOCK_MINUTES)[number];
export const DEFAULT_AUTO_LOCK: AutoLockMinutes = 5;

async function readRecord(db: VaultDb): Promise<SettingsRecord> {
  const record = await db.get('meta', 'settings');
  return record?.id === 'settings' ? record : { id: 'settings' };
}

async function update(db: VaultDb, change: Partial<SettingsRecord>): Promise<void> {
  const tx = db.transaction('meta', 'readwrite');
  const record = await tx.store.get('settings');
  await Promise.all([tx.store.put({ ...record, ...change, id: 'settings' }), tx.done]);
}

export async function readAutoLock(db: VaultDb): Promise<AutoLockMinutes> {
  const { autoLockMinutes } = await readRecord(db);
  // Only the offered values: an edited record must not be able to switch auto-lock off.
  return AUTO_LOCK_MINUTES.find((m) => m === autoLockMinutes) ?? DEFAULT_AUTO_LOCK;
}

export const writeAutoLock = (db: VaultDb, autoLockMinutes: AutoLockMinutes) =>
  update(db, { autoLockMinutes });

export async function readLastExport(db: VaultDb): Promise<number | undefined> {
  return (await readRecord(db)).lastExportAt;
}

export const writeLastExport = (db: VaultDb, lastExportAt: number) => update(db, { lastExportAt });
