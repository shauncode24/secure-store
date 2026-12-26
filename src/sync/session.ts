// What the two devices say to each other once connected: pairing, sending the vault to a new
// device, and syncing.
import type { PairedDevice } from '../model/types.ts';
import type { VaultRepository } from '../storage/repository.ts';
import type { Channel } from './channel.ts';
import { MESSAGES, SyncError } from './errors.ts';
import { hashSnapshot, mergeSnapshots, type MergeSummary } from './merge.ts';
import { parseSnapshot } from './snapshot.ts';

/** How long to wait for someone to compare the words and tap. */
const PERSON_MS = 2 * 60 * 1000;

export interface Identity {
  deviceId: string;
  /** What this device is, such as "laptop". */
  name: string;
  hasVault: boolean;
}

async function expect(channel: Channel, type: string, timeoutMs?: number) {
  const message = await channel.receive(timeoutMs);
  if (message.type !== type) throw new SyncError(MESSAGES.invalid);
  return message;
}

export async function exchangeHello(channel: Channel, me: Identity): Promise<Identity> {
  await channel.send({ type: 'hello', ...me });
  const { deviceId, name, hasVault } = await expect(channel, 'hello');
  if (
    typeof deviceId !== 'string' ||
    typeof name !== 'string' ||
    typeof hasVault !== 'boolean' ||
    deviceId === me.deviceId
  ) {
    throw new SyncError(MESSAGES.invalid);
  }
  if (!me.hasVault && !hasVault) {
    throw new SyncError('Neither device has a vault yet. Create one first.');
  }
  return { deviceId, name: name.slice(0, 40), hasVault };
}

/** Tells the other device whether the words matched, and waits for its answer. */
export async function confirmWords(channel: Channel, matched: boolean): Promise<void> {
  await channel.send({ type: matched ? 'confirmed' : 'rejected' });
  if (!matched) return;
  const { type } = await channel.receive(PERSON_MS);
  if (type !== 'confirmed') {
    throw new SyncError('The other device didn’t confirm the words, so nothing was paired.');
  }
}

/** Sends the vault, as backup file text, to a device that has none. */
export async function sendVault(channel: Channel, backup: string): Promise<void> {
  await channel.send({ type: 'vault', backup });
  await expect(channel, 'received');
}

export async function receiveVault(channel: Channel): Promise<string> {
  const { backup } = await expect(channel, 'vault');
  if (typeof backup !== 'string') throw new SyncError(MESSAGES.invalid);
  await channel.send({ type: 'received' });
  return backup;
}

/**
 * Exchanges records, merges on both sides, and saves only once both have got the same result.
 */
export async function syncVaults(
  channel: Channel,
  repo: VaultRepository,
  peer: PairedDevice,
): Promise<MergeSummary> {
  await channel.send({ type: 'hello', deviceId: repo.deviceId });
  const hello = await expect(channel, 'hello');
  if (hello.deviceId !== peer.id) throw new SyncError(MESSAGES.invalid);

  const mine = repo.snapshot();
  await channel.send({ type: 'snapshot', snapshot: mine });
  const theirs = parseSnapshot((await expect(channel, 'snapshot')).snapshot);

  const hash = await hashSnapshot(mergeSnapshots(mine, theirs));
  await channel.send({ type: 'hash', hash });
  if ((await expect(channel, 'hash')).hash !== hash) {
    throw new SyncError('Something didn’t match, so nothing was changed.');
  }

  const summary = await repo.applySync(theirs, hash, peer.id);
  await channel.send({ type: 'saved' });
  try {
    await expect(channel, 'saved');
  } catch {
    throw new SyncError(
      'Saved here, but the other device didn’t confirm that it saved. Sync again to be sure.',
    );
  }
  return summary;
}
