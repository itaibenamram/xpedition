// Pure: turn raw search results into the round's posts. No I/O.
import { POOL } from './rules.mjs';

/** @typedef {{ id: string, author: string, followers: number, bio: string, text: string, createdAt: string, views: number, replies: number, likes: number }} Post */

/** Map a search response (tikhub web search timeline) to posts. Unknown entries are skipped. */
export function normalize(response) {
  const timeline = response?.data?.timeline ?? response?.body?.data?.timeline ?? [];
  return timeline
    .filter((t) => t.type === 'tweet' && t.tweet_id)
    .map((t) => ({
      id: String(t.tweet_id),
      author: t.screen_name,
      followers: t.user_info?.followers_count ?? 0,
      bio: t.user_info?.description ?? '',
      // Line breaks stay: the desk shows the post as written.
      text: String(t.text ?? '')
        .replace(/[^\S\n]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
      createdAt: new Date(t.created_at).toISOString(),
      views: Number(t.views ?? 0),
      replies: t.replies ?? 0,
      likes: t.favorites ?? 0,
    }));
}

const ageMin = (post, now) => (now.getTime() - Date.parse(post.createdAt)) / 60000;
const within = (n, { minFollowers = 0, maxFollowers = Infinity }) => n >= minFollowers && n <= maxFollowers;

/** Which pool a post belongs to, or null if it is not worth a reply. */
export function poolOf(post, now) {
  const age = ageMin(post, now);
  if (age > POOL.maxAgeMin || age < 0) return null;
  const handle = post.author.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  const words = `${handle} ${post.bio} ${post.text}`.toLowerCase();
  if (POOL.skipWords.some((w) => new RegExp(`(^|[^a-z0-9])\\$?${w}s?([^a-z0-9]|$)`).test(words))) return null;
  const { reach, follow } = POOL;
  const vpm = post.views / Math.max(age, 1);
  if (
    within(post.followers, reach) &&
    post.replies >= reach.minReplies &&
    post.replies <= reach.maxReplies &&
    (vpm >= reach.minViewsPerMin || post.likes >= reach.minLikes)
  )
    return 'reach';
  if (within(post.followers, follow) && post.replies <= follow.maxReplies) return 'follow';
  return null;
}

/**
 * Pick the round's posts (Q1.2): fresh, in a pool, not by a follower, never seen before.
 * Reach posts rank by views per minute; follow posts by freshness. Follow posts fill at most POOL.followShare.
 * @param {Post[]} posts
 * @param {{ now: Date, size: number, followers?: Iterable<string>, seen?: Iterable<string> }} opts
 */
export function rank(posts, { now, size, followers = [], seen = [] }) {
  const fans = new Set([...followers].map((f) => f.toLowerCase()));
  const known = new Set(seen);
  const unique = new Map();
  for (const p of posts) {
    if (known.has(p.id) || fans.has(p.author.toLowerCase()) || unique.has(p.id)) continue;
    const pool = poolOf(p, now);
    if (pool) unique.set(p.id, { ...p, pool, ageMin: Math.round(ageMin(p, now)) });
  }
  const all = [...unique.values()];
  const reach = all.filter((p) => p.pool === 'reach').sort((a, b) => b.views / b.ageMin - a.views / a.ageMin);
  const follow = all.filter((p) => p.pool === 'follow').sort((a, b) => a.ageMin - b.ageMin);
  const followSlots = Math.max(1, Math.floor(size * POOL.followShare));
  const picked = [...follow.slice(0, followSlots)];
  picked.unshift(...reach.slice(0, size - picked.length));
  if (picked.length < size) picked.push(...follow.slice(followSlots, followSlots + size - picked.length));
  return picked;
}
