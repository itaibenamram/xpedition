// The round inside the desk page (D-7). I/O only: Treg through the player's connector (mcp),
// drafts through Claude (sample), the save in the desk database (db). Every decision is in engine/.
import { brief } from '../engine/brief.mjs';
import { normalize, rank } from '../engine/rank.mjs';
import { compact, openQuests, settle, startRound } from '../engine/round.mjs';
import { DIFFICULTY, POOL } from '../engine/rules.mjs';
import { newSave } from '../engine/score.mjs';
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

/** Posted or Skip (Q1.5): the engine settles it, the save is written back. */
export async function tap(db, postId, status) {
  const save = settle(await loadSave(db), postId, status);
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
        followers: handles,
        followerCount: followerCount(flw) ?? handles.length,
        followersAt: now.toISOString(),
      });
      const { followers, followerCount: count, followersAt } = player;
      await db.doc('player/main').update({ followers, followerCount: count, followersAt });
    }
  }
  const size = DIFFICULTY[save.day?.difficulty ?? 'medium'].roundSize;
  const seen = (save.rounds ?? []).flatMap((r) => r.quests.map((q) => q.postId));
  const picked = rank(posts, { now, size: size - openQuests(save).length, followers: player.followers ?? [], seen });
  if (!picked.length) return { empty: true, player, nextPoolMin: Math.ceil(POOL.refreshMin - (searches ? 0 : ageMin)) };

  const prompt = `${brief({ posts: picked, voice: player.voice, learnings: player.learnings })}\nAnswer with the JSON array only.`;
  const drafts = await sample.json(prompt, { modelTier: 'default' });
  const result = startRound(save, {
    posts: picked,
    drafts,
    size,
    now,
    costUsd: (searches + (searches ? 1 : 0)) * SEARCH_USD,
    searches,
  });
  await store(db, result.save);
  return { ...result, player };
}
