# 22. Spin the plate
**Partly shipped** (#223, #252, #258, #261, 22n): the Spin tool, Auto Spin, the one dish under a plate, the cut of the swirl's projection and the look's motor retune are in. The shortcuts and what is open are below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

Asked 2026-09-28: "spin the plate on command, or set it to spin automatically at some
rate (or a rate controlled by some other factor, like music tempo); give me a control
(like press) and a setting."

**Shortcuts, named so they are replaced:**

- **22b. The swirl is not carried by its own flow.** τU/L is about 1 for water spun
  hard, so the swirl's inertia matters there; it is integrated in place. Advect it
  with the velocity (a semi-Lagrangian step, as the current is).
- **22c. Coriolis is left out.** In a flat gap it is a pure gradient for a
  divergence-free flow and the projection takes it; with a varying gap a sliver is
  left. Add 2ω_l ẑ×u where h varies, and measure what it changes.
- **22e. The liquid's drag on the dish is ignored.** The dish is a flywheel with its
  own drag (the plate's old spin), not slowed by the liquid it drags; a thick liquid
  should brake a flicked dish harder than water.
- **22f. The performance recorder does not record a Spin hand.** A spin from the tool
  replays as nothing; Auto Spin is a setting, so it replays.
- **22g. With Thin Gap on (18a, #220).** The swirl field hands the thin solve the
  dish's drive as a speed at the rest gap, a/k0, and the solve's own drag 12ν/h²
  brings the liquid to a/k and makes it conserve liquid (`npm run dish`: a pressed
  palm 0.607 against the old plate's 0.534, away from it 0.006 of that; handed the
  integrated swirl it counted the gap twice and the palm read 0.045). Properly the
  dish's drag is a force in the thin solve's own momentum balance (A(k − k0)ẑ×r beside
  18a-2's forces), with no swirl field at all. 18a-2 built that drag for a glass
  sliding as a whole (Glass Smear: hsPrep's A.b.zw, the liquid driven toward U/2
  with the gap's own 12ν/h²); the dish is the same with U = ω×r a cell at a time.
  38v (2026-11-21): the lag is still scaled by k0 (`forces.ts:422-470`) over a range of 1/50
  to 1/1000; fold it into the gap as this item says. Check: each layer's lag within 15% of
  h²/(12ν). (From RS-5.)
- **22l. Nothing winds the middle against the rim now.** The stir was a differential
  rotation, and some looks read by it (galaxy's spiral arms; its preset said so). A
  steady dish under one liquid cannot make one; what does in a real show is a second,
  smaller glass pressed into the middle and turned against the dish: under it the
  liquid is sheared between two glasses and goes round at about the mean of their
  speeds (Couette flow through the gap), outside it at the dish's, so the middle winds
  against the rim along the top glass's edge. If the owner misses the spiral (§28),
  build that as a tool or a setting, with the drag worked out from the gap as the
  swirl's is, not as a stir.
- **22m. What the retune left behind.** (1) The stir sped up and slowed with the
  look's clock (the phrase's lean, the tempo's pace, a scene's swell, the Speed dial);
  a motor does not, so a look whose clock leans a long way turns a little less with
  its swells than it did. (2) The match is the front plate's; a back plate whose
  Background Loop slows its clock had a slower stir, and now turns its dish as fast as
  the front's. (3) Saved looks, scenes and set lists written before keep their old
  dial (0.1 and under) and so lose most of their turn: a load could move an old
  look's dial the way the presets were moved (it needs the look's Speed and Advection,
  which a saved look has). (4) Since the motor is most of what turns acid-trip,
  cyberpunk and stardust-collapse, their liquid turns faster than 0.05 rad/s all the
  time and the swirl's centrifuge runs on every step there, not only while they play
  (22k measured what that costs: under a fifth of a percent of the GPU).
- ~~**22k. The swirl runs on every look with music routed to rotation.**~~ **Measured and cut** (#258). Story in `docs/plan-shipped.md` §22k (moved 2026-10-29, 19m-2).

  Found along the way:
  - **22g's thin palm reads 0.307 in the lab, not the 0.607 written there,** on main before
    this change. Still over the check's half of the old plate's 0.534, but by 15% where it
    was by more than double. Find what moved it (#248 Thin Gap everywhere, #255 the thin
    forces, or the lab's own plate) and either restore it or write down why it moved.
- **22o. The open dish's staircase rim brakes a turning flow.** The slosh dish is a
  Cartesian 64² grid inside a circle; its rim is cell faces, and a flow going round
  the rim meets each step face-on, is turned back and loses energy in the jumps it
  makes there. With no drag at all a lag of 2 rad/s loses 12% of itself in its first
  0.4 s, and a hard stop's overshoot is 74% of Ω/k on water and the default Thickness
  (`npm run spinslosh` 4 prints the share). A cut-cell rim (the face's normal the
  circle's, its length the wetted part) or a polar grid would take it out.
- **22p. The open dish's rim has no wall drag.** A real dish's side wall holds the
  liquid beside it to the glass (a boundary layer √(ν/Ω) thick, under a millimetre);
  the slosh's rim is free-slip. It is small beside the floor's drag on 6 mm of water,
  and smaller than 22o's numerical loss, so it waits for 22o.
- **22i. The hand reads its angle, not its grip.** A hand turns the dish at its
  angular speed round the middle, held to a turn and a half a second, because near
  the middle a small move is a large angle. A hand's real torque is its friction
  times its lever arm: weight each hand by its radius and let a thick liquid's drag
  push back (22e).

- **22q. `npm run flick`'s "the solver is handed the dish's drag" reads a step that does not
  move.** On GitHub's Mac (18c-2's PR, 2026-11-14) the last step's `spinDish` read 0.732 rad/s
  on two branches, at 0.34 s and at 0.44 s after the flick, while the frame's Ω − ω_l fell
  from 0.623 to 0.475, so the line passed or failed (ratio 1.17, 1.54; bar 1.5) on how late
  the read landed. Either the plate takes no step between the flick's first and the read while
  frames draw, or `lastStep` is not the latest; find which, and read the step and the frame
  from the same step.
- ~~**22s-1. `npm run flick` still models a flick on water, while the gap drags at 22 cSt.**~~ **Shipped 2026-12-06 (19ak-37):** `flick.mjs` reads τ off the page from `fluids[0].spinDrag(settings)`, the call the frame loop makes; the trailing lines (2 to 5b) run on water with Thin Gap off, where the liquid really trails (1 cSt, τ ≈ 0.33 s under the 2 mm cover); a new line 7 holds the thin gap to its own viscosity (caught the glass by 0.3 s, where water's τ would leave it at about 0.6). On a thin plate a flick does not trail visibly, and that is the physics: 22 cSt in 2 mm spins up in about 15 ms. Main's deploy of 375c1e5 had read 5/8 (the liquid at the glass's 1.790 rad/s 0.54 s on, the picture 0.944 rad with the glass's 0.988 against water's 0.501). The five quarantine entries are out. History:
  38v-4 (#924) made the thin gap's spin drag read the layer's own viscosity
  (`layerSpinDrag` in `src/lib/turntable.ts`: `thicknessViscosity`, 22 cSt at the default
  thickness), so the liquid is dragged up to the dish in about 8 ms. `scripts/flick.mjs`
  still works its drag time out for water (`TAU.thin`, 1 cSt), about 0.2 s. On main's deploy
  of 2026-11-22 (ebfa3324) the liquid read 1.826 rad/s 0.33 s after the flick against the
  dish's 1.825, the check's drag time wanting 1.159; the picture turned 0.590 rad with the
  glass's 0.609. The physics now does what 38v-4 says; the check measures the old model.
  *Fix:* read the drag time from `layerSpinDrag` on the page's settings, and ask whether a
  flick still trails visibly on a thin plate (a thick, water-thin look, or Thin Gap off, if the
  trailing is the feature to keep). Five lines quarantined on PRs and main's deploys (the turntable line, "a dish the turntable turns drags the same water the same way", passed on ebfa3324's deploy and failed on f825ee6b's, 1.829 rad/s against a drag time wanting 1.132, so it joined the other four the same day)
  2026-11-22 to 2026-12-06 (19ak-18); `flick.mjs` now prints the "n/m checks passed" tally a
  quarantine is counted against. The fix takes the entries out.
- ~~**22r. The spin's weight is a tanh, not the density**~~ (S; Low; **spin half shipped**, `npm run dish` 10). `weightAt` in `src/gpu/wgsl/fluid/forces.ts` is now linear in `dye.a − S.meanD` (18m-3). Story in [`docs/plan-shipped.md`](docs/plan-shipped.md) §22r. Open: `currentForces` (`src/gpu/wgsl/fluid/forces.ts:325`) still passes `dye.a − S.meanD` through `tanh` for tilt (`S.rock`) and gravity (`S.curGrav`), clamped at `maxCur` and not reached by `npm run dish`. (38v, from RS-5.)
