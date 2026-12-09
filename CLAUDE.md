# XPedition

- Token efficiency is the product. Scripts do the work; Claude drafts replies and learns voice only. Prefer a script over reading raw data.
- Every character has a purpose: no placeholder files, no speculative features. Build from approved KitFlow stories in `kit/stories/`.
- Game numbers live in `engine/rules.mjs` only. `engine/` stays pure (no I/O) and fully tested.
- Posting on X is always manual (intent links). Never automate posting.
- Art: edit `art/src/*.svg` (from the artist), run `npm run art`. Never redraw art in code. Whole-number scale, pixelated.
- UI uses `kit/kit.css` tokens only. Run `npm run kit` after kit edits; `kit/*.mjs` are KitFlow's, do not edit.
- Before a commit: `npm run check`.
