<p align="center"><img src="art/logo/xpedition_wordmark.png" width="468" alt="XPedition" style="image-rendering:pixelated"></p>

An RPG for growing a small X account by replying. Pick a class, set today's difficulty, and play rounds of 5 replies. XP only counts once the engine finds your reply on X, and every boss is a real follower milestone.

Runs in Claude Code. Scripts do the heavy lifting; Claude only drafts replies and learns your voice. You post every reply yourself.

> Status: pre-alpha. The rules engine, art pipeline and design kit are in; the round loop is next.

## Play

| | |
|---|---|
| Classes | Builder and Archer to start. Wizard, Jester and Knight unlock through achievements. |
| Daily difficulty | Easy 15 replies + 1 post, Medium 50 + 2, Hard 100 + 3, in rounds of 5. |
| XP | Quest reply 10, self-found reply 5, post 20, author replies back 25, new follower 25 to 100. Pending until verified, dropped after 24h. |
| Bosses | 10, 25, 50, 100, 250, 500 followers. 500 is X's real Creator Subscriptions unlock. |

All numbers live in [`engine/rules.mjs`](engine/rules.mjs).

## Repo

| Path | What |
|---|---|
| `engine/` | Pure game rules and scoring, no I/O. |
| `tools/` | Zero-dependency scripts, such as the pixel-art PNG builder. |
| `art/src/` | Master pixel art as rect SVGs. `art/px`, `art/bosses`, `art/logo` are built from it. |
| `kit/` | KitFlow design kit: tokens in `kit.css`, parts and rules in `src/kit.html`. Open `kit/index.html`. |
| `desk/` | The desk mockup the game UI grows from. |
| `fonts/` | Jersey 15 and Rubik (SIL OFL 1.1). |

## Develop

Node 20+.

```sh
npm install
npm run check   # lint, tests, art and kit in sync
npm run format  # fix formatting
npm run art     # rebuild PNGs after editing art/src
npm run kit     # rebuild the design kit
```

Pixel art is shown at whole-number scale only, with `image-rendering: pixelated`.

## License

Code: MIT. Fonts: SIL OFL 1.1.
