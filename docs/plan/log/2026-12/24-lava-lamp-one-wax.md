# 59-37: Lava Lamp keeps one wax, and no oil beads in the bottle

Ships: none

The first films of the rebuilt lamp in the Mac app (2026-12-24, two songs, twenty seconds each, 2560 by 1440) were
looked at frame by frame. The wax rises and falls and glows, and four things in the picture were still wrong. Two
of them were the look's own settings and are fixed here; the other two are the solver's and the lay's, below.

- **Every blob turned from red to gold in one frame.** At 19.97 s the frame's mean colour stepped 25 of 255, where
  its largest step otherwise is 21 (the kick on the bulb). The wax is drawn in the look's first dye
  (`wgsl/plate/wax.ts`), which is a colour of the palette, so when Hue Journey steps the harmony it recolours all
  of the wax at once; and the look's cord from a held chord to Hue Journey had cut the journey's three minutes to
  about eighteen seconds on a steady song. A lamp's wax is one colour for as long as the lamp is on. Hue Journey is
  0 on this look now and the cord is dropped (`presetsBeat.ts`, where Zoom Tunnel, laid from this look first, keeps
  its two cords). Filmed again on this branch, same song and seed: no step at the end, the last three frames alike,
  and the three largest steps left (20 to 21, at frames 36, 324 and 612) are the kick's and were in the first film too.
- **Dark rings all over the picture from two seconds in.** Oil Beads, at its default 0.18: hundreds of small
  dark-rimmed droplets riding the flow, which the look never set because its own bubbles are 0. A sealed bottle of
  wax has none. `beads: 0`. In the second film only a few specks are left, at 8, 12 and 16 s.

Checks: `npm run soundpatch` 11 of 11 (it was 10 of 11 on the first push of this branch: with the cord taken out
of `presets.ts` Zoom Tunnel, which copies this look's cords, was left with one fast cord), `npm run lint`,
`npm run sizes`.

## Found
- **59-37b** (L, open): the wax's edge is toothed and the wax draws out into sheets with holes on the app's
  512 grid. Thirty-six lab runs on the MacBook Pro (2026-12-24): the teeth are there in every variant of the
  phase field and their size follows `SEALED_CELLS`, the cap on the capillary force in a sealed bottle (0.5: nearly
  smooth but the blobs stretch, roundness 0.52 against 0.63; 2 and 4: gear teeth, 0.55 and 0.35). The cap is in
  cells a step, so at 512 it cuts the force twice as hard as at 256 (roundness 0.43 against 0.63 on four small
  bodies, 0.25 against 0.36 on the look's own lay). Roundness fell from 0.723 to 0.562 at 53-16 (#1808), which is
  why `lavaround` has been red since (need 42a-10e). In work: the pull laid at the solve's faces, uncapped, as the
  open plate has it (27f-9s), with the bottle's rim closed.
- **59-37c** (S, open): about twelve seconds in, a wide picture is nearly empty: the bodies laid warm have sunk
  and the pool's first bulb is not up yet, and the pool lies under the band a wide picture shows (0.22 to 0.78
  of the plate's height). To be set once 59-37b has settled how the wax moves.
- **59-37d** (S, open): Zoom Tunnel is laid over the lamp as it was before 59-37: Sound Drive 0.35, the mids'
  stir and the drums' pours in a sealed bottle, Oil Beads and Hue Journey at their defaults, no Wax Glow. Not
  filmed. Either lay it from the lamp as it now is or give it another liquid.
- **59-42b** (M, open): Pop Mandala and Bead Mandala still fail in the app at 512 (Pop is fog by 6 to 8 s, Bead
  fine grain by 4 to 8 s), and it is their liquids, not the music: Bead filmed with every hand off (no Evolve,
  rock, vibration, squeeze, Sound Drive or cords) still turns to grain, and both filmed on 53-16a's branch
  (#2080) hold their pattern for the whole twenty seconds. Film two takes of each again when 53-16a is merged.

## Notes
- **59-37**: stills drawn in the cloud with a made-up band were read as proof that the mandalas held; the app's
  films of the same commit showed they did not. A look is judged on the app's film.
