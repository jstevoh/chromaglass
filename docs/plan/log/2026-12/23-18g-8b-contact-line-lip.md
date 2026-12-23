# 18g-8b: a local Gibbs lip at the cover's edge, built and measured; it cannot pass the pour meter

Ships: none

18g-8b stays open: the owner's choice of edge is in docs/plan/needs/18g-8b-edge-owner.md.

The brief: replace the rim's one net-overflow share (carrySub[31], lipShare, the carryCourant rim
tally, hsPrep's b = c·(1 − s)) with the contact-line condition at the cover's sharp edge: the oil
pins there by Gibbs' criterion up to about 2σ/h and spills locally past it.

It was built whole: hsPrep set s = clamp(p′/hold − 1, 0, 1) per rim cell from last step's p′
(hsP), hold = 2σ/h in the solve's units (the drive capFlux turns σκ into flux with, over cover²
and the gap in cells), sealed and past-rim cells b = 0; sub[31], the tally and lipShare's read
came out, and mixVolumed's lipNet read the same b. `npm run wgsl`, `lint`, `sizes` green. The
diff and the probe are in the project's shared files (handoff/contact-line-lip-18g-8b/).

Measured (scratch probe = rimhold's edge lens and two pours, PW_WEBGPU=1, 128²):

- Edge lens at the looks' tension: kept 99.97% over 6 s, p′ at its rim cells −0.0005 to 0.0013,
  no cell opened. Diagonal, middle and the hundredth-tension lens 100.0%.
- Pour, weak tension (meter, bar 0.6–1.5): **0.09** (d-5's net share read 0.72).
- Pour, looks' tension (bar ≥ 0.25): **0.10** (d-5 0.79). p′ at the lens's rim cells rose only to
  0.002 over the twelve pours; at a hundredth of the tension that just equals the hold (s ≤ 0.011,
  2 of 12 cells open), at the looks' tension the hold is a hundred times it.

Why: in this solver the open rim is the water's Dirichlet anchor (p = 0 one cell out), so the
pressure behind the edge is only the Darcy drop across half a cell, which falls with the grid's
cell size and is near zero by construction. The water beside the lens leaves freely, so nothing
ever pushes the oil to 2σ/h: a pour cannot put oil over a pinned edge.

The real edge pins the water too. Under the floating glass the pressure in the gap is the glass's
weight, and the water's meniscus holds it at 2σ_w sinθ/h = 62 Pa at 2 mm (cover.ts holdPressure,
carrier 0.072 N/m, θ 60°), which is exactly what p = 0 stands for. The oil's own hold at the same
edge is 2σ sinθ/h = 21 Pa (σ = 0.0239 N/m, OIL_TENSION_SIGMA). Keyed on the real pressure, the oil
spills wherever it touches the edge, at rest too, so the rest lines of `npm run rimhold` (lens
kept over 92%) would go red. Keyed on p′, the pour lines go red. The net-overflow share passes
both because it is a kinematic rule (what reaches an overflowing edge goes over it), not a pinned
meniscus.

## Found

- **18g-8e** (L, open, the owner's choice first): the two-meniscus edge. Pin the water at the edge
  as well (its own 2σ_w sinθ/h against the glass's weight, in place of the p = 0 anchor), and the
  oil against the same pressure with its own σ. Real physics, but it squeezes oil off the open edge
  under a floating glass, the opposite of what rimhold's rest lines assert. Needs a restated rest
  expectation from the owner before anyone builds it.
- **18g-8f** (S, open): any edge rule keyed on the cell next to the rim's p′ reads a discretisation
  artefact (half a cell's Darcy drop, smaller on a finer grid). A real edge criterion needs the edge's
  own pressure (an obstacle condition on the rim face: shut while p < hold, p = hold while spilling).

## Notes

- **18g-8b**: the local p′-keyed Gibbs lip is now on the do-not-retry list with d-5's tries (pours
  0.09 and 0.10). The net-overflow share stays until 18g-8e is decided. `npm run sealed` line 5 was
  not touched (src unchanged).
