# Archive: 53. Speed, then visuals: one order for the solver and the picture (continued)

The closed items of [`docs/plan/53-speed-then-visuals-3.md`](../53-speed-then-visuals-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

- **53-12d-3b (open, Claude Code — remaining 2 fusions from `53-12d-3`, worth −2 pipelines):** — **Shipped** 2026-12-18, #1716 (`docs/plan/log/2026-12/18-fuse-restrict-plan-53-12d-3b.md`). Fuse `hsRestrict0`/`hsRestrict` (blocked on `scripts/encode-solve.mjs` lines 130/215/243 reading `pipeline.label` `'hsRestrict0'` for `cyclesThin === 2` while `scripts/onepass.mjs` requires `'hsRestrict'` on coarse levels) and `carryCourant`/`carryPlan` (blocked on `scripts/substeps.mjs` lines 108/113-117/135/190 requiring `KERNELS.carryCourant` to contain `THIN_FACE` while `KERNELS.carryPlan` must exist with `sub[4] += ...` and must not match `REBUILDS` = `/fn tfCell\(|fn tfFlow\(/`). Both require updating the check harnesses alongside the fusion.
- **53-13-3d** — **Shipped** 2026-12-18, #1730 (`docs/plan/log/2026-12/18-engine-owed-checks.md`). (S, open): `askRead` (fluid/reads.ts) makes a `new Float32Array(data)` for each landed
  reading. Landed readings are rarer than frames, so it is small; a ring of views kept per
  buffer, as the probe now does, would make it none.
- **53-3k-3** — **Shipped** 2026-12-19, #1745 (`docs/plan/log/2026-12/19-53-3k-3-law-off.md`). (S, idea): a law-off arm for `npm run joinpace`. Its stepped control hands the
  capillary pull sixty's S too, so it can never go red because of `capPaceOf`; today only the
  1.20 read before this item shows the band failing without the law. A lab-only switch that
  makes `capPaceOf` return 1, run at thirty, would show it on every run.
