# The rock seen in the liquid
Ships: 57-30f

The rock follows the song (57-30), and on most looks it could be measured and not seen: a tip moves a heavy colour
past a light one, and in a dish of one weight nothing. Real light-show glass does more than that. The top glass
lies on the liquid. Tip the dish and the pool runs to the low side with the glass riding on it, so it is deep
there and shallow on the other side, and by Beer's law the colour deepens and pales with it.

- **Rock Depth** (`rockDepth`, 0 to 1, 0 by default) is how loosely that glass sits: clamped at 0, quite free at
  0.5, and past that the liquid runs faster than it can through 2 mm, up to the 6 mm film's pace.
  `src/lib/coverLean.ts` has the law; the plate multiplies each dish's depth by it (`leanDepth`).
- How fast it levels is Reynolds' equation for a disc on a closed film, τ = (7/24)·12νa²/(gh³): 0.45 s for water,
  10 s for the looks' oil. The check solves the equation on a grid and agrees within 1%.
- On in 35 looks, each set by its own liquid: 0.7 or so where the oil is thick, 0.12 to 0.18 where it is thin.
  Over a made song the strong moments lean the pool 0.29 to 0.51 at the rim, the breakdown 0.04 to 0.11.
  Lava Pop leaned 0.3 is 9% darker on one side and 9% lighter on the other, 1% over the whole picture; Oil & Water
  up to 39% on its blue side.
- Drawn level and tipped, eight looks on the real shader: plain on Oil & Water, Lava Pop and Crowd Plate, where the
  colour is a wide pool (3.8 to 5.4 of 255 over the whole picture at a lean of 0.3, a fifth to two fifths of the
  light at one side); faint on Comet River, Aurora Borealis, Night Sea (3.2, 2.7, 2.6), and least on Galaxy and
  Chemical Garden (1.0, 0.4), which are islands and threads of colour on black.
- Nothing in the picture moves: every pixel is the level picture's colour at the new depth within 1.1 steps of
  255, drops' edges included, where the same picture one pixel over is 48.8 out. That is why it may be on in 35
  looks when the picture itself may slide in four.
- Not on: Bass Drop and Red Cabbage (they slide already), the mandalas and the camera loops (a mirror shows one
  side everywhere, so the whole wall would dim on the beat), looks with no colour in the pool, the closeups,
  Milk Marbling and Turing Print (calm), and the owner's saved looks.
- First tried as a lean eased toward the glass touching: the dial ran backward (0.04 at 0.5, 0.13 at 0.15), since
  a loose glass is slower to settle. Touching is now a hard stop and nothing else.
- `scripts/nodelab.mjs`: the lab on Dawn in Node, so a cloud session can draw the whole plate, which Chromium's
  software GPU cannot (59-33).

## Found
- **57-30k** (M, new): the liquid that fills the low side is not carried. In a real dish the run is about a
  twentieth of the plate at the middle for a lean of a fifth, and nothing at the rim. Drawing it is the whole
  picture sliding with the music, which is what made the owner sick, so only the depth is drawn. Worth trying on
  one look, by film, if the owner asks for more.
- **57-30m** (M, new): the looks that are islands of colour on black (Comet River, Galaxy, Chemical Garden) show the
  rock faintly even so: there is no pool between the islands to deepen. What would show it there is the islands'
  own weight, a colour a little heavier than its water in the look's recipe, so that it runs downhill (ROCK_FALL).
- **57-30l** (S, new): a tilted top glass is also a thin prism and shifts the image by a hair (under a tenth of a
  millimetre at a lean of 0.5 on a 2 mm film). Not drawn.
- **57-30n** (S, new): `npm run steadycam` is red on main since 57-30 (PR 2540): its list of looks that may turn the frame on (`OPT_IN`,
  line 195) names Bass Drop only, and Red Cabbage joined it. The list should be `FRAME_MOVING_LOOKS`, which
  `framesway` holds to four; a change to what a check allows is the owner's to say, so it is not made here.
- **57-30o** (S, new): `docs/checks-map.md` is 140 bytes under the 100 KB a file may be: the next row trips `npm run sizes`. It wants
  splitting by area (plate, music, desks, Mac), as a pure move.

## Notes
- **57-32**: the rock and the air together can start; both are in.
- **18a-13c**: the looks that slosh still draw the leaning glass's depth and not the wave's.
