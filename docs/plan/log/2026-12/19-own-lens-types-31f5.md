# 31f-5: the owner's own Lens Types (`*.lenses.json`)

Ships: 31f-5

A Pro owner can now make a Lens Type of their own, keep it, load and save it as a file, and
play it like a built-in. `src/lib/lensFile.ts` is the whole of it, in the shape of
`lib/liquidFile.ts`: a `*.lenses.json` file (`"format": "chromaglass.lenses"`, version 1) holds
one or more lenses written in 31f-1's numbers (focal length, f-number, distortion, falloff,
the glass's Abbe number, iris blades, field curvature, the prism's facets and glass, tilt, the
lamp's image), never the engine's
`LensSpec`. `readLensFile` takes every lens it can, holds each number to `LENS_PROPERTIES`'
range and fills a missing one with Classic overhead's value, so an old or hand-edited file
never breaks the plate. `lensFromBuiltIn` starts a new lens from any built-in, which is what the
designer's "Start from" does.

The chosen lens travels as the `lensOwn` setting (the lens itself, encoded, at most 2048
characters), not as an id into the shelf, so a preset, a set list and a show kit carry the glass
and play it on a machine that never had the file. `lensType` is kept beside it, so clearing an
own lens brings back the built-in that was there. The engine's draw reads `ownLensSpecFor`: an
own projector lens replaces the projector's spec (the camera stays Classic), an own camera lens
the camera's.

Playing an own lens is free on every tier (a preset made on Pro must still play on Free);
making, editing and loading one are Pro through `tierGates`' maker gate (`mayMakeOwnLens`,
`ProMaker`). The pickers share one component, `LensTypeSelect` (desk, remote, phone), which lists
the built-ins then "Your lenses"; Settings' lens grid and the phone's lens sheet mount the same
`LensDesigner` (the phone passes `compact`). The keyboard's Lens Type step puts an own lens away
first, then steps the built-ins (`nextLensPick`). The shelf is `chromaglass-custom-lenses`,
carried in the show kit.

`npm run lensfile` (new, 46 checks): the file round-trips, ranges hold, missing fields fill from
Classic, every built-in starts a lens that draws as that built-in, the setting encodes under its
cap and decodes to the same spec, the Pro gate refuses Free and Home, and the pickers' value and
patch agree. `panel` 275/275, `showkit` 27/27, `desk` 48/48, `phone` 385/385.

## Found

- **31f-5a** (S, open): Pro cloud sync does not carry the lens shelf yet. `lensOwn` rides in
  settings, so a chosen lens syncs, but the shelf of kept lenses (`chromaglass-custom-lenses`,
  `lib/lensFile.ts` `CUSTOM_LENSES_KEY`) is local. Add it to the synced keys in the server lane
  (`server/`, its cloud-sync check); `useOwnLenses` already re-reads the shelf on the `storage`
  event and on `cg-own-lenses-changed`.
- **31f-5b** (XS, open): `npm run lensfile` is not in `scripts/checks.json` yet; that file is held
  by an open PR (smear). Register it (node harness, cloud shard) once that merges
  (`docs/plan/needs/31f-5b-lensfile-manifest-check.md`).
- **31f-5c** (XS, open): `src/lib/README.md` has its "Fluid physics." paragraph twice (lines 35
  and 37); the lensFile entry went into both. Drop one in a docs tidy.

## Notes

- **31f-5**: the measure named the `setting-auditor` agent; its pass is in the PR. The owner's
  eyes on the designer wait in `docs/plan/needs/31f-5-lens-designer-eyes.md`.
