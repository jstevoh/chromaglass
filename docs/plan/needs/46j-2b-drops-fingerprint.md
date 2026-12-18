# 46j-2b: re-pin RINGS_FINGERPRINT in scripts/drops.mjs for hypot in BeadField.step
Need: check
Item: 46j-2b
Waits: check re-pin owed: scripts/drops.mjs RINGS_FINGERPRINT moves from 64fc541f:341 to 0b4779a9:341 when beads.ts pair-force distance uses hypot
Added: 2026-12-18

When swapping `src/lib/beads.ts:672` (`const d = Math.hypot(dx, dy) || 1e-3;`) to `hypot(dx, dy)`, `Math.sqrt(dx * dx + dy * dy)` shifts float64 rounding by 1 ULP over 1,200 steps of `BeadField.step`, moving `RINGS_FINGERPRINT` in `scripts/drops.mjs:108` from `64fc541f:341` to `0b4779a9:341` while all other 35 checks in `npm run drops` pass. Re-pin `RINGS_FINGERPRINT` in `scripts/drops.mjs` alongside that one-line swap in `src/lib/beads.ts`.
