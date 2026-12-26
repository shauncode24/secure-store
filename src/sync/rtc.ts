// A direct WebRTC data channel between the two devices, set up through the relay.
import { MESSAGES, SyncError } from './errors.ts';
import { keepLanCandidates } from './lan.ts';
import type { Pipe } from './channel.ts';
import { createQueue } from './queue.ts';
import type { Relay } from './relayClient.ts';
import { sealSignal, signalOpener, type Role } from './signal.ts';

const GATHER_MS = 3000;
const CONNECT_MS = 20_000;

/** Waits until the browser has listed its addresses, so that one message carries them all. */
function gathered(peer: RTCPeerConnection): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (peer.iceGatheringState === 'complete') resolve();
    };
    peer.addEventListener('icegatheringstatechange', check);
    setTimeout(resolve, GATHER_MS);
    check();
  });
}

async function describe(peer: RTCPeerConnection, description: RTCSessionDescriptionInit) {
  await peer.setLocalDescription(description);
  await gathered(peer);
  return keepLanCandidates(peer.localDescription?.sdp ?? '');
}

export async function connectPeers(options: {
  relay: Relay;
  signalKey: CryptoKey;
  role: Role;
  signal: AbortSignal;
}): Promise<Pipe> {
  const { relay, signalKey, role, signal } = options;
  // No STUN or TURN servers: only the local network can be used.
  const peer = new RTCPeerConnection({ iceServers: [] });
  // Negotiated, so both sides create the same channel and neither waits to be told of it.
  const channel = peer.createDataChannel('vault', { negotiated: true, id: 0 });
  const messages = createQueue<string>();
  const opened = createQueue<true>();

  const fail = (error: Error) => {
    messages.fail(error);
    opened.fail(error);
  };
  const close = () => {
    fail(new SyncError(MESSAGES.lost));
    // Lets the last message leave first.
    channel.close();
    setTimeout(() => {
      peer.close();
    }, 500);
  };

  channel.addEventListener('open', () => {
    opened.push(true);
  });
  channel.addEventListener('message', ({ data }) => {
    if (typeof data === 'string') messages.push(data);
  });
  channel.addEventListener('close', () => {
    messages.fail(new SyncError(MESSAGES.lost));
  });
  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed') fail(new SyncError(MESSAGES.noConnection));
  });
  signal.addEventListener('abort', close);

  try {
    const open = signalOpener(signalKey, role === 'offer' ? 'answer' : 'offer');
    if (role === 'offer') {
      const offer = await describe(peer, await peer.createOffer());
      relay.send(await sealSignal(signalKey, 'offer', offer));
      const sdp = await open(await relay.receive(CONNECT_MS));
      await peer.setRemoteDescription({ type: 'answer', sdp: keepLanCandidates(sdp) });
    } else {
      const sdp = await open(await relay.receive(CONNECT_MS));
      await peer.setRemoteDescription({ type: 'offer', sdp: keepLanCandidates(sdp) });
      const answer = await describe(peer, await peer.createAnswer());
      relay.send(await sealSignal(signalKey, 'answer', answer));
    }
    await opened.next(CONNECT_MS, MESSAGES.noConnection);
  } catch (error) {
    close();
    throw error;
  }

  return {
    send(data) {
      if (channel.readyState !== 'open') throw new SyncError(MESSAGES.lost);
      channel.send(data);
    },
    receive: (timeoutMs) => messages.next(timeoutMs, MESSAGES.lost),
    close,
  };
}
