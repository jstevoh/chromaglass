# 52-10b: temporal accumulation needs a design before it can have a check
Need: check
Item: 52-10b
Run: npm run sensornoise
Waits: a Claude Code design of what accumulation samples; then its check; then the build
Added: 2026-12-25

Film stock as a response curve has its known answer now: `npm run stockcurve` reads a published
characteristic curve back through the finish (owed `curve` in `scripts/checks.json`; the build is
Antigravity's).

Temporal accumulation and supersampling have none yet, and the row's "noise falling as one over the
root of the frames on a still plate" cannot be written red as it stands. Nothing in today's picture
is sampled noisily except the sensor noise and the film grain, which are put there on purpose, so
averaging renders would pass on `main` and measure nothing. What is needed first: what is
accumulated (a jittered sub-pixel supersample, say), and how the lab asks for N frames of one still
plate.
