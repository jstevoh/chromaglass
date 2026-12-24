# Mono film stock survives a saved look

Ships: none (bug fix, 14n)

The Film Stock control (Settings, Look) and the post pass both had five stocks, Mono at 4, but
`sanitizePatch` still capped `stockType` at 3. Every saved look, set list and phone patch with Mono
came back as Super 8. The sanitiser's checks only tried the defaults' and presets' values, and no
preset is Mono, so `npm run sanitize` stayed green.

- `STOCK_TYPES` in `src/types.ts` is now the one list: the control draws its names from it, the
  sanitiser caps at its length, and the post pass clamps to it.
- `npm run sanitize` walks every stock through a phone patch and a whole saved-look round trip
  (save, write the file, read it back, clean it). Before the fix: 14/15, "lost: Mono (4) as a
  patch, Mono (4) as a saved look, came back 3". After: 15/15.

## Found

- Any other whole-step numeric setting whose control grows past its sanitiser cap fails the same
  way silently; `EXTRA_NUMERIC_RANGES` has only `stockType` and `macroZoom` today.
