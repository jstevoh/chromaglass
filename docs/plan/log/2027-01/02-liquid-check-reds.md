# The liquid checks red on main: two bugs in the counting, six checks behind looks the owner changed

Ships: 19ak-108

Eighteen liquid checks were red in the full runs of late December. Ten of them have a cause now.
Two were faults, and six described a look as it was before the owner changed it. The owner said
yes to bringing those six up to date (2027-01-02); no pass mark was made easier.

**Kick bubbles counted one kick twice** (`npm run kickbubbles`). The kick's air has been a cord's
hit since 38x-1, so its drive is above 0 on one step only. `stepDish.ts` also booked a chance on
the kick's own step and on the step its drops land, and wrote the drive back to 0: 192 chances for
132 kicks and a last drive of 0 on a Mac. A chance is the air opening now, or a kick where Sound
Drive really is 0. All 12 lines pass on the newer Mac: 38 of 89 kicks, 43% at odds of 45%.

**`npm run beadmask`** looked for one line of the frame that 19ak-30e wrote as two. It asks for
both now.

**The dish.** On 2026-12-26 the owner flattened Lava Pop's dish (Plate Shape 0.5, then 0.2, then
0.05). Three checks took the dish from the look, though what they ask is about the glass and the oil,
and their marks were measured on the domed one. Each names the dish (0.5) now:
MEASURED_DISH

**The closeup bubble's film** (`npm run filmlook`). The closeup's bubble was about 60% see-through
until 98ec642e made it solid, so its film shows more: colour added 2.70 to 4.57 in the cloud, and
4.7 on a Mac against a limit of 3.1. That limit is a quarter of the rainbow bubbles wore before
38h-6, read on the see-through bubble (12.5). The same rainbow put back reads 13.7 on the old
bubble and 22.5 on the new, 1.64 times as much, so the reference is 20.5; still a quarter of it.
The floor under "the film is still drawn" goes up with it, from 1.7 to 3.4.

**Two name lists.** `npm run shearthin` said no look sets Shear Thinning, and `npm run windblown`
that only Windblown sets a side gel. Windblown has thinned under its brush since 21q, and Stardust
Collapse wears a blue side gel at 0.90. Each is named; any other look that sets one is still red.

## Found

- **19ak-108** (S, shipped here): the eight reds above.
- **19ak-109** (M, open): `npm run fx` on the newer GPU. With no effect on, drawing through the effects
  changes single pixels by 29 to 43 steps of 255 (limit 10), and 1 step on the older Mac. Two runs
  of the same build differ by 8. It is not the HDR screen (`&screen=sdr` reads the same), nor the
  coarse or fine derivative (`dpdxFine` and `dpdxCoarse` everywhere both read red), nor the flip in
  the cloud (2 steps). Through the output pass it is 2 steps, so what differs is a plate drawn
  straight to the canvas.
- **19ak-110** (S, open): also `npm run fx`: a paused show draws the same frame twice with 1 step
  between them. It was 0 on both Macs at 09e1dbf7 and has been 1 since e64976fb.
- **19ak-111** (S, open): `npm run capdome`'s control, the capillary step as it was, no longer
  fails hard enough on a Mac (15.9 cells a step, needs over 16). df17ea31 (38h-16cy-6) rewrote the step both
  arms share and made it gentler: in the cloud the control went 19.0 to 17.4 at that commit. The
  app's own arm passes. The control wants the whole old step put back, not one Gaussian of it.
- **19ak-112** (M, open): still red with no cause found: `forces` (aspect 2.500 to 2.493, asks
  over 0.01), `oillift`, `grating`, `foam`, `mixer`, `focus`, `pools`, `neonmix`, `dropcolour`
  (edge at 0.56 of the darker liquid, asks 0.6; the same twice on a Mac), `lace` line 8, and
  `bodies`' lamp-dark line (6.4e-3 a cell on a Mac, 0 in the cloud). `grainedge` stops at
  "too few edge and body pixels" (grainedge.mjs:134). `airblow` and `airlens` are 19ak-66d's.
