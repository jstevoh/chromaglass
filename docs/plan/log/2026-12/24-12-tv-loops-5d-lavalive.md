# 12-tv-loops-5d: add lavalive harness (waiting on Mac baseline run)

Ships: none

Added `scripts/lavalive.mjs` and the `lavalive` script in `package.json` to reproduce and measure `12-tv-loops-5d` (Lava Lamp nearly freezing into a flat bright patch over 10 silent minutes with Evolve on). No `src/` files or existing checks were changed.

`lavalive` renders the built app on `lava-lamp` (`&hold=0`, since `src/lib/lavaHold.ts` holds Lava Lamp behind `LAVA_ON_HOLD`) through `window.chromaglassRender` at seed `1106` (`src/lib/tvLoops.ts`), grid `256`, `320x180`, `10 fps`, for `30 s` warm-up plus `10` simulated minutes of silence with Evolve on (configurable via `LAVALIVE_SEED`, `LAVALIVE_SIM`, `LAVALIVE_WARM`, `LAVALIVE_MINUTES`, `LAVALIVE_EVOLVE`, `LAVALIVE_OUT`). It decodes frames at `1 fps` (`128x72`) via ffmpeg, computes per-minute median `diff1s`, `diff2s` (matching the TV loops' `2 s` keyframe step), normalized `motion`, `spread` (`rms * 255`), `light` (`lumMean * 255`) and `colour`, and probes the solver's `mix`, `dye`, `vel`, temperature, key settings and `autoEvents`.

The baseline run on `main` (`a6171461c`) was queued under `scripts/maclock.mjs` with `--max-wait 900` and exited `75` after 15m23s waiting on the `owner-mac` deploy shard (`show`, run `51714868762`, began 2026-12-24 19:43 PST). Per `feed-COMMON.txt`, stopped waiting after 15 minutes and made no `src/` fix until `main` is measured.

Checks run locally on `a6171461c`:
- `npm run lint`: `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)`
- `npm run sizes`: `ok   2845 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1027.4 KB in all), 6 ledgers; baseline read against a6171461c`

## Notes
- **12-tv-loops-5d**: Check for prior work found no commit in `git log origin/main`, no entry in `docs/plan/log/`, and no open PR claiming `12-tv-loops-5d`. Related merged PRs: `#2056` (Wax Glow, 7 bodies, `LAVA_WARM = 1.7`, `globalSpeed: 0.024`), `#2085` (`hueJourney: 0`, `beads: 0`, dropped `tonalMid -> hueJourney` cord in `presetsBeat.ts`), and `#2087` (`LAVA_ON_HOLD = true` in `src/lib/lavaHold.ts`, opened via `&hold=0`). Open PRs touching Lava Lamp to avoid fighting: `#2131` (softens `kickHit -> waxGlow` cord in `presetsBeat.ts` and `areaCords.ts`) and `#2140` (`59-37b`: adds `src/gpu/fluid/bottle.ts`, lowers `oilTension` to `0.18` in `presetsRetune.ts`, smooths `wax.ts` lighting).
- **12-tv-loops-5d**: Note that `lava-lamp` sets `automateRate: 0` in `src/presets.ts`, so with Evolve toggled on `SlowEvolve.step` returns `{}` while `stepRest.ts` (`RestingHand`) still runs on the calmest gap (`restGap(0, u)`), applying the heat gun (`discHeat`) and sparingly adding wax (`layWax`) if `fill < WAX_LOW`. Once `owner-mac` is free, run `lavalive` on `main` (and with `LAVALIVE_EVOLVE=0` to compare) before designing any physics fix.
