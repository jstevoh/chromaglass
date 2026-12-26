# 56. Vortex rings: smoke rings in the liquid (asked 2026-12-06)

*Asked 2026-12-06: the owner looked at a preview of two smoke rings colliding head on (the
vortex-filament model of the Navier–Stokes question, a page in the owner's project files) and
asked whether it would be a mode in ChromaGlass or "just make some liquid act differently",
then said "ok lets build it". The owner's go puts this section ahead of the launch focus. Not a
separate mode and no new liquid: a tool on every look, then a look of its own. Real physics at
the core, as every section; never a claim that it shows or solves a singularity.*

- **56-1** Vortex rings in ChromaGlass: the Rings tool (56-1a) and the Vortex Rings look
  (56-1b), each its own PR, the phone version in the same PR as each.

- **56-1f** The rings' cost on the Air: up to about 2 to 4 ms of the main thread a frame at 220
  points a ring (this container's node, `npm run vortexrings` prints it). Measure it in the app on
  the Air; if it shows in the frame times, step the layer in a Worker (it is plain arrays).

- **56-1g** What happens after the cores touch is a stand-in: the circulation decays over one model
  time unit while the line model rides on. The real event is the cores' cross-diffusion and the
  lines cut and re-joined into small rings flung outward (Kida and Takaoka; Lim and Nickels'
  photographs). A reconnection model (cut where two opposite segments come within 2a, re-join
  the pieces, as Chorin's and Kida's filament codes do) would show the small rings; until then
  the layer fades, said so in its comment.

- **56-1h** A thin core runs short of Saffman's speed: at a = R/22.5 straight segments read
  −19% at 120 points and −10% at 220 (`npm run vortexrings` (b)). At contact the rings are about
  that thin (a 0.07 at R 3.1). A curved-segment or local-induction correction for the segment
  a point sits on would close it without more points.
  - 2026-12-22, #1964: (2026-12-22, no code changed): blocked on the owner's decision to reopen Vortex Rings (`56-1k`); `docs/plan/56-vortex-rings.md` holds all of `56-1` behind `VORTEX_ON_HOLD = true` in `src/lib/vortexHold.ts` (#1267, #1273: "Nothing else in 56-1 is worked while it holds"), and `docs/plan/needs/46j-2c-56-1b-2-hold.md` (#1778) already records the same `Need: owner` wait. Reopening `56-1` (lifting `56-1k`'s hold) clears it; on `origin/main` `npm run vortexrings` prints `13/13 passed` (`(b)` `a = R/22.5`: `-17.5%` at 120 points, `-7.8%` at 220).
  - 2026-12-22, #2006: (2026-12-22, no code changed): blocked on the owner's decision to reopen Vortex Rings (`56-1k`); `docs/plan/56-vortex-rings.md` holds all of `56-1` behind `VORTEX_ON_HOLD = true` in `src/lib/vortexHold.ts` (#1267, #1273: "Nothing else in 56-1 is worked while it holds"), and `docs/plan/needs/46j-2c-56-1b-2-hold.md` (#1778) already records the same `Need: owner` wait. Reopening `56-1` (lifting `56-1k`'s hold) clears it; on `origin/main` `npm run vortexrings` prints `13/13 passed` (`(b)` `a = R/22.5`: `-17.5%` at 120 points, `-7.8%` at 220).
  - 2026-12-22, #2097: (2026-12-22, no code changed): blocked on the owner's decision to reopen Vortex Rings (`56-1k`); `docs/plan/56-vortex-rings.md` holds all of `56-1` behind `VORTEX_ON_HOLD = true` in `src/lib/vortexHold.ts` (#1267, #1273: "Nothing else in 56-1 is worked while it holds"), and `docs/plan/needs/46j-2c-56-1b-2-hold.md` (#1778) already records the same `Need: owner` wait. Reopening `56-1` (lifting `56-1k`'s hold) clears it; on `origin/main` `npm run vortexrings` prints `13/13 passed` (`(b)` `a = R/22.5`: `-17.5%` at 120 points, `-7.8%` at 220).
  - 2026-12-22, #2332: (2026-12-22, no code changed): blocked on the owner's decision to reopen Vortex Rings (`56-1k`); `docs/plan/56-vortex-rings.md` holds all of `56-1` behind `VORTEX_ON_HOLD = true` in `src/lib/vortexHold.ts` (#1267, #1273: "Nothing else in 56-1 is worked while it holds"), and `docs/plan/needs/46j-2c-56-1b-2-hold.md` (#1778) already records the same `Need: owner` wait. Reopening `56-1` (lifting `56-1k`'s hold) clears it; on `origin/main` `npm run vortexrings` prints `13/13 passed` (`(b)` `a = R/22.5`: `-17.5%` at 120 points, `-7.8%` at 220).
  - 2026-12-22, #2035: (2026-12-22, no code changed): blocked on the owner's decision to reopen Vortex Rings (`56-1k`); `docs/plan/56-vortex-rings.md` holds all of `56-1` behind `VORTEX_ON_HOLD = true` in `src/lib/vortexHold.ts` (#1267, #1273: "Nothing else in 56-1 is worked while it holds"), and `docs/plan/needs/46j-2c-56-1b-2-hold.md` (#1778) already records the same `Need: owner` wait. Reopening `56-1` (lifting `56-1k`'s hold) clears it; on `origin/main` `npm run vortexrings` prints `13/13 passed` (`(b)` `a = R/22.5`: `-17.5%` at 120 points, `-7.8%` at 220).

- **56-1i** The slice is painted as dye only: the 3D flow on the sheet does not move the plate's
  water (the paint is carried by the rings' own flow, then left to the plate). Laying the
  sheet's in-plane flow into the plate's velocity near the rings (its change a frame, as deltas)
  would let the plate's water swirl with them, at the cost of the field at a grid of points.
  Seen on 56-1j's film: between pairs the painted slice hardly moves for 35 s (the timeline's
  bands stay flat, stirred only while a ring passes), so the water reads still under the rings.

- **56-1j** The owner's eyes: a before/after film on the Mac (the Rings tool on Night Sea, then
  this look through two collisions at Edge 0.2 and 0.9), and whether the rings' light, the
  oblique view, the paint's fade and the scale read as the preview did.
  **Filmed 2026-12-06** on the owner's Mac (Metal, main 375c1e5, built-in band at 122 bpm, seed 1,
  1440×900, the app's own Record button): Classic as the before (30 s), this look at its
  defaults (35 s), and Edge 0 against 0.88 (25 s each, and side by side). Read with reelreader
  (liquid mode) and by eye from its sheets: 12 head-on pairs in 35 s, one every 2.95 s (the next
  kick after a collision ends, so the pace is the collision's length, not every kick); the spin
  flare shows on the stretched ring; no black frame, freeze, cut or seam; motion median 0.79
  (Classic 4.3), 77% of the frame near black. Edge 0 keeps the rings small and fat, dimming
  inside the paint (motion 0.38, no swells); 0.88 grows them into one wide bright ring (motion
  0.70, 7 swells a minute). The owner's verdict (2026-12-06, 6:01 AM PST): "let's hold this one
  for much later", then "I don't want this to be live". So 56-1k.

- **56-1c** What the momentum carry costs a step, read on the Air (`npm run stages`, the thin
  gap's `momentum` stage at 768²): one full-grid pass with five velocity reads a cell. Owed,
  since a cloud session has no Metal.

- **56-1d** The carry is first order: a ring's cores spread a little each step (the default ring,
  b = 0.05 of the plate, runs 0.91 of the law's distance over a second against 0.96 over its
  first tenth, and two pairs head on leave at 0.56 of their own law). A second-order carry of the velocity (MacCormack, as the dye's) would keep
  the cores tight; measure it with `npm run rings` and its cost with 56-1c.

- **56-1e** Every look's flow now carries its momentum, which a water look shows most (the
  reduced Reynolds number near 0.2 in the 2 mm gap) and the oils hardly at all. The GPU
  checks that measure thin-gap flow run on main after the deploy; any bar the carry moved is
  read there and its line fixed or its bar put to the owner, never loosened.
