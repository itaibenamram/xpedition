import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { addEntry } from '../engine/journal.mjs';
import { normalize } from '../engine/rank.mjs';
import { newSave } from '../engine/score.mjs';
import { draftCard, journalAdd, nextRound, roughDraft, tap } from './round.js';

const now = new Date('2026-12-09T10:00:00Z');
const posts = normalize(JSON.parse(readFileSync(new URL('../engine/fixtures/search.json', import.meta.url))));
const AGENTS = 'I once let claude code write 20,000 lines of tests for my side project.';

/** A desk database in memory, and a Claude that counts its calls. */
function desk(answer = () => ({ draft: 'Claude Code for me. It plans first and I read the plan.' })) {
  const docs = {
    'pool/current': { at: now.toISOString(), posts },
    'save/main': { ...newSave(), journal: addEntry([], AGENTS, { now }) },
  };
  const db = {
    doc: (path) => ({
      get: async () => ({ exists: path in docs, data: () => structuredClone(docs[path]) }),
      set: async (v) => {
        docs[path] = structuredClone(v);
      },
      update: async (v) => Object.assign(docs[path], v),
    }),
  };
  const prompts = [];
  const sample = { json: async (p) => (prompts.push(p), answer(prompts.length)) };
  return { db, mcp: null, sample, prompts, save: () => docs['save/main'] };
}

test('Q6.2 building a round makes no Claude call; a lifted card makes one, and lifting it again none', async () => {
  const d = desk((n) => ({
    draft:
      n === 1
        ? 'Claude Code for me. It plans first and I read the plan.'
        : 'Agents follow a short spec far better than a long one.',
  }));
  const { round } = await nextRound(d, now);
  assert.equal(d.prompts.length, 0);
  assert.equal(round.claudeCalls, 0);
  const id = round.quests[0].postId;
  await draftCard(d, id, 0);
  const again = await draftCard(d, id, 0);
  assert.equal(d.prompts.length, 1);
  assert.equal(again.rounds[0].claudeCalls, 1);
  assert.ok(again.rounds[0].quests[0].moves[0].draft);
  await draftCard(d, id, 1);
  assert.equal(d.prompts.length, 2, 'another card makes its own call');
});

test('Q6.3 the call for a loaded card carries the full post and its one entry word for word', async () => {
  const d = desk(() => ({ draft: 'I once let it write 20,000 lines of tests. Now I read the plan first.' }));
  const { round } = await nextRound(d, now);
  const q = round.quests.find((x) => x.moves.some((m) => m.entry));
  assert.ok(q, 'a post about claude code is dealt a card loaded with the entry');
  await draftCard(
    d,
    q.postId,
    q.moves.findIndex((m) => m.entry),
  );
  assert.ok(d.prompts[0].includes(JSON.stringify(AGENTS)) && d.prompts[0].includes(JSON.stringify(q.text)));
});

test('Q6.5 a rough line makes one call with the post and my words, and no journal entry', async () => {
  const d = desk(() => ({ draft: 'Short contract and a clear goal. Giant specs never get read.' }));
  const { round } = await nextRound(d, now);
  const save = await roughDraft(d, round.quests[0].postId, 'short contract, clear goal, no giant specs');
  assert.equal(d.prompts.length, 1);
  assert.ok(d.prompts[0].includes('short contract, clear goal, no giant specs') && !d.prompts[0].includes('"entry"'));
  assert.equal(save.rounds[0].quests[0].rough.draft, 'Short contract and a clear goal. Giant specs never get read.');
});

test('Q6.11 a failed draft throws so the desk offers Retry; a reply written by hand earns the same', async () => {
  const down = desk(() => {
    throw Object.assign(new Error('rate limited'), { code: 'rate_limited' });
  });
  const { round } = await nextRound(down, now);
  const id = round.quests[0].postId;
  await assert.rejects(draftCard(down, id, 0), /rate limited/);
  const bad = desk(() => ({ draft: 'Yes!' }));
  await nextRound(bad, now);
  await assert.rejects(draftCard(bad, id, 0), /broke a rule: length/);
  assert.equal(bad.save().rounds[0].quests[0].moves[0].draft, undefined);
  const save = await tap(bad.db, id, 'posted', -1, 'Claude Code. I want a team, not a faster me.');
  const q = save.rounds[0].quests[0];
  assert.deepEqual(
    [q.status, q.xp, q.final, q.own],
    ['posted', 5, 'Claude Code. I want a team, not a faster me.', true],
  );
});

test('Q6.8 a line added in the desk lands in the journal with no Claude call', async () => {
  const d = desk();
  const save = await journalAdd(d.db, 'I tried dictating my specs by voice.');
  assert.deepEqual([save.journal.length, save.journal[1].kind, d.prompts.length], [2, 'tried-it', 0]);
});
