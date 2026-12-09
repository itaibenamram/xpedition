import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSSES, CLASSES, currentBoss, levelOf, unlockedClasses, xpForLevel } from './rules.mjs';

test('level curve: level n starts at 50·n² XP, floor of 1', () => {
  assert.equal(levelOf(0), 1);
  assert.equal(levelOf(xpForLevel(5) - 1), 4);
  assert.equal(levelOf(xpForLevel(5)), 5);
});

test('boss ladder climbs and only the top rung claims a real X unlock', () => {
  assert.deepEqual(
    BOSSES.map((b) => b.at),
    [10, 25, 50, 100, 250, 500],
  );
  assert.deepEqual(
    BOSSES.filter((b) => b.realUnlock).map((b) => b.at),
    [500],
  );
  assert.equal(currentBoss(14).name, 'Echo Wisp');
  assert.equal(currentBoss(25).at, 50);
  assert.equal(currentBoss(500), null);
});

test('two starter classes, three unlocked by achievements', () => {
  assert.equal(CLASSES.length, 5);
  assert.deepEqual(unlockedClasses(), ['builder', 'archer']);
  assert.deepEqual(unlockedClasses({ authorsReplied: 10, counterReplies: 4 }), ['builder', 'archer', 'wizard']);
});
