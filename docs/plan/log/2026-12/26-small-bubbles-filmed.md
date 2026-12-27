# 38h-16cu: small bubbles filmed on a real GPU, and the dots are gone in Classic

Ships: none

The change (`26-small-bubbles-not-dots.md`) had only been measured on the cloud's software GPU. It
is now filmed on the MacBook Pro in Chromium, seed 7, on a 768 plate: the commit before it, the
branch, and the branch with 38h-16cw's shortcut taken out. Average L* of the bubbles 0.64 to 1.2 mm
across in Classic:

| | before | after | shortcut out |
|---|---|---|---|
| whole bubble | 6.4 | 25.4 | 24.7 |
| inner third | 20.8 | 27.6 | 17.5 |
| outer third | 4.6 | 26.7 | 27.5 |
| liquid beside | 33.2 | 32.4 | 32.5 |
| stand-out, all bubbles (rms, lower is quieter) | 28.0 | 8.1 | 8.9 |

By eye each hard black ring is now a soft spot in the dye's color, with a small point of the dye's
own orange or red in its middle. No black patch and no hard edge. A few pale specks where two
bubbles touch are in both builds.

**Oil & Water did not change**, to the byte, in the four stills compared. It is drawn on Lamp Ground
0, dye shining on black, where no lamp crosses the liquid, and the shade is scaled by that dial. Its
small bubbles were bright points already.

**Cost.** The plate pass rose 0.06 ms and the shade pass is 0.03 ms, read live at 1920x1080 on a 384
plate; both builds held 60 frames a second with none dropped. The copy that follows the pass cannot
be timed by itself, and the whole frame, which includes it, rose about 0.4 ms give or take 0.2. So
the bar of 0.3 ms is met by what can be timed and not proven for the whole (38h-16cz).

## Found

- **38h-16cy** (M, open, cause not found): Classic breaks into black and white noise within seconds
  on the 1024 grid, over most of the plate, in films rendered frame by frame (seed 7, 1920x1080,
  Bubbles up). It does so on fbcbcc4, before the shade, as well as after it. The 768 grid is calm.
  Not tried live. The noise is one to a few cells wide, which points at a solver step past its bound
  on that grid and not at the picture; that is a guess. First see whether the app picks 1024 by
  itself on the show machine, because a show would then break this way.
- **38h-16cz** (S, open): the shade's texture is copied once a frame. Draw it where it is read and
  the copy, the one part of its cost that is not known to be small, goes.

## Notes

- **38h-16cw** Filmed with the shortcut out: the point in the middle goes, but the bubble's edge
  breaks into gray and lilac wedges, plain in an enlarged still and hardly seen at normal size, and
  the bubbles stand out no less (8.9 against 8.1). So it waits on the wedges being found and mended;
  only then do `bubblethrough`'s bars for balls of 0.4 and 0.6 mm go to the owner.
- **38h-16cu** The frame cost asked for is above, and its needs file is gone.
