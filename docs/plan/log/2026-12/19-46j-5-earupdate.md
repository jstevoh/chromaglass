# 46j-5: the ear's reading makes a third of the garbage it did

Ships: 46j-5

Antigravity's PR #1744 (owed a Claude Code pass: it had not run `ears`, `quick` or `songfollow`, and had no log entry), re-carried with main brought in (one conflict, `src/lib/README.md`, kept on main's text with the new `*Into` names and `RangeBank` added).

`AudioFeatures.update` kept its scalar state and its loop accumulators in fresh objects and arrays every frame. They now live in `Float64Array` scratch slots read and written through `*Into`/`*From` helpers (`audioFeaturesBins.ts`, `pitchFine.ts`, `chroma.ts`, `slidingMedian.ts`), the regions' superflux and band sums are batched in `RangeBank`, and the quiet frame's onset objects are reused.

This is also the fix for main's red "The ear's detectors" (Measure · sound): on CI, main's reading made 13.4 to 15.3 KB an update against the 8 KB bar (6.1 KB in a cloud session, under the CI runner's own Node 22.24 too, so the runner, not Node, doubles it). #1744's own CI read 3.23 KB.

Measured (cloud session, this branch):
- `npm run eargc`: `29/29 checks passed`, `a whole reading costs only its own object` 2.83, 3.25, 3.58 KB an update (main 6.07, 6.16).
- The readings are unchanged: main's `AudioFeatures` and this branch's fed the same 40 s of made sound (kick, tone, hats, a silent stretch) at two loudnesses give the same reading on all 2,400 frames, to the bit; the control (10 frames of the bins 10 dB down, given to one side only) shows 1,100 frames differ.
- `npm run readmes` ok, `npm run lint` ok, `npm run sizes` ok (`audioFeatures.ts` 44.9 KB, warned past 40), `npm run pulse` all ok, `npm run music` 10/10, `npm run songs` 25/25, `npm run songfollow` 41 ok.
- `npm run ears`: 25/26, the one red ("it hears on the wall's asks", 0 asks seen in the session's browser) the same on main (0 frames asked for, every reading on the tick: the check may need a real display's frame clock; not looked into here).

The 8 KB bar stays: main read 6.1 KB here and 15 KB on CI, so a bar under 8 would be set by the runner rather than the code.

