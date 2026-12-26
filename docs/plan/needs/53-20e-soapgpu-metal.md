# 53-20e: the stretching soap film on a real GPU, and what its solve costs
Need: mac
Mac: mbp
Item: 53-20e
Run: npm run soapgpu
Run: npm run soapplate
Waits: nothing; both are green in the cloud on software WebGPU (42/42 and 40/40)
Added: 2026-12-26

The film's surfactant is solved with up to 280 pairs of red-black sweeps in a step of the plate
(128 cells square), against 60 for the film that cannot stretch. Two readings on Metal: that both
checks pass there, and the frame time of the Soap Film look with Film Stretch at 0, 40 and 1.
The stiffest settings ask the most sweeps. If 1 costs over a millisecond more than 0, the answer
is a coarse grid under the solve, not fewer sweeps: fewer leaves the film short of its weight.
