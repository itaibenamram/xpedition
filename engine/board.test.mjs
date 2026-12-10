import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accept, boardView, canAccept, dayWindows, postVisit, roster, seed } from './board.mjs';
import { postBrief, postIntent, postQuest } from './post-brief.mjs';
import { settle } from './round.mjs';
import { BOARD, XP } from './rules.mjs';
import { newSave } from './score.mjs';
import { stats } from './stats.mjs';

const day = { date: '2026-12-09', weekday: 3, difficulty: 'medium', handle: 'maya' };
const quest = { type: 'text', draft: 'Shipped the quest board today.', intentUrl: 'x' };

test('Q3.1 the board holds one window per post of the difficulty, plus the Sunday Article from Medium up', () => {
  assert.equal(dayWindows({ ...day, difficulty: 'easy' }).length, 1);
  assert.equal(dayWindows(day).length, 2);
  assert.equal(dayWindows({ ...day, difficulty: 'hard' }).length, 3);
  const sun = { ...day, date: '2026-12-13', weekday: 0 };
  assert.equal(dayWindows({ ...sun, difficulty: 'easy' }).length, 1);
  assert.equal(dayWindows(sun).at(-1).patron, 'old-thalor');
  assert.equal(dayWindows(day)[0].patron, 'inkwell-ama');
  assert.ok(dayWindows({ ...day, difficulty: 'hard' }).every((w, i, a) => i === 0 || w.start >= a[i - 1].end));
});

test('Q3.2 a visit minute is random in its window but the same on every reload, one per window', () => {
  const a = dayWindows(day);
  assert.deepEqual(dayWindows(day), a);
  for (const w of a) assert.ok(w.appears >= w.start && w.leaves <= w.end);
  assert.notDeepEqual(
    dayWindows({ ...day, handle: 'other' }).map((w) => w.appears),
    a.map((w) => w.appears),
  );
  assert.ok(seed('x') >= 0 && seed('x') < 1);
});

test('Q3.3 a visit lasts 90 minutes, then it has moved on and cannot be accepted or posted', () => {
  const w = dayWindows(day)[0];
  assert.equal(boardView(newSave(), day, w.appears - 1)[0].state, 'coming');
  assert.equal(boardView(newSave(), day, w.appears)[0].state, 'here');
  const late = w.appears + BOARD.visitMin;
  assert.equal(boardView(newSave(), day, late)[0].state, 'missed');
  assert.equal(canAccept(newSave(), day, late, 0), false);
  const save = accept(newSave(), day, late, 0, 'postXp', quest);
  assert.deepEqual(postVisit(save, day, 0), save);
});

test('Q3.4 Accept is only possible while the patron is here; the brief asks for that patron type only', () => {
  const w = dayWindows(day)[0];
  assert.equal(canAccept(newSave(), day, w.appears + 5, 0), true);
  const b = postBrief({ patronId: 'lumen-okk', voice: 'short', pool: [{ id: '1', author: 'a', text: 'hi' }] });
  assert.match(b, /type "image"/);
  assert.match(b, /"shot"/);
  assert.doesNotMatch(b, /Pool posts/);
});

test('Q3.5 Posted adds a pending post action: 20 XP plus the boon, one boon per visit', () => {
  const w = dayWindows(day)[0];
  const at = w.appears + 10;
  let save = accept(newSave(), day, at, 0, 'postXp', quest);
  assert.equal(accept(save, day, at, 0, 'shield', quest), save);
  save = postVisit(save, day, 0, new Date('2026-12-09T12:00:00Z'));
  assert.equal(save.pending[0].kind, 'post');
  assert.equal(save.pending[0].xp, XP.post + 10);
  assert.equal(boardView(save, day, at + 200)[0].state, 'posted');
  assert.equal(postVisit(save, day, 0).pending.length, 1);
});

test('Q3.5 boons: next replies earn +2 for 5 replies, the shield keeps the streak a day', () => {
  const w = dayWindows(day)[0];
  let save = postVisit(accept(newSave(), day, w.appears, 0, 'nextReplies', quest), day, 0);
  assert.deepEqual(save.boost, { left: 5, xp: 2 });
  save.rounds = [{ n: 1, quests: [{ postId: 'r1', status: 'open', ageMin: 40 }] }];
  save = settle(save, 'r1', 'posted', new Date('2026-12-09T13:00:00Z'));
  assert.equal(save.rounds[0].quests[0].boost, 2, 'the boon rides on the reply, paid at the return');
  assert.equal(save.rounds[0].quests[0].xp, XP.questReply + 2);
  assert.equal(save.boost.left, 4);
  const sh = postVisit(accept(newSave(), day, w.appears, 0, 'shield', quest), day, 0);
  assert.deepEqual(sh.shields, ['2026-12-10']);
  const s = { ...sh, days: ['2026-12-09'] };
  assert.equal(stats(s, { now: new Date('2026-12-11T09:00:00Z') }).GRIT, 20);
});

test('Q3.6 the intent opens the composer with the draft; a quote carries the quoted link', () => {
  assert.equal(postIntent('hi there'), 'https://x.com/intent/post?text=hi%20there');
  const pool = [{ id: '42', author: 'maya', text: 'ship it' }];
  const q = postQuest({ draft: 'Agree, and ship it daily.', quote: '42', confidence: 80 }, 'twin-wren', pool);
  assert.equal(
    q.intentUrl,
    `${postIntent('Agree, and ship it daily.')}&url=${encodeURIComponent('https://x.com/maya/status/42')}`,
  );
  assert.equal(postQuest({ draft: 'x', quote: '9' }, 'twin-wren', pool), null);
  assert.equal(postQuest({ draft: 'a'.repeat(281) }, 'inkwell-ama'), null);
});

test('Q3.7 Cinder Moth is locked until replies are verified', () => {
  assert.equal(roster(false).find((p) => p.id === 'cinder-moth').locked, true);
  assert.equal(roster(true).find((p) => p.id === 'cinder-moth').locked, false);
  assert.ok(!dayWindows({ ...day, difficulty: 'hard' }).some((w) => w.patron === 'cinder-moth'));
  assert.equal(dayWindows({ ...day, difficulty: 'hard', verified: true }).at(-1).patron, 'cinder-moth');
});
