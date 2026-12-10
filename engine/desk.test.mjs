import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyCheck,
  askLink,
  migrate,
  openReturn,
  paste,
  returnQueue,
  roundChest,
  roundOps,
  roundSettled,
  unsettledTaps,
} from './desk.mjs';
import { drafted } from './fixtures/drafted.mjs';
import { settle } from './round.mjs';
import { newSave, replyXp } from './score.mjs';

const now = new Date('2026-12-09T10:00:00Z');
const post = (id) => ({ id, author: `a${id}`, followers: 4000, ageMin: 20, replies: 3, text: 't', pool: 'reach' });
const d = (postId, draft) => ({ postId, draft, confidence: 80, why: 'w', shape: 's' });
const { save } = drafted(newSave(), {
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
  assert.deepEqual(unsettledTaps(save, taps), [{ postId: '1', status: 'posted', at: '2026-12-09T10:05:00Z', move: 0 }]);
  assert.deepEqual(unsettledTaps(settle(save, '1', 'posted', now), taps), []);
});

test('Q1.10 the chest opens only when every quest is settled, with XP, best combo and cost', () => {
  const moved = (postId, skill, draft) => ({ postId, why: 'w', moves: [{ skill, draft, confidence: 80 }] });
  let r = drafted(newSave(), {
    posts: [post('1'), post('2'), post('3')],
    drafts: [
      moved('1', 'workshop-tale', 'I shipped my first agent loop at 2am and it broke everything.'),
      moved('2', 'answer', 'Claude Code for the big refactors, Cursor for quick edits.'),
      moved('3', 'answer', 'Ship it small first, then measure what people actually click.'),
    ],
    size: 5,
    now,
    costUsd: 0.006,
  }).save;
  r = settle(r, '1', 'posted', now);
  r = settle(r, '2', 'posted', now);
  assert.equal(roundSettled(r.rounds[0]), false);
  assert.equal(roundChest(r.rounds[0]), null);
  r = settle(r, '3', 'skipped', now);
  assert.equal(roundSettled(r.rounds[0]), true);
  assert.deepEqual(roundChest(r.rounds[0]), {
    sealed: true,
    xp: 15,
    posted: 2,
    bestCombo: 2,
    skills: ['workshop-tale', 'answer'],
    costUsd: 0.006,
    rested: true,
    lit: true,
    opensAt: '2026-12-09T22:00:00.000Z',
  });
});

// ---- Flow 5: post now, loot later
const H = 3_600_000;
const t0 = new Date('2026-12-09T10:00:00Z');
const later = (h) => new Date(t0.getTime() + h * H);
const kinds = [
  { id: '11', author: 'maya', text: 'What do you cut first?', pool: 'follow' },
  { id: '12', author: 'kofi', text: 'Cursor is overrated.', pool: 'reach' },
  { id: '13', author: 'lena', text: 'my deploy at 3am lol', pool: 'follow' },
].map((p) => ({ followers: 2000, ageMin: 20, replies: 3, ...p }));
const fresh = (opts = {}) =>
  drafted(newSave(), {
    posts: kinds,
    drafts: [
      {
        postId: '11',
        why: 'w',
        moves: [{ skill: 'answer', draft: 'Settings pages, nobody opens them in week one.', confidence: 80 }],
      },
      {
        postId: '12',
        why: 'w',
        moves: [{ skill: 'add', draft: 'The real pick is where your specs live, not the editor.', confidence: 80 }],
      },
      {
        postId: '13',
        why: 'w',
        moves: [{ skill: 'answer', draft: 'Friday deploys taught me to love feature flags forever.', confidence: 80 }],
      },
    ],
    size: 5,
    now: t0,
    followers: 15,
    ...opts,
  });
const tw = (id, author, conv, h, views = 0, text = 'reply') => ({
  id,
  author,
  conv,
  at: later(h).toISOString(),
  views,
  text,
});

test('Q5.11 trail rounds give every quest an enemy from its post; the round knows its zone', () => {
  const { round } = fresh();
  assert.deepEqual(
    round.quests.map((q) => [q.kind, q.enemy.elite, q.enemy.hp]),
    [
      ['question', false, 100],
      ['take', true, 1000],
      ['joke', false, 100],
    ],
  );
  assert.deepEqual([round.zone, round.gate, round.lit, round.rested, round.day], [25, false, true, true, '2026-12-09']);
});

test('Q5.14 at the gate every round is a boss round: no enemies', () => {
  const { round } = fresh({ followers: 22 });
  assert.equal(round.gate, true);
  assert.ok(round.quests.every((q) => q.enemy === null && q.kind));
});

test('Q5.6 Posted is a strike: weak hits and the promised +5 are recorded, nothing is earned yet', () => {
  let { save } = fresh();
  save = settle(save, '11', 'posted', later(0.1));
  const q = save.rounds[0].quests[0];
  assert.deepEqual([q.status, q.weak, q.xp, q.zero, save.xp, save.pending.length], ['posted', true, 5, null, 0, 0]);
});

test('Q5.3 a link, a near-repeat of the last 20 or a 3rd reply to one author that day earns 0 and says why', () => {
  let { save } = fresh();
  save.rounds[0].quests[0].moves[0].draft = 'Settings pages, see x.com/maya for more.';
  save = settle(save, '11', 'posted', later(0.1));
  assert.equal(save.rounds[0].quests[0].zero, 'link');
  save.rounds[0].quests[1].moves[0].draft = 'Settings pages, nobody opens them in week one.';
  save.rounds[0].quests[0].final = 'Settings pages, nobody opens them in week one.';
  save = settle(save, '12', 'posted', later(0.2));
  assert.equal(save.rounds[0].quests[1].zero, 'repeat');
  const same = fresh().save;
  for (const q of same.rounds[0].quests) q.author = 'maya';
  let s = settle(
    settle(settle(same, '11', 'posted', later(0.1)), '12', 'posted', later(0.2)),
    '13',
    'posted',
    later(0.3),
  );
  assert.deepEqual(
    s.rounds[0].quests.map((q) => q.zero),
    [null, null, 'author'],
  );
  s = settle(s, '13', 'posted', later(0.3));
  assert.equal(replyXp({ ...s.rounds[0].quests[2], out: { reply: 'r', views: 5000 } }), 0);
});

test('Q5.2 a reply pays 5 once found, +5 at 100 views, +15 at 1,000, 25 for an author reply', () => {
  const q = (out) => replyXp({ status: 'posted', bonus: 0, out });
  assert.deepEqual(
    [
      q(undefined),
      q({ reply: 'r', views: 99 }),
      q({ reply: 'r', views: 100 }),
      q({ reply: 'r', views: 1000 }),
      q({ reply: 'r', views: 3, back: true }),
    ],
    [0, 5, 10, 25, 30],
  );
  assert.equal(replyXp({ bonus: 5, boost: 2, out: { reply: 'r', views: 0 } }), 12);
});

test('Q5.1 the return replays only fetched outcomes, once each, newest first', () => {
  let { save } = fresh();
  for (const [id, h] of [
    ['11', 0.1],
    ['12', 0.2],
    ['13', 0.3],
  ])
    save = settle(save, id, 'posted', later(h));
  assert.deepEqual(returnQueue(save, later(1)), [], 'nothing fetched: no return');
  save = applyCheck(
    save,
    {
      handle: '@me',
      tweets: [tw('r11', 'me', '11', 0.1, 40), tw('r13', 'me', '13', 0.3, 214), tw('b11', 'Maya', '11', 2)],
      recruits: ['maya'],
    },
    later(3),
  );
  const q = returnQueue(save, later(3));
  assert.deepEqual(
    q.map((f) => [f.quest, f.enemy.state, f.enemy.damage, f.crit, f.camp, f.xp]),
    [
      ['13', 'felled', 214, false, null, 10],
      ['11', 'felled', 80, true, 'maya', 30],
    ],
  );
  save = openReturn(save, later(3)).save;
  assert.deepEqual(returnQueue(save, later(3)), [], 'two returns in one day show only what is new');
  assert.deepEqual(save.bestiary, { 25: { joke: { n: 1, elite: 0 }, question: { n: 1, elite: 0 } } });
});

test('Q5.4 the chest seals at round end and opens once every reply has a 12h check or is 48h unfound', () => {
  let { save } = fresh();
  for (const [id, h] of [
    ['11', 0.1],
    ['12', 0.2],
    ['13', 0.3],
  ])
    save = settle(save, id, 'posted', later(h));
  assert.equal(save.rounds[0].sealedAt, later(0.3).toISOString());
  const check = (h, extra = []) =>
    applyCheck(
      save,
      { handle: 'me', tweets: [tw('r11', 'me', '11', 0.1, 150), tw('r13', 'me', '13', 0.3, 20), ...extra] },
      later(h),
    );
  save = check(6);
  assert.deepEqual(openReturn(save, later(6)).chests, [], 'not yet 12h after posting');
  save = check(13);
  assert.deepEqual(openReturn(save, later(13)).chests, [], 'reply 12 still unfound and under 48h');
  const r = openReturn(save, later(49));
  assert.equal(r.chests.length, 1);
  // 10 + 5 = 15 rested x1.25 = 19, +50 for the flame
  assert.deepEqual([r.chests[0].xp, r.save.xp, r.chests[0].lines.map((l) => l.xp)], [69, 69, [10, 0, 5]]);
  assert.equal(roundChest(r.save.rounds[0]).sealed, false);
  // Results that keep growing pay at the next return as one line.
  const grown = applyCheck(r.save, { handle: 'me', tweets: [tw('r13', 'me', '13', 0.3, 120)] }, later(50));
  const again = openReturn(grown, later(50));
  assert.deepEqual([again.late, again.chests.length, again.save.xp], [5, 0, 74]);
});

test('Q5.13 a settled round has a sealed chest with strikes, combo, cost and when it opens', () => {
  let { save } = fresh({ costUsd: 0.004 });
  for (const id of ['11', '12']) save = settle(save, id, 'posted', later(1));
  save = settle(save, '13', 'skipped', later(1));
  const c = roundChest(save.rounds[0]);
  assert.deepEqual(
    [c.sealed, c.posted, c.bestCombo, c.costUsd, c.opensAt],
    [true, 2, 2, 0.004, later(13).toISOString()],
  );
});

test('a reply found on X without the Posted tap counts as posted', () => {
  const { save } = fresh();
  const s = applyCheck(
    save,
    { handle: 'me', tweets: [tw('r12', 'me', '12', 0.5, 30, '@kofi The real pick is the spec.')] },
    later(1),
  );
  const q = s.rounds[0].quests[1];
  assert.deepEqual([q.status, q.settledAt, q.out.reply, q.out.views], ['posted', later(0.5).toISOString(), 'r12', 30]);
});

test('Q5.9 a reply not found at its first check asks once for its link; Not now closes the row', () => {
  let { save } = fresh();
  save = settle(save, '11', 'posted', later(0.1));
  assert.deepEqual(askLink(save, later(1)), [], 'before the first check nothing is asked');
  save = applyCheck(save, { handle: 'me', tweets: [] }, later(1));
  assert.deepEqual(
    askLink(save, later(1)).map((q) => q.postId),
    ['11'],
  );
  const pasted = paste(save, '11', 'https://x.com/me/status/777?s=20');
  assert.deepEqual([pasted.rounds[0].quests[0].out.reply, askLink(pasted, later(1)).length], ['777', 0]);
  assert.equal(askLink(paste(save, '11'), later(1)).length, 0);
  assert.equal(askLink(save, later(49)).length, 0, '48h unfound leaves the chest');
});

test('rounds ended before flow 5 become opened chests', () => {
  const old = { xp: 0, rounds: [{ n: 1, quests: [{ postId: '1', status: 'posted', settledAt: t0.toISOString() }] }] };
  const s = migrate(old);
  assert.equal(s.rounds[0].chest.migrated, true);
  assert.deepEqual(openReturn(s, later(60)).chests, []);
});
