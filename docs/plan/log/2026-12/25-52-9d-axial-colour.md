# 52-9d and 38q-1c: each colour focuses at its own depth, and the glare's shape is checked

Ships: 52-9d, 38q-1c

Domains: `src/lib` (the law, `lensAxial.ts`), `src/gpu` (one camera uniform, the camera pass's blur),
`scripts` (`classiclens`, `glareshape` and `lenstypes`). No setting is new: it is the other half of Chromatic, so the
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
with the Classic lens draws the picture it drew, and so does every lens at Chromatic 0.

On the Classic camera under Light Physical each colour follows the rule the whole pixel followed: under a
third of a pixel of blur it is read sharp, between pixels; over that it is the disc, on nearest pixels.
Two easier ways were tried and measured wrong. Reading every disc between pixels drew the whole dish's
4 mm at 2.21 px for a law of 1.22 (`npm run thinlens`, 2 of 6 red). Doing that only with Chromatic up
moved green from 17.83 to 18.25 px² the moment the dial left 0. Green now reads 17.83 at both.

**What it measured** (`npm run classiclens`, software WebGPU, 768 px; mean square radius in px², red,
green, blue; "main" is this check against main's shaders):

| | main | this | law |
|---|---|---|---|
| Standard, in focus | -0.01 / 0.00 / 0.08 | 0.19, 0.00, 1.67 | 0.24, 0, 1.62 |
| Standard, focus 2 mm over | 29.64 / 30.01 / 30.49 | 27.53, 30.01, 19.48 | 28.58, 30.73, 19.51 |
| Classic under Physical, in focus | -0.01 / 0.00 / 0.07 | -0.01, 0.00, 1.04 | 0, 0, 1.00 |
| Classic under Physical, 2 mm over | 17.57 / 17.83 / 18.17 | 16.17, 17.83, 10.94 | 16.67, 18.10, 11.48 |
| Standard, blue 2 mm over, Chromatic 0.5 | | 24.41 | 24.80 |
| Standard, blue 2 mm over, zoom 3 | | 6.95 | 6.97 |
| Light Classic | one depth | 18.503, 18.504, 18.505 | all alike |

Red over green, which is what tells red's own depth apart: Standard 0.918 (law 0.917), Classic 0.907
(law 0.910).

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

Its strength, unit light in: the middle reads 1.468 of what the law asks per 0.35 scattered (bar 1.47
within 6%), and a second lamp off the middle, on one side and above, reads 1.568, 1.463, 1.436 and 1.488
round its own place, so a veil that is weak, mirrored or upside down fails.

The lines added after a review, each seen red on a camera broken on purpose:

| broken camera | line that fails | reads |
|---|---|---|
| veil at 0.15 scattered, not 0.35 | the strength, and round its own lamp | middle 0.629 for 1.47 |
| veil read upside down | round its own lamp | 0.002 at r 0.02 |
| veil read mirrored | round its own lamp | 0.010 at r 0.02 |
| red's depth halved | red over green, both cameras | Standard 0.953 (law 0.917), Classic 0.965 (law 0.910) |
| Light Classic's disc 6% smaller | how much Light Classic blurs | 17.03 for 18.50 |
| Chromatic squared, magnification stuck at zoom 4 | goes with Chromatic and magnification | 27.28 (law 24.80), 8.30 (law 6.97) |

**Check changes** ("Under Light Physical the Classic camera's colour fringe and fall-off are its glass's",
"The Lens Types"): new lines only, three 4s and a 5 in `scripts/classiclens.mjs` and five 38q-1c lines in
`scripts/glareshape.mjs`; no bar or input that stood moved.

Not seen by them: the glare is read on a 512 px square in green, so a halo drawn oval at 16:9 would pass;
`classiclens` reads only 50 mm lenses, so a focal length typed into the shift would pass.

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
- **52-9h** (XS, open): `docs/guide.md` has two rows named Film Stock / Lens; the first is an older
  text left by a merge, so the row to keep is the second.

## Notes
- **52-9b**: shipped apart (#2311), checked and not touched here.
- **38q-1c**: the item's white square laid with dye or relief is a slide of grey and white squares read
  against each other, with the film key's floor kept under both, which tells the two sums apart as well.
