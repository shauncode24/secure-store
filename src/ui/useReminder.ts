import { lastSync, overdueReminder } from '../state/reminder.ts';
import { useVault } from './context.ts';

/** The overdue sync or backup message, or null. A vault with no entries has nothing to lose yet. */
export function useReminder(): string | null {
  const { repo, lastExportAt } = useVault();
  if (!repo.listProfiles().some((p) => repo.listProfileEntries(p.id).length > 0)) return null;
  const paired = repo.listPairedDevices();
  return overdueReminder({
    createdAt: repo.createdAt,
    lastExportAt,
    paired: paired.length > 0,
    lastSyncAt: lastSync(paired),
  });
}
