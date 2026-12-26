// From a pairing key to an encrypted channel with the other device.
import { secureChannel, type Channel } from './channel.ts';
import { deriveSyncKeys } from './pairing.ts';
import { connectRelay } from './relayClient.ts';
import { connectPeers } from './rtc.ts';
import type { Role } from './signal.ts';

export interface Link {
  channel: Channel;
  close(): void;
}

export async function openLink(options: {
  pairingKey: string;
  role: Role;
  signal: AbortSignal;
  /** Shown if the other device never joins. */
  noPeerMessage: string;
  onPeer?: () => void;
}): Promise<Link> {
  const { pairingKey, role, signal, noPeerMessage, onPeer } = options;
  const { roomId, signalKey, dataKey } = await deriveSyncKeys(pairingKey);
  signal.throwIfAborted();
  const relay = connectRelay(roomId, signal);
  try {
    await relay.ready(noPeerMessage);
    onPeer?.();
    const pipe = await connectPeers({ relay, signalKey, role, signal });
    return {
      channel: secureChannel(pipe, dataKey, role),
      close: () => {
        pipe.close();
      },
    };
  } finally {
    // The relay has done its part once the devices are connected.
    relay.close();
  }
}
