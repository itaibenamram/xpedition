// Pure: follower loot. Each follow seen in a fresh follower list that the last list lacked is one drop.

/** Handles in `now` that `before` lacks, newest first. An empty `before` is a first look: nothing drops. */
export function newFollowers(before = [], now = []) {
  if (!before.length) return [];
  const had = new Set(before.map((h) => h.toLowerCase()));
  return now.filter((h) => !had.has(h.toLowerCase()));
}

/** The loot list after a follower refresh: new drops first, no handle twice. */
export function addLoot(loot = [], handles = [], at = new Date()) {
  const have = new Set(loot.map((l) => l.h.toLowerCase()));
  const drops = handles.filter((h) => !have.has(h.toLowerCase())).map((h) => ({ h, at: at.toISOString() }));
  return [...drops, ...loot];
}
