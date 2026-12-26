# 52-4e-3: the wave's curvature on a plate at exactly twice its grid
Need: check
Item: 52-4e-3
Run: npm run surface
Waits: a thread; no Mac
Added: 2026-12-25

The cubic through the wave's samples (52-4e) has a continuous slope but its second derivative
jumps at every sample, so on a 512 plate (two cells a sample) every stencil straddles one jump
and the curvature reads 7.2% out, against 7.5% before and 0.02% on the wave's own grid
(each against the stencil's own reading of the wave). `npm
run surface` line (g) prints it without a bar. A B-spline is continuous in its second
derivative but does not pass through the samples (a 16-wave pattern would stand 2.5% low, a
32-wave one a tenth); with its samples prefiltered (the recursive filter that makes it
interpolate) it does both. Build that, in `etaAt` or as one pass that writes the filtered
samples when the wave steps, and bar the 512 plate's curvature at the 384's 4%.
