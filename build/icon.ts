// Draws the app icon (the dial from the unlock screen) as a PNG, so that no image file has
// colours of its own.
import { crc32, deflateSync } from 'node:zlib';
import { token, type Tokens } from './colors.ts';

type Rgb = [number, number, number];

function rgb(value: string): Rgb {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)?.[1];
  if (!hex) throw new Error(`Icon colours must be hex, not ${value}`);
  const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
}

/** `x` and `y` run from -80 to 80, as in the dial on the unlock screen. */
function dial(x: number, y: number, colors: Record<'back' | 'face' | 'knob', Rgb>): Rgb {
  const r = Math.hypot(x, y);
  // The pointer, straight up from the knob.
  if (Math.hypot(x, y - Math.max(-50, Math.min(-29, y))) <= 3.5) return colors.knob;
  if (r <= 24) return colors.knob;
  if (r <= 58) return colors.face;
  if (r >= 66 && r <= 76) {
    const step = (2 * Math.PI) / 36;
    const angle = Math.atan2(y, x);
    if (Math.abs(angle - Math.round(angle / step) * step) * r <= 1.8) return colors.face;
  }
  return colors.back;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** A full-bleed square: iOS and Android round the corners themselves. */
export function icon(size: number, colors: Tokens): Buffer {
  const palette = {
    back: rgb(token(colors, 'primary')),
    face: rgb(token(colors, 'primary-soft')),
    knob: rgb(token(colors, 'strong')),
  };
  const samples = 3;
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0, at = 0; py < size; py++) {
    at++; // No row filter.
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          // The dial keeps inside the safe area of a maskable icon.
          const scale = 200 / size;
          const x = (px + (sx + 0.5) / samples) * scale - 100;
          const y = (py + (sy + 0.5) / samples) * scale - 100;
          const colour = dial(x, y, palette);
          colour.forEach((value, i) => (sum[i] = (sum[i] ?? 0) + value));
        }
      }
      for (const value of sum) rows[at++] = Math.round(value / samples ** 2);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB.
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
