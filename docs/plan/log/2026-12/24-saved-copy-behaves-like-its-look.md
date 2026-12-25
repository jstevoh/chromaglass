# 59-53: a saved copy opens and behaves like the look it was saved from

Ships: 59-53

The owner asked whether every part of how we build looks is available to users, then that users
"should be able to access everything for building their looks", and of saved copies shown beside
their originals, why everything saved looked blurry.

A saved look kept all its dials and lost everything the code keys by a built-in's id: the picture
it opens on, the dye level that picture is held at, the ferrofluid's pour, the lay's dice,
Chemical Garden's pump, the melody's line and a stack's back look. A copy has an id of its own,
so it opened on five wide soft pools (the blur). Only the dish's areas came along, because
`fromPreset` was read for those.

Now everything keyed that way reads the id through `lookOrigin` (src/lib/lookOrigin.ts), and the
origin travels with the look's dyes to the engines that hold no list of saved looks: the plate's
worker, the Mac helper's engine, Preview's copy and the projector window. The projector window
had been laying a saved look as a bare id, without its dyes, pour styles or liquids either.

Measured by `npm run savedcopy`, on the CPU's lay: the copy's plate and dye level match the
original's on 69 of 69 looks. The same copy with no origin lays other cells on 58 and holds
another level on the other 11. A device's frames were not compared.

`scripts/backplate.mjs` reads three lines of `useLookFades.ts` that changed shape; its patterns
follow them and ask the same of them.

## Found

- **59-53** (M, Claude, shipped here) a saved copy of a built-in opens and behaves like it.
- **59-54** (M, Claude, open) no control for a look's dyes, pour styles, liquids, paper colours,
  dish areas or opening picture, so a look cannot be built from a blank plate. Pickers for each.
- **59-55** (M, Claude, open) the owner: each look's opening picture should be able to stay the
  same every time, or vary at startup so it stays fresh. A switch per look, and a range.
