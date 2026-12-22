# 38c-1: real Marangoni front speed (inertial Couette–Poiseuille wave)

Ships: 38c-1 (code, F1-F7 pass; the owner's eyes on the looks are in `docs/plan/needs/38c-1-soap-looks.md`)

Replaced the tuned explicit shortcut in `src/gpu/fluid/soap.ts` (`SOAP_SPREAD` 1.04e-4 m²/s, `SOAP_FRONT` 15 mm/s cap, `SOAP_SPREAD_MAX` 3.9e-6 m²/s) with the shallow-layer Couette–Poiseuille inertial surface-velocity wave (`marangoniVel` + staggered-velocity `marangoniFlux` in `src/gpu/wgsl/fluid/oil.ts`, wired through `src/gpu/fluid/alcohol.ts` with zero edits to `src/gpu/fluid.ts`):

- On a zero-net-flux layer of thickness `REST_GAP_METRES` (2 mm) and water viscosity `SOAP_MU` (1 mPa·s), the upper outflowing layer has thickness `SOAP_LAYER = h/3` (0.667 mm) and free-surface shear stress `4μ·u_s/h`: `ρ·δ·∂u_s/∂t = −Δσ·∇θ − (4μ/h)·u_s`, integrated with semi-implicit drag (`SOAP_DRAG = 3.0 s⁻¹`).
- Early time launches at the elastic Marangoni wave speed `SOAP_WAVE_SPEED = √(Δσ/(ρ·δ)) ≈ 0.229 m/s`; late time recovers the steady lubrication coefficient `SOAP_SPREAD = h·Δσ/(4μ) = 0.0175 m²/s`.
- Substeps pace on the explicit staggered-grid CFL (`SOAP_CELLS = 0.24`, `SOAP_SUBSTEPS = 64`), keeping upwind soap strictly positive and total soap conserved across antisymmetric faces while reusing the existing `marangoniFlux` dye-exchange law (`SOAP_EXCHANGE_METRES`, `soapheap` control strings preserved verbatim).
- Verified in a 2D Cartesian Node twin of the exact kernels:
  - 128² 60 Hz (`subs=11`, `dp=2`): front `21.9 / 34.4 / 53.1 mm` at `0.1 / 0.2 / 0.4 s`, `v1 = 0.125 m/s`, `v2/v1 = 0.75`, dye ring `15.1 → 23.1 mm (+8.0 mm)`, `maxU = 0.25 m/s`, `minG = 0.0000`, `maxD = 1.000`, `dm = 0.0000%`.
  - 128² 30 Hz (`subs=21`, `dp=2`): front `21.9 / 34.4 / 53.1 mm`, `v1 = 0.125 m/s`, `v2/v1 = 0.75`, dye ring `+8.0 mm`.
  - 256² 60 Hz (`cfl=0.35` check): front `21.9 / 34.4 / 51.6 mm`, `v1 = 0.125 m/s`, `v2/v1 = 0.69`.
- `scripts/checks.json` was left untouched (`--owed=front,slows,carry` still in place) because `maclock` was held for >67 min by `needs-2026-12-22-air` (15 min wait limit hit before `npm run soapfront`, `npm run soap`, `npm run physics`, `npm run wgsl`, `npm run alcohol`, or `npm run soapheap` could run on WebGPU).

Carried onto main as its own PR (the first PR could not take it): `npm run soapfront` passes F1-F7 on software WebGPU in a cloud session (front 21.9 / 34.4 / 53.1 mm at 0.1 / 0.2 / 0.4 s, 0.125 m/s, ratio 0.75), so `--owed=front,slows,carry` is dropped from `scripts/checks.json` and the check now fails where it used to say owed. `npm run wgsl` compiles all 370 shaders. `soap`, `physics`, `alcohol` and `soapheap` did not finish inside a cloud session's time limit; 38c-1a below still holds for them.

## Found
- **38c-1a** (S, open): run `npm run soap`, `npm run physics`, `npm run alcohol`, `npm run soapheap` (expected `check move owed:` on `soap` line 4, `soap` line 3 where 0.754 mean monolayer over the plate spreads evenly to `θ = 0.754` in 10 s instead of staying piled above 1.0, and `alcohol` line 3 where a 10% ethanol pool reaches `r > 0.45` well within 120 s).

## Notes
- **38c-1**: code is built, typechecked and `soapfront` passes F1–F7. `docs/plan/needs/38c-1-soap-looks.md` asks for the owner's eyes on Soap Burst and the milk looks at the real speed. Named shortcuts remaining: fixed `REST_GAP_METRES` (2 mm) and water `SOAP_MU` (1 mPa·s) rather than per-cell live cover gap and Thickness; compressible surface velocity (no 2D pressure projection across clean water far ahead of the front).
