# Archive: 19. The checks, the build and the plan itself (continued)

The closed items of [`docs/plan/19-checks-build-plan-5.md`](../19-checks-build-plan-5.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **19ak-58.** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-19ak-58-already-shipped.md`). (2026-12-14, found by 47p-7c-2w-d-3h) `npm run pinch`'s last line, "the dish makes
  and loses no oil (its total within 0.1%)", fails on main on the cloud (Dawn, 5376616): 17940.2 →
  17868.1 cells' worth, −0.40%, with the other five lines green, and every variant 2w-d-3h tried
  read the same (−0.40 to −0.48%), so it is not the capillary step. Not traced. pinch sums Σ c̃,
  the oil's area; since #1544 the conserved total is the volume, Σ c·h over the rest gap, and
  since #1569 (2w-d-3e) the oil a trough's bead holds (B, `lab.mixBead()`) is apart from c, which
  oilkept and classichand count and pinch does not. Next: run pinch on a42afb7's parent to see if
  #1569 made it, and read its total as oilkept reads its volume (Σ c·h/rest + Σ B).
  - 2026-12-22, #1937: No commits have modified `scripts/pinch.mjs` since `2c05799ea` (`#1583`), and `scripts/pinch.mjs` on `origin/main` (`4b58335dc`) already sums `c * hAt(i, j)` plus `beads.oil`.
