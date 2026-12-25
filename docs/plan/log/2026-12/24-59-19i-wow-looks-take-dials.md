# 59-19i: Mirror Loop takes Loop Edge and Scan Relief takes Relief Smooth, on the owner's yes

Ships: 59-19i

59-19i listed what the Mac app's films of the video looks showed besides the flicker: Howlround's flat dotted
middle (gone with the tube's lag, 59-19h), Mirror Loop's straight screen edges and Scan Relief's rough lines.
The cures for the last two shipped as dials that were off (59-19o, 59-19p), because both looks were rated a wow
as they are and were not to change until the owner had seen each with and without its dial. This entry is that
answer: the need `59-19i-wow-looks-films.md` is deleted here.

**The films.** Five takes in the Mac app on the MacBook Pro with `npm run appfilm`, from the commit that added
the dials, the same song and seed for all, 2560 by 1440, sixty frames a second, twenty seconds, the dial laid
over the look by the job's `set`:

- `ok   mirror-loop--asis: 1200 frames, WebGPU · 512² · 0.8x of the wall, grid 512, 28 s to make`
- `ok   mirror-loop--edge: 1200 frames, WebGPU · 512² · 1.0x of the wall, grid 512, 28 s to make` (Loop Edge 0.6)
- `ok   scan-relief--asis: 1200 frames, WebGPU · 512² · 0.8x of the wall, grid 512, 24 s to make`
- `ok   scan-relief--half: 1200 frames, WebGPU · 512² · 1.0x of the wall, grid 512, 24 s to make` (Relief Smooth 0.5)
- `ok   scan-relief--smooth: 1200 frames, WebGPU · 512² · 1.0x of the wall, grid 512, 24 s to make` (Relief Smooth 1)

Read on contact sheets of eight frames a take and on crops of frame 600 side by side, by the session that
filmed them (stills, not the films playing):

- Mirror Loop as it is: the screen's rectangles are plain to see, with hard top, left and bottom edges, corners
  and slanted sides. With Loop Edge 0.6 they are gone and the copies fade softly into black. The inner copies,
  the colour and the liquid are the same. The cost: the picture is about 9% darker on average (117 to 107 of
  255) and the outer copies are much fainter, so it reads a little less deep.
- Scan Relief as it is: the lines zigzag where the liquid is fine-grained. At 0.5 they are much smoother with a
  few small kinks left; at 1 they are clean curves. At both the relief still follows the liquid's shapes and is
  neither flat nor blurred; at 1 sharp peaks and corners are a little rounder. Brightness and colour are about
  the same.

**The pairs are like for like.** `appfilm`'s line reads `0.8x of the wall` for the two takes as they are and
`1.0x` for the three with a dial up, which could have meant a before filmed at four fifths of the after's
pixels. Two control takes settle what matters for the choice: each look filmed again through `set` with its dial
at 0 (`mirror-loop--zero`, `scan-relief--zero`, both `ok`, both reading `0.8x`). Against the take as it is, over
the whole film: PSNR infinite and SSIM 1.000000 for both looks, so a dial at 0 is the look as it was, frame for
frame, and going through `set` changes nothing. Every take's record gives 2560 by 1440 as the size of the
plate's own first frame. Mean brightness, of 255: Mirror Loop 117.16 over the film and 95.92 at frame 600 as it
is and at 0, 106.56 and 89.22 at 0.6 (9% darker over the film, 7% at that frame); Scan Relief 25.45 and 25.46
as it is and at 0, 26.21 and 25.84 at 1. The label is the live wall's rung and not the film's: a film's
canvas is sized to what was asked whatever the rung (`sizeCanvas` in `src/lib/platform.ts`, its `fixed`), so
the takes with a dial up were not drawn finer than the ones without. The label that misleads is 59-19s below.

**The owner's answer** (2026-12-24, asked with the films on that Mac to watch and the reading above, its cost
to Mirror Loop named): both looks take their dial, Mirror Loop at 0.6 and Scan Relief at 1.

**What changed.** `src/presetsVideo.ts`: Mirror Loop gets `feedbackEdge: 0.6` and Scan Relief `rasterSmooth: 1`,
each with why in a comment. Each look gets a line in its machine's check that reads the dial off the look list,
so a look that loses its dial is red:

- `npm run videoloop`: `ok   the Mirror Loop look carries enough Loop Edge to take the frame off its screen: the
  corner dark, the top and side dim, no hard step — the look's Loop Edge 0.6: the middle 91, four tenths out 89,
  by the top 14, by the right side 15, in the corner 6, seven tenths of the way to it 5; the steepest step 9
  down and 5 across, for 84 and 68 without it`
- `npm run videosignal`: `ok   the Scan Relief look carries enough Relief Smooth to lay a wave two segments wide
  nearly flat, which half the dial does not — the look's Relief Smooth 1: the bottom line spans 1 rows, for 15
  without it and 9 at a half`

The lines' review swept each dial through its line. Mirror Loop's is red with the dial out of the look (read as
0) and at 0.05 to 0.3, and passes from 0.4 up. Scan Relief's first form drew columns one pixel wide and passed
from 0.3 up, where the film at a half still had kinks; it draws the columns three pixels wide now, where a half
leaves 9 rows of 15 standing and is red.

Both lines read the dial in the dial's own rig (a screen lit all over at Loop Zoom 70%; columns three pixels
wide under eight lines), not the look's whole picture: what the look's whole picture does with the dial is what the
films above are for.

## Found
- **59-19r** (S, open): `public/looks/mirror-loop.webp` and `public/looks/scan-relief.webp`, the looks' pictures
  in the list, were drawn before the dials and show the rectangles and the zigzag. Draw both again from the
  looks as they are (with 59-19n's, Screen Maze's).
- **59-19s** (S, open): `appfilm`'s line names the engine by the live wall's label, read after the film is made:
  `0.8x of the wall` for a take whose settings are the look's own and `1.0x` for one whose `set` turns a dial
  (the figure is `governor.rung.dpr`, set in `src/engine/frame/grid.ts`, named by `engineLabel` in
  `src/sim/stepping.ts`). A film is not drawn at that rung (`sizeCanvas` sizes its canvas to what was asked), so
  the figure says nothing about the film and reads as if a before and an after were filmed at different
  sharpness. Have `appfilm` print the film's own drawn size, which its record already holds, in its place.
