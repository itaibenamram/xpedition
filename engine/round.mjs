// Pure: lint Claude's drafts, build intent links, and keep the round in the save.
import { BONUS, DIVERGE, LINT, STATS, skill, XP } from './rules.mjs';
import { claim } from './score.mjs';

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
  return why;
}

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

/** X intent link that opens the composer with the draft (Q1.4). Posting stays with the player. */
export const intentUrl = (postId, text) =>
  `https://x.com/intent/post?in_reply_to=${encodeURIComponent(postId)}&text=${encodeURIComponent(text)}`;

const pastOpeners = (save) =>
  (save.rounds ?? [])
    .flatMap((r) => r.quests.flatMap((q) => (q.moves ?? [q]).map((m) => m.draft)))
    .slice(-LINT.openerWindow)
    .map(opener);

/** Quests from earlier rounds still waiting for Posted or Skip. */
export const openQuests = (save) => (save.rounds ?? []).flatMap((r) => r.quests).filter((q) => q.status === 'open');

/** The moves of one drafts.json entry. A v2 entry with a single draft reads as one move. */
const movesOf = (d) => (Array.isArray(d.moves) ? d.moves : [{ skill: null, draft: d.draft, confidence: d.confidence }]);

/**
 * Add a round to the save. Open quests carry over and count toward its size.
 * @returns {{ save: object, round: object, rejected: { postId: string, why: string[] }[] }}
 */
export function startRound(save, { posts, drafts, size, now, costUsd = 0, searches = 0, claudeCalls = 1 }) {
  const byId = new Map(posts.map((p) => [p.id, p]));
  const carried = openQuests(save);
  const openers = pastOpeners(save);
  const quests = [];
  const rejected = [];
  for (const d of drafts) {
    const post = byId.get(d.postId);
    if (!post) {
      rejected.push({ postId: d.postId, why: ['unknown post'] });
      continue;
    }
    if (quests.length + carried.length >= size) continue;
    const moves = [];
    const why = [];
    for (const m of movesOf(d)) {
      const s = skill(m.skill);
      const offered = !post.skills || post.skills.includes(m.skill);
      const fail = [
        ...lintDraft({ ...m, postId: d.postId }, openers),
        ...(offered ? (m.skill ? lintSkill(m.draft ?? '', s, post) : []) : ['skill not offered']),
      ];
      if (!fail.length && moves.some((k) => overlap(k.draft, m.draft) > DIVERGE))
        fail.push('too close to another move');
      if (fail.length) {
        why.push(`${m.skill ?? 'draft'}: ${fail.join(', ')}`);
        continue;
      }
      openers.push(opener(m.draft));
      const draft = m.draft.trim();
      const bonus = s?.ult ? BONUS.ultimate : s?.cls ? BONUS.classSkill : 0;
      moves.push({
        skill: m.skill ?? null,
        draft,
        confidence: m.confidence,
        intentUrl: intentUrl(post.id, draft),
        bonus,
      });
    }
    if (why.length) rejected.push({ postId: d.postId, why });
    if (!moves.length) continue;
    quests.push({
      postId: post.id,
      author: post.author,
      followers: post.followers,
      ageMin: post.ageMin,
      replies: post.replies,
      text: post.text,
      pool: post.pool,
      moves,
      draft: moves[0].draft,
      intentUrl: moves[0].intentUrl,
      confidence: moves[0].confidence,
      why: d.why,
      status: 'open',
    });
  }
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
    claudeCalls,
    combo: 0,
    bestCombo: 0,
    quests: [...carried, ...quests],
  };
  return { save: { ...save, rounds: [...rounds, round] }, round, rejected };
}

/**
 * Posted or Skip on a quest (Q1.5, Q1.9). Posted claims pending XP plus the chosen move's bonus
 * (the ultimate pays once per round) and grows the round's combo; Skip earns nothing and resets it.
 */
export function settle(save, postId, status, at = new Date(), move = 0) {
  if (status !== 'posted' && status !== 'skipped') throw new Error(`bad status: ${status}`);
  const posted = status === 'posted';
  let hit = null;
  const rounds = (save.rounds ?? []).map((r) => {
    const i = r.quests.findIndex((q) => q.postId === postId && q.status === 'open');
    if (i < 0) return r;
    const q = r.quests[i];
    const m = q.moves?.[move] ?? q.moves?.[0];
    const ult = m && skill(m.skill)?.ult;
    const bonus = posted && m && !(ult && r.ultUsed) ? m.bonus : 0;
    hit = { bonus, fresh: q.ageMin < STATS.freshMin };
    const combo = posted ? (r.combo ?? 0) + 1 : 0;
    const quests = r.quests.with(i, {
      ...q,
      status,
      settledAt: at.toISOString(),
      ...(q.moves ? { chosen: move } : {}),
      ...(posted ? { xp: XP.questReply + bonus } : {}),
    });
    return {
      ...r,
      quests,
      combo,
      bestCombo: Math.max(r.bestCombo ?? 0, combo),
      ...(posted && ult ? { ultUsed: true } : {}),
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
  };
  // A patron's next-replies boon adds to each Posted reply while it lasts (flow 3).
  const boost = save.boost?.left ? save.boost : null;
  if (boost && boost.left > 1) counted.boost = { ...boost, left: boost.left - 1 };
  else if (boost) delete counted.boost;
  const bonus = hit.bonus + (boost ? boost.xp : 0);
  return claim(counted, { id: postId, kind: 'questReply', at: at.toISOString(), bonus });
}

/** Keep the save under the database's document cap: the latest rounds and pending actions only. */
export const KEEP_ROUNDS = 10;
export const compact = (save) => ({
  ...save,
  rounds: (save.rounds ?? []).slice(-KEEP_ROUNDS),
  seen: save.seen.slice(-500),
});
