# 57-7: bar-paced Plate Rock at real hand tilt

Ships: 57-7

On the 2 mm thin gap under oil's viscosity, Darcy flow `u = (h²/12μ) Δρ g sinθ` relaxes in
`τ = h²/12ν ≈ 15 ms`, so liquid speed follows `|sinθ(t)|`. On `main`, Plate Rock leaned only
~23°–29° even at Plate Rock 3 and ran a single slow 1.6-beat crossover on beats 1 and 3, holding
full tilt off-beat straight into the next strong beat and crossing zero near beats 2 and 4. That
put flow off-beat and produced causal beat lock `r_kick = 0.079` (`r_onset = -0.048`) on
four-on-the-floor `club 128bpm`, matching the reported `0.06`.

`src/lib/plateRock.ts` now paces each strong beat through a two-beat (half-bar) alternating
rock-and-return driven by `BarGrid`'s beat period: minimum-jerk tip to peak (`0.18 * beat`),
brief dwell (`0.14 * beat`) so Darcy flow carries the pool, minimum-jerk return to level before
the off-beat (`0.46 * beat`), then a counter-tip (`-0.95×`) on the next beat and return to level.
`rockSwing` maps the dial to physical angle `θ` through exact `Math.sin(θ)` capped at `70°`
(`sinθ = 0.940 < 1`), reaching `59.8°` (`sinθ 0.864`) no-sway and `60.9°` (`sinθ 0.874`) live at
Plate Rock 3, while keeping between-beat sway bounded past `R = 1` and zero whole-frame motion at
`Frame Sway = 0`.

New harness `scripts/rockbeat.mjs` (`npm run rockbeat`, added to the `sound` shard in
`scripts/checks.json`) reproduces the fault on `main` (7 failed) before passing after the fix:
- Peak tilt at Plate Rock 3: `23.3°` (`sinθ 0.396`) → `59.8°` (`sinθ 0.864`), stress `0.940 < 1`.
- `club 128bpm` (`pred=0` / `pred=0.5`): `r_onset -0.048 → 0.365` / `-0.030 → 0.361`,
  `r_kick 0.079 → 0.513` / `0.067 → 0.460`, `snr 53 → 1081` / `70 → 650`.
- `band 122bpm` (`pred=0` / `pred=0.5`): `r_onset 0.095 → 0.518` / `0.223 → 0.443`,
  `r_kick 0.081 → 0.421` / `0.184 → 0.448`, `snr 101 → 1937` / `96 → 1366`.
- `rock 110bpm` (`pred=0` / `pred=0.5`): `r_onset 0.074 → 0.236` / `0.086 → 0.247`,
  `r_kick 0.062 → 0.239` / `0.057 → 0.229`, `snr 114 → 2331` / `68 → 694`.
- On/off beat speed ratio `1.43× → 22.65×`; viscosity scaling at Thickness `0.75` stays `7.95×`
  slower (expected `7.94×`).
- Beat-to-beat interval tracks tempo (`0.667s` at 90 bpm, `0.427s` at 140 bpm) with `0.0%`
  off-beat tilt and `2.0%` half-bar net drift share (`39.2%` / `39.4%` before).

## Notes
- **57-7**: Existing `scripts/rides.mjs` was left untouched; two Node assertions pinning 27f-2's
  old slow crossover fail on the new bar-paced rock (`scripts/rides.mjs:215`, `bar.kickShare <= 1`
  reading `20.77×`; `scripts/rides.mjs:226`, peak lean within 15% of half the spring's reading
  `1.334` vs `1.028`). The GPU lab half of `npm run rides` and a real WebGPU 2D dye-field beat-lock
  check at Plate Rock 3 remain unrun because the run waited on deploy `51648363519` until the time
  limit.
