// Builds dist/desk/: the exact files the desk artifact publishes.
// In the repo the desk reaches ../engine and ../art; an artifact serves from its own root,
// where ../ climbs out of it (the broken images), so the two root files get ./ paths.
// engine/ and providers/ keep their own paths: they sit one folder down in both places.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist/desk';
const rootPaths = (text) => text.replaceAll('../', './');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'round.js'])
  writeFileSync(join(out, f), rootPaths(readFileSync(join('desk', f), 'utf8')));
for (const dir of ['engine', 'providers']) {
  mkdirSync(join(out, dir));
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.mjs') && !n.endsWith('.test.mjs'))) {
    cpSync(join(dir, f), join(out, dir, f));
  }
}
for (const dir of [
  'art/px',
  'art/bosses',
  'art/logo',
  'art/icons',
  'art/stages',
  'art/anim',
  'art/patrons',
  'art/enemies',
  'art/camp',
])
  cpSync(dir, join(out, dir), { recursive: true });
console.log(`desk built: ${out}`);
