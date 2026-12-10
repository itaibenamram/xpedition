import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addLoot, newFollowers } from './loot.mjs';

test('new followers are the handles the last list lacked, any case', () => {
  assert.deepEqual(newFollowers(['a', 'B'], ['x', 'b', 'y', 'a']), ['x', 'y']);
});

test('a first look drops nothing', () => {
  assert.deepEqual(newFollowers([], ['a', 'b']), []);
});

test('ten followers overnight are ten drops, newest first, never twice', () => {
  const before = ['old1', 'old2'];
  const now = [...Array.from({ length: 10 }, (_, i) => `new${i}`), ...before];
  const at = new Date('2026-12-10T06:00:00Z');
  const loot = addLoot([], newFollowers(before, now), at);
  assert.equal(loot.length, 10);
  assert.deepEqual(loot[0], { h: 'new0', at: at.toISOString() });
  assert.equal(addLoot(loot, ['new0', 'later'], at).length, 11);
});
