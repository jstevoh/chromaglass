# 47p-7c-2s-a: split governor memo and carry memory into governorMemo.ts

Ships: 47p-7c-2s-a

`src/lib/governor.ts` stood at 102,304 bytes (1,867 lines) on `origin/main` (`b577a741c`), 96 bytes
under the 100.0 KB ceiling. Moved its memo (`StepMemo`, `GovernorMemo`, `MEMO_DRIFT`, `MEMO_DRIFT_S`,
`rungKey`, `HELD_AFTER_S`, `memo`, `loadMemo`, `openOnHeld`, `setHandover`, `keepHeld`, `remember`,
`leaving`) and ladder-scoped carry memory (`CarriedLadders`, `CarriedLadder`, `carryLadderMemory`)
into `src/lib/governorMemo.ts` (19,247 bytes, 413 lines) as a pure move with no behaviour change.
`src/lib/governor.ts` is now 88,651 bytes (1,638 lines), 13,653 bytes smaller (-229 lines), and
re-exports `StepMemo` so nothing outside `src/lib` changes its imports. `QualityGovernor` keeps a
private `drawAt` getter pointing at `this.stepMemo.drawAt` so `scripts/rungs-pixels.mjs:114`
continues to read `g.drawAt.size` unchanged.

Updated `src/lib/README.md` with `governorMemo` and its exports and noted `StepMemo` is re-exported
by `governor`.

Measured on branch against `origin/main` (`b577a741c`):
- `npm run lint` → `exit 0`
- `npm run sizes` → `ok   2912 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1027.4 KB in all), 6 ledgers; baseline read against b577a741c`
- `npm run readmes` → `ok   2 code files changed since 8836889 under src/ and server/: 0 exports its README does not match`
- `npm run rungs` → `266/266 checks passed` (baseline `266/266 checks passed`)
- `npm run cadence` → `29/29 checks passed` (baseline `29/29 checks passed`)
- `npm run carrycap` → `20/20 checks passed` (baseline `20/20 checks passed`)
- `npm run halfstep` → `10/10 checks passed`
- `npm run glassstill` → `28 passed, 0 failed`
- `npm run enginestate` → `19/19 enginestate checks pass`
- `npm run build` → `✓ built in 11.41s`

`npm run quick -- --dry` selected 252 checks (177 Mac-only) because `src/lib/governor.ts` and
`src/lib/README.md` serve the app; running the full 252-check `npm run quick` stalled in this
environment, so the directly reaching logic checks above plus `build` were run instead (PR CI runs
the remaining Measure node harnesses).

## Found
- **47p-7c-2s-b** (S, open): `src/lib/governor.ts` is 88,651 bytes after moving the memo and carry
  memory, still over the 40.0 KB warning because `sample`/`judge` (~25.8 KB) and the tuning
  constants' prose comments (~28 KB) remain in it; a follow-up pure move can split the pricing or
  constant notes if further headroom is wanted.
- **47p-7c-2s-c** (S, open): `src/lib/README.md` reached 98.2 KB (`npm run sizes` warned over
  40.0 KB); split it before it crosses 100.0 KB.

## Notes
- **47p-7c-2s-a**: open PR #2197 (`53-2b-1`, draft) also edits `src/lib/governor.ts` (including
  near `remember()`) for an unrelated change; whichever merges second will need to rebase/merge
  that hunk.
