---
product: XPedition
one_liner: An open-source RPG desk that turns growing a small X account into a daily game, for people under ~500 followers who use Claude Code
starting_point: existing
platform: mobile-first
frames: [390x844, 1280x800]
theme: dark
density: comfortable
accent_means: gold = progress you earned (level, streak, posts); mint = XP gained; coral = the boss you are fighting
brand: { logo: "none yet", accent: "#ffd23f", xp: "#5ee6a8", boss: "#ff6b57", ground: "#1d1533", panel: "#2a2047", line: "#43366f", ink: "#f6f1ff", muted: "#c0b4e0", display_font: "Pixelify Sans", text_font: "Rubik", radius: "14px panels, 10px controls, 4px bars", art: "10 true pixel sprites, 192x256, art/px/<class>_<male|female>.png, shown at 1:1 or larger whole multiples" }
building_blocks: [hero stage, class (5: Builder, Archer start; Wizard, Jester, Knight unlock; each male or female), level, XP bar (confirmed + pending), boss bar, stat (REACH, CHARM, PULL), streak, difficulty (Easy, Medium, Hard), goal coach, round, quest (reply or post), draft, loot (attributed follower), boss ladder (to 500), share card]
include: { skeletons: true, motion: brand, data_viz: false, forms: false, tables: false, overlays: true, empty_error: true, rtl: false, drift_audit: false }
stories: { check_prefix: Q, decision_prefix: D-, status: [not started, partly, done], approver: Itai }
kit_dir: kit
tracker: off
proof: show
---
## Product
A daily game for small X accounts: pick a difficulty, play rounds of 5 reply drafts plus 1-3 original posts, and watch your hero level up as followers arrive. Scripts (the `rq` engine) do the fetching, ranking, scoring and verification, so Claude only writes the drafts. Followers are the real score: every XP point is backed by an action found on X. It's different because it's honest (XP stays pending until verified) and it's cheap (cents a day in X data, one small Claude call per round).

Game rules live in the concept doc (https://claude.ai/artifact/Lo6BBQ9GwXGPue7jRaL5eB, sections "Daily loop v1", "XP and how actions are verified", "v1 scope"); this brief only covers how they look. When the two disagree, the doc wins and the brief is updated.

## Design idea
A pocket RPG menu you open once a day: one night-violet world with a sky-blue hero stage, the player's class art standing in it. Pixelify Sans for names and numbers (20-52px), Rubik for text (16px body, 13px minimum). Panels 14px radius with a 2px #43366f edge, controls 10px radius with 44px touch targets, striped 16px bars for XP (mint), boss HP (coral) and daily progress. Motion is the reward: every verified gain animates, and nothing else moves.

## House rules
- Every element earns its place: no copy, icon or number that doesn't drive the next action or show progress toward followers.
- XP shown before it's verified is always marked "checking" in gold; confirmed XP is mint. Never present unverified numbers as final.
- One primary action per screen (Reply on X, Next round, Claim). Everything else is secondary.
- Posting is always manual: buttons open X with the draft filled in, they never post.
- Art is only the 5 class PNGs/WebPs, scaled with image-rendering set and never stretched off-ratio. No emoji, no stock icons in their place.
- Animation only marks a verified change (XP, level, boss hit, loot) and is off under prefers-reduced-motion.
- Numbers use Pixelify Sans and never wrap; labels are sentence case in Rubik.
- Fits a 390px phone with no sideways scroll; the hero and today's progress are in the first screen.

## Story conventions
One story per player job in the daily loop (init, pick difficulty, play a round, post, claim loot, level up, beat a boss, share a card). Checks are numbered Q1, Q2... and each names the data that proves it (save.json field, from: search result, follower diff). Decisions are D-1, D-2... Itai approves each story before it is built.
