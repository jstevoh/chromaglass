# 19ak-a9: what the lens looks cost, on the MacBook Pro
Need: mac
Mac: mbp
Item: 19ak-a9
Run: npm run framecost -- --looks fractal-tunnel,schlieren-plume
Waits: the review's speed findings on the lens (drawn at full 4K, the plate still drawn under it), which have no number yet
Added: 2027-01-02

Until 19ak-a9 the lens's pass wrote no times, so `framecost` on a lens look read the plate alone.
It is timed now (`cartridge` in the stage's profiler). Take the reading twice: once as soon as this
is on main, and once after the rebuilt lens looks merge, so the two can be compared.

Wanted back: each look's frame GPU total and the `cartridge` line beside it, at the wall's size.
Totals from before 2026-12-31 are not comparable (`kit.ts` clips overlapping pass intervals since
then), and totals from before this item miss the new passes.
