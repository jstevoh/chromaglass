# 63-rev-matrix: expand Open Fixture Library matrixChannels inserts

Ships: 63-rev-matrix

`parseOflFixture` in `src/lib/fixtureLibrary.ts` previously filtered each mode's `channels` array down to strings and `null`, dropping `{ "insert": "matrixChannels", ... }` objects. A four-pixel RGB bar with a dimmer before and a strobe after imported as stride 2 (`d shutter`), shifting every fixture patched after it out of place.

`parseOflFixture` now expands `matrixChannels` entries from `fixture.templateChannels` and `fixture.matrix` (`pixelKeys` in `[z][y][x]` order with `null` holes skipped, or 3-element `pixelCount`), handling explicit `repeatFor` pixel-key lists and all six `eachPixel` XYZ axis permutations (`XYZ`, `XZY`, `YXZ`, `YZX`, `ZXY`, `ZYX`), in both `perPixel` and `perChannel` order. Fine channel aliases in `templateChannels` are mapped via the same `oflFineMap` helper as `availableChannels`, `null` slots inside `insert.templateChannels` emit `skip`, lookups use own properties only, and `slots.length` is checked against the 512-channel DMX cap after expansion (including rejecting matrices whose `pixelCount`, non-null `pixelKeys`, explicit `repeatFor` list, or `pixels * templateChannels` product exceeds 512 instead of truncating the mode). Modes without inserts import identically, and pure RGB/RGBW/RGBAW-UV pixel bars (flat or insert-only) still fold via `detectPixelBar`. Removed `matrix` from `--owed=` in `scripts/checks.json` (`npm run reviewfaults`).

Measured with `node scripts/reviewfaults.mjs`: before, `matrix` failed (`pixel by pixel: stride 2, slots d shutter; channel by channel: stride 2, slots d shutter`; `23 passed, 9 failed`, or `23 passed, 0 failed, 9 owed` with `main`'s owed list); after, `matrix` passed (`pixel by pixel: stride 14, slots d r g b r g b r g b r g b shutter; channel by channel: stride 14, slots d r r r r g g g g b b b b shutter`; `24 passed, 8 failed`, or `24 passed, 0 failed, 8 owed` with `--owed=cmy,holdzero,bind,georef,order,past512,oscroot,oscrange`).

## Notes
- **63-rev-matrix**: unhandled `repeatFor` forms (such as `eachPixelABC`, `eachPixelGroup`, or single/two-axis orders) and unhandled `channelOrder` values are skipped without guessing rather than producing an assumed channel layout.
