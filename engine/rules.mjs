// Game rules as data. Every number here is a design decision; change it here only.

/** XP per verified action. Pending until the engine finds the action on X. */
export const XP = Object.freeze({
  questReply: 10, // reply drafted by a round and posted
  selfReply: 5, // reply the player found and wrote alone
  post: 20, // original post
  authorReply: 25, // the post's author replied back
  followerDirect: 100, // new follower authored a post you replied to
  followerLikely: 50, // new follower was in a thread you replied in
  followerOther: 25, // new follower, source unknown
  dayTarget: 100, // bonus for hitting today's difficulty target
});

/** Hours a pending action may stay unverified before it is dropped. */
export const PENDING_TTL_H = 24;

export const ROUND_SIZE = 5;

/** Daily difficulty: replies and posts that hit the day target. */
export const DIFFICULTY = Object.freeze({
  easy: { label: 'Easy', replies: 15, posts: 1 },
  medium: { label: 'Medium', replies: 50, posts: 2 },
  hard: { label: 'Hard', replies: 100, posts: 3 },
});

/** Follower milestones. Only 500 is a real X unlock (Creator Subscriptions). */
export const BOSSES = Object.freeze([
  { at: 10, name: 'The First Ten', art: '10_the_first_ten' },
  { at: 25, name: 'Echo Wisp', art: '25_echo_wisp' },
  { at: 50, name: 'Half Hundred', art: '50_half_hundred' },
  { at: 100, name: 'Hundred Club Golem', art: '100_hundred_club_golem' },
  { at: 250, name: 'The Mute Wall', art: '250_the_mute_wall' },
  { at: 500, name: 'The Creator Gate', art: '500_the_creator_gate', realUnlock: 'Creator Subscriptions' },
]);

/** Classes. `unlock` reads the player's counters; starters have none. */
export const CLASSES = Object.freeze([
  { id: 'builder', name: 'Builder' },
  { id: 'archer', name: 'Archer' },
  { id: 'wizard', name: 'Wizard', unlock: { counter: 'authorsReplied', need: 10 } },
  { id: 'jester', name: 'Jester', unlock: { counter: 'bestReplyLikes', need: 20 } },
  { id: 'knight', name: 'Knight', unlock: { counter: 'counterReplies', need: 5 } },
]);

export const levelOf = (xp) => Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 50)));
export const xpForLevel = (n) => 50 * n * n;

/** The boss being fought now, or null once the ladder is cleared. */
export const currentBoss = (followers) => BOSSES.find((b) => followers < b.at) ?? null;

/** Class ids open to a player with these counters. */
export const unlockedClasses = (counters = {}) =>
  CLASSES.filter((c) => !c.unlock || (counters[c.unlock.counter] ?? 0) >= c.unlock.need).map((c) => c.id);
