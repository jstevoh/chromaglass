# Archive: 56. Vortex rings: smoke rings in the liquid (asked 2026-12-06)

The closed items of [`docs/plan/56-vortex-rings.md`](../56-vortex-rings.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **56-1a** The Rings tool on every look, **shipped** (this PR). A ring fired into the plate is
  its slice through the middle, a vortex pair: two Lamb–Oseen cores laid as a windowed stream
  function, so the pressure solve leaves it whole (lib/vortexPair.ts), with the bottle's dye
  as the slug a nozzle pushes out (sim/ringsLay.ts). A tap fires one in toward the middle, a
  held hand one every 0.35 s along the way it moves; the desk's key R, the phone's dock, the
  remote pad (tap or flick, fired as the finger lifts), a MIDI pad (struck and held), a take
  and the assistant all fire it. The thin gap had dropped the liquid's own momentum as a
  shortcut for the step's time (wgsl/thinGap.ts), so a pair stood where it was laid; it is
  carried again, on every thin gap, as the gap-averaged 6/5 ū·∇ū with a midpoint trace
  (thinMomentum, gpu/fluid/fields.ts). `npm run rings`: a lone ring goes the law's distance
  within 10% over its first tenth of a second (0.96 measured; 0.91 over a whole second), its spin fades at the drag
  time, two pairs head on swap partners and leave sideways (0.56 of their own law, at 72°), and the control (no momentum)
  stands still. How far a ring goes is the liquid's: about a tenth of the plate in water
  (Thickness 0), a puff where it lands in the default light oil.
