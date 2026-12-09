import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { brief } from './brief.mjs';
import { normalize, rank } from './rank.mjs';
import { compact, intentUrl, lintDraft, openQuests, settle, startRound } from './round.mjs';
import { newSave, pendingXp } from './score.mjs';

const now = new Date('2026-12-09T10:00:00Z');
const posts = rank(normalize(JSON.parse(readFileSync(new URL('./fixtures/search.json', import.meta.url)))), {
  now,
  size: 10,
  followers: ['my_follower'],
  seen: ['107'],
});
const good = (postId, draft) => ({ postId, draft, confidence: 85, why: 'fits', shape: 'stance' });
const drafts = [
  good('101', 'Claude Code. Cursor feels like a faster me, Claude feels like a team.'),
  good('102', 'Features first, never the daily ship. Small and done beats big and late.'),
  good('103', 'Two kids and a day job here. After bedtime is when the real building happens.'),
];

test('Q1.3 every draft shown passed lint', () => {
  assert.deepEqual(lintDraft(drafts[0]), []);
  assert.match(lintDraft({ ...drafts[0], draft: 'Yes!' })[0], /length/);
  assert.ok(lintDraft({ ...drafts[0], confidence: 60 }).some((w) => w.startsWith('confidence')));
  assert.ok(lintDraft({ ...drafts[0], draft: 'Same here, honestly this is the way to ship it.' }).length);
  assert.ok(lintDraft(drafts[0], ['claude code']).some((w) => w.startsWith('opener')));
  const { round, rejected } = startRound(newSave(), {
    posts,
    drafts: [...drafts, good('999', 'A post the engine never ranked gets dropped here.')],
    size: 10,
    now,
  });
  assert.equal(round.quests.length, 3);
  assert.deepEqual(rejected, [{ postId: '999', why: ['unknown post'] }]);
});

test('Q1.4 Reply on X is an intent link carrying the draft', () => {
  const url = new URL(intentUrl('101', 'Hi & bye'));
  assert.equal(url.origin + url.pathname, 'https://x.com/intent/post');
  assert.equal(url.searchParams.get('in_reply_to'), '101');
  assert.equal(url.searchParams.get('text'), 'Hi & bye');
});

test('Q1.5 Posted adds pending XP, Skip earns nothing and is kept', () => {
  let { save } = startRound(newSave(), { posts, drafts, size: 10, now });
  save = settle(save, '101', 'posted', now);
  save = settle(save, '102', 'skipped', now);
  save = settle(save, '101', 'posted', now);
  assert.equal(save.xp, 0);
  assert.equal(pendingXp(save), 10);
  assert.deepEqual(
    save.rounds[0].quests.map((q) => q.status),
    ['posted', 'skipped', 'open'],
  );
});

test('open quests carry into the next round and count toward its size', () => {
  let { save } = startRound(newSave(), { posts, drafts, size: 10, now });
  save = settle(save, '101', 'posted', now);
  const next = startRound(save, {
    posts,
    drafts: [good('109', 'Shorter contract, clear goal. My agent stopped ignoring me after that.')],
    size: 3,
    now,
  });
  assert.deepEqual(
    next.round.quests.map((q) => q.postId),
    ['102', '103', '109'],
  );
  assert.equal(openQuests(next.save).length, 3);
  const full = startRound(save, {
    posts,
    drafts: [good('109', 'Shorter contract, clear goal, fewer misses.')],
    size: 2,
    now,
  });
  assert.deepEqual(
    full.round.quests.map((q) => q.postId),
    ['102', '103'],
  );
  assert.equal(next.save.rounds[0].quests.length, 1);
});

test('Q1.6 the round records its cost and Claude calls', () => {
  const { round } = startRound(newSave(), { posts, drafts, size: 10, now, costUsd: 0.002, searches: 0 });
  assert.deepEqual([round.costUsd, round.claudeCalls, round.searches], [0.002, 1, 0]);
});

test('the brief lists every post with its pool, and only three learnings', () => {
  const md = brief({ posts, voice: 'Short, casual.', learnings: ['a', 'b', 'c', 'd'] });
  for (const p of posts) assert.ok(md.includes(`- ${p.id} @${p.author}`));
  assert.ok(md.includes('- c') && !md.includes('- d'));
});

test('compact keeps the latest rounds only', () => {
  let save = newSave();
  for (let i = 0; i < 12; i++) save = startRound(save, { posts: [], drafts: [], size: 5, now }).save;
  assert.equal(compact(save).rounds.length, 10);
  assert.equal(compact(save).rounds.at(-1).n, 12);
});

test('round numbers keep counting after compact', () => {
  let save = newSave();
  for (let i = 0; i < 12; i++) save = compact(startRound(save, { posts: [], drafts: [], size: 5, now }).save);
  assert.equal(save.rounds.at(-1).n, 12);
});
