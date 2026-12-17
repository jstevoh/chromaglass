# 53-3k: why two drops join slower at thirty steps a second, and a guard on it

Ships: 53-3k

**Found the pass.** Two discs of Classic's oil (R 20, 4 cells apart, 256², thin gap, Film Hold
0, read every step as the oil between them past one half) join in 0.642 s at 120 steps a second,
0.767 s at 60 and 0.933 s at 30 (SwiftShader, e0f338e): 30 takes 1.217 of 60's seconds and 60
takes 1.195 of 120's. Each suspect changed alone at 30 steps a second, by hand in scratch:

| Changed at 30 | Joins | |
|---|---|---|
| nothing | 0.933 s | |
| the carry's substeps, 1 → 7 a step (Courant 0.4 → 0.3 and lower) | 0.933 s | the trace identical, ruled out |
| THREAD_PULL doubled | 0.933 s | ruled out |
| CAP_LEAK 0 (and at 60: 0.650 s) | 0.833 s | the same 28% gap, ruled out |
| sixty's spread width (S·½ into spreadOf) | 0.800 s | most of the gap |
| Oil Tension 0 (at 60) | never in 1.5 s | the join is the tension's |

The capillary pull is one semi-implicit step a solver step (capFace.ts, Hysing's P = P' + G(2K −
K' − P')). It is stable only because the curvature is first spread by a Gaussian whose width grows
with S = MσΔt (capSpreadFor, about S^⅓: 2.24 cells at sixty's S, 2.91 at thirty's), and the wider
spread damps a neck's short waves harder each second: by the step's own roots, k 0.6 and 0.8 a cell
decay 43 and 12 a second at 30 against 49 and 84 at 60. Sixty's width at thirty breaks the step's
stability bound (g(3μ+2) ≤ 4), so it is a diagnosis, not a fix, and even an ideal 1/(1 + μ) step
is paced by its step (about 18% at k 0.4). Holding it to seconds is 53-3k-1.

**`npm run joinpace` (lab21, 4/4, about 5 min on SwiftShader).** The join is read where the
oil between them crosses one half, interpolated between the steps either side. The plate laid whole
and apart (oil 1.000 at both centres, −0.001 between), Σc kept (drift 0.000%, bar 0.1%); 60 joins
in 0.5 to 1.0 s (0.765 s); 30 against 60 and 60 against 120 within a factor 1.3 either way (today
1.200 and 1.193: 120 at 0.641 s, 30 at 0.918 s), a guard that the gap does not grow until
53-3k-1 brings the bar to 1.05. The controls fail it: tension off never joins (the oil between
them 0.000), and thirty's plate with only its paced passes' seconds (magnetSeconds: the
Cahn-Hilliard plan, the film) handed as sixty's, as oilpace's control does, joins at 1.548 s,
2.023 of 60's. That control is measured, not built in: the frame's dt stays thirty's. It also says
the Cahn-Hilliard step carries most of the join, so 53-3's pacing it in seconds is what keeps
today's gap to a fifth. capFace.ts gains a comment saying the same beside the step's derivation
(comment only: the file's compiled code is byte-identical).

## Found
- **53-3k-1** (M to L, open): hold the tension's pace to seconds. Either the tension implicit in
  the thin gap's pressure solve (p − σΔt ∂s(M ∂n p) = σκ on the edge, the Bänsch/Hysing coupling,
  so no spread is needed for stability), or the capillary chain and the flow it drives stepped at
  sixty's Δt whatever the frame rate (as costly as running at 60, which is what the governor's 30
  saves). Done when `joinpace`'s PACE_MOST comes down to 1.05 and still passes, at no more than
  one flow solve a frame.

## Notes
- **53-3k**: shipped as the cause found and a guard; the pace in seconds is 53-3k-1. The item's
  numbers (0.93 s and 1.11 s) were read before e0f338e's merges; the same plate now joins at
  0.767 s and 0.933 s, the gap the same fifth.
- **53-5b-3** (the governor's 30 on the Air): drops there merge about a fifth slower in seconds
  than on the Pro at 60 or 120 until 53-3k-1.
