# 18g-8e: the rim's two edges, the water's and the oil's, each at its own pressure

Ships: 18g-8e 18g-8f

The owner chose the real edge on 2026-12-23 (18g-8b's card, "Build the real two-edge physics":
oil touching the dish's open edge is squeezed out by the glass's weight, even at rest). Under the
floating glass the gap's pressure is the glass's weight; the water's meniscus at the cover's edge
holds it (that is the solve's p = 0 anchor), and the oil's holds only 2σ_o·sinθ/h above the air.

Built (18g-8f, the edge's own pressure in place of a p′ key): the mobility buffer is four quarters,
[mob | b, the oil's shut share | J = c·e_o | Ω]. hsPrep sets, per rim cell, e_o = (2σ_o sinθ/h − P)
in the solve's units (cover.ts `rimEdge`: P = the glass's weight plus the hand). The oil's sub-face
of the rim face is open while last step's p′ is past e_o and the cell holds at least half a cell of
oil: then it drives to e_o (`hsOilEdge`, J = c·e_o, b = 0); shut, b = c, a wall to the oil. The water
keeps its p = 0 face. hsGradient writes the oil-drive share Ω of the outflow, and the dye carry's
rim outflow takes φ = φ0 + Ω(1 − φ0) as the oil's share (lipNet in fluid.ts). rimShut, rimSub and
the sub[31] tally are gone. The sealed bottle keeps its old hold. An unprimed step reads p′ = 0.

Measured (PW_WEBGPU=1, 128², 9 s probe): edge lens under the standard glass (HOLD_G 189 g) kept
0.653, under a glass at half the oil's hold (LIGHT_G 29.8 g) 0.9999; the middle lens 1.0000; the
weak-tension lens 0.780, under the light glass 0.822; diagonal 0.952, light 1.002. rimhold checks 1
and 2 restated to that (light glass keeps > 92%, standard < 80%, middle > 99%).

The pours (rimhold check 3): the oil's edge now drains first under the standard glass, so a pour
loses 4.4–4.8 times the oil's share of the rim (lost 2.47e-3 against 5.20e-3 wanted × share); the
1.5 ceiling assumed one edge. The owner chose (2026-12-23) to keep the floors and replace the
ceiling with "full tension loses less than weak" (4.7 < 4.8). A Metal reading is in docs/plan/needs/.

The grid move (oilkept line 5, −0.034% at first on this branch, bar 0.020%, main −0.019%): not
the valve. mixBeadLay folded bead oil the area resample smeared onto dish-side cells (r ≈ 0.4995)
into their columns as c + B/h, packing them to 24.35 times full, and mixUpdate's and mixPhase's ±8
guard cut the rest on the first step (guards off: 9056.281 → 9056.281, kept to the digit). Now that
oil goes to the trough cells beside it, shared equally (bead.ts): the largest share after the move
1.004, line 5 −0.028% → −0.002%, line 4 −0.002%. oilkept 5/5, gridiso 4/4, sealed 6/6, wgsl green.

## Found

- **18g-8g** (M, open): the two-edge rim's shortcuts, for speed: the water's inflow stays at p = 0
  (a pour's own meniscus is not modelled); the oil's valve reads last step's p′, one step late; the
  hold uses the cell's local gap, not the edge's; and the glass's weight is P·A over the whole cover,
  not over the wetted area. Replace each with the real quantity.
- **lavaround's guard control** (S, open): `let g = vec2f(-8.0, 8.0);` appears three times in
  wgsl/fluid/oil.ts (mixUpdate, a comment, mixPhase), and scripts/lavaround.mjs's GUARD swap
  wants exactly one, so its guard-off control likely throws on main.

## Notes

- **18g-8b**: closed by this item; docs/plan/needs/18g-8b-edge-owner.md retired.
- **47p-7c-2w-d-3e** (the trough's beads): a smeared bead now lays in the trough beside it.
- Do-not-retry, kept: p′-keyed lip, mirrored blur, rim-cell oil hold, pointwise pin on p′, lip shut
  to oil, opening overfull cells, per-cell mobility 0, matching the carry's flux.
