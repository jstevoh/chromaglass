# 8-draw-a-3: OSC `/chromaglass/wall/{blow,drop,press}`

Ships: 8-draw-a-3

TouchOSC and other OSC pads show the projected wall rather than the whole plate (a 16:9 wall shows the middle `1/1.5` of the plate's width and `0.375` of its height, turned with the dish). Plain `/chromaglass/blow`, `/drop` and `/press` emit no `wall` flag, so the display treated pad coordinates as plate coordinates (top edge `(0.5, 1.0)` landed at plate `y = 1.0`, off the wall; `(0.6875, 0.5833)` on a 1.0 rad turned dish missed by `0.1955` plate widths).

Added `/chromaglass/wall/blow`, `/chromaglass/wall/drop` and `/chromaglass/wall/press` in `server/osc.js` (via a shared `oscHandMessage` helper that sets `wall: true` only on the `/wall/` form, and `normalizeOscTarget` so `OSC_IN` can map external pad addresses onto them without a range). Plain `/blow`, `/drop` and `/press` omit `wall` exactly as before, and `server/remote-server.js` already forwards `wall`, stamps `at` from bundle timetags, and holds future-tagged bundles because `out.type` stays `blow`, `drop` or `press`. Updated the startup banner in `server/remote-server.js`, `server/README.md`, and `docs/osc.md`, and added `scripts/oscwall.mjs` (`npm run oscwall`, registered in `scripts/checks.json` under `logic`).

Measured with `npm run oscwall`:
- On `origin/main` (`d5cd9f31f`, `server/osc.js` restored as control): `9/22 checks passed` (all 13 `/chromaglass/wall/*`, `OSC_IN` wall map, and bundle checks failed with `got []` / `got 0 drops` / `nothing arrived`).
- On branch: `22/22 checks passed` (`/chromaglass/wall/drop` at `(0.6875, 0.5833)` turned 1.0 rad landed `(0.5938, 0.4117)`, err `0.00000`, raw would miss by `0.1955`; top edge `(0.5, 1.0)` landed `(0.6998, 0.6283)`, raw `y=1.0000` misses by `0.3717`; `/wall/blow` rotated `(1, 0)` to `(0.540, -0.841)`, len `1.000`; plain `/drop`, `/press`, `/blow` stayed unmarked and landed at raw `(0.6875, 0.5833)`; past-tagged bundle `loose.at-tagged.at=32.7 ms`, future-tagged bundle `held 154.0 ms`).

## Notes
- **8-draw-a-3**: `npm run oscwall` tests the real show server wire + `parseRemoteGesture` + `pointerOnPlate` (no GPU required), and checks that `src/app/useRemote.ts` keeps passing `g.wall` into `onWall` for `blow`, `drop` and `press`.
