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
9. **The picture's radius.** For a move that changes the pool's volume (Flood, Pour, Soap, Drip, Seed): the radius
   of the plate's light, against the same plate left alone, changes by under 6% a second and is back within 2% a
   bar after the move lets go. A move that adds no liquid holds it within 2% throughout.
10. **Liquid arrives over about a bar.** Liquid a move adds comes in, and goes out, no faster than 6.5 mL a second
   (13 mL over a bar at 120 beats a minute). Put in over half a second, the same 13 mL crossed Lava Pop's plate 17
   times faster than the pool moves and asked three substeps a step: the inflow is otherwise the fastest thing on
   the plate. Pour and Drip are built to it.

Lines 9 and 10 and the first readings are from Flood and Stir (57-70a, 57-70b, `scripts/dropmoves.mjs`). Where a
made plate asks one substep a step before and through a move, line 6 reads the carry's Courant number, which is
what the substeps are counted from: the mean over the move's dearest bar against the same bar of the plate left alone.
The made plate is rocked to and fro, not held at one lean: held, its dye drifts downhill for as long as it is held, a
move that speeds the liquid speeds the drift, and line 5 read Flood's speed as the picture moving 2.1% of its width.
A move's bar for line 2 is read with the move held where it is a hold: Stir as a one-bar throw read 1.13 times.

The bars in 2, 3 and 6 are first guesses from the numbers the rock and the soap drop measured; the first reading of
each move on a made plate sets them, and after that they change only on the owner's answer.
