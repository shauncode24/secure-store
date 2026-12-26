// This device's end of a relay room.
import { MESSAGES, SyncError } from './errors.ts';
import { createQueue } from './queue.ts';

const CLOSE_FULL = 4001;
const CLOSE_EXPIRED = 4002;

export interface Relay {
  /** Resolves once the other device is in the room. */
  ready(timeoutMessage: string): Promise<void>;
  send(message: string): void;
  receive(timeoutMs: number): Promise<string>;
  close(): void;
}

/** Cloudflare Access answers with a redirect to its login page once the sign-in has expired. */
async function signedOut(): Promise<boolean> {
  try {
    const response = await fetch('/api/relay/check', { redirect: 'manual', cache: 'no-store' });
    return response.type === 'opaqueredirect';
  } catch {
    return false;
  }
}

export function connectRelay(roomId: string, signal: AbortSignal): Relay {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(`${scheme}://${location.host}/api/relay/${roomId}`);
  const ready = createQueue<true>();
  const messages = createQueue<string>();
  let opened = false;
  let closing = false;

  const fail = (error: Error) => {
    ready.fail(error);
    messages.fail(error);
  };
  const close = () => {
    closing = true;
    socket.close();
  };

  socket.addEventListener('open', () => {
    opened = true;
  });
  socket.addEventListener('message', ({ data }) => {
    if (typeof data !== 'string') return;
    if (data === '{"relay":"ready"}') ready.push(true);
    else messages.push(data);
  });
  socket.addEventListener('close', ({ code }) => {
    if (closing) return;
    if (code === CLOSE_FULL) fail(new SyncError(MESSAGES.busy));
    else if (code === CLOSE_EXPIRED) fail(new SyncError('No answer in 2 minutes. Try again.'));
    else if (opened) fail(new SyncError(MESSAGES.relay));
    else {
      void signedOut().then((out) => {
        fail(new SyncError(out ? MESSAGES.signedOut : MESSAGES.relay));
      });
    }
  });
  signal.addEventListener('abort', () => {
    close();
    fail(new SyncError('Cancelled.'));
  });

  return {
    async ready(timeoutMessage) {
      await ready.next(125_000, timeoutMessage);
    },
    send(message) {
      socket.send(message);
    },
    receive: (timeoutMs) => messages.next(timeoutMs, MESSAGES.noConnection),
    close,
  };
}
