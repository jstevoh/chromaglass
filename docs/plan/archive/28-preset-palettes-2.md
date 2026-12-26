# Archive: 28. Preset palettes: the looks refreshed for what the plate does now (2026-10-10) (continued)

The closed items of [`docs/plan/28-preset-palettes-2.md`](../28-preset-palettes-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**28i-1. Retire nine**~~ (Antigravity, batch 1, **shipped** in #408; story in
  `docs/plan-shipped.md` 28i-1): nine ids through `RETIRED_PRESETS`, every check that
  named one on its replacement. What it found is **28i-6**.
- ~~**28i-5. Retire Lumia**~~ (**shipped**, this PR; story in `docs/plan-shipped.md`
  28i-5): `lumia` → `velvet-underground` through `RETIRED_PRESETS`; the lamp's Lumia
  stays. `plate` 5b counts a two-meaning id unless its line has the lamp's shape (`scripts/lookOrLamp.mjs`).
- ~~**28i-2. Give back the black, make the still ones move**~~ (batch 2) **Shipped**: all 21 reworked looks meet their gallery and film bars; Poster's `>= 30 steps/s` is open as **28i-2a** below. Story in `docs/plan-shipped.md` §28i-2 (moved 2026-10-29, 19m-2).
- ~~**28i-4. Soap Film**~~ — **Shipped with 32d**: the frame's own film draws its
  interference colours (`npm run soapplate`: 11 of 12 hue sectors on the lab's picture).

- ~~**28i-7c**~~ Velvet Underground's pools no longer drain: the look ran the default
  Turbulence (0.5), a curl-noise stir that carried the pools into a veil; it names 0 now
  (`npm run pools`: 67.2/75.5/90.9% kept over a minute → 98.3/96.7/96.0%). Story in
  `docs/plan-shipped.md` §28i-7c.
- ~~**28i-7b. Splodascope's oil is filtered by the water it displaced.**~~ (**shipped** as
  PLAN 47z-1; story in `docs/plan-shipped.md` 47z-1): a drop's light no longer passes through the
  water it pushed aside. The cobalt itself, filmed, read darker (47z-1e), so the pale water stays.

  The packs (PLAN 23; the owner's Art packs thread decides what Home keeps): Listening
  (Aurora, Oil & Water, Milk Marbling, Velvet Underground, Jellyfish Bloom, Cell Bloom,
  Clock Glass, Lava Lamp), proposed as Home's one fixed pack; Fillmore (Acid Trip,
  Fractal Dream, Classic, Poster 1969, Home Movie, Crowd Plate, Roy); Neon (Comet River,
  Solar Flare, Cyberpunk, Bass Drop, Galaxy, Stardust Collapse); Lab (Neon Coral Reef,
  Microscopic Chaos, Turing Print, Chemical Clock, Red Cabbage, Macro Bead, Lacing Run);
  Ferro & Film (Ferro Paint, Magnet Garden, Soap Film). None of the batches touches the
  gallery's grey wash (#401).

- ~~**28k-1. Film Hold and the Splodascope look**~~ (**shipped**, this PR; the story in
  `docs/plan-shipped.md` §28k). `npm run filmhold`: the look's crowd held 35 → 31 bodies in
  six seconds, the same plate without the hold 35 → 3.
- ~~**28k-5. The colours darken at the walls over time**~~ (**shipped** as PLAN 47z-1; story
  in `docs/plan-shipped.md` 47z-1): the lay handed the water's colour to each drop's rim and
  the drop's to the water; each drop's colour is now laid in its own oil.
- ~~**28l-1. The look**~~ (**shipped**, this PR): `saffron-lace`, the film at 0.3 of the
  gap dyed yellow at 0.35, on the lamp, with three thin pools (lib/plateAreas.ts): a wide
  lavender wash, cobalt with icy blue where the bass pours soap, coral where the treble
  pours oil. Lab render beside the still in the PR. Judging §112.
- ~~**28k-4. Judged on the Mac**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (`docs/judging.md` §79): the look beside the photograph at
  the app's own grid, and whether a kick (Plate Pressure) breaks a few films and no more.
- **28j-5. `audioMappings` switch at the midpoint** — **Shipped** 2026-12-18, #1746 (`docs/plan/log/2026-12/18-28j-5-mapfade.md`). on 944 of 992 pairs, so the sound
  drives the old look's settings until 0.5 and the new look's after. The numbers they
  drive are mid-blend at that moment, so a mapping that swaps can pull a setting off
  its blended value by its full depth in one tick. Crossfade the depths as 28j-1 does
  the patches, and add the same step-per-tick bar to `desk`.
  - 2026-12-18, #1746: `npm run desk` (`48/48 checks passed`), `npm run soundcords` (`all lines pass`),   `npm run musiccords` (`14 passed, 0 failed`), `npm run turntable` (`all passed`), `npm run   sanitize` (`14/14 checks passed`), `npm run panel` (`275/275 checks passed`), `npm run panelkinds`   (`21/21 panel-kind checks passed`), `npm run lint`, and `npm run sizes` all pass. A check line   for `audioMappings.rotation` crossfading in `scripts/desk.mjs` is queued in   `docs/plan/needs/28j-5-audio-mappings-desk-check.md`.
- **28i-7i, open. Ferro Paint photographs dim since its warm neighbours.** — **Shipped** 2026-12-25, #2230 (`docs/plan/log/2026-12/25-9ag-front-lit.md`). Shot for the
  webpage's grid (34a-2, `npm run landinglooks`, 1235 frames, Metal) on yellow, amber,
  coral, hot pink and magenta, the card's luminance spread over a 32 × 32 view was 13.9
  to 16.6, under `landinghero` 3's bar of 20, where the other twelve cards read 30 to 78:
  a dark red dish, the ferrofluid's black on dye too thin to light it. The grid now
  carries Magnet Garden in its place. The look wants its dye budget or its lamp looked
  at on the Mac (filmed, since its gallery still passes), not a brighter photograph.
  - 2026-12-25, #2230: Cleared by the same Ferro Paint dye brightening (`sd32` `67.4` against `20`); gallery and landing stills to be refreshed by the Mac film need.
