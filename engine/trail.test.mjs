import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestiary, fell, trail } from './trail.mjs';

test('Q5.10 a zone runs between boss rungs in 4 equal parts, rounded up; only followers place the hero', () => {
  const z = trail(15);
  assert.deepEqual(
    [z.from, z.to, z.boss, z.waypoints, z.passed, z.hp, z.gate],
    [10, 25, 'Echo Wisp', [14, 18, 22], 1, 10, false],
  );
  assert.deepEqual(trail(120).waypoints, [138, 175, 213]);
  assert.deepEqual(trail(0).waypoints, [3, 5, 8]);
  assert.equal(trail(12).passed, 0, 'followers dropping below a waypoint step the hero back');
  assert.equal(trail(500), null);
});

test('Q5.14 at 3 boss HP or less the hero is at the gate', () => {
  assert.equal(trail(21).gate, false);
  assert.equal(trail(22).gate, true);
  assert.equal(trail(25).boss, 'Half Hundred');
});

test('Q5.12 the bestiary counts felled enemies by type per zone, elites apart', () => {
  let s = fell({}, 25, { type: 'question', elite: true });
  s = fell(s, 25, { type: 'question', elite: false });
  s = fell(s, 10, { type: 'joke', elite: false });
  assert.deepEqual(bestiary(s, 25), { question: { n: 2, elite: 1 } });
  assert.deepEqual(bestiary(s, 50), {});
});
