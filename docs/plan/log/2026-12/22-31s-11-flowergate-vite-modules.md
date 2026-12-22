# 31s-11: walk the module graph in pageHasFix so Vite dev servers pass the flower gate

Ships: 31s-11

`pageHasFix` (`scripts/flowergate.mjs`) only read URLs from `performance.getEntriesByType('resource')` plus `document.scripts`. Because the browser caps resource timing entries at 250 by default, Vite's dev server (which serves each module separately) filled the buffer around script 244 before `src/gpu/wgsl/plateSlope.ts` was recorded, causing the gate to refuse a fixed dev server as old.

Now `pageHasFix` walks same-origin static and dynamic `import` / `export ... from` specifiers starting from `document.scripts` and whatever resource entries fit, skipping `/node_modules/`, `/@` Vite internals, non-script extensions, and HTML fallback responses. It requires no init script before navigation, does not hardcode `plateSlope.ts`, handles non-root bases (e.g. `/latest/`), and cannot be fooled by a static server serving an old `dist/` alongside a newer `src/`.

Measured (local Chromium, Vite 6.4.5):
- Before on `main` Vite dev server: `BEFORE pageHasFix: {"ok":false,"why":"none of the 244 scripts it loaded has \"fn cellDensity\""}` (250 entries, `hasPlateSlope: false`).
- After on `main` Vite dev server: `main-vite: entries=250 plateSlopeInEntries=false ms=826 => {"ok":true}`.
- After on `main` Vite dev server with `base: '/latest/'`: `main-vite-latest: entries=250 plateSlopeInEntries=false ms=925 => {"ok":true}`.
- After on Vite dev server at `ea277f3da^` (before #933): `pre-933-vite: entries=250 plateSlopeInEntries=false ms=858 => {"ok":false,"why":"none of the 517 scripts it loaded has \"fn cellDensity\""}`.
- After on Vite dev server at `62568d429^` (between #933 and #949): `pre-949-vite: entries=250 plateSlopeInEntries=false ms=1045 => {"ok":false,"why":"none of the 519 scripts it loaded has \"fn cellDensity\""}`.
- After on built `dist/` of `main`: `main-dist: entries=74 plateSlopeInEntries=false ms=36 => {"ok":true}`.
- After on stale `dist/` served beside a repo root whose `/src/gpu/wgsl/plateSlope.ts` contains the marker: `stale-dist-with-src: {"ok":false,"why":"none of the 2 scripts it loaded has \"fn cellDensity\""}`.

## Notes
- **31s-11**: No `checks.json` entry covers `pageHasFix` directly; the existing filming checks reached by `scripts/flowergate.mjs` (`untilrunning`, `halfhour -- --controls`, `tvloops -- --judge`) stay unchanged.
