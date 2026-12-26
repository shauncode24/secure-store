// Preferences of this device. They are not secret, so they sit in `meta`, outside the vault.
import type { VaultDb } from './db.ts';

export const AUTO_LOCK_MINUTES = [1, 5, 15] as const;
export type AutoLockMinutes = (typeof AUTO_LOCK_MINUTES)[number];
export const DEFAULT_AUTO_LOCK: AutoLockMinutes = 5;

export async function readAutoLock(db: VaultDb): Promise<AutoLockMinutes> {
  const record = await db.get('meta', 'settings');
  const stored = record && 'autoLockMinutes' in record ? record.autoLockMinutes : undefined;
  // Only the offered values: an edited record must not be able to switch auto-lock off.
  return AUTO_LOCK_MINUTES.find((m) => m === stored) ?? DEFAULT_AUTO_LOCK;
}

export async function writeAutoLock(db: VaultDb, autoLockMinutes: AutoLockMinutes): Promise<void> {
  await db.put('meta', { id: 'settings', autoLockMinutes });
}
