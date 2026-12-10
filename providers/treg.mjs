// Treg is the default X data provider. This file only knows Treg's endpoint names and query shapes;
// fetching happens outside the engine and lands as raw JSON files in the player's cache/.
import { POOL } from '../engine/rules.mjs';

/** Search endpoint, about 20 posts per call. */
export const SEARCH = 'tikhub.x.twitter-web-fetch-search-timeline';
export const SEARCH_USD = 0.001;
/** Follower list endpoint, newest first ($0.001). */
export const FOLLOWERS = 'tikhub.x.twitter-web-fetch-user-followers';

/** One search per topic over the pool window. Top, not Latest: Latest is mostly posts nobody sees. */
export function searchCalls(topics, now = new Date()) {
  const until = Math.floor(now.getTime() / 1000);
  const since = until - POOL.maxAgeMin * 60;
  return topics.map((topic) => ({
    endpoint_id: SEARCH,
    params: {
      keyword: `${topic} since_time:${since} until_time:${until} lang:en -filter:replies`,
      search_type: 'Top',
    },
  }));
}

/**
 * Treg relays the provider's answer unchanged; through a connector it can arrive as JSON text,
 * wrapped in Treg's call envelope ({ call_id, body: <the answer> }). Returns the answer itself.
 */
export const payload = (result) => {
  let p = result?.payload ?? result;
  if (typeof p === 'string') p = JSON.parse(p);
  else if (Array.isArray(p) && typeof p[0]?.text === 'string') p = JSON.parse(p[0].text);
  return p?.call_id && p.body ? p.body : p;
};

/** Read follower handles from a followers response. */
export const followerHandles = (response) =>
  (response?.data?.followers ?? response?.followers ?? []).map((u) => u.screen_name).filter(Boolean);

/** The real follower count (the list can be a page short of it). */
export const followerCount = (response) => response?.data?.followers_count ?? response?.followers_count ?? null;

/** Post detail by id ($0.001): only for reply links the player pasted (Q5.9). */
export const DETAIL = 'tikhub.x.twitter-web-fetch-tweet-detail';

/**
 * The one results search (Q4.5, Q5.1): the player's replies and replies to them since the oldest reply still
 * waiting. Latest, so the player's own small replies are not filtered out as low-reach.
 */
export const resultsCall = (handle, since) => ({
  endpoint_id: SEARCH,
  params: {
    keyword: `from:${handle} OR to:${handle} since_time:${Math.floor(since.getTime() / 1000)}`,
    search_type: 'Latest',
  },
});

const tweet = (t, author) => ({
  id: String(t.tweet_id ?? t.id),
  author,
  conv: String(t.conversation_id ?? t.tweet_id ?? t.id),
  at: new Date(t.created_at).toISOString(),
  views: Number(t.views ?? 0),
  text: String(t.text ?? ''),
});

/** Tweets of a search response, as the engine's results check reads them. */
export const tweets = (response) =>
  (response?.data?.timeline ?? []).filter((t) => t.type === 'tweet' && t.tweet_id).map((t) => tweet(t, t.screen_name));

/** One pasted reply's detail; { id, gone: true } when X says it is no longer there, null when the call failed. */
export const detailTweet = (response, id) => {
  const d = response?.data;
  if (!d?.status) return null;
  return d.status === 'active' ? tweet(d, d.author?.screen_name) : { id, gone: true };
};
