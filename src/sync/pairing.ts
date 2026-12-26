// The pairing key: how it is shown to the other device, and the keys derived from it
// (SECURITY.md, section 3).
import { fromBase64, randomBytes, toBase64, utf8, type Bytes } from '../crypto/encoding.ts';
import { WORDS } from './words.ts';

export const PAIRING_KEY_BYTES = 32;
const CHECKSUM_BYTES = 2;

export const newPairingKey = (): string => toBase64(randomBytes(PAIRING_KEY_BYTES));

// Crockford's base32: no I, L, O or U, so a code is hard to mistype.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const QR_PREFIX = 'SSTORE1:';

/** CRC-16, to tell a typing mistake apart from a failed connection. It protects nothing else. */
function checksum(bytes: Uint8Array): Bytes {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    }
  }
  return new Uint8Array([crc >> 8, crc & 0xff]);
}

function toBase32(bytes: Uint8Array): string {
  let value = 0;
  let bits = 0;
  let out = '';
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xfff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET.charAt((value >> bits) & 31);
    }
  }
  if (bits > 0) out += ALPHABET.charAt((value << (5 - bits)) & 31);
  return out;
}

function fromBase32(text: string): Bytes {
  let value = 0;
  let bits = 0;
  const out: number[] = [];
  for (const char of text) {
    value = ((value << 5) | ALPHABET.indexOf(char)) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

const CODE_LENGTH = Math.ceil(((PAIRING_KEY_BYTES + CHECKSUM_BYTES) * 8) / 5);

function code(pairingKey: string): string {
  const key = fromBase64(pairingKey);
  return toBase32(new Uint8Array([...key, ...checksum(key)]));
}

/** The text in the QR code. All capitals, so that the code stays small. */
export const qrText = (pairingKey: string) => QR_PREFIX + code(pairingKey);

/** The same as a code to type, in groups of five. */
export const typedCode = (pairingKey: string) =>
  (code(pairingKey).match(/.{1,5}/g) ?? []).join(' ');

/** Reads a scanned or typed code. Returns the pairing key, or null if it is not one. */
export function readPairingCode(input: string): string | null {
  let text = input.trim().toUpperCase();
  if (text.startsWith(QR_PREFIX)) text = text.slice(QR_PREFIX.length);
  text = text.replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (text.length !== CODE_LENGTH || !/^[0-9A-HJKMNP-TV-Z]+$/.test(text)) return null;
  const bytes = fromBase32(text);
  const key = bytes.slice(0, PAIRING_KEY_BYTES);
  const expected = checksum(key);
  const matches = expected.every((byte, i) => bytes[PAIRING_KEY_BYTES + i] === byte);
  // Re-encoding also rejects stray bits in the last character.
  return matches && code(toBase64(key)) === text ? toBase64(key) : null;
}

export interface SyncKeys {
  /** The relay room. It reveals nothing about the pairing key. */
  roomId: string;
  signalKey: CryptoKey;
  dataKey: CryptoKey;
  /** Four words, the same on both devices. */
  checkWords: string[];
}

export async function deriveSyncKeys(pairingKey: string): Promise<SyncKeys> {
  const material = await crypto.subtle.importKey('raw', fromBase64(pairingKey), 'HKDF', false, [
    'deriveBits',
    'deriveKey',
  ]);
  const params = (info: string): HkdfParams => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: utf8('secure-store'),
    info: utf8(info),
  });
  const bits = async (info: string, length: number) =>
    new Uint8Array(await crypto.subtle.deriveBits(params(info), material, length * 8));
  const key = (info: string) =>
    crypto.subtle.deriveKey(params(info), material, { name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);

  const room = await bits('room', 32);
  const check = await bits('check', 4);
  return {
    roomId: Array.from(room, (b) => b.toString(16).padStart(2, '0')).join(''),
    signalKey: await key('signal'),
    dataKey: await key('data'),
    checkWords: Array.from(check, (b) => WORDS[b] ?? ''),
  };
}
