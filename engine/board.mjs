// Pure: the daily quest board (flow 3). Posts are patron visits inside time windows, not a list (D-9).
// Times are minutes after the player's local midnight; the desk passes the local date and minute.
import { BOARD, BOONS, PATRONS, patron } from './rules.mjs';
import { claim } from './score.mjs';

/** FNV-1a: the same visit minute on every reload and device (Q3.2). */
export function seed(text) {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
  return h / 2 ** 32;
}

const shuffle = (items, key) =>
  items
    .map((v, i) => ({ v, r: seed(`${key}/${i}`) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.v);

/**
 * Today's windows (Q3.1), each with its patron and visit times (Q3.2).
 * Window 1 is always the text patron; later windows draw from the rest, seeded by date and handle.
 * Once replies are verified, the repurpose patron takes the last later window (Q3.7).
 */
export function dayWindows({ date, weekday, difficulty = 'medium', handle = '', verified = false }) {
  const hours = BOARD.windows[difficulty] ?? BOARD.windows.medium;
  const later = shuffle(
    PATRONS.filter(
      (p) => !p.article && !p.needsVerified && p.type !== 'text' && (!p.hardOnly || difficulty === 'hard'),
    ),
    `${date}/${handle}/patrons`,
  );
  const ids = hours.map((_, i) => (i === 0 ? 'inkwell-ama' : later[(i - 1) % later.length].id));
  if (verified && ids.length > 1) ids[ids.length - 1] = 'cinder-moth';
  const out = hours.map(([a, b], i) => ({ n: i, start: a * 60, end: b * 60, patron: ids[i] }));
  const art = BOARD.article;
  if (weekday === art.day && art.from.includes(difficulty)) {
    out.push({ n: out.length, start: art.hours[0] * 60, end: art.hours[1] * 60, patron: 'old-thalor' });
  }
  return out.map((w) => {
    const appears = w.start + Math.floor(seed(`${date}/${handle}/${w.n}`) * BOARD.appearMin);
    return { ...w, type: patron(w.patron).type, appears, leaves: appears + BOARD.visitMin };
  });
}

/** Patrons the board can show, with the repurpose patron locked until replies are verified (Q3.7). */
export const roster = (verified = false) => PATRONS.map((p) => ({ ...p, locked: !!p.needsVerified && !verified }));

/** The saved board for today; a new day starts empty. */
export const boardOf = (save, date) => (save.board?.date === date ? save.board : { date, visits: {} });

/** coming, here, missed (moved on, Q3.3), accepted or posted. An accepted visit stays postable all day. */
export function visitState(w, now, record) {
  if (record?.status === 'posted' || record?.status === 'accepted') return record.status;
  if (now < w.appears) return 'coming';
  if (now < w.leaves) return 'here';
  return 'missed';
}

/** The board as the desk draws it: each window with its state and saved record. */
export const boardView = (save, day, now) => {
  const b = boardOf(save, day.date);
  return dayWindows(day).map((w) => ({ ...w, ...(b.visits[w.n] ?? {}), state: visitState(w, now, b.visits[w.n]) }));
};

/** Whether Accept may call Claude now (Q3.4): only while the patron is here. */
export const canAccept = (save, day, now, n) => boardView(save, day, now)[n]?.state === 'here';

/** Accept with one boon (one per visit, Q3.5) and the drafted post quest. */
export function accept(save, day, now, n, boon, quest) {
  if (!canAccept(save, day, now, n)) return save;
  if (!BOONS.some((b) => b.id === boon)) throw new Error(`unknown boon: ${boon}`);
  const b = boardOf(save, day.date);
  return { ...save, board: { ...b, visits: { ...b.visits, [n]: { status: 'accepted', boon, quest } } } };
}

const nextDate = (date) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Posted (Q3.5): a pending post action, 20 XP plus the boon; the boon's effect starts. */
export function postVisit(save, day, n, at = new Date()) {
  const b = boardOf(save, day.date);
  const v = b.visits[n];
  if (v?.status !== 'accepted') return save;
  const w = dayWindows(day)[n];
  const boon = BOONS.find((x) => x.id === v.boon);
  let next = {
    ...save,
    board: { ...b, visits: { ...b.visits, [n]: { ...v, status: 'posted', postedAt: at.toISOString() } } },
  };
  if (boon.id === 'nextReplies') next = { ...next, boost: { left: boon.replies, xp: boon.xp } };
  if (boon.id === 'shield') next = { ...next, shields: [...(save.shields ?? []), nextDate(day.date)].slice(-7) };
  const bonus = boon.id === 'postXp' ? (boon.xp[w.type] ?? 0) : 0;
  return claim(next, { id: `post:${day.date}/${n}`, kind: 'post', at: at.toISOString(), bonus });
}
