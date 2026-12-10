---
flow: play-a-round
title: Play a round of replies
short: Play a round
number: 1
preset: blueprint
roles: [player]
modules: [key decisions, architecture, data and contract, edge cases, file layout and gates]
sources: [Itai 2026-12-09 "we can start building", concept doc "Daily loop v1", "XP and how actions are verified", "Architecture: the system lifts, Claude writes", build plan row 3, desk/index.html Quests tab, x-run leads.py and lint.py]
depends_on: []
stores_data: yes
epic: v1 loop
status: in development
prs: [2, 16, 20, 21, 31]
version: 8
---

## Story

As a player, I tap Next round and get a round of fresh posts worth replying to (5 on Easy, 10 on Medium, 20 on Hard), each with three skills from my class's skill tree: three really different replies in my voice. Skills unlock as my level and stats grow, so my hero plays differently from anyone else's. I pick a skill, open it on X with the draft filled in, edit it if I want, post it myself, and mark it Posted or Skip. Every Posted lands as a hit: my hero attacks, the XP pops, and a combo builds while I keep posting. When the round ends a chest opens with what it earned, marked "checking" until the engine finds my replies on X.

## Screens

Starts from: Desk › Battle › Next round (today's difficulty already set; Medium until story 2 ships)

1. Next round: the battle shows skeletons in the boss's bubble and the three cards while the engine builds the round (Q1.1)
2. The boss says the post: the battle fills the phone; encounters one at a time with pips (D-10, red when skipped); the boss speaks the post (author, followers, age) in a speech bubble; the skills are a hand of cards (3 best-fit unlocked, class skills +5, the next locked skill face down with its lock); swipe the bubble to move between encounters (Q1.2, Q1.8)
3. Lift a card: the hero says that skill's draft in a mint bubble; swipe the card up or tap Reply on X to open X with it; back on the desk, Posted or Skip (Q1.3, Q1.4)
4. Posted: hero attack, "+15 XP checking", combo, mint pip, the next challenger's post in the boss's bubble (Q1.5, Q1.9)
5. Round end: a loot chest with XP (pending), best combo, skills used, cost, Next round (Q1.6, Q1.10)
6. No fresh posts: when the next pool is ready, no Claude call (Q1.7)
7. Your hero: the hero button in the bottom bar opens face, level, XP, boss HP, stats, then Skills (class tree) and Chronicle (flow 4) (Q1.11, Q1.12)
8. Desktop Wide hand (D-12): the phone screen made wide, bigger cards with keys 1-4, Reply on X and Skip small on the hero's bubble (Enter replies, arrows move), the command bar docked under the cards, no sidebar; hero, loot and chronicle open as windows over the paused stage (Q1.3, Q1.8)

Checks:
- Q1.1 A round spends no Claude call until a card is lifted, and no new X searches when the pool is under 1 hour old. Proof: run log (`claudeCalls: 0`, `searches: 0`).
- Q1.2 No quest targets one of the player's followers, a post already in a past round, or a post older than 60 minutes. Proof: rank test fixtures.
- Q1.3 Every move shown has passed the engine's lint (3 to 40 words, no opener repeated from the last 20 drafts, confidence 75 or more); a quest with no move left is dropped. Proof: `drafts.json` only reaches the desk through `apply`.
- Q1.4 Reply on X is an intent link with the draft; nothing ever posts for the player. Proof: no write call to X in the engine.
- Q1.5 Posted adds a pending action to the save and shows it as "checking", never as confirmed XP. Skip earns nothing and is kept for learning. Proof: `save.pending`, `rounds[].quests[].status`.
- Q1.6 The round end shows the round's data cost and Claude calls. Proof: run log.
- Q1.7 With fewer posts in the pool than the round size the round shows what it has, and with none it makes no Claude call. Proof: run log.
- Q1.8 Each quest is dealt up to 3 unlocked skills when the round is built; each is drafted when its card is lifted (flow 6). Proof: round test.
- Q1.9 Posted with a class skill adds a pending bonus (+5; the ultimate +15 and only once per round, numbers in `engine/rules.mjs`); the combo counts Posted taps in a row this round and a Skip resets it. Proof: score test.
- Q1.10 The chest opens only when every quest of the round is Posted or Skipped, and shows the round's pending XP, best combo and cost. Proof: desk test on a fixture round.
- Q1.11 A locked skill is never drafted (no tokens) and unlocks exactly at its level or stat; a stat that is not tracked yet keeps its skills locked and says so. Proof: rules test.
- Q1.12 Every draft passes its skill's own rule, and two drafts for one post that share more than half their words are dropped. Proof: lint test.

## Data model

- **Pool post**: a post the engine found and ranked (id, author, followers, age, reply count, summary). Refreshed at most once an hour.
- **Player**: voice, topics and learnings, kept in the desk database so the page can build the brief.
- **Round**: number, started at, difficulty, size (5, 10 or 20), its quests, data cost, Claude calls.
- **Quest**: one pool post plus up to 3 moves, the chosen move, why, and a status (open, posted, skipped).
- **Move**: skill id, draft, confidence, intent link.
- **Skill**: id, class (or basic), tier (1, 2, stat, ultimate), unlock (level or stat), one-line rule, lint rule. Lives in `engine/rules.mjs`.
- **Stats**: SPEED, GRIT, PULL from the save today; REACH, CHARM, VOICE once replies are verified (story 5). 0 to 100, computed by the engine.
- **Pending action**: what Posted creates (from `engine/score.mjs`): quest id, kind `questReply`, posted at, and `bonus` when a class skill or the ultimate was used. Story 5 turns it into XP.
- **Round** also keeps its combo (current and best).
- A round has as many quests as its size; a quest has one pool post and up to 3 moves; a posted quest has one chosen move and one pending action.

## Code hygiene

Added (all pure unless marked, each with a test on fixture JSON in `engine/fixtures/`):
- `engine/rank.mjs`: pool rules (age, reply count, followers, seen ids), score, top N for today's round size.
- `engine/brief.mjs`: writes `brief.md` (the round's posts, voice rules, 3 newest learnings, last edits). Claude reads only this.
- `engine/apply.mjs`: lints `drafts.json`, builds intent links, writes the round into the save.
- `providers/treg.mjs`: Treg endpoint ids and search calls, shared by the page and `xp`.
- `desk/round.js` (I/O, in the page): Treg through the `mcp` capability, drafts through `sample`, the save in the `db` capability.
- `bin/xp.mjs` (I/O): `xp round` runs fetch (if the pool is stale), rank, brief; `xp apply` takes drafts.json.
- `skills/xpedition/SKILL.md`: the round in under 40 lines: run `xp round`, read brief.md, write drafts.json, run `xp apply`.
Changed: `engine/rules.mjs` gains the pool rules and lint limits. Gates: `npm run check`.

v3 changes: `engine/rules.mjs` (XP.classBonus, SHAPES, CLASS_SHAPE, MOVES), `engine/brief.mjs` (3 moves per post), `engine/round.mjs` (lint per move, one intent link per move), `engine/score.mjs` (chosen move, class bonus, combo), `engine/desk.mjs` (round settled), `desk/round.js` and `desk/index.html` (moves, combo, XP float, hero attack, round chest), `art/src/icons/shape-*.svg` and `combo.svg`, kit 1.4. Migration: none; v2 saves read a single draft as one move. Tests: one per new check (Q1.8 to Q1.10).

## Modules

- **Key decisions**: Claude writes drafts only; everything else is engine code running in the desk page (D-7). The desk is the only UI.
- **Architecture**: Next round → page: Treg search via the player's connector (only if the pool is over an hour old) → rank → brief → one Claude call for drafts → lint and start the round → save to the desk database. The `xp` command and skill stay for scheduled runs from Claude Code.
- **Contract**: `drafts.json` = `[{ postId, why, moves: [{ skill, draft, confidence }] }]`, the 3 skills the brief names for that post. Anything else is rejected by `apply`. Still one Claude call per round: about 3x the output tokens (roughly 1.2k for a Medium round), same input.
- **Edge cases**: low data balance (stop before fetching, say so); a post deleted before Posted (card says so, no XP); Posted tapped twice (counts once, Q1.5 via `claim`).

## Left out

Original posts (story 4), verification and confirmed XP (story 5), follower loot (story 6), level-ups and bosses (stories 7 and 8), difficulty picking and the goal coach (story 2), quote posts.

## Assumed

- Pool rules start from what works on Itai's desk today, kept as numbers in `engine/rules.mjs` so a player can tune them.
- Round size by difficulty is Easy 5, Medium 10, Hard 20, so a day is 3 rounds on Easy and 5 on Medium or Hard. The numbers live in `DIFFICULTY` in `engine/rules.mjs`.
- Unsettled quests carry into the next round and count toward its size (Itai approved the brief with this proposal).
- Lint limits come from `x-run/lint.py`.
- Round cards reuse the kit's `x-quest` and `x-draft` parts; the move buttons, combo counter and chest are new kit parts (kit 1.4).
- Skill trees (Itai: names match the class). Lv 1 / Lv 3 / stat lock / ultimate (Lv 10 + stat, once per round):
  - Builder: Workshop Tale (a real build moment) / Blueprint (2-3 steps) / Show the Build, GRIT 30 / Ship Log, a numbers-backed update, PULL 40
  - Archer: Aimed Shot (one pointed question) / Called Shot (a bold prediction) / Second Arrow (a fact, then a follow-up), SPEED 40 / Volley (an either/or for the author), CHARM 40
  - Wizard: Quick Cantrip (the fix) / Tool Tome (a tool and why) / Arcane Insight (the non-obvious edge case), VOICE 40 / Three-Step Spell (a mini how-to), REACH 40
  - Jester: Jest (12 words max) / Fool's Mirror (self-roast) / Echo Gag (twist a line from the post), CHARM 30 / Grand Farce (absurd analogy), REACH 40
  - Knight: Take the Field (open with your pick) / Hold the Line (push back, one reason) / Duel (a counter-question), GRIT 30 / Oath (a public commitment), PULL 40
  - Basics for every class: Add, Answer.
- Stats: SPEED = share of posted replies to posts under 20 minutes old; GRIT = streak days x 10; PULL = followers per 10 posted replies x 20; all capped at 100.
- Tokens: the brief lists only unlocked skills (about 120 tokens); output about 1.1k on Medium; divergence costs nothing (lint).
- Juice uses the artist's strips (hero attack, chest from the boss defeat strip's last frame); no art drawn in code.

## Decided

- D-11 (2026-12-09) Itai: phone = Card hand, desktop = Arena; the boss says the post; hero info and analytics behind a hero button in the bottom bar.

- D-10 (2026-12-09) Itai: encounters come one at a time, not as a list ("so it's more meaningful"), on a lighter card.
- D-9 (2026-12-09) Itai: post types become quest types (posts 3-4h apart, proof images, quote, video, weekly Article and review) in their own story, "Daily quest board", right after this version. Difficulty sets the board.
- D-7 (2026-12-09) Itai: Next round runs the round inside the desk page. The page calls Treg through the player's own connector, runs engine/ in the page, and asks Claude only for the drafts. No API key, no cloud session.
- D-6 (2026-12-09) Itai: replies per round vary with the day's difficulty: Easy 5, Medium 10, Hard 20 (sizes approved with the flow).
- D-5 (2026-12-09) Itai: the round plays in a Claude artifact desk, like today's desk. Posted and Skip taps save to the artifact's database; the engine reads them from there.

## Open

- Does the combo change XP? Proposed: no, it is only shown (x2, x3, best combo in the chest), so XP stays a plain count of verified replies.
- Bonus sizes? Proposed: class skill +5, ultimate +15 once a round, pending like all XP.
- Stat locks before verification ships: REACH, CHARM and VOICE skills stay locked until story 5? Proposed: yes, so no lock opens on a guess.


## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
| v7 | 2026-12-10 | in development | Itai approved flow 6 "Draft on the spot": "lets do it - we'll change if it doesn't work out." Drafts move from one call per round to one call per lifted card | |
| v6 | 2026-12-09 | in development | Itai: "the screen layout is missing the main game and interaction between the characters and the posting action"; picked Card hand (phone) and Arena (desktop), "making the boss talk the post is kinda genius", hero button in the bottom bar | |
| v5 | 2026-12-09 | in development | Itai: "I am missing arrows to move between posts... on mobile it needs to be a swipe action"; "skipping a post needs to mark the square a different color" | |
| v4 | 2026-12-09 | in development | Itai on the page: "this feels heavy, I need it a bit lighter... interactions needs to come one by one, not as a list"; "text needs to be centered" | |
| v3 | 2026-12-09 | for approval | Itai: "make it a bit more RPG like: certain skills are locked based on user stats. personalize it based on characters... lets go all the way"; "match the skill name to the class" | |
| v2 | 2026-12-09 | for approval | Itai: "Something about the flow is not fun yet"; picked "Pick your move" and "Juice on posted" first (highest instant ROI) | |
| v1 | 2026-12-09 | in development | Itai: "Next round should trigger the agent to do the workflow/loop... through an artifact" (D-7: the round runs in the page) | |
