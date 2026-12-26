// The part of a vault that travels between devices and into backups: every record and deletion
// marker. Paired devices are left out, because they belong to one device only.
import type { DeletionMarker, Entry, Profile, Section, VaultData } from '../model/types.ts';

export type Snapshot = Omit<VaultData, 'pairedDevices'>;

/** A snapshot from a file or another device is not one this app can read. */
export class InvalidSnapshotError extends Error {
  override name = 'InvalidSnapshotError';
  constructor() {
    super('That vault data is damaged, or was made by a different version of the app.');
  }
}

export function toSnapshot({ profiles, sections, entries, deletions }: VaultData): Snapshot {
  return { profiles, sections, entries, deletions };
}

type Kind = 'string' | 'number' | 'array';

function has(value: unknown, shape: Record<string, Kind>): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return Object.entries(shape).every(([key, kind]) =>
    kind === 'array' ? Array.isArray(record[key]) : typeof record[key] === kind,
  );
}

function list<T>(value: unknown, shape: Record<string, Kind>): T[] {
  if (!Array.isArray(value) || !value.every((item) => has(item, shape))) {
    throw new InvalidSnapshotError();
  }
  return value as T[];
}

const STAMPED = { id: 'string', updatedAt: 'number', updatedBy: 'string' } as const;

/** Checks the shape of data that came from outside this device's own vault. */
export function parseSnapshot(input: unknown): Snapshot {
  if (typeof input !== 'object' || input === null) throw new InvalidSnapshotError();
  const raw = input as Record<string, unknown>;
  return {
    profiles: list<Profile>(raw.profiles, { ...STAMPED, name: 'string', colorToken: 'string' }),
    sections: list<Section>(raw.sections, {
      ...STAMPED,
      name: 'string',
      profileId: 'string',
      template: 'array',
    }),
    entries: list<Entry>(raw.entries, {
      ...STAMPED,
      title: 'string',
      profileId: 'string',
      sectionId: 'string',
      fields: 'array',
    }),
    deletions: list<DeletionMarker>(raw.deletions, {
      id: 'string',
      deletedAt: 'number',
      updatedBy: 'string',
    }),
  };
}

/** JSON with object keys in a fixed order, so equal data always gives equal text. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => {
    if (typeof inner !== 'object' || inner === null || Array.isArray(inner)) return inner;
    const record = inner as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });
}
