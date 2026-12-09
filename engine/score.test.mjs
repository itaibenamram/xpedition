import assert from 'node:assert/strict';
import { test } from 'node:test';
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
