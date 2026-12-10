import assert from 'node:assert/strict';
import { test } from 'node:test';
import { briefPrompt, cardBrief, roughBrief } from './brief.mjs';
import { lintDraft } from './round.mjs';
import { skill } from './rules.mjs';

const post = {
  id: '1',
  text: 'My agent rewrote half my app instead of asking me one question.\n\nHow do you keep yours on a leash?',
};
const entry = {
  id: 'j1',
  text: 'An agent once wrote me 20,000 lines of tests because it thought that was a good idea.',
};
const mine = ['one', 'two', 'three', 'four'];

test('Q6.3 a card brief holds the full post, the rule, the one entry word for word and up to 3 own replies', () => {
  const b = cardBrief({ post, skill: skill('workshop-tale'), entry, examples: mine, voice: ' Short, casual. ' });
  assert.deepEqual(b, {
    post: post.text,
    skill: { id: 'workshop-tale', rule: skill('workshop-tale').rule },
    entry: entry.text,
    examples: ['one', 'two', 'three'],
    voice: 'Short, casual.',
  });
  const prompt = briefPrompt(b);
  assert.ok(prompt.includes(JSON.stringify(entry.text)) && prompt.includes('never invent a personal detail'));
  assert.equal(cardBrief({ post, skill: skill('answer') }).entry, undefined, 'a basic card carries no entry');
});

test("Q6.5 a rough brief holds the post and the player's words, and no journal entry", () => {
  const b = roughBrief({ post, words: ' short contract, clear goal, no giant specs ', examples: mine });
  assert.deepEqual(Object.keys(b), ['post', 'rough', 'examples', 'voice']);
  assert.equal(b.rough, 'short contract, clear goal, no giant specs');
  assert.ok(briefPrompt(b).startsWith("Tidy the player's rough words"));
  // Its result passes the same lint as any draft.
  assert.deepEqual(
    lintDraft({
      postId: '1',
      draft: 'Short contract and a clear goal. I stopped writing giant specs.',
      confidence: 75,
    }),
    [],
  );
  assert.ok(lintDraft({ postId: '1', draft: 'Short contract, see mysite.com', confidence: 75 }).includes('link'));
});
