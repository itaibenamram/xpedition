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

/** Daily difficulty: the day's target and how many reply quests one round holds (D-6). */
export const DIFFICULTY = Object.freeze({
  easy: { label: 'Easy', replies: 15, posts: 1, roundSize: 5 },
  medium: { label: 'Medium', replies: 50, posts: 2, roundSize: 10 },
  hard: { label: 'Hard', replies: 100, posts: 3, roundSize: 20 },
});

/**
 * Which fresh posts are worth a reply. Two pools, from what grew Itai's account:
 * reach = mid-size authors whose post is already pulling views (your reply gets seen),
 * follow = small builders who tend to reply and follow back.
 */
export const POOL = Object.freeze({
  maxAgeMin: 60, // Q1.2
  refreshMin: 60, // Q1.1: a pool younger than this is reused, no new search
  followShare: 0.2, // at most this share of a round comes from the follow pool
  // whole words in the author's bio or the post; crypto accounts rank high but never follow back
  skipWords: [
    'crypto',
    'web3',
    'nft',
    'defi',
    'airdrop',
    'memecoin',
    'giveaway',
    'btc',
    'eth',
    'solana',
    'token',
    'degen',
    'onchain',
  ],
  reach: { minFollowers: 3000, maxFollowers: 80000, minReplies: 2, maxReplies: 40, minViewsPerMin: 3, minLikes: 10 },
  follow: { minFollowers: 500, maxFollowers: 5000, maxReplies: 12 },
});

/** Draft lint (Q1.3). A draft that fails never reaches the desk. */
export const LINT = Object.freeze({
  minWords: 3,
  maxWords: 40,
  minConfidence: 75,
  openerWords: 2, // the opener is the first two words
  openerWindow: 20, // compared against this many past drafts
  bannedOpeners: ['same', 'can relate', 'guilty', 'yes', 'honestly', 'love this', 'too real', 'felt this', 'this is'],
  filler: ['honestly', 'literally', 'basically', 'so true', 'great point', 'love this', 'totally'],
});

/** Stop before fetching when the data balance is below this (USD). */
export const MIN_BALANCE_USD = 0.1;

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
