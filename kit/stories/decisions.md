# Decisions

- **D-1** (2026-12-09) KitFlow pages load no web fonts, so Pixelify Sans and Rubik (both OFL) are bundled: base64 @font-face in kit.css, and as files in assets/fonts/ for the game.
- **D-2** (2026-12-09) The kit has one theme (dark). Every token is light-dark() with the same value on both sides, so the base kit stays valid.
- **D-3** (2026-12-09) Itai: the kit read as generic. The base kit chrome is skinned as the game (display font on headings, buttons, chips and tabs; 2px edges; 4px pixel drop shadows; starfield ground; pixel clouds on the hero stage), so every story inherits the mockup's look.
- **D-4** (2026-12-09) Itai: the UI looked lower-resolution than the 192x256 sprites. Display font changed from Pixelify Sans to Jersey 15 (finer 16-bit pixel steps), outlines thinned to 1px dark + 1px inner highlight like the sprites' shading, radii 8/6/2px, 2px drop shadows, finer bar stripes.
- **D-5** (2026-12-09) Itai: a round plays in a Claude artifact desk (taps saved in the artifact's database), not in chat or a local page. Players need the artifacts connector.
- **D-6** (2026-12-09) Itai: replies per round vary with the day's difficulty (Easy 5, Medium 10, Hard 20) instead of a fixed 5.
- **D-7** (2026-12-09) Itai: Next round runs the round inside the desk page (Treg via the player's connector, engine in the page, one Claude call via sample for drafts). No API key, no cloud session.
- **D-8** (2026-12-09) Itai: the boss looked like a pet. The hero stage is a battle: boss at 3x (2x on phones) facing the hero, HP = followers to its milestone. Badges are pixel icons, every tab has an icon, difficulty moves behind a settings gear (top right), and visuals replace text where they read faster (kit 1.3).
- **D-9** (2026-12-09) Itai: post types become quest types (posts 3-4h apart, proof images, quote, video, weekly Article and review) in their own story, "Daily quest board", right after play-a-round v3. Difficulty sets the board.
- **D-11** (2026-12-09) Itai: the desk is the battle. Phone = Card hand (the boss says the post, skills are cards, swipe up to reply), desktop = Arena (drafts side by side, side rail). Hero info and analytics behind a hero button in the bottom bar. play-a-round v7.
- **D-10** (2026-12-09) Itai: encounters come one at a time, not as a list, so each reply feels meaningful; the encounter card is lighter (no why line or confidence). play-a-round v5.
- **D-12** (2026-12-09) Itai: desktop uses Wide hand, the phone screen made wide (card hand, speech bubbles, command bar docked under the cards), no sidebar. Replaces the Arena of D-11. play-a-round v7.
