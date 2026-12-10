import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drafted } from './fixtures/drafted.mjs';
import { settle } from './round.mjs';
import { XP } from './rules.mjs';
import { claim, newSave, pendingXp, verify } from './score.mjs';

const at = '2026-12-09T08:00:00Z';
const reply = { id: 't1', kind: 'questReply', at };

test('a claim is pending, not paid', () => {
  const s = claim(newSave(), reply);
  assert.equal(s.xp, 0);
  assert.equal(pendingXp(s), XP.questReply);
});

test('claiming the same action twice counts once', () => {
  const s = claim(claim(newSave(), reply), reply);
  assert.equal(s.pending.length, 1);
});

test('verify pays found actions, keeps fresh ones, drops stale ones', () => {
  let s = newSave();
  s = claim(s, reply);
  s = claim(s, { id: 't2', kind: 'post', at });
  s = claim(s, { id: 't3', kind: 'selfReply', at: '2026-12-08T07:00:00Z' });
  const r = verify(s, ['t1'], new Date('2026-12-09T09:00:00Z'));
  assert.equal(r.save.xp, XP.questReply);
  assert.equal(r.paid, 1);
  assert.equal(r.dropped, 1);
  assert.deepEqual(
    r.save.pending.map((p) => p.id),
    ['t2'],
  );
});

test('a paid action can never be claimed again', () => {
  const { save } = verify(claim(newSave(), reply), ['t1']);
  assert.deepEqual(claim(save, reply), save);
});

test('unknown action kinds are rejected', () => {
  assert.throws(() => claim(newSave(), { id: 'x', kind: 'like', at }), /unknown action kind/);
});

test('Q1.9 a class skill adds +5, the ultimate +15 once a round; the combo counts Posted in a row', () => {
  const post = (id) => ({ id, author: `a${id}`, followers: 4000, ageMin: 10, replies: 3, text: 't', pool: 'reach' });
  const m = (postId, moves) => ({
    postId,
    why: 'w',
    moves: moves.map(([skill, draft]) => ({ skill, draft, confidence: 80 })),
  });
  let { save } = drafted(newSave(), {
    posts: ['1', '2', '3', '4'].map(post),
    drafts: [
      m('1', [
        ['ship-log', 'Shipped 3 tools in 9 days, 2 of them from replies.'],
        ['answer', 'Ship the small one first.'],
      ]),
      m('2', [['ship-log', 'Week 2: 14 followers, 40 replies, one boss down.']]),
      m('3', [['workshop-tale', 'I once let an agent write 20k lines of tests.']]),
      m('4', [['answer', 'Small scope, real users, then iterate.']]),
    ],
    size: 10,
    now: new Date('2026-12-09T10:00:00Z'),
  });
  const t = new Date('2026-12-09T10:05:00Z');
  save = settle(save, '1', 'posted', t, 0);
  save = settle(save, '2', 'posted', t, 0);
  save = settle(save, '3', 'posted', t, 0);
  assert.deepEqual(
    save.rounds[0].quests.slice(0, 3).map((q) => q.xp),
    [20, 5, 10],
    'ultimate +15 once, then a class skill +5',
  );
  assert.equal(save.rounds[0].combo, 3);
  save = settle(save, '4', 'skipped', t);
  assert.equal(save.rounds[0].combo, 0);
  assert.equal(save.rounds[0].bestCombo, 3);
  assert.equal(save.posted, 3);
  assert.deepEqual(save.days, ['2026-12-09']);
});
