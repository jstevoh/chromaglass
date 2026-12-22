# 19aa-7b: decide whether to close with 19aa-7 or write a fast-device opening check
Need: check
Item: 19aa-7b
Waits: decision to close `19aa-7b` under dropped `19aa-7` (`19ak-21`, #916), or a cold-cache Mac `npm run startup` reading and new check with a target number
Added: 2026-12-22

PR #916 (`19ak-21`, 2026-11-22) deleted `startup` 1b's `"moving for good no later than the old way was"` assertion (`scripts/startup.mjs:1550-1555`) and struck through parent item `19aa-7` (`docs/plan/19-checks-build-plan-3.md:58-59`). The 1b breakdown still prints as a note and is not judged.

`19aa-7c` already traced the `19aa-7b` shape (deploy run `42389046739/2`): device given at `0.29 s`, a `0.56 s` frame from `0.55 s` with `0.50 s` blocking (two scripts), then a `1.60 s` frame from `1.14 s` with no script and no blocking time (Chromium's `~1 s` hold, which `scripts/pagehold.mjs` distinguishes from JS work), and the `1.5 s` `STILL_CAP_MS` cap firing at `2.76 s`.

Neither `npm run stillwait` nor `npm run compilestop` fails on this case, and `src/lib/stillWait.ts` intentionally refuses to count held time as free (enforced by `scripts/stillwait.mjs`). To move forward, Claude Code should either close `19aa-7b` alongside dropped `19aa-7`, or take a cold-cache Mac reading of `npm run startup` (profiling the `0.55 s` mount blocking frame) and write a check with a target number.
