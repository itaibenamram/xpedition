// The round inside the desk page (D-7). I/O only: Treg through the player's connector (mcp),
// drafts through Claude (sample), the save in the desk database (db). Every decision is in engine/.
import { accept, canAccept, dayWindows, postVisit } from '../engine/board.mjs';
import { assignSkills, brief } from '../engine/brief.mjs';
import { addLoot, newFollowers } from '../engine/loot.mjs';
import { postBrief, postQuest } from '../engine/post-brief.mjs';
import { normalize, rank } from '../engine/rank.mjs';
import { compact, openQuests, settle, startRound } from '../engine/round.mjs';
import { DIFFICULTY, levelOf, POOL } from '../engine/rules.mjs';
import { newSave } from '../engine/score.mjs';
import { stats, unlockedSkills } from '../engine/stats.mjs';
import { FOLLOWERS, followerCount, followerHandles, payload, SEARCH_USD, searchCalls } from '../providers/treg.mjs';

/** The three capabilities, each null when this view can't use it (then the desk shows sample data). */
export async function connect() {
  const use = (n) => window.claude?.use?.(n).catch(() => null) ?? null;
  const [db, mcp, sample] = await Promise.all([use('db'), use('mcp'), use('sample')]);
  return { db, mcp, sample };
}

const read = async (db, path, fallback) => {
  const snap = await db.doc(path).get();
  return snap.exists ? snap.data() : fallback;
};

export const loadSave = (db) => read(db, 'save/main', newSave());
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

/** Posted or Skip (Q1.5, Q1.9): the engine settles it with the chosen move, the save is written back. */
export async function tap(db, postId, status, move = 0) {
  const save = settle(await loadSave(db), postId, status, new Date(), move);
  await store(db, save);
  return save;
}

/**
 * Next round. Returns { save, round } or { empty: true, nextPoolMin }.
 * Treg is called only when the pool is over an hour old (Q1.1); an empty pool never calls Claude (Q1.7).
 */
export async function nextRound({ db, mcp, sample }, now = new Date()) {
  const [save, player, cached] = await Promise.all([loadSave(db), loadPlayer(db), read(db, 'pool/current', null)]);
  const ageMin = cached ? (now - Date.parse(cached.at)) / 60000 : Infinity;
  let posts = cached?.posts ?? [];
  let searches = 0;
  if (ageMin >= POOL.refreshMin) {
    // The follower list rides along with each pool refresh, so the desk's count is never over an hour old.
    const calls = [
      ...searchCalls(player.topics, now),
      { endpoint_id: FOLLOWERS, params: { screen_name: player.handle } },
    ];
    const results = await Promise.all(calls.map((c) => mcp.callTool('Treg', 'call', c)));
    const flw = payload(results.pop());
    const handles = followerHandles(flw);
    posts = results.flatMap((r) => normalize(payload(r)));
    searches = calls.length - 1;
    await db.doc('pool/current').set({ at: now.toISOString(), posts });
    if (handles.length) {
      Object.assign(player, {
        loot: addLoot(player.loot, newFollowers(player.followers, handles), now),
        followers: handles,
        followerCount: followerCount(flw) ?? handles.length,
        followersAt: now.toISOString(),
      });
      const { loot, followers, followerCount: count, followersAt } = player;
      await db.doc('player/main').update({ loot, followers, followerCount: count, followersAt });
    }
  }
  const size = DIFFICULTY[save.day?.difficulty ?? 'medium'].roundSize;
  const seen = (save.rounds ?? []).flatMap((r) => r.quests.map((q) => q.postId));
  const picked = rank(posts, { now, size: size - openQuests(save).length, followers: player.followers ?? [], seen });
  if (!picked.length) return { empty: true, player, nextPoolMin: Math.ceil(POOL.refreshMin - (searches ? 0 : ageMin)) };

  const me = sheet(save, player, now);
  const offered = assignSkills(picked, unlockedSkills(me.cls, me.level, me.stats));
  const prompt = `${brief({ posts: offered, cls: me.cls, voice: player.voice, learnings: player.learnings })}\nAnswer with the JSON array only.`;
  const drafts = await sample.json(prompt, { modelTier: 'default' });
  const result = startRound(save, {
    posts: offered,
    drafts,
    size,
    now,
    costUsd: (searches + (searches ? 1 : 0)) * SEARCH_USD,
    searches,
  });
  await store(db, result.save);
  return { ...result, player };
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
