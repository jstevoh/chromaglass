# 37x-12p, 37x-12p-1: Clear leaves bare glass until the next pour

Ships: 37x-12p, 37x-12p-1

After a Clear on the lead plate (layer 0), the dish now remembers that it was wiped by hand and has not been poured on since, so neither the look's own oil beads (`stepPlateBeads`) nor housekeeping's empty-dish safety dose (`makeHouse`) puts anything back on the glass until dye is seen on it again.

- Added `src/sim/bareGlass.ts` (`Bare`, `WET_FRAMES = 30`): `held`, `hold()`, `release()`, and `see(wet)`, releasing only after 30 consecutive wet frames so a late GPU readback of the old liquid cannot end the hold early.
- `FluidSimulation` carries `bare = new Bare()` and releases it in `clearAll()`, so every new look laid through `clearAll()` and every finished Drain starts unheld with its oil and safety dose. Dropped the duplicate `rbDensity`/`rbVx`/`rbVy` zeroing and the first of two `this.gpu?.clear()` calls in `clearAll()` (the one before `clearChemistry()`, keeping the trailing `this.gpu?.clear()` so `plateClean` ends true and any `slicedFresh` flag is already cleared by `clearChemistry()`'s submit). Size: `src/sim/fluidSimulation.ts` 147157 → 147150 bytes (−7 bytes).
- `makeDrain` calls `af.bare.hold()` on a Clear of layer 0 only (after `af.clearAll()`); an upper-layer Clear and a finished Drain hold nothing. Rewrote the stale sentence in `src/engine/frame/drain.ts`'s header.
- `makeHouse` calls `fluid.bare?.see?.(hasContent)` on layer 0 and skips emergency seeding while `fluid.bare?.held` is true (optional chaining keeps `scripts/musichands.mjs`'s Proxy stand-in working without modifying the check script).
- `stepPlateBeads` skips `populate` while `lead?.bare?.held` is true and leaves stepping alone.
- Updated `src/sim/README.md`, `src/engine/README.md`, and `docs/guide.md`, and removed ` -- --owed=off,stale,bare` from the `clearoil` line in `scripts/checks.json`.

Before (`npm run clearoil -- --owed=off,stale,bare` on `78ef1ff0a`):
- `owed after a Clear no bead is on the glass until something is poured — of 41, 40, 40, 41 beads before the press, at most 49, 42, 42, 49 in the ten seconds after, the first at frame 21, 12, 2, 22`
- `owed nor when a late reading of the old liquid lands after the press — of 41, 40, 40, 41 beads before the press, at most 49, 51, 51, 49 in the ten seconds after, the first at frame 21, 12, 2, 22`
- `owed and the app pours no dye of its own on the cleared dish — 1, 1, 1, 1 doses in ten seconds, 5.0 dye on the plate`
- `8 passed, 0 failed, 3 owed`

After (`npm run clearoil`):
- `ok   after a Clear no bead is on the glass until something is poured — of 41, 40, 40, 41 beads before the press, at most 0, 0, 0, 0 in the ten seconds after`
- `ok   nor when a late reading of the old liquid lands after the press — of 41, 40, 40, 41 beads before the press, at most 0, 0, 0, 0 in the ten seconds after`
- `ok   and the app pours no dye of its own on the cleared dish — 0, 0, 0, 0 doses in ten seconds, 0.0 dye on the plate`
- `11 passed, 0 failed`

Pre-existing note: `npm run opening` threw `TypeError: Cannot read properties of null (reading '0')` inside `layPlate` on `dropMoveRef.current[i]` because `scripts/opening.mjs`'s mock state omits `dropMoveRef` (unrelated to this change; `lay.ts` untouched).

## Notes
- **37x-12p-2**: stays open as an idea; a pour of ferrofluid alone lays no dye and would not end a hold (no look with beads carries ferrofluid today).
