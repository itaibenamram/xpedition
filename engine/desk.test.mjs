import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roundOps, unsettledTaps } from './desk.mjs';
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
  assert.deepEqual(unsettledTaps(save, taps), [{ postId: '1', status: 'posted', at: '2026-12-09T10:05:00Z' }]);
  assert.deepEqual(unsettledTaps(settle(save, '1', 'posted', now), taps), []);
});
