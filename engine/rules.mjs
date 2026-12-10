// Game rules as data. Every number here is a design decision; change it here only.

/** XP per verified action. Replies pay at the return, from X's real numbers (flow 5). */
export const XP = Object.freeze({
  questReply: 5, // reply drafted by a round, posted and found on X
  views100: 5, // the reply reached 100 views
  views1k: 15, // ... and 1,000 views
  selfReply: 5, // reply the player found and wrote alone
  post: 20, // original post
  authorReply: 25, // the post's author replied back
  followerDirect: 100, // new follower authored a post you replied to
  followerLikely: 50, // new follower was in a thread you replied in
  followerOther: 25, // new follower, source unknown
  firstRound: 50, // the day's first round lights the flame (Q5.8)
});

/** View marks a reply's XP climbs at, and the XP key each pays. */
export const VIEW_MARKS = Object.freeze([
  [100, 'views100'],
  [1000, 'views1k'],
]);

// ---- Post now, loot later (flow 5): every reply is a fight X decides.
/** Enemy HP by pool; a weakness doubles view damage only, never XP. Unfound after `retreatH` hours, it retreats. */
export const ENEMY = Object.freeze({ hp: 100, eliteHp: 1000, weakX: 2, retreatH: 48 });
/** Nothing is capped: the meter turns amber at a burst, and a round after a rest fills a richer chest (Q5.7). */
export const PACE = Object.freeze({ windowMin: 60, burst: 15, restMin: 60, restedX: 1.25 });
/** The round chest opens once every reply has a check this long after posting (Q5.4). */
export const CHEST = Object.freeze({ openAfterH: 12 });
/** Streak marks; one missed day in any 7 keeps the streak (Q5.8). */
export const FLAME = Object.freeze({ marks: [3, 7, 14, 30], restDaysPerWeek: 1 });
/** Replies that earn 0 XP: a link, over half its words shared with one of the last 20, a 3rd reply to one author a day (Q5.3). */
export const QUALITY = Object.freeze({ repeatOf: 20, repeatShare: 0.5, sameAuthorPerDay: 2 });
/** A zone splits into 4 equal parts; at 3 boss HP every round is a boss round; a return replays the 8 newest fights. */
export const TRAIL = Object.freeze({ parts: 4, gateHp: 3, returnMax: 8 });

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

/** Extra pending XP for the skill a Posted reply used (Q1.9). Basics earn none. */
export const BONUS = Object.freeze({ classSkill: 5, ultimate: 15 });

/**
 * The journal (flow 6): the player's own lines that load the skill cards. Starting values.
 * An entry used in a posted reply rests for `restReplies` posted replies or `restH` hours, whichever comes first;
 * it stops matching after `ageDays` unless it is a keeper. Under `thin` entries the Journal asks for more.
 * A draft reads up to `examples` of the player's own replies; at most `selfShare.max` of the last `selfShare.of`
 * posted replies use an entry; a reply sharing under `saveBelowOverlap` of its words with its draft may be saved.
 */
export const JOURNAL = Object.freeze({
  kinds: ['challenge', 'take', 'tried-it', 'story', 'prompt', 'idea', 'project'],
  restReplies: 15,
  restH: 24,
  ageDays: 30,
  thin: 5,
  examples: 3,
  selfShare: { of: 10, max: 4 },
  saveBelowOverlap: 0.5,
});

/** Skills offered per quest, and the most two drafts of one post may share (Q1.8, Q1.12). */
export const SKILL_SLOTS = 3;
export const DIVERGE = 0.5;

/** Stats, 0-100. null = not tracked yet: its skills stay locked (Q1.11). */
export const STATS = Object.freeze({
  max: 100,
  freshMin: 20, // SPEED: share of posted replies to posts younger than this
  perStreakDay: 10, // GRIT: streak days x this
  pullScale: 20, // PULL: followers per 10 posted replies x this
  untracked: ['REACH', 'CHARM', 'VOICE'], // until replies are verified (story 5)
});

/**
 * Skill trees (names match the class). Tier 1 opens at Lv 1, tier 2 at Lv 3, tier 3 at a stat,
 * the ultimate (tier 4) at Lv 10 plus a stat, once per round. `rule` is all Claude reads;
 * `lint` is checked by the engine (Q1.12); `fits` = posts it suits (question, help, joke, take); `icon` = art/icons/<icon>.png.
 */
const UNLOCK = [{ level: 1 }, { level: 1 }, { level: 3 }];
const tree = (cls, [stat, need], [ultStat, ultNeed], skills) =>
  skills.map((s, i) =>
    Object.freeze({
      fits: [],
      lint: {},
      ...s,
      cls,
      tier: i + 1,
      ult: i === 3,
      unlock: i < 2 ? UNLOCK[i + 1] : i === 2 ? { level: 1, stat, need } : { level: 10, stat: ultStat, need: ultNeed },
    }),
  );
const basic = (s) => Object.freeze({ fits: [], lint: {}, ...s, cls: null, tier: 0, ult: false, unlock: { level: 1 } });

export const SKILLS = Object.freeze([
  basic({ id: 'answer', icon: 'replies', name: 'Answer', rule: 'Answer their question straight.', fits: ['question'] }),
  basic({
    id: 'add',
    icon: 'shape-add',
    name: 'Add',
    rule: 'One fact that extends their point.',
    lint: { question: false },
    fits: ['take'],
  }),
  ...tree(
    'builder',
    ['GRIT', 30],
    ['PULL', 40],
    [
      {
        id: 'workshop-tale',
        icon: 'shape-story',
        name: 'Workshop Tale',
        rule: 'A real moment from your own builds.',
        lint: { me: true },
      },
      {
        id: 'blueprint',
        icon: 'shape-help',
        name: 'Blueprint',
        rule: 'The fix as 2-3 concrete steps.',
        lint: { steps: 2 },
        fits: ['help'],
      },
      {
        id: 'show-the-build',
        icon: 'posts',
        name: 'Show the Build',
        rule: 'What you built for this exact pain.',
        lint: { me: true },
        fits: ['help'],
      },
      {
        id: 'ship-log',
        icon: 'xp',
        name: 'Ship Log',
        rule: 'A numbers-backed update tied to their post.',
        lint: { digit: true },
      },
    ],
  ),
  ...tree(
    'archer',
    ['SPEED', 40],
    ['CHARM', 40],
    [
      {
        id: 'aimed-shot',
        icon: 'shape-ask',
        name: 'Aimed Shot',
        rule: 'One pointed question.',
        lint: { question: true },
        fits: ['take'],
      },
      {
        id: 'called-shot',
        icon: 'shape-side',
        name: 'Called Shot',
        rule: 'A bold prediction.',
        lint: { question: false },
        fits: ['take'],
      },
      {
        id: 'second-arrow',
        icon: 'shape-ask',
        name: 'Second Arrow',
        rule: 'A fact, then a follow-up question.',
        lint: { question: true, lead: true },
      },
      {
        id: 'volley',
        icon: 'combo',
        name: 'Volley',
        rule: 'An either/or question for the author.',
        lint: { question: true, or: true },
      },
    ],
  ),
  ...tree(
    'wizard',
    ['VOICE', 40],
    ['REACH', 40],
    [
      {
        id: 'quick-cantrip',
        icon: 'shape-help',
        name: 'Quick Cantrip',
        rule: 'The fix, in one line.',
        lint: { question: false, maxWords: 20 },
        fits: ['help', 'question'],
      },
      {
        id: 'tool-tome',
        icon: 'shape-help',
        name: 'Tool Tome',
        rule: 'A tool and why it fits.',
        lint: { question: false },
        fits: ['help'],
      },
      {
        id: 'arcane-insight',
        icon: 'shape-pushback',
        name: 'Arcane Insight',
        rule: 'The non-obvious edge case.',
        lint: { question: false },
      },
      {
        id: 'three-step-spell',
        icon: 'shape-help',
        name: 'Three-Step Spell',
        rule: 'A mini how-to in 3 steps.',
        lint: { steps: 3 },
        fits: ['help'],
      },
    ],
  ),
  ...tree(
    'jester',
    ['CHARM', 30],
    ['REACH', 40],
    [
      {
        id: 'jest',
        icon: 'shape-quip',
        name: 'Jest',
        rule: 'A one-liner, 12 words max.',
        lint: { maxWords: 12 },
        fits: ['joke'],
      },
      {
        id: 'fools-mirror',
        icon: 'shape-quip',
        name: "Fool's Mirror",
        rule: 'Roast yourself, not them.',
        lint: { me: true },
        fits: ['joke'],
      },
      {
        id: 'echo-gag',
        icon: 'shape-quip',
        name: 'Echo Gag',
        rule: 'Twist a line from their post.',
        lint: { echo: true },
        fits: ['joke'],
      },
      {
        id: 'grand-farce',
        icon: 'shape-quip',
        name: 'Grand Farce',
        rule: 'An absurd analogy.',
        lint: { like: true },
        fits: ['joke'],
      },
    ],
  ),
  ...tree(
    'knight',
    ['GRIT', 30],
    ['PULL', 40],
    [
      {
        id: 'take-the-field',
        icon: 'shape-side',
        name: 'Take the Field',
        rule: 'Open with your pick.',
        lint: { question: false },
        fits: ['take'],
      },
      {
        id: 'hold-the-line',
        icon: 'shape-pushback',
        name: 'Hold the Line',
        rule: 'Push back, with one reason.',
        lint: { push: true },
        fits: ['take'],
      },
      {
        id: 'duel',
        icon: 'shape-ask',
        name: 'Duel',
        rule: 'A counter-question.',
        lint: { question: true },
        fits: ['take'],
      },
      {
        id: 'oath',
        icon: 'shape-side',
        name: 'Oath',
        rule: 'A public commitment you will keep.',
        lint: { me: true, will: true },
      },
    ],
  ),
]);
export const skill = (id) => SKILLS.find((s) => s.id === id);

// ---- Quest board (flow 3): posts are patron visits, not a list (D-9).
/** Post windows by difficulty, local hours [start, end). A visit appears in a window's first `appearMin` minutes. */
export const BOARD = Object.freeze({
  windows: {
    easy: [[12, 15]],
    medium: [
      [10, 13],
      [17, 20],
    ],
    hard: [
      [9, 12],
      [13, 16],
      [18, 21],
    ],
  },
  article: { day: 0, hours: [14, 17], from: ['medium', 'hard'] }, // Sunday
  visitMin: 90,
  appearMin: 90,
  shieldDays: 1,
});

/** The post XP a patron's boon adds, by post type, and the next-replies boon. */
export const BOONS = Object.freeze([
  { id: 'postXp', icon: 'xp', xp: { text: 10, image: 15, quote: 10, video: 25, article: 50, repurpose: 10 } },
  { id: 'nextReplies', icon: 'replies', xp: 2, replies: 5 },
  { id: 'shield', icon: 'streak', days: 1 },
]);

/** One patron per post type. `rule` is the brief line Claude follows; `extra` is the field the type adds. */
export const PATRONS = Object.freeze([
  {
    id: 'inkwell-ama',
    art: 'inkwell_ama',
    name: 'Inkwell Ama',
    title: 'the Scribe',
    type: 'text',
    offer: 'Tell them what you shipped today, in your own words.',
    rule: 'A text post about something real the player built or learned today. 1-3 short lines, no hashtags, no link.',
  },
  {
    id: 'lumen-okk',
    art: 'lumen_okk',
    name: 'Lumen Okk',
    title: 'the Tinker',
    type: 'image',
    offer: 'Show the build: one picture and a line.',
    rule: 'A caption for a proof image. Also return "shot": what to screenshot (a real screen of today\'s build).',
    extra: 'shot',
  },
  {
    id: 'twin-wren',
    art: 'twin_wren',
    name: 'Twin Wren',
    title: 'the Echo',
    type: 'quote',
    offer: 'Quote one post from your pool and add your take.',
    rule: 'Pick ONE of the pool posts below and write a quote post with a clear take on it. Return "quote": its id.',
    extra: 'quote',
  },
  {
    id: 'reel-ranger-juno',
    art: 'reel_ranger_juno',
    name: 'Reel Ranger Juno',
    title: 'the Ranger',
    type: 'video',
    offer: 'A 30-second clip: hook, three beats, caption.',
    rule: 'A video post caption. Also return "hook" (first 3 seconds) and "beats": 3 short shots, under 30 seconds in all.',
    extra: 'beats',
    hardOnly: true,
  },
  {
    id: 'old-thalor',
    art: 'old_thalor',
    name: 'Old Thalor',
    title: 'the Sage',
    type: 'article',
    offer: 'An X Article: a title and five points.',
    rule: 'The post that announces an X Article. Also return "title" and "outline": 5 points.',
    extra: 'outline',
    article: true,
  },
  {
    id: 'cinder-moth',
    art: 'cinder_moth',
    name: 'Cinder Moth',
    title: 'the Ember',
    type: 'repurpose',
    offer: "Turn your week's best reply into a post.",
    rule: "Turn the player's best verified reply of the week into a standalone post.",
    needsVerified: true,
  },
]);

export const patron = (id) => PATRONS.find((p) => p.id === id);
