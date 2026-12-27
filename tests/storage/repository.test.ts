import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DecryptionError, WrongPasswordError } from '../../src/crypto/errors.ts';
import type { EntryField, FieldDef } from '../../src/model/types.ts';
import { hasVault, openVaultDb, readVault, type VaultDb } from '../../src/storage/db.ts';
import {
  InvalidInputError,
  NotFoundError,
  NoVaultError,
  VaultChangedError,
  VaultExistsError,
  VaultLockedError,
} from '../../src/storage/errors.ts';
import { VaultRepository } from '../../src/storage/repository.ts';
import { FAST_ARGON2, tamper } from '../crypto/helpers.ts';

const PASSWORD = 'correct horse battery staple';

const template: FieldDef[] = [
  { key: 'username', label: 'Email address', type: 'text', hidden: false },
  { key: 'password', label: 'Password', type: 'password', hidden: true },
];
const fields: EntryField[] = template.map((def) => ({ ...def, value: `secret-${def.key}` }));

let db: VaultDb;
let repo: VaultRepository;
let dbName: string;

beforeEach(async () => {
  dbName = crypto.randomUUID();
  db = await openVaultDb(dbName);
  repo = await VaultRepository.create(db, PASSWORD, FAST_ARGON2);
});

afterEach(() => {
  db.close();
  vi.restoreAllMocks();
});

const reopen = () => VaultRepository.unlock(db, PASSWORD);

async function seed() {
  const profile = await repo.putProfile({ name: 'Mum profile', colorToken: 'profile-2' });
  const section = await repo.putSection({ profileId: profile.id, name: 'Emails', template });
  const entry = await repo.putEntry({ sectionId: section.id, title: 'Gmail', fields });
  return { profile, section, entry };
}

describe('create and unlock', () => {
  it('starts empty, and keeps the same device ID', async () => {
    expect(repo.listProfiles()).toEqual([]);
    const reopened = await reopen();
    expect(reopened.listProfiles()).toEqual([]);
    expect(reopened.deviceId).toBe(repo.deviceId);
  });

  it('never overwrites an existing vault', async () => {
    const { entry } = await seed();
    await expect(VaultRepository.create(db, 'other', FAST_ARGON2)).rejects.toThrow(
      VaultExistsError,
    );
    expect((await reopen()).getEntry(entry.id)).toEqual(entry);
  });

  it('reports whether there is a vault', async () => {
    expect(await hasVault(db)).toBe(true);
    const empty = await openVaultDb(crypto.randomUUID());
    expect(await hasVault(empty)).toBe(false);
    await expect(VaultRepository.unlock(empty, PASSWORD)).rejects.toThrow(NoVaultError);
    empty.close();
  });

  it('refuses a wrong password', async () => {
    await expect(VaultRepository.unlock(db, 'nope')).rejects.toThrow(WrongPasswordError);
  });

  it('refuses a tampered blob', async () => {
    const { blob } = await readVault(db);
    await db.put('vault', { ...blob, ct: tamper(blob.ct) });
    await expect(reopen()).rejects.toThrow(DecryptionError);
  });
});

describe('records', () => {
  it('survive a reload', async () => {
    const { profile, section, entry } = await seed();
    const reopened = await reopen();
    expect(reopened.listProfiles()).toEqual([profile]);
    expect(reopened.listSections(profile.id)).toEqual([section]);
    expect(reopened.listEntries(section.id)).toEqual([entry]);
    expect(reopened.listProfileEntries(profile.id)).toEqual([entry]);
    expect(entry).toMatchObject({ profileId: profile.id, updatedBy: repo.deviceId });
  });

  it('are edited in place, keeping their ID, position and creation date', async () => {
    const { profile, entry } = await seed();
    const renamed = await repo.putProfile({
      id: profile.id,
      name: '  Mother ',
      colorToken: 'profile-3',
    });
    expect(renamed).toMatchObject({ id: profile.id, name: 'Mother', order: profile.order });
    expect(renamed.createdAt).toBe(profile.createdAt);
    expect(renamed.updatedAt).toBeGreaterThan(profile.updatedAt);
    expect(repo.listProfiles()).toEqual([renamed]);

    await repo.putEntry({ id: entry.id, sectionId: entry.sectionId, title: 'Work', fields });
    expect(repo.listEntries(entry.sectionId).map((e) => e.title)).toEqual(['Work']);
  });

  it('are always newer than the version they replace, even if the clock goes back', async () => {
    const { profile } = await seed();
    vi.spyOn(Date, 'now').mockReturnValue(profile.updatedAt - 60_000);
    const renamed = await repo.putProfile({ ...profile, name: 'Mother' });
    expect(renamed.updatedAt).toBe(profile.updatedAt + 1);
  });

  it('cannot be changed from outside', async () => {
    const { entry } = await seed();
    const copy = repo.getEntry(entry.id);
    if (copy) copy.title = 'changed';
    repo.listEntries(entry.sectionId).pop();

    const input = { sectionId: entry.sectionId, title: 'Second', fields: structuredClone(fields) };
    const saving = repo.putEntry(input);
    input.title = 'changed';
    const [first] = input.fields;
    if (first) first.value = 'changed';
    const second = await saving;

    expect(repo.getEntry(entry.id)).toEqual(entry);
    expect(second.title).toBe('Second');
    expect(second.fields).toEqual(fields);
  });

  it('reject bad input without saving', async () => {
    const { profile, section } = await seed();
    const other = await repo.putProfile({ name: 'Dad', colorToken: 'profile-1' });
    const before = await readVault(db);

    await expect(repo.putProfile({ name: '  ', colorToken: 'profile-1' })).rejects.toThrow(
      InvalidInputError,
    );
    await expect(
      repo.putSection({ id: section.id, profileId: other.id, name: 'x', template }),
    ).rejects.toThrow(InvalidInputError);
    await expect(repo.putSection({ profileId: 'gone', name: 'x', template })).rejects.toThrow(
      NotFoundError,
    );
    await expect(repo.putEntry({ sectionId: 'gone', title: 'x', fields })).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      repo.putProfile({ id: 'gone', name: 'x', colorToken: 'profile-1' }),
    ).rejects.toThrow(NotFoundError);

    expect(await readVault(db)).toEqual(before);
    expect(repo.getSection(section.id)?.profileId).toBe(profile.id);
  });

  it('reorder sections within their own profile', async () => {
    const { profile, section } = await seed();
    const other = await repo.putProfile({ name: 'Dad', colorToken: 'profile-1' });
    const foreign = await repo.putSection({ profileId: other.id, name: 'Other', template });
    const banking = await repo.putSection({ profileId: profile.id, name: 'Banking', template });
    const names = () => repo.listSections(profile.id).map((s) => s.name);

    await repo.moveSection(banking.id, 'up');
    expect(names()).toEqual(['Banking', 'Emails']);
    await repo.moveSection(banking.id, 'up');
    expect(names()).toEqual(['Banking', 'Emails']);
    await repo.moveSection(banking.id, 'down');
    expect(names()).toEqual(['Emails', 'Banking']);
    expect(repo.getSection(section.id)?.order).toBe(0);
    expect(repo.getSection(foreign.id)).toEqual(foreign);
  });
});

describe('delete', () => {
  it('leaves a marker with no content', async () => {
    const { entry } = await seed();
    await repo.deleteEntry(entry.id);
    expect(repo.getEntry(entry.id)).toBeUndefined();

    const reopened = await reopen();
    expect(reopened.listEntries(entry.sectionId)).toEqual([]);
    await expect(reopened.deleteEntry(entry.id)).rejects.toThrow(NotFoundError);
  });

  it.each(['profile', 'section'] as const)('of a %s takes its contents with it', async (kind) => {
    const { profile, section, entry } = await seed();
    const keep = await repo.putProfile({ name: 'Dad', colorToken: 'profile-1' });
    const kept = await repo.putSection({ profileId: keep.id, name: 'Kept', template });

    if (kind === 'profile') await repo.deleteProfile(profile.id);
    else await repo.deleteSection(section.id);

    expect(repo.getSection(section.id)).toBeUndefined();
    expect(repo.getEntry(entry.id)).toBeUndefined();
    expect(repo.getProfile(profile.id) === undefined).toBe(kind === 'profile');
    expect(repo.getSection(kept.id)).toEqual(kept);
  });

  it('records when and by which device, newer than the deleted record', async () => {
    const { profile, section, entry } = await seed();
    await repo.deleteProfile(profile.id);

    const { openVaultBlob } = await import('../../src/storage/blob.ts');
    const { unlockVault } = await import('../../src/crypto/keys.ts');
    const { header, blob } = await readVault(db);
    const data = await openVaultBlob(await unlockVault(header, PASSWORD), blob);

    expect(data.deletions.map((d) => d.id).sort()).toEqual(
      [profile.id, section.id, entry.id].sort(),
    );
    for (const marker of data.deletions) {
      expect(Object.keys(marker).sort()).toEqual(['deletedAt', 'id', 'updatedBy']);
      expect(marker.updatedBy).toBe(repo.deviceId);
    }
    expect(data.deletions.find((d) => d.id === entry.id)?.deletedAt).toBeGreaterThan(
      entry.updatedAt,
    );
  });
});

describe('on disk', () => {
  it('nothing about the contents is readable', async () => {
    await seed();
    const everything = JSON.stringify([await db.getAll('meta'), await db.getAll('vault')]);
    for (const text of ['Mum profile', 'Emails', 'Gmail', 'secret-', 'Email address', 'profiles']) {
      expect(everything).not.toContain(text);
    }
    expect(await db.count('vault')).toBe(1);
  });

  it('every save uses a fresh IV', async () => {
    const ivs = new Set([(await readVault(db)).blob.iv]);
    for (const name of ['a', 'b', 'c']) {
      await repo.putProfile({ name, colorToken: 'profile-1' });
      ivs.add((await readVault(db)).blob.iv);
    }
    expect(ivs.size).toBe(4);
  });

  it('a failed save changes neither memory nor disk, and later saves still work', async () => {
    const { profile } = await seed();
    const before = await readVault(db);
    vi.spyOn(crypto.subtle, 'encrypt').mockRejectedValueOnce(new Error('boom'));

    await expect(repo.putProfile({ name: 'Dad', colorToken: 'profile-1' })).rejects.toThrow('boom');
    expect(repo.listProfiles()).toEqual([profile]);
    expect(await readVault(db)).toEqual(before);

    await repo.putProfile({ name: 'Kids', colorToken: 'profile-4' });
    expect((await reopen()).listProfiles().map((p) => p.name)).toEqual(['Mum profile', 'Kids']);
  });

  it('keeps every write when many are made at once', async () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    await Promise.all(names.map((name) => repo.putProfile({ name, colorToken: 'profile-1' })));
    expect((await reopen()).listProfiles().map((p) => p.name)).toEqual(names);
  });

  it('does not let a stale tab overwrite newer changes', async () => {
    const other = await openVaultDb(dbName);
    const stale = await VaultRepository.unlock(other, PASSWORD);
    const { profile } = await seed();

    await expect(stale.putProfile({ name: 'Dad', colorToken: 'profile-1' })).rejects.toThrow(
      VaultChangedError,
    );
    expect(stale.isLocked).toBe(true);
    expect((await reopen()).listProfiles()).toEqual([profile]);
    other.close();
  });
});

describe('lock', () => {
  it('refuses all reads and writes afterwards', async () => {
    const { profile, entry } = await seed();
    repo.lock();
    expect(repo.isLocked).toBe(true);
    expect(() => repo.listProfiles()).toThrow(VaultLockedError);
    expect(() => repo.getEntry(entry.id)).toThrow(VaultLockedError);
    await expect(repo.deleteProfile(profile.id)).rejects.toThrow(VaultLockedError);
  });

  it('still finishes saves that had already started', async () => {
    const saving = repo.putProfile({ name: 'Mum profile', colorToken: 'profile-2' });
    repo.lock();
    await saving;
    expect((await reopen()).listProfiles().map((p) => p.name)).toEqual(['Mum profile']);
  });
});
