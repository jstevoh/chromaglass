# 38q-1d: the glare follows its law out to the frame's edge

Ships: 38q-1d

Domains: `src/gpu` (the camera's glare, now in `glarePass.ts` and `wgsl/glare.ts`), `scripts` (`glareshape`,
read by `lenstypes`). No setting is new, so the phone's own Lens and Bloom draw it with no file of its own.

**What was wrong.** A lens scatters a little of every lamp's light over the whole picture, by a law that keeps
falling with distance (ISO 9358, power 2.25). Ours stopped falling past half the picture's height: a lamp in
the middle hung a fog in all four corners, 1.44 times the law at 0.5 of the height and 2.22 at 0.69, a lamp
near one side read up to 2.8 on the far one, and a lamp right at the frame's edge up to 3.2.

The glare is a pyramid of blurs, each on a picture half the size of the last, and every blur's taps past the
edge read the edge's own pixel. On the full picture that is right: it says the scene goes on past the frame
as it looks at the edge. But it was done again at every level, and there the edge pixel already holds the
lamp's scattered light, so light on its way out of the frame was laid down again inside it.

**What changed.** The fine levels are as they were: their blur is too narrow to carry light far. From where
the frame is 72 rows or fewer, seven far layers take over, each with 8 texels of room outside the frame and
a pitch twice the last one's, so light that leaves the frame lands outside it and is gone. A lens over an
even field loses nothing, because the scene outside sends in what the inside sends out, so an exposure for
the whole frame (one number, on its own 1 px pass) makes good what left. It is one factor on every level, so
it changes how bright the picture is and never the law's shape. That one number is why a lamp by the edge
reads up to 1.21 times a lamp in the middle: it stands for the whole frame, not for each place in it.

The scene outside has to be guessed, once, on the first far layer. It is the geometric mean of the light over
the outer quarter of the height (`GLARE_EDGE_DEPTH`), going in from that edge along the same row or column. An
even wash goes on exactly even, and a lamp at the edge has dark behind it, so none of it is invented outside.
It is a shortcut, since no camera pass can know what is out of frame. In a model on the CPU, against a known
outside, it is right to 2% on black, and at most 12% off beside a lamp an eighth of the height wide at the edge
of a dimly lit ground, where carrying on the edge pixel is 68% off.

**What it measured** (`npm run lenstypes`, section 7, software WebGPU, 512 px; the halo over the law):

| | main | this | asked |
|---|---|---|---|
| lamp in the middle, 0.5 / 0.6 / 0.66 / 0.69 of the height | 1.437 / 1.678 / 2.032 / 2.224 | 0.973 / 0.982 / 0.993 / 0.993 | 1 within 15% |
| lamp near a side, 0.3 to 0.88 | 1.761 rising to 2.836 | 1.535 falling to 1.456 | 1.47 within 15% |
| small lamp at the frame's edge, 0.1 to 0.7, over the middle lamp's | 1.796 to 3.246 | 1.132 to 1.205 | 1 to 1.25 |
| the same, a lamp an eighth of the height wide, 0.3 to 0.7 | 2.262 to 2.532 | 1.120 to 1.192 | 1 to 1.25 |
| an even frame, darkest and brightest pixel | even | 1.000, 1.000 | within 1% |

20 of 23 lines pass on main with the new lines in, 23 of 23 with the fix. `hdr`'s Bloom line, a dark patch
beside a bright border, reads 1.58 times against main's 1.57 (it asks for 1.5). `classiclens`, `glarelight`, `hdr`,
`thinlens`, `shutter`, `irisbokeh` and `focus` pass unchanged.

**What it does to a picture.** With Lens fully up (768 px, levels of 255) the mean change is 0.6 under Physical
light at Bloom 0.4, 0.6 with the Standard lens, 1.0 at Bloom 1, and no pixel moves more than 11. None of the
68 built-in looks turns the camera on, so no look changes; a performer's own Lens slider, or Lucky, draws it.

**Tried and failed.** Dividing each pixel, or each level, by the share of its blur that lay inside the frame:
an even frame is even and the law is bent again at the edge. Reading nothing past the edge: the law holds
and an even wash darkens about 10% into its corners. A mirror at the edge is the fold itself. The exposure on
the far layers alone tilts the law. Five far layers read 0.93 at half the height and six 1.37; seven settle.
Carrying on the edge pixel, or a blurred one, outside the first far layer turns a small lamp there into a bar
without an end (2.0 to 3.1 times the law). The least light of the stretch passes every lamp and gives too little
glare in a dark patch beside a bright border (`hdr` 1.45, red); the harmonic mean passes with nothing to spare
(1.51). A floor of 1e-5 under the mean's logs lit the outside of a black frame by itself (corner 1.58).

**Check changes** ("The Lens Types", `scripts/glareshape.mjs`): four new 38q-1d lines and four new films
(`full`, `hole`, `edge`, `blob`); no bar or input that stood moved. The first 38q-1c line used to print the outer rings as not
held; the new line holds them. `GLARE_FORMAT` moved from `src/gpu/camera.ts` to `src/gpu/glarePass.ts`,
same value. New in `src/gpu/wgsl/glare.ts`: `GLARE_EDGE_DEPTH`.

Not seen by them: the law is read on a square in green, so a halo drawn oval at 16:9 would pass, as before.

## Found
- **38q-1e** (XS, open): read the glare's cost at 4K on a real GPU
  (`docs/plan/needs/38q-1e-glare-cost-mbp.md`): 24 passes for 22, the added ones tiny.
- **14ab-5b** (S, open): `npm run framegroups` loses its device in a cloud session ("A valid external
  Instance reference no longer exists"), on main's own code as well, so there it reads nothing.
