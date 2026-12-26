# 52-13i, 52-13p: the ray denoiser's still and moving lines on a Mac
Need: mac
Mac: mbp
Item: 52-13i, 52-13p, 52-13h-2
Run: npm run raytrace
Waits: lines 6b, 6c, 6d and 11 read on a GPU that traces rays and has MetalFX's denoised scaler (Apple silicon, macOS 26), under the Mac lock
Added: 2026-12-25

What the denoiser is told is held to the geometry in the cloud (lines 0d to 0i). What it makes of it is not: no
cloud machine has it. Read whether 32 frames now stand nearer the reference than the first (0.063 against 0.041
before) and whether telling it the plate's true motion beats telling it none, half, half as much again or the
opposite, by a tenth. If 11 is red on `none`, the motion does not reach it; on `half` or `half as much again`, its
scale is wrong; on `the opposite`, its sign.

Read two costs off the same run: the tracer's milliseconds a frame against the last reading before this change
(52-13h saves about half the rays over water), and the denoiser's own (`finish` in the probe's `render` answer).
