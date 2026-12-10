// Pure: pace, rest and the day flame (flow 5). Nothing here ever blocks play; it only nudges and rewards rest.
import { FLAME, PACE } from './rules.mjs';

const MIN = 60_000;
const DAY = 86_400_000;

/** When each posted reply was posted, oldest first. */
const postedAt = (save) =>
  (save.rounds ?? [])
    .flatMap((r) => r.quests)
    .filter((q) => q.status === 'posted' && q.settledAt)
    .map((q) => Date.parse(q.settledAt))
    .sort((a, b) => a - b);

/** The pace meter (Q5.7): replies in the last hour, amber at a burst, and minutes rested since the last one. */
export function pace(save, now = new Date()) {
  const at = postedAt(save);
  const n = at.filter((t) => now - t < PACE.windowMin * MIN).length;
  const last = at.at(-1);
  return { n, burst: n >= PACE.burst, restMin: last == null ? null : Math.floor((now - last) / MIN) };
}

/** A round begun after an hour without a reply fills a rested chest (Q5.7). */
export const isRested = (save, now = new Date()) => {
  const { restMin } = pace(save, now);
  return restMin == null || restMin >= PACE.restMin;
};

const prev = (date) => new Date(Date.parse(`${date}T00:00:00Z`) - DAY).toISOString().slice(0, 10);

/** Days played in a row up to today (today not played yet keeps it); one missed day in any 7 is forgiven (Q5.8). */
export function streak(days = [], today) {
  const set = new Set(days);
  let n = 0;
  let forgiven = -Infinity;
  let d = set.has(today) ? today : prev(today);
  for (let i = 0; i < 400; i++, d = prev(d)) {
    if (set.has(d)) n++;
    else if (n && i - forgiven >= 7 && FLAME.restDaysPerWeek && set.has(prev(d))) forgiven = i;
    else break;
  }
  return n;
}

/** The day flame (Q5.8): lit by the day's first round, gold after a patron visit, the streak and the marks it reached. */
export function flame(save, today) {
  const lit = (save.rounds ?? []).some((r) => r.lit && r.day === today);
  const gold = save.board?.date === today && Object.values(save.board.visits ?? {}).some((v) => v.status === 'posted');
  const n = streak(save.playDays, today);
  return { lit, gold: lit && gold, streak: n, marks: FLAME.marks.filter((m) => n >= m) };
}
