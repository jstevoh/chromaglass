# 38w-19: a held Press on a domed plate comes to rest

Ships: 38w-19

**38w-19.** A Press held on a domed plate never came to rest: in the lab, on Classic's glass at
a pressure of 0.4 and a 0.2 dome, the far plate's speed over six sixties of held steps read
3.43e-3, 2.67e-4, 2.60e-4, 3.61e-4, 4.59e-4, 5.28e-4, climbing for as long as the hand stayed,
where flat fell to 4.54e-5. The check that found it runs the old plate (Thin Gap off: the lab's
glass has no `thinGap`), and that is the only plate with the fault. The Thin Gap, on in every look
since 2026-10-03, came to rest on the 0.2 dome already (6.6e-5, lab); on a 0.6 dome its film is
still draining when the hold ends (38w-19d below).

The cause was the squeeze film's push on the liquid, `squeezeVelBuf` (gap.ts). It added Darcy's
flow, `−(h²/12ν)∇p`, to the velocity every step. Darcy's law is the speed a film settles at
once friction against the walls has used up the push, and the old plate's liquid has no wall
friction, so nothing took that flow back and each step's was laid on the last. Flat, that did no
lasting harm, because under a round press `h²∇p` is a pure gradient and the projection removes
it. On a dome the gap varies with the plate's radius and the pressure with the press's, so the
push has a curl, `∇(h²) × ∇p`, which no projection removes. It piled up for as long as the two
cells on the press's rim went on closing (the review of #1459 found them). The push is now the
one a frictionless liquid takes from a pressure, along `−∇p` with one weight for the whole plate
(the Darcy weight at the cover, so its size on the flat plate it was tuned on is unchanged). It
is a pure gradient, so the projection's own squeeze source carries the film's lasting effect.

Lab (`scratch/hp-dome.mjs`, Classic's glass, pressure 0.4, far speed per sixty held steps):

| plate | before | after |
|---|---|---|
| flat | 3.29e-3 … 5.89e-5, 4.54e-5 | 3.29e-3 … 5.43e-5, 4.12e-5 |
| 0.2 dome | 3.43e-3, 2.67e-4, 2.60e-4, 3.61e-4, 4.59e-4, 5.28e-4 | 3.43e-3, 3.12e-4, 1.72e-4, 9.57e-5, 5.58e-5, 3.82e-5 |
| 0.6 dome | 2.25e-3, 6.18e-4, 4.76e-4, 6.64e-4, 8.10e-4, 9.18e-4 | 2.26e-3, 6.87e-4, 1.93e-4, 1.07e-4, 6.05e-5, 3.71e-5 |

`npm run heldpress` now holds the press on a 0.2 dome, a 0.6 dome (Comet River's), flat at a
pressure of 0.4, each against the bars the flat press already had (the press's squish now also
follows the glass's Thin Gap setting, so a line on the Thin Gap would test the plate it names).
`npm run heldpress` (lab, far speed once the press is steady, bar 3e-4):

| line | main | this PR |
|---|---|---|
| flat, Classic's glass | 4.64e-5 | 4.28e-5 |
| trapped bubbles | 1.83e-5 | 1.87e-5 |
| 0.2 dome | **4.81e-4, red** | 4.29e-5 |
| 0.6 dome | **8.41e-4, red** | 4.40e-5 |
| flat at 0.4 | 5.69e-5 (0.39 from the press) | 5.25e-5 (0.42 from the press) |

16 of 18 lines on main, 18 of 18 here. Flat at 0.4 already passes on main: the 0.51 from the
press the plan recorded no longer reproduces.

Tried and dropped: Stefan's law on the old plate's press (worse everywhere: flat 2.60e-4, 0.2
dome 9.87e-4, 0.6 dome 1.50e-3). The squeeze pressure solved as the real Reynolds equation,
`∇·(h³∇p) = 12ν ∂h/∂t`, cut the 0.2 dome's rise threefold and left the 0.6 dome rising
(5.98e-4), because the pressure was never the fault; it has no lasting effect once the push is a
gradient, so it is not shipped.

## Found
- **38w-19b** (S, open): Classic back on its dome and its pressure. Classic went flat
  (plateCurve 0) and down to platePressure 0.25 to keep heldpress green, but heldpress ran the
  old plate while Classic plays on the Thin Gap, which rested on a dome all along. Put back 0.2 and
  0.4 (src/presets.ts lines 72 and 92) once the owner has seen the domed Classic filmed.
- **38w-19c** (S, open): the old plate's squeeze sweeps (`SQUEEZE_SWEEPS` red-black passes and the
  push, fluid.ts's squeeze stage) now change the liquid only until the first projection, since
  their push is a gradient that projection removes. Drop them on the old plate to save the
  dispatches, after measuring that heldpress and presslift do not move.
- **38w-19d** (S, open): on the Thin Gap, a press held on a 0.6 dome is still draining its film
  when heldpress's hold ends: far speed 2.03e-3, 8.30e-4, 4.74e-4, 2.91e-4, 1.98e-4, 1.46e-4 per
  sixty steps (falling, about 0.7 each), 118 cells still closing, and the far flow radial (0.97
  of it about the middle), so heldpress's "stopped closing" line would fail there (lab,
  pressure 0.4). With no press the same plate is still. Work out the drain time Reynolds'
  equation gives for that gap and dome, check the Thin Gap matches it, then add the 0.6 Thin Gap
  line to heldpress with a hold long enough for that drain.
- **38w-19e** (S, open): the two cells on the press's rim that the review of #1459 found still
  close at a steady rate on the old plate's 0.6 dome (sum −0.093 a second after 360 held steps,
  lab), where a film under Stefan's law slows as it thins. Since 38w-19 their squeeze no longer
  moves the far plate (3.7e-5), so this is a wrong film, not a moving plate: find why those two
  cells do not slow (the press's clamp against the dome's rest gap at the rim, gap.ts) and make
  them.

## Notes
- **38w-19**: the 2026-12-11 review asked for a fix that "keeps h²" because `∇(h²)×∇p` is the
  real Hele-Shaw vorticity. It is, in a film whose flow is set by friction against the walls,
  which the Thin Gap models and the old plate does not; there the h² flow, added every step,
  is what piled up. The plan's text said "the thin gap" for the plate heldpress runs; it is the
  old plate.
