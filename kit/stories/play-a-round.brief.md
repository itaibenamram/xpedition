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
status: for approval
prs: [2]
version: 3
---

## Story

As a player, I tap Next round and get a round of fresh posts worth replying to (5 on Easy, 10 on Medium, 20 on Hard), each with three moves to pick from: three replies in my voice, each a different shape, and my class's move earns a bonus. I pick a move, open it on X with the draft filled in, edit it if I want, post it myself, and mark it Posted or Skip. Every Posted lands as a hit: my hero attacks, the XP pops, and a combo builds while I keep posting. When the round ends a chest opens with what it earned, marked "checking" until the engine finds my replies on X.

## Screens

Starts from: Desk › Today panel › Next round (today's difficulty already set; Medium until story 2 ships)

1. Next round: the round header says "Round 2 of 5" and one card skeleton per quest shows while the engine builds the round (Q1.1)
2. The round's encounters (5, 10 or 20 by difficulty): each card shows author, follower count, post age, reply count and a one-line post summary, then three moves as skill buttons, each a shape (Story, Ask, Help, Quip, Take a side) with its icon. The class's move is marked with the class icon and "+5" (Q1.2, Q1.8)
3. Pick a move: its draft opens with confidence and why; Reply on X opens X with that draft filled in; back on the desk the card asks Posted or Skip (Q1.3, Q1.4)
4. Posted: the hero plays its attack, "+10 XP" (or "+15 XP" with the class move) pops over the boss marked "checking", the combo counter goes up (x2, x3...), and the card turns done (Q1.5, Q1.9)
5. Round end: a loot chest drops and opens: XP earned (pending), best combo, moves used, the round's cost, and Next round (Q1.6, Q1.10)
6. No fresh posts: the round says when the next pool is ready and makes no Claude call (Q1.7)

Checks:
- Q1.1 A round spends one Claude call and no new X searches when the pool is under 1 hour old. Proof: run log (`claudeCalls: 1`, `searches: 0`).
- Q1.2 No quest targets one of the player's followers, a post already in a past round, or a post older than 60 minutes. Proof: rank test fixtures.
- Q1.3 Every move shown has passed the engine's lint (3 to 40 words, no opener repeated from the last 20 drafts, confidence 75 or more); a quest with no move left is dropped. Proof: `drafts.json` only reaches the desk through `apply`.
- Q1.4 Reply on X is an intent link with the draft; nothing ever posts for the player. Proof: no write call to X in the engine.
- Q1.5 Posted adds a pending action to the save and shows it as "checking", never as confirmed XP. Skip earns nothing and is kept for learning. Proof: `save.pending`, `rounds[].quests[].status`.
- Q1.6 The round end shows the round's data cost and Claude calls. Proof: run log.
- Q1.7 With fewer posts in the pool than the round size the round shows what it has, and with none it makes no Claude call. Proof: run log.
- Q1.8 Each quest offers up to 3 moves, each a different shape, from the same single Claude call; the class's shape is among them when it fits the post. Proof: round test.
- Q1.9 Posted with the class's move adds a pending class bonus (+5, in `engine/rules.mjs`); the combo counts Posted taps in a row this round and a Skip resets it. Proof: score test.
- Q1.10 The chest opens only when every quest of the round is Posted or Skipped, and shows the round's pending XP, best combo and cost. Proof: desk test on a fixture round.

## Data model

- **Pool post**: a post the engine found and ranked (id, author, followers, age, reply count, summary). Refreshed at most once an hour.
- **Player**: voice, topics and learnings, kept in the desk database so the page can build the brief.
- **Round**: number, started at, difficulty, size (5, 10 or 20), its quests, data cost, Claude calls.
- **Quest**: one pool post plus up to 3 moves, the chosen move, why, and a status (open, posted, skipped).
- **Move**: shape, draft, confidence, intent link; `class: true` when it is the player's class shape.
- **Pending action**: what Posted creates (from `engine/score.mjs`): quest id, kind `questReply`, posted at, and `classBonus` when the class move was used. Story 5 turns it into XP.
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

## Modules

- **Key decisions**: Claude writes drafts only; everything else is engine code running in the desk page (D-7). The desk is the only UI.
- **Architecture**: Next round → page: Treg search via the player's connector (only if the pool is over an hour old) → rank → brief → one Claude call for drafts → lint and start the round → save to the desk database. The `xp` command and skill stay for scheduled runs from Claude Code.
- **Contract**: `drafts.json` = `[{ postId, why, moves: [{ shape, draft, confidence }] }]`, up to 3 moves with different shapes. Anything else is rejected by `apply`. Still one Claude call per round: about 3x the output tokens (roughly 1.2k for a Medium round), same input.
- **Edge cases**: low data balance (stop before fetching, say so); a post deleted before Posted (card says so, no XP); Posted tapped twice (counts once, Q1.5 via `claim`).

## Left out

Original posts (story 4), verification and confirmed XP (story 5), follower loot (story 6), level-ups and bosses (stories 7 and 8), difficulty picking and the goal coach (story 2), quote posts.

## Assumed

- Pool rules start from what works on Itai's desk today, kept as numbers in `engine/rules.mjs` so a player can tune them.
- Round size by difficulty is Easy 5, Medium 10, Hard 20, so a day is 3 rounds on Easy and 5 on Medium or Hard. The numbers live in `DIFFICULTY` in `engine/rules.mjs`.
- Unsettled quests carry into the next round and count toward its size (Itai approved the brief with this proposal).
- Lint limits come from `x-run/lint.py`.
- Round cards reuse the kit's `x-quest` and `x-draft` parts; the move buttons, combo counter and chest are new kit parts (kit 1.4).
- Shapes per class: Builder = Story, Archer = Ask, Wizard = Help, Jester = Quip, Knight = Take a side. The other shapes are Answer and Add.
- Juice uses the artist's strips (hero attack, chest from the boss defeat strip's last frame); no art drawn in code.

## Decided

- D-7 (2026-12-09) Itai: Next round runs the round inside the desk page. The page calls Treg through the player's own connector, runs engine/ in the page, and asks Claude only for the drafts. No API key, no cloud session.
- D-6 (2026-12-09) Itai: replies per round vary with the day's difficulty: Easy 5, Medium 10, Hard 20 (sizes approved with the flow).
- D-5 (2026-12-09) Itai: the round plays in a Claude artifact desk, like today's desk. Posted and Skip taps save to the artifact's database; the engine reads them from there.

## Open

- Does the combo change XP? Proposed: no, it is only shown (x2, x3, best combo in the chest), so XP stays a plain count of verified replies.
- Class bonus size? Proposed: +5 XP per Posted with the class move, pending like all XP.
- Quest types (Itai, 14:16, from a creator's daily routine: posts 3-4h apart, 80 comments, proof images, 1 quote, 1 video a day, Articles weekly, weekly analytics, repurpose winners). Proposed: its own story, "Daily quest board", right after this one. Each post type is a quest type with its own XP in `engine/rules.mjs`, verified the same way (the from: search tells reply, post, quote, image and video apart). Difficulty sets the board: Easy 15 replies + 1 post + 1 proof image; Medium 50 replies + 2-3 posts + 1 image + 1 quote; Hard 80 replies + 4-6 posts 3-4h apart + 1-3 images + 1 quote + 1 video. Weekly: 1 Article and a review that turns your best reply into a post quest (repurpose) and names what to drop. Posts get drafts in the same single Claude call; images and videos get an idea, you make them.
- Should the encounters show one at a time (carousel) in this version? Proposed: no, keep the list; encounters and "while you were away" are the next version.


## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
| v2 | 2026-12-09 | for approval | Itai: "Something about the flow is not fun yet"; picked "Pick your move" and "Juice on posted" first (highest instant ROI) | |
| v1 | 2026-12-09 | in development | Itai: "Next round should trigger the agent to do the workflow/loop... through an artifact" (D-7: the round runs in the page) | |
