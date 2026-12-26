// Encrypted messages over a data channel, on top of its own DTLS. Large ones are split up.
import { decrypt, encrypt } from '../crypto/aead.ts';
import { utf8 } from '../crypto/encoding.ts';
import { MESSAGES, SyncError } from './errors.ts';
import type { Role } from './signal.ts';

/** An ordered, reliable stream of short strings: the WebRTC data channel. */
export interface Pipe {
  send(data: string): void;
  receive(timeoutMs: number): Promise<string>;
  close(): void;
}

export interface Channel {
  send(message: object): Promise<void>;
  receive(timeoutMs?: number): Promise<Record<string, unknown>>;
}

export const CHUNK_CHARS = 16_000;
/** About 30 MB, far more than a household's vault. */
const MAX_CHUNKS = 2000;
const TIMEOUT_MS = 30_000;

export function secureChannel(pipe: Pipe, key: CryptoKey, role: Role): Channel {
  let sent = 0;
  let received = 0;
  const other: Role = role === 'offer' ? 'answer' : 'offer';
  // Binds each message to its sender and position, so none can be reflected or reordered.
  const aad = (from: Role, n: number) => utf8(JSON.stringify(['secure-store', 'data', from, n]));

  return {
    async send(message) {
      const n = sent++;
      const { iv, ct } = await encrypt(key, utf8(JSON.stringify(message)), aad(role, n));
      const text = `${iv}.${ct}`;
      const total = Math.ceil(text.length / CHUNK_CHARS);
      if (total > MAX_CHUNKS) throw new SyncError('This vault is too large to sync.');
      for (let i = 0; i < total; i++) {
        const chunk = text.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS);
        pipe.send(`${String(total - i - 1)}:${chunk}`);
      }
    },

    async receive(timeoutMs = TIMEOUT_MS) {
      let text = '';
      // Each frame says how many follow it.
      for (let remaining = 1, count = 0; remaining > 0; count++) {
        const frame = await pipe.receive(count === 0 ? timeoutMs : TIMEOUT_MS);
        const colon = frame.indexOf(':');
        remaining = Number(frame.slice(0, colon));
        if (colon < 1 || !Number.isInteger(remaining) || remaining + count >= MAX_CHUNKS) {
          throw new SyncError(MESSAGES.invalid);
        }
        text += frame.slice(colon + 1);
      }
      const [iv = '', ct = ''] = text.split('.');
      try {
        const plaintext = await decrypt(key, { iv, ct }, aad(other, received++));
        const message: unknown = JSON.parse(new TextDecoder().decode(plaintext));
        if (typeof message !== 'object' || message === null) throw new Error();
        return message as Record<string, unknown>;
      } catch {
        throw new SyncError(MESSAGES.invalid);
      }
    },
  };
}
