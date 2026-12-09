#!/usr/bin/env node
// Rebuild every PNG in art/<set>/ from its rect SVG in art/src/<set>/. `--check` fails if any PNG is stale.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng, rasterize } from './rects2png.mjs';

const ROOT = new URL('../art/', import.meta.url).pathname;
const check = process.argv.includes('--check');
let stale = 0;
for (const set of readdirSync(join(ROOT, 'src'))) {
  for (const file of readdirSync(join(ROOT, 'src', set)).filter((f) => f.endsWith('.svg'))) {
    const out = join(ROOT, set, file.replace(/\.svg$/, '.png'));
    const png = encodePng(rasterize(readFileSync(join(ROOT, 'src', set, file), 'utf8')));
    if (existsSync(out) && readFileSync(out).equals(png)) continue;
    stale++;
    if (check) console.error(`stale: art/${set}/${file.replace(/\.svg$/, '.png')}`);
    else writeFileSync(out, png);
  }
}
if (check && stale) process.exit(1);
console.log(check ? 'art in sync' : `art rebuilt (${stale} changed)`);
