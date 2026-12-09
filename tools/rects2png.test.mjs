import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { encodePng, parseColor, rasterize } from './rects2png.mjs';

const svg = `<svg viewBox="0 0 3 2"><rect x="1" y="0" width="2" height="1" fill="#ff0000"/>
<rect x="0" y="1" width="1" height="1" fill="#00f" fill-opacity="0.008"/></svg>`;

test('one SVG unit is one pixel, specks under 0.5 opacity drop', () => {
  const { width, height, rgba } = rasterize(svg);
  assert.deepEqual([width, height], [3, 2]);
  assert.deepEqual([...rgba.slice(4, 8)], [255, 0, 0, 255]);
  assert.deepEqual([...rgba.slice(0, 4)], [0, 0, 0, 0]);
  assert.deepEqual([...rgba.slice(12, 16)], [0, 0, 0, 0]);
});

test('PNG round-trips the pixels', () => {
  const img = rasterize(svg);
  const png = encodePng(img);
  assert.equal(png.readUInt32BE(16), 3);
  const idat = png.subarray(png.indexOf('IDAT') + 4, png.indexOf('IEND') - 8);
  const raw = inflateSync(idat);
  assert.deepEqual([...raw.subarray(1 + 4, 1 + 8)], [255, 0, 0, 255]);
});

test('colours: short hex expands, non-hex fails loudly', () => {
  assert.deepEqual(parseColor('#0f0'), [0, 255, 0, 255]);
  assert.throws(() => parseColor('red'), /unsupported fill/);
});
