# 35c-9: 87 performer-rideable panel controls moved into MIDI learn

Ships: 35c-9

A desk could pin 370 controls and MIDI could learn 274 of them. The other 96 were the panel's
own sliders (`FROM_PANEL` in `src/lib/deskPins.ts`), and among them were the ones a performer
rides: Exposure, Lamp Warmth, Film Stock, Plate Pressure, Gravity, Ferrofluid, Magnet Strength.
87 of the 96 are learnable rows now, each with the `label`, `min`, `max`, `step`, `curve`,
`wanderSpan` and `section` it had. `mcp/assistant-settings.json` was rebuilt by `npm run build`.

Learnable pinnable settings went from **274 of 370** (96 unlearnable) to **361 of 370** (9
unlearnable). The settings the music may ride went from **201 of 274** to **288 of 361**
(`npm run learn`). All seven controls the item names (`exposure`, `lampWarmth`, `stock`,
`platePressure`, `plateUpright`, `phaseAmount`, `magnetStrength`) are learnable, and the phone's
`PhoneDawBridge` reads `LEARNABLE_SETTINGS` by value, so it has them too.

The 9 kept out of `LEARNABLE_SETTINGS` are setup, calibration, the logo's place and structure:
- `sensitivity`, `bassBoost`, `beatPrediction` (how the app hears and how early it fires; `npm run
  panel`'s line 'and a binding MIDI cannot learn is dropped' also holds `sensitivity` unlearnable)
- `sceneDeadzone`, `sceneSmooth` (the room camera's calibration)
- `markScale`, `markX`, `markY` (the logo's size and place)
- `layerCount` (one plate or two: structure, and in `NOT_A_TARGET`)

**Where the rows are written.** The first build of this item put the 87 rows inside
`src/lib/midi.ts`, which took that file from 92,442 bytes to 98,716 of the 102,400 `npm run sizes`
allows, and moved the reasons four of the rows carried (the moiré sheets, the film stock, the
diffusion ceiling, the logo's opacity) away from them. As shipped the rows are a file of their own,
`src/lib/panelLearnable.ts` (`PANEL_LEARNABLE`, 12,332 bytes), spread into `LEARNABLE_SETTINGS`
the way the mixer's and the fades' rows already are, with those four reasons back beside their
rows. `src/lib/midi.ts` is 93,057 bytes and `src/lib/deskPins.ts` went from 28,882 to 21,461.
`DIFFUSION_CEILING` is written in the new file beside `diffusionRate`, the row that needs it, and
`src/lib/deskPins.ts` passes it on (where `lucky.ts` reads it): `deskPins.ts` imports `midi.ts`,
which imports the new file, so the constant could not stay in `deskPins.ts` without a circle.
`PANEL_CURVES` keeps Bass Boost alone; the other eight curves it held are in their rows, where
`curveOf` reads them first.

**That the move changed nothing.** A dump of every list a desk, a knob or the music reads
(`PINNABLE`, `LEARNABLE_SETTINGS`, the sound-mappable set, `DRIFTABLE`) with each key's range,
step, curve and travel is byte for byte the same with the rows in `midi.ts` and with the rows in
their own file: 370 pinnable, 361 learnable, 288 the music may ride, 105 driftable. Against main
the 370 pinnable keys are the same set with no key twice, and curve, travel, value and step differ
for 0 keys.

## Found
- **35c-10** (S, open): two of `npm run rig`'s `docs/osc.md` lines build their lists from the
  source text of the files things are written in. 'every setting it names is one MIDI learn
  offers' cannot see a row built with a map (the mixer's `MIX_CONTROLS`, the fades'
  `FADE_CONTROLS`) and had to be taught a second file when the panel's rows got one. 'its presets
  are the app's built-in presets, every one and no other' stood red from the day Soap Film moved
  to a file of its own (the 59-15 note below) and had to be taught to follow the import. It
  still sees only a preset written in `src/presets.ts` or in a sibling file whose constant the
  list names: 35 of the app's 69 on 2026-12-24, counted by loading `PRESETS` itself. The other
  34 are added to the list as the module loads (`layLooks(PRESETS)`, `src/presetsLay.ts`), and
  `docs/osc.md` names none of them (`pop-mandala`, `moire-star`, `cut-gels`, `slit-gate` and
  thirty more), so the page is 34 looks short and the line cannot say so. Read both lists by
  value, from the built `LEARNABLE_SETTINGS` and `PRESETS`, so the page may name a mixer fader
  and both lines follow the rows and the looks wherever they are written; then name the 34 on
  the page.
- **35c-11** (S, open): `npm run panel`'s Lamp Warmth line finds the pin's range with a source
  regex on one named file, and has now followed the row twice (`deskPins.ts`, then the learnable
  rows). A read that finds the row wherever it is written, and still proves the row names
  `LAMP_WARMTH_MAX` rather than repeating its number, would not need a third edit.

## Notes
- **35c-9**: `scripts/panel.mjs`'s line 'the pin range, the Settings slider (typed as the number
  the sheet reads) and the bulb all end at the library's top' reads the row from
  `src/lib/panelLearnable.ts` (main read `src/lib/deskPins.ts`). Its regex and its bar are as they
  were; the local that holds the file's text was renamed so the script, which is over its size
  budget, stays at 127,301 bytes. Control: with the row's top set to 1.6 the line fails, along with
  'every control has one range, and it is the sheet's' (Lamp Warmth: sheet 0–3.75, registry 0–1.6)
  and 'every look sits inside the range the desk rides' (281 of 284); restored, 284 of 284.
- **35c-9**: `scripts/rig.mjs`'s list of learnable keys reads `src/lib/midi.ts` and
  `src/lib/panelLearnable.ts`. Control: with a `lampWarmth` row added to the table of
  `docs/osc.md`, the line as it is now reads 'ok … 16 named; not learnable: none', and the line
  as main has it (`midi.ts` alone) reads 'FAIL … 16 named; not learnable: lampWarmth'. Its bar
  (ten settings or more named, none of them unlearnable) is as it was; 35c-10 is the lasting fix.
- **59-15**: moving Soap Film into `src/presetsSoap.ts` left `npm run rig` red on main. Its line
  'docs/osc.md: its presets are the app's built-in presets, every one and no other' read
  `src/presets.ts` alone, so it counted 32 presets and called the page's `soap-film`, which is
  right, a name the app does not have. The check runs on main only (the browser group), so no
  pull request saw it; this one found it running the checks its own diff reaches. The line now
  follows each sibling `presets…` file that `src/presets.ts` imports a constant from and lists
  in `PRESETS`, whether the import brings one name or several. That turned up two more: the
  foam looks (`FOAM_CELLS` and `FOAM_LIGHT`, `src/presetsFoam.ts`) were in the app and not on
  the page, and the line had never seen them, so `docs/osc.md` now names `foam-cells` and
  `foam-light`. Before: 'FAIL … 32 in src/presets.ts (32 ids in the file); not on the page:
  none; not in the app: soap-film', 39 of 40. After: 'ok … 35 in src/presets.ts and
  src/presetsFoam.ts and src/presetsSoap.ts (35 ids in them); not on the page: none; not in the
  app: none', 40 of 40. Control: with `foam-light` taken off the page the line fails with 'not
  on the page: foam-light'. Its bar (more than 20 presets, every id in those files counted,
  nothing missing either way) is as it was. It still cannot see the 34 looks that code adds to
  the list as the module loads: 35c-10 above.
- **35c-9**: `layerCount` is now the last control listed in its section of the pin picker (it
  stayed among the nine while its neighbours moved ahead of it). Nothing reads the list by
  position.
- **35c-9**: the logo's opacity (`markMix`) is learnable on purpose, since a hand fades the logo in
  during a show; its size and place are not.
