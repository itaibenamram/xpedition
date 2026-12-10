import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const XP = new URL('./xp.mjs', import.meta.url).pathname;
const SEARCH = new URL('../engine/fixtures/search.json', import.meta.url).pathname;
const NOW = '2026-12-09T10:00:00Z';
const player = () => {
  const dir = mkdtempSync(join(tmpdir(), 'xp-'));
  writeFileSync(join(dir, 'voice.md'), 'Short, casual, takes a side.\n');
  writeFileSync(join(dir, 'topics.md'), '- claude code\n- indie hackers\n');
  return dir;
};
const xp = (dir, ...a) => {
  const r = spawnSync('node', [XP, ...a, '--dir', dir, '--now', NOW], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout ? JSON.parse(r.stdout) : null };
};

test('a stale pool asks for a fetch with one search per topic', () => {
  const { code, out } = xp(player(), 'round');
  assert.equal(code, 3);
  assert.equal(out.calls.length, 2);
});

test('Q1.1 a pool under an hour old is reused: no searches in the run log', () => {
  const dir = player();
  assert.equal(xp(dir, 'round', '--raw', SEARCH).out.searches, 1);
  assert.equal(xp(dir, 'round').out.searches, 0);
});

test('Q1.6 Q6.2 round writes the round with its cost and no Claude call', () => {
  const dir = player();
  const { out } = xp(dir, 'round', '--raw', SEARCH, '--cost', '0.002');
  assert.deepEqual(out, { round: 1, quests: 6, searches: 1 });
  const round = JSON.parse(readFileSync(join(dir, 'save.json'))).rounds[0];
  assert.deepEqual([round.costUsd, round.claudeCalls, round.searches], [0.002, 0, 1]);
  assert.ok(round.quests.every((q) => q.moves.length && q.moves.every((m) => !m.draft)));
  xp(dir, 'settle', '101', 'posted', '-1');
  const q = JSON.parse(readFileSync(join(dir, 'save.json'))).rounds[0].quests.find((x) => x.postId === '101');
  assert.deepEqual([q.status, q.xp], ['posted', 5], 'Posted is the strike; XP comes at the return');
});

test('Q1.7 an empty pool adds no round', () => {
  const dir = player();
  writeFileSync(join(dir, 'empty.json'), JSON.stringify({ data: { timeline: [] } }));
  const { out } = xp(dir, 'round', '--raw', join(dir, 'empty.json'));
  assert.equal(out.round, 'empty');
  assert.throws(() => readFileSync(join(dir, 'save.json')));
});
