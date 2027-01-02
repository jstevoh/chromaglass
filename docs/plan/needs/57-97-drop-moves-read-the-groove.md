# 57-97: each drop move's line for the groove
Need: check
Mac: any
Item: 57-97
Run: npm run grooveuses -- --owed=count,press,round,line,wired,swing,pace,level,strikes,hold
Waits: the drop moves' scaffold (57-70: `src/lib/dropMoves.ts` and `npm run dropmoves`), which is not on main yet. `npm run grooveuses` holds the one drop move main has, the rock's throw and its swell, to the backbeat (group `hold`: 2.4 backbeats in half-time, in two-beat and at the usual pace). Every other move (57-70a to 57-81) owes one more line in `scripts/dropmoves.mjs` once that file exists, written by a session that may write checks before Antigravity builds the move's row: on the made half-time and two-beat of `scripts/groovesongs.mjs`, told the truth as `scripts/grooveuses.mjs`'s `told()` tells it, a throw's release and a hold's length last the same number of backbeats as at the usual pace (within 0.2), and a groove of nulls leaves the move's fixed bars as they are, value for value.
Added: 2026-12-27
