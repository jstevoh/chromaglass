# 59. Amazing visuals: an eval to climb (asked 2026-12-22)

*Asked 2026-12-22: "Right now we are trying to make sure things don't suck with our auto launch
checks. But, I want to start getting better at hill climbing on 'amazing' visuals. I want people
to watch the visuals and think they are the best … things they've seen." The process, the goals
and every round's result are in [`docs/amazing.md`](../amazing.md); this section holds only the
open work. The tool is reelreader's `duel` (0.5.0, its R-270), run as `npm run duel`.*

- **59-3** (S, Claude) The looks that open the launch show (54r-0b, 2027-01-19) at level 1: 50% or
  more against the real shows in the bar.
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

- **59-37** (L, open): Lava Lamp, "pretty terrible", lost to Night Sea on colour and movement. The
  film also shows a grid-shaped speckle round the small drops, a little of it at the app's own grid
  of 512 and more at 768 and 1024, where the big blobs break into small ones too: the wax does not
  hold together the same way on a finer grid.

- **59-38** (M, open): looks that move more on the beat, and on the clap as well as the kick. Asked of
  the Galaxy and Stardust Collapse pair and of Saffron Lace.

- **59-39** (M, open): Moiré Garden's liquid is washed out beneath the moiré, and the look does little.

- **59-40** (S, open): Bass Drop on two plates ("another plate"), as Soap Film now is (59-22).

- **59-41** (M, open): simple looks need something to look into. Chemical Garden asks for extreme
  detail and shapes to focus on; Foam Light is "a little visually boring".

- **59-19c** (S, open): a Trap button and the phone pad as the camera's tiller (docs/filters-plan.md E1).

- **59-19d** (M, open): two coupled loops, each filming the other (docs/filters-plan.md E1c).

- **59-19e** (S, open): what the loop costs a frame on a real GPU (`docs/plan/needs/59-19a-video-feedback-ms.md`).
  - 2026-12-23, #2023: The three menu stills are the loop's real shaders over frames of the house looks' own takes, not `npm run   lookstills`, which the software renderer could not finish; made again on the Mac with 59-19e's reading.

- **59-19f** (S, open): what the four machines cost a frame on a real GPU, read with 59-19e.
  - 2026-12-23, #2029: All seven menu stills (these four and 59-19a's three, which shipped as stand-ins) are the looks' own,   drawn by `lookstills-entry.ts` in Node on a software GPU. The loop's ninety trips film one drawn plate instead of   drawing it ninety times, which took a still from over 200 s without a picture to between 95 and 273 s.

- **59-20a** (S, open): a projector given one plate alone (`plateSources.ts`) shows neither. A
  source of its own would let a rig throw the gels from one projector and the liquid from another.

- **59-20b** (S, open): the slit-scan film follows the song's level. It could follow the build
  itself (`songShape.ts`'s tension), once a cord can read it.

- **59-20c** (M, open): a piece of the performer's own: an SVG or a word cut from the gel or the card.

- **59-20d** (S, open): `npm run cutgels` proves the chain, not that the app calls it
  (`engine/frame/draw.ts`). A Mac check that opens Cut Gels in the app, reads the wall at dimmer 1
  and 0 and sees the pieces move would.

- **59-20e** (S, open): the gels go on after the Camera setting's lens, so its blur, bloom and grain
  miss the cut edges. No look here sets Camera. Laying them on the plate's own scene, before
  `cam.draw`, would put them under the same glass as the liquid.

- **59-20f** (M, open): Poster, 1969 has the solver's own checkerboard in it. Filmed bare in the
  Mac app, round patches of the plate flip light and dark on every cell (512 grid, 7.5 px a cell at
  2,560 wide), 46 to 72 levels of 255 over 20 to 37% of the picture at 1, 5, 12 and 18 s, and Gel
  Tiles, laid over it, shows 8 to 14. Cut Gels and Black Card read 1. The plate is a thin gap,
  where the grid filter does not run because `npm run gridnull` and section 7 of `npm run grating`
  found nothing for it to do (`fluid/constants.ts`, GRID_DAMP); neither asks a look with pours
  driven by the drums.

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

- **59-21** (L, open): magnetic field light (the threads a thin film of ferrofluid makes round a
  magnet), heat cells (48h) and a fractal dive.
  - 2026-12-23, #2035: the same rule: the fractal comes only from video feedback, not from a drawn dive.

- **59-33** (S, open): `npm run lookstills` cannot draw in a cloud session: Chromium's GPU process
  crashes at the plate's draw. The same entry under Dawn in Node (`webgpu` 0.6.2, `mesa-vulkan-drivers`,
  an unlimited stack) draws every look, about 40 s the first time and less after. Give the script that way.

- **59-34** (S, open): the mirror's control stops at 8 folds and the shader takes 12. A 12-way Saffron
  Lace was the finest of the stills.

- **59-14** (S, open): the oil packs past full in the channels, up to 1.9 of a column at 128² after
  150 steps (1.7 before this change). Its volume is right but it stands where it cannot fit, so its
  colour reads thicker there than it should. The edge's pull on the channels' sides goes on pushing
  faster than the relaxation spreads. May be the same thing as 59-12's crosshatch.

- **59-23** (S, open): the ribbons in Grooved Glass have small scallops along some edges close up, a
  step a solver cell; the groove's wall is steeper than the 256² grid draws.

- **59-35** (S, open): the still renderer (`scripts/lookstills-entry.ts`) still sprinkles dye by
  itself, the "ambient seeding" the app no longer does, so Spark Field's still had a pink
  streak the look never lays. Fixed here for the two looks on clean glass; the other cards keep it
  until they are all drawn again.
