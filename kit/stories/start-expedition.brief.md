---
flow: start-expedition
title: Start your expedition (first open)
short: First open
number: 2
preset: ux
roles: [player]
sources: [Itai 2026-12-09 11:30 "What happens when the user opens the artifact for the first time? ... the init skill we discussed", concept doc "Init", desk/index.html, D-5, D-7, engine/rules.mjs CLASSES and BOSSES]
depends_on: [play-a-round]
stores_data: yes
epic: v1 loop
status: for approval
prs: []
version: 1
---

## Story

As a new player, I open my desk for the first time and get a title screen, not a half-filled dashboard. In four short steps I enter my X handle and see my real follower count, pick a starter class and look, set my topics and voice, and pick today's difficulty. Then the desk opens with my hero facing the first boss above my real follower count, ready for Next round.

## Screens

Starts from: the desk link, opened when the desk database has no player yet

1. Title screen: the wordmark, the five heroes in a row (Builder and Archer lit, the other three dark), and Start your expedition. A player who already exists goes straight to the desk (Q2.1)
2. Your handle: type the X handle; the page looks it up through Treg and shows the name and real follower count before Next (Q2.2)
3. Pick your hero: Builder or Archer, male or female, shown at full size on the stage; Wizard, Jester and Knight show their unlock rule (Q2.3)
4. Your voice: topic chips to search (5 suggested, editable) and up to 3 lines about you; Read my posts builds the voice from the player's last 20 posts in one Claude call (Q2.4)
5. Today's difficulty: Easy, Medium or Hard with replies a day and round size; the first boss is the next milestone above the real follower count (Q2.5)
6. The desk opens: the hero faces that boss, milestones already passed show "cleared before you joined", and the Quests tab says Tap Next round (Q2.6)

Checks:
- Q2.1 The title screen shows only when `player/main` does not exist; with a player the desk opens directly. Proof: desk test with and without a player doc.
- Q2.2 Next on the handle step stays disabled until the Treg lookup returns the account; a handle that doesn't exist says so and costs no more than one lookup ($0.001). Proof: `engine/init.mjs` test on fixture JSON.
- Q2.3 Only unlocked classes can be picked; the choice and look are saved to the player. Proof: `newPlayer` test.
- Q2.4 Setup makes at most one Claude call (Read my posts), and none if the player writes the voice lines themselves. Proof: run log.
- Q2.5 The first boss is the lowest milestone above the starting follower count. Proof: `currentBoss` test.
- Q2.6 Bosses at or below the starting follower count show "cleared before you joined" and give no XP. Proof: `startFollowers` in the player doc, desk test.

## Data model

- **Player** (`player/main`): handle, name, class, look (male or female), topics, voice, facts (up to 3 lines), difficulty, startFollowers, followerCount, followersAt, createdAt.
- **Save** (`save/main`): starts empty (`newSave()`); story 1 fills it.
- A desk has one player; a player has one save.

## Code hygiene

Added:
- `engine/init.mjs` (pure, tested): `newPlayer(input)` checks handle, class (starter only), look, topics (1 to 5), difficulty; `startOf(profile)` reads name and follower count from a Treg profile; `voicePrompt(posts)` writes the one Claude call for Read my posts.
- `engine/fixtures/profile.json`: a real Treg profile response.
- `desk/init.js` (I/O, in the page): the four steps, the Treg lookup, the optional Claude call, writes `player/main`.
Changed:
- `desk/index.html`: title screen and setup steps before the desk; the desk renders only once a player exists.
- `desk/round.js`: reads difficulty from the player.
- `kit/kit.css` + `kit/src/kit.html`: title screen and stepper parts (kit 1.3).
Gates: `npm run check`.

## Left out

Goal coach and the daily target picker beyond difficulty (story 3), changing class later (Classes tab already does it), animations (after the first real round), guilds.

## Assumed

- Each player plays in their own copy of the desk (their own database and connectors); the README links to it.
- Female and male looks use the art in `art/px/`.
- The suggested topics are the five Itai's desk searches today.

## Open

- How does a new player get their own desk? Proposed: a "Copy this desk" link in the README; the copy starts at the title screen.
- Read my posts: worth one Claude call at setup? Proposed: yes, optional, about $0.002 of data plus one call; skip it and write the lines yourself.
- Your own desk already has a player (you). Proposed: keep your current data; you see the title screen only if you reset.

## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
