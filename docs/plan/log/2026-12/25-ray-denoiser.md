# 52-13h, 52-13i, 52-13p: what the rays' denoiser is told

Ships: 52-13h

The denoised picture stood farther from the reference after 32 frames (0.063) than after its first (0.041), and a
running average of the same half-size frames beat both (0.034). The denoiser was not at fault: it was told wrong.
Five things, each read out of the kernel's own text, which `scripts/raycpu/` now compiles for any machine
(`trace.msl` after a small stand-in for Metal), so these lines run in every pull request and need no Mac:

- **The depth** was the slanted ray's length laid along the camera's axis: 6750 µm out at the picture's corner. It is
  the point's own depth now, 0.501 µm out at worst.
- **The place in the pixel**: only the first sample looked where the frame said it did and the rest were spread over
  the pixel, so the history was laid down half a pixel wrong at random. All of them look there now (the lamp's rim:
  0 pixels leaked of 2850, 63 before). A frame nothing reads still spreads them.
- **The first face only**: a bubble under water was told as flat water. The guide goes on through level liquid to the
  bubble: 0 of 1551 pixels wrong under water, 0 of 2025 for a dome.
- **The walk** took 8 places where a temporal scaler wants 8 for each shown pixel a traced one covers: 32 at half
  size, 18 at two thirds.
- **The mirrored share** was told as 1. It is Fresnel's (and Airy's on a film) now, and the passed share is what is
  left after the faces and the dye.

**52-13h**: the colours of a sample trace one ray while they agree to the last bit and part where dispersion parts
them. The picture is the same to the last bit for fewer rays: 5.52 a sample for 11.1 over level water, 5.72 for 11.4
over domes, 9.45 for 15.1 through waved oil on waved water.

`npm run raytrace -- --core` grew from 7 lines to 14. Seven faults are put back into the kernel's text and the lines
must see each; three more were tried by hand (a liquid's normal never written, a share that is not a number, an oil
scene with its lamps out) and each turned one line red, its own.

Not measured: lines 6b, 6c, 6d and 11, which need MetalFX and a GPU that traces rays. They are written and wired;
52-13i and 52-13p stay open until a Mac has read them (`docs/plan/needs/52-13i-p-denoiser-mac.md`).

## Found
- **52-13h-2** (S, open): the rays saved are counted, not timed. The needs file asks for the tracer's milliseconds.

## Notes
- **52-13i**: the five faults are fixed; its bar is now line 6b (32 frames nearer than the first by a tenth) and 6c
  (at least the running average's edges). Waits on a Mac.
- **52-13p**: line 11 moves the plate 1.5 traced pixels a frame, across and up, and tells the denoiser its motion,
  none, half, half as much again and the opposite; the truth has to win by a tenth. Waits on a Mac.
