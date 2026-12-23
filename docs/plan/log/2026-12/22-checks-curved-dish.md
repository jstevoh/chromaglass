# The checks read the curved dish's own rest, not a flat 2 mm one

Ships: 42a-4

The dish curved for every look on 2026-12-22 (42a-1, `plateCurve` 0.5 by default: 3 mm in
the middle, 1 mm at the rim, the mean kept), and the Mac checks after that deploy turned 13
checks red. The owner chose, the same afternoon, to keep the curve and teach the checks the
curved dish, not to flatten the default and not to pin the checks to a flat plate. Each check
below was run on main and on main with 42a-1 reverted (the flat control) before it was touched;
only the ones red on main and green on the control were changed, and each now measures against
the dish's own rest gap (`plateRest` in `src/lib/sheet.ts`, the CPU copy of `gapRest`).

- **oilkept**: the gap "at rest" was a flat 0.03 and the oil's share read as an area. It now
  reads each cell against its own rest and the oil as a volume (Σ c·h over the cover) and counts the beads' oil. Main FAIL, after asks 1–4 ok, ask 5 owed
  (42a-9, `--owed=lay`).
- **onepress** (`--owed=dent,ring`): the dent and ring bands were cut for a 2 mm rest; on the
  dome they scale by the dish's own rest drop at the press. Main 4/8, the flat control 8/8,
  after 8/8.
- **classichand** (Lava Pop's hand): ask 3 reads the deepest press in the middle third, each
  cell's rest minus its gap (on the flat dish that is the old least-gap ask exactly; on the dish
  the least gap, 0.0269, sat at the stamp's edge resting at 0.0317, pressed only 0.0048),
  ask 4's "back at rest" by the middle third's own rest. Asks 4, 6 and 7 judge the oil against a
  third run, the same dish with no kick and no rock: on the dome the oil drifts inward on its own
  (+8.7 points in 5 s on the still dish), so "the hand kept the oil" means "no more than the
  still dish moved it". Main red on asks 2, 3, 4 and 6; after asks 1, 3, 4, 5 and 6 ok in the
  cloud (the deepest press 0.0137 under its cell's 0.0432 rest, bar 0.0073; the hand's own -0.8
  points, the discs' +7.4), ask 2 red as the owner's call (42a-5); ask 7 is the Mac's (42a-7).
- **oilride** and **oilride --plate=air**: "no oil made or lost" summed the share, its area,
  which a body carried from the deep middle to the shallow rim changes while its volume holds.
  It now sums Σ c·h over the cover and the beads' oil (the old plate sums its area, as it
  carries it). Main -2.01% (-1.96% on the air plate), bar 1%; after +0.02%, 9/9 (air +0.02%,
  11/11; old plate -0.00%, 9/9).

Not changed, and still red:

- **ferrokick** ("A whole-glass kick leaves the ferrofluid where it was"): red on the dish (in
  0.00148 against the unkicked plate, the Mac 0.00147, bar 0.0005), green flat. Weighing each
  cell by its gap, the centre of mass, reads 0.00141: the centre's definition is not why. The likely reason, not yet proven: the kick
  takes the pool out toward the shallow rim and brings it back, and while it is out the dome's
  pull on it (`domeCurve`, strongest where the gap thins) is not the pull the unkicked pool feels,
  so it comes back nearer the middle. That is the solver's own physics, as the momentum's drift
  is (which the check already turns off, for the same reason), so the bar stays and the item is
  42a-8.

Not the dish's, and not changed here:

- **WebGPU smoke** and **the sound's renders with a plate** were green on deploy 2044, which
  already carried 42a-1. Smoke's error on the Mac is a bind group layout mismatch
  ("decay:rgba32float BindGroupLayout entries 6 vs 8"), a pipeline change of another merge.
- **fx** ("The post chain") and **ferroband** first went red on the deploy after the Mac runner
  moved to the MacBook Pro; the culprit says to read the line on both Macs.
- **albumplate**'s Go control passes in the cloud on the dish and flat alike (correlation 0.997
  and 0.996); the Mac's 0.293 is read 616 ms after the Go in real time, which this machine's
  step rate cannot reproduce.
- **pools** and **neonmix**: not read here. In the cloud the solver is lost after 4 to 9 steps
  with no readbacks, on main and the flat control alike, so the hue spread reads 0.0 and says
  nothing. Both are owed on the Macs (42a-7).

After one skeptic pass the changed checks were tightened, not loosened:

- the still dish is bounded by its own sign (on the dome it may drift inward, never outward, and
  on a flat dish it must hold), so a hand that pushes oil out cannot hide behind the still dish's
  inward drift;
- classichand's ask 6 asks the old discs to pump in on the dome and out on the flat dish, and
  checks that they kicked at all (2 kicks a second);
- onepress's lower bounds lean 1.6 times as far as the upper ones, so the bands widen on the
  dome only by what main's own dish readings span;
- oilkept gains ask 5: the volume per cell, read on the dish's own rest, holds from before a
  regrid to after the new grid's first step (the step that lays the dome over the flat cover). It
  found a real fault: +0.804% on the 0.5 dish, -0.000% flat (the same script on main with 42a-1
  reverted). It is owed (`--owed=lay`, red any other way) as 42a-9, not fixed here;
- oilride counts the beads' oil, and on the old plate (which carries the share by area) it still
  sums the area;
- every changed check throws if the look's `plateCurve` is not the one the app laid, rather than
  reading a missing value as a flat dish;
- classichand's timeout goes 25 to 35 minutes for its third (still) run, until a Mac run times it.

## Found

- **42a-4** (S): the checks read the curved dish's own rest gap, and the oil as a volume, not a
  flat 2 mm gap and an area (shipped here).
- **42a-5** (S, open): on the dome the oil drifts inward by itself, about 1.7 points of the middle
  third a second on Lava Pop's still dish. That is `domeCurve()`'s confinement-gradient pull
  (`capillary.ts`, Reyssat; Dangla and Baroud), real physics, but nobody has set its speed against
  a real clock glass. It is why classichand's ask 2 is red (the water slides whole, 0.54 of what
  moves against a bar of 0.3; flat 0.21): a look change, not a fault in the check, so the bar
  stays. Settle the speed, then either the look or the bar moves, the owner's call.
- **42a-6** (S, open): the old discs pump the oil inward on the dome (+7.2 points past the still
  dish), where on the flat dish they pumped it out (64.8 → 58.6). The control line now asks only
  that they pump it.
- **42a-8** (S, open): ferrokick is red on the dome, 0.00141 inward by the centre of mass, most likely
  (not yet proven by a run with the pull off) because the dome's confinement pull acts on the pool while the kick holds it out. To ask the check's own
  question (does the press ratchet the pool) on a dome, the lab needs a way to take the dome's
  pull off alone, the way `inertia: 0` takes the momentum off, keeping the dome's gap; or the owner
  accepts the drift as the dome's and the bar is set from a real clock glass. Not done here.
- **42a-9** (S, open): on the curved dish a regrid's first step makes oil, +0.804% of the volume
  per cell (the share's area -0.088% through the step), flat -0.000%. oilkept's ask 5 reads it and
  is owed while it does. Why is not known yet: the new solver starts at the flat cover and lays the
  dome in its first step with its volume carry unprimed; read the beads and the share apart
  across that one step, then fix the regrid (start the gap at the dish's rest, or prime the carry)
  and take "lay" out of oilkept's --owed.
- **42a-7** (S, open): Mac readings owed in `docs/plan/needs/42a-7-dome-reds-mbp.md` and `-air.md`: fx and
  ferroband on both Macs, albumplate's Go control, pools and neonmix on the dish.

## Notes

- **42a-1**: its MacBook Pro film was made on 12-23 (needs file met and removed here).
- **38w-19b**: Lava Pop's held hand on the dome now reads against a still dish; its ask 2 waits on
  42a-5.
