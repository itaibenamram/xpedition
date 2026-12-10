import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { drafted } from './fixtures/drafted.mjs';
import { dealRound } from './journal.mjs';
import { normalize, rank } from './rank.mjs';
import {
  compact,
  intentUrl,
  lintDraft,
  lintSkill,
  openQuests,
  overlap,
  setDraft,
  settle,
  startRound,
} from './round.mjs';
import { skill } from './rules.mjs';
import { newSave, pendingXp } from './score.mjs';
import { unlockedSkills } from './stats.mjs';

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
  const { save } = startRound(newSave(), { posts: [{ ...posts[0], skills: [{ skill: 'answer' }] }], size: 10, now });
  assert.deepEqual(setDraft(save, '999', 0, drafts[0].draft).why, ['unknown quest']);
  const bad = setDraft(save, posts[0].id, 0, 'Yes!');
  assert.match(bad.why[0], /length/);
  assert.equal(bad.save.rounds[0].quests[0].moves[0].draft, undefined, 'a draft that fails lint is never shown');
});

test('Q1.4 Reply on X is an intent link carrying the draft', () => {
  const url = new URL(intentUrl('101', 'Hi & bye'));
  assert.equal(url.origin + url.pathname, 'https://x.com/intent/post');
  assert.equal(url.searchParams.get('in_reply_to'), '101');
  assert.equal(url.searchParams.get('text'), 'Hi & bye');
});

test('Q1.5 Posted is a strike with XP promised at the return, Skip earns nothing and is kept', () => {
  let { save } = drafted(newSave(), { posts, drafts, size: 10, now });
  save = settle(save, '101', 'posted', now);
  save = settle(save, '102', 'skipped', now);
  save = settle(save, '101', 'posted', now);
  assert.equal(save.xp, 0);
  assert.equal(pendingXp(save), 0);
  assert.equal(save.rounds[0].quests[0].xp, 5);
  assert.deepEqual(
    save.rounds[0].quests.map((q) => q.status),
    ['posted', 'skipped', 'open'],
  );
});

test('open quests carry into the next round and count toward its size', () => {
  let { save } = drafted(newSave(), { posts, drafts, size: 10, now });
  save = settle(save, '101', 'posted', now);
  const next = drafted(save, {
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
  const full = drafted(save, {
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

test('Q1.6 Q6.2 the round records its cost; building it makes no Claude call, each drafted card one', () => {
  const hand = [{ ...posts[0], skills: [{ skill: 'answer' }, { skill: 'add' }] }];
  const { save, round } = startRound(newSave(), { posts: hand, size: 10, now, costUsd: 0.002, searches: 0 });
  assert.deepEqual([round.costUsd, round.claudeCalls, round.searches], [0.002, 0, 0]);
  assert.ok(round.quests[0].moves.every((m) => m.draft === undefined));
  const one = setDraft(save, posts[0].id, 0, drafts[0].draft);
  assert.deepEqual(one.why, []);
  assert.equal(one.save.rounds[0].claudeCalls, 1);
  assert.equal(one.save.rounds[0].quests[0].moves[0].draft, drafts[0].draft, 'the draft is stored for the next lift');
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

const builder = (level, st = {}) => unlockedSkills('builder', level, st);

test('Q1.8 each quest is dealt up to 3 unlocked skills at round build, the ultimate on one post', () => {
  const lv5 = builder(5, { GRIT: 40, PULL: 0 });
  const offered = dealRound(posts, lv5, newSave(), now);
  for (const p of offered) {
    assert.ok(p.skills.length <= 3 && p.skills.length > 0);
    assert.ok(p.skills.every((m) => lv5.some((s) => s.id === m.skill)));
  }
  const journal = [
    {
      id: 'j1',
      text: 'Shipped 3 agents on claude code this week',
      kind: 'project',
      topics: ['claude', 'code', 'cursor', 'agent'],
      at: now.toISOString(),
    },
  ];
  const ult = dealRound(posts, builder(10, { GRIT: 40, PULL: 50 }), { ...newSave(), journal }, now);
  assert.ok(
    ult.filter((p) => p.skills.some((m) => m.skill === 'ship-log')).length <= 1,
    'the ultimate is dealt on one post per round',
  );
  const { save } = startRound(newSave(), { posts: offered, size: 10, now });
  assert.deepEqual(setDraft(save, offered[0].id, 7, 'Shipped 4 releases this week with 2 agents.').why, [
    'skill not offered',
  ]);
});

test('Q1.12 every draft passes its skill rule, and near-duplicate moves are dropped', () => {
  assert.deepEqual(lintSkill('Which model plans your refactors?', skill('aimed-shot')), []);
  assert.deepEqual(lintSkill('Opus plans, Sol builds.', skill('aimed-shot')), ['needs a question']);
  assert.deepEqual(lintSkill('Ten words max is the whole trick of a good one-liner here, friend.', skill('jest')), [
    'over 12 words',
  ]);
  assert.deepEqual(lintSkill('Shipped it.', skill('ship-log')), ['needs a number']);
  assert.deepEqual(lintSkill('Write the spec, then test it, then ship.', skill('three-step-spell')), []);
  assert.deepEqual(lintSkill('Agents write tests.', skill('echo-gag'), { text: 'my agents ignore me' }), [
    'echo a line from the post',
  ]);
  assert.deepEqual(
    lintSkill('My agents ignore me too, they unionised.', skill('echo-gag'), { text: 'My agents ignore me' }),
    [],
  );
  assert.ok(overlap('Claude plans and Sol builds my code', 'Claude plans and Sol builds the code') > 0.5);
  const hand = [{ ...posts[0], skills: ['workshop-tale', 'answer', 'blueprint'].map((skill) => ({ skill })) }];
  let { save } = startRound(newSave(), { posts: hand, size: 10, now });
  save = setDraft(save, posts[0].id, 0, 'I gave my agent one goal and it stopped wandering.').save;
  assert.deepEqual(setDraft(save, posts[0].id, 1, 'Gave my agent one goal and it stopped wandering off.').why, [
    'too close to another move',
  ]);
  assert.deepEqual(setDraft(save, posts[0].id, 2, 'No steps in this one at all.').why, ['needs 2 steps']);
});

test('Q5.3 a draft with a link fails lint', () => {
  const d = (draft) => lintDraft({ postId: '1', draft, confidence: 90 });
  assert.deepEqual(d('Try my tool at https://example.com for this.'), ['link']);
  assert.deepEqual(d('I wrote it up on xpedition.dev last week.'), ['link']);
  assert.deepEqual(d('Ship the smallest working slice tonight.'), []);
});
