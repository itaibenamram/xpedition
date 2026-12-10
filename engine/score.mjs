// Pure scoring: every function takes a save and returns a new one. No I/O.
import { PENDING_TTL_H, VIEW_MARKS, XP } from './rules.mjs';

const HOUR = 3_600_000;

/** @typedef {{ id: string, kind: keyof typeof XP, at: string }} Action */
/** @typedef {{ xp: number, pending: (Action & { xp: number })[], seen: string[] }} Save */

/** @returns {Save} */
export const newSave = () => ({ xp: 0, pending: [], seen: [] });

/** Record an action the player says they did. It earns nothing until verified. `bonus` adds a skill's extra XP (Q1.9). */
export function claim(save, action) {
  if (!(action.kind in XP)) throw new Error(`unknown action kind: ${action.kind}`);
  if (save.seen.includes(action.id) || save.pending.some((p) => p.id === action.id)) return save;
  const { bonus = 0, ...rest } = action;
  return { ...save, pending: [...save.pending, { ...rest, xp: XP[action.kind] + bonus, ...(bonus ? { bonus } : {}) }] };
}

/**
 * Settle pending actions against what the engine found on X.
 * Found ids pay out; ids older than the TTL drop; the rest keep waiting.
 */
export function verify(save, foundIds, now = new Date()) {
  const found = new Set(foundIds);
  const cutoff = now.getTime() - PENDING_TTL_H * HOUR;
  const paid = save.pending.filter((p) => found.has(p.id));
  const waiting = save.pending.filter((p) => !found.has(p.id) && Date.parse(p.at) > cutoff);
  return {
    save: {
      ...save,
      xp: save.xp + paid.reduce((sum, p) => sum + p.xp, 0),
      pending: waiting,
      seen: [...save.seen, ...paid.map((p) => p.id)],
    },
    paid: paid.length,
    dropped: save.pending.length - paid.length - waiting.length,
  };
}

export const pendingXp = (save) => save.pending.reduce((sum, p) => sum + p.xp, 0);

/**
 * What a posted reply has earned from X's real numbers (Q5.2): 5 once found, +5 at 100 views, +15 at 1,000,
 * 25 for an author reply, plus its skill bonus and boon. A zero-XP reply (Q5.3), a lost one or an unfound one earns 0.
 */
export function replyXp(q) {
  const o = q.out;
  if (!o?.reply || o.gone || q.zero) return 0;
  const marks = VIEW_MARKS.filter(([v]) => (o.views ?? 0) >= v).reduce((sum, [, k]) => sum + XP[k], 0);
  return XP.questReply + (q.bonus ?? 0) + (q.boost ?? 0) + marks + (o.back ? XP.authorReply : 0);
}
