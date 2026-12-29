# Phone Tilt tile shows refusal and silent state in the tile

Ships: none

When a phone refuses motion-sensor permission (`DeviceOrientationEvent.requestPermission()` returning `'prompt'` in headless Chromium or denying/throwing on iOS), `useDeviceTilt` set `refused` in about 2 ms, while the warning sentences sat far below Pads, Tip pad, Slosh, Rock style, and the two tilt sliders. The Tilt tile itself stayed unchanged, so pressing it looked dead and `npm run doherty` reported `phone-tilt nothing in 1500 ms` (`8/9 passed`).

Updated `src/hooks/useDeviceTilt.ts` to clear `refused` and `silent` before calling `requestPermission()` (still synchronously inside the tap gesture, with nothing awaited before it), guard pending calls with a generation counter cancelled on `stop()` and unmount, and wait two animation frames before re-setting `refused` on a retry so fast (~2 ms) refusals still paint a visible `Tilt` frame before returning to `No sensor`. Updated `src/components/phone/PhoneStage.tsx` so `!p.tilt.on && (p.tilt.refused || p.tilt.silent)` switches the `phone-tilt` tile to warn styling (`border-warn/60 bg-warn/15 text-warn active:bg-warn/25`) and label `No sensor` (`min-h-[64px]`, `Smartphone` icon, `whitespace-nowrap`, keeping the exact 140×64 box at 320 px wide), and moved both `role="status"` warning sentences directly beneath the tile row.

Measured on the branch against `origin/main` (`ff610969e`):
- `PW_SOFTWARE=1 PW_CHROMIUM=.../chrome-headless-shell node scripts/doherty.mjs`: `8/9 passed` (`phone-tilt nothing in 1500 ms`) → `9/9 passed` (`26 of 26; slowest phone-liquid-plankton 157 ms`).
- `PW_SOFTWARE=1 node scripts/doherty.mjs` (default Chromium): `9/9 passed` (`26 of 26; slowest phone-sound-band 260 ms`).
- `npm run doherty` (default Chromium, Metal): `8/9 passed` (`22 of 26`, including `phone-tilt nothing in 1500 ms`) → `8/9 passed` (`23 of 26`, `phone-tilt` gone from `late`).
- `node scripts/readable.mjs`: `all passed` (`452 views`, `37748 elements judged`).
- `node --experimental-strip-types scripts/phone.mjs`: run 1 printed 514 `ok` lines and 0 `FAIL` before a `TypeError` at line 1428 (`alone(at)` returned `undefined`; `Play: a drag streaks — streak`); run 2 printed `531/532 passed — failed: Play: a drag streaks` (unrelated to tilt, passed on run 1).
- `npm run lint`: exit 0 (`linthypot: ok`).
- `npm run sizes`: `all passed` (`PhoneStage.tsx` is 99.8 KB, under the 100.0 KB cap).
- Scratch verification of all five traps at 320×640 and 390×844 (`chromium_headless_shell`): `11/11 passed` (first refusal, synchronous click call, retry `No sensor -> Tilt -> No sensor`, synchronous throw retry, silent `Tilt -> Tilting -> No sensor` with no flicker, silent retry `No sensor -> Tilting`, exact 140×64 tile size on one line at 320 px, warn colour and sentence directly under tiles above Pads).

## Notes
- **55-47c**: `phone-tilt` is now clear of `late` in `scripts/doherty.mjs` (`9/9 passed` in both `chromium_headless_shell` and default Chromium under `PW_SOFTWARE=1`). Under Metal GPU on this run, three unrelated sound controls (`phone-sound-daw`, `phone-sound-drone`, `phone-sound-band`) stalled on `doherty`; `src/components/phone/PhoneStage.tsx` is also now at 99.8 KB (just under the 100.0 KB ceiling) and should be split before future additions.
