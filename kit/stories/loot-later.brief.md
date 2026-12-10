---
flow: loot-later
title: "Post now, loot later"
short: Loot later
number: 5
preset: blueprint
roles: [player]
modules: [key decisions, data and contract, edge cases, file layout and gates]
sources: [Fable's proposal "XPedition: a stronger game loop" (https://claude.ai/artifact/RX2jmsaLPC4Jb1wgfZQwGd) changes 1 to 5, approved by Itai 2026-12-10 "Fables suggestion is the brief and its approved", engine/rules.mjs XP and SKILLS fits, chronicle outcomes]
depends_on: [play-a-round, chronicle]
stores_data: yes
epic: v1 loop
status: approved
prs: []
version: 3
---

## Story

As a player, every reply I send is a fight with an enemy born from the post: a question, a call for help, a joke or a hot take, with big-reach posts as elites, and each one weak to the skills that fit it. Posting is the strike, but the fight is decided by X: when I come back, the desk opens on my earlier fights resolving one by one. Views are damage, an author's reply back is a critical hit that fells the enemy, and an author who follows me joins my camp. The round chest stays sealed until those results land, so the reward is real and never known in advance. Nothing ever stops me from playing more; the game only nudges my pace and pays more for a rested round. XP must never pay for spam. Each zone is a trail from one boss to the next: enemies meet me on the way while the zone's boss waits at the gate at the end, I rest at the zone's camp between rounds, and once I reach the gate every round is a fight with the boss itself. Only new followers move me along the trail.

## Screens

Starts from: Desk › open, with results checked since the last visit

1. The return: the desk opens on earlier fights, one at a time; views hit the enemy's HP (Q5.1)
2. Critical hit and camp: an author replied back and followed; the enemy falls, the author joins the camp, the boss takes a named hit (Q5.1)
3. The sealed chest opens: real XP per reply, zero-XP replies say why, rested bonus (Q5.2, Q5.3, Q5.4, Q5.7)
4. The zone trail: tap the strip; the zone in 4 equal parts, where you stand, the bestiary (Q5.10, Q5.12)
5. An enemy on the trail: only the enemy on stage, the boss icon at the end of the strip; the cards it is weak to (Q5.5, Q5.11)
6. Posted is the strike: the enemy flinches, "+5 at the return", the pace meter (Q5.6, Q5.7)
7. Camp: the round ends at the zone's camp; the chest seals, the flame lights, the rest timer runs, Leave camp (Q5.4, Q5.8, Q5.13)
8. Boss round at the gate: at 3 HP or less the boss itself speaks the posts; no enemies (Q5.14)
9. A reply X can't find: one optional paste (Q5.9)

Checks:
- Q5.1 The return plays only fights with a fetched outcome, one at a time; views deal damage equal to the views (x2 when the skill hit a weakness), an author reply fells the enemy as a Critical, and a follow from that author adds them to the camp. No number shown was not fetched. Proof: return test on fixture outcomes.
- Q5.2 XP follows results: a posted reply pays 5 at the return, +5 at 100 views, +15 at 1,000 views, 25 for an author reply, followers as today; all numbers in `engine/rules.mjs`. Proof: score test.
- Q5.3 A reply containing a link, one sharing over half its words with any of the last 20, or the 3rd reply to one author that day earns 0 XP and says why; drafts never contain a link. Proof: score and lint tests.
- Q5.4 The round chest seals when the round ends and opens at the first return where every reply in it has a check 12 hours or more after posting, or is past 48 hours unfound. Proof: desk test.
- Q5.5 An enemy's type is the post's kind (question, help, joke, take); a reach-pool post is an elite (HP 1,000, others 100); a skill whose `fits` holds the type is marked weak. Proof: enemy test.
- Q5.6 Posted shows the strike and "+5 at the return", never confirmed XP. Proof: desk test.
- Q5.7 Nothing is capped: the pace meter counts replies in the last 60 minutes and turns amber at 15, never blocking a round or button; a round begun after 60 minutes of rest gets +25% chest XP. Proof: pace test.
- Q5.8 The day's first round lights the flame and adds a pending +50 XP; a patron visit that day turns it gold; streak marks at 3, 7, 14 and 30 days; one missed day a week keeps the streak. Proof: flame test.
- Q5.10 A zone's trail runs from the last boss rung to the next in 4 equal parts, rounded up (zone 2: waypoints at 14, 18, 22; zone 5: 138, 175, 213); the hero's place is followers gained in the zone, never replies, XP or felled enemies. Proof: trail test.
- Q5.11 In a trail fight only the enemy stands on stage; the zone's boss shows as the boss icon at the end of the strip, with its HP on the plate. Proof: desk test.
- Q5.12 The trail's bestiary counts the zone's felled enemies by type (elites marked), and a zone's encounters use that zone's enemy set. Proof: trail test.
- Q5.13 A round ends at the zone's camp (each zone has its own): the chest seals there, the flame shows, and a rest timer counts toward the rested bonus; Leave camp starts the next round. Proof: desk test.
- Q5.14 At 3 boss HP or less you are at the gate: every round is a boss round, the boss on stage speaks each post and no enemy appears; only followers take its HP, and at the milestone the next zone's trail opens. Proof: desk test.
- Q5.9 A reply not found at its first check asks once, optionally, for its link; after 48 hours unfound it earns 0 and leaves the chest. Proof: return test.

## Data model

- **Enemy**: one per posted reply: type (question, help, joke, take), elite, HP (100 or 1,000), damage so far, state (open, felled, retreated). Made at Posted from the pool post's kind and pool.
- **Posted reply**: from play-a-round, plus the skill's weakness hit.
- **Outcome**: from the Chronicle (views, replies back, followed, checked at).
- **Sealed chest**: one per round: its replies, rested, sealed at, opened at, XP.
- **Day flame**: date, lit by round, gold, streak, rest day used this week.
- **Zone trail**: zone number, from rung, to rung (the boss), waypoints at each quarter, felled by type. Computed from followers and enemies; nothing new stored but felled counts.
- **Zone camp**: one per zone, where rounds end; holds the rest timer, sealed chests and the flame. Backdrop art per zone from the artist.
- **Camp** (recruits): followers traced to a reply (the Chronicle's traced follows), shown with the reply that won them.

## Code hygiene

engine/rules.mjs (XP changes, ENEMY, PACE, FLAME, CHEST numbers), engine/enemy.mjs (new, pure: type, HP, damage), engine/score.mjs (results-based XP, zero-XP rules), engine/desk.mjs (sealed chest, return queue), engine/pace.mjs (new, pure: pace and flame), engine/trail.mjs (new, pure: zone, waypoints, hero place, bestiary), engine/round.mjs (lint: no links), desk/round.js and desk/index.html (return screen, enemy slot, sealed chest also in the Loot tab, flame, pace), art/enemies/ (from the artist, zone 1). Migration: save.chests and save.flame added; rounds ended before this ships become opened chests (no retro sealing); pending questReply actions keep their old 10 XP; XP.dayTarget replaced by XP.firstRound. Tests: enemy.test.mjs, pace.test.mjs, trail.test.mjs, plus score, round (link lint) and desk tests, one per check.

## Left out

Weekly Trial and its share card, the camp screen itself, skill mastery stars, relics (Fable's changes 6 to 9: later stories). The enemy roster and sprites (separate art thread). Desktop Wide hand shows the same parts; no separate desktop screen here.

## Assumed

- Enemy HP equals a view mark: 100 for a normal enemy, 1,000 for an elite, so felling one by views lines up with the +5 / +15 view XP.
- A weakness doubles view damage only; it never changes XP.
- An enemy not felled within 48 hours retreats; its reply keeps the XP it earned.
- The chest opens at the first return where every reply has a check 12 hours or more after posting.
- The pace meter turns amber at 15 replies in an hour.
- "Help users paste without overburdening": the engine finds replies itself; only a reply not found at its first check asks once, optionally, for its link.
- The zone's enemy art comes from art/enemies/ (PR 24); the page shows type icons where that art is not on main yet.
- Waypoints split each zone in 4 equal parts, rounded up; the gate (boss rounds) starts at 3 boss HP or less.
- The trail strip ends with the boss icon (Itai). The boss plate carries the boss portrait beside name and HP (Itai: "redesign the boss place to include the portrait"); portraits `art/icons/boss-<rung>.png` (24x24, shown at 2x) are being generated (reply-quest/art/prompts/boss-portrait-prompt.md); camp art per reply-quest/art/prompts/camp-prompt.md (night camp per zone, shared props, campfire strip, log, sit strips), the page crops the boss still at 1x until then. Camp backdrops per zone are also an artist request; the stage layers stand in.
- Waypoints are markers only in v2: no reward, so progress stays honest. (Proposed rewards are an open question.)

## Decided

- D-13 (2026-12-10) Itai approved Fable's game loop proposal as the brief: post now, loot later; no daily caps, pace only nudges; XP skips links, near-repeats and a 3rd reply to one author a day; every reply is a fight with an enemy typed from the post.

## Open

- Should a waypoint give something (a chest, a new enemy type, a relic)? Proposed: a small waypoint chest later, with relics; markers only for now.

- Does a weakness do more than double view damage? Proposed: no, it only speeds the enemy's fall, so XP stays tied to real results.
- Chest opens 12 hours after the last reply's posting? Proposed: yes; later results still pay through the next return.
- Play-a-round moves to v8 to show the enemy on its screens (this story draws them). Proposed: revise it once this story is approved.

## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
| v1 | 2026-12-10 | for approval | Itai: "wait - an enemy appears instead of the boss.... we need to think about the 'trail' in each zone and how we progress in it (this needs to be part of story 5)" | |
| v2 | 2026-12-10 | for approval | Itai: "I don't like it. We need to generate icons for each boss and have it at the top. Between rounds maybe we need to be at camp (different camps for each zone) and we need to think when we're facing the boss"; "why is there an enemy here?"; "how do you decide the 4 parts? ... a portrait of each boss at the top (we can't see the boss... not all of them are flying, it needs to match the lore)" | |
