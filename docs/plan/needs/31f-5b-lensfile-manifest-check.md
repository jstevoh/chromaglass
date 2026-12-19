# 31f-5b: the lensfile harness in the checks manifest
Need: check
Item: 31f-5b
Waits: `scripts/checks.json` free of the open smear PR
Added: 2026-12-19

Register `npm run lensfile` in `scripts/checks.json` (a node harness, a cloud shard, its why:
the `*.lenses.json` round trip, ranges, Classic defaults and the Pro gate) once the open PR on
that file merges. Until then it runs only by hand and in `npm run quick`.
