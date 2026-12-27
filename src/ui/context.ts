import { createContext, useContext, useState } from 'react';
import type { AutoLockMinutes } from '../storage/settings.ts';
import type { VaultRepository } from '../storage/repository.ts';
import type { ID } from '../model/types.ts';

export type Route =
  | { screen: 'home' }
  | { screen: 'section'; sectionId: ID }
  | { screen: 'entry'; entryId: ID }
  | { screen: 'editor'; sectionId: ID; entryId?: ID }
  | { screen: 'search' }
  /** A desktop shows one part at a time; a phone shows both on one screen. */
  | { screen: 'settings'; part?: 'sync' | 'device' }
  | { screen: 'pair' };

export interface VaultContextValue {
  repo: VaultRepository;
  /** Changes after every write, so that screens read the vault again. */
  version: number;
  refresh: () => void;
  open: (route: Route) => void;
  back: () => void;
  /** Leaves the current screens for another, as the desktop sidebar and entry list do. */
  jump: (...routes: Route[]) => void;
  /** Locks, optionally saying why on the unlock screen. */
  lock: (reason?: string) => void;
  autoLock: AutoLockMinutes;
  setAutoLock: (minutes: AutoLockMinutes) => void;
  /** Gives idle auto-lock more time, while waiting for the other device. Returns the undo. */
  holdIdle: () => () => void;
  lastExportAt: number | undefined;
  markExported: () => void;
}

export const VaultContext = createContext<VaultContextValue | null>(null);

export function useVault(): VaultContextValue {
  const value = useContext(VaultContext);
  if (!value) throw new Error('useVault needs an unlocked vault.');
  return value;
}

/** Runs one change to the vault at a time, and reports what went wrong. */
export function useWrite() {
  const { repo, refresh, lock } = useVault();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function write(change: () => Promise<unknown>, then?: () => void): Promise<void> {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await change();
      then?.();
      refresh();
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : 'That could not be saved.';
      // The repository locks itself if another tab changed the vault.
      if (repo.isLocked) lock(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, write };
}
