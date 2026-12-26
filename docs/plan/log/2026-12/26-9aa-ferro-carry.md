# 9aa, the rest of it: the ferrofluid keeps its edge while it is carried

Ships: 9aa

**What was wrong.** 9aa's first part (`25-9aa-ferro-haze.md`) said Ferro Paint was lit again. That
was read in the lab, just after the pour. Filmed in the running app it had only gone from almost all
black to mostly black: 79% of the plate near-black 25 seconds into a song. The ferrofluid's share
itself was wrong, not its drawing: a haze of a few hundredths to a half over about 60% of the dish.

**Where it came from.** Parts of the step were switched off one at a time, Ferro Paint at 256² in
the lab, 48 steps after the pour. The clear part of the dish starts at 46.0% of the plate.

| 48 steps on | clear dish | brightness |
| --- | --- | --- |
| as it was (minmod carry) | 30.0% | 0.424 |
| nothing carried | 44.1% | 0.612 |
| **superbee carry (ships)** | **37.5%** | **0.516** |
| superbee in the edge sharpener's reading too | 31.4% | 0.446 |
| superbee carry, no separation step | 43.8% | 0.534 |

The step that carries the ferrofluid with the flow (`phaseAdvect`) used minmod, the most diffusive
of the limiters. Along an edge it falls back to first-order upwind, which is a diffusion the liquid
does not have, and what it leaves outside the edge is too thin for the separation to collect. It now
uses superbee, as the oil's own share has since 38w-27: two liquids that do not mix keep a sharp
boundary wherever the flow takes it. The amount of ferrofluid is still exact.

`phaseCompress`, which puts back what a carry blurs, keeps reading minmod's slopes on purpose; the
fourth row is why, and its comment says so.

**In the running app** (Metal, one run of each, before is 9aa's first part):

| Ferro Paint | brightness | near-black |
| --- | --- | --- |
| 25 s into a song | 0.018 to 0.122 | 79% to 46% |
| 70 s into a song | 0.011 to 0.081 | 84% to 49% |
| 25 s, silent | 0.024 to 0.155 | 80% to 45% |
| 70 s, silent | 0.020 to 0.164 | 80% to 48% |

The control is the same probe on this branch's own parent, where the limiter is the only difference:
brightness 0.020 and near-black 79% at 25 s into a song, 0.011 and 83% at 70 s, dark at all ten
readings. Nothing else merged since 9aa's first part lit the look.

Solid ferrofluid is about 39% of the dish and is meant to be black, so most of what is left is the
look itself. The rest is 9aa-5 and 9aa-6.

**The Metal checks, and the limits that moved.** Fifteen ferrofluid checks, one run each on Metal,
superbee against minmod. Three that pass with minmod failed with superbee. The owner compared films
of the old carry, a middle one and this one on 2026-12-26 and chose this, with these limits changed
to fit it:

| check | minmod | superbee | what failed | limit now |
| --- | --- | --- | --- | --- |
| ferrohold | 5/5 | 3/5 | slow drag trails the magnet 2.16 drop radii (bar 1.89); switching the sharpener off changes the held body by 4 (bar 13) | 2.28 and 2 |
| ferrorest | 6/6 | 5/6 | resting peak 1.0102 (bar 1.01) | 1.02 |
| ferroblack | 7/7 | 6/7 | 0.52% of the magnet-held liquid brown (bar 0.5%; minmod 0.43%) | 1% |

The drag's limit is midway between the run as it ships (2.16) and the same run without the momentum
step (2.39), which it has to fail; it was set the same way before. The drop is still falling behind
when that drag ends (1.59 at step 40, 2.51 at step 120), so the limit belongs to this window. The
sharpener has less to put back once the carry blurs less, 4.1 of the body against 23.4, so its limit
is half of that. A drop this small
holds about 1.021 inside at rest, from the pull of its own curved edge, so 1.01 was under what it
should read and 1.02 is not over. The brown share is counted against faults of 2.6% and 72%. The
reasons are in each script. No other limit in them moved.

Three variants were tried. None passes ferrohold: superbee in the carry and in the sharpener's reading
(slow drag 2.16), the gentler MC limiter in both (1.93), and MC in the carry alone (1.91).

ferrohold's bars are midpoints between runs measured with minmod at 384. The same drag on finer
grids, the edge held at one real width, one run each, slow drag / quick drag in drop radii:

| grid | minmod | superbee |
| --- | --- | --- |
| 384 | 1.74 / 6.97 | 2.16 / 7.55 |
| 512 | 2.35 / 6.77 | 2.25 / 7.19 |
| 768 | 2.77 / 7.04 | 2.31 / 7.14 |
| 1024 | 3.08 / 7.41 | 2.51 / 7.15 |

On the slow drag superbee moves far less with the grid, so minmod's 1.74 is a coarse-grid number. On the
quick drag minmod's coarse reading is the nearer one.

**Flicker.** Six 45-second films (Ferro Paint and Magnet Garden; minmod, a middle limiter, superbee):
25% of the frame never flashes together in any of them. A looser upper limit, the pixels
flashing out of step, reaches 4 for Ferro Paint with superbee. 6 to 9% of the change reverses on the next frame,
no more with superbee than with minmod.

**The check.** `npm run ferrofilter` gains a line: the clear part of the dish forty steps after
Ferro Paint's pour. Lost with minmod 14.6% of the plate, with superbee 8.0%, bar 11%. The line that
was there counts film thicker than this haze, and passed on it. No bar in this check moved. The first
line now also asks that the carry built, since a carry that does not build is skipped without a word
(with a deliberate shader error, 3 of 18 lines fail).

## Found

- **9aa-5** (M, open): the separation step itself spreads thin film at a carried edge. With superbee
  and no separation the dish stays as clear as with nothing carried (43.8% against 44.1%); with it,
  37.5%. Below a share of about 0.21 its energy well is convex, so film that thin is evened out, not
  collected. 9aa-3's mobility that falls to nothing in clear liquid is the likely cure: do them
  together.
- **9aa-6** (M, open): Ferro Paint loses ferrofluid while music plays, a mean share of 0.449 to 0.363
  in 70 seconds; silent it holds. The same with either carry. Real ferrofluid under glass stays:
  find which press, pour or magnet stroke takes it. The look also dims over the same minute (0.157 at
  10 s to 0.081 at 70 s) though it holds less black, so read the two together.
- **9aa-7** (S, open): the clear-dish line runs the carry's tile kernel for all but its first step, so
  a look with Thin Gap off, which takes the plain kernel, is not covered by it. Same limiter in both
  today; the line should pour once with the gap off as well.

## Notes

- **9aa**: `25-9aa-ferro-haze.md` closed it too early; this is the part its lab picture missed.
