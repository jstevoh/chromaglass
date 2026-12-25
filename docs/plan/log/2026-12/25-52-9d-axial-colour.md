# 52-9d and 38q-1c: each colour focuses at its own depth, and the glare's shape is checked

Ships: 52-9d, 38q-1c

Domains: `src/lib` (the law, `lensAxial.ts`), `src/gpu` (one camera uniform, the camera pass's blur),
`scripts` (`classiclens` and `lenstypes`). No setting is new: it is the other half of Chromatic, so the
phone's own Chromatic draws it with no file of its own.

**What was wrong.** A camera lens has two colour errors. The lateral one (blue lands further out than red)
was built in #1610. The axial one was not there: red, green and blue all came to focus at the same depth,
so a spot out of focus had the same circle in all three, and its rim was never coloured. And nothing held
the shape of the glare built in 38q-1b: a kernel with gaps, or one that lit only one side, passed.

**What changed.** A camera lens is an achromat: two glasses that bring red and blue-green nearly together
and leave blue behind, by about 1/2000 of the focal length for the lens in the check (BK7 with F2, from
the glasses' own dispersion). `src/lib/lensAxial.ts` turns that into how far from the focal plane each
colour is sharp, `-2 · Chromatic · f · (df/f) · ((1 + m)/m)²` in the object, and the camera pass gathers
red, green and blue each over the thin lens's circle for its own distance. Chromatic 0.5 is the real
glass and 1 is twice it, as the lateral half already reads. A bright spot over the focal plane wears a
faint purple rim, one under it a green one.

It draws with a camera lens picked, or with Light on Physical, when Chromatic and Aperture are both over 0.
At 1920 px, f/2.8 and the default Chromatic of 0.3, blue's own blur is about 0.4 px: gentle. Light Classic
with the Classic lens draws the picture it drew. One other thing moves: under Light Physical the Classic
camera's blur now reads its picture smoothly between pixels, as the other lenses already did, where it
took the nearest one. A dot 2 mm out of focus reads 18.25 px² for a law of 18.22; it read 17.83.

**What it measured** (`npm run classiclens`, software WebGPU, 768 px; mean square radius in px², red,
green, blue; "main" is this check against main's shaders):

| | main | this | law |
|---|---|---|---|
| Standard, in focus | -0.01 / 0.00 / 0.08 | 0.19, 0.00, 1.67 | 0.24, 0, 1.62 |
| Standard, focus 2 mm over | 29.64 / 30.01 / 30.49 | 27.53, 30.01, 19.48 | 28.58, 30.73, 19.51 |
| Classic under Physical, in focus | -0.01 / 0.00 / 0.07 | 0.14, 0.00, 1.13 | 0.18, 0, 1.08 |
| Classic under Physical, 2 mm over | 17.57 / 17.83 / 18.17 | 16.70, 18.25, 11.82 | 16.96, 18.22, 11.62 |
| Light Classic | one depth | 18.503, 18.504, 18.505 | all alike |

The glare (`npm run lenstypes`, section 7: a small lamp and squares on black, the glare alone), against
ISO 9358's `(1 + (r/r0)²)^(-p/2)` from r 0.02 to 0.4 of the height: 0.97 to 1.12 of the law; round each
circle the darkest reads 0.91 and the brightest 1.07 of the mean; the eighths of each circle 0.992 to
1.008; grey over white per unit of light 1.000. The shader is as it was. Each line was seen red on a
camera broken on purpose:

| broken camera | line that fails | reads |
|---|---|---|
| power 2.5 for 2.25 | the power law | 1.62 at r 0.02, 0.81 at 0.4 |
| taps three apart | no gaps (and the power law and the sides) | darkest 0.31, brightest 2.06 |
| one arm of the kernel only | every side (and no gaps) | eighths 0.00 to 3.97 |
| summed as display values | it adds light | grey over white 2.286 |

Dropping a single end tap on one side does not turn the sides line red: its weight is under a hundredth,
and the eighths read 0.998 to 1.002.

**Check changes** (`The Classic Lens Is A Real One Under Physical`, `The Lens Types`): new lines only, two
4s in `scripts/classiclens.mjs` and four `38q-1c` in `scripts/glareshape.mjs`; no bar or input that stood
moved.

## Found
- **38q-1d** (S, open): the glare folds back at the frame's edge. The pyramid's blur holds the edge's
  pixel for every tap past it, so light that should leave the picture is laid down again near the border:
  the veil reads 1.4 to 2.0 times the law past 0.5 of the height from a lamp in the middle. Let the taps
  past the edge read nothing, or draw the camera's picture a little larger than the frame, and widen the
  check's range from 0.4 to the corner.
- **52-9f** (S, open): a one-glass lens's axial colour. A toy camera's single lens is about 35 times worse
  than an achromat here (df/f = 1/V, V about 60). If a singlet camera type joins the Lens Type list, give
  it its own figures in `src/lib/lensAxial.ts`.
- **52-9g** (S, open): the lateral and the axial half carry their colour figures apart: the lateral as
  0.35 of a V of 58, the axial from the glasses. A lens spec could carry one prescription and both read it.
- `docs/guide.md` has two rows named Film Stock / Lens; the first is an older text left by a merge.

## Notes
- **52-9b**: shipped apart (#2311), checked and not touched here.
- **38q-1c**: the item's white square laid with dye or relief is a slide of grey and white squares read
  against each other, with the film key's floor kept under both, which tells the two sums apart as well.
