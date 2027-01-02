# Seven red checks for bugs a show would meet
Ships: none

Seven open items said what was wrong and had nothing that failed for it. Each now has a check that is red
on main for that fault, with its red lines owed, and each was turned green once by a trial fix that was
then taken back. No app code changes here.

| item | check | what it reads on main |
|---|---|---|
| 55-20c | `npm run comebackword -- --owed=on,off` | the stand-by card going on over a plate whose GPU is gone for good makes the chip say "recovered" |
| 53-2b-4 | `npm run ratememo -- --owed=kept,climb` | a launch at sixty throws away what a show at thirty learnt and climbs to the size it had left |
| 37x-12e-j | `npm run turnedfilm -- --owed=film,flow,door,pass,passflow` | a film poured on a turned dish leans by the whole turn, and pushes the liquid along the film's own axes |
| 54n-2e | `npm run restoresongs -- --owed=refused,late,desk,prints` | five songs in the backup, three in the memory, and the phone says five; the desk says nothing |
| 54i-2d-touch | `npm run fadertouch -- --owed=first,drag` | a press is stamped 50.6 ms late and a drag's messages 5 to 28 ms, and with the page slow to hear of the touch, by that much more |
| 50d-5e-1e | `npm run cordhand -- --owed=cord,zoom,finger,worker` | a kick on Dish Spread lands the colour 112 cells from the finger, on Macro Zoom 16 |
| 14g-1b | `npm run inputsocket -- --owed=moved,later` | the interface in another socket at launch: the old id asked for 22 times in 22 looks, nothing heard |

37x-12e-j was read in the code and "probably"; it is so, on the app's own loop and on the solver's two
passes. A fix there has one trap the check now guards: turning each frame as it comes in, and keeping the
last at its own old turn, makes a still picture on a turning dish push the liquid (17 to 24% of a two-cell
move at a degree a frame). Both frames have to be read at the dish's turn now. The made GPU the engine's checks start on is `scripts/madegpu.mjs` now; `gpuladder.mjs` still
carries its own copy, because #2447 is changing that file.

## Found

- **54n-2g** (S, gap): on the phone a restore that lost songs restarts the page 0.7 s after its words, too
  short to read a count. Once 54n-2e says the number, a restore that is short should wait to be read.
- **54n-2h** (S, bug): a backup made while the song memory refuses to be read holds no songs and says
  nothing. `getAllSongMaps` and `getAllFingerprints` answer a failure with an empty list, so the backup's
  own catch never runs. Read in the code, not seen happen.
- **55-20i** (S, checks): `gpuladder.mjs` should start on `scripts/madegpu.mjs` once #2447 has landed.

## Notes

- **55-20c**, **53-2b-4**, **54n-2e**, **54i-2d-touch**, **50d-5e-1e**, **14g-1b**, **37x-12e-j**: check written, above.
- **53-2b-4**: the store in `src/engine/governor.ts` has to carry the rate too, not only the memo's code.
- **50d-5e-1e**: a worker posts its shot only when something in it changed, so that comparison needs the
  dishes as well, or a cord that moves nothing else never reaches the page.
- **37x-12e-j**: the splat pass's uniform buffer is 16 bytes and has to grow to carry the turn.
- **54i-2d-mixed**: asks for the opposite of what `rideOfPatch` in `src/lib/ride.ts` gives its reasons for.
  Needs a decision before a check.
- **14r-13e**: looks done: `markFailed` in `src/gpu/kit.ts` logs each pipeline that fails.
