// When to nag about syncing or exporting a backup (PLAN.md, F11).
export const OVERDUE_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export const daysSince = (then: number, now = Date.now()) =>
  Math.max(0, Math.floor((now - then) / DAY_MS));

export function ago(then: number, now = Date.now()): string {
  const days = daysSince(then, now);
  return days === 0 ? 'today' : days === 1 ? '1 day ago' : `${String(days)} days ago`;
}

/** The latest sync with any device. */
export function lastSync(devices: { lastSyncAt?: number }[]): number | undefined {
  const times = devices.flatMap((d) => d.lastSyncAt ?? []);
  return times.length > 0 ? Math.max(...times) : undefined;
}

export function overdueReminder(input: {
  /** Counts as the starting point for anything never done. */
  createdAt: number;
  lastExportAt: number | undefined;
  lastSyncAt: number | undefined;
  /** Sync is only due once a device is paired. */
  paired: boolean;
  now?: number;
}): string | null {
  const { createdAt, lastExportAt, lastSyncAt, paired, now = Date.now() } = input;
  const overdue = (then = createdAt) => daysSince(then, now) > OVERDUE_DAYS;
  if (paired && overdue(lastSyncAt)) {
    return lastSyncAt === undefined ? 'Not synced yet' : `Last sync: ${ago(lastSyncAt, now)}`;
  }
  if (overdue(lastExportAt)) {
    return lastExportAt === undefined
      ? 'No backup exported yet'
      : `Last export: ${ago(lastExportAt, now)}`;
  }
  return null;
}
