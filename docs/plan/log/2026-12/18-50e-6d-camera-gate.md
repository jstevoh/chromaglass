# 50e-6d: the camera's surface-height test is a lean-display gate

Ships: 50e-6d

The plate's display hands the camera an aux height: with the physical lens (`U.cameraOn` 2) it is the
surface height in mm, with the classic lens or no camera (1, 0) the fluid's alpha. Two of its sites,
layer1.ts and phaseChem.ts, were written `if (U.cameraOn <= 1) {alpha} else {camera}`. The lean display
can fold only a stand-alone `> 1`-style test to false, so every look's lean display kept the camera
branch, and phaseChem's kept a surfaceHere call with it. Both now read `if (U.cameraOn > 1) {camera}
else {alpha}`, the same program, and `U.cameraOn > 1` is gate 36 (may: the camera setting above 0,
corded by it; the classic lens is a superset that only keeps the branch where it was not needed).

Measured: `npm run wgsl` lean displays 66 compiled at 80.3-102.5 KB before, 67 at 79.7-101.7 KB after.
The look with no gate on: 78.5 -> 77.8 KB, surfaceHere calls 4 -> 3. `npm run leandisplay` (both
shares): the gates found in 69 -> 73 places (this one in 4: layer1, phaseChem, bubblesDrops twice).
The lab, before and after on the same seeded plate: camera off, classic camera, standard-lens camera
(with and without oil phase), every render byte-identical.

## Notes

- **50e-6d** derive.ts's `U.cameraOn > 1` is in the derive pass, not the display, so it is not one of
  the gate's places; the display's four are.
