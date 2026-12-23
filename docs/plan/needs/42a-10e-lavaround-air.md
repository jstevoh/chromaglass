# 42a-10e: lavaround's two controls read after the guard fix, on the Air
Need: mac
Mac: air
Item: 42a-10e
Run: npm run lavaround
Waits: two controls that make their faults again (42a-10e), then one maclock run on the Air, curved and flat
Added: 2026-12-23

The guard control found 3 of 1 since #1977 and the check threw before the lamp was laid, so no
Mac has read it since deploy 2055. The fix names each live guard (mixUpdate's, mixPhase's) by
the line under it. Strike this when both controls fail as they should (lip open loses at least
2%, the old guard back makes the colour fall at least 0.3%) and the plain lamp passes. If a
control no longer fails, find the control that does; the bars stay.

12-23 at 7cb9f76, curved: 2 of 5. Kept 4373 of 4373; lip open lost -0.00%, guard back fell
-0.00%, both 4373 at all 25 readings; roundness 0.615 against 0.72 (tension off 0.516). Read the
roundness on a flat build too (plateCurve 0 in FluidSolver.step) before blaming the dome.
