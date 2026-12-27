# Red checks for what the looks do with the kind of bar and beat (57-95, 57-96, 57-97)
Ships: none

The reading of 57-90 (`GrooveNow`: beats, groups, split, swing, feel, floor, strikes, phrase) has no reader. Its three
uses can now be built without a Mac: `npm run grooveuses` plays fourteen made songs through the grid, the accent, the
off-beat ear and the hand that rocks the dish, tells them the truth about each song the way the ears will, prints what
the hands do with it today and fails nothing until it is built. No app code changes. It answers the need
`docs/plan/needs/57-95-groove-uses-checks.md`, which this deletes.

**How the hands are told.** One method, `BarGrid.heed(groove)`, called each frame after `grid.update` and before
anything reads the grid. Whatever a hand needs travels in `grid.now` and in what `weighAt` answers, so the engine's
three calls (`Accent.kick`, `hearRock`, `kickRock` in `src/engine/frame/stepDish.ts`) keep today's shapes; a control
reads them from the source. Until `heed` exists the check plays the songs untold and every line prints today's number.

**57-95, the bar's length** (groups `count`, `press`, `round`, `line`, `wired`), on the made five (3+2 and 2+3) and
seven (2+2+3 and 3+4). Today: counted in five or seven 0 % of the time, the one named in 0 % of bars, every kick
pressed 1.00, Swirl 1.25 turns a true bar in five and 1.75 in seven, the same place on the ones 0.00 to 0.11 (1 is
"always the same place"), Sway side to side on 50 to 55 % of ones in five and 0 % in seven, and the phone's line
"Hearing the beat, not yet the bar". Asked: counted right at least 70 % of the time after the first 25 s and wrong
under 5 %, the one pressed hardest and the second group's start next, one turn a bar with no frame going back, and
"Counting the one, in five" or "in seven". `wired` reads the engine's source for `groove.listen` and `grid.heed`.

**57-96, the swing** (group `swing`), on a shuffle whose chop is on every swung "and". Today 0 of 46 are met.
Asked: 70 %, the hand beginning to move between 0.03 s before and 0.12 s after the "and", nowhere else, and not at all
in the song's last five seconds, which are silent.

**57-97, the backbeat, the level kick and the strikes** (groups `pace`, `level`, `strikes`, `hold`). Today: on the
two-beat the dish leans every 1.15 s where the backbeat is 0.58 s apart; its kicks are pressed 1.25, 0, 0.40, 0 where
a level kick asks them alike, and house 1.20, 0.13, 0.48, 0.13; a tresillo's and a half-time's strikes are pressed on
0 % of bars; a drop's swell lasts 1.20 backbeats in half-time at 84 and 4.80 in two-beat against 2.40 at the usual
pace; a half-time with a kick under its snare on three is leant to every 1.43 s where its backbeat is 2.86 s apart.
Asked: the lean's usual gap within 6 % of the backbeat's, level kicks within a tenth of each other and the "and"s
clearly under them, every strike pressed and the one's clearly the hardest, and the swell 1.35 times as wide and 2.4
backbeats long (within 0.2) at every pace.

**What must not move, never owed.** The same shuffle played straight is met on 100 % of 47 "and"s and the hand is
still in its silence; the half-time lines main already meets (the lean at 140 and at 84, the swell at 140) fail if
they break; told nothing from 40 s on, the presses are today's again within five seconds; the repo's made
shuffle is answered on its snare (28 of 28) and nowhere else; a rock song at the usual pace keeps its count, its line,
its press (one, lighter three), its lean every two beats and its 2.40-backbeat swell; today's round hands, given a
made grid that counts five, turn once a bar (1.00 turns, 0 frames back, 100 % side to side), which shows `round` only
needs the grid to count; every line said is one `BAR_LINE` knows; a groove of nulls leaves every number of every
frame as it is; the phone prints the grid's line.

**What a review of the first draft found.** A build that called the first sound "one" and counted on, fired the
off-beat hand from a clock, kept the last groove it was told for good and had its wiring in a comment passed all
sixty lines. Now every song has 1.4 beats cut out after its first kick, so the first sound is a pickup; the chop
ends in silence; a hit is timed when the hand moves; and the lines above ask what that build got through on. The
frame's wiring is still read from the source (comments taken out, between the grid's update and the hits'): a call
in a branch that never runs passes, and only the Mac runs the frame.

**Shown passable.** A throwaway fix for 57-97 (kept out of the repo) turned all of `pace`, `level`, `strikes` and
`hold` green with the controls unchanged and the two null lines really measured: "all 33 passed, 30 owed" against
"all 23 passed, 38 owed, 2 with nothing to measure yet" on main. `round`
is shown by the made-grid control. `count`, `press`, `line` and `swing` have no trial fix: a builder who finds one of
them asks what cannot be done says so in the pull request and changes nothing in the check.

`scripts/groovesongs.mjs` gained `playRow(row)`, the body of `playSong(name)` moved so a check can play a row of its
own; `npm run groove` prints the same 252 lines before and after.

Domains: `scripts`. Phone: the phone's line is one of the check's lines (`line`) and one of its controls.

## Found

- **57-97a** (S, open): each drop move reads the groove. Main's only drop move, the rock's throw and swell, is held to
  the backbeat here (`hold`); the others owe a line in `npm run dropmoves` once its scaffold (57-70) is on main
  (`docs/plan/needs/57-97-drop-moves-read-the-groove.md`).

- **57-96b** (M, open): **the off-beat hand does not come back after a skip or a silence.** On the straight song it
  meets 98 % of 56 "and"s; with 1.4 beats cut out nine seconds in it meets none from 25 s to the end, with one whole
  beat cut 43 %, with two 18 % (and a rock song's press on the one falls from 100 % of bars to 69 %); after a silence
  from 40 to 44.5 s it meets none of the next 20. A DJ's cut, a skipped track and a breakdown all do this. The check
  cuts its songs in their first second for that reason, where today's hands are not yet set.
- **57-95b** (S, open): what the hands do with a groove that is wrong (a level kick told of a rock song, five told of
  a song in four), and whether a count of five is kept once the ear stops saying it. Nobody has said what is wanted,
  so the check asks neither; it needs the owner's or the ears' builder's answer before a line.

## Notes

- **57-96**: the item's reason is wrong. `OffbeatEar` already reaches a swung "and" (it listens from 0.4 to 0.79 of the
  beat). On a shuffle whose chop is on every swung "and" the grid's beat locks onto the chop instead (its beat sits
  0.67 of the way along the true one), the kick then falls in no window, the bar is never found and 0 of 56 are met;
  with the chop 0.58 of the way along, 17 of 56; straight, 98 %. So the build is in the grid: told the swing, it can
  tell the long step from the short one. The made `shuffle` of `scripts/groovesongs.mjs` (snare on two and four) is
  already answered rightly.
- **57-95**: the reading has no field for where the one is, so the grid, told five or seven and the groups, has to find
  the one itself (the low end's rise folded over the told bar, as it does for three and four). The made five at 172
  (`five-fast`, counted at 86 today) is left out of this check: it is the ear's to hear first (57-91).
- **57-97**: half-time at 84 already leans at the backbeat's pace (its kicks fall that way); the line is there to hold
  it. Its swell is the one that is wrong (1.20 backbeats).
