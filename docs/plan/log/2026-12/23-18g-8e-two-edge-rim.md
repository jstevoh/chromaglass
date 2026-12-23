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

The Mac run at 7f0de9e (Metal, the Air) passed 5 of 8: the standard glass squeezed the edge lens to
53.8%, but the diagonal one squeezed to 95.2% in its first second and then took it all back,
100.1% at six seconds, and under the light glass the diagonal lens rose to 100.3%; full tension's
pour read 5.00 and weak's 2.11. The owner chose to find why before any bar moved. The cause: the
dye carry's lip (lipShare in carry.ts) gave a face flowing into the dish the trough cell's whole oil,
while the solve shuts the oil's share of the face whichever way it flows. So oil squeezed or laid
into the trough rode the returning water back in, and kept the rim's cells oily enough (c ≥ 0.5) to
hold their valves open to the squeeze. Now an inflowing face carries only the open share's oil,
φ = (c − b)/(1 − b) of the dish cell, at most the trough's (lipIn, fluid.ts mixVolumed): none while
shut. PW_WEBGPU=1, 128²: the diagonal lens 0.952 rising → 0.9353 flat over five seconds, under the
light glass 1.0019 rising → 1.0000; the pours full 4.415 → 1.062, weak 4.793 → 2.365, so full < weak
holds without a bar moving. Weak reads over 1 because the oil's edge, weaker than the water's
(which holds the standard glass exactly), takes most of the outflow: a pour leaves where the oil is.

Open after it: the lens at the middle of the grid's edge under the standard glass now keeps 0.8967,
0.9033, 0.9073 at seconds 1 to 3 (0.776, 0.706, 0.653 before), against rimhold line 2's under 80%,
which stays where it is until the owner answers. Not oil coming back over the rim: with lipIn set
to none on every inflowing face the run reads the same to the digit, open and shut counts too, so
water returns only through shut faces. So the 0.653 was mostly the loop above (trough oil carried
in, the valve held open, squeezed out again), and the open question is why the squeeze stops after
a second with 155 faces still open, and why the oil's volume then rises 1.1% with none crossing in.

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
- **18g-8h** (S, open): lavaround's guard control: `let g = vec2f(-8.0, 8.0);` appears three times in
  wgsl/fluid/oil.ts (mixUpdate, a comment, mixPhase), and scripts/lavaround.mjs's GUARD swap
  wants exactly one, so its guard-off control likely throws on main.

## Notes

- **18g-8b**: closed by this item; docs/plan/needs/18g-8b-edge-owner.md retired.
- **18g-8e**: do-not-retry, kept: p′-keyed lip, mirrored blur, rim-cell oil hold, pointwise pin on
  p′, lip shut to oil, opening overfull cells, per-cell mobility 0, matching the carry's flux. A
  smeared bead (the trough's beads, 47p-7c-2w-d-3e's) now lays in the trough beside it.
