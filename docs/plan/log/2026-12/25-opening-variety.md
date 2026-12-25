# 59-55: a look's opening picture varies, or stays the same

Ships: 59-55

The owner, 2026-12-24: "can we add some randomness and range into each of the intro images for
each look on the presets. You should be able to always use the same image but also have it vary
at startup so it stays fresh."

A look's opening is pools of dye at places typed into the lay. The night's seed moved only what
the lay draws by dice (the dish's angle on a look without areas, the scatter of small drops), so
the composition was the same every night.

**Opening Variety** (0 to 1, per look) sets the picture down through one smooth map of the plate,
drawn per lay from a stream of its own: a slide, a zoom, a slow bend and a swell. A look with
areas is only bent, by a quarter of its smallest area at most. The built-in looks run at 0.5;
the dial's default is 0, the lay as it was. **Same Opening** (a switch, per look) starts the
streams that decide the opening from a fixed number instead of the night's seed. Both are on the
sheet (Look, Show), the phone's look controls and the remote; the dial is on MIDI and the desks.

Measured (`npm run opening`, new, the CPU's lay, 68 looks):

- No variety: 136 lays (68 looks, two seeds) hash the same as `main`'s, and the moved blob is the
  old one to the cell over 400 blobs.
- Before, the dye that lands somewhere else between a look's unvaried lay and its lay as shipped:
  0 on every look. After: 53 of the 65 looks that lay dye on the CPU's plate move, mean 0.159 of
  their dye at the house 0.5 and 0.264 at 1.
- The dish holds 0.73 to 1.34 of the unvaried fill and its brightest point 0.68 to 1.58, at any dial.
- A look with areas: the dye round an area moves at most 0.31 of that area's radius at the full
  dial (14 looks). With one bend for all of them Jellyfish Bloom's bells left their areas, so the
  bend is sized from each look's smallest area.
- The map never folds over 300 draws (a patch keeps at least 0.26 of its area, stretch at most 1.53).
- Same Opening, through the engine's own `layPlate` and hand-over: Galaxy on seeds 5 and 6 opens
  on the same plate at the same dish angle on a cut (0.0000 of its dye elsewhere, 0.5621 with the
  switch off) and on the same picture on a fade (2.3e-8, 0.5507 off). The automation's, music's,
  hands' and chemistry's dice still differ.
- The hold lasts one look. The first version held the dice only until the next cut: Roy kept and
  then Galaxy not kept, both by fades, opened Galaxy the same on two nights (0.0000, against
  0.1873 with nothing kept before it). Now 0.5615 after a kept look by a fade, 0.5615 after one
  by a cut, 0.5621 cut to after it.
- A palette chosen, after a fade or during one, keeps the map the picture was laid through, so
  the new colours rise where the pools are; Evolve does not wander the dial.

Not measured: what a device draws from the plate, and how any opening looks on a real GPU. The
pictures (`npm run opening -- --pics <dir>`) are the CPU's dye over white.

## Found

- **59-55a** (S, Claude, open) twelve looks do not move with the dial because their dye is not
  laid through blobs: Classic, Clock Glass, Splodascope and the looks made from them (the plain
  and oil-crowd lays), Chemical Clock, Foam Cells, three of the moiré pack, Cut Gels, Broken
  Signal. Three more (Drifting Light, Spark Field, Foam Light) lay no dye on the CPU's plate.
  Send those lays through the same map (`sim/openingPicture.ts`), each with its own measure.
- **59-55b** (S, Claude, open) Same Opening keeps one fixed opening per look, not the one on the
  glass. "Keep this opening": store the seed the look was laid on with the look, which only the
  page that draws the plate knows, so the phone and a pad have to ask it.
- **59-55c** (S, Claude, open) the map moves a lay's dye and not the stirs and heat it sets beside
  it (Galaxy's spin, Lace Run's bands, Boiling Point's heat), which are written straight to
  their fields. Small against moves of a few percent; a mirror of the picture waits on it.
- **59-55d** (S, either, open) no app film of a varied opening has been judged. Film three starts
  of four looks on the MacBook Pro's app and look at them (`Need: mac`).

- **59-55e** (S, Claude, open) a back plate's own look (Go to Back Plate, the back half of a
  stack) is laid with no variety and no hold: `backDyesRef` does not carry the two settings. A
  hold there must cover that plate's streams only, since the lay's, the palette's and the
  liquids' are shared with the front.

## Notes

- **59-54**: the opening picture's picker, when it comes, sits beside these two controls
  (Settings, Look, Show).
