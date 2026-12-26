# 38q-1d: the glare follows its law out to the frame's edge

Ships: 38q-1d

Domains: `src/gpu` (the camera's glare, now in `glarePass.ts` and `wgsl/glare.ts`), `scripts` (`glareshape`,
read by `lenstypes`). No setting is new, so the phone's own Lens and Bloom draw it with no file of its own.

**What was wrong.** A lens scatters a little of every lamp's light over the whole picture, by a law that keeps
falling with distance (ISO 9358, power 2.25). Ours stopped falling past half the picture's height: a lamp in
the middle hung a fog in all four corners, 1.44 times the law at 0.5 of the height and 2.03 at 0.66, and a
lamp near one side read up to 2.4 on the far one.

The glare is a pyramid of blurs, each on a picture half the size of the last, and every blur's taps past the
edge read the edge's own pixel. On the full picture that is right: it says the scene goes on past the frame
as it looks at the edge. But it was done again at every level, and there the edge pixel already holds the
lamp's scattered light, so light on its way out of the frame was laid down again inside it.

**What changed.** The fine levels are as they were: their blur is too narrow to carry light far. From where
the frame is 72 rows or fewer, seven far layers take over, each with 8 texels of room outside the frame and
a pitch twice the last one's, so light that leaves the frame lands outside it and is gone. A lens over an
even field loses nothing, because the scene outside sends in what the inside sends out, so an exposure for
the whole frame (one number, on its own 1 px pass) makes good what left. It is one factor on every level, so
it changes how bright the picture is and never the law's shape.

**What it measured** (`npm run lenstypes`, section 7, software WebGPU, 512 px; the halo over the law):

| | main | this | asked |
|---|---|---|---|
| lamp in the middle, 0.5 / 0.6 / 0.66 of the height | 1.437 / 1.678 / 2.032 | 0.973 / 0.982 / 0.993 | 1 within 15% |
| lamp near a side, 0.3 to 0.8 | 1.761 rising to 2.425 | 1.535 falling to 1.456 | 1.47 within 15% |
| an even frame, darkest and brightest pixel | even | 1.000, 1.000 | within 1% |

20 of 22 lines pass on main with the new lines in, 22 of 22 with the fix. `classiclens`, `glarelight`, `hdr`,
`thinlens`, `shutter`, `irisbokeh` and `focus` pass unchanged.

**What it does to a picture.** With Lens fully up (768 px, levels of 255) the mean change is 1.1 under Physical
light at Bloom 0.4, 1.0 with the Standard lens, 1.7 at Bloom 1, and no pixel moves more than 14. None of the
68 built-in looks turns the camera on, so no look changes; a performer's own Lens slider, or Lucky, draws it.

**Tried and failed.** Dividing each pixel, or each level, by the share of its blur that lay inside the frame:
an even frame is even and the law is bent again at the edge. Reading nothing past the edge: the law holds
and an even wash darkens about 10% into its corners. A mirror at the edge is the fold itself. The exposure on
the far layers alone tilts the law. Five far layers read 0.93 at half the height and six 1.37; seven settle.

**Check changes** ("The Lens Types", `scripts/glareshape.mjs`): three new 38q-1d lines and one new film
(`full`); no bar or input that stood moved. The first 38q-1c line used to print the outer rings as not
held; the new line holds them. `GLARE_FORMAT` moved from `src/gpu/camera.ts` to `src/gpu/glarePass.ts`,
same value.

Not seen by them: the law is read on a square in green, so a halo drawn oval at 16:9 would pass, as before.

## Found
- **38q-1e** (XS, open): read the glare's cost at 4K on a real GPU
  (`docs/plan/needs/38q-1e-glare-cost-mbp.md`): 24 passes for 22, the added ones tiny.
- **14ab-5b** (S, open): `npm run framegroups` loses its device in a cloud session ("A valid external
  Instance reference no longer exists"), on main's own code as well, so there it reads nothing.
