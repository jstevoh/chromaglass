# Archive: 59. Amazing visuals: an eval to climb (asked 2026-12-22)

The closed items of [`docs/plan/59-amazing-visuals.md`](../59-amazing-visuals.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**59-1**~~ done 2026-12-22: 40% against the bar, lost on movement every time. Round one, the baseline: eight of our best looks
  and films, two takes each, silent, against the first bar (real shows and macro paint films).
  Gives the first real bar win rate, the wow rate and what the bar wins on.
- **59-2** — **Shipped** 2026-12-22, #1981 (`docs/plan/log/2026-12/22-59-2-round-two.md`). (M, Claude) Round two, the first climb: Soap Film, the look nearest the bar, in four to
  eight versions aimed at movement, one of them wild.
  - 2026-12-22, #1985: Round two is judged: the version with Plate Rock and Slosh won every pair it was in.   Round three starts from it.
- ~~**59-5**~~ dropped 2026-12-22 by the owner, whose own eye is the judge: a round of strangers.

- **59-6** — **Shipped** 2026-12-22, #1985 (`docs/plan/log/2026-12/22-soap-film-rims.md`). (S, open): bubble rims that blink light and dark in Soap Film, named as distracting in
  three of the owner's notes on round two. Find the cause, and whether the live look does it too.

- **59-9** — **Shipped** 2026-12-22, #1990 (`docs/plan/log/2026-12/22-grooved-glass.md`). (L, open): liquid running through fine channels, as in macro paint films. The owner:
  "awesome. Can we build that?" First what it would take in the solver.
- **59-7** — **Shipped** 2026-12-23, #1996 (`docs/plan/log/2026-12/23-59-7-round-three.md`). (M, open): round three, from slosh: layers at different depths that move in their own
  ways, texture that shows, and waves that speed up and slow down, against the same wide shows.
  - 2026-12-23, #1996: on round two's 28 clips the winner had finer detail in 10 of 13 pairs against real shows   and in 7 of 10 between our versions with the live look left out (9 of 20 with it in). Our wide   versions read 0.27 to 0.41 on fineness, the real shows 0.38 to 0.63. Found after the picks, so   round three tested it with one grainier version, all else the same: level in all 4 pairs, no lead. `npm run jittermarks` (e) planted its gap at the take's first frame, which 0.9.0 no longer lists (reelreader R-196), so the line read 0 where it needs 1. It now plants the gap at 0.1 s, inside the first quarter second this repository leaves out (read 1, kept 0), and checks the first frame's own gap beside it.

- **59-19b** — **Shipped** 2026-12-23, #2029 (`docs/plan/log/2026-12/23-59-19b-analogue-video.md`). (M, open): analogue video, the other 42 films: scan lines, bands, smears, lost hold.

- **59-19g** — **Shipped** 2026-12-23, #2048 (`docs/plan/log/2026-12/23-59-19g-analogue-only.md`). (S, done): the seven video looks held to the owner's rule: physical objects, or cameras and machines as
  analogue as they can be.

- **59-24** — **Shipped** 2026-12-23, #2035 (`docs/plan/log/2026-12/23-59-24-appfilm.md`). (S, shipped here): `scripts/appfilm.mjs`, and docs/filming.md says when to use it.

- **59-24a** — **Shipped** 2026-12-23, #2035 (`docs/plan/log/2026-12/23-59-24-appfilm.md`). (S, shipped here): Song films and streams from the Mac app carry a sound header players can read.

- **59-20** — **Shipped** 2026-12-23, #2025 (`docs/plan/log/2026-12/23-59-20-gels-and-slit-scan.md`). (L, open): drawn shapes. Flat shapes in motion, each played by a part of the music; laser
  lines; a tunnel that speeds up with a build. 51 of the collected films.
  - 2026-12-23, #2035: the owner, 2026-12-23: no lasers; only physical objects and camera effects, as analogue   as possible. The laser part is dropped, and shapes and tunnels are built as physical things.

- **59-13** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-oil-kept-on-uneven-glass.md`). (S, shipped here): oil on the grooved glass loses volume wherever a pass hands it between
  a deep cell and a shallow one.

- **59-22** — **Shipped** 2026-12-23, #2019 (`docs/plan/log/2026-12/23-soap-film-two-glasses.md`). (S, shipped here): the version of Soap Film that won round three becomes the look.
- **59-38c** — **Shipped** 2026-12-24, #2124 (`docs/plan/log/2026-12/24-59-38c-saffron-beat.md`). (M, open): Saffron Lace's beat. Its hands all act in its small soap pool, and a wide
  press (depth 0.5 and up at 0.8 of the plate) wipes the lace to flat yellow, so the answer is not
  the clap's palm made wider. What its hits change now is 24 to 29% a slide: new dye landing, not
  liquid moving. Eighteen ways are listed to film on the MacBook Pro (soft and small kick palms in
  place of the bass's, Beat Squeeze, the kick on the glass, Plate Rock, Sound Drive). The kind and
  cut looks laid over Saffron Lace take whatever it gets.

- **59-19c** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-59-19c-trap-tiller.md`). (S, open): a Trap button and the phone pad as the camera's tiller (docs/filters-plan.md E1).

- **59-20e** — **Shipped** 2026-12-25, #2156 (`docs/plan/log/2026-12/25-59-20e-gelslens.md`). (S, open): the gels go on after the Camera setting's lens, so its blur, bloom and grain
  miss the cut edges. No look here sets Camera. Laying them on the plate's own scene, before
  `cam.draw`, would put them under the same glass as the liquid.
  - 2026-12-25, #2156: `npm run gelslens`: `5/15` failing on `main` (unit bug on Classic `camOut` threshold corrected before the final pass), `16/16` passing after the fix; `npm run cutgels`: `20/20` passing; `npm run wgsl`: `373 shaders` checked.
  - 2026-12-25, #2156: `scripts/lab-entry.ts` still calls `post.gels` after `camera.draw` for lab renders (untouched because existing check scripts were left unchanged); no existing check sets both `camera` and `cutGels`.
  - 2026-12-25, #2156: `npm run gelslens` is not yet registered in `scripts/checks.json`.

- **59-20f** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-59-20f-film-checkerboard.md`). (M, open): Poster, 1969 has the solver's own checkerboard in it. Filmed bare in the
  Mac app, round patches of the plate flip light and dark on every cell (512 grid, 7.5 px a cell at
  2,560 wide), 46 to 72 levels of 255 over 20 to 37% of the picture at 1, 5, 12 and 18 s, and Gel
  Tiles, laid over it, shows 8 to 14. Cut Gels and Black Card read 1. The plate is a thin gap,
  where the grid filter does not run because `npm run gridnull` and section 7 of `npm run grating`
  found nothing for it to do (`fluid/constants.ts`, GRID_DAMP); neither asks a look with pours
  driven by the drums.

- **59-19h** — **Shipped** 2026-12-24, #2092 (`docs/plan/log/2026-12/24-59-19h-loop-flicker.md`). (S, done): a loop with a delay of two steps or more was that many loops shown in turn; Screen Maze
  flickered thirty times a second. The camera tube's lag ties each step to the last, and the screen is read a
  step nearer so a trip still takes Loop Delay. The lag smears what the camera carries along, which combed Screen
  Maze into stripes, so the look's camera now zooms 1.005 a trip and turns 0.1°, with Loop Key 0.65 and Loop Hue
  1°.

- **59-19l** — **Shipped** 2026-12-24, #2138 (`docs/plan/log/2026-12/24-59-19l-maze-starved.md`). (S, done): Screen Maze over its liquid was dots and dashes, because the loop camera's automatic gain
  closes down on the liquid and the look ran under unity. Loop Gain 1.5 and Loop Key 0.75; `npm run videoloop`
  now reads the look beside a liquid that stays lit.

- **59-19o** — **Shipped** 2026-12-24, #2143 (`docs/plan/log/2026-12/24-59-19o-loop-edge-relief-smooth.md`). (S, done): Loop Edge, a round soft edge to the loop's screen, off at 0.

- **59-19p** — **Shipped** 2026-12-24, #2143 (`docs/plan/log/2026-12/24-59-19o-loop-edge-relief-smooth.md`). (S, done): Relief Smooth, Scan Relief's lift averaged along the line, off at 0.

- **59-33** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-59-33-lookstills-dawn.md`). (S, open): `npm run lookstills` cannot draw in a cloud session: Chromium's GPU process
  crashes at the plate's draw. The same entry under Dawn in Node (`webgpu` 0.6.2, `mesa-vulkan-drivers`,
  an unlimited stack) draws every look, about 40 s the first time and less after. Give the script that way.
  - 2026-12-24, #2097: Tested end to end on macOS (`apple metal-3` + `cwebp`); the Linux `ulimit -s unlimited`   re-exec and Mesa software Vulkan path should be exercised in a cloud session when next redrawing   stills.

- **59-14** — **Shipped** 2026-12-24, #2157 (`docs/plan/log/2026-12/24-59-14-oilpack.md`). (S, open): the oil packs past full in the channels, up to 1.9 of a column at 128² after
  150 steps (1.7 before this change). Its volume is right but it stands where it cannot fit, so its
  colour reads thicker there than it should. The edge's pull on the channels' sides goes on pushing
  faster than the relaxation spreads. May be the same thing as 59-12's crosshatch.
  - 2026-12-24, #2157: `mixAdvectSub` alone (`-ch-phase-relax`) with FCG(1) + 4 cycles also held `maxC` at   1.00002 (128²) and 1.00125 (512², peak 1.00308).

- **59-57** — **Shipped** 2026-12-24, #2127 (`docs/plan/log/2026-12/24-59-57-closest-viewers.md`). (M, done): Closest Viewers, a room setting in three steps, scales the beat's whole-glass press, a wide
  rhythm-sheet dent, Frame Sway and the dish's motors by the nearest seat's distance over two picture-widths.
  Far is today's show. `npm run viewers`.
  - 2026-12-24, #2127: the brief for this piece asked for presses "shallower and smaller". The whole-glass press is made   smaller only: shallower as well would shrink it twice, and the ring line shows the footprint alone already gives   the far seat's angle. Only the one-radius sheet dent, whose width is the sheet's own stiffness and cannot be   scaled, is made shallower.
- **59-37b** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-59-37b-lamp-bottle.md`). (L, open): the wax's edge is toothed and the wax draws out into sheets with holes on the app's
  512 grid. Thirty-six lab runs on the MacBook Pro (2026-12-24): the teeth are there in every variant of the
  phase field and their size follows `SEALED_CELLS`, the cap on the capillary force in a sealed bottle (0.5: nearly
  smooth but the blobs stretch, roundness 0.52 against 0.63; 2 and 4: gear teeth, 0.55 and 0.35). The cap is in
  cells a step, so at 512 it cuts the force twice as hard as at 256 (roundness 0.43 against 0.63 on four small
  bodies, 0.25 against 0.36 on the look's own lay). Roundness fell from 0.723 to 0.562 at 53-16 (#1808), which is
  why `lavaround` has been red since (need 42a-10e). In work: the pull laid at the solve's faces, uncapped, as the
  open plate has it (27f-9s), with the bottle's rim closed.

- **59-40** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-59-40-bassdrop2.md`). (S, open): Bass Drop on two plates ("another plate"), as Soap Film now is (59-22).
  - 2026-12-25, #2332: `scripts/phonePatches.mjs:37` pins Bass Drop at 16 cords; adding the two `layer: 1` cords brings Bass Drop to 18. Left unchanged per the repo's check rule (`check move owed` recorded in the PR).
  - 2026-12-25, #2332: `npm run rig`'s browser portion waited on the Mac deploy hold (run `51714868762`, `open` shard), and `npm run phone` was not run against the same hold; `docs/osc.md` preset check and the Node suites all passed.
  - 2026-12-25, #2332: Not filmed; visual verification of Bass Drop's two-plate blend (`lighter`) on a real GPU remains for the next viewing.

- **59-19i** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-59-19i-wow-looks-take-dials.md`). (S, open): what else the films of 2026-12-23 show. Howlround's middle fills with a flat disc covered
  in dots after about eight seconds; Mirror Loop shows the straight edges of the mirrored screen; Scan Relief's
  lines turn rough where the liquid is fine-grained. Each to be fixed, filmed again on the MacBook Pro and looked
  at, Screen Maze with them now that its loop is one picture.
  - 2026-12-24, #2138: Mirror Loop's straight screen edges and Scan Relief's rough lines are still open; each waits on a   before and after film for the owner, since both looks were rated a wow as they are.
  - 2026-12-24, #2143: the cures are dials now. What is left is the owner's yes: Mirror Loop with Loop Edge 0.6 and Scan   Relief with Relief Smooth up, each filmed in the Mac app on the MacBook Pro beside the look as it is   (`docs/plan/needs/59-19i-wow-looks-films.md`).
  - 2026-12-24, #2332: Mirror Loop's straight screen edges and Scan Relief's rough lines are still open; each waits on a   before and after film for the owner, since both looks were rated a wow as they are.
  - 2026-12-24, #2332: the cures are dials now. What is left is the owner's yes: Mirror Loop with Loop Edge 0.6 and Scan   Relief with Relief Smooth up, each filmed in the Mac app on the MacBook Pro beside the look as it is   (`docs/plan/needs/59-19i-wow-looks-films.md`).

- **59-48** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-59-48-lumia-speed.md`). (S, open): Drifting Light would be used "with changes": "It doesn't change much", and
  against False Colour on a living room TV it "has potential but needs to be a little more dynamic
  and have a little more drift". The two takes filmed for the round barely move and look alike.
  - 2026-12-24, #2097: Drifting Light was shown for a living room TV and a gallery. With the television set   aside it is judged for the gallery, to slow and quiet music, and comes after the looks for a club   and a stage.
  - 2026-12-24, #2332: Drifting Light was shown for a living room TV and a gallery. With the television set   aside it is judged for the gallery, to slow and quiet music, and comes after the looks for a club   and a stage.

- **59-51** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-59-46-slit-looks-on-the-beat.md`). (M, open): a look that puts Black Card's liquid under Cut Gels' colours. The owner, on
  that pair (A Cut Gels, B Black Card): "I like the liquid in B, but A has better overall colors. It
  would be cool to combine the two".
  - 2026-12-24, #2147: Black Card's liquid is now the rainbow film, which is nearer what the owner asked   for there (Cut Gels' colours with Black Card's liquid) and does not answer it.
  - 2026-12-24, #2332: Black Card's liquid is now the rainbow film, which is nearer what the owner asked   for there (Cut Gels' colours with Black Card's liquid) and does not answer it.

- **59-57b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-59-57bc-soften-hand-rock-bass.md`). (S, open, the owner's call): a hand's own Press and flick on the dish are not softened: the player
  sees what the hand does and chose it. If a hand-pressed whole glass jars a near audience too, the Press tool's
  largest size takes the same rule.

- **59-57c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-59-57bc-soften-hand-rock-bass.md`). (S, open): Plate Rock (`kickRock`) and Bass Press are not softened. Plate Rock tilts the liquid, it
  does not move the frame, and the slosh it makes is whole-picture flow; measure its change of picture per kick as
  `viewers` does the press and scale it if it reads like the press's.

- **59-53** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-saved-copy-behaves-like-its-look.md`). (M, Claude, shipped here) a saved copy of a built-in opens and behaves like it.

- **59-54** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-look-build-pickers.md`). (M, Claude, open) no control for a look's dyes, pour styles, liquids, paper colours,
  dish areas or opening picture, so a look cannot be built from a blank plate. Pickers for each.
  - 2026-12-25, #2332: the opening picture's picker, when it comes, sits beside these two controls   (Settings, Look, Show).

- **59-55** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-opening-variety.md`). (M, Claude, open) the owner: each look's opening picture should be able to stay the
  same every time, or vary at startup so it stays fresh. A switch per look, and a range.

- **59-57g** — **Shipped** 2026-12-25, #2345 (`docs/plan/log/2026-12/25-59-57gij-held-tilt-share.md`). (S, open): a hand's tilt of the plate (the phone's tilt and the Tilt knobs, `stepHandTilt` and
  `tipPlate` in `engine/frame/stepDish.ts`) is not softened: its held slope joins Plate Rock's swing in
  `plateSin(hold, swing)` unscaled. It is a slow slide of the whole picture that the player holds. Measure a
  held tilt's slide as `viewers` does the rock's and decide whether it takes the share.

- **59-57i** — **Shipped** 2026-12-25, #2345 (`docs/plan/log/2026-12/25-59-57gij-held-tilt-share.md`). (S, open): `scripts/lookstills-entry.ts` keeps its own copy of the frame's Bass Press and Plate
  Rock lines with no share. Stills are taken at Far, so they are right today; a still asked for at Middle or
  Close would show Far's. Point it at the frame's own lines or hand it the share.

- **59-57j** — **Shipped** 2026-12-25, #2345 (`docs/plan/log/2026-12/25-59-57gij-held-tilt-share.md`). (S, open): in the lab a hand's Press laid for nine steps and then not laid leaves 0.771 of the
  picture changed after twenty more steps (0.807 while held) and the gap it closed still mostly closed (67.3 of
  71.4), where the kick's and the bass's hand give the gap wholly back. The lab's replay stops laying; it does
  not run the app's own lift. Whether the app's glass comes back as slowly after a hand lifts is
  `npm run heldpress`'s question; read it there before calling it a fault.
- **59-19j** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-59-19j-appfilm-flicker.md`). (S, open): `npm run appfilm` judges a film by one frame at 70%, so a film that alternates passes. Read
  a run of frames in every film (the next frame against the ones after, as `npm run videoloop` does) and call a
  picture that comes back a bad film.
  - 2026-12-25, #2467: the gate has not yet judged a real take. The next `npm run appfilm` on the MacBook Pro   does that by itself; a look that strobes on purpose would fail it, and none has been filmed yet.

- **59-47** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-59-47-lace-mandala-middle.md`). (S, open): Lace Mandala lost clearly twice in round five, to Iron Mandala ("B reacts to
  the music better") and in the gallery to Scan Relief ("kinda boring and not reactive to the
  music"). Give it what Iron Mandala does to the song, or leave the kind to Iron Mandala.
  - 2026-12-24, #2124: Lace Mandala ("not reactive to the music") does not get its answer from this; it is   as it was.
  - 2026-12-24, #2332: Lace Mandala ("not reactive to the music") does not get its answer from this; it is   as it was.
  - 2026-12-25, #2332: why Lace Mandala does not answer the song, read off the look as laid. Every hand the music has   on it acts in Saffron Lace's soap pool (the kick's palm, `area` 1), which lies left of the dish's middle, at   about 190° from the mirror's axis. An eight-way mirror shows one 22.5° slice of the dish, starting on the   right over the lavender wash, and the rig turns once in 167 s: the slice reaches the soap pool about 75 s   in. Both of the round's films are that lavender star for their whole 20 s, with the music pressing a place   the mirror is not looking at (reelreader's `hits` read of the round's film: faint, 0.03% of the light). Iron   Mandala answers because Ferro Paint's magnet and press are at the dish's middle, which every slice holds.   Eight ways were filmed in the Mac app to the round's steady song (33 hits; `npm run beatlock`, the picture   carried after a hit over before, and reelreader's read of the picture on the sound's hits): as it is 1.12x   and faint (0.04% of the light), the round's own film 1.13x; the soap pool on the mirror's axis 1.28x at its   own width and 1.88x at a reach of 0.15 (72% of it a slide, strong, 0.47%); a palm at the middle with the dish   as it is 2.11x (strong, 0.88%) but soft in the middle after 14 s; soap dropped at the middle on the kick, Kick   Bloom back at 0.3, or the house look's pours all grow a dark green blob at the middle. The owner picked the   pool on the axis at the wider reach (2026-12-25). It is not written here: laid that way the soap pool   overlaps the lavender wash and the coral (`npm run plate` is red: 0.21 apart where 1.2 times the radii is   0.37), which the trial build did not run. The pools are moved apart and filmed once more before the look   changes, in its own PR.
  - 2026-12-24, #2467: Lace Mandala ("not reactive to the music") does not get its answer from this; it is   as it was.
  - 2026-12-25, #2467: why Lace Mandala does not answer the song, read off the look as laid. Every hand the music has   on it acts in Saffron Lace's soap pool (the kick's palm, `area` 1), which lies left of the dish's middle, at   about 190° from the mirror's axis. An eight-way mirror shows one 22.5° slice of the dish, starting on the   right over the lavender wash, and the rig turns once in 167 s: the slice reaches the soap pool about 75 s   in. Both of the round's films are that lavender star for their whole 20 s, with the music pressing a place   the mirror is not looking at (reelreader's `hits` read of the round's film: faint, 0.03% of the light). Iron   Mandala answers because Ferro Paint's magnet and press are at the dish's middle, which every slice holds.   Eight ways were filmed in the Mac app to the round's steady song (33 hits; `npm run beatlock`, the picture   carried after a hit over before, and reelreader's read of the picture on the sound's hits): as it is 1.12x   and faint (0.04% of the light), the round's own film 1.13x; the soap pool on the mirror's axis 1.28x at its   own width and 1.88x at a reach of 0.15 (72% of it a slide, strong, 0.47%); a palm at the middle with the dish   as it is 2.11x (strong, 0.88%) but soft in the middle after 14 s; soap dropped at the middle on the kick, Kick   Bloom back at 0.3, or the house look's pours all grow a dark green blob at the middle. The owner picked the   pool on the axis at the wider reach (2026-12-25). It is not written here: laid that way the soap pool   overlaps the lavender wash and the coral (`npm run plate` is red: 0.21 apart where 1.2 times the radii is   0.37), which the trial build did not run. The pools are moved apart and filmed once more before the look   changes, in its own PR.
  - 2026-12-26, #2467: on round five's take, before the fixes since, Lace Mandala answers a steady beat after 29 of   40 hits but with 0.03% of its light, where Iron Mandala, which the owner said reacts better, moves   1.6%. A new take to the same song has to beat that.

- **59-45** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-59-45-appfilm-light-frames.md`). (S, open): `npm run appfilm` calls a film black from one frame at 70% of it. Fractal Dream,
  a dark look that works, failed there (brightest 38, the bar 40). Judge several frames of the film.
  - 2026-12-26, #2467: no real Fractal Dream take has been judged by the new gate yet; the next `npm run appfilm` run does it.

- **59-57s** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-59-57s-kick-dose-spot.md`). (S, shipped here). Every kick's dose of clear liquid lands on one spot at the middle of the
  hand's reach.

- **59-60** — **Shipped** 2026-12-26, #2370 (`docs/plan/log/2026-12/26-59-60-spiral-galaxy.md`). (M, open): Galaxy made again, so it reads as a galaxy and answers the kick and the clap.

- **59-57k** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-lava-pop-kick-jump.md`). The frame after each kick in Lava Pop jumps, at every step of Closest Viewers. Median change
  from the frame before, in percent, over 31 kicks, from one frame before the kick to three after:
  Far 2.48, 3.35, **6.15**, 3.79, 3.18; Middle 0.59, 0.92, **2.04**, 1.23, 0.95; Close 0.23, 0.40, **0.93**,
  0.62, 0.40. So Close makes it 6.6 times smaller but does not remove it: it still stands 1.5 to 2.3 times
  above the frames beside it. The pools are pushed outward whole by 2 to 3 pixels. Nine more takes, each
  with one thing off, found the cause: the kick's own press cord (`kickHit > areaPress`, `kickSqueeze` in
  `src/lib/musicCords.ts`). With Beat Squeeze at 0 the jump is 2.82; with the kick's pours pulled as well it
  is still 2.47; with the kick's press pulled instead it is 0.45, level with its neighbours. The cord's palm
  comes down in 0.02 s, which at 60 frames a second puts 83% of the whole stroke in the first frame, and a
  squeezed film flows out as fast as its gap closes, so the flow lands in that frame too. Suggested fix, not
  made here: `PRESS_ATTACK_S` 0.02 to 0.05, which spreads the stroke over three equal frames (0.33 each, read
  on the real gate) and is still inside what `npm run musiccords` pins. It moves seven looks, at Far as well,
  and those looks were given this cord because it reads as more on the beat, so it wants a check that is red
  first, a film before and after, and the beat lock of the seven looks read again. Start it after PR 2399,
  which is in the same files. Not filmed: the kick's press pulled with Beat Squeeze left at its normal 1.
  - 2026-12-26, #2467: read with `npx reelreader bubbles`, Lava Pop before this fix throws its bodies 1.8 to 2.0 times a second at 33 to 37% of the width a second; real clips 0 to 0.3 times. Its film should be read the same way.
  - 2026-12-26, #2467: changed the press cord's attack on the same day. It does not touch this fault: the new   check is red on the old solver with that change in.
  - 2026-12-26, #2467: filmed, and closed by this reading. The kick's frame went from 1.72 times its neighbours   to 1.27, better than the 1.35 estimated.

- **59-57m** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-glass-wound-shut.md`). (shipped here). A white disc of bare glass opens in Lava Pop and never closes: the
  kick's glass, pressed together with the bass's palm, wound the plate shut.
  - 2026-12-26, #2467: confirmed on the film, as above.
