---
flow: draft-on-the-spot
title: Draft on the spot, from my journal
short: Draft on the spot
number: 6
preset: blueprint
roles: [player]
modules: [key decisions, data and contract, edge cases, file layout and gates]
sources: [Itai 2026-12-10 "our replies are really overfitted, too similar, not personal, AI-slop", Fable's proposal "Reply drafts that sound like Itai" (https://claude.ai/artifact/4nG9GJnkaKmWZwGRkXTKQv) approved by Itai 2026-12-10 "I approve.... this means we need a draft UI for the desks. a user story of it's own", engine/rules.mjs SKILLS, play-a-round steps 2 and 3, desk/round.js sample call]
depends_on: [play-a-round, loot-later]
stores_data: yes
epic: v1 loop
status: for approval
prs: []
version: 3
---

## Story

As a player, my replies come from what I really know and did, not from a guess about me. I keep a journal of my own material in one or two sentences each: challenges, takes, things I tried, stories, prompts, ideas. In a fight, each skill card shows the journal entry it is loaded with, and the draft is written only when I lift that card, from the post, that entry and replies I really posted. I fix the draft in the hero's bubble, or give a few rough words and let the desk tidy them, then Reply on X carries my final text. The desk keeps that final text, so the next draft sounds more like me, and an edit that adds something new can go into the journal with one tap.

## Screens

Starts from: Desk › Battle › an encounter (the enemy or boss has said the post)

1. A loaded hand: each card names the journal entry it carries; a class skill with no matching entry is not dealt; basic cards are always there (Q6.1)
2. Lift a card, the draft is written now: the hero's bubble shows a skeleton, then the draft; lifting the card again shows the same draft (Q6.2, Q6.3)
3. Write on the journal page: tapping the draft or Edit opens the hero's journal page over the battle (ruled paper, the post pinned on top, a ribbon naming the entry, word count); Reply on X opens X with the page's text (Q6.4)
4. Say it rough: a one-line box on the journal page takes a few typed or dictated words and the desk tidies only those; the result lands on the page with the words it came from (Q6.5)
5. Posted keeps my words: the strike plays as today; for a rough or hand-written reply, or a heavily edited draft, the bubble asks once "Save to journal?" (Q6.4, Q6.7)
6. The Journal: Hero › Journal lists my entries with kind, level and who is resting; a "What happened today?" box adds a line, typed or dictated (Q6.6, Q6.8, Q6.9)
7. A thin journal: under 5 entries the Journal asks for more; class cards are dealt only where an entry matches and basics always play; nothing blocks the round (Q6.10)
8. The draft could not be written: the bubble says so, with Retry and a blank journal page to write my own (Q6.11)
9. Read the whole post: tapping the post bubble opens the journal page with the post in full and formatted, in a box of set height that scrolls; the reply is written under it (Q6.12)

Checks:
- Q6.1 A class skill is dealt only when a journal entry that is not resting or aged out matches the post, and the card names that entry; basic skills (Answer, Add) need no entry. Proof: match test.
- Q6.2 Building a round makes no Claude call for drafts; lifting a card makes exactly one call for that card, and lifting it again reuses the stored draft. Proof: run log test.
- Q6.3 The draft call's brief holds the full post text, the skill's rule, the one entry word for word and up to 3 of the player's own replies, chosen by post kind and topic; a reply posted exactly as drafted is never used as an example. Proof: brief test.
- Q6.4 Reply on X is an intent link carrying the journal page's text as written; Posted stores that final text beside the draft it came from; nothing ever posts for the player. Proof: round test.
- Q6.5 A rough line makes one call whose brief holds the post and the player's words and no journal entry; the result passes the same lint. Proof: brief test.
- Q6.6 An entry used in a posted reply rests until 15 more replies are posted or 24 hours pass, whichever comes first; an entry older than 30 days stops matching unless marked a keeper; numbers in `engine/rules.mjs`. Proof: journal test.
- Q6.7 After Posted, a reply written from a rough line or by hand, or whose final text shares under half its words with its card draft, gets "Save to journal?" once; one tap saves it as an entry, and ignoring it saves nothing. Proof: journal test.
- Q6.8 Adding a line (typed or dictated) creates an entry with a kind and topic words and makes no Claude call. Proof: journal test.
- Q6.9 An entry's level comes only from fetched outcomes of replies that used it (author replies and follows); before any outcome it shows "checking". Proof: journal test.
- Q6.10 With fewer than 5 entries the Journal asks for more; a round still plays with the cards that can be dealt. Proof: desk test.
- Q6.11 When the draft call fails, the bubble offers Retry and a blank journal page; a reply written by hand earns the same as any other. Proof: desk test.
- Q6.12 Tapping the post bubble (enemy or boss) opens the journal page with the whole post as written: line breaks, links and a note for media kept, in a box of set height that scrolls; a draft for that post is written on the same page. Proof: desk test.

## Data model

- **Journal entry**: text (one to three sentences in the player's words), kind (challenge, take, tried-it, story, prompt, idea, project), topic words, created, source (line, edit, seed), keeper, level, uses, last used. Lives in the desk's database with the save.
- **Draft**: one per quest and skill, made on lift: text, entry used (or none), rough line (or none), made at.
- **Posted reply**: from play-a-round, plus draft text, final text, entry used, written by hand.
- **Example**: a posted reply whose final text differs from its draft, or was written from a rough line or by hand. Picked per draft; never stored twice.
- **Outcome**: from the Chronicle (author reply, follow); feeds the entry's level.

## Code hygiene

engine/rules.mjs (JOURNAL numbers: rest 15 replies or 24h, age 30 days, thin under 5, examples 3, self share 4 in 10), engine/journal.mjs and journal.test.mjs, engine/brief.test.mjs (new; journal.mjs pure: match, rest, age, level, save-from-edit test), engine/brief.mjs (one card's brief: post, rule, entry, examples; rough-line brief), engine/round.mjs (round built without drafts; lint on one draft; final text on Posted), engine/desk.mjs (hand dealt from matches), desk/round.js (sample call on lift, draft cache, dictation), desk/index.html (card load line, editable bubble, rough line, Save to journal, Hero › Journal), skills/xpedition/SKILL.md (step 3 Draft removed: the desk drafts), kit/kit.css and kit/src/kit.html (card load line, editable bubble, journal row, daily line). Migration: save.journal added, empty; posted replies without final text keep working and are never examples; rounds already drafted show their drafts. Tests: journal.test.mjs, plus brief, round and desk tests, one per check.

Changes two checks of play-a-round, to be revised there when this story is approved: Q1.1 (a round then spends no Claude call until a card is lifted) and Q1.8 (skills are dealt at round build, drafted on lift).

## Left out

Weekly journal suggestions from the player's repos. Patron post drafts on the quest board (they stay as built). Importing a journal from other tools. Choosing the model: the desk's Claude call decides. The old X reply desk and its scheduled run.

## Assumed

- The journal lives in the desk's database, not in a file, so the phone can add a line.
- Matching is a script on topic words and post kind; no Claude call.
- Kind and topic words of a new line are guessed by the script; the player can tap to change the kind.
- At most 4 of the last 10 posted replies use a journal entry; past that the hand deals basics until the share drops. The number is a starting value.
- A draft stays at most 40 words and passes today's lint; an edited text is not linted, only shown its word count.
- Rules about what a player never says (for Itai: no bedtime trope, family only on family posts) stay in the player's voice file, not in the engine.
- Desktop Wide hand shows the same parts; no separate desktop screen here.
- The journal page opens on a tap (the draft or Edit), not by itself; a draft can still be posted straight from the bubble.
- The journal page takes the top half of the phone so the keyboard fits under it; on Desktop Wide it sits beside the hero.
- The desk already opens the post bubble in place, with line breaks kept (PR 32). Step 9 moves that view onto the journal page and reuses PR 32's text handling; the pinned post is lower than the bubble's box so the writing lines fit.
- The thin-journal number (5) only decides when the Journal asks for more; it never gates a card.

## Decided

- D-14 (2026-12-10) Itai approved Fable's proposal "Reply drafts that sound like Itai" as this brief: runs only find posts, a journal loads the skill cards, drafts are written on card lift, and editing moves into the desk.

## Open

- Where does the "What happened today?" box live? Proposed: in the Journal and at camp between rounds, since camp is where the player rests.
- A draft on lift takes a few seconds. Proposed: show the skeleton, measure in the build, and pre-draft the first card of the next encounter only if a draft takes over 4 seconds.
- Should a reply posted exactly as drafted ever be an example? Proposed: no, so the writer never learns from its own text.
- (added while drawing) Does the rule "at most 4 of the last 10 posted replies use a journal entry" need its own check? Proposed: yes, as Q6.13 at build, once the number is confirmed in play.
- (v2) Should the journal page open by itself as soon as the draft is ready? Proposed: no, on a tap, so a good draft still posts in one tap.
- (v2) Should the page get its own art from the artist (paper, spine, ribbon)? Proposed: ship v1 drawn with kit colours, and ask the artist for a paper texture later.
- (added while drawing) Does a rough-line or hand-written reply earn a class bonus? Proposed: no, it counts as a basic move.

## History

| Version | Date | Status | Why it changed | Issues |
|---|---|---|---|---|
| v1 | 2026-12-10 | for approval | Itai: "where does the user edits? seems like it's not editable... I envisioned a stylized editor (like journal for writing) before posting... something unique" | |
| v2 | 2026-12-10 | for approval | Itai, on the live desk's post bubble: "This needs to be a set height and scrollable so I can read it on mobile. Better yet, pressable so it opens and I see the formatted message... Will work with the changes we're doing to the reply message edits." | |
