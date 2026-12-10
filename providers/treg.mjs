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
