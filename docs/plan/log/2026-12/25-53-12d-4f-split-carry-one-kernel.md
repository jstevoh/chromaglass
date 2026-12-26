# The split carry's two substeps are one kernel, and Classic opens on 51 pipelines

Ships: 53-12d-4d, 53-12d-4f

The bar on Classic's opening is 52 pipelines asked of WebGPU before the first step. Main sat on it with
no room: 51 after `25-53-12d-4-opening-at-51.md`, then 52 when a later PR added one. This takes it back
to **51**. Of the items this began from, 53-12d-4a to 4c and most of 4d had already shipped; what was
left of 4d was fusing kernels that run in pairs, which is 53-12d-4f.

**The pair fused.** On a thin plate the dye is carried in short substeps, split into the share the
water carries and the share the oil holds. The first substep reads the whole dye and splits it; the later
ones carry the shares on. They were two kernels, `bodyAdvectSplitSub` and `bodyAdvectSplitOnSub`, with the
same bindings and all but a few lines the same. Now `bodyAdvectSplitSub` is told which substep it is by
one number in its arguments (`A.a.z`, 1 on the first). The flux, the hold and the join are untouched, so
the liquid is carried as it was. The phone runs the same engine and has this with no code of its own.

**What the branch costs** (`splitcarry`, the thin plate's carry, against four passes apart):

| | two kernels | one | bar |
| --- | --- | --- | --- |
| the owner's Mac, 3 runs each | 0.219 to 0.226 ms, 0.65 to 0.67 of apart | 0.233 to 0.238 ms, 0.69 to 0.71 | 0.95 |
| software WebGPU | 58 to 61 ms | 102 to 104 ms | the Mac's to judge |

About 4% of that one pass on Metal (0.01 ms a step). Software WebGPU behaves as if it pays for both sides
of the branch. The check's "and cheaper" line is red there on main too (1.05 to 1.07 of apart, bar 0.95);
with one kernel it reads 1.76. `splitcarry` runs on a Mac in the sweep, and Metal's figure is its verdict.

**What the opening gains.** Ten cold openings of Classic on the Mac, main and this branch in turn, three
minutes' rest first and 90 s before each, no thermal limit in any:

| | main (52) | one kernel (51) |
| --- | --- | --- |
| first step, median | 5.50 s (5.44 to 5.57) | 5.39 s (5.35 to 5.48) |
| building pipelines, median | 3.29 s (3.22 to 3.34) | 3.18 s (3.15 to 3.20) |
| longest wait for a frame | 1.18 s | 1.18 s |

Five pairs, one kernel minus main: -0.12, -0.22, -0.05, -0.16 and 0.00 s. A tenth of a second, small and
in one direction. An earlier set, all of main first and then all of this branch, read 7 to 10 s against 11 s:
the Mac was slowing as the runs went on (main itself read 11.08 s when run again afterwards). Openings
are compared in turn, rested, or not at all.

In the cloud: `openingtime --bar` 3 of 3 at 51 (52 before), `carryheld` 163 ok before and after,
`substeps` 17 ok, `oilride` 9 ok, `bodydecay` 8 ok. `encode` is 36 of 37 on main and here, its one red the same
(H2c-2, 193 against 184).

**The other pairs 4f names.**
- `carryCourant` with `carryPlan`: already one kernel since 53-12d-3b (`carryPlanOnce`).
- `surfaceAdvect` with `surfaceAdvectOn`: left as two. Their bindings differ (one writes the faces it reads,
  the other only reads them), which is what 52-13a-1 did to save memory traffic each step, and both already
  build behind the show, so fusing them would take nothing off the opening.

**The Mac's reading of the opening's late parts** (the need `53-12d-4-opening-mac.md`, answered
here and removed).
Seconds after Classic's first step, three cold openings of main, with the longest gap between frames in
the second after each start:

| part | starts | longest gap |
| --- | --- | --- |
| the oil's own pull (`capFace`) | 0.82 to 0.99 | 16.8 ms |
| Film Hold (`filmDrain`) | 1.23 to 1.51 | 16.8 ms |
| the colour's diffusion (`dyeDisperse`) | 3.47 to 4.84 | 33 to 50 ms |
| heat carried with the liquid (`heatPack`) | 5.08 to 6.41 | 16.8 ms |
| the slump | 6.11 to 7.34 | 16.8 ms |
| levelling (`surfaceHeight`) | 7.51 to 8.44 | 16.8 ms |

`mixPour` never came up, most likely because nothing was poured.

**The films of it.** One cold opening of main on the Mac for each look, 14 s at 55 to 56 frames a second, read by
eye round each start and as the mean difference between neighbouring frames (0 to 255, from the canvas).
These two openings started the parts sooner than Classic's three above did.

| look | part | starts | seen | difference between frames |
| --- | --- | --- | --- | --- |
| Lava Pop | levelling | 3.80 s | no pop or slide in the oil's highlights | 0.196, 0.193, then 0.192, 0.187 |
| Splodascope | the oil's own pull | 0.89 s | nothing at the start | no rise above 0.27 in the next second |
| Splodascope | Film Hold | 1.11 s | nothing at the start | no rise above 0.27 in the next second |
| Lava Pop | the oil's own pull | 0.77 s | **the drops sit nearly still, then all start rounding off about 0.09 s later** | 0.051 to 0.365 in one frame, peak 0.436 |

Splodascope's figures leave out frames that follow a skipped one, which hold two frames of motion. The
last row is 53-12d-4i.

`STARTUP_COLD=1 npm run startup` on main: 8 of 10. Part 3 ok (nothing built on a frame, 32 looks). Part 2 red
(48 pipelines waited for where the old way built 74) and part 5 red (looks wait for 33 to 66 and
some ask for kernels they did not wait for): both are the rules 53-12d-4e is open to settle.

## Found
- **53-12d-4g** (S, open): levelling starts about 8 s after the first step, where it was 1.2 to 1.4 s before
  more parts were put behind the show; it is last in that queue. The film shows no pop when it starts
  (3.8 s in that opening), so moving it up is for the look being whole sooner, not to hide a jump.
- **53-12d-4h** (S, open): every cold opening on the Mac has one gap of 217 to 250 ms about 0.04 s after the
  first step, on main as well, and the colour's diffusion starts with a gap of 33 to 50 ms. Find what holds
  the frame.
- **53-12d-4i** (S, open): in Lava Pop the drops can be seen to start moving all at once, about 0.09 s after
  the oil's own pull (`capCurve`, `capSpread`, `capVote`, `capFace`) is built, 0.77 s after the first step. The
  timing points to those parts but it is one film, not proof: film it again with their start held back and see
  whether the motion moves with it. If it does, build them before the first step (four pipelines, and the
  bar has room for one) or ease the pull in from nothing over its first half second.

## Notes
- **53-12d-4e**: part 5 on the Mac names, asked for and not waited for: Classic the plate's blit; Comet blit,
  `stirSource`, `stirFlow`, `hsLiftSource`, `hsLiftRelax`; Galaxy `stirSource`, `stirFlow`, `hsLiftRelax`; Cyberpunk
  `surfaceWrite`, blit, `hsLiftSource`, `hsLiftRelax`; Acid Trip blit, `hsLiftSource`, `hsLiftRelax`; Bass Drop blit,
  `stirSource`, `stirFlow`, `hsLiftRelax`. Waited for and asked for by none: the air's splat, `mixUpdate`, `filmAdvect`.
- **53-12d-4f**: tried for the software cost and dropped: loading both textures always (110 against 86 ms), one branch
  at the top with a copy of the work for each substep (123 against about 70), splitting once in a pass
  beforehand (`encode` allows no more passes a step: 193 of 193), and a WGSL `override` (two pipelines again).
  Not tried: reading the 13 to 20 distinct cells a cell needs once, in place of about 60 loads.
- **53-12d-4**: the opening has one pipeline of room under the bar again.
