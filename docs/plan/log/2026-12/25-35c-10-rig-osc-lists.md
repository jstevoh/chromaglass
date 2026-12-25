# 35c-10: rig.mjs reads PRESETS and LEARNABLE_SETTINGS by value; docs/osc.md lists all live looks

Ships: 35c-10

`scripts/rig.mjs` previously parsed `docs/osc.md`'s preset and learnable-setting checks out of
source text: regexes over `src/presets.ts` plus sibling `presets*` imports, and over
`src/lib/midi.ts` plus `src/lib/panelLearnable.ts`. That missed all 33 live looks added by
`layLooks(PRESETS)` (`src/presetsLay.ts`), missed that `lava-lamp` (with `stack-lava-star` and
`moire-tunnel`) is currently held out of `PRESETS` by `holdLooks` (`src/lib/lavaHold.ts`), and
missed the 38 rows mapped or spread into `LEARNABLE_SETTINGS` (`MIX_CONTROLS` 31,
`FADE_CONTROLS` 7).

Both checks in `scripts/rig.mjs` now bundle and import `PRESETS` (from `src/presets.ts`) and
`LEARNABLE_SETTINGS` (from `src/lib/midi.ts`) via esbuild (`data:text/javascript;base64,...`,
the pattern `scripts/dropcontrols.mjs` uses), so the `docs/osc.md` preset check, the
`docs/osc.md` settings check, and the `Try it` block follow every look and row wherever it is
written.

Against unmodified `docs/osc.md` on `origin/main` (`e4f6df1f5`), the new `scripts/rig.mjs --node`
failed with 30/32: 68 in `PRESETS`, 33 missing (`pop-mandala`, `fizz`, `bead-mandala`,
`night-sea`, `drifting-light`, `spark-field`, `louche`, `chemical-garden`, `iron-mandala`,
`stack-ferro-garden`, `lace-mandala`, `classical-vibe`, `mushy-mushy`, `soapy-mess`,
`moire-star`, `moire-waves`, `moire-ripple`, `moire-garden`, `moire-press`, `moire-groove`,
`cut-gels`, `gel-tiles`, `black-card`, `gel-pool`, `howlround`, `screen-maze`, `mirror-loop`,
`worn-tape`, `scan-relief`, `false-colour`, `broken-signal`, `slit-tunnel`, `slit-gate`), and
`lava-lamp` not in `PRESETS` (also failing `/chromaglass/preset/lava-lamp` in `Try it`).

`docs/osc.md` now lists all 68 live built-in presets in `PRESETS` order and uses
`/chromaglass/preset/oil-and-water` (Lava Lamp's stand-in in `LAVA_HELD`) in `Try it` and the
Resolume starter map.

Controls run via `node scripts/rig.mjs --node`:
- `origin/main` `rig.mjs` with `ledLevel` and `ledFade` added to `docs/osc.md`: FAIL (`not learnable: ledLevel ledFade`, 30/32).
- Updated `rig.mjs` with `ledLevel` and `ledFade` added to `docs/osc.md`: ok (`17 named (374 in LEARNABLE_SETTINGS); not learnable: none`, 32/32).
- Updated `rig.mjs` with `sensitivity` added to `docs/osc.md`: FAIL (`not learnable: sensitivity`, 31/32).
- `origin/main` `rig.mjs` with `pop-mandala` removed from `docs/osc.md`: did not name `pop-mandala` (31/32, failing only on the 33 laid looks it called "not in the app" and `lava-lamp`).
- Updated `rig.mjs` with `pop-mandala` removed from `docs/osc.md`: FAIL (`68 in PRESETS; not on the page: pop-mandala; not in the app: none`, 31/32).

## Notes
- **35c-10**: The plan item (written 2026-12-24) counted 35 source-parsed and 34 laid looks (69 total); on `origin/main` (`e4f6df1f5`), `ferro-drop` (`src/presetsFerro.ts`) had moved the source-parsed count to 36, `fizz` and `stack-ferro-garden` brought the total to 71, and `54r-1n-n` (`src/lib/lavaHold.ts`) held `lava-lamp`, `stack-lava-star`, and `moire-tunnel` out of `PRESETS` into `HELD_PRESETS` (68 live). When `LAVA_ON_HOLD` turns `false`, `npm run rig` will flag those three to be added back to `docs/osc.md`.
- **35c-10**: `scripts/rig.mjs` uses the same `PRESETS` and `LEARNABLE_SETTINGS` arrays in the `Try it` verification too, so `Try it` also rejects held looks and accepts mixer/fade faders.
