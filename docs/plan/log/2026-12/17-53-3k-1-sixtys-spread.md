# 53-3k-1: two drops join at sixty's pace at every step rate

Ships: 53-3k-1

**What paced the join.** 53-3k found that two drops took a fifth longer to join at thirty
steps a second than at sixty, because the capillary step spreads the curvature by a Gaussian
whose width grows with S = MσΔt (capSpreadFor, about S^⅓), and a wider spread irons out a
neck's short waves harder each second. The item asked for the tension in the pressure solve.
Worked through first on paper, any one step a frame inside the linear stability bound
(backward Euler, Bänsch's, an exponential φ1 step) still leaves about 15% of the gap: the
spread, not the time stepping, sets the pace. So the step stays Hysing's, one flow solve a
frame as before, and every rate spreads a body's or film's edge at sixty's width:
`capSpreadFor(S · capPaceOf(Δt))`, capPaceOf = max(½, 1/(60Δt)). Since S ∝ Δt that is sixty's
S at any rate; past 1/30 s (a stall) a step keeps half its own. Sixty is unchanged to the bit
(1/(60·1/60) is exactly 1). The linear bound is conservative by more than 2× in measurement,
and every edge wave check below holds at thirty with sixty's width.

| SwiftShader, lab | before (main) | after |
|---|---|---|
| joinpace: 120 / 60 / 30 join | 0.641 / 0.765 / 0.918 s | 0.756 / 0.765 / 0.790 s |
| 30 against 60, 60 against 120 | 1.200, 1.193 (bar 1.3) | 1.032, 1.013 (bar **1.05**) |
| filmrate at 30: fastest face growth | 2.30× (2.73 → 6.26) | 2.25× (2.73 → 6.14), bar 2.4 |
| capwave other wave | 0.23 cells | 0.22 cells |

joinpace's controls still fail it (tension off never joins; thirty handed sixty's seconds
joins at 2.023 of sixty's). The thread law (`spreadOf(S * slow)`) is untouched.

## Found
- **53-3k-2** (S to M, idea): a narrower spread at sixty itself, for a sharper pull and faster
  joins everywhere. The pace is set by the spread, not the step, so this needs a stabler step
  than Hysing's (the pressure-coupled one 53-3k-1 first named); judged on looks, not pace.
- **47z-2e** (S, bug): `npm run filmhold`'s "the hold makes and loses no oil" is red on main
  on SwiftShader (8d69dd5: 9377.2 → 9041.8, 3.6%; its no-hold control loses 4.3%), the same to
  the digit on this branch, whose 60-step plate is unchanged. Find where the crowd's oil goes.
- **53-3k-3** (S, idea): a law-off arm for `npm run joinpace`. Its stepped control hands the
  capillary pull sixty's S too, so it can never go red because of `capPaceOf`; today only the
  1.20 read before this item shows the band failing without the law. A lab-only switch that
  makes `capPaceOf` return 1, run at thirty, would show it on every run.

## Notes
- **53-3k-1**: 120 steps a second now joins at sixty's pace too (0.756 s against 0.641 before),
  so no rate joins faster than the look the presets were tuned on. Metal's read of joinpace and
  filmrate at thirty waits in docs/plan/needs/53-3k-1-joinpace-mac.md.
- **53-3k**: `npm run joinpace`'s PACE_MOST 1.3 → 1.05, as the item said, and line 3 now bands
  30 against 120 as well (1.045). The margin at thirty is about 1.7% on SwiftShader, so Metal
  may read near the bar.
- **53-5b-3**: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
