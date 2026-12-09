#!/usr/bin/env node
// Rasterise a rect-only pixel-art SVG to a 1:1 PNG (one SVG unit = one pixel, alpha 0 or 255). Zero deps.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

/** @param {string} hex #rgb, #rrggbb or #rrggbbaa */
export function parseColor(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) throw new Error(`unsupported fill: ${hex}`);
  const n = (i) => Number.parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) : 255];
}

/** @returns {{ width: number, height: number, rgba: Uint8Array }} */
export function rasterize(svg) {
  const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  if (!vb) throw new Error('viewBox "0 0 W H" required');
  const [width, height] = [Number(vb[1]), Number(vb[2])];
  const rgba = new Uint8Array(width * height * 4);
  for (const [, attrs] of svg.matchAll(/<rect\b([^>]*)\/?>/g)) {
    const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(a[k] ?? 0));
    if (![x, y, w, h].every(Number.isInteger)) throw new Error(`non-integer rect: ${attrs.trim()}`);
    // Pixel art has hard edges: stray vectoriser specks (opacity < 0.5) drop, the rest are opaque.
    if (Number(a['fill-opacity'] ?? 1) < 0.5) continue;
    const c = parseColor(a.fill ?? '#000');
    for (let j = Math.max(0, y); j < Math.min(height, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) rgba.set(c, (j * width + i) * 4);
  }
  return { width, height, rgba };
}

export function encodePng({ width, height, rgba }) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++)
    Buffer.from(rgba.buffer, y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [src, dest] = process.argv.slice(2);
  if (!src || !dest) {
    console.error('usage: rects2png <in.svg> <out.png>');
    process.exit(2);
  }
  const img = rasterize(readFileSync(src, 'utf8'));
  writeFileSync(dest, encodePng(img));
  console.log(`${dest} ${img.width}x${img.height}`);
}
