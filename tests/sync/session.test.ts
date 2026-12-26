import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openVaultDb } from '../../src/storage/db.ts';
import { VaultRepository } from '../../src/storage/repository.ts';
import { openBackup } from '../../src/sync/backup.ts';
import { CHUNK_CHARS, secureChannel, type Pipe } from '../../src/sync/channel.ts';
import { deriveSyncKeys, newPairingKey } from '../../src/sync/pairing.ts';
import { createQueue } from '../../src/sync/queue.ts';
import {
  confirmWords,
  exchangeHello,
  receiveVault,
  sendVault,
  syncVaults,
} from '../../src/sync/session.ts';
import { FAST_ARGON2 } from '../crypto/helpers.ts';

/** Two ends of an in-memory data channel. */
function pipes() {
  const toA = createQueue<string>();
  const toB = createQueue<string>();
  const sent: string[] = [];
  const end = (inbox: typeof toA, outbox: typeof toA): Pipe => ({
    send(data) {
      sent.push(data);
      outbox.push(data);
    },
    receive: (timeoutMs) => inbox.next(timeoutMs),
    close() {
      outbox.fail(new Error('closed'));
    },
  });
  return { a: end(toA, toB), b: end(toB, toA), sent };
}

async function channels(keyA = newPairingKey(), keyB = keyA) {
  const ends = pipes();
  return {
    ...ends,
    one: secureChannel(ends.a, (await deriveSyncKeys(keyA)).dataKey, 'offer'),
    two: secureChannel(ends.b, (await deriveSyncKeys(keyB)).dataKey, 'answer'),
  };
}

const newVault = async () =>
  VaultRepository.create(await openVaultDb(crypto.randomUUID()), 'password', FAST_ARGON2);

const paired = (other: VaultRepository) => ({
  id: other.deviceId,
  name: 'laptop',
  pairingKey: newPairingKey(),
  pairedAt: 1,
});

async function add(repo: VaultRepository, sectionId: string, title: string) {
  return repo.putEntry({ sectionId, title, fields: [] });
}

describe('secure channel', () => {
  it('splits large messages, and shows nothing of them', async () => {
    const { one, two, sent } = await channels();
    const message = { secret: 'hunter2'.repeat(10_000) };
    await one.send(message);
    expect(await two.receive()).toEqual(message);
    expect(sent.length).toBeGreaterThan(1);
    expect(Math.max(...sent.map((s) => s.length))).toBeLessThan(CHUNK_CHARS + 10);
    expect(sent.join('')).not.toContain('hunter2');
  });

  it('refuses another key', async () => {
    const { one, two } = await channels(newPairingKey(), newPairingKey());
    await one.send({ a: 1 });
    await expect(two.receive()).rejects.toThrow('unexpected');
  });

  it('refuses a replayed message', async () => {
    const { one, two, a, sent } = await channels();
    await one.send({ a: 1 });
    await two.receive();
    a.send(sent[0] ?? '');
    await expect(two.receive()).rejects.toThrow('unexpected');
  });
});

describe('pairing a new device', () => {
  it('hands over the vault once both confirm', async () => {
    const repo = await newVault();
    await repo.putProfile({ name: 'Dad', colorToken: 'profile-3' });
    const { one, two } = await channels();
    const [seenByOld, seenByNew] = await Promise.all([
      exchangeHello(one, { deviceId: repo.deviceId, name: 'iPhone', hasVault: true }),
      exchangeHello(two, { deviceId: 'new', name: 'laptop', hasVault: false }),
    ]);
    expect([seenByOld.hasVault, seenByNew.hasVault]).toEqual([false, true]);
    await Promise.all([confirmWords(one, true), confirmWords(two, true)]);
    const [, text] = await Promise.all([
      sendVault(one, await repo.exportBackup()),
      receiveVault(two),
    ]);
    expect((await openBackup(text, 'password')).data.profiles[0]?.name).toBe('Dad');
  });

  it('stops if either says the words differ', async () => {
    const { one, two } = await channels();
    await expect(Promise.all([confirmWords(one, true), confirmWords(two, false)])).rejects.toThrow(
      'nothing was paired',
    );
  });
});

describe('syncVaults', () => {
  it('leaves both devices identical, with deletes carried over', async () => {
    const phone = await newVault();
    const laptop = await newVault();
    const profile = await phone.putProfile({ name: 'Mum', colorToken: 'profile-2' });
    const section = await phone.putSection({ profileId: profile.id, name: 'Emails', template: [] });
    const first = await add(phone, section.id, 'first');
    const second = await add(phone, section.id, 'second');
    await laptop.merge(phone.snapshot());

    // Different changes on each, and one delete on each.
    await add(phone, section.id, 'from phone');
    await phone.deleteEntry(first.id);
    await add(laptop, section.id, 'from laptop');
    await laptop.deleteEntry(second.id);

    const phonePeer = paired(laptop);
    const laptopPeer = paired(phone);
    await phone.addPairedDevice(phonePeer);
    await laptop.addPairedDevice(laptopPeer);

    const { one, two } = await channels();
    const [onPhone, onLaptop] = await Promise.all([
      syncVaults(one, phone, phonePeer),
      syncVaults(two, laptop, laptopPeer),
    ]);

    expect(onPhone).toEqual({ added: 1, updated: 0, deleted: 1 });
    expect(onLaptop).toEqual({ added: 1, updated: 0, deleted: 1 });
    expect(phone.snapshot()).toEqual(laptop.snapshot());
    expect(phone.listEntries(section.id).map((e) => e.title)).toEqual([
      'from laptop',
      'from phone',
    ]);
    // Pairing records stay on their own device.
    expect(phone.listPairedDevices().map((d) => d.id)).toEqual([laptop.deviceId]);
    expect(phone.listPairedDevices()[0]?.lastSyncAt).toBeGreaterThan(0);
  });

  it('changes nothing if the connection drops before both agree', async () => {
    const phone = await newVault();
    const laptop = await newVault();
    await laptop.putProfile({ name: 'Kids', colorToken: 'profile-4' });
    const { one, two, b } = await channels();
    const peer = paired(laptop);
    const running = syncVaults(one, phone, peer);
    await two.send({ type: 'hello', deviceId: laptop.deviceId });
    await two.send({ type: 'snapshot', snapshot: laptop.snapshot() });
    b.close();
    await expect(running).rejects.toThrow();
    expect(phone.listProfiles()).toEqual([]);
  });

  it('refuses a device that is not the paired one', async () => {
    const phone = await newVault();
    const laptop = await newVault();
    const { one, two } = await channels();
    await two.send({ type: 'hello', deviceId: 'someone-else' });
    await expect(syncVaults(one, phone, paired(laptop))).rejects.toThrow('unexpected');
  });
});
