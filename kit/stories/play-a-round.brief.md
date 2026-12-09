---
flow: play-a-round
title: Play a round of 5 replies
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
version: 1
---

## Story

As a player, I tap Next round and get 5 fresh posts worth replying to, each with a draft in my voice. I open each one on X with the draft filled in, edit it if I want, post it myself, and mark it Posted or Skip. When the round ends I see what it earned, marked "checking" until the engine finds my replies on X, and how far I am toward today's target.

## Screens

Starts from: Desk › Today panel › Next round (today's difficulty already set; Medium until story 2 ships)

1. Next round: the round header says "Round 3 of 10" and 5 card skeletons show while the engine builds the round (Q1.1)
2. Five reply quests: each card shows author, follower count, post age, reply count, a one-line post summary, the draft, confidence and why it was picked (Q1.2, Q1.3)
3. Reply on X opens X with the draft filled in; back on the desk the card asks Posted or Skip (Q1.4)
4. Posted: the card turns done, +10 XP shows in gold marked "checking", and today's bar moves (Q1.5)
5. Round end: what the round earned (pending), today's progress, the round's cost, and Next round (Q1.6)
6. No fresh posts: the round says when the next pool is ready and makes no Claude call (Q1.7)

Checks:
- Q1.1 A round spends one Claude call and no new X searches when the pool is under 1 hour old. Proof: run log (`claudeCalls: 1`, `searches: 0`).
- Q1.2 No quest targets one of the player's followers, a post already in a past round, or a post older than 60 minutes. Proof: rank test fixtures.
- Q1.3 Every draft shown has passed the engine's lint (3 to 40 words, no opener repeated from the last 20 drafts, confidence 75 or more). Proof: `drafts.json` only reaches the desk through `apply`.
- Q1.4 Reply on X is an intent link with the draft; nothing ever posts for the player. Proof: no write call to X in the engine.
- Q1.5 Posted adds a pending action to the save and shows it as "checking", never as confirmed XP. Skip earns nothing and is kept for learning. Proof: `save.pending`, `rounds[].quests[].status`.
- Q1.6 The round end shows the round's data cost and Claude calls. Proof: run log.
- Q1.7 With fewer than 5 posts in the pool the round shows what it has, and with none it makes no Claude call. Proof: run log.

## Data model

- **Pool post**: a post the engine found and ranked (id, author, followers, age, reply count, summary). Refreshed at most once an hour.
- **Round**: number, started at, difficulty, 5 quests, data cost, Claude calls.
- **Quest**: one pool post plus a draft, confidence, why, intent link, and a status (open, posted, skipped).
- **Pending action**: what Posted creates (from `engine/score.mjs`): quest id, kind `questReply`, posted at. Story 5 turns it into XP.
- A round has 5 quests; a quest has one pool post; a posted quest has one pending action.

## Code hygiene

Added (all pure unless marked, each with a test on fixture JSON in `engine/fixtures/`):
- `engine/rank.mjs`: pool rules (age, reply count, followers, seen ids), score, top 5.
- `engine/brief.mjs`: writes `brief.md` (5 posts, voice rules, 3 newest learnings, last edits). Claude reads only this.
- `engine/apply.mjs`: lints `drafts.json`, builds intent links, writes the round into the save.
- `providers/treg.mjs` (I/O, outside the pure engine): fetch searches and the follower list to `cache/`; raw JSON never enters Claude's context.
- `bin/xp.mjs` (I/O): `xp round` runs fetch (if the pool is stale), rank, brief; `xp apply` takes drafts.json.
- `skills/xpedition/SKILL.md`: the round in under 40 lines: run `xp round`, read brief.md, write drafts.json, run `xp apply`.
Changed: `engine/rules.mjs` gains the pool rules and lint limits. Gates: `npm run check`.

## Modules

- **Key decisions**: Claude writes drafts only; everything else is a script. The desk is the only UI.
- **Architecture**: Next round → `xp round` (fetch → rank → brief) → Claude → `xp apply` → desk re-renders from the save.
- **Contract**: `drafts.json` = `[{ postId, draft, confidence, why, shape }]`. Anything else is rejected by `apply`.
- **Edge cases**: low data balance (stop before fetching, say so); a post deleted before Posted (card says so, no XP); Posted tapped twice (counts once, Q1.5 via `claim`).

## Left out

Original posts (story 4), verification and confirmed XP (story 5), follower loot (story 6), level-ups and bosses (stories 7 and 8), difficulty picking and the goal coach (story 2), quote posts.

## Assumed

- Pool rules start from what works on Itai's desk today, kept as numbers in `engine/rules.mjs` so a player can tune them.
- Lint limits come from `x-run/lint.py`.
- Round cards reuse the kit's `x-quest` and `x-draft` parts; no new parts.

## Decided

## Open

- Where does the round play: a Claude artifact desk (taps saved, like today's desk), Claude Code chat plus a read-only desk page, or a local page served by `xp`? Proposed: the artifact desk.
- How does `xp` reach Treg without passing raw JSON through Claude? Proposed: Treg's HTTP API with the player's key; if there is none, Claude calls the Treg tool and pipes its result straight to a file.
- Should Next round wait until all 5 cards are Posted or Skipped? Proposed: no, unsettled cards carry into the next round and count toward its 5.

## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
