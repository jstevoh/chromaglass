# 56. Vortex rings: smoke rings in the liquid (asked 2026-12-06)

*Asked 2026-12-06: the owner looked at a preview of two smoke rings colliding head on (the
vortex-filament model of the Navier–Stokes question, a page in the owner's project files) and
asked whether it would be a mode in ChromaGlass or "just make some liquid act differently",
then said "ok lets build it". The owner's go puts this section ahead of the launch focus. Not a
separate mode and no new liquid: a tool on every look, then a look of its own. Real physics at
the core, as every section; never a claim that it shows or solves a singularity.*

- **56-1** Vortex rings in ChromaGlass: the Rings tool (56-1a) and the Vortex Rings look
  (56-1b), each its own PR, the phone version in the same PR as each.

- **56-1b** The Vortex Rings look. Clear water, two dyes, deep enough for a ring to run, and the
  3D ring layer drawn over the plate and painting its slice into it: vortex filaments under
  Biot–Savart, the Rosenhead–Moore core δ = 0.472a floored at half a point spacing, a²L kept
  plus 4νΔt, a fourth-difference filter μ 0.01, 120 to 220 points a ring, on the CPU or one
  compute pass. Controls: Edge (the Reynolds number), Fire, Ring speed, Collision angle, the
  ring dyes, Spin light (brightness as spin^0.4), Hold. Vorticity confinement 0 in this look.
  Sound: the kick fires, the bass feeds ring speed only (no whole-frame motion). Check: a lone
  ring against Kelvin's U = Γ/(4πR)(ln(8R/a) − 1/4) within 5% (−5.1% measured at 120 points in
  the preview); head on at Re 10⁵ the core spin rises over 3× before the cores touch, at
  Re ~300 it falls. Traps: the filament model cannot reconnect (stop or fade at a gap under
  0.8a); without the δ floor and the filter a kink pierces the other ring early. Brief:
  `handoff/vortex-rings-build-brief.md` in the owner's project files.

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
