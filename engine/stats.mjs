// Pure: the six stats from the save, and which skills they unlock (Q1.11).
import { SKILLS, STATS } from './rules.mjs';

const DAY = 86_400_000;
const cap = (n) => Math.max(0, Math.min(STATS.max, Math.round(n)));
const day = (iso) => iso.slice(0, 10);

/** Days in a row with a Posted reply, ending today or yesterday. */
export function streak(days = [], now = new Date()) {
  const set = new Set(days);
  let d = now.getTime();
  if (!set.has(day(new Date(d).toISOString()))) d -= DAY;
  let n = 0;
  while (set.has(day(new Date(d).toISOString()))) {
    n++;
    d -= DAY;
  }
  return n;
}

/** SPEED, GRIT, PULL from the save; REACH, CHARM, VOICE null until replies are verified (story 5). */
export function stats(save, { followersGained = 0, now = new Date() } = {}) {
  const posted = save.posted ?? 0;
  const out = {
    SPEED: posted ? cap((100 * (save.fresh ?? 0)) / posted) : 0,
    GRIT: cap(streak([...(save.days ?? []), ...(save.shields ?? [])], now) * STATS.perStreakDay),
    PULL: posted ? cap(((10 * Math.max(0, followersGained)) / posted) * STATS.pullScale) : 0,
  };
  for (const s of STATS.untracked) out[s] = null;
  return out;
}

/** Why a skill is locked, or null when it is open. */
export function lockOf(s, level, st = {}) {
  if (level < (s.unlock.level ?? 1)) return { level: s.unlock.level, have: level };
  if (!s.unlock.stat) return null;
  const have = st[s.unlock.stat];
  if (have == null) return { stat: s.unlock.stat, need: s.unlock.need, have: null, untracked: true };
  return have >= s.unlock.need ? null : { stat: s.unlock.stat, need: s.unlock.need, have };
}

/** The class's tree plus the basics, each with its lock (null = open), in tree order. */
export const tree = (cls, level, st) =>
  SKILLS.filter((s) => s.cls === cls || s.cls === null)
    .sort((a, b) => (a.cls === null) - (b.cls === null) || a.tier - b.tier)
    .map((s) => ({ ...s, lock: lockOf(s, level, st) }));

export const unlockedSkills = (cls, level, st) => tree(cls, level, st).filter((s) => !s.lock);

/** The next class skill still locked, shown as a silhouette on each card. */
export const nextLocked = (cls, level, st) => tree(cls, level, st).find((s) => s.cls && s.lock) ?? null;
