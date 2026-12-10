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
  xp(dir, 'round', '--raw', SEARCH);
  const { out } = xp(dir, 'round');
  assert.equal(out.round, 'ready');
  assert.equal(JSON.parse(readFileSync(join(dir, 'cache', 'round.json'))).searches, 0);
});

test('Q1.6 apply writes the round with its cost and one Claude call', () => {
  const dir = player();
  xp(dir, 'round', '--raw', SEARCH, '--cost', '0.002');
  writeFileSync(
    join(dir, 'drafts.json'),
    JSON.stringify([
      {
        postId: '101',
        why: 'fits',
        moves: [
          {
            skill: 'answer',
            draft: 'Claude Code. Cursor feels like a faster me, Claude feels like a team.',
            confidence: 85,
          },
        ],
      },
    ]),
  );
  const { out } = xp(dir, 'apply', join(dir, 'drafts.json'));
  assert.deepEqual(out, { round: 1, quests: 1, rejected: [] });
  const round = JSON.parse(readFileSync(join(dir, 'save.json'))).rounds[0];
  assert.deepEqual([round.costUsd, round.claudeCalls, round.searches], [0.002, 1, 1]);
  xp(dir, 'settle', '101', 'posted');
  const q = JSON.parse(readFileSync(join(dir, 'save.json'))).rounds[0].quests[0];
  assert.deepEqual([q.status, q.xp], ['posted', 5], 'Posted is the strike; XP comes at the return');
});

test('Q1.7 an empty pool writes no brief, so Claude is never called', () => {
  const dir = player();
  writeFileSync(join(dir, 'empty.json'), JSON.stringify({ data: { timeline: [] } }));
  const { out } = xp(dir, 'round', '--raw', join(dir, 'empty.json'));
  assert.equal(out.round, 'empty');
  assert.throws(() => readFileSync(join(dir, 'brief.md')));
});

test('the brief is written for a short pool with what it has', () => {
  const dir = player();
  xp(dir, 'round', '--raw', SEARCH);
  assert.match(readFileSync(join(dir, 'brief.md'), 'utf8'), /# Round brief: 6 posts/);
});
