# 9aa: the haze round the ferrofluid is gone, and Ferro Paint is lit again

Ships: 9aa

**What was reported.** The full sweep on 91d36e29 read Ferro Paint almost black: the plate's
brightness 0.020 where it had been 0.140. 38j had just given the ferrofluid its real absorption
(EFH1: 4 µm takes about a quarter of the light, 95 µm all of it), and that is right. It showed what had
been there all along: a thin film of ferrofluid over about half the plate, which the old brown had
hidden under a trace floor. The absorption and the check both stay as they were.

**The film had three sources**, found one behind the other:

- **The solver's grain filter.** The term that keeps cell-to-cell noise out of the phase also ran on
  the liquid's edge, where the steep ramp looks like noise to it, and pumped ferrofluid out into the
  clear glass every step. It now runs only on faces whose whole stencil is inside the ferrofluid.
  The noise it is there for stays out (0.0018 with the filter as it was and as it is, 0.0128 with
  none), and no mass is lost.
- **The opening pour.** Each drop is laid with a soft skirt; where skirts overlapped they summed to
  a film below the level at which the liquid can separate. The pour now settles into full and
  empty at the level that keeps its volume, as an immiscible liquid does before anyone looks at it.
- **The picture.** The solver's edge is a ramp a few cells wide, and in a narrow gap the plate read
  its foot (3% at two and a half cells) as liquid standing on the glass. A tail is held up by its
  own curvature and a real film has none, so the plate takes off what the curvature accounts for.
  A flat film of any thickness still reads as it is.

| `npm run ferrofront` | main | filter | + pour | + picture |
| --- | --- | --- | --- | --- |
| Ferro Paint's dye, 0.5 or more | 0.02 | 0.27 | 0.42 | 0.59 |
| the whole plate | 0.020 | 0.159 | 0.242 | 0.339 |
| colourfulness, 89 or more | not kept | 71 | 91 | 115 |

12 of 12 lines pass, Magnet Garden's ground at 0.71 (0.6 or more).

**New checks.** `npm run ferrofilter` (17 lines) steps the filter alone: an edge at rest leaks
nothing, noise inside is still smoothed, the mass is kept, and the filter as it was fails.
`npm run ferropour` gained lines on the settled pour: soft skirts leave a film on 14.9% of the
plate, settled ones on 0.0%, with the volume kept to 0.4%.

## Found

- A pour by hand (`src/sim/fluidSimulation.ts`, the ferrofluid's splat at 0.25 or less a step)
  still lays its soft skirt and relies on the solver to separate it.
- A curved edge holds a little more ferrofluid in the water beside it than a flat one does
  (Gibbs and Thomson), about 1% at 256², and the separation moves it at the same rate everywhere.
  A mobility that falls to nothing in clear glass would stop it travelling. Not needed for the
  looks' light now.
- Magnet looks stepped in a lab check without `prepare()` can start before the pipelines are
  ready, and read differently from run to run. The stills and the lab's own plate prepare; the
  checks that step a drop themselves have not been gone through.

## Notes

- **9aa** also says the maze is two to three times coarser than its period. This ships the haze
  half. The walls took the Bond number's wavelength in 9h; the domain width against the period
  has not been measured again here, so that half stays open until `npm run maze` is read on Metal.
- **9ab**'s open line, the haze read browner until 9aa takes the leak out, is closed by this.
