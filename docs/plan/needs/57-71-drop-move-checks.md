# 57-71: the check each drop move is built to
Need: check
Item: 57-71
Run: `npm run dropmoves -- --owed=fizz,soap,pour,magnet,quicken,heat,glow,gust,drip,seed,auto`
Waits: the scaffold (57-70: `src/lib/dropMoves.ts`, the `dropMove` and `dropAmount` settings, the picker, `npm run dropmoves`) to merge; then Claude Code to add each move's owed lines to `scripts/dropmoves.mjs`, a move at a time, before Antigravity builds that row (57-71 to 57-81)
Added: 2026-12-27

`npm run dropmoves` plays one made song on a made plate: a quiet part, a build, a faint drop (strength about 0.4),
a breakdown, a build, a full drop (strength 1), a breakdown. Each move owes the same lines, with its own measure
from the plan entry (docs/plan/log/2026-12/27-57-71-a-drop-move-for-each-look.md):

1. **Off is today.** With `dropMove: 'none'` the plate after the song is the plate `main` makes, value for value.
2. **It happens.** The move's measure in the bar after the full drop against the bar before, at its item's bar.
3. **A big drop is bigger.** The measure after the full drop over the one after the faint drop, at least 1.5.
4. **It lets go.** A throw's level is under 0.1 two bars after its drop. A hold's level is over 0.8 until the
   breakdown and under 0.1 two bars after it, and it lets go by itself after its longest hold in a song that never breaks down.
5. **The picture stays put.** The centre of the plate's light moves less than 1% of its width through the move.
6. **What it costs.** Substeps asked in the bar before and through the move, printed; red over twice (Surge, Heat, Gust).
7. **The dish does not fill.** For a move that adds liquid (Soap, Pour, Drip, Seed): eight drops in a row leave the
   pool no more than a tenth deeper than it began.
8. **The amount dial.** At `dropAmount` 0 the plate is line 1's; at 2 the measure is larger than at 1.

The bars in 2, 3 and 6 are first guesses from the numbers the rock and the soap drop measured; the first reading of
each move on a made plate sets them, and after that they change only on the owner's answer.
