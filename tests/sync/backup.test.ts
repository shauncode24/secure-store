import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { WrongPasswordError } from '../../src/crypto/errors.ts';
import { openVaultDb, type VaultDb } from '../../src/storage/db.ts';
import { SyncMismatchError, VaultExistsError } from '../../src/storage/errors.ts';
import { VaultRepository } from '../../src/storage/repository.ts';
import {
  readAutoLock,
  readLastExport,
  writeAutoLock,
  writeLastExport,
} from '../../src/storage/settings.ts';
import {
  backupFileName,
  InvalidBackupError,
  openBackup,
  parseBackup,
} from '../../src/sync/backup.ts';
import { hashSnapshot, mergeSnapshots } from '../../src/sync/merge.ts';
import { FAST_ARGON2 } from '../crypto/helpers.ts';

const PASSWORD = 'correct horse battery staple';
const PEER = {
  id: 'peer',
  name: 'iPhone',
  pairingKey: 'c2VjcmV0LXBhaXJpbmcta2V5',
  pairedAt: 1,
};

let db: VaultDb;
let repo: VaultRepository;
const newDb = () => openVaultDb(crypto.randomUUID());

beforeEach(async () => {
  db = await newDb();
  repo = await VaultRepository.create(db, PASSWORD, FAST_ARGON2);
});

async function seed(target = repo) {
  const profile = await target.putProfile({ name: 'Mum profile', colorToken: 'profile-2' });
  const section = await target.putSection({ profileId: profile.id, name: 'Emails', template: [] });
  const entry = await target.putEntry({ sectionId: section.id, title: 'Gmail', fields: [] });
  return { profile, section, entry };
}

describe('backup file', () => {
  it('holds no readable data and no pairing keys', async () => {
    await seed();
    await repo.addPairedDevice(PEER);
    const text = await repo.exportBackup();
    for (const secret of ['Mum profile', 'Gmail', PEER.pairingKey])
      expect(text).not.toContain(secret);
    const opened = await openBackup(text, PASSWORD);
    expect(opened.data).toEqual(repo.snapshot());
    expect('pairedDevices' in opened.data).toBe(false);
  });

  it('needs its own password', async () => {
    const text = await repo.exportBackup();
    await expect(openBackup(text, 'nope')).rejects.toThrow(WrongPasswordError);
  });

  it.each(['', 'not json', '{}', '{"format":"secure-store-backup","version":2}'])(
    'refuses %j',
    (text) => {
      expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    },
  );

  it('is named by date', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('secure-store-2026-01-05.sstore');
  });

  it('restores onto a new device with the same password', async () => {
    const { entry } = await seed();
    const opened = await openBackup(await repo.exportBackup(), PASSWORD);
    const other = await newDb();
    const restored = await VaultRepository.restore(other, opened, {
      deviceId: 'new-device',
      pairedDevices: [PEER],
    });
    expect(restored.getEntry(entry.id)).toEqual(entry);
    const reopened = await VaultRepository.unlock(other, PASSWORD);
    expect(reopened.deviceId).toBe('new-device');
    expect(reopened.listPairedDevices()).toEqual([PEER]);
    await expect(VaultRepository.restore(other, opened)).rejects.toThrow(VaultExistsError);
  });

  it('merges under this vault’s password', async () => {
    const other = await VaultRepository.create(await newDb(), 'their password', FAST_ARGON2);
    const theirs = await seed(other);
    const opened = await openBackup(await other.exportBackup(), 'their password');
    expect(await repo.merge(opened.data)).toEqual({ added: 3, updated: 0, deleted: 0 });
    const reopened = await VaultRepository.unlock(db, PASSWORD);
    expect(reopened.getEntry(theirs.entry.id)).toEqual(theirs.entry);
  });

  it('replaces the vault and its password, keeping the paired devices', async () => {
    const other = await VaultRepository.create(await newDb(), 'their password', FAST_ARGON2);
    const theirs = await seed(other);
    const mine = await seed();
    await repo.addPairedDevice(PEER);
    await repo.replaceWith(await openBackup(await other.exportBackup(), 'their password'));
    expect(repo.getEntry(mine.entry.id)).toBeUndefined();
    await expect(VaultRepository.unlock(db, PASSWORD)).rejects.toThrow(WrongPasswordError);
    const reopened = await VaultRepository.unlock(db, 'their password');
    expect(reopened.getEntry(theirs.entry.id)).toEqual(theirs.entry);
    expect(reopened.listPairedDevices()).toEqual([PEER]);
    expect(reopened.deviceId).toBe(repo.deviceId);
  });

  it('brings deleted records back on replace, so that a sync keeps them', async () => {
    const { entry } = await seed();
    const opened = await openBackup(await repo.exportBackup(), PASSWORD);
    await repo.deleteEntry(entry.id);
    const otherDevice = repo.snapshot(); // It has synced the delete.
    await repo.replaceWith(opened);
    const merged = mergeSnapshots(repo.snapshot(), otherDevice);
    expect(merged.entries.map((e) => e.id)).toEqual([entry.id]);
  });
});

describe('applySync', () => {
  it('saves only the agreed result, and notes the time', async () => {
    await repo.addPairedDevice(PEER);
    const other = await VaultRepository.create(await newDb(), 'pw', FAST_ARGON2);
    await seed(other);
    const incoming = other.snapshot();

    await expect(repo.applySync(incoming, 'wrong', PEER.id)).rejects.toThrow(SyncMismatchError);
    expect(repo.listProfiles()).toEqual([]);

    const hash = await hashSnapshot(mergeSnapshots(repo.snapshot(), incoming));
    await repo.applySync(incoming, hash, PEER.id);
    expect(repo.listProfiles()).toHaveLength(1);
    expect(repo.listPairedDevices()[0]?.lastSyncAt).toBeGreaterThan(0);
  });
});

describe('device settings', () => {
  it('keeps the auto-lock time and the export date side by side', async () => {
    await writeLastExport(db, 123);
    await writeAutoLock(db, 15);
    expect(await readAutoLock(db)).toBe(15);
    expect(await readLastExport(db)).toBe(123);
    await writeLastExport(db, 456);
    expect(await readAutoLock(db)).toBe(15);
  });

  it('keeps the choice of no time limit', async () => {
    await writeAutoLock(db, 0);
    expect(await readAutoLock(db)).toBe(0);
  });
});
