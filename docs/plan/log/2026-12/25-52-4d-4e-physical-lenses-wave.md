# Physical light: its lenses are held to the lens law, and the shaken dish's wave reads smoothly on any plate

Ships: 52-4d, 52-4e

Two of section 52's open rows could be built in a cloud session inside the light's own files. The
other five each wait on something this thread could not give them and have a needs file (Notes).

**52-4d, the trace's light under Light = Physical, held to a known answer.** The surface pass has
traced the lamp through the top and through the oil's underside since 52-4c, but `npm run caustics`
only ever read Classic's trace: nothing said the Physical tail focuses where a lens of that shape
focuses, or that the display would find the tail where the pass wrote it. Line 12 now does. A dome in
the top glass (a water lens, f = Rc / (nW − 1) = 120.1 mm) and a dome of oil under a level top (an
oil-in-water lens, f = Rc / 0.137 = 240.9 mm) are each traced at three throws, −0.5 f, 0.3 f and
0.5 f, and the brightness at the middle is read against the thin-lens law 1 / (1 − z/f)²: the top
reads 0.438, 2.097 and 4.104 against 0.444, 2.041 and 4.000 (f read back as 0.979, 0.970 and
0.987 f), the oil 0.446, 2.110 and 4.139 (1.004, 0.963, 0.983 f). At f itself the middle stands at
15.4 and 21.2 lamps, so the cone does come to a point; the tail's header is read word by word (side
256, mesh 128, the throw it was traced at) and the light kept is within 2% of what went in. The
oil's dome stands off the plate's middle (0.375, 0.5625) and is read where it stands, with the spot
that a transposed read would look at holding one lamp's worth (1.000), so a flipped or swapped tail
fails. A third line takes the trace out, traces again, then sets Focus 0.5 with no rack, and requires
the header cleared each time nothing is traced (after a traced frame, so a stale header would show)
and Classic to keep no surface buffer. A fourth draws line 6's plate under Physical at Focus 0.8 with
the trace and with it taken out: 7.92% of the plate differs by 8 levels or more (bar 1%), so the
display does read the tail the pass wrote. `npm run caustics` 11 of 11 before, 15 of 15 now; its
control `-- --first-order` fails 10 of the 15 (lines 3, 4, 6, 7, 8, 10 and the four Physical lines). The back plate's caustics (52-8c) merged first with its own lines 12 and 13, so the four Physical lines are line 14 on `main` and the check reads 17 of 17 (Notes). Faults made by hand each failed the right lines and were put back: the oil's
index 1.47 → 1.40 (oil read 2.05, 1.95, 1.91 f, alone), the top refracting into 1.1 instead of water
(top 1.53, 1.48, 1.55 f and the oil with it), the tail read one cell late (both middles 0.000), and
the header's clear removed from `src/gpu/plate.ts` (the taken-out frame kept the last trace's throw
and mesh, 14 of 15). No shader changed for this row: the trace was right. Only the front layer's half
of the tail is exercised (Found, 52-4d-3).

**52-4e, the shaken dish's wave under Physical.** The surface pass lays the Faraday wave (solved on
its own 256 grid) on layer 0's height and differences it for slope and curvature. It read the wave
along straight lines between samples, so on any plate finer than 256 the slope stepped at every
sample and the curvature was the step's, not the wave's. Measured with a wave of known shape, lopsided
on purpose so a mirrored or transposed read cannot pass (17 waves across the dish one way and 15 the
other, each with its own phase, 20 micrometres), as RMS error. The plate differences the height at its
own cell spacing, so even a perfect read gives the stencil's share of the true slope and curvature;
the check compares with that, the stencil's own reading of the true wave, and prints the error against
the wave itself beside it. Before, slope then curvature: 256 plate 0.02% and 0.02% (2.6% and 1.3%
against the wave itself, all the stencil's), 384 plate 2.96% and 13.87% (4.0%, 14.0%), 512 plate
2.85% and 7.53% (3.5%, 7.7%). `etaAt` now reads a cubic through the samples (Catmull-Rom: it passes
through every sample, so a wave on its own grid is read as before, bit for bit, by an early return
that is a speed shortcut and changes no value). After: 256 unchanged; 384 slope 0.26%, curvature
2.72% (1.2%, 2.8%); 512 slope 0.15%, curvature 7.17% (0.7%, 7.2%). `npm run surface` gained line
(g), the three plates, barred against the stencil's reading at 0.5% and 0.5% (256), 1% and 4% (384)
and 1% slope (512); its curvature at 512 is printed, not barred (Found, 52-4e-3). On `main` the 384
and 512 lines fail (13 of 17); with the change 15 of 17, the two left being red on `main` as well
(Found). `-- --control=flat` fails all three (g) lines, `-- --control=mirror` too (10 of 17: its slopes read 195 to 199% out, the sign turned). A B-spline was not
used: unfiltered it does not pass through the samples and would stand a 16-wave pattern 2.5% low and a
32-wave one a tenth low.

One review by the check skeptic before the push found the first cut of both checks symmetric (a dome
at the middle, a wave the same both ways), the display's read of the tail unchecked, the cleared
header never seen to fail, and the 256 line compared with the exact derivative so its bar had to be
loose. Each is closed above except the back layer's half of the tail (52-4d-3).

The row's second half, the display's own light from the wave under Physical, was not built, because
what the row proposes has been overtaken: see 52-4e-2.

Read on software WebGPU only; the Metal reading is `docs/plan/needs/52-4d-4e-physical-light-mbp.md`.
No control and no setting changed, so there is nothing for the phone.

## Found

- **52-4e-2** (S, open): under Light = Physical with the trace on, the shaken dish's lensing may be
  drawn twice: once in the traced tail (the wave is in layer 0's height) and once by `faradayOver`
  in `src/gpu/wgsl/plateThinFilm.ts`, which reads the wave's own ray map (48f-11) on `U.faraday`
  alone. Suspected from reading, not measured. Measure first; if twice, one owner (the trace). The
  row's own proposal, a local `1 − lens · κ` from the surface buffer, is the law 48f-11 retired for
  its dark bands, and the buffer's `kappa` has no reader today.
  `docs/plan/needs/52-4e-2-faraday-twice-under-physical.md`.
- **52-4e-3** (S, open): a cubic through the samples has a second derivative that jumps at each
  sample, so on a plate at exactly twice the wave's grid (512) the curvature stays 7.2% out (7.5%
  before). A
  prefiltered B-spline is smooth to the second derivative and still passes through the samples; bar
  the 512 plate's curvature at 4% with it. `docs/plan/needs/52-4e-3-wave-read-c2.md`.
- **52-4d-3** (S, open): the back layer's half of the Physical tail has no check. The pass writes its
  throw at the header's third word and its texels after the front layer's, and the display picks it
  by `P.offset > P.hdr + 4u` (`src/gpu/wgsl/caustic.ts`); line 14 only ever traces and reads the
  front layer. A lens on the back plate, read the same way, would close it; it sits with 52-8c.
- **52-4d-2** (S, open): `npm run caustics` line 14 reads the focal length by the lens law away from
  focus because the peak itself reads 8 to 16% long: the lamp's disc (0.02 of the throw) pulls the
  brightest plane toward the lens, z = f / (1 + (0.02 f / a)²), and the mesh's cells set the rest.
  The law reads about 3% short of f. A finer top-tier mesh (52-8b) should close both; when it lands,
  tighten line 14's 6%.
- **52-8e** (noted, closed by its own pull request while this one waited): `npm run surface` (c)
  "Physical with its surface held" (front disc 0.025 px against 0.02) and (f) "the front plate's own
  disc" (−0.402 px against 0.288) were red on `main` at `525d21a` in the cloud, with and without
  this change, and were not touched here. The pull request on 52-8e and 53-16g merged first; with
  `main` at `60b94df` merged in, `npm run surface` reads 17/17 (exit 0) with this change's three
  (g) lines unchanged (0.02%/0.02%, 0.26%/2.72%, 0.15%), and `npm run caustics` 15/15.
- **52-8c** (noted, merged first): its two back-plate lines are `npm run caustics` 12 and 13, so this
  change's four Physical lines are line 14. With `main` at `d95e548` merged in the check reads 17/17
  in the cloud (about 21 minutes on software WebGPU; line 13 alone takes over six), the two lenses
  read back as before (0.979, 0.970, 0.987 f and 1.004, 0.963, 0.983 f) and the drawn plate moves
  8.15% by the trace (7.92% before 52-8c).
- **19ak-40** (found here, fixed on `main` first): on `main` at `b879cc0` lab48 added to 18.4 of
  its 18 minutes (caustics 2.2 and viewers 8 joined it the same night from two pull requests),
  which failed `node scripts/checks.mjs --selftest` for every pull request cut from it. Another
  pull request moved the caustics check to lab6 before this one merged (15.2 there at 2.2); this
  one keeps it there and raises it to 3.2 for line 14's four checks (lab6 16.2). Its 3.2 minutes are an
  estimate (main's 2.2 for 13 lines, plus 1.0 for line 14 scaled from the cloud run): raise it from
  main's first run if that reads longer.

## Notes

- **52-7** spectral colour: nothing in it fits the light's own files; it waits on three choices of
  the owner's (dye channels three or six, the Airy film as default, retiring Lamp Ground) and then
  crosses four domains' exports. `docs/plan/needs/52-7-spectral-colour-owner.md`.
- **52-2b** exposure: a dial or a meter is the owner's choice; a dial at today's 1 could ship first.
  `docs/plan/needs/52-2b-exposure-owner.md`.
- **52-10b** the rest of the camera: needs its two known-answer checks first (a stock's published
  curve read back; accumulation's noise falling as 1/√N). `docs/plan/needs/52-10b-camera-rest-checks.md`.
- **52-10c** sensornoise line 5's real-render control: buildable in the cloud, outside this thread's
  files, and already in the 2026-12-23 list of owed red lines for Antigravity.
  `docs/plan/needs/52-10c-sensornoise-held-control.md`.
- **52-11b-2** fold by subgroup: buildable in the cloud as far as compiling goes, in the pressure
  kernels and the wgsl harness's entry, outside this thread's files.
  `docs/plan/needs/52-11b-2-fold-by-subgroup.md`.
