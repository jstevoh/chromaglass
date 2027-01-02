# 62-1h: lay Glow Ink's needle solid along each piece of its path

Ships: 62-1h

Glow Ink's needle laid its dye thread in 120th-second pieces, but handed the solver its Brinkman solid once a step as one disc at the step's end carrying the whole step's move (`sink.paddle` → `FluidSimulation.fingerDrag` → `layFinger`). At 30 steps a second on the 192-cell hand grid a stroke was 13 separate discs, each thrown 2.45 needle widths.

What changed:
- `src/lib/handSolid.ts` exports `layFingerAlong(out, L, x0, y0, x1, y1, r, edge)`, sweeping the disc along an unrounded segment (cell centres at `+0.5`) and storing `(max(prevZ, χ) * (prevU + chord·u), max(prevZ, χ))` so `hsPrep` sums consecutive pieces of a step without doubling or wiping earlier displacement.
- `src/lib/areaCords.ts` adds optional `AreaSink.along` and `AreaFluid.fingerAlong`, wires them in `fluidSink`, and has `areaNeedle` call `along` once per 120th-second piece with `NEEDLE_DRAG * threadCells(R)` instead of `paddle` when present. Sinks without `along` keep calling `paddle`.
- `src/sim/fluidSimulation.ts` adds `fingerAlong(x0, y0, x1, y1, radius)` beside `fingerDrag`. On a thin gap with no live ferrofluid (`phase` false) it lays via `layFingerAlong`, marks the piece's row band, and stirs chemistry under the piece's end for the piece's own share of the step (`dtSeconds / bits`). Off a thin gap or with live ferrofluid it delegates to `fingerDrag` at the rounded end with `phase = false` and the piece's `(dx, dy)` / `moved`. `layFingerWake` and `carryFingerDye` moved unchanged into `src/sim/fingerLay.ts` to keep `fluidSimulation.ts` under its base size budget (`npm run sizes`).
- `scripts/checks.json` removes ` -- --owed=along,width,same,wired` from the `npm run needle` run line. `scripts/needle.mjs` is untouched.
- `src/lib/README.md` and `src/sim/README.md` document the new exports and `fingerLay.ts`.

Before and after (`npm run needle`, cloud, no GPU):
- `along`: before 192 `30.0%, 60.0%, 75.0%` / 768 `26.1%, 52.0%, 95.5%` → after 192 `100.0%, 100.0%, 100.0%` / 768 `100.0%, 100.0%, 100.0%` (bar `90.0%`).
- `width`: before 192 `2.45 and 0.00, 1.63 and 0.96, 1.25 and 0.58` / 768 `3.92 and 0.00, 2.03 and 1.38, 1.60 and 0.84` → after 192 `0.98 and 0.95, 0.98 and 0.95, 0.97 and 0.95` / 768 `0.98 and 0.95, 0.98 and 0.95, 0.98 and 0.95` (bars `1.25` and `0.6 to 1.25`).
- `same`: before 192 `99.3%, 41.5%` / 768 `122.7%, 62.1%` → after 192 `0.6%, 0.4%` / 768 `0.6%, 0.4%` (bar `10.0%`).
- `wired`: before neither exported nor called → after `src/lib/handSolid.ts exports layFingerAlong; src/sim/fluidSimulation.ts calls it`.

## Found

None.

## Notes

- **62-1j**: for the needle, using unrounded coordinates with cell centres at `+0.5` in `layFingerAlong` removes the half-cell offset between the thread and its solid. Other hands keep their existing offset until read.
- **62-1i**: unchanged; only `areaNeedle` calls `along` / `fingerAlong`.
- **62-1h**: that these dots caused the comb-like edges in the Glow Ink release film is read from the code and `npm run needle`'s hand-field numbers, not yet seen on a GPU solver. The before/after film on the show Mac stays queued in `docs/plan/needs/62-1h-glow-ink-stroke-film.md` (untouched).
- **62-1g**: re-check on the show Mac film for 62-1h whether loud passages still run the threads together.
