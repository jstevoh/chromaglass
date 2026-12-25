# 53-17: shear thinning on Metal (the check's numbers, the frame's cost, a finger film)
Need: mac
Mac: mbp
Item: 53-17g
Run: npm run shearthin
Waits: the eight lines of `npm run shearthin` on Apple Metal (they were measured on software WebGPU at 128²); the step's cost at 512² with Shear Thinning at 0, 0.5 and 1 on a thin-gap look (`hsPrep` writes one more per-cell buffer, and the carry takes more passes as the liquid thins: 1, 3 and 5 in the lab); and a before-and-after film of a Saffman-Taylor press at 512² with the dial at 0 and at 1, read for finger width and side branches (plan log `docs/plan/log/2026-12/25-53-17-shear-thinning.md`, Found 53-17c and 53-17g)
Added: 2026-12-25

The cloud session's stability line ran forty steps at 128². Earlier work on this plate (53-16a) found that short cloud runs can mislead about stability at 512², so the Metal run should hold full dial for ten seconds under the hardest push and read the carry's Courant number and capped count.
