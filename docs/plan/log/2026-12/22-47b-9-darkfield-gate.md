# 47b-9: Dark Field in the lean display

Ships: 47b-9

`U.darkField > 0.001` is now a gate in `src/gpu/displayLean.ts` (39 of 52). Both sites in
`src/gpu/wgsl/plateDarkField.ts` (`fieldLight` and `darkWall`) previously tested
`if (U.darkField <= 0.001) { return ...; }`, which `displayLean.ts` cannot fold to `false`
and `wgslStrip.ts` cannot strip. Both now test `if (U.darkField > 0.001) { ... }` first with
the bright-field value returned after, keeping the exact same branch for every finite
`U.darkField` (`plateUniformsParts.ts` clamps it to `[0, 1]`). `darkField` is a cordable
target (`src/lib/midi.ts`, not in `NOT_A_TARGET`), so `corded: ['darkField']`.

Measured on CPU (no GPU):
- Whole display WGSL: 391,166 -> 391,388 bytes (+222 B, comments and brace layout)
- Gates: 38 -> 39 (`U.darkField > 0.001` at index 38, matched `places: 2`)
- Classic lean display: 84,026 -> 83,943 bytes (-83 bytes); both `fieldLight`'s dark-field branch and `darkWall` removed (`darkLight` stays reachable via `bubbleOptics.ts`)
- All 50 shipped presets lean display: 80,174-102,738 -> 80,091-102,655 bytes (-83 B on the 49 presets with `darkField: 0`; `foam-light` 96,334 -> 96,340 B)
- `maskHas`: classic `false`, `darkField: 1` `true`, corded `darkField` `true`
- `leanCovers`: `(classic, dfBit)` `false`, `(darkField: 1, dfBit)` `true`

## Notes

- **47b-9**: `scripts/darkfield.mjs`'s `BEFORE` control swapped the old one-line early return `if (U.darkField <= 0.001) { return cp; }`, which this change removes, so the control threw before drawing. Carried with the control now returning `cp` at the top of `darkWall`: the same bright-field plate the old swap drew. Check changes: that one control swap, no bar moved.
- **47b-9**: `npm run wgsl`, `npm run leandisplay -- --looks classic,foam-light`, and `npm run darkfield` waited 15 minutes behind deploy run `51096057387` (`owner-mac`) and were stopped per the queue-wait limit; recorded in `docs/plan/needs/47b-9-mac-compile.md`.
- **47b-5**: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.

## Found

- **47b-19**: Dark Field foam red on main. `npm run darkfield` fails two foam lines on main itself (d5da869, before PR 1960): cell middles mean 213.09 over 116734 pixels (bar: black), and 48880 of 194783 lit pixels on an edge. The 12-22 17:57Z sweep on 320fb98 passed lab37, so the red came in between; likely 38h-16b (PR 1870) or the clock-glass dish (PR 1872). Owed: `npm run culprit -- --check 'darkfield'`.
