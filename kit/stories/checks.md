# Checks

| ID | Check | Status | Flow | Evidence | Verified |
|---|---|---|---|---|---|
| Q1.1 | A round spends one Claude call and no new X searches when the pool is under 1 hour old | done | play-a-round | bin/xp.test.mjs › Q1.1 a pool under an hour old is reused: no searches in the run log |  |
| Q1.2 | No quest targets a follower, a post from a past round, or a post older than 60 minutes | done | play-a-round | engine/rank.test.mjs › Q1.2 no quest targets a follower, a past round post, or a post older than 60 minutes |  |
| Q1.3 | Every draft shown passed the engine's lint (3 to 40 words, no repeated opener in the last 20, confidence 75+) | done | play-a-round | engine/round.test.mjs › Q1.3 every draft shown passed lint |  |
| Q1.4 | Reply on X is an intent link with the draft; nothing ever posts for the player | done | play-a-round | engine/round.test.mjs › Q1.4 Reply on X is an intent link carrying the draft |  |
| Q1.5 | Posted adds a pending action shown as "checking", never confirmed XP; Skip earns nothing and is kept for learning | done | play-a-round | engine/round.test.mjs › Q1.5 Posted adds pending XP, Skip earns nothing and is kept |  |
| Q1.6 | The round end shows the round's data cost and Claude calls | done | play-a-round | bin/xp.test.mjs › Q1.6 apply writes the round with its cost and one Claude call |  |
| Q1.7 | A short pool shows what it has; an empty pool makes no Claude call | done | play-a-round | bin/xp.test.mjs › Q1.7 an empty pool writes no brief, so Claude is never called |  |
