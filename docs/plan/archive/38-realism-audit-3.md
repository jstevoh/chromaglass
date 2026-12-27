# Archive: 38. Realism audit: what still imitates, after §18 (continued)

The closed items of [`docs/plan/38-realism-audit-3.md`](../38-realism-audit-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Smaller, each worth doing when its area is open

- **38q-1c, check owed.** — **Shipped** 2026-12-25, #2326 (`docs/plan/log/2026-12/25-52-9d-axial-colour.md`). The `lenstypes` check for `38q-1b` glare shape and the two `38q-1` skeptic holes. Extend `scripts/lenstypes.mjs` (Claude Code check ownership) to hold: (1) a single
  bright pixel's halo follows the ISO 9358 power law (`GLARE_POWER = 2.25`, `GLARE_CORE_R =
  0.006`) out toward the corner with no gaps between taps (`min/max` around circles); (2) a
  white square on black via a relief or dye (not a slide, since the lab's film key passes
  nothing under `0.18`) distinguishing linear-light summation from display-value summation; and
  (3) directional / four-side symmetry so a one-sided kernel fails.
  - 2026-12-25, #2332: not built here; the glare-shape lines for `lenstypes` are still owed.
  - 2026-12-25, #2326: the item's white square laid with dye or relief is a slide of grey and white squares read   against each other, with the film key's floor kept under both, which tells the two sums apart as well.
