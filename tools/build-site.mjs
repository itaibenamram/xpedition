// Builds dist/site/: the landing page GitHub Pages serves (.github/workflows/pages.yml).
// site/index.html reaches ../art, ../kit and ../docs so it also opens straight from the repo;
// the built copy serves from its own root, so those paths become ./ like the desk build.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist/site';
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'kit'), { recursive: true });
writeFileSync(join(out, 'index.html'), readFileSync('site/index.html', 'utf8').replaceAll('../', './'));
cpSync('site/og.png', join(out, 'og.png'));
cpSync('kit/kit.css', join(out, 'kit/kit.css'));
for (const dir of ['art/px', 'art/bosses', 'art/logo', 'art/icons', 'art/enemies', 'art/patrons', 'docs/img'])
  cpSync(dir, join(out, dir), { recursive: true });
writeFileSync(join(out, '.nojekyll'), '');
console.log(`site built: ${out}`);
