# Three checks for the ferrofluid looks, red on today's plate

Ships: none

29e, 29f and 9ag were each stopped for want of a check. Each now has one on `main`, with the
missing lines printed as owed (the 50r pattern). The pull request that builds an item takes its
ids out of `--owed` in `scripts/checks.json` and changes no line and no bar. An owed line that
fails in any way but today's is red, and so is one that has started to pass.

- **`npm run ferrofront`** (9ag, lab48, about 110 s) draws Ferro Paint and Magnet Garden and reads
  the dye apart from the ferrofluid. Owed: `paintlight` (dye 0.28 against 0.5), `painthue` (99% of
  the dye is warm and its hues spread 0.04; it wants at most 85% and at least 0.2) and
  `gardenlight` (ground 0.23 against 0.6). The bars sit under the photographs', whose picture
  outside the channels averages 0.60 in the two colour ones and 0.85 in the labyrinth.
  Held: colourfulness 132 against 89, the ferrofluid black at 0.002 and 0.001 against 0.1. Controls:
  bright dye round Ferro Paint's own ferrofluid passes every line, and either look drawn with no
  ferrofluid fails the black one (0.44 and 0.23).
- **`npm run ferrodroplook`** (29e, logic, node only). Owed: `look` (the preset is there, with three
  dyes, a calm magnet and cells off), `onedrop` (its pour is one body) and `follow` (the closeup
  rides the ferrofluid drop). Controls: today's ring and scatter pours both fail the one-drop line,
  and so does a splat too thin to be ferrofluid.
- **`npm run dropcontrols`** (29f, browser4, 34 s). Owed: `bead`, `light` and `size`, on the desk and on
  the phone, each a MIDI target whose turning moves the drawn drop.

Tried against rough builds in a copy: a 29f build passes all 7 lines, a camera that follows the
drop passes `follow`, and one handed `drop: null`, or a loop that never calls the finder, is red.

## Notes

- **29e**: check on `main`. The contract it reads: `src/lib/macroCamera.ts` exports
  `ferroDropAt(phase, size)`, the middle of the biggest body of ferrofluid or null, `MacroField`
  gains `drop`, and `src/engine/frame/macro.ts` hands it over. The build also adds its one-body
  shape to the list in `scripts/plate.mjs`, and a look with three chosen dyes needs `hueJourney: 0`.
- **29f**: check on `main`. Relief is `macroRelief` and size is `phaseScale`, both there and MIDI
  targets already; the light's place is a new setting, `dropLight`, 0 to 360 degrees, which replaces
  the fixed key in `phaseChem.ts`. Phone ids are `phone-drop-bead`, `phone-drop-light`, `phone-drop-size`.
- **9ag**: check on `main`. `lampGround: 1` alone makes both looks darker (whole picture 0.177 to
  0.097 and 0.170 to 0.008), so that is not the way in; lighting the dye is enough, and the
  ferrofluid stays black. Trading half the seed's reds for blues passes the hue line, which goes
  against the warm neighbours of 28i-7, so 28i-7i is answered by the same build. `spikes`, `domes`,
  `lampjudge` and `ferrolook` must hold.
