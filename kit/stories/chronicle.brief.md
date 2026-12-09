---
flow: chronicle
title: "Chronicle: how your replies did"
short: Chronicle
number: 4
preset: blueprint
roles: [player]
modules: [key decisions, data and contract, edge cases, file layout and gates]
sources: [Itai 2026-12-09 18:06 "I am missing the analytics we had in the original (and working) X reply desk", the X reply desk (Results, Followers, Learnings tabs), x-run follower attribution, engine/rules.mjs BOSSES]
depends_on: [play-a-round]
stores_data: yes
epic: v1 loop
status: for approval
prs: []
version: 1
---

## Story

As a player, I want to see what my replies actually did, the way the X reply desk showed it: my follower climb toward the next boss, every posted reply with its views, likes, replies back and whether that author followed me, which of my skills land, and what each round cost. It lives in one tab, the Chronicle, in the game's look, and it fills itself when the pool refreshes, so I never type a number.

## Screens

Starts from: Desk › Learned tab (renamed Chronicle)
1. Chronicle at a glance: eight tiles (Q4.1)
2. The climb: followers per day, boss milestones, pace to the next boss (Q4.2)
3. Battle log: every posted reply with its outcome (Q4.3)
4. Skills that land: average views per skill, reach vs follow pool (Q4.4)
5. Rounds and learnings (Q4.5)
6. Your reply desk history comes along: one-time import (Q4.6)

## Data model

Day (followers, new handles), Follower (traced to a posted reply), Posted reply, Outcome (views, likes, replies back, followed), Round, Learning, Import. Stored in save.chronicle.

## Code hygiene

engine/rules.mjs (CHRONICLE numbers), engine/chronicle.mjs (new, pure), engine/score.mjs (outcomes feed verification), providers/treg.mjs (fromSearch, followers), desk/round.js (refresh with the pool), desk/index.html (Chronicle tab), tools/import-desk.mjs (new). Migration: save.chronicle only. Tests: chronicle.test.mjs, one per check.

## Left out

Impressions on own posts (quest board posts get their row when that story ships). Weekly share card. Comparing with other players.

## Assumed

- A skill average needs 3 checked replies.
- A reply unfound after 48 hours is "not found" and leaves the averages.
- The pace line needs 2 days of data.

## Open

- Build together with verification (story 5)? Proposed: yes, one PR, same from: search.
- Import the X reply desk history once? Proposed: yes, on first open.
- Kit brief data_viz false becomes true (one climb chart style and bars). Proposed: yes, kit 1.7.

## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
