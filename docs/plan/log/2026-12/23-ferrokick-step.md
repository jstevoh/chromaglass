# The ferrofluid push red on the curved dish is mostly the step size

Ships: none

`npm run ferrokick` (42a-8) is still red on main (b182ac1): the pushed pool ends 0.00109 of the
plate further in than the unpushed one, against a bar of 0.0005, while the push takes it 0.0351
out. This entry is what the cloud lab measured looking for why, so the next session does not
switch off the same things again. The bar stays, and so does the red.

What it comes with:

- **The pool being thicker than the water.** With the ferrofluid's viscosity set equal to the
  water's (ratio 1) the push comes back to 0.00014, a pass; at its own ratio, 0.00109. The flat
  dish passes at its own ratio (0.00024), so it is the thickness contrast and the dish's curve
  together.
- **The step.** Every part of the step cut into 2 (the solve, the carry, the glass and its spring):
  0.00069; into 4: 0.00052. That is about first order in the step, and run back to no step at all
  it leaves about 0.0004, under the bar. So about two thirds of the red is the time step's own
  error, not physics.
- **Not time.** The push read three seconds on instead of one: 0.00113. The pool is not still
  settling back when the check reads it; each step leaves a little behind for good.

What it is not (each switched off or changed alone, the pool's drift after): the glass's spring
(`gapSpring` 0, 0.00110), the ferrofluid's tension (`phaseTension` 0, 0.00109), the edge
sharpening (`phaseCompress` 0, 0.00102), the packing relax (`PHASE_RELAX` 0, 0.00109), the rim
carry (`cohere` 0, 0.00114), three times the carry's substeps (0.00095), four times the pressure
solve's cycles (0.00102). Inside hsPrep, tried as experiments and reverted (hsPrep is the
thin-gap lane's): the gap taken at the middle of the step (0.00099), the ferrofluid's share read
half a step ahead along the flow (0.00111), the drag stepped exactly (exponential) rather than
implicitly (0.00111). No one pass carries it; the step's error is spread across the split of
solve and carry.

## Found

- **42a-8b** (M, thin-gap lane, hsPrep): make the press's flow and the ferrofluid's carry second
  order in time together, so a press and its release undo each other at 60 steps a second as they
  do with the step cut in four. The single-pass changes above each took a little (0.00109 →
  0.00095 to 0.00099); none alone is enough, so the next try is all of them at once (gap and
  share at the half step in the same run), then a predictor–corrector step of solve and carry.
  Cutting the whole step in four is the brute way (0.00052) and costs four times the frame.
- **42a-8c** (S, check): ferrokick's momentum reading (`P` with inertia, printed beside the
  answer) is exactly 0.00000 to five places on every run here, kicked or not. That may be a run
  that never kicked; it is printed and not judged, but should be looked at before it is trusted
  (check-skeptic).

## Notes

- **42a-8**: the bar question is put to the owner in `docs/plan/needs/42a-8-ferrokick-step.md`:
  the check asks for Stokes's reversible flow, and about 0.0004 of what it reads may be the
  water's own unsteadiness in a 2 mm gap (it takes about 0.4 s for the flow across the gap to
  settle, about as long as a kick), which a real clock glass would show too.
