// Merges two vaults record by record. Used by both sync and backup import, so it must give the
// same result whichever way round the two sides are passed.
import type { DeletionMarker, ID } from '../model/types.ts';
import { canonicalJson, type Snapshot } from './snapshot.ts';

type Profile = Snapshot['profiles'][number];
type Section = Snapshot['sections'][number];
type Entry = Snapshot['entries'][number];
type Item = Profile | Section | Entry;

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The newer of two versions. `updatedBy` breaks ties, then the content itself. */
function newer<T extends Item>(a: T | undefined, b: T): T {
  if (!a) return b;
  const order =
    a.updatedAt - b.updatedAt ||
    compareText(a.updatedBy, b.updatedBy) ||
    compareText(canonicalJson(a), canonicalJson(b));
  return order >= 0 ? a : b;
}

function newerMarker(a: DeletionMarker | undefined, b: DeletionMarker): DeletionMarker {
  if (!a) return b;
  const order = a.deletedAt - b.deletedAt || compareText(a.updatedBy, b.updatedBy);
  return order >= 0 ? a : b;
}

/** A delete counts as an edit. On an exact tie, the delete wins. */
const deletes = (marker: DeletionMarker, record: Item) =>
  (marker.deletedAt - record.updatedAt || compareText(marker.updatedBy, record.updatedBy)) >= 0;

function latest<T extends Item>(a: T[], b: T[]): Map<ID, T> {
  const best = new Map<ID, T>();
  for (const record of [...a, ...b]) best.set(record.id, newer(best.get(record.id), record));
  return best;
}

const sorted = <T extends { id: ID }>(records: Iterable<T>) =>
  [...records].sort((a, b) => compareText(a.id, b.id));

export function mergeSnapshots(a: Snapshot, b: Snapshot): Snapshot {
  const markers = new Map<ID, DeletionMarker>();
  for (const marker of [...a.deletions, ...b.deletions]) {
    markers.set(marker.id, newerMarker(markers.get(marker.id), marker));
  }

  const all = {
    profiles: latest(a.profiles, b.profiles),
    sections: latest(a.sections, b.sections),
    entries: latest(a.entries, b.entries),
  };
  const alive = <T extends Item>(records: Map<ID, T>) =>
    new Map(
      [...records].filter(([id, record]) => {
        const marker = markers.get(id);
        return !marker || !deletes(marker, record);
      }),
    );
  const profiles = alive(all.profiles);
  const sections = alive(all.sections);
  const entries = alive(all.entries);

  // Something added on one device to a section or profile that the other one deleted would be
  // unreachable. The parent comes back instead, so that nothing is silently lost.
  const revive = <T extends Item>(live: Map<ID, T>, known: Map<ID, T>, id: ID) => {
    const record = known.get(id);
    const marker = markers.get(id);
    if (live.has(id) || !record || !marker) return;
    live.set(id, { ...record, updatedAt: marker.deletedAt + 1 });
  };
  for (const entry of entries.values()) revive(sections, all.sections, entry.sectionId);
  for (const section of sections.values()) revive(profiles, all.profiles, section.profileId);

  for (const id of [...profiles.keys(), ...sections.keys(), ...entries.keys()]) markers.delete(id);

  return {
    profiles: sorted(profiles.values()),
    sections: sorted(sections.values()),
    entries: sorted(entries.values()),
    deletions: sorted(markers.values()),
  };
}

export interface MergeSummary {
  added: number;
  updated: number;
  deleted: number;
}

const items = (s: Snapshot): Item[] => [...s.profiles, ...s.sections, ...s.entries];

/** What changed from `before` to `after`, counting profiles, sections and entries. */
export function summarize(before: Snapshot, after: Snapshot): MergeSummary {
  const old = new Map(items(before).map((r) => [r.id, canonicalJson(r)]));
  const summary = { added: 0, updated: 0, deleted: 0 };
  for (const record of items(after)) {
    const was = old.get(record.id);
    if (was === undefined) summary.added++;
    else if (was !== canonicalJson(record)) summary.updated++;
    old.delete(record.id);
  }
  summary.deleted = old.size;
  return summary;
}

export function summaryText({ added, updated, deleted }: MergeSummary): string {
  const parts = [
    updated > 0 && `${String(updated)} updated`,
    added > 0 && `${String(added)} added`,
    deleted > 0 && `${String(deleted)} deleted`,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(', ')}.` : 'Nothing had changed.';
}

/** Both sides of a sync compare this before either of them saves. */
export async function hashSnapshot(snapshot: Snapshot): Promise<string> {
  const ordered: Snapshot = {
    profiles: sorted(snapshot.profiles),
    sections: sorted(snapshot.sections),
    entries: sorted(snapshot.entries),
    deletions: sorted(snapshot.deletions),
  };
  const bytes = new TextEncoder().encode(canonicalJson(ordered));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
