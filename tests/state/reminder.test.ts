import { describe, expect, it } from 'vitest';
import { ago, lastSync, overdueReminder } from '../../src/state/reminder.ts';

const DAY = 86_400_000;
const now = 100 * DAY;
const base = { createdAt: 0, lastExportAt: now, lastSyncAt: now, paired: true, now };

describe('reminder', () => {
  it('is quiet until something is more than 14 days old', () => {
    expect(overdueReminder(base)).toBeNull();
    expect(overdueReminder({ ...base, lastSyncAt: now - 14 * DAY })).toBeNull();
    expect(overdueReminder({ ...base, lastSyncAt: now - 16 * DAY })).toBe('Last sync: 16 days ago');
    expect(overdueReminder({ ...base, lastExportAt: now - 20 * DAY })).toBe(
      'Last export: 20 days ago',
    );
  });

  it('counts from the vault’s creation for what was never done', () => {
    expect(overdueReminder({ ...base, lastExportAt: undefined })).toBe('No backup exported yet');
    expect(overdueReminder({ ...base, createdAt: now - DAY, lastExportAt: undefined })).toBeNull();
  });

  it('does not ask for a sync with no paired device', () => {
    expect(overdueReminder({ ...base, paired: false, lastSyncAt: undefined })).toBeNull();
  });

  it('finds the latest sync, and words the age', () => {
    expect(lastSync([{ lastSyncAt: 5 }, {}, { lastSyncAt: 9 }])).toBe(9);
    expect(lastSync([{}])).toBeUndefined();
    expect([ago(now, now), ago(now - DAY, now), ago(now - 2 * DAY, now)]).toEqual([
      'today',
      '1 day ago',
      '2 days ago',
    ]);
  });
});
