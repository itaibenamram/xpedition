import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roundChest, roundOps, roundSettled, unsettledTaps } from './desk.mjs';
import { settle, startRound } from './round.mjs';
import { newSave } from './score.mjs';

const now = new Date('2026-12-09T10:00:00Z');
const post = (id) => ({ id, author: `a${id}`, followers: 4000, ageMin: 20, replies: 3, text: 't', pool: 'reach' });
const d = (postId, draft) => ({ postId, draft, confidence: 80, why: 'w', shape: 's' });
const { save } = startRound(newSave(), {
  posts: [post('1'), post('2')],
  drafts: [d('1', 'One clear take on the first post here.'), d('2', 'Another angle for the second post entirely.')],
  size: 5,
  now,
});

test('roundOps writes the round and one doc per quest', () => {
  const ops = roundOps(save);
  assert.deepEqual(
    ops.map((o) => o.path),
    ['rounds/1', 'quests/1', 'quests/2'],
  );
  assert.deepEqual(ops[0].data.quests, ['1', '2']);
  assert.equal(ops[1].data.round, 1);
});

test('only taps on still-open quests are settled, once', () => {
  const taps = [
    { postId: '1', status: 'posted', settledAt: '2026-12-09T10:05:00Z' },
    { postId: '2', status: 'open' },
    { postId: '9', status: 'posted' },
  ];
  assert.deepEqual(unsettledTaps(save, taps), [{ postId: '1', status: 'posted', at: '2026-12-09T10:05:00Z', move: 0 }]);
  assert.deepEqual(unsettledTaps(settle(save, '1', 'posted', now), taps), []);
});

test('Q1.10 the chest opens only when every quest is settled, with XP, best combo and cost', () => {
  const moved = (postId, skill, draft) => ({ postId, why: 'w', moves: [{ skill, draft, confidence: 80 }] });
  let r = startRound(newSave(), {
    posts: [post('1'), post('2'), post('3')],
    drafts: [
      moved('1', 'workshop-tale', 'I shipped my first agent loop at 2am and it broke everything.'),
      moved('2', 'answer', 'Claude Code for the big refactors, Cursor for quick edits.'),
      moved('3', 'answer', 'Ship it small first, then measure what people actually click.'),
    ],
    size: 5,
    now,
    costUsd: 0.006,
  }).save;
  r = settle(r, '1', 'posted', now);
  r = settle(r, '2', 'posted', now);
  assert.equal(roundSettled(r.rounds[0]), false);
  assert.equal(roundChest(r.rounds[0]), null);
  r = settle(r, '3', 'skipped', now);
  assert.equal(roundSettled(r.rounds[0]), true);
  assert.deepEqual(roundChest(r.rounds[0]), {
    xp: 25,
    posted: 2,
    bestCombo: 2,
    skills: ['workshop-tale', 'answer'],
    costUsd: 0.006,
  });
});
