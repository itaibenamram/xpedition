import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drafted } from './fixtures/drafted.mjs';
import { addEntry, deal, editEntry, examples, levelOf, outcomes, stateOf, thin } from './journal.mjs';
import { answerSave, intentUrl, saveAsk, setDraft, settle, startRound } from './round.mjs';
import { JOURNAL } from './rules.mjs';
import { newSave } from './score.mjs';
import { unlockedSkills } from './stats.mjs';

const now = new Date('2026-12-10T10:00:00Z');
const days = (n) => new Date(now.getTime() + n * 86_400_000);
const post = {
  id: '1',
  author: 'dev_maya',
  followers: 3100,
  ageMin: 12,
  replies: 4,
  pool: 'follow',
  text: 'My agent rewrote half my app instead of asking me one question. How do you keep yours on a leash?',
};
const TESTS = 'An agent once wrote me 20,000 lines of tests because it thought that was a good idea.';
const builder = unlockedSkills('builder', 5, { GRIT: 10 });
const withJournal = (...lines) => ({
  ...newSave(),
  journal: lines.reduce((j, t) => addEntry(j, t, { now: days(-1) }), []),
});

test('Q6.8 adding a line makes an entry with a kind and topic words, with no Claude call', () => {
  const j = addEntry([], `  ${TESTS} `, { now });
  assert.deepEqual([j[0].id, j[0].kind, j[0].source, j[0].text], ['j1', 'story', 'line', TESTS]);
  assert.ok(j[0].topics.includes('agent') && j[0].topics.includes('test'));
  assert.equal(addEntry(j, '   ').length, 1, 'an empty line adds nothing');
  assert.equal(addEntry(j, 'I tried dictating my specs by voice.')[1].kind, 'tried-it');
  assert.equal(editEntry(j, 'j1', { kind: 'take' })[0].kind, 'take');
  assert.equal(editEntry(j, 'j1', null).length, 0);
});

test('Q6.1 a class skill is dealt only with a matching ready entry and names it; basics need none', () => {
  const none = deal(post, builder, newSave(), { now });
  assert.deepEqual(
    none.map((m) => m.skill),
    ['answer', 'add'],
    'an empty journal deals the basics only',
  );
  const save = withJournal(TESTS, 'My sourdough starter finally doubled in size.');
  const hand = deal(post, builder, save, { now });
  assert.deepEqual(hand[0], { skill: 'workshop-tale', entry: 'j1' });
  assert.ok(
    hand.some((m) => m.skill === 'answer' && !m.entry),
    'a basic card is always there',
  );
  assert.ok(!hand.some((m) => m.entry === 'j2'), 'an entry that does not match the post loads no card');
  const resting = {
    ...save,
    posted: 3,
    journal: save.journal.map((e) => ({ ...e, usedAt: now.toISOString(), usedPosted: 3 })),
  };
  assert.ok(
    deal(post, builder, resting, { now }).every((m) => !m.entry),
    'a resting entry loads no card',
  );
  assert.ok(
    deal(post, builder, save, { now: days(40) }).every((m) => !m.entry),
    'an aged entry loads no card',
  );
});

test('Q6.6 a used entry rests for 15 posted replies or 24 hours; past 30 days it stops matching unless a keeper', () => {
  const [e] = addEntry([], TESTS, { now });
  assert.equal(stateOf(e, { posted: 0, now }).state, 'ready');
  const used = { ...e, usedAt: now.toISOString(), usedPosted: 10 };
  assert.deepEqual(stateOf(used, { posted: 16, now: days(0.5) }), { state: 'resting', left: 9 });
  assert.equal(stateOf(used, { posted: 10 + JOURNAL.restReplies, now: days(0.5) }).state, 'ready');
  assert.equal(stateOf(used, { posted: 11, now: days(1.01) }).state, 'ready');
  assert.equal(stateOf(e, { now: days(JOURNAL.ageDays + 1) }).state, 'aged');
  assert.equal(stateOf({ ...e, keeper: true }, { now: days(JOURNAL.ageDays + 1) }).state, 'ready');
  // Posting a reply drafted from the entry is what starts its rest.
  let save = withJournal(TESTS);
  save = startRound(save, { posts: [{ ...post, skills: deal(post, builder, save, { now }) }], size: 5, now }).save;
  save = setDraft(save, '1', 0, 'Mine once wrote 20,000 lines of tests I never asked for.').save;
  save = settle(save, '1', 'posted', now, 0);
  assert.equal(stateOf(save.journal[0], { posted: save.posted, now }).state, 'resting');
  assert.equal(save.rounds[0].quests[0].entry, 'j1');
});

test('Q6.4 Reply on X carries the text as written; Posted keeps it beside its draft', () => {
  const draft = 'Mine wrote 20,000 lines of tests I never asked for.';
  const final = 'Mine once wrote 20,000 lines of tests because it thought that was "a good idea".';
  assert.equal(new URL(intentUrl('1', final)).searchParams.get('text'), final);
  let { save } = drafted(newSave(), {
    posts: [post],
    drafts: [{ postId: '1', moves: [{ skill: 'workshop-tale', draft }] }],
    size: 5,
    now,
  });
  save = settle(save, '1', 'posted', now, 0, final);
  const q = save.rounds[0].quests[0];
  assert.deepEqual([q.moves[0].draft, q.final, q.own], [draft, final, true]);
});

test('Q6.7 a rough, hand-written or heavily changed reply asks "Save to journal?" once', () => {
  const draft = 'Mine wrote 20,000 lines of tests I never asked for.';
  const start = () =>
    drafted(newSave(), {
      posts: [post],
      drafts: [{ postId: '1', moves: [{ skill: 'workshop-tale', draft }] }],
      size: 5,
      now,
    }).save;
  const asDrafted = settle(start(), '1', 'posted', now, 0, draft).rounds[0].quests[0];
  assert.equal(saveAsk(asDrafted), false);
  assert.equal(saveAsk(settle(start(), '1', 'posted', now, 0, `${draft} Never again.`).rounds[0].quests[0]), false);
  const own = 'Short contract and a clear goal. I stopped writing giant specs I never read.';
  let save = settle(start(), '1', 'posted', now, -1, own);
  assert.equal(save.rounds[0].quests[0].bonus, 0, 'a reply in my own words earns no class bonus');
  assert.equal(saveAsk(save.rounds[0].quests[0]), true);
  const rewritten = settle(start(), '1', 'posted', now, 0, own);
  assert.equal(saveAsk(rewritten.rounds[0].quests[0]), true);
  assert.deepEqual(answerSave(rewritten, '1', false, now).journal, undefined, 'Not now saves nothing');
  save = answerSave(save, '1', true, now);
  assert.deepEqual([save.journal[0].text, save.journal[0].source], [own, 'edit']);
  assert.equal(saveAsk(save.rounds[0].quests[0]), false);
  assert.equal(answerSave(save, '1', true, now).journal.length, 1, 'it never asks or saves twice');
});

test('Q6.3 examples are only replies the player changed or wrote, never one posted as drafted', () => {
  const posts = ['1', '2', '3'].map((id) => ({ ...post, id }));
  const draft = (n) => `Reply number ${n} about keeping an agent on a short leash.`;
  let { save } = drafted(newSave(), {
    posts,
    drafts: posts.map((p) => ({ postId: p.id, draft: `${draft(p.id)} ${'xyz'.repeat(Number(p.id))}` })),
    size: 5,
    now,
  });
  save = settle(save, '1', 'posted', now, 0);
  save = settle(save, '2', 'posted', days(0.01), 0, 'I keep the agent on a one page contract.');
  save = settle(save, '3', 'posted', days(0.02), -1, 'Plan first, then it builds.');
  assert.deepEqual(examples(save, { ...post, id: '9' }), [
    'I keep the agent on a one page contract.',
    'Plan first, then it builds.',
  ]);
});

test('Q6.9 an entry is "checking" until an outcome is fetched; author replies and follows level it', () => {
  let save = withJournal(TESTS);
  assert.equal(levelOf(save.journal[0]), null);
  save = startRound(save, { posts: [{ ...post, skills: deal(post, builder, save, { now }) }], size: 5, now }).save;
  save = setDraft(save, '1', 0, 'Mine once wrote 20,000 lines of tests I never asked for.').save;
  save = settle(save, '1', 'posted', now, 0);
  assert.equal(levelOf(outcomes(save).journal[0]), null, 'posting alone gives no level');
  const found = (out) => ({
    ...save,
    rounds: save.rounds.map((r) => ({ ...r, quests: r.quests.map((q) => ({ ...q, out })) })),
  });
  assert.equal(levelOf(outcomes(found({ reply: 'r1', views: 900 })).journal[0]), 1);
  const won = outcomes(found({ reply: 'r1', back: true }));
  assert.equal(levelOf(won.journal[0]), 2);
  assert.equal(levelOf(outcomes(won).journal[0]), 2, 'one reply counts once');
});

test('Q6.10 under 5 entries the journal asks for more, and a round still plays', () => {
  const save = withJournal(TESTS, 'I tried dictating specs by voice.');
  assert.equal(thin(save.journal), 3);
  assert.equal(thin(Array.from({ length: 5 }, (_, i) => ({ id: `j${i}` }))), 0);
  const { round } = startRound(newSave(), {
    posts: [{ ...post, skills: deal(post, builder, newSave(), { now }) }],
    size: 5,
    now,
  });
  assert.deepEqual(
    round.quests[0].moves.map((m) => m.skill),
    ['answer', 'add'],
  );
});

test('D-18 past 4 of the last 10 posted replies using an entry, the hand deals basics', () => {
  const save = withJournal(TESTS);
  const quests = Array.from({ length: 4 }, (_, i) => ({
    postId: `p${i}`,
    status: 'posted',
    settledAt: now.toISOString(),
    entry: 'j9',
  }));
  assert.ok(deal(post, builder, { ...save, rounds: [{ quests }] }, { now }).every((m) => !m.entry));
  assert.ok(deal(post, builder, { ...save, rounds: [{ quests: quests.slice(1) }] }, { now }).some((m) => m.entry));
});
