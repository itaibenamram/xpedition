// Treg is the default X data provider. This file only knows Treg's endpoint names and query shapes;
// fetching happens outside the engine and lands as raw JSON files in the player's cache/.
import { POOL } from '../engine/rules.mjs';

/** Search endpoint ($0.001 per call, about 20 posts). */
export const SEARCH = 'tikhub.x.twitter-web-fetch-search-timeline';
/** Follower list endpoint, newest first ($0.001). */
export const FOLLOWERS = 'tikhub.x.twitter-web-fetch-user-followers';

/** One search per topic over the pool window, newest first. */
export function searchCalls(topics, now = new Date()) {
  const until = Math.floor(now.getTime() / 1000);
  const since = until - POOL.maxAgeMin * 60;
  return topics.map((topic) => ({
    endpoint: SEARCH,
    params: {
      keyword: `${topic} since_time:${since} until_time:${until} lang:en -filter:replies`,
      search_type: 'Latest',
    },
  }));
}

/** Read follower handles from a followers response. */
export const followerHandles = (response) =>
  (response?.data?.followers ?? response?.followers ?? []).map((u) => u.screen_name).filter(Boolean);
