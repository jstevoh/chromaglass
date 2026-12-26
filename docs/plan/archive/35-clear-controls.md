# Archive: 35. Clear controls: on reads on, one name for one thing (asked 2026-10-24)

The closed items of [`docs/plan/35-clear-controls.md`](../35-clear-controls.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**35a** One look for on, every name unique (phase 1).~~ Shipped: the lit token, `Button
  pressed`, the Film section's Source and demo loops, the renames, `npm run states` and the
  3:1 bar in `npm run switches`. Story in `docs/plan-shipped.md` §35.
- ~~**35b** Regroup the panels into seven.~~ Shipped: Play, Pour, Feed, Motion, Chemistry, Look,
  Stage, one vocabulary for the rail, the panel browser, the sections' `data-group`, the desk's own
  panels and the phone's Settings strip (now with its headings drawn). Story in
  `docs/plan-shipped.md` §35.
- ~~**35c-1** Squish Plate in five.~~ Story in `docs/plan-shipped.md` §35c-1 (moved
  2026-10-29, 19m).
- ~~**35c-2** One home per setting, second half.~~ **Shipped**: Flash Limit's one switch, each Impact master under its source's Drive, Plate Spin, Squish Plate in Build's deck, the sequencer button, Takes as a pointer. Story in `docs/plan-shipped.md` §35c-2 (moved 2026-10-29, 19m-2).
- **35c-3** One home for **MIDI on** and the **audio source**. *Shipped*: Settings' Controller section is MIDI's one home, the Sound sheet the source's. Story in `docs/plan-shipped.md` §35c-3 (moved 2026-10-29, 19m-2). Left from it:
  - ~~The Sound sheet's microphone picker (`sound-input-picker`) and Settings' Input
    (`audio-input`) are still two pickers for the one device; the dot lands on Settings'.~~
    Settings' Input alone since 35c-5.
  - 35b-2's pin picker and command palette still list by section, not by the seven groups.
  - Each Drive/Impact pair (now side by side under its source) is still two knobs: whether
    each becomes one Strength per input is undecided, and 14ad-2 waits on it (from 35c-2's
    first statement, moved 2026-10-29, 19m-2).
- ~~**35c-4** One control, one place on a tab; Send to wall is the Wall.~~ **Shipped** 2026-10-29:
  the plate bar's Send to wall button gone (the header's Wall sends Preview's copy), and the Rides,
  Recipe and section panels never draw one control twice on a tab. Story in `docs/plan-shipped.md`
  §35c-4. Left from it:
  - The Recipe's and Rides' Choose list does not say a control is drawn on another panel of the
    tab, so picking Speed onto the Recipe beside the Rides answers with the line under the dials,
    not in the list where the pick was made.
- ~~**35c-5** One home each, the second sweep.~~ **Shipped** 2026-10-30: All settings… in the status
  bar alone, Beat Prediction in Sound alone (the rides' Follow beat switch gone), the no-controller
  route the header's MIDI light alone, the plates' music route in Plate Spin alone, the microphone in
  Settings' Input alone (the Sound sheet says which and leads there). Then the three the sweep left, on the owner's "fix all this stuff": Change
  in Sound… steps aside while Music & Drone is on the tab, the set's button says "Save set", and
  `npm run shelf` reaches the shelf through Setup and runs in the browser shard. Story in
  `docs/plan-shipped.md` §35c-5.
- ~~**35d** Colour and keys (batch A of the owner's playful-controls choice, 2026-10-25).~~
  Story in `docs/plan-shipped.md` §35d (moved 2026-10-29, 19m).
- ~~**35e** Liquid in the controls (batch B of the playful-controls choice, 2026-10-25).~~
  Story in `docs/plan-shipped.md` §35e (moved 2026-10-29, 19m).
- ~~**35e-2** The lamp's grade tops out at 5100 K.~~ Story in `docs/plan-shipped.md` §35e-2
  (moved 2026-10-29, 19m).
- ~~**35e-4** Home Movie's lamp, and the warm end's brightness.~~ Story in
  `docs/plan-shipped.md` §35e-4 (moved 2026-10-29, 19m).
- ~~**35f** Show hardware (batch C of the playful-controls choice, 2026-10-25; items 7 to
  11).~~ Story in `docs/plan-shipped.md` §35f (moved 2026-10-29, 19m).
- ~~**35g** Looks as slides in a tray (item 12 of the playful-controls choice,
  2026-10-25).~~ Story in `docs/plan-shipped.md` §35g (moved 2026-10-29, 19m).
- ~~**35c-6** The Recipe a strip of its own, and the Rides shown whole.~~ **Shipped** 2026-11-07:
  the Recipe adds six controls no ride has (8 of its own on Perform, was 2), and the Rides are one
  line each so all eight, Macro Zoom among them, show under the Bottles at 1440×900 and 1512×860
  (was 3 and 2). Story in `docs/plan-shipped.md` §35c-6. Left from it:
- ~~**35c-6a**~~ **Shipped** 2026-11-29 (re-carried from #762 onto today's desk): under 900 px
  of window height the seventeen bottles sit six to a row with their names in their titles
  (`short-desk` in `src/index.css`), so at 1280×800 all eight rides show whole (main: 4 of 8) and
  at 1512×860 too (`npm run layout`'s line, red on main at 6 of 8), and
  a fade over the right column's cut (`data-more-mark="below"`) says when more is below, gone at
  the end. `npm run deskreach` now also measures the mark at 1280×640, since the column fits at
  1280×700 once the bottles fold. Was: At 1280×800 the Rides show 7 of 8 (Evolve Speed under the fold), and the right
  column still scrolls with its scrollbar hidden, so a strip longer than the column says nothing
  about what is below. A fade at the cut, or the Bottles folding to one row when the column is short.
  Check written first (2026-11-08): `npm run deskreach` lines `rides1280` (every ride whole at
  1280×800; main shows 7 of 8, Automate Rate under the fold) and `ridemark` (a `data-more-mark`
  at the column's cut while more is below, gone at the end), owed in `scripts/checks.json`.
- ~~**35c-6b**~~ **Shipped** 2026-11-29 (re-carried from #762): Macro sits right after the Recipe
  on Perform, 324 px wide with its eleven dials six to a row (a container query in `ControlGrid`),
  so at 1440×900 every dial is on the screen unscrolled (main: 0 of 11, at x 1988), with Dyes,
  Tools and Recipe still on it; the deck's right-edge fade carries a "more →" pill
  (`data-more-mark="right"`), seen at 1440 and 1280, gone at the end. Was: On Perform at 1440 the deck's Macro panel (and Squish, Lens) start off the right of
  the screen, and the deck's sideways scroll has no mark either: the closeup's own dials (aim,
  camera, depth) are as hard to find as its zoom was.
  Check written first (2026-11-08): `npm run deskreach` lines `deckmark` (the deck's mark at its
  right edge, 1280 px past it on main at 1440) and `macro` (the Macro panel wholly on the screen at
  1440×900, unscrolled; main draws it at x 1874), owed.
- ~~**35c-7** One page for sound.~~ **Shipped** 2026-11-10 (the owner: "I don't understand why
  there are two sound settings pages - can we put these all together and simplify things?"). The
  Sound sheet (the desk's Music & Drone panel) is the top of Settings → Sound: the sources, the Mic's
  input under the Mic, the shelf, the player and the drone, then what the sound does to the plate,
  the beat and the songs. No sheet, no second panel, no "Change in Sound…". Story in
  `docs/plan-shipped.md` §35c-7. Left from it:
- ~~**35c-7a**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). The phone's Sound sheet has no System audio tile and no Input picker: on a phone
  neither exists to pick (a tab picker, one microphone), but an iPad on a USB interface has
  inputs. Judge on a tablet whether its Sound sheet wants the Input picker.
- ~~**35c-6c**~~ **Shipped** 2026-12-14 (the owner: "the liquids don't have text labels on the mac
  app, even though they do in the web version"): 35c-6a hid the Bottles' names under 900 px tall,
  and the Mac app's window opens 1440×900 with its title bar inside it, so its page is 872 px: a
  short desk, where a full-screen browser on the same laptop is not. The names now show at every
  height: on a short desk the four columns become rows that wrap by each name's width, one line in
  20 px rows, all eighteen whole in five rows (108 px; four fixed columns cut nine of them), every
  ride still whole at 1280×800 (`npm run deskreach`; 22 px rows in four columns put the last ride
  8 px under the fold).
- **35c-9** — **Shipped** 2026-12-24, #2098 (`docs/plan/log/2026-12/24-35c-9-midi-learnable.md`). (S, open): 96 of the desk's pinnable controls cannot be learned to a MIDI knob. Some should
  not be (the logo's place); Exposure, Lamp Warmth, Film Stock, Plate Pressure, Gravity, Ferrofluid and
  Magnet Strength are ones a performer would ride.
  - 2026-12-24, #2098: `scripts/panel.mjs`'s line 'the pin range, the Settings slider (typed as the number   the sheet reads) and the bulb all end at the library's top' reads the row from   `src/lib/panelLearnable.ts` (main read `src/lib/deskPins.ts`). Its regex and its bar are as they   were; the local that holds the file's text was renamed so the script, which is over its size   budget, stays at 127,301 bytes. Control: with the row's top set to 1.6 the line fails, along with   'every control has one range, and it is the sheet's' (Lamp Warmth: sheet 0–3.75, registry 0–1.6)   and 'every look sits inside the range the desk rides' (281 of 284); restored, 284 of 284.
  - 2026-12-24, #2098: `scripts/rig.mjs`'s list of learnable keys reads `src/lib/midi.ts` and   `src/lib/panelLearnable.ts`. Control: with a `lampWarmth` row added to the table of   `docs/osc.md`, the line as it is now reads 'ok … 16 named; not learnable: none', and the line   as main has it (`midi.ts` alone) reads 'FAIL … 16 named; not learnable: lampWarmth'. Its bar   (ten settings or more named, none of them unlearnable) is as it was; 35c-10 is the lasting fix.
  - 2026-12-24, #2098: `layerCount` is now the last control listed in its section of the pin picker (it   stayed among the nine while its neighbours moved ahead of it). Nothing reads the list by   position.
  - 2026-12-24, #2098: the logo's opacity (`markMix`) is learnable on purpose, since a hand fades the logo in   during a show; its size and place are not.
- **35c-10** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-35c-10-rig-osc-lists.md`). (S, open): two of `npm run rig`'s `docs/osc.md` lines build their lists from the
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
  - 2026-12-25, #2332: The plan item (written 2026-12-24) counted 35 source-parsed and 34 laid looks (69 total); on `origin/main` (`e4f6df1f5`), `ferro-drop` (`src/presetsFerro.ts`) had moved the source-parsed count to 36, `fizz` and `stack-ferro-garden` brought the total to 71, and `54r-1n-n` (`src/lib/lavaHold.ts`) held `lava-lamp`, `stack-lava-star`, and `moire-tunnel` out of `PRESETS` into `HELD_PRESETS` (68 live). When `LAVA_ON_HOLD` turns `false`, `npm run rig` will flag those three to be added back to `docs/osc.md`.
  - 2026-12-25, #2332: `scripts/rig.mjs` uses the same `PRESETS` and `LEARNABLE_SETTINGS` arrays in the `Try it` verification too, so `Try it` also rejects held looks and accepts mixer/fade faders.
