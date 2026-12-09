import assert from 'node:assert/strict';
import { test } from 'node:test';
import { skill } from './rules.mjs';
import { lockOf, nextLocked, stats, streak, tree, unlockedSkills } from './stats.mjs';

const now = new Date('2026-12-09T10:00:00Z');

test('stats: SPEED, GRIT and PULL from the save; the rest untracked', () => {
  const save = { posted: 10, fresh: 4, days: ['2026-12-07', '2026-12-08', '2026-12-09'] };
  assert.deepEqual(stats(save, { followersGained: 2, now }), {
    SPEED: 40,
    GRIT: 30,
    PULL: 40,
    REACH: null,
    CHARM: null,
    VOICE: null,
  });
  assert.equal(streak(['2026-12-07', '2026-12-08'], now), 2, 'a streak survives until the day ends');
  assert.equal(streak(['2026-12-06'], now), 0);
  assert.equal(stats({ posted: 1, fresh: 1 }, { followersGained: 9, now }).PULL, 100, 'capped at 100');
});

test('Q1.11 a locked skill unlocks exactly at its level or stat; an untracked stat keeps it locked', () => {
  const ids = (lv, st) => unlockedSkills('builder', lv, st).map((s) => s.id);
  assert.deepEqual(ids(1, {}), ['workshop-tale', 'answer', 'add']);
  assert.deepEqual(ids(2, {}), ['workshop-tale', 'answer', 'add']);
  assert.ok(ids(3, {}).includes('blueprint'));
  assert.ok(!ids(3, { GRIT: 29 }).includes('show-the-build'));
  assert.ok(ids(3, { GRIT: 30 }).includes('show-the-build'));
  assert.ok(!ids(9, { PULL: 100 }).includes('ship-log'));
  assert.ok(ids(10, { PULL: 40 }).includes('ship-log'));
  assert.deepEqual(lockOf(skill('arcane-insight'), 5, stats({}, { now })), {
    stat: 'VOICE',
    need: 40,
    have: null,
    untracked: true,
  });
  assert.equal(nextLocked('builder', 3, { GRIT: 20 }).id, 'show-the-build');
  assert.equal(tree('jester', 1, {}).length, 6, '4 class skills and 2 basics');
});
