// The round inside the desk page (D-7). I/O only: Treg through the player's connector (mcp),
// one draft per lifted card through Claude (sample), the save and the journal in the desk database (db).
// Every decision is in engine/.
import { accept, canAccept, dayWindows, postVisit } from '../engine/board.mjs';
import { briefPrompt, cardBrief, roughBrief } from '../engine/brief.mjs';
import { applyCheck, awaiting, migrate, openReturn, paste, returnQueue } from '../engine/desk.mjs';
import { addEntry, dealRound, editEntry, examples } from '../engine/journal.mjs';
import { addLoot, newFollowers } from '../engine/loot.mjs';
import { postBrief, postQuest } from '../engine/post-brief.mjs';
import { normalize, rank } from '../engine/rank.mjs';
import { answerSave, compact, openQuests, setDraft, settle, startRound } from '../engine/round.mjs';
import { DIFFICULTY, levelOf, POOL, skill } from '../engine/rules.mjs';
import { newSave } from '../engine/score.mjs';
import { stats, unlockedSkills } from '../engine/stats.mjs';
import {
  DETAIL,
  detailTweet,
  FOLLOWERS,
  followerCount,
  followerHandles,
  payload,
  resultsCall,
  SEARCH_USD,
  searchCalls,
  tweets,
} from '../providers/treg.mjs';

/** The capabilities, each null when this view can't use it (without db the desk shows sample data; without dictation it hides Speak). */
export async function connect() {
  const use = (n) => window.claude?.use?.(n).catch(() => null) ?? null;
  const [db, mcp, sample, dictation] = await Promise.all([use('db'), use('mcp'), use('sample'), use('dictation')]);
  return { db, mcp, sample, dictation };
}

const read = async (db, path, fallback) => {
  const snap = await db.doc(path).get();
  return snap.exists ? snap.data() : fallback;
};

export const loadSave = async (db) => migrate(await read(db, 'save/main', newSave()));
export const loadPlayer = (db) =>
  read(db, 'player/main', { handle: '', voice: '', topics: [], learnings: [], followers: [] });
const store = (db, save) => db.doc('save/main').set(compact(save));

/** The desk's older class ids, read as the engine's. */
const OLD_IDS = { scout: 'archer', sage: 'wizard', duelist: 'knight' };
export const classOf = (id) => OLD_IDS[id] ?? id ?? 'builder';

/** The player's class, level and stats: what unlocks skills (Q1.11). */
export const sheet = (save, player, now = new Date()) => ({
  cls: classOf(player.cls),
  level: levelOf(save.xp ?? 0),
  stats: stats(save, { followersGained: (player.followerCount ?? 0) - (player.startFollowers ?? 0), now }),
});

/**
 * Posted or Skip (Q1.5, Q1.9): the engine settles it with the chosen move and the text as the player wrote it
 * (Q6.4); the save is written back. A move below 0 is a reply in the player's own words.
 */
export async function tap(db, postId, status, move = 0, final = null) {
  const save = settle(await loadSave(db), postId, status, new Date(), move, final);
  await store(db, save);
  return save;
}

const older = (iso, now) => !iso || (now - Date.parse(iso)) / 60000 >= POOL.refreshMin;
const localDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * The results check (Q4.5, Q5.1): one follower call and, while replies wait for X's say, one from:/to: search,
 * plus one detail call per pasted link. No Claude call. Runs at most once an hour unless `force`.
 */
export async function checkResults({ db, mcp }, now = new Date(), { force = false } = {}) {
  const [save, stored] = await Promise.all([loadSave(db), loadPlayer(db)]);
  // The database can hand back a frozen object: work on a copy.
  const player = { ...stored };
  if (!player.handle || !mcp) return { save, player, calls: 0 };
  const wait = awaiting(save, now);
  // Replies Itai posted without tapping Posted are still open quests: look for them too.
  const open = (save.rounds ?? []).filter((r) => r.quests.some((q) => q.status === 'open')).map((r) => r.at);
  const look = wait.length + open.length > 0 && older(save.checkedAt, now);
  if (!force && !look && !older(player.followersAt, now)) return { save, player, calls: 0 };
  const since = new Date(
    Math.min(now.getTime(), ...wait.map((q) => Date.parse(q.settledAt)), ...open.map(Date.parse)) - 60_000,
  );
  const pasted = wait.filter((q) => q.out?.pasted);
  const calls = [
    { endpoint_id: FOLLOWERS, params: { screen_name: player.handle } },
    ...(look || force ? [resultsCall(player.handle, since)] : []),
    ...pasted.map((q) => ({ endpoint_id: DETAIL, params: { tweet_id: q.out.reply } })),
  ];
  const results = await Promise.all(calls.map((c) => mcp.callTool('Treg', 'call', c).catch(() => null)));
  const flw = payload(results[0]);
  const handles = followerHandles(flw);
  const recruits = newFollowers(player.followers, handles);
  if (handles.length) {
    Object.assign(player, {
      loot: addLoot(player.loot, recruits, now),
      followers: handles,
      followerCount: followerCount(flw) ?? handles.length,
      followersAt: now.toISOString(),
    });
    const { loot, followers, followerCount: count, followersAt } = player;
    await db.doc('player/main').update({ loot, followers, followerCount: count, followersAt });
  }
  if (calls.length === 1) return { save, player, calls: 1 };
  const found = results.slice(1, 1 + (look || force ? 1 : 0)).flatMap((r) => tweets(payload(r)));
  const details = pasted.map((q, k) => detailTweet(payload(results[calls.length - pasted.length + k]), q.out.reply));
  const next = applyCheck(
    save,
    {
      tweets: [...found, ...details.filter((d) => d && !d.gone)],
      handle: player.handle,
      recruits,
      gone: details.filter((d) => d?.gone).map((d) => d.id),
    },
    now,
  );
  await store(db, next);
  return { save: next, player, calls: calls.length };
}

/**
 * Opening the desk (Q5.1): check results when due, then the return: the fights with new outcomes, the chests
 * that opened and any later view marks. The return is settled in the save before it plays, so it shows once.
 */
export async function openDesk(live, now = new Date()) {
  const { save, player } = await checkResults(live, now);
  const fights = returnQueue(save, now);
  const opened = openReturn(save, now);
  if (fights.length || opened.chests.length || opened.late) await store(live.db, opened.save);
  return { save: opened.save, player, fights, chests: opened.chests, late: opened.late };
}

/** A pasted link for a reply X can't find, or Not now with no link (Q5.9). */
export async function pasteLink(db, postId, url) {
  const save = paste(await loadSave(db), postId, url);
  await store(db, save);
  return save;
}

/**
 * Next round. Returns { save, round } or { empty: true, nextPoolMin }.
 * Treg is called only when the pool is over an hour old (Q1.1). No Claude call: the hands are dealt from the
 * journal and each draft is written when its card is lifted (Q6.2).
 */
export async function nextRound({ db, mcp }, now = new Date()) {
  const checked = await checkResults({ db, mcp }, now);
  const { player } = checked;
  const [save, cached] = [checked.save, await read(db, 'pool/current', null)];
  const ageMin = cached ? (now - Date.parse(cached.at)) / 60000 : Infinity;
  let posts = cached?.posts ?? [];
  let searches = 0;
  if (ageMin >= POOL.refreshMin) {
    const calls = searchCalls(player.topics, now);
    const results = await Promise.all(calls.map((c) => mcp.callTool('Treg', 'call', c)));
    posts = results.flatMap((r) => normalize(payload(r)));
    searches = calls.length;
    await db.doc('pool/current').set({ at: now.toISOString(), posts });
  }
  const size = DIFFICULTY[save.day?.difficulty ?? 'medium'].roundSize;
  const seen = (save.rounds ?? []).flatMap((r) => r.quests.map((q) => q.postId));
  const picked = rank(posts, { now, size: size - openQuests(save).length, followers: player.followers ?? [], seen });
  if (!picked.length) return { empty: true, player, nextPoolMin: Math.ceil(POOL.refreshMin - (searches ? 0 : ageMin)) };

  const me = sheet(save, player, now);
  const result = startRound(save, {
    posts: dealRound(picked, unlockedSkills(me.cls, me.level, me.stats), save, now),
    size,
    now,
    costUsd: (searches + checked.calls) * SEARCH_USD,
    searches,
    followers: player.followerCount ?? player.followers?.length ?? 0,
    day: localDate(now),
  });
  await store(db, result.save);
  return { ...result, player };
}

const askDraft = async (sample, b, retry) =>
  (await sample.json(briefPrompt(b), { modelTier: 'default', ...(retry ? { cache: false } : {}) }))?.draft;

/** Keep a draft the engine accepts. The call is in the run log either way; a draft that breaks a rule throws. */
async function keep(db, save, postId, i, text, opts) {
  const r = setDraft(save, postId, i, text, opts);
  await store(db, r.save);
  if (r.why.length) throw Object.assign(new Error(`The draft broke a rule: ${r.why.join(', ')}.`), { save: r.save });
  return r.save;
}

/**
 * The draft of a lifted card (Q6.2, Q6.3): one Claude call for this card only, and none when its draft is stored.
 * It reads the full post, the skill's rule, the card's one journal entry and up to 3 of the player's own replies.
 * A failed call or a draft that breaks lint throws, so the desk offers Retry or a blank page (Q6.11).
 */
export async function draftCard({ db, sample }, postId, i, { retry = false } = {}) {
  const [save, player] = await Promise.all([loadSave(db), loadPlayer(db)]);
  const q = openQuests(save).find((x) => x.postId === postId);
  const m = q?.moves?.[i];
  if (!m) throw new Error('This card is gone.');
  if (m.draft) return save;
  const post = { id: q.postId, text: q.text };
  const b = cardBrief({
    post,
    skill: skill(m.skill),
    entry: (save.journal ?? []).find((e) => e.id === m.entry),
    examples: examples(save, post),
    voice: player.voice,
  });
  return keep(db, save, postId, i, await askDraft(sample, b, retry));
}

/** Say it rough (Q6.5): one call that tidies only the player's words into a reply. No journal entry goes in. */
export async function roughDraft({ db, sample }, postId, words, { retry = false } = {}) {
  const [save, player] = await Promise.all([loadSave(db), loadPlayer(db)]);
  const q = openQuests(save).find((x) => x.postId === postId);
  if (!q || !String(words).trim()) throw new Error('Say a few words first.');
  const post = { id: q.postId, text: q.text };
  const b = roughBrief({ post, words, examples: examples(save, post), voice: player.voice });
  return keep(db, save, postId, -1, await askDraft(sample, b, retry), { rough: String(words).trim() });
}

const journalWrite = async (db, change) => {
  const save = await loadSave(db);
  const next = { ...save, journal: change(save.journal ?? []) };
  await store(db, next);
  return next;
};
/** A line added to the journal (Q6.8): typed or dictated, no Claude call. */
export const journalAdd = (db, text) => journalWrite(db, (j) => addEntry(j, text, { now: new Date() }));
/** An entry's kind or keeper mark changed, or the entry removed (patch null). */
export const journalEdit = (db, id, patch) => journalWrite(db, (j) => editEntry(j, id, patch));
/** The answer to "Save to journal?" (Q6.7). */
export async function journalSave(db, postId, yes) {
  const save = answerSave(await loadSave(db), postId, yes, new Date());
  await store(db, save);
  return save;
}

/** The player's day for the quest board: local date, weekday and minute after midnight (flow 3). */
export function localDay(difficulty, handle, d = new Date()) {
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { day: { date, weekday: d.getDay(), difficulty, handle }, now: d.getHours() * 60 + d.getMinutes() };
}

/** Accept a patron's visit (Q3.4): the only Claude call of the board, made while the patron is here. */
export async function acceptVisit({ db, sample }, day, now, n, boon) {
  const [save, player, pool] = await Promise.all([loadSave(db), loadPlayer(db), read(db, 'pool/current', null)]);
  if (!canAccept(save, day, now, n)) throw new Error('The patron has moved on.');
  const w = dayWindows(day)[n];
  const posts = [...(pool?.posts ?? [])].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const prompt = postBrief({
    patronId: w.patron,
    voice: player.voice,
    facts: player.facts ?? [],
    learnings: player.learnings ?? [],
    pool: posts,
  });
  const quest = postQuest(await sample.json(prompt, { modelTier: 'default' }), w.patron, posts);
  if (!quest) throw new Error('The draft came back unusable. Try again.');
  const next = accept(save, day, now, n, boon, quest);
  await store(db, next);
  return next;
}

/** Posted on a visit (Q3.5): pending post XP plus the boon, written to the save. */
export async function postedVisit(db, day, n) {
  const next = postVisit(await loadSave(db), day, n, new Date());
  await store(db, next);
  return next;
}
