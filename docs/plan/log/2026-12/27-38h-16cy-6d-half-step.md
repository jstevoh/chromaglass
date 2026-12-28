# 38h-16cy-6d: poured oil steps twice at thirty steps a second

Ships: 38h-16cy-6d, 53-16v

**What was wrong.** At thirty steps a second, poured oil's edge ran in one semi-implicit step with its curvature spread for a sixtieth of a second (`capPaceOf`), so its worst wave overshot the step's stability bound. On `origin/main`, `npm run filmrate` failed at thirty with mean ratio 2.33 and last four steps 2.67 against the limit of 2.4. Earlier single-step attempts failed either `joinpace` or `filmrate` (PR 2630).

**What changed.** Added `src/gpu/fluid/halfStep.ts` (`HalfStep`, `DOUBLE_SECONDS`, `oilDoubleOn`) and wired it from `src/gpu/fluid.ts`. When an open thin gap has live poured oil (`mixLive`, `faces`, not a sealed bottle) and `magnetSeconds >= DOUBLE_SECONDS` (`0.025 s`), the solver runs the coupled edge pull, pressure solve, carries and mix stage twice, each for half of `dt`, `disp` and `magnetSeconds` (one sixtieth each at thirty). Uploaded deltas (kicks, strokes), pours, `hands`, `breath` and once-per-step stages stay single; half 2 gets separate `<name> #2` uniform slots, `hsGap`/`hsPour` snapshots (with `COPY_SRC` added to `hsPour` inside `ensureThinGap`), GPU-ordered `sim` copies (`S.disp` halved when no hand is down, `S.lampCool` halved; `S.dt` and `S.holdCap` full), standing `airPair` on half 2, and distinct profiler labels. No new shaders or pipelines were added, and nothing allocates per frame. At sixty or without an oil edge, pass and dispatch counts match `origin/main` unchanged.

`src/gpu/fluid.ts` is 99,383 bytes (under the 100 KB ceiling; down from 102,323 bytes by moving the long step comments into `halfStep.ts`, while keeping `runThinBody` inside `fluid.ts` so `npm run gap` sees its cover-gap readers there); `src/gpu/fluid/halfStep.ts` is 14,758 bytes; `src/gpu/fluid/passes.ts` stayed untouched at 101,759 bytes.

**What it measured (Mac GPU).**
- `npm run filmrate`: before `FAIL 1.` mean `2.33` (last 4 steps `2.67`); after `ok 1.` mean `0.97` (last 4 steps `0.99`), `0 steps capped`, control `ok 2.` (`1.27`, `57 steps capped`). Probing kick 1's two halves separately at 512² gave `m60 3.25`, `mC1 2.72`, `mC2 3.03`, full-step sum `mSum 5.75` (`1.77×`, last 4 steps `1.89×`), and max half `3.05` (`0.94×`, last 4 steps `1.02×`).
- `npm run joinpace`: lines 1–4 pass with thirty joining at `0.665 s` (`0.999` of sixty's `0.665 s`; before `0.683 s`, `1.027`). Added the kick momentum line and `KICK_TWICE` control: `60×2: 119.10`, `doubled 30: 119.14` (`1.000×`), control twice `412.00` (`3.459×`). Existing line 5 (`LAW_OFF` at thirty) is now red (`law off: 60 0.665 s, 30 0.665 s, 0.999 of 60's`) and left untouched: with thirty running two 1/60 s half-steps, `capPaceOf(1/60)` is already `1`.
- `npm run classicdish`: `13/13` before and after (`18 of 18; 16 of 16` held, `133 of 133; 134 of 134` apart, `93.6%; 93.4%` carried).
- `npm run substeps` `17/17`, `npm run capbound` `16/16`, `npm run carrycap` `28/28`, `npm run oilgrid` `13/13`, `npm run oiltrace` `16/16`, `npm run draught` `10/10`, `npm run encode` `36/37` (`H2c-2` pre-existing: 193 against 184).
- GPU cost at 30 Hz (single via `DOUBLE_OFF` vs doubled, 35 steps): Classic 256² `4.00 → 6.75 ms` (`1.69×`, more than half a step again); Classic 384² `12.21 → 16.23 ms` (`1.33×`); Classic 512² `54.86 → 40.97 ms` (`0.75×`, faster because ringing stops); poured Oil and Water 384² `8.07 → 12.23 ms` (`1.52×`, just over half a step again); 512² `18.87 → 23.14 ms` (`1.23×`).
- Ambient 5 s at 30 Hz (Classic 512², `oilMean 0.229`): `mistPct 0.0015% → 0%`, `faintPct 5.52% → 5.01%`, `meanC 9.66 → 1.63`, `maxC 15.13 → 4.58` — answers 53-16v.

## Notes
- **53-16r**: `src/lib/carryWatch.ts` and `src/lib/governor.ts` were left untouched (outside this PR's territory); relaxing the governor's `edge` hold to allow thirty again is a separate decision after reviewing the 256²–384² GPU cost above.
- **53-3k-3**: `scripts/joinpace.mjs` line 5 (`LAW_OFF` at thirty) cannot fail once thirty runs two 1/60 s half-steps, because `capPaceOf(1/60)` is already 1; testing `capPaceOf` at 120 Hz (where `capPaceOf(1/120)` is 2) or testing `oilDoubleOn` off is left for a follow-up check PR.
- **53-16v**: answered by this change for ambient plates with oil (measured on Classic 512² at 30 Hz above).
