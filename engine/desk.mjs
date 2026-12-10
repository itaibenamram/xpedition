// Pure: what the desk's database holds, and what its taps mean. The desk is a Claude artifact (D-5).
import { fight } from './enemy.mjs';
import { outcomes } from './journal.mjs';
import { sent, zeroWhy } from './round.mjs';
import { CHEST, ENEMY, PACE, TRAIL, XP } from './rules.mjs';
import { replyXp } from './score.mjs';
import { fell } from './trail.mjs';

const HOUR = 3_600_000;

/** Database writes that show the latest round on the desk. */
export function roundOps(save) {
  const round = save.rounds?.at(-1);
  if (!round) return [];
  const { quests, ...meta } = round;
  return [
    { op: 'set', path: `rounds/${round.n}`, data: { ...meta, quests: quests.map((q) => q.postId) } },
    ...quests.map((q) => ({ op: 'set', path: `quests/${q.postId}`, data: { ...q, round: round.n } })),
  ];
}

/** Taps the engine has not settled yet: quests the desk marks posted or skipped that are still open in the save. */
export function unsettledTaps(save, deskQuests) {
  const open = new Set(
    (save.rounds ?? [])
      .flatMap((r) => r.quests)
      .filter((q) => q.status === 'open')
      .map((q) => q.postId),
  );
  return deskQuests
    .filter((q) => open.has(q.postId) && (q.status === 'posted' || q.status === 'skipped'))
    .map((q) => ({ postId: q.postId, status: q.status, at: q.settledAt, move: q.chosen ?? 0 }));
}

/** Every quest of the round is Posted or Skipped: the chest may open (Q1.10). */
export const roundSettled = (round) => !!round?.quests.length && round.quests.every((q) => q.status !== 'open');

/**
 * What the round chest shows (Q5.4, Q5.13): strikes, best combo, skills used, cost and roughly when it opens
 * (12 hours after the last reply). Sealed until the return opens it; null until the round settles.
 */
export function roundChest(round) {
  if (!roundSettled(round)) return null;
  const posted = round.quests.filter((q) => q.status === 'posted');
  const used = posted.map((q) => q.moves?.[q.chosen ?? 0]).filter(Boolean);
  const last = Math.max(0, ...posted.map((q) => Date.parse(q.settledAt)));
  return {
    sealed: !round.chest,
    xp: round.chest?.xp ?? posted.reduce((sum, q) => sum + (q.xp ?? XP.questReply), 0),
    posted: posted.length,
    bestCombo: round.bestCombo ?? 0,
    skills: [...new Set(used.map((m) => m.skill).filter(Boolean))],
    costUsd: round.costUsd ?? 0,
    rested: !!round.rested,
    lit: !!round.lit,
    opensAt: last ? new Date(last + CHEST.openAfterH * HOUR).toISOString() : null,
  };
}

/** Rounds ended before flow 5 count as opened chests: no retro sealing, no late lines. */
export const migrate = (save) =>
  save.rounds?.some((r) => !r.day && !r.chest)
    ? { ...save, rounds: save.rounds.map((r) => (r.day || r.chest ? r : { ...r, chest: { migrated: true, xp: 0 } })) }
    : save;

const quests = (save) => (save.rounds ?? []).flatMap((r) => r.quests);
const mapQuests = (save, f) => ({
  ...save,
  rounds: (save.rounds ?? []).map((r) => ({ ...r, quests: r.quests.map(f) })),
});

/** Replies still waiting for X's say: posted (or maybe posted) under 48 hours ago and not yet in an opened chest. */
export function awaiting(save, now = new Date()) {
  const open = new Set((save.rounds ?? []).filter((r) => !r.chest).flatMap((r) => r.quests.map((q) => q.postId)));
  return quests(save).filter(
    (q) =>
      open.has(q.postId) &&
      q.status !== 'skipped' &&
      !q.out?.gone &&
      now - Date.parse(q.settledAt ?? q.postedAt ?? now) < ENEMY.retreatH * HOUR,
  );
}

/**
 * Apply one results check (Q5.1, Q4.5). `tweets` come from one from:/to: search (plus details for pasted links):
 * the player's reply in a quest's conversation is the reply, a later tweet there by the post's author is a reply back,
 * `recruits` are this check's new followers. A reply found for a quest still open or skipped was posted without the tap:
 * it counts as posted. Never typed, only fetched.
 */
export function applyCheck(save, { tweets = [], handle = '', recruits = [], gone = [] }, now = new Date()) {
  const me = handle.toLowerCase().replace(/^@/, '');
  const mine = tweets.filter((t) => t.author?.toLowerCase() === me);
  const others = tweets.filter((t) => t.author?.toLowerCase() !== me);
  const joined = new Set(recruits.map((h) => h.toLowerCase()));
  const at = now.toISOString();
  let next = save;
  for (const q of quests(save)) {
    const known = q.out?.reply;
    const r =
      mine.find((t) => t.id === known) ?? (!known && mine.find((t) => t.conv === q.postId && t.id !== q.postId));
    const waiting = awaiting(next, now).some((x) => x.postId === q.postId);
    if (!r && !(waiting && q.status === 'posted')) continue;
    const update = (x) => {
      if (x.postId !== q.postId) return x;
      if (!r)
        return {
          ...x,
          out: { ...x.out, checks: (x.out?.checks ?? 0) + 1, ...(gone.includes(known) ? { gone: true, at } : {}) },
        };
      const author = x.author?.toLowerCase();
      const back =
        !!x.out?.back || others.some((t) => t.author?.toLowerCase() === author && t.conv === x.postId && t.at > r.at);
      const out = {
        ...x.out,
        reply: r.id,
        views: Math.max(x.out?.views ?? 0, r.views ?? 0),
        back,
        followed: !!x.out?.followed || joined.has(author),
        gone: gone.includes(r.id),
        checks: (x.out?.checks ?? 0) + 1,
        at,
      };
      if (x.status === 'posted') return { ...x, out };
      // Posted on X without the tap: the found reply is the strike.
      return {
        ...x,
        status: 'posted',
        settledAt: r.at,
        xp: XP.questReply,
        weak: false,
        zero: zeroWhy(next, x, r.text, new Date(r.at)),
        // Written on X itself: the player's own words, good as an example (Q6.3).
        final: r.text.replace(/^(@\w+\s+)+/, ''),
        own: true,
        out,
      };
    };
    next = mapQuests(next, update);
  }
  next = {
    ...next,
    checkedAt: at,
    rounds: next.rounds?.map((r) =>
      !r.sealedAt && r.quests.length && r.quests.every((q) => q.status !== 'open') ? { ...r, sealedAt: at } : r,
    ),
  };
  // Fetched outcomes are what level a journal entry (Q6.9).
  return outcomes(next);
}

/** A reply not found at its first check asks once for its link (Q5.9). */
export const askLink = (save, now = new Date()) =>
  awaiting(save, now).filter((q) => q.status === 'posted' && !q.out?.reply && q.out?.checks && !q.out?.asked);

/** The pasted link of a reply X can't find (Q5.9), or Not now (url empty): either way the row closes. */
export function paste(save, postId, url = '') {
  const id = String(url).match(/status(?:es)?\/(\d+)/)?.[1];
  return mapQuests(save, (q) =>
    q.postId === postId ? { ...q, out: { ...q.out, asked: true, ...(id ? { reply: id, pasted: true } : {}) } } : q,
  );
}

/** What a quest last showed at a return, to replay only what changed (Q5.1). */
const snap = (q, now) => {
  const f = fight(q, now);
  return { views: q.out?.views ?? 0, back: !!q.out?.back, followed: !!q.out?.followed, state: f?.state ?? null };
};
const changed = (q, now) => {
  if (q.status !== 'posted' || (!q.out && !fight(q, now))) return false;
  const a = snap(q, now);
  const b = q.shown ?? { views: 0, back: false, followed: false, state: 'open' };
  return a.views !== b.views || a.back !== b.back || a.followed !== b.followed || a.state !== b.state;
};

/**
 * The return (Q5.1): fights with outcomes new since the last return, newest first, at most 8 replayed.
 * Each is { quest, author, draft, enemy, xp, crit, camp, zero }.
 */
export function returnQueue(save, now = new Date()) {
  const roundOf = new Map((save.rounds ?? []).flatMap((r) => r.quests.map((q) => [q.postId, r.n])));
  return quests(save)
    .filter((q) => changed(q, now))
    .sort((a, b) => Date.parse(b.settledAt) - Date.parse(a.settledAt))
    .slice(0, TRAIL.returnMax)
    .map((q) => ({
      quest: q.postId,
      round: roundOf.get(q.postId),
      author: q.author,
      draft: sent(q),
      enemy: fight(q, now),
      views: q.out?.views ?? 0,
      xp: replyXp(q),
      crit: !!q.out?.back,
      camp: q.out?.followed ? q.author : null,
      zero: q.zero ?? null,
    }));
}

/** Every reply has a check 12h after posting, or is 48h past posting (unfound, or not seen since) (Q5.4). */
const ready = (r, now) =>
  r.sealedAt &&
  !r.chest &&
  r.quests
    .filter((q) => q.status === 'posted')
    .every((q) => {
      const t = Date.parse(q.settledAt);
      return (q.out?.reply && Date.parse(q.out.at) - t >= CHEST.openAfterH * HOUR) || now - t >= ENEMY.retreatH * HOUR;
    });

/**
 * Settle a return (Q5.1, Q5.4, Q5.12): mark every changed fight shown, count newly felled enemies in their zone,
 * open each chest that is ready (replies' XP, x1.25 rested, +50 for the flame) and pay later view marks of
 * opened chests as one line. Returns { save, chests: [{ n, xp, rested, lit, lines }], late }.
 */
export function openReturn(save, now = new Date()) {
  let next = save;
  for (const r of save.rounds ?? [])
    for (const q of r.quests) {
      if (!changed(q, now)) continue;
      const f = fight(q, now);
      if (f?.state === 'felled' && q.shown?.state !== 'felled') next = fell(next, r.zone ?? 0, f);
    }
  next = mapQuests(next, (q) => (changed(q, now) ? { ...q, shown: snap(q, now) } : q));
  const chests = [];
  let late = 0;
  const rounds = next.rounds?.map((r) => {
    if (r.chest?.migrated) return r;
    if (r.chest) {
      // Results that keep growing after the chest opened pay at the next return, as one line.
      const qs = r.quests.map((q) => {
        const due = q.status === 'posted' ? replyXp(q) - (q.paid ?? 0) : 0;
        if (due <= 0) return q;
        late += due;
        return { ...q, paid: replyXp(q) };
      });
      return { ...r, quests: qs };
    }
    if (!ready(r, now)) return r;
    const posted = r.quests.filter((q) => q.status === 'posted');
    const lines = posted.map((q) => ({
      quest: q.postId,
      author: q.author,
      xp: replyXp(q),
      zero: q.zero ?? null,
      found: !!q.out?.reply,
    }));
    const base = lines.reduce((sum, l) => sum + l.xp, 0);
    const xp = Math.round(base * (r.rested ? PACE.restedX : 1)) + (r.lit ? XP.firstRound : 0);
    chests.push({ n: r.n, xp, rested: !!r.rested, lit: !!r.lit, lines });
    return {
      ...r,
      chest: { openedAt: now.toISOString(), xp },
      quests: r.quests.map((q) => (q.status === 'posted' ? { ...q, paid: replyXp(q) } : q)),
    };
  });
  const gained = chests.reduce((sum, c) => sum + c.xp, 0) + late;
  return { save: { ...next, rounds, xp: (next.xp ?? 0) + gained }, chests, late };
}
