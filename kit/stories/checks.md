# Checks

| ID | Check | Status | Flow | Evidence | Verified |
|---|---|---|---|---|---|
| Q1.1 | A round spends one Claude call and no new X searches when the pool is under 1 hour old | done | play-a-round | bin/xp.test.mjs › Q1.1 a pool under an hour old is reused: no searches in the run log |  |
| Q1.2 | No quest targets a follower, a post from a past round, or a post older than 60 minutes | done | play-a-round | engine/rank.test.mjs › Q1.2 no quest targets a follower, a past round post, or a post older than 60 minutes |  |
| Q1.3 | Every move shown passed the engine's lint (3 to 40 words, no repeated opener in the last 20, confidence 75+); a quest with no move left is dropped | done | play-a-round | engine/round.test.mjs › Q1.3 every draft shown passed lint · engine/round.test.mjs › Q1.12 every draft passes its skill rule, and near-duplicate moves are dropped |  |
| Q1.4 | Reply on X is an intent link with the chosen move's draft; nothing ever posts for the player | done | play-a-round | engine/round.test.mjs › Q1.4 Reply on X is an intent link carrying the draft |  |
| Q1.5 | Posted adds a pending action shown as "checking", never confirmed XP; Skip earns nothing and is kept for learning | done | play-a-round | engine/round.test.mjs › Q1.5 Posted adds pending XP, Skip earns nothing and is kept |  |
| Q1.6 | The round end shows the round's data cost and Claude calls | done | play-a-round | bin/xp.test.mjs › Q1.6 apply writes the round with its cost and one Claude call |  |
| Q1.7 | A short pool shows what it has; an empty pool makes no Claude call | done | play-a-round | bin/xp.test.mjs › Q1.7 an empty pool writes no brief, so Claude is never called |  |
| Q1.8 | Each quest offers up to 3 unlocked skills, at least one from the class, drafted in the one Claude call | done | play-a-round | engine/round.test.mjs › Q1.8 each quest offers up to 3 unlocked skills, one from the class, all in one brief |  |
| Q1.9 | A class skill adds a pending +5 (ultimate +15, once per round); the combo counts Posted in a row and a Skip resets it | done | play-a-round | engine/score.test.mjs › Q1.9 a class skill adds +5, the ultimate +15 once a round; the combo counts Posted in a row |  |
| Q1.10 | The round chest opens only when every encounter is settled and shows pending XP, best combo and cost | done | play-a-round | engine/desk.test.mjs › Q1.10 the chest opens only when every quest is settled, with XP, best combo and cost |  |
| Q1.11 | A locked skill is never drafted and unlocks exactly at its level or stat; an untracked stat keeps its skills locked and says so | done | play-a-round | engine/stats.test.mjs › Q1.11 a locked skill unlocks exactly at its level or stat; an untracked stat keeps it locked |  |
| Q1.12 | Every draft passes its skill's own rule; two drafts for one post sharing over half their words are dropped | done | play-a-round | engine/round.test.mjs › Q1.12 every draft passes its skill rule, and near-duplicate moves are dropped |  |
| Q3.1 | The board holds as many post windows as today's difficulty (Easy 1, Medium 2, Hard 3) plus a Sunday Article window from Medium up | done | quest-board | engine/board.test.mjs › Q3.1 the board holds one window per post of the difficulty, plus the Sunday Article from Medium up |  |
| Q3.2 | A visit's minute is random inside its window but the same on every reload and device; one visit per window | done | quest-board | engine/board.test.mjs › Q3.2 a visit minute is random in its window but the same on every reload, one per window |  |
| Q3.3 | A visit lasts 90 minutes; then the slot is "moved on" and nothing in it can be accepted or posted | done | quest-board | engine/board.test.mjs › Q3.3 a visit lasts 90 minutes, then it has moved on and cannot be accepted or posted |  |
| Q3.4 | No Claude call until Accept; Accept makes exactly one call that drafts only that patron's post type | done | quest-board | engine/board.test.mjs › Q3.4 Accept is only possible while the patron is here; the brief asks for that patron type only |  |
| Q3.5 | Posted adds a pending post action (20 XP plus the chosen boon); one boon per visit | done | quest-board | engine/board.test.mjs › Q3.5 Posted adds a pending post action: 20 XP plus the boon, one boon per visit |  |
| Q3.6 | Post on X opens the composer with the draft (a quote carries the quoted link); nothing posts for the player | done | quest-board | engine/board.test.mjs › Q3.6 the intent opens the composer with the draft; a quote carries the quoted link |  |
| Q3.7 | Cinder Moth stays locked until replies are verified and the board says so | done | quest-board | engine/board.test.mjs › Q3.7 Cinder Moth is locked until replies are verified |  |
| Q4.1 | The Chronicle tiles come from the save only and match the battle log's totals | not started | chronicle |  |  |
| Q4.2 | The climb has one point per day, a gridline and boss icon for every milestone in range, and a pace line only after 2+ days | not started | chronicle |  |  |
| Q4.3 | Each posted reply appears once in the battle log, with only fetched numbers; before its first check it says "checking", and after 48h unfound "not found" | not started | chronicle |  |  |
| Q4.4 | A skill shows an average only from 3+ checked replies; below that it says "needs 3 checked" | not started | chronicle |  |  |
| Q4.5 | Outcomes and followers refresh with the pool in one search and one follower call, with no Claude call | not started | chronicle |  |  |
| Q4.6 | The reply desk history import runs once; running it twice adds nothing | not started | chronicle |  |  |
| Q5.1 | The return plays only fetched outcomes, one at a time; views deal damage (x2 on a weakness), an author reply is a Critical that fells the enemy, a follow from that author joins the camp | not started | loot-later |  |  |
| Q5.2 | A posted reply pays 5 XP at the return, +5 at 100 views, +15 at 1,000 views, 25 for an author reply, followers as today; numbers in engine/rules.mjs | not started | loot-later |  |  |
| Q5.3 | A reply with a link, one sharing over half its words with any of the last 20, or the 3rd reply to one author that day earns 0 XP and says why; drafts never contain a link | not started | loot-later |  |  |
| Q5.4 | The round chest seals at round end and opens at the first return where every reply has a check 12h+ after posting or is 48h unfound | not started | loot-later |  |  |
| Q5.5 | Enemy type is the post's kind (question, help, joke, take); a reach-pool post is an elite (HP 1,000, others 100); skills whose fits hold the type are marked weak | not started | loot-later |  |  |
| Q5.6 | Posted shows the strike and "+5 at the return", never confirmed XP | not started | loot-later |  |  |
| Q5.7 | Nothing is capped: the pace meter counts replies in the last 60 minutes, turns amber at 15, never blocks; a round begun after 60 minutes of rest gets +25% chest XP | not started | loot-later |  |  |
| Q5.8 | The day's first round lights the flame and adds a pending +50 XP; a patron visit turns it gold; streak marks at 3, 7, 14, 30; one missed day a week keeps the streak | not started | loot-later |  |  |
| Q5.9 | A reply not found at its first check asks once, optionally, for its link; 48h unfound earns 0 and leaves the chest | not started | loot-later |  |  |
| Q5.10 | A zone's trail runs from the last boss rung to the next in 4 equal parts, rounded up; the hero's place is followers gained in the zone, never replies, XP or felled enemies | not started | loot-later |  |  |
| Q5.11 | In a trail fight only the enemy stands on stage; the zone's boss shows as the boss icon at the end of the strip, with its HP on the plate | not started | loot-later |  |  |
| Q5.12 | The trail's bestiary counts the zone's felled enemies by type (elites marked); a zone's encounters use that zone's enemy set | not started | loot-later |  |  |
| Q5.13 | A round ends at the zone's own camp: the chest seals there, the flame shows, and a rest timer counts toward the rested bonus; Leave camp starts the next round | not started | loot-later |  |  |
| Q5.14 | At 3 boss HP or less every round is a boss round: the boss on stage speaks each post and no enemy appears; only followers take its HP, and at the milestone the next zone opens | not started | loot-later |  |  |
