# 59. Amazing visuals: an eval to climb (asked 2026-12-22)

*Asked 2026-12-22: "Right now we are trying to make sure things don't suck with our auto launch
checks. But, I want to start getting better at hill climbing on 'amazing' visuals. I want people
to watch the visuals and think they are the best … things they've seen." The process, the goals
and every round's result are in [`docs/amazing.md`](../amazing.md); this section holds only the
open work. The tool is reelreader's `duel` (0.5.0, its R-270), run as `npm run duel`.*

- **59-3** (S, Claude) The looks that open the launch show (54r-0b, 2027-01-19) at level 1: 50% or
  more against the real shows in the bar.
  - 2026-12-24, #2097: the first figure for looks of different kinds against real shows of their own kind is   44% (24% to 68%), six looks once each: Clock Glass and Soapy Mess won, Poster, 1969 was level,   Ferro Paint, Macro Bead and Soap Film lost. Level 1 needs each of the looks that open the show to   meet three or more real clips of its kind.
- **59-4** (S, the owner) The bar itself: the films that made the owner say wow, five or six
  named. The first bar is a guess made of real shows they marked 3 and 4 and macro films in the
  same vein.
- **59-8** (M, open): an old analog video look (VHS: soft colour that bleeds sideways, line noise,
  tracking), beside the film looks. The owner liked it on a 1969 show's transfer. Film looks put
  over a clean picture lost more than they won the same day, so it goes through a duel, at a low
  strength, before any look wears it.

- **59-10** (S, open): no look wears Grooved Glass yet. Film a close-up look on it and put it
  through a duel against macro films before one ships.

- **59-11** (S, open): the pattern is one size and one way up. A width and a turn for the channels,
  if the first look on it asks for them.

- **59-12** (S, open): with oil on a grooved plate a faint one-cell crosshatch shows in the dye at
  256² in the lab (not seen without oil). See whether the app shows it at its own size before a
  look with oil wears the grooves; the meniscus's pull at the channels' edges is the suspect.
  - 2026-12-24, #2157: may benefit from checking whether the 256² crosshatch was the same diverging thin   solve on grooved glass; not measured in the app here.

- **59-37** (L, open): Lava Lamp, "pretty terrible", lost to Night Sea on colour and movement. The
  film also shows a grid-shaped speckle round the small drops, a little of it at the app's own grid
  of 512 and more at 768 and 1024, where the big blobs break into small ones too: the wax does not
  hold together the same way on a finer grid.
  - 2026-12-24, #2085: stills drawn in the cloud with a made-up band were read as proof that the mandalas held; the app's   films of the same commit showed they did not. A look is judged on the app's film.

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

- **59-38** (M, open): looks that move more on the beat, and on the clap as well as the kick. Asked of
  the Galaxy and Stardust Collapse pair and of Saffron Lace.
  - 2026-12-24, #2097: in five of the nine decided pairs of our own looks to a song, the owner ticked "fits   the music" or wrote about it. Slit Tunnel, Lace Mandala and Drifting Light are the looks named as   not answering it; Iron Mandala (twice), Worn Tape, Ferro Paint and Scan Relief won on it.
  - 2026-12-24, #2100: on the build after #2054 Galaxy's middle is black where the rated film had a dotted   disc, in the before and the after alike; the thread that owns #2054 has it.
  - 2026-12-24, #2124: nobody has judged this film by eye at playing speed.

- **59-38a** (S, shipped here): Galaxy and Stardust Collapse carry a palm on the clap.

- **59-38b** (S, shipped here): Press cords on one spot add their pushes.

- **59-38d** (M, open): the palm on the clap for the other looks. Forty-two films are listed (21
  looks, each without and with it) to say which looks it suits; a look gets it only where its
  film shows the clap and the look is still itself.

- **59-38e** (S, open): a palm deeper than 0.6 needs a dial of its own, as Kick Bloom is for the
  bloom, because a look's own cord may not pass 0.6 (`npm run desk`). Films at depth 1 and 2 and
  at twice the width are listed, to see whether a dial is worth making.

- **59-38f** (S, open): Howlround and Scan Relief with the palm, filmed, to say whether either
  should take it (Howlround in place of one of its three fast cords).

- **59-39** (M, open): Moiré Garden's liquid is washed out beneath the moiré, and the look does little.

- **59-40** (S, open): Bass Drop on two plates ("another plate"), as Soap Film now is (59-22).

- **59-41** (M, open): simple looks need something to look into. Chemical Garden asks for extreme
  detail and shapes to focus on; Foam Light is "a little visually boring".

- **59-19d** (M, open): two coupled loops, each filming the other (docs/filters-plan.md E1c).

- **59-19e** (S, open): what the loop costs a frame on a real GPU (`docs/plan/needs/59-19a-video-feedback-ms.md`).
  - 2026-12-23, #2023: The three menu stills are the loop's real shaders over frames of the house looks' own takes, not `npm run   lookstills`, which the software renderer could not finish; made again on the Mac with 59-19e's reading.
  - 2026-12-23, #2097: The three menu stills are the loop's real shaders over frames of the house looks' own takes, not `npm run   lookstills`, which the software renderer could not finish; made again on the Mac with 59-19e's reading.
  - 2026-12-24, #2092: the lag is one more read of the ring a pixel, fourteen in all and 27 with the half mirror; the   reading on a real GPU is still owed.

- **59-19f** (S, open): what the four machines cost a frame on a real GPU, read with 59-19e.
  - 2026-12-23, #2029: All seven menu stills (these four and 59-19a's three, which shipped as stand-ins) are the looks' own,   drawn by `lookstills-entry.ts` in Node on a software GPU. The loop's ninety trips film one drawn plate instead of   drawing it ninety times, which took a still from over 200 s without a picture to between 95 and 273 s.
  - 2026-12-23, #2097: All seven menu stills (these four and 59-19a's three, which shipped as stand-ins) are the looks' own,   drawn by `lookstills-entry.ts` in Node on a software GPU. The loop's ninety trips film one drawn plate instead of   drawing it ninety times, which took a still from over 200 s without a picture to between 95 and 273 s.

- **59-20a** (S, open): a projector given one plate alone (`plateSources.ts`) shows neither. A
  source of its own would let a rig throw the gels from one projector and the liquid from another.

- **59-20b** (S, open): the slit-scan film follows the song's level. It could follow the build
  itself (`songShape.ts`'s tension), once a cord can read it.
  - 2026-12-24, #2097: the owner's words on Slit Tunnel in the club: "A isn't reactive to the music".

- **59-20c** (M, open): a piece of the performer's own: an SVG or a word cut from the gel or the card.

- **59-20d** (S, open): `npm run cutgels` proves the chain, not that the app calls it
  (`engine/frame/draw.ts`). A Mac check that opens Cut Gels in the app, reads the wall at dimmer 1
  and 0 and sees the pieces move would.

- **59-20g** (M, open): a thin bright streak on the near wall still beads, once a frame. Filmed again
  with this fix the wall is 0.07 to 0.09 uneven from row to row where it was 0.42 to 1.15, and what is
  left is sideways: a streak that moved further than its own width between two pictures is two
  streaks laid over each other. Reading one whole frame of film at a pixel (six rows at the speed a
  loud part drives it to) was tried and changed nothing to see. What would close it is following the
  liquid along the slit: matching the last line to this one, a place at a time, and carrying each
  row's sample by how far along it came.

- **59-15** (M, open): round four is the map, not another Soap Film. The owner, after round three:
  the rounds assumed a single type of show visual, and what is wanted is the building blocks for
  different types that fit different music and venues. Two looks with music for each of nine kinds
  of visual, in pairs within a kind (which is better?) and between kinds (which would you play to this
  song in this room?), scored apart; the owner also taps the music and rooms each one suits. A pairing with fewer than
  three kinds is a gap (`docs/amazing.md`, "Range first").
  - 2026-12-23, #2062: 5 of its 20 questions, those to a live band's song, are still to be filmed and judged.
  - 2026-12-23, #2097: 5 of its 20 questions, those to a live band's song, are still to be filmed and judged.
  - 2026-12-24, #2098: moving Soap Film into `src/presetsSoap.ts` left `npm run rig` red on main. Its line   'docs/osc.md: its presets are the app's built-in presets, every one and no other' read   `src/presets.ts` alone, so it counted 32 presets and called the page's `soap-film`, which is   right, a name the app does not have. The check runs on main only (the browser group), so no   pull request saw it; this one found it running the checks its own diff reaches. The line now   follows each sibling `presets…` file that `src/presets.ts` imports a constant from and lists   in `PRESETS`, whether the import brings one name or several. That turned up two more: the   foam looks (`FOAM_CELLS` and `FOAM_LIGHT`, `src/presetsFoam.ts`) were in the app and not on   the page, and the line had never seen them, so `docs/osc.md` now names `foam-cells` and   `foam-light`. Before: 'FAIL … 32 in src/presets.ts (32 ids in the file); not on the page:   none; not in the app: soap-film', 39 of 40. After: 'ok … 35 in src/presets.ts and   src/presetsFoam.ts and src/presetsSoap.ts (35 ids in them); not on the page: none; not in the   app: none', 40 of 40. Control: with `foam-light` taken off the page the line fails with 'not   on the page: foam-light'. Its bar (more than 20 presets, every id in those files counted,   nothing missing either way) is as it was. It still cannot see the 34 looks that code adds to   the list as the module loads: 35c-10 above.
  - 2026-12-24, #2097: round six waits for the fix list, and leaves the living room TV out. It shows as single   clips the seven looks that have a wow and no place on the map (Clock Glass, Soapy Mess, Cut Gels,   Black Card, Howlround, Worn Tape, Soap Film), with only the three live rooms to tick, and fills   the five thin live pairings: a dark club and a stage to slow and quiet music, a stage to a build   with a drop, and a gallery to a steady beat and to a build with a drop.
  - 2026-12-24, #2097: round five is the second round built as a map, and `docs/amazing.md` now holds the map   itself: for each room and kind of music, the looks the owner said yes to or picked. Eight of the   sixteen pairings have three looks or more; a living room TV to a build with a drop has none. Fizz   and Gel Tiles carry most of it. Round six should show as single clips the seven looks that have a   wow and no place on the map (Clock Glass, Soapy Mess, Cut Gels, Black Card, Howlround, Worn Tape,   Soap Film), and fill the television's thin pairings.

- **59-17** (M, open): the blocks across kinds. The second plate, the slosh and the speed that swells
  have been judged on Soap Film only. Each with and without, on looks of three other kinds.

- **59-16** (S, open): an extreme full plate press, as on Liquid Light Lab's and the 1969 Joshua
  clips, for shapes that last a moment. Film what Press and Beat Squeeze make at their most, beside
  those clips, before building anything.

- **59-18** (M, open): the kinds of visual we do a little of and can reach with settings we have. New
  looks for kaleidoscopes over different liquids, soft drifting light (Lumia) on its own, sparks as
  real points, a full plate press (with 59-16), loose bubbles, and Lava Lamp brought up to a real one.

- **59-19** (L, open): video as a kind of visual. Video feedback fed by our own plate, then the scan
  lines, bands and smears of analogue video. 66 of the 359 collected films are one or the other.

- **59-19i** (S, open): what else the films of 2026-12-23 show. Howlround's middle fills with a flat disc covered
  in dots after about eight seconds; Mirror Loop shows the straight edges of the mirrored screen; Scan Relief's
  lines turn rough where the liquid is fine-grained. Each to be fixed, filmed again on the MacBook Pro and looked
  at, Screen Maze with them now that its loop is one picture.
  - 2026-12-24, #2138: Mirror Loop's straight screen edges and Scan Relief's rough lines are still open; each waits on a   before and after film for the owner, since both looks were rated a wow as they are.
  - 2026-12-24, #2143: the cures are dials now. What is left is the owner's yes: Mirror Loop with Loop Edge 0.6 and Scan   Relief with Relief Smooth up, each filmed in the Mac app on the MacBook Pro beside the look as it is   (`docs/plan/needs/59-19i-wow-looks-films.md`).

- **59-19j** (S, open): `npm run appfilm` judges a film by one frame at 70%, so a film that alternates passes. Read
  a run of frames in every film (the next frame against the ones after, as `npm run videoloop` does) and call a
  picture that comes back a bad film.

- **59-19k** (S, open): the bottom of the Loop Delay dial, 17 to 33 ms, is one setting now, the lag being all of the
  shortest trip. Start the dial at 33 ms, or leave it: a twentieth of its travel.

- **59-19m** (S, open): the loop camera meters the liquid with the loop, so every loop look over a bright house
  look runs with its camera closed down, and Loop Gain's top is all the answer a look has. A dial for the level
  the camera holds (an auto iris has one), or a meter that reads the loop's own light, would let a maze be had
  over any liquid. Howlround and Mirror Loop were rated as they are: nothing here changes their picture without
  the owner's yes.

- **59-19n** (S, open): `public/looks/screen-maze.webp`, the look's picture in the list, was drawn on
  2026-12-23 and shows the maze as it was before the tube lagged. Draw it again from the look as it is.

- **59-19q** (S, open): in the Mac app's film of the retuned Screen Maze the lines beside the liquid's edge and at
  the far left of the wall are still parallel stripes and rows of dots. The left is where the camera's slow zoom
  carries the maze furthest a trip (the comb of 59-19h); beside the liquid it may be the lag's comet off a moving
  edge. Read both on the film's frames before touching a dial.

- **59-21** (L, open): magnetic field light (the threads a thin film of ferrofluid makes round a
  magnet), heat cells (48h) and a fractal dive.
  - 2026-12-23, #2035: the same rule: the fractal comes only from video feedback, not from a drawn dive.
  - 2026-12-23, #2097: the same rule: the fractal comes only from video feedback, not from a drawn dive.

- **59-34** (S, open): the mirror's control stops at 8 folds and the shader takes 12. A 12-way Saffron
  Lace was the finest of the stills.

- **59-23** (S, open): the ribbons in Grooved Glass have small scallops along some edges close up, a
  step a solver cell; the groove's wall is steeper than the 256² grid draws.

- **59-35** (S, open): the still renderer (`scripts/lookstills-entry.ts`) still sprinkles dye by
  itself, the "ambient seeding" the app no longer does, so Spark Field's still had a pink
  streak the look never lays. Fixed here for the two looks on clean glass; the other cards keep it
  until they are all drawn again.

- **59-20h** (S, open): with Pool Depth at 1 mm on a 512 grid the film now spreads about two-thirds as
  far as the same steps taken finely enough would carry it (a CPU model of the kernel).

- **59-20i** (M, open): above 512 the pour film spreads slower than it should. A 1,024 plate asks for
  437 sub-steps and gets 48; a CPU model reaches about 60% as far in two seconds as a 512 plate's
  full count. It no longer rings. A film stepped on its own coarser grid would cost less and reach
  right.

- **59-46** (M, open): the two slit looks were refused. Slit Gate against Slit Tunnel was level
  because "I don't like either one of these", and Slit Tunnel lost the dark club to Ferro Paint: it
  "isn't reactive to the music". Make the tunnel answer the song (59-20b) and show each as a single
  clip, asking what would make it worth using, before more is built on the slit.

- **59-47** (S, open): Lace Mandala lost clearly twice in round five, to Iron Mandala ("B reacts to
  the music better") and in the gallery to Scan Relief ("kinda boring and not reactive to the
  music"). Give it what Iron Mandala does to the song, or leave the kind to Iron Mandala.
  - 2026-12-24, #2124: Lace Mandala ("not reactive to the music") does not get its answer from this; it is   as it was.

- **59-48** (S, open): Drifting Light would be used "with changes": "It doesn't change much", and
  against False Colour on a living room TV it "has potential but needs to be a little more dynamic
  and have a little more drift". The two takes filmed for the round barely move and look alike.
  - 2026-12-24, #2097: Drifting Light was shown for a living room TV and a gallery. With the television set   aside it is judged for the gallery, to slow and quiet music, and comes after the looks for a club   and a stage.

- **59-49** (M, open): Macro Bead is soft. It lost to a close-up film on detail alone: ours "is
  awesome - but needs more defined details - it's blurry". Find where the softness comes in (the
  look's lens, the app's grid, or the cut from the film to the page) and measure its edges beside
  the show's clip. The second judge took the close-up film too, clearly, with a wow for it.

- **59-50** (M, open): Soap Film is pale beside a show with contrast. It lost clearly to LLL
  Universe on depth, light, detail and colour: the show "has a lot more contrast and interesting
  shapes", ours "is a bit washed out and muddy". Round three's notes named the same mud. Measure its
  blacks and its spread of colour beside that clip before changing the look. The second judge took
  the show too, clearly, with a wow for it, on colour and detail, and marked Soap Film 2 of 5 as a
  single clip.
  - 2026-12-24, #2147: the film's colour is fixed and live looks wear it; the row's contrast and shapes   are 59-50b.

- **59-50b** (L, open): Soap Film has no black and no fine shapes. What was tried and did not
  work, so it is not tried again: the film's light times 8 with the plate as it was (bright
  pastel from edge to edge); a black ground behind the film (plate at 0.04: the same range of
  light, because a film thicker than about 150 nm is bright in every band); a fresh film of 40
  to 450 nm at noise 0.85; and drawing film under 110 to 120 nm as black film, the jump a real
  film makes (specks only: the film in view hardly ever thins that far in a 38 s take). Black
  needs the film itself to reach black film over large areas and to hold it, which is its
  thinning and its pull, not the look's settings. Its shapes are the size of its 12 mm sheets on
  a 128 grid.

- **59-50c** (S, open): the two settings have no check of their own picture. A lab check that
  Film Lamp 40 with Thinner Film 200 reads four hues or more where the defaults read two would
  hold the look's colour.

- **59-51** (M, open): a look that puts Black Card's liquid under Cut Gels' colours. The owner, on
  that pair (A Cut Gels, B Black Card): "I like the liquid in B, but A has better overall colors. It
  would be cool to combine the two".
  - 2026-12-24, #2147: Black Card's liquid is now the rainbow film, which is nearer what the owner asked   for there (Cut Gels' colours with Black Card's liquid) and does not answer it.

- **59-52** (S, open): a clip cut from a 60-frame film to 23.976, 24 or 25 frames a second loses
  frames unevenly (the movement between frames alternates at about 1.45 to 1; real shows' films keep
  within 1.02 to 1.28). Ours won neither of the three round five pairs cut that way and both at
  29.97. Six pairs cannot tell that from chance, so cut the next round's clips with frames blended,
  or film at a rate the show's divides, and say which in the round's notes (reelreader R-392, R-393).

- **59-43** (M, open): Lava Pop's colours are muddy, and it is the one look round four refused. Find
  where its magenta water and orange oil mix to brown, and measure it beside Clock Glass, which won.

- **59-44** (M, open): Splodascope is "a good concept… but not interesting enough": it lost to Clock
  Glass on detail, shapes and colour, and beat Fractal Dream on movement.

- **59-45** (S, open): `npm run appfilm` calls a film black from one frame at 70% of it. Fractal Dream,
  a dark look that works, failed there (brightest 38, the bar 40). Judge several frames of the film.

- **59-57a** (S, open): the three steps filmed on the MacBook Pro for the owner (Lava Pop and Bass Drop on a loud
  kick, Far, Middle and Close side by side on one page), and judged at the 12-30 rehearsal from the nearest seat.
  The rule is geometry: nobody has yet sat at half a width and said that Close is right, too little or too much.
  Need `docs/plan/needs/59-57a-closest-viewers-film.md`.

- **59-57b** (S, open, the owner's call): a hand's own Press and flick on the dish are not softened: the player
  sees what the hand does and chose it. If a hand-pressed whole glass jars a near audience too, the Press tool's
  largest size takes the same rule.

- **59-57c** (S, open): Plate Rock (`kickRock`) and Bass Press are not softened. Plate Rock tilts the liquid, it
  does not move the frame, and the slosh it makes is whole-picture flow; measure its change of picture per kick as
  `viewers` does the press and scale it if it reads like the press's.

- **59-57d** (S, open): the step could be read from the room instead of set by hand: the projector's picture width
  and the nearest seat's distance, typed once on show day, give the share directly (any value, not three steps).

- **59-57e** (S, open): moving Closest Viewers while Auto Spin is locked to the tempo makes the dish hunt for a
  few seconds (0.27 to 1.52 of the speed asked, in the review's model of the lock) until the lock settles or re-anchors,
  because the angle it is shown changes scale under it. Nobody moves the room's setting mid-song, but a MIDI
  fader can: release the lock (`auto.release()`) on the frame the share changes.

- **59-57f** (S, open): `npm run framesway`'s three source patterns follow the call (`roomSway(currentSettings)`
  where the bare dial was). `npm run rides` kicks through the stamp as `viewers` first did; it is the old plate's
  kick it measures, so either say so in its lines or move it to the glass.

- **59-42b** (M, open): Pop Mandala and Bead Mandala still fail in the app at 512 (Pop is fog by 6 to 8 s, Bead
  fine grain by 4 to 8 s), and it is their liquids, not the music: Bead filmed with every hand off (no Evolve,
  rock, vibration, squeeze, Sound Drive or cords) still turns to grain, and both filmed on 53-16a's branch
  (#2080) hold their pattern for the whole twenty seconds. Film two takes of each again when 53-16a is merged.
