import { describe, expect, it } from 'vitest';
import { hashSnapshot, mergeSnapshots, summarize, summaryText } from '../../src/sync/merge.ts';
import { InvalidSnapshotError, parseSnapshot, type Snapshot } from '../../src/sync/snapshot.ts';

const empty = (): Snapshot => ({ profiles: [], sections: [], entries: [], deletions: [] });

const profile = (id: string, updatedAt = 1, updatedBy = 'a') => ({
  id,
  name: id,
  colorToken: 'profile-1' as const,
  order: 0,
  createdAt: 1,
  updatedAt,
  updatedBy,
});
const section = (id: string, profileId = 'p', updatedAt = 1) => ({
  id,
  profileId,
  name: id,
  template: [],
  order: 0,
  createdAt: 1,
  updatedAt,
  updatedBy: 'a',
});
const entry = (id: string, updatedAt = 1, title = id, updatedBy = 'a') => ({
  id,
  profileId: 'p',
  sectionId: 's',
  title,
  fields: [],
  createdAt: 1,
  updatedAt,
  updatedBy,
});
const marker = (id: string, deletedAt: number, updatedBy = 'b') => ({ id, deletedAt, updatedBy });

const vault = (change: Partial<Snapshot> = {}): Snapshot => ({
  ...empty(),
  profiles: [profile('p')],
  sections: [section('s')],
  ...change,
});

/** Merges both ways round and checks that they agree. */
function merge(a: Snapshot, b: Snapshot): Snapshot {
  const merged = mergeSnapshots(a, b);
  expect(mergeSnapshots(b, a)).toEqual(merged);
  expect(mergeSnapshots(merged, merged)).toEqual(merged);
  expect(mergeSnapshots(merged, a)).toEqual(merged);
  expect(mergeSnapshots(merged, b)).toEqual(merged);
  return merged;
}

describe('mergeSnapshots', () => {
  it('keeps records that only one side has', () => {
    const merged = merge(vault({ entries: [entry('x')] }), vault({ entries: [entry('y')] }));
    expect(merged.entries.map((e) => e.id)).toEqual(['x', 'y']);
  });

  it('takes the newest copy', () => {
    const merged = merge(
      vault({ entries: [entry('x', 5, 'old')] }),
      vault({ entries: [entry('x', 9, 'new')] }),
    );
    expect(merged.entries).toEqual([entry('x', 9, 'new')]);
  });

  it('breaks a tie by device ID', () => {
    const merged = merge(
      vault({ entries: [entry('x', 5, 'from a', 'a')] }),
      vault({ entries: [entry('x', 5, 'from b', 'b')] }),
    );
    expect(merged.entries[0]?.title).toBe('from b');
  });

  it('carries a delete over', () => {
    const merged = merge(
      vault({ entries: [entry('x', 5)] }),
      vault({ deletions: [marker('x', 6)] }),
    );
    expect(merged.entries).toEqual([]);
    expect(merged.deletions).toEqual([marker('x', 6)]);
  });

  it('keeps an edit made after the delete, and drops the marker', () => {
    const merged = merge(
      vault({ entries: [entry('x', 7)] }),
      vault({ deletions: [marker('x', 6)] }),
    );
    expect(merged.entries).toEqual([entry('x', 7)]);
    expect(merged.deletions).toEqual([]);
  });

  it('lets the delete win an exact tie', () => {
    const merged = merge(
      vault({ entries: [entry('x', 6, 'x', 'a')] }),
      vault({ deletions: [marker('x', 6, 'a')] }),
    );
    expect(merged.entries).toEqual([]);
  });

  it('brings a deleted section and profile back for an entry added elsewhere', () => {
    const merged = merge(vault({ entries: [entry('x', 3)] }), {
      ...empty(),
      deletions: [marker('p', 10), marker('s', 10)],
    });
    expect(merged.entries.map((e) => e.id)).toEqual(['x']);
    expect(merged.sections).toEqual([{ ...section('s'), updatedAt: 11 }]);
    expect(merged.profiles).toEqual([{ ...profile('p'), updatedAt: 11 }]);
    expect(merged.deletions).toEqual([]);
  });

  it('leaves a deleted section deleted when its entries were deleted with it', () => {
    const merged = merge(vault({ entries: [entry('x', 3)] }), {
      ...empty(),
      profiles: [profile('p')],
      deletions: [marker('s', 10), marker('x', 10)],
    });
    expect(merged.sections).toEqual([]);
    expect(merged.entries).toEqual([]);
  });

  it('does not change its inputs', () => {
    const a = vault({ entries: [entry('x', 3)] });
    const b = { ...empty(), deletions: [marker('s', 10)] };
    const before = structuredClone({ a, b });
    mergeSnapshots(a, b);
    expect({ a, b }).toEqual(before);
  });
});

describe('summaries and hashes', () => {
  const before = vault({ entries: [entry('x'), entry('y')] });
  const after = vault({ entries: [entry('x', 2, 'renamed'), entry('z')] });

  it('counts what changed', () => {
    const summary = summarize(before, after);
    expect(summary).toEqual({ added: 1, updated: 1, deleted: 1 });
    expect(summaryText(summary)).toBe('1 updated, 1 added, 1 deleted.');
    expect(summaryText(summarize(before, before))).toBe('Nothing had changed.');
  });

  it('hashes equal data equally, whatever the order', async () => {
    const reordered = { ...before, entries: before.entries.toReversed() };
    expect(await hashSnapshot(reordered)).toBe(await hashSnapshot(before));
    expect(await hashSnapshot(after)).not.toBe(await hashSnapshot(before));
  });
});

describe('parseSnapshot', () => {
  it('accepts a vault, and drops anything else it carries', () => {
    expect(parseSnapshot({ ...vault(), pairedDevices: [{ id: 'z' }] })).toEqual(vault());
  });

  it.each([null, 'x', {}, { ...empty(), entries: [{ id: 'x' }] }, { ...empty(), profiles: {} }])(
    'refuses %j',
    (input) => {
      expect(() => parseSnapshot(input)).toThrow(InvalidSnapshotError);
    },
  );
});
