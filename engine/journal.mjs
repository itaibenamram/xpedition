// Pure: the journal (flow 6). The player's own lines load the skill cards. Nothing here calls Claude.
import { kinds } from './brief.mjs';
import { JOURNAL, SKILL_SLOTS } from './rules.mjs';

const HOUR = 3_600_000;
const STOP = new Set(
  'about after again also always been before being both could does doing done each even ever every from going have having here into just like made make many more most much never only other over really same some such than that their them then there these they thing things this those very want were what when where which while will with would your yours keep keeps instead'.split(
    ' ',
  ),
);
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|s)$/, '') : w);

/** Topic words of a text: lowercased, 4+ letters, no filler words, plurals and -ing folded. */
export const topics = (text = '') => [
  ...new Set((text.toLowerCase().match(/[a-z0-9']+/g) ?? []).filter((w) => w.length >= 4 && !STOP.has(w)).map(stem)),
];

/** A short name for an entry: the first words of its first clause. */
export const label = (text = '') =>
  text
    .trim()
    .split(/[.,;:!?\n]/)[0]
    .split(/\s+/)
    .slice(0, 4)
    .join(' ');

const KIND = [
  ['prompt', /\bprompts?\b/i],
  ['tried-it', /\b(tried|trying|switched|started using|moved to|tested)\b/i],
  ['story', /\b(once|yesterday|last (week|night|month|year)|when i|ago)\b/i],
  ['challenge', /\b(stuck|struggl\w*|keeps? (breaking|failing)|can't|cannot|hard to|problem|pain|limits?)\b/i],
  ['idea', /\b(what if|my idea|imagine|should exist|want to build)\b/i],
  ['project', /\b(built|shipped|launched|building|released)\b/i],
];
/** The kind of a new line, guessed from its words (Q6.8); the player can change it. */
export const guessKind = (text = '') => KIND.find(([, re]) => re.test(text))?.[0] ?? 'take';

/** Add a line to the journal (Q6.8): a kind and topic words from the script, no Claude call. */
export function addEntry(journal = [], text, { now = new Date(), source = 'line' } = {}) {
  const t = String(text ?? '')
    .trim()
    .slice(0, 400);
  if (!t) return journal;
  const n = Math.max(0, ...journal.map((e) => Number(e.id.slice(1)) || 0)) + 1;
  return [
    ...journal,
    { id: `j${n}`, text: t, kind: guessKind(t), topics: topics(t).slice(0, 8), at: now.toISOString(), source },
  ];
}

/** Change an entry's kind or keeper mark, or drop it (`patch` null). */
export const editEntry = (journal = [], id, patch) =>
  patch ? journal.map((e) => (e.id === id ? { ...e, ...patch } : e)) : journal.filter((e) => e.id !== id);

/**
 * Where an entry stands (Q6.6): 'aged' past 30 days unless a keeper, 'resting' (with replies left) after it was
 * used in a posted reply, until 15 more replies are posted or 24 hours pass, else 'ready'.
 */
export function stateOf(e, { posted = 0, now = new Date() } = {}) {
  if (!e.keeper && now - Date.parse(e.at) > JOURNAL.ageDays * 24 * HOUR) return { state: 'aged' };
  const left = JOURNAL.restReplies - (posted - (e.usedPosted ?? 0));
  if (e.usedAt && left > 0 && now - Date.parse(e.usedAt) < JOURNAL.restH * HOUR) return { state: 'resting', left };
  return { state: 'ready' };
}

/** An entry's level (Q6.9): only from fetched outcomes of replies that used it. Null = still checking. */
export const levelOf = (e) => (e.seen ? 1 + (e.wins ?? 0) : null);

/** How many more lines a thin journal asks for (Q6.10). It gates nothing. */
export const thin = (journal = []) => Math.max(0, JOURNAL.thin - journal.length);

/** How well an entry suits a skill, from what the skill's own rule needs: 0 never, 1 fine, 2 made for it. */
const suits = (s, e) => {
  if (s.lint.digit) return /\d/.test(e.text) ? 2 : 0;
  if (s.lint.me)
    return e.kind === 'prompt' ? 0 : ['story', 'tried-it', 'project', 'challenge'].includes(e.kind) ? 2 : 1;
  if (s.lint.steps) return ['tried-it', 'prompt'].includes(e.kind) ? 2 : 1;
  if (s.lint.push || s.lint.or) return ['take', 'challenge', 'idea'].includes(e.kind) ? 2 : 0;
  return 1;
};

/** The ready entry that best matches a post for a skill: suited first, then by shared topic words; null when none does (Q6.1). */
export function matchEntry(post, s, journal = [], ctx = {}, taken = []) {
  const words = new Set(topics(post.text));
  return (
    journal
      .filter((e) => !taken.includes(e.id) && stateOf(e, ctx).state === 'ready' && suits(s, e))
      .map((e) => ({ e, fit: suits(s, e), n: e.topics.filter((t) => words.has(t)).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.fit - a.fit || b.n - a.n || Date.parse(b.e.at) - Date.parse(a.e.at))[0]?.e ?? null
  );
}

const postedQuests = (save) =>
  (save.rounds ?? [])
    .flatMap((r) => r.quests)
    .filter((q) => q.status === 'posted' && q.settledAt)
    .sort((a, b) => Date.parse(a.settledAt) - Date.parse(b.settledAt));

/** At most 4 of the last 10 posted replies use a journal entry (D-18); past that the hand deals basics. */
export const selfShareFull = (save) =>
  postedQuests(save)
    .slice(-JOURNAL.selfShare.of)
    .filter((q) => q.entry).length >= JOURNAL.selfShare.max;

/**
 * The hand for one post (Q6.1): a class skill is dealt only with a matching entry, and names it; basics need none
 * and one is always there. The ultimate is offered only when `ult` is true (once per round).
 * @returns {{ skill: string, entry?: string }[]}
 */
export function deal(post, unlocked, save, { now = new Date(), ult = false } = {}) {
  const fit = kinds(post.text);
  const score = (s) => (s.ult ? 6 : 0) + 3 * s.fits.filter((f) => fit.includes(f)).length;
  const ranked = (list) => list.map((s, i) => ({ s, v: score(s), i })).sort((a, b) => b.v - a.v || a.i - b.i);
  const ctx = { posted: save.posted ?? 0, now };
  const taken = [];
  const cards = [];
  // A skill holding an entry made for it goes first, so a story loads the story skill, not the steps one.
  const open = unlocked.filter((x) => x.cls && (!x.ult || ult));
  while (!selfShareFull(save) && cards.length < SKILL_SLOTS - 1) {
    const best = open
      .filter((x) => !cards.some((c) => c.skill === x.id))
      .map((x, i) => ({ s: x, i, e: matchEntry(post, x, save.journal, ctx, taken) }))
      .filter((x) => x.e)
      .map((x) => ({ ...x, v: score(x.s) + 4 * (suits(x.s, x.e) - 1) }))
      .sort((a, b) => b.v - a.v || a.i - b.i)[0];
    if (!best) break;
    taken.push(best.e.id);
    cards.push({ skill: best.s.id, entry: best.e.id });
  }
  const basics = ranked(unlocked.filter((x) => !x.cls)).map(({ s }) => ({ skill: s.id }));
  return [...cards, ...basics].slice(0, SKILL_SLOTS);
}

/** Posts with their hands. The ultimate goes to the round's best-ranked post only. */
export const dealRound = (posts, unlocked, save, now = new Date()) =>
  posts.map((p, i) => ({ ...p, skills: deal(p, unlocked, save, { now, ult: i === 0 }) }));

/** Mark an entry used by a posted reply: it rests from here (Q6.6). `posted` is the count after this reply. */
export const useEntry = (journal = [], id, { posted = 0, now = new Date() } = {}) =>
  journal.map((e) =>
    e.id === id ? { ...e, uses: (e.uses ?? 0) + 1, usedAt: now.toISOString(), usedPosted: posted } : e,
  );

/**
 * Up to 3 of the player's own replies for a draft (Q6.3), chosen by post kind and topic: replies they changed,
 * wrote from a rough line or by hand. A reply posted exactly as drafted is never one (D-17).
 */
export function examples(save, post, n = JOURNAL.examples) {
  const kind = kinds(post.text)[0];
  const words = new Set(topics(post.text));
  return postedQuests(save)
    .filter((q) => q.own && q.final && q.postId !== post.id)
    .map((q, i) => ({ q, i, v: (q.kind === kind ? 2 : 0) + topics(q.final).filter((t) => words.has(t)).length }))
    .sort((a, b) => b.v - a.v || b.i - a.i)
    .slice(0, n)
    .map((x) => x.q.final);
}

/**
 * Feed fetched outcomes to the entries (Q6.9): a found reply that used an entry marks it seen, and an author
 * reply or a follow on it is a win, counted once per reply.
 */
export function outcomes(save) {
  if (!save.journal?.length) return save;
  let journal = save.journal;
  const rounds = (save.rounds ?? []).map((r) => ({
    ...r,
    quests: r.quests.map((q) => {
      if (!q.entry || !q.out?.reply) return q;
      const win = (q.out.back || q.out.followed) && !q.won;
      journal = journal.map((e) => (e.id === q.entry ? { ...e, seen: true, wins: (e.wins ?? 0) + (win ? 1 : 0) } : e));
      return win ? { ...q, won: true } : q;
    }),
  }));
  return { ...save, journal, rounds };
}
