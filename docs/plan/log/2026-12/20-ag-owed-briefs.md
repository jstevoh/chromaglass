# 50r-6: red owed checks for four non-Mac launch items, so Antigravity has buildable work

Ships: none

The Antigravity feed on the dev box had nothing it could build (every open launch row was a Mac
reading, the owner's eyes, a Claude lane or had no check), so its weekly allowance sat nearly unused.
The 50r pattern (50r-2b, 50r-4) fixes that the same way each time: a check, red on main on purpose
through `--owed`, that prints the pass mark, and a brief naming the item, the files and the bar.
Two new checks, both run by `npm run quick` here and both green with their owed lines owed:

- `npm run stepcuts -- --owed=chsub,squeeze` (scripts/stepcuts.mjs) counts one step's compute
  dispatches by pipeline label. At 768² a thin step runs mixMu 8 times (mark 4) at M·dt 0.048, read
  back from the `mix update ch` uniform; an open 256² step runs squeezeRedBlack 10 and squeezeVelBuf 1
  (mark 0 of each). 1:54 here.
- `npm run pourover -- --owed=film,partial` (scripts/pourover.mjs) pours on a 128² lab plate and
  reads the oilSpread field under the pour. Controls: milk and glycerine on clean water lay
  S₀ = 72.8 − σ within 2% (26.80, 9.40); a milk film at one spot leaves a spot a quarter-plate away
  clean (Γ 0.0000) and glycerine there adds ×1.000 of clean water. Glycerine onto milk adds ×1.000 of
  clean water today and drags the cell's mean S₀ 26.80 → 18.10 (bars: ≤ 0.1, mean held within 3%);
  milk onto glycerine lays its full clean S₀ (bar 0.5–0.8, coverage ≥ 0.5). 78 s here.

The check-skeptic read both before they were registered and found five ways a build could pass while
missing the item; four are closed in the lines above (the "where" control, the held mean S₀, judging
laid S₀ with a coverage floor, and the exact count with M·dt read back and MIX_CH_MAX_M as a ceiling).

## Found
- **50r-6b** (S, open): `pourstreaks` (38w-3) has no scripts/checks.json line, so its owed fingers
  line is never run on main (docs/plan/needs/38w-3-pourstreaks-register.md).
- **50r-6c** (S, open): stepcuts' squeeze line reads 0 dispatches for a pipeline that was renamed or
  never built as well as for one that was skipped; its control holds squeezeUpdate ≥ 1, but a renamed
  squeezeRedBlack would pass. Pin the labels against the kernel table.
- **50r-6d** (idea): only four items qualified. Every other open V3/V1/V2 row read was a Mac or
  owner's-eyes reading, already in an open PR (47z-2e/53-16e in #1680), or needs a design call first
  (a pour's `plateSigma` defaults to 0.030 and the app never passes it, so "the carrier's own tension"
  has no source to test against yet).

## Notes
- **53-16c**: check `npm run stepcuts -- --owed=chsub,squeeze`, line chsub. Pass: mixMu exactly
  ceil(8 × MIX_PHASE_CH) = 4 at 768², same M·dt within 1%, no substep past MIX_CH_MAX_M. Feed brief
  written 12-20.
- **38w-19c**: same check, line squeeze. Pass: 0 squeezeRedBlack, 0 squeezeVelBuf, squeezeUpdate ≥ 1;
  heldpress and presslift do not move. Feed brief written 12-20.
- **38w-3d**: check `npm run pourover -- --owed=film,partial`. Pass: all four lines with no --owed.
  Feed brief written 12-20.
- **38w-3b**: check `npm run pourstreaks -- --owed=streaks` (existing), line 2 ≥ 0.1 and ≥ 0.07 over
  control once `pourFilmThickness` exists. Feed brief written 12-20 (M).
