---
name: xpedition
description: Play a round of XPedition, the RPG for growing a small X account by replying. Use when the player says /xp, "next round", or a scheduled run fires.
---

# Play a round

Scripts do the work. You read one page and write one file. Never read raw X data, never post on X.
Run every command from the player's folder (save.json, voice.md, topics.md, learnings.md). `xp` is `node <plugin>/bin/xp.mjs`.

1. **Sync the desk.** `db_query` the desk artifact's `quests` collection for docs with status posted or skipped, save them to `cache/taps.json`, run `xp sync cache/taps.json`.
2. **Build the round.** Run `xp round --class <the player's class>` (builder, archer, wizard, jester or knight; builder by default).
   - Exit 3 prints `{"need":"fetch","calls":[...]}`: for each call run the Treg tool with that endpoint and params, save the result as `cache/search-<n>.json` without reading it, then run `xp round --raw cache/search-*.json --cost <spent>`.
   - `{"round":"empty"}`: tell the player when the next pool is ready (`nextPoolMin`). Stop. No drafts.
3. **Draft.** Read `brief.md` only. Write `drafts.json` exactly as it asks: one reply per listed skill for each post, each a truly different reply, in the player's voice, facts only from the voice file.
4. **Apply.** Run `xp apply drafts.json` once. Moves in `rejected` broke lint or their skill's rule and are dropped; the round shows the rest.
5. **Show it.** Run `xp sync`, then `db_write` the ops in `cache/ops.json` to the desk artifact.
6. **Report** in one line: round number, quests, cost, desk link.
