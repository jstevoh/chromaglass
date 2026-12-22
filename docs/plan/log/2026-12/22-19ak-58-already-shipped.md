# 19ak-58: pinch oil total already shipped in #1583

Ships: 19ak-58

**19ak-58** was already fixed on `origin/main` by `#1583` (`2c05799ea`, `47p-7c-2w-d-3e-c`, merged 2026-12-14T09:39:46Z — four minutes after `#1575` filed `19ak-58` at 2026-12-14T09:35:10Z). No code or check changes were made in this PR; this log entry records the duplicate so `npm run planfold` closes `19ak-58` in `docs/plan/19-checks-build-plan-5.md`.

What `#1583` did matches every step in `19ak-58`:
- Bisected `npm run pinch`'s last line (`17940.2 → 17868.1`, −0.40%) to `#1569` (`a42afb7`, `47p-7c-2w-d-3e`): `77b3b08` (parent of `a42afb7`) read `17940.2 → 17940.2`, while `a42afb7` read `17940.2 → 17868.4`.
- Updated `scripts/pinch.mjs` to read the oil's volume as `oilkept` and `classichand` do (`Σ c·h / REST + Σ beads.oil` via `lab.squeeze()` and `lab.mixBead()`, throwing if either read is missing after 120 steps), keeping the 0.1% bar unchanged: `17940.2 → 17940.2 cells' worth (72.2 of it in the trough's beads; the area, Σ c, 17940.2 → 17868.1)`, `6/6 checks passed`.
- `#1583` closed the item under `47p-7c-2w-d-3e-c` in `docs/plan/47-macro-photography-2.md` and left `19ak-58` open in `docs/plan/19-checks-build-plan-5.md`.

## Notes
- **19ak-58**: No commits have modified `scripts/pinch.mjs` since `2c05799ea` (`#1583`), and `scripts/pinch.mjs` on `origin/main` (`4b58335dc`) already sums `c * hAt(i, j)` plus `beads.oil`.
