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
- **56-1b** The Vortex Rings look, **shipped** (this PR). Clear dark water and the ring layer
  on (`vortexRings`): two smoke rings fired head on in three dimensions over the plate, a
  vortex-filament model (lib/vortexFilaments.ts): Biot–Savart over straight segments, the
  Gaussian core smoothed over δ = 0.643a (Rosenhead–Moore, which gives Saffman's speed for a
  Gaussian core; the uniform core's 0.472a and Kelvin's −1/4 of the first plan were the wrong
  core), floored at half the current point spacing, a²L kept plus 4νΔt, a fourth-difference
  filter μ 0.01, 120 points a ring re-laid up to 220 at spacing ≤ a, the rings by the midpoint
  rule and their dye by the fourth-order rule, on the CPU once a frame (engine/frame/stepRings.ts).
  The plate is the sheet through the rings' axis: each core's crossing paints a disc of its dye
  and the grains in the sheet paint theirs (sim/vortexRingsLayer.ts), and the rings are drawn
  as light in an oblique view over it in a pass of their own after the plate's display
  (gpu/ringDraw.ts), so Record, the wall, NDI and the stream see them; a ring's light is
  Spin Light × its core's spin^0.4. Edge sets ν (Re 316 to 100,000 at Ring Speed 1); the kick
  fires a pair when none runs, Fire (desk, phone, remote, a MIDI pad) any time, an idle layer
  after 1.6 s unless Hold; the bass only the next pair's speed; vorticity confinement 0 and the
  music's hands silent (Sound Drive 0). After the cores touch (gap < 2a) the circulation decays
  over one model time unit as a stand-in for the cancellation and reconnection the line model
  cannot hold (56-1g), then the rings fade. `npm run vortexrings` 13/13: a lone ring −3.2% of
  Saffman's speed; head on at Re 50,000 the spin ×2.91 when the cores touch, at Re 316 ×0.18,
  monotone between; the look's step (Γ·dt 0.04) as the fine one (×2.91), 0.06 not (×2.37); dye
  kept round the core; the layer's firing, Hold, bass, fade and paint.
