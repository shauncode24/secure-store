import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deriveSyncKeys,
  newPairingKey,
  qrText,
  readPairingCode,
  typedCode,
} from '../../src/sync/pairing.ts';
import { isLocalAddress, keepLanCandidates } from '../../src/sync/lan.ts';
import { MAX_AGE_MS, sealSignal, signalOpener } from '../../src/sync/signal.ts';
import { WORDS } from '../../src/sync/words.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('pairing code', () => {
  it('round-trips through the QR text and the typed form', () => {
    for (let i = 0; i < 50; i++) {
      const key = newPairingKey();
      expect(readPairingCode(qrText(key))).toBe(key);
      expect(readPairingCode(typedCode(key))).toBe(key);
      expect(readPairingCode(typedCode(key).toLowerCase().replaceAll(' ', '-'))).toBe(key);
    }
  });

  it('catches a mistyped character', () => {
    const code = typedCode(newPairingKey());
    const wrong = (code.startsWith('A') ? 'B' : 'A') + code.slice(1);
    expect(readPairingCode(wrong)).toBeNull();
    expect(readPairingCode(code.slice(0, -1))).toBeNull();
    expect(readPairingCode('https://example.com')).toBeNull();
  });
});

describe('sync keys', () => {
  it('are the same on both devices and differ between pairings', async () => {
    const key = newPairingKey();
    const [a, b, c] = await Promise.all([
      deriveSyncKeys(key),
      deriveSyncKeys(key),
      deriveSyncKeys(newPairingKey()),
    ]);
    expect(a.roomId).toMatch(/^[0-9a-f]{64}$/);
    expect(b.roomId).toBe(a.roomId);
    expect(c.roomId).not.toBe(a.roomId);
    expect(a.checkWords).toEqual(b.checkWords);
    expect(a.checkWords).toHaveLength(4);
    expect(a.signalKey.extractable).toBe(false);
  });

  it('has 256 different words', () => {
    expect(new Set(WORDS).size).toBe(256);
    expect(WORDS).toHaveLength(256);
  });
});

describe('signals', () => {
  const key = async () => (await deriveSyncKeys(newPairingKey())).signalKey;

  it('open once, with the right key and type', async () => {
    const signalKey = await key();
    const message = await sealSignal(signalKey, 'offer', 'v=0');
    expect(message).not.toContain('v=0');
    const open = signalOpener(signalKey, 'offer');
    expect(await open(message)).toBe('v=0');
    await expect(open(message)).rejects.toThrow();
    await expect(signalOpener(signalKey, 'answer')(message)).rejects.toThrow();
    await expect(signalOpener(await key(), 'offer')(message)).rejects.toThrow();
  });

  it('expire', async () => {
    const signalKey = await key();
    const message = await sealSignal(signalKey, 'offer', 'v=0');
    vi.useFakeTimers({ now: Date.now() + MAX_AGE_MS + 1000 });
    await expect(signalOpener(signalKey, 'offer')(message)).rejects.toThrow('clocks');
  });
});

describe('local network only', () => {
  it.each(['10.1.2.3', '192.168.0.9', '172.20.1.1', 'fe80::1', 'fd12::1', 'ab12-cd.local'])(
    'allows %s',
    (address) => {
      expect(isLocalAddress(address)).toBe(true);
    },
  );

  it.each(['8.8.8.8', '172.32.0.1', '100.64.0.1', '2405:201::1'])('refuses %s', (address) => {
    expect(isLocalAddress(address)).toBe(false);
  });

  it('strips other candidates from the description', () => {
    const line = (address: string, type: string) =>
      `a=candidate:1 1 udp 2122260223 ${address} 50000 typ ${type} generation 0`;
    const sdp = [
      'v=0',
      line('192.168.1.5', 'host'),
      line('203.0.113.7', 'host'),
      line('203.0.113.7', 'srflx'),
      line('10.0.0.1', 'relay'),
      '',
    ].join('\r\n');
    expect(keepLanCandidates(sdp)).toBe(['v=0', line('192.168.1.5', 'host'), ''].join('\r\n'));
  });
});
