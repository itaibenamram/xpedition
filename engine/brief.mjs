// Pure: what Claude reads to write one reply (flow 6). One card, one brief: the post, the skill's rule,
// one journal entry word for word, and a few replies the player really wrote. Nothing else.
import { JOURNAL, LINT } from './rules.mjs';

/** What a post is asking for, from its text: question, help, joke, else a take. */
export function kinds(text = '') {
  const out = [];
  if (text.includes('?')) out.push('question');
  if (/\b(how|help|stuck|recommend|tool|tools|anyone|best way)\b/i.test(text)) out.push('help');
  if (/\b(lol|lmao)\b|😂|🤣|💀/i.test(text)) out.push('joke');
  if (!out.length) out.push('take');
  return out;
}

/**
 * The brief for one lifted card (Q6.3): the full post, the skill's rule, the one entry as written (none for a
 * basic card) and up to 3 of the player's own replies.
 */
export const cardBrief = ({ post, skill: s, entry = null, examples = [], voice = '' }) => ({
  post: post.text,
  skill: { id: s.id, rule: s.rule },
  ...(entry ? { entry: entry.text } : {}),
  examples: examples.slice(0, JOURNAL.examples),
  voice: voice.trim(),
});

/** The brief for a rough line (Q6.5): the post and the player's words. No journal entry. */
export const roughBrief = ({ post, words, examples = [], voice = '' }) => ({
  post: post.text,
  rough: String(words).trim(),
  examples: examples.slice(0, JOURNAL.examples),
  voice: voice.trim(),
});

const SHAPE = `${LINT.minWords}-${LINT.maxWords} words, no hashtags, no em dashes, no links.`;
const OWN = 'Say nothing about the player that is not in it: never invent a personal detail.';
const EX = '"examples" are replies the player wrote: match how they sound, never reuse their lines.';

/** The prompt of the one Claude call a brief makes. */
export const briefPrompt = (b) =>
  [
    b.rough
      ? `Tidy the player's rough words in "rough" into ONE reply to the post on X. Keep their point and their words; add nothing. ${OWN}`
      : `Write ONE reply to the post on X, as the player, following the skill's rule. ${
          b.entry ? `Build it on "entry", the player's own words. ${OWN}` : 'Say nothing about the player.'
        }`,
    `${SHAPE} ${EX}`,
    JSON.stringify(b, null, 1),
    'Answer with JSON only: {"draft": "..."}',
  ].join('\n');
