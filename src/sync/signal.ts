// The connection-setup messages that pass through the relay, sealed with the signal key.
import { decrypt, encrypt } from '../crypto/aead.ts';
import { toBase64, randomBytes, utf8 } from '../crypto/encoding.ts';
import { MESSAGES, SyncError } from './errors.ts';

export type Role = 'offer' | 'answer';

export const MAX_AGE_MS = 2 * 60 * 1000;

interface Signal {
  type: Role;
  sdp: string;
  ts: number;
  nonce: string;
}

const aad = () => utf8(JSON.stringify(['secure-store', 'signal', 1]));

export async function sealSignal(key: CryptoKey, type: Role, sdp: string): Promise<string> {
  const signal: Signal = { type, sdp, ts: Date.now(), nonce: toBase64(randomBytes(12)) };
  return JSON.stringify(await encrypt(key, utf8(JSON.stringify(signal)), aad()));
}

/**
 * Opens signals of one type. It rejects anything too old or seen before, so the relay cannot
 * replay a message, and the other type, so it cannot send one back to its author.
 */
export function signalOpener(key: CryptoKey, expected: Role) {
  const seen = new Set<string>();
  return async (message: string): Promise<string> => {
    let signal: Signal;
    try {
      const sealed = JSON.parse(message) as { iv: string; ct: string };
      const plaintext = await decrypt(key, sealed, aad());
      signal = JSON.parse(new TextDecoder().decode(plaintext)) as Signal;
    } catch {
      throw new SyncError(MESSAGES.invalid);
    }
    const { type, sdp, ts, nonce } = signal;
    if (type !== expected || Math.abs(Date.now() - ts) > MAX_AGE_MS || seen.has(nonce)) {
      throw new SyncError(
        type === expected && !seen.has(nonce)
          ? 'The two devices’ clocks disagree. Check the date and time on both.'
          : MESSAGES.invalid,
      );
    }
    seen.add(nonce);
    return sdp;
  };
}
