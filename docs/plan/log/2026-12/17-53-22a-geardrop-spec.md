# 53-22a: the gear drop's field is Yu & Christov's crossed static field, and its owed check

Ships: 53-22a

53-22's row asks for "a rotating field" with its spin rate checked against Yu and Christov 2023.
#1670 found the papers say something else and filed 53-22a to choose. Read again here (2021,
*Phys. Rev. E* 103, 013103, arXiv:2009.04644; 2023, *Phys. Rev. E* 107, 055102, arXiv:2211.09758):
only one of the two options has known answers for both the teeth and the turn, so the choice is
made on the physics and the needs file is closed. Option 2 (a rotating field plus a second
destabilising field, with magnetisation lag) has no paper behind it that gives a tooth count and a
spin rate together; if one turns up, 53-22a reopens.

The physics in plain words. A ferrofluid in a magnetic field is pulled toward where the field is
strongest (the Kelvin force, the gradient of mu0 chi |H|^2 / 2), and its rim is pushed outward
where field lines cross the rim (the (M.n)^2 traction). A *uniform* field that turns in the plane
of the glass has the same strength everywhere, so there is nothing to be pulled toward, and the rim
push goes as cos^2 of the angle between field and rim normal: two bulges, an ellipse that turns
with the field. It cannot make more than two teeth. Yu & Christov's drop sits in two fixed
fields laid over each other: a radial field growing with distance from the centre (an
anti-Helmholtz coil pair, strength H0/L) pulls the fluid outward and grows many teeth, and a ring
field round a wire through the centre (current I) smooths the short ones. Neither field turns.
The teeth travel round the drop because the rim push has a cross term between the two fields,
-2 chi sqrt(N_Ba N_Br) (e_theta.n)(e_r.n), which is lopsided: one flank of each tooth is pushed
harder than the other. Reverse the current and the teeth travel the other way; switch the wire
off and they stand still.

## Found
- **53-22b** (M, open): build the gear drop to 53-22a's spec (§53 row 22's "a rotating field" is
  replaced by this; the table row carries no id the fold can note on, so the spec stands here).
  The field is H = I/(2 pi r) e_theta + (H0/L) r e_r, static, with M = chi H (no lag, no field
  rotation rate w, no "Field spin" setting). Two numbers set it: N_Br = mu0 chi H0^2 L / (2 tau)
  (the radial pull against tension tau) and N_Ba = mu0 chi I^2 / (8 pi^2 tau L) (the wire's).
  Known answers, for a drop of radius R = 1, chi = 1:
  - teeth: k_m = sqrt((1 - 2 N_Ba/R + 2(1+chi) N_Br R^3) / 3) (2021 Eq. 11); N_Br 37, N_Ba 1 gives
    7 (their Fig. 2); N_Br 12.25 gives 4.
  - turn: angular speed 2 chi sqrt(N_Ba N_Br) |k| / R^2 (2021 Eq. 12; 2023 Eq. 11), counter-
    clockwise for current along +theta, so it flips with the current, is zero at N_Ba 0, and at a
    quarter of N_Ba turns at half the rate.
  - time: the papers' unit is 12 eta L^3 / (tau b^2). The plate's rim is Cahn-Hilliard (two-sided)
    where theirs is Darcy one-sided, so absolute rates differ by one factor; the check reads only
    ratios (C against A, D against A, E against A, B's teeth against A's), which survive that.

  The app cannot make this field today. The hand magnet (`MAGNET_WGSL` in
  `src/gpu/wgsl/fluid/shared.ts`) is a point source pushing the labyrinth's perpendicular field, and
  the labyrinth phase (`labyrinth.ts`, Ohta-Kawasaki) fingers a round drop by itself with no magnet,
  so the gear drop must run on the plain phase (ferroLabyrinth 0, where a round drop stays round).
  The build adds a coil field mode: the Kelvin body force -grad(Psi), Psi = mu0 chi |H|^2 / 2, and
  the (M.n)^2 rim traction on the plain phase, with N_Br and N_Ba as the plate's two dials (the
  phone gets the same two sliders). Real physics, no shortcut: nothing here is drawn, only pushed.

  Its check is `npm run geardrop` (scripts/geardrop.mjs, lab41 in scripts/checks.json, run with
  `--owed=teeth,spin` until the build takes the ids out). The lab overrides it reads are gearBr,
  gearBa and gearChi; gearBa > 0 means the wire's field along +theta, theta = atan2(v - 0.5,
  u - 0.5) in the solver's uv. Six arms on one laid drop (radius 0.12 of the plate, 48 small seeded
  bumps): A N_Br 37 N_Ba 1, B 12.25/1, C 37/0, D 37/-1, E 37/0.25, F 0/0. Owed: A, C and D grow 6-8
  teeth and B 3-5 (fewer than A); A turns counterclockwise, D turns back at 0.75-1.33 of A's rate,
  C turns under 0.15 of A's, E at 0.35-0.65. Held today: no GPU errors, every arm laid round
  (largest lobe 0.010 of the radius, at 12 lobes; 3 to 8 lobes under 0.005, so the laid bumps can
  never pass for teeth), a seven-lobed flower read back as 7 at 9.99 of the 10 degrees it was laid,
  F stays round (0.010), mass kept (0.000%). The read's unwrap assumes the teeth turn under half a
  tooth (25.7 degrees at 7) per 10-step read: a build that turns faster reads more often. On main every arm stays round because the
  gear keys do nothing yet: that is the owed signature (A-E all under 0.03), so a build that grows
  the wrong teeth reads red as "built and misses", not owed. About 6 to 9 minutes on SwiftShader.
