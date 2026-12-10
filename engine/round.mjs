// Pure: build a round with no drafts, lint the one draft a lifted card gets, and keep the player's final words.
import { enemyOf, weakTo } from './enemy.mjs';
import { addEntry, useEntry } from './journal.mjs';
import { isRested } from './pace.mjs';
import { BONUS, DIVERGE, JOURNAL, LINT, QUALITY, STATS, skill, XP } from './rules.mjs';
import { trail } from './trail.mjs';

const words = (s) => s.trim().split(/\s+/).filter(Boolean);
const opener = (s) => (s.toLowerCase().match(/[a-z0-9']+/g) ?? []).slice(0, LINT.openerWords).join(' ');

/** Reasons a draft fails lint; empty when it passes (Q1.3). */
export function lintDraft(d, pastOpeners = []) {
  const why = [];
  if (typeof d.draft !== 'string' || typeof d.postId !== 'string') return ['malformed'];
  const n = words(d.draft).length;
  const lo = d.draft.toLowerCase();
  if (n < LINT.minWords || n > LINT.maxWords) why.push(`length ${n}`);
  if (!(d.confidence >= LINT.minConfidence)) why.push(`confidence ${d.confidence}`);
  if (LINT.bannedOpeners.some((b) => lo.startsWith(b))) why.push('banned opener');
  const filler = LINT.filler.filter((f) => new RegExp(`\\b${f}\\b`).test(lo));
  if (filler.length) why.push(`filler: ${filler.join(', ')}`);
  if (pastOpeners.includes(opener(d.draft))) why.push(`opener reused: ${opener(d.draft)}`);
  if (/[—#]/.test(d.draft)) why.push('em dash or hashtag');
  if (hasLink(d.draft)) why.push('link');
  return why;
}

/** A link in a reply, written out or shortened by X (Q5.3). */
export const hasLink = (s = '') =>
  /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|io|dev|ai|app|co|so|net|org|xyz|ly|gg|me)\b/i.test(s);

const lower = (s) => s.toLowerCase().match(/[a-z0-9']+/g) ?? [];
const pairs = (s) => {
  const w = lower(s);
  return new Set(w.slice(1).map((x, i) => `${w[i]} ${x}`));
};

/** Reasons a draft breaks its skill's own rule (Q1.12); empty when it follows it. */
export function lintSkill(draft, s, post = {}) {
  if (!s) return ['unknown skill'];
  const L = s.lint;
  const why = [];
  const q = draft.includes('?');
  const lo = draft.toLowerCase();
  if (L.question === true && !draft.trim().endsWith('?')) why.push('needs a question');
  if (L.question === false && q) why.push('no question here');
  if (L.lead && !/^[^?]+[.!]\s/.test(draft)) why.push('fact first');
  if (L.or && !/\bor\b/.test(lo)) why.push('needs an either/or');
  if (L.maxWords && words(draft).length > L.maxWords) why.push(`over ${L.maxWords} words`);
  if (L.me && !/\b(i|i'm|i've|i'd|my|me|we|our)\b/.test(lo)) why.push('needs your own story');
  if (L.digit && !/\d/.test(draft)) why.push('needs a number');
  if (L.steps && (draft.match(/(^|\s)\d[.)]|\bthen\b|->|→/g) ?? []).length < L.steps - 1)
    why.push(`needs ${L.steps} steps`);
  if (L.echo && ![...pairs(draft)].some((p) => pairs(post.text ?? '').has(p))) why.push('echo a line from the post');
  if (L.like && !/\b(like|as if|as though)\b/.test(lo)) why.push('needs an analogy');
  if (L.push && !/\b(but|because|disagree|actually|not|isn't|don't)\b/.test(lo)) why.push('needs a pushback');
  if (L.will && !/\b(i'll|i will|we'll|i'm going to|by (monday|friday|next|the end))\b/.test(lo))
    why.push('needs a commitment');
  return why;
}

/** Share of words two drafts have in common, against the shorter one (Q1.12). */
export function overlap(a, b) {
  const A = new Set(lower(a));
  const B = new Set(lower(b));
  const shared = [...A].filter((w) => B.has(w)).length;
  return shared / Math.max(1, Math.min(A.size, B.size));
}

/** The words a posted quest went out with: the player's final text, else its draft. */
export const sent = (q) => q.final ?? q.moves?.[q.chosen ?? 0]?.draft ?? q.rough?.draft ?? q.draft ?? '';

/**
 * Why a reply earns 0 XP, or null (Q5.3): it has a link, it shares over half its words with one of the
 * last 20 posted replies, or it is the 3rd reply to one author that day.
 */
export function zeroWhy(save, q, text, at) {
  if (hasLink(text)) return 'link';
  const body = text.replace(/^(@\w+\s+)+/, '');
  const posted = (save.rounds ?? [])
    .flatMap((r) => r.quests)
    .filter((x) => x.status === 'posted' && x.postId !== q.postId && x.settledAt)
    .sort((a, b) => Date.parse(a.settledAt) - Date.parse(b.settledAt));
  if (posted.slice(-QUALITY.repeatOf).some((x) => overlap(sent(x), body) > QUALITY.repeatShare)) return 'repeat';
  const day = at.toISOString().slice(0, 10);
  const same = posted.filter(
    (x) => x.author?.toLowerCase() === q.author?.toLowerCase() && x.settledAt.startsWith(day) && !x.zero,
  ).length;
  return same >= QUALITY.sameAuthorPerDay ? 'author' : null;
}

/** X intent link that opens the composer with the text as written (Q1.4, Q6.4). Posting stays with the player. */
export const intentUrl = (postId, text) =>
  `https://x.com/intent/post?in_reply_to=${encodeURIComponent(postId)}&text=${encodeURIComponent(text)}`;

const pastOpeners = (save) =>
  (save.rounds ?? [])
    .flatMap((r) => r.quests.flatMap((q) => (q.moves ?? [q]).map((m) => m.draft)))
    .filter(Boolean)
    .slice(-LINT.openerWindow)
    .map(opener);

/** Quests from earlier rounds still waiting for Posted or Skip. */
export const openQuests = (save) => (save.rounds ?? []).flatMap((r) => r.quests).filter((q) => q.status === 'open');

/**
 * Add a round to the save (Q6.2): every post is a quest with its dealt hand and no draft, so building a round
 * spends no Claude call. Open quests carry over and count toward its size.
 * @returns {{ save: object, round: object }}
 */
export function startRound(
  save,
  { posts, size, now, costUsd = 0, searches = 0, followers = 0, day = now.toISOString().slice(0, 10) },
) {
  // The zone and its gate decide the encounters (Q5.11, Q5.14); the day's first round lights the flame (Q5.8).
  const zone = trail(followers);
  const gate = !!zone?.gate;
  const lit = !(save.rounds ?? []).some((r) => r.day === day);
  const carried = openQuests(save);
  const quests = posts.slice(0, Math.max(0, size - carried.length)).map((post) => ({
    postId: post.id,
    author: post.author,
    followers: post.followers,
    ageMin: post.ageMin,
    replies: post.replies,
    text: post.text,
    pool: post.pool,
    kind: enemyOf(post).type,
    enemy: gate ? null : enemyOf(post),
    moves: (post.skills ?? []).map((m) => {
      const k = skill(m.skill);
      return { ...m, bonus: k?.ult ? BONUS.ultimate : k?.cls ? BONUS.classSkill : 0 };
    }),
    status: 'open',
  }));
  const rounds = (save.rounds ?? []).map((r) => ({
    ...r,
    quests: r.quests.filter((q) => q.status !== 'open'),
  }));
  const round = {
    n: (rounds.at(-1)?.n ?? 0) + 1,
    at: now.toISOString(),
    size,
    costUsd,
    searches,
    claudeCalls: 0,
    combo: 0,
    bestCombo: 0,
    day,
    zone: zone?.to ?? null,
    gate,
    rested: isRested(save, now),
    lit,
    quests: [...carried, ...quests],
  };
  const playDays = [...new Set([...(save.playDays ?? []), day])].slice(-60);
  return { save: { ...save, playDays, rounds: [...rounds, round] }, round };
}

/**
 * Keep the draft one Claude call wrote for a lifted card (Q6.2), or for a rough line (`rough` = the player's words,
 * Q6.5). The draft must pass lint, its skill's rule, and differ from the quest's other drafts. Either way the call
 * is counted in the round's run log.
 * @returns {{ save: object, why: string[] }} why is empty when the draft was kept
 */
export function setDraft(save, postId, i, text, { rough = null } = {}) {
  let why = ['unknown quest'];
  let kept = false;
  const rounds = (save.rounds ?? []).map((r) => {
    const n = r.quests.findIndex((q) => q.postId === postId && q.status === 'open');
    if (n < 0) return r;
    const q = r.quests[n];
    const m = rough ? { skill: null } : q.moves?.[i];
    if (!m) {
      why = ['skill not offered'];
      return r;
    }
    const draft = String(text ?? '').trim();
    why = [
      ...lintDraft({ draft, postId, confidence: LINT.minConfidence }, pastOpeners(save)),
      ...(m.skill ? lintSkill(draft, skill(m.skill), q) : []),
    ];
    if (!why.length && q.moves.some((x, j) => (rough || j !== i) && x.draft && overlap(x.draft, draft) > DIVERGE))
      why.push('too close to another move');
    kept = !why.length;
    const quest = !kept
      ? q
      : rough
        ? { ...q, rough: { words: rough, draft } }
        : { ...q, moves: q.moves.with(i, { ...m, draft }) };
    return { ...r, claudeCalls: (r.claudeCalls ?? 0) + 1, quests: r.quests.with(n, quest) };
  });
  return { save: why[0] === 'unknown quest' || why[0] === 'skill not offered' ? save : { ...save, rounds }, why };
}

/**
 * Posted or Skip on a quest (Q1.5, Q5.6). Posted is the strike: it records the move, its bonus (the ultimate
 * once per round), a weakness hit and any zero-XP reason, and grows the combo. Nothing is earned until the
 * return (Q5.2). Skip earns nothing and resets the combo. When the round settles, its chest seals (Q5.4).
 * `final` is the text as the player wrote it on the journal page (Q6.4); it is kept beside its draft. A move below 0
 * is a reply in the player's own words (a rough line or written by hand): no card, no class bonus (D-21).
 */
export function settle(save, postId, status, at = new Date(), move = 0, final = null) {
  if (status !== 'posted' && status !== 'skipped') throw new Error(`bad status: ${status}`);
  const posted = status === 'posted';
  const boost = save.boost?.left ? save.boost : null;
  let hit = null;
  let used = null;
  const rounds = (save.rounds ?? []).map((r) => {
    const i = r.quests.findIndex((q) => q.postId === postId && q.status === 'open');
    if (i < 0) return r;
    const q = r.quests[i];
    const m = move < 0 ? null : (q.moves?.[move] ?? q.moves?.[0]);
    const draft = m?.draft ?? (move < 0 ? q.rough?.draft : null) ?? q.draft ?? '';
    const text = String(final ?? draft).trim();
    if (posted) used = m?.entry ?? null;
    const ult = m && skill(m.skill)?.ult;
    const bonus = posted && m && !(ult && r.ultUsed) ? m.bonus : 0;
    hit = { fresh: q.ageMin < STATS.freshMin };
    const combo = posted ? (r.combo ?? 0) + 1 : 0;
    const strike = posted
      ? {
          xp: XP.questReply + bonus + (boost?.xp ?? 0),
          bonus,
          ...(boost ? { boost: boost.xp } : {}),
          weak: !!(q.enemy && m && weakTo(m.skill, q.enemy.type)),
          zero: zeroWhy(save, q, text, at),
          final: text,
          own: move < 0 || text !== draft,
          ...(m?.entry ? { entry: m.entry } : {}),
        }
      : {};
    const quests = r.quests.with(i, {
      ...q,
      status,
      settledAt: at.toISOString(),
      ...(q.moves ? { chosen: move } : {}),
      ...strike,
    });
    const settled = quests.every((x) => x.status !== 'open');
    return {
      ...r,
      quests,
      combo,
      bestCombo: Math.max(r.bestCombo ?? 0, combo),
      ...(posted && ult ? { ultUsed: true } : {}),
      ...(settled ? { sealedAt: at.toISOString() } : {}),
    };
  });
  if (!hit) return save;
  const next = { ...save, rounds };
  if (!posted) return next;
  const today = at.toISOString().slice(0, 10);
  const counted = {
    ...next,
    posted: (save.posted ?? 0) + 1,
    fresh: (save.fresh ?? 0) + (hit.fresh ? 1 : 0),
    days: [...new Set([...(save.days ?? []), today])].slice(-30),
    // The entry this reply was written from rests from here (Q6.6).
    ...(used ? { journal: useEntry(save.journal, used, { posted: (save.posted ?? 0) + 1, now: at }) } : {}),
  };
  // A patron's next-replies boon adds to each Posted reply while it lasts (flow 3).
  if (boost && boost.left > 1) counted.boost = { ...boost, left: boost.left - 1 };
  else if (boost) delete counted.boost;
  return counted;
}

/** Keep the save under the database's document cap: the latest rounds and pending actions only. */
export const KEEP_ROUNDS = 10;
/** A round whose chest is still sealed is kept too, without the parts only an open round shows. */
const slim = (r) => ({
  ...r,
  quests: r.quests.map(({ moves, text, rough, ...q }) => ({ ...q, draft: sent({ moves, rough, ...q }) })),
});
export const compact = (save) => {
  const rounds = save.rounds ?? [];
  const keep = rounds.filter((r, i) => i >= rounds.length - KEEP_ROUNDS || (r.sealedAt && !r.chest));
  return {
    ...save,
    rounds: keep.map((r, i) => (i < keep.length - KEEP_ROUNDS ? slim(r) : r)),
    seen: save.seen.slice(-500),
  };
};

/**
 * Whether a posted reply asks "Save to journal?" (Q6.7): once, when it was written from a rough line or by hand,
 * or shares under half its words with its card draft.
 */
export const saveAsk = (q) =>
  q.status === 'posted' &&
  !q.saveAsked &&
  !!q.final &&
  ((q.chosen ?? 0) < 0 || overlap(q.final, q.moves?.[q.chosen ?? 0]?.draft ?? '') < JOURNAL.saveBelowOverlap);

/** The answer to "Save to journal?" (Q6.7): Save adds the reply as an entry; either way it never asks again. */
export function answerSave(save, postId, yes, now = new Date()) {
  let text = null;
  const rounds = (save.rounds ?? []).map((r) => ({
    ...r,
    quests: r.quests.map((q) => {
      if (q.postId !== postId || !saveAsk(q)) return q;
      text = q.final;
      return { ...q, saveAsked: true };
    }),
  }));
  if (text == null) return save;
  return { ...save, rounds, ...(yes ? { journal: addEntry(save.journal, text, { now, source: 'edit' }) } : {}) };
}
