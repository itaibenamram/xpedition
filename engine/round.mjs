// Pure: lint Claude's drafts, build intent links, and keep the round in the save.
import { LINT } from './rules.mjs';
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

/** X intent link that opens the composer with the draft (Q1.4). Posting stays with the player. */
export const intentUrl = (postId, text) =>
  `https://x.com/intent/post?in_reply_to=${encodeURIComponent(postId)}&text=${encodeURIComponent(text)}`;

const pastOpeners = (save) =>
  (save.rounds ?? [])
    .flatMap((r) => r.quests)
    .slice(-LINT.openerWindow)
    .map((q) => opener(q.draft));

/** Quests from earlier rounds still waiting for Posted or Skip. */
export const openQuests = (save) => (save.rounds ?? []).flatMap((r) => r.quests).filter((q) => q.status === 'open');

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
    const why = post ? lintDraft(d, openers) : ['unknown post'];
    if (why.length || quests.length + carried.length >= size) {
      if (why.length) rejected.push({ postId: d.postId, why });
      continue;
    }
    openers.push(opener(d.draft));
    quests.push({
      postId: post.id,
      author: post.author,
      followers: post.followers,
      ageMin: post.ageMin,
      replies: post.replies,
      text: post.text,
      pool: post.pool,
      draft: d.draft.trim(),
      confidence: d.confidence,
      why: d.why,
      shape: d.shape,
      intentUrl: intentUrl(post.id, d.draft.trim()),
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
    quests: [...carried, ...quests],
  };
  return { save: { ...save, rounds: [...rounds, round] }, round, rejected };
}

/** Posted or Skip on a quest (Q1.5). Posted claims pending XP; Skip earns nothing and stays for learning. */
export function settle(save, postId, status, at = new Date()) {
  if (status !== 'posted' && status !== 'skipped') throw new Error(`bad status: ${status}`);
  let found = false;
  const rounds = (save.rounds ?? []).map((r) => ({
    ...r,
    quests: r.quests.map((q) => {
      if (q.postId !== postId || q.status !== 'open') return q;
      found = true;
      return { ...q, status, settledAt: at.toISOString() };
    }),
  }));
  if (!found) return save;
  const next = { ...save, rounds };
  return status === 'posted' ? claim(next, { id: postId, kind: 'questReply', at: at.toISOString() }) : next;
}

/** Keep the save under the database's document cap: the latest rounds and pending actions only. */
export const KEEP_ROUNDS = 10;
export const compact = (save) => ({
  ...save,
  rounds: (save.rounds ?? []).slice(-KEEP_ROUNDS),
  seen: save.seen.slice(-500),
});
