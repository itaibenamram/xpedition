---
flow: quest-board
title: Daily quest board with patrons
short: Quest board
number: 3
preset: blueprint
roles: [player]
modules: [key decisions, data and contract, edge cases, file layout and gates]
sources: [Itai 2026-12-09 14:17 "different post types = different quests" (TonyChanBuilds routine), D-9, Itai 16:54 "posts = random encounter (time dependent, to spread it out well) and we need like custom characters for those (similar to... hades' gods)", Itai's patron art 18:03 (art/patrons), art/prompts/patrons-prompt.md, engine/rules.mjs DIFFICULTY]
depends_on: [play-a-round]
stores_data: yes
epic: v1 loop
status: in development
prs: [17]
version: 1
---

## Story

As a player, my day has a quest board set by my difficulty. Replies come in rounds; posts never sit in a list. Instead, at a random moment inside each post window, a patron steps onto my stage, one per post type, and offers a post quest and three boons. I pick a boon and accept, Claude drafts the post in that patron's type, I post it myself on X and tap Posted. If I don't open the desk within 90 minutes, the patron moves on and the window is missed, so my posts spread across the day.

## Screens

Starts from: Desk › Today panel (under the replies bar)

1. Quest board: the Today panel shows today's post windows by difficulty (Easy 1, Medium 2, Hard 3, spread across the day), each slot "?" until its patron comes, plus the weekly Article slot on Sunday (Medium and Hard) (Q3.1)
2. A patron appears: inside a window, at a random minute, the patron steps onto the stage between hero and boss (idle strip, facing the hero) and the boss fades; the board slot turns gold with the minutes left; the visit card shows the portrait, name, post type and offer (Q3.2)
3. Pick a boon and Accept: three boons (XP on this post, +2 XP on the next 5 replies, a 1-day streak shield); Accept makes the one Claude call that drafts the post (Q3.4)
4. Post on X: the draft in the patron's type with Post on X; back on the desk, Posted: the patron bows out, "+30 XP checking" floats up, the boon shows on the hero plate and the slot turns mint (Q3.5, Q3.6)
5. Moved on: 90 minutes after appearing, the patron is gone; the slot turns red ("moved on") and the card names the next window (Q3.3)
6. The other patrons: each patron's post type and what Claude drafts for it; Cinder Moth stays locked until replies are verified (Q3.6, Q3.7)

Checks:
- Q3.1 The board holds as many post windows as today's difficulty (Easy 1, Medium 2, Hard 3), spread across the player's day, plus a weekly Article window on Sundays from Medium up. Proof: board test.
- Q3.2 A visit's minute is random inside its window but the same on every reload and device (seeded by date, window and handle); a window gets one visit. Proof: board test.
- Q3.3 A visit lasts 90 minutes; after that the slot is "moved on" and nothing in it can be accepted or posted. Proof: board test.
- Q3.4 No Claude call until the player taps Accept; Accept makes exactly one call, which drafts only that patron's post type. Proof: run log.
- Q3.5 Posted adds a pending post action (20 XP plus the chosen boon); one boon per visit, pending like all XP. Proof: score test.
- Q3.6 Post on X opens X's composer with the draft (a quote carries the quoted post's link); media is attached by the player; nothing posts for the player. Proof: intent link test.
- Q3.7 Cinder Moth (repurpose a winner) stays locked until replies are verified (story 5) and the board says so. Proof: board test.

## Data model

- **Day**: difficulty, the player's time zone, today's windows.
- **Window**: start, end, post type (text, image, quote, video; Article weekly).
- **Visit**: patron, appears at, leaves at (appears + 90 min), status (coming, here, accepted, posted, missed), chosen boon.
- **Patron**: name, post type, art, three boons. Lives in `engine/rules.mjs`.
- **Post quest**: the draft (and for a quote, the quoted post), intent link, status.
- **Pending action**: kind `post`, posted at, boon.
- **Player**: handle (seeds the visit times), voice and facts (brief the draft).
- A day has 1 to 3 windows (plus Sunday's Article); a window gets at most one visit; an accepted visit makes one post quest; a posted quest makes one pending action.

## Code hygiene

Added (pure unless marked, each with a test):
- `engine/board.mjs`: windows for a day and difficulty, seeded visit times, visit state at a given time, boon effects.
- `engine/post-brief.mjs`: the one-patron brief (voice, facts, post type rule, for a quote 3 pool posts to pick from).
- `art/patrons/*.png`: 6 portraits (128x128) and idle strips (512x160) from the artist.
Changed:
- `engine/rules.mjs`: `PATRONS` (post type, art, boons), `BOARD` (window hours, visit minutes 90, weekly day), `XP.post` stays 20.
- `engine/score.mjs`: a `post` claim carries its boon; next-replies boons add to questReply claims while they last.
- `desk/round.js` (I/O): Accept calls `sample` once with the post brief; Posted writes the save.
- `desk/index.html`: board slots, patron on the stage, visit card, boons, draft card.
- `tools/build-desk.mjs`: copies `art/patrons`.
Migration: new keys only (`save.board`); saves without it start today's board. Tests: one per check, named for it.

## Modules

- **Key decisions**: posts are visits, not a list (D-9, Itai 16:54). One patron per post type. The visit is seeded, so the desk can't be reloaded to reroll it. Claude is called only on Accept.
- **Contract**: `post.json` = `{ "visit", "type", "draft", "confidence" }` plus `shot` (image: what to screenshot), `quote` (quote: the post id to quote), `hook` and `beats` (video), `title` and `outline` (Article).
- **Edge cases**: the desk is closed all window (missed, no penalty beyond the slot); the player accepts at minute 89 (the draft stays postable for the rest of the day, the visit is already claimed); difficulty changes mid-day (windows already passed stay, new ones follow the new count); time zone from the browser.

## Left out

- Push notifications when a patron appears (the desk can't send them; later, maybe through a scheduled run).
- Unique boons per patron from the art prompt (reveal best reply, redraft, double XP on author reply): they need verification or extra Claude calls. v1 uses three shared boons.
- Weekly analytics review (its own story).

## Assumed

- Windows: Easy 12:00-15:00; Medium 10:00-13:00 and 17:00-20:00; Hard 09:00-12:00, 13:00-16:00 and 18:00-21:00 (local time). A patron appears in the window's first 90 minutes so it always leaves by the window's end.
- Which patron comes: window 1 is always Inkwell Ama (text); later windows pick Lumen Okk, Twin Wren or Reel Ranger Juno (Hard only), seeded. Old Thalor comes on Sunday's Article window. Cinder Moth replaces a later window once a reply is verified as the week's best (story 5).
- Boons: +10 XP on this post (+15 image, +25 video, +50 Article), +2 XP on the next 5 replies, or a 1-day streak shield. Numbers in `engine/rules.mjs`.
- Post XP: 20, pending until the post is found on X, like replies.

## Decided

- D-9 (2026-12-09) Itai: post types become quest types in their own story, after play-a-round. Difficulty sets the board.

## Open

- Should the player see who is coming next? Proposed: no, "?" until the patron appears (a surprise each window).
- Missed visit: any cost? Proposed: no, the slot just turns red; the streak only counts replies.
- Should a visit also come with the reply round's stage music cue or a sound? Proposed: no sound in v1.

## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
