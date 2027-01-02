# Red checks for the bubble list, second part: undo, the dye by a drop of oil, the old plate, the glow's cost
Ships: none

Four more checks that fail today, each with its red lines named, so the fixes can be built without a Mac. No
app code changes. Each was turned green once by a trial fix, which was then taken back.

- `npm run bubbleundo` (38h-22c): an undo puts the liquid back and not the air's own memory, so a crowd that
  had stood for a minute is taken for new air and pushes the liquid out a second time.
- `npm run bubbleoilside` (38h-16cn): between a bubble and a drop of oil the dye falls to 0.89 of the pool as
  the bubble grows and to 0.70 while it stands. The trial fix leaves 0.93.
- `npm run bubbleoldplate` (38h-16aq, 38h-16aj, 38h-16ad): with Thin Gap off, 0.95 of the poured liquids and
  the reagent stays under a bubble put down whole, is swept to 9 times the pool against its rim as it drifts, and
  where a grown bubble pops 0.13 is left. With Oil Bodies on, 0.85 stays under it. The flow round a
  drifting bubble (16ad) is held: with the air's push taken out of a copy the line fails.
- `npm run glowtimed` (38h-16bs): neither of the two passes Bubble Glow draws writes its times where the plate's
  pass does, so the app's GPU total is short by both.

None of the four asks for a louder bubble.

A reviewer went through the four for ways to pass and still be wrong, and found eight. Five are closed: an undo
after which any crowd at all is let stand (a second crowd, never seen before, now has to push; the trial
fix written first was itself that wrong one, and the one that holds keeps the bubbles' list with the plate); dye heaped
against the rim of the oil drop's bubble; a thin wake on the old plate that only its highest cell was read for; a
single pair of times across the glow's two passes, which was refused and is right; and the old plate's two
owed ids, which one change may well turn green together. Three are said in the checks' headers and not caught: stopping Oil
Bodies whenever there is a bubble, bypassing its carry under one on the old plate (a far drop and a dye of
the oil's own were tried for these, and read the same either way), and one name for both of the glow's
timings, since no times come back on software WebGPU. Whoever reviews the fixes looks for those three.

## Found
- **38h-16cn-2** (S, open): round a drop of oil with no bubble near it, the dye already stands between 0.88 and
  1.18 of the pool. It is even with Oil Tension at 0 or Oil Bodies at 0; the cause is not found.
- **38h-16ad-2** (S, open, low): on the old plate (Thin Gap off) the liquid runs round a drifting bubble some ten times
  more slowly than an ideal flow would, with the right shape; the rest is moved by the plate's level. The cause is not
  found (the clamp on the air's rate, `AIR_RATE_MOST`, was not ruled out). No shipped look opens with that plate.

## Notes
- **38h-22c**: check written, `npm run bubbleundo -- --owed=stands`. What holds it is laying the kept plate's own bubbles into
  the air as the undo is made, not marking whatever crowd comes next as one that stood.
- **38h-16cn**: check written, `npm run bubbleoilside -- --owed=beside`. The item's own diagnosis is wrong: it is
  not how fast the bubble is blown. Oil Bodies (`bodyPartition` in `src/gpu/wgsl/fluid/oil.ts`) counts the
  cells under the air as full of liquid that has no dye, and levels the water's dye into them. Handing the dye
  back as the oil crosses a face (`oilDyeCarry.ts`) did not help.
- **38h-16aq**: check written, `npm run bubbleoldplate -- --owed=under,bodies`; its build takes out `under`.
- **38h-16aj**: the same command; its build takes out `bodies`. One change held both in the trial.
- **38h-16ad**: held by the same check.
- **38h-16bs**: check written, `npm run glowtimed -- --owed=timed`.
- **38h-16aa**: closed already by `25-bubble-flux-carry.md`.
- **38h-16ar** (the wake line of `bubblelevel`): measured, no check change, and it closes. The item said the wake sat
  at 0.906 against a bar of 0.9. On main now it is 0.932 to 1.025 of the pool at 256 cells and 0.941 to 1.011 at
  384, so there is room under the bar and more of it on the finer grid.
- **38h-21a**: no check. Gas fed from a drop the hand lays, or with the pour, needs a tool that does not exist yet,
  with its phone version: a design first.
- **38h-16bb**: no check. The list the shader reads can say an ellipse and nothing with a waist, so a joining
  bubble's shape needs a new number in it, and a design first.
- **38h-22d**: no check. The app already says its grid (`status.grid`, and `scripts/appfilm.mjs` logs it); the film that
  missed it came from a scratch script on the laptop, so the next one filmed there writes the grid down with its times.
