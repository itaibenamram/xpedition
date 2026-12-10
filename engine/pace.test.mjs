import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flame, isRested, pace, streak } from './pace.mjs';

const at = (min) => new Date(Date.parse('2026-12-09T12:00:00Z') - min * 60_000).toISOString();
const posted = (mins) => ({ rounds: [{ quests: mins.map((m) => ({ status: 'posted', settledAt: at(m) })) }] });
const now = new Date('2026-12-09T12:00:00Z');

test('Q5.7 the pace meter counts the last hour, turns amber at 15, and an hour of rest makes a rested round', () => {
  const busy = posted([...Array(16)].map((_, i) => i * 3));
  assert.deepEqual(pace(busy, now), { n: 16, burst: true, restMin: 0 });
  assert.deepEqual(pace(posted([70, 90]), now), { n: 0, burst: false, restMin: 70 });
  assert.equal(isRested(busy, now), false);
  assert.equal(isRested(posted([61]), now), true);
  assert.equal(isRested({}, now), true);
});

test('Q5.8 the first round lights the flame, a patron visit turns it gold, marks at 3, 7, 14, 30, one missed day a week kept', () => {
  const days = [
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-05',
    '2026-12-06',
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
  ];
  assert.equal(streak(days, '2026-12-09'), 8, '12-04 missed, forgiven');
  assert.equal(streak(days, '2026-12-10'), 8, 'today not played yet keeps it');
  assert.equal(streak(['2026-12-01', '2026-12-03', '2026-12-05'], '2026-12-05'), 2, 'a 2nd miss in a week ends it');
  const save = {
    playDays: days,
    rounds: [{ day: '2026-12-09', lit: true, quests: [] }],
    board: { date: '2026-12-09', visits: { 0: { status: 'posted' } } },
  };
  assert.deepEqual(flame(save, '2026-12-09'), { lit: true, gold: true, streak: 8, marks: [3, 7] });
  assert.equal(flame({ playDays: days }, '2026-12-10').lit, false);
});
