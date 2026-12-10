import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enemyOf, fight, weakTo } from './enemy.mjs';

test('Q5.5 the enemy is the post kind, a reach-pool post is an elite, fitting skills are weak spots', () => {
  assert.deepEqual(enemyOf({ text: 'What do you cut first?', pool: 'follow' }), {
    type: 'question',
    elite: false,
    hp: 100,
  });
  assert.deepEqual(enemyOf({ text: 'Shipping on weekends.', pool: 'reach' }), { type: 'take', elite: true, hp: 1000 });
  assert.equal(enemyOf({ text: 'my deploy at 3am lol' }).type, 'joke');
  assert.equal(weakTo('answer', 'question'), true);
  assert.equal(weakTo('blueprint', 'question'), false);
  assert.equal(weakTo(null, 'question'), false);
});

test('Q5.1 views are damage, x2 on a weakness; an author reply is a Critical; unfound for 48h it retreats', () => {
  const at = '2026-12-09T10:00:00Z';
  const q = (out, weak = false) => ({ enemy: { type: 'joke', elite: false, hp: 100 }, settledAt: at, weak, out });
  const t = new Date('2026-12-09T20:00:00Z');
  assert.deepEqual(fight(q({ reply: 'r', views: 60 }), t), {
    type: 'joke',
    elite: false,
    hp: 100,
    damage: 60,
    crit: false,
    state: 'open',
  });
  assert.equal(fight(q({ reply: 'r', views: 60 }, true), t).state, 'felled');
  assert.equal(fight(q({ reply: 'r', views: 3, back: true }), t).state, 'felled');
  assert.equal(fight(q(undefined), t).state, 'open');
  assert.equal(fight(q(undefined), new Date('2026-12-11T10:00:00Z')).state, 'retreated');
  assert.equal(fight(q({ reply: 'r', views: 500, gone: true }), t).state, 'retreated');
  assert.equal(fight({ enemy: null }), null);
});
