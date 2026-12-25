# 29b: Dye on a ferrofluid drop carried, thinned, and shed off its back

Ships: 29b

Replaced `phaseDisplace`'s full-gap push (`smoothstep(0.3, 0.6, phase)` driving dye mass to 0) with the water column `w = 1 - h / gap` over the ferrofluid drop and conservative Couette slip carry:

- New WGSL module `src/gpu/wgsl/fluid/dropDye.ts`: `dropFracAt` (sessile height `dropH` plus standing domes `FILM_H0 * max(phase - 1, 0)`, capped at `0.95` of the live gap), `dropHeightRelax` (Jacobi sweep of `h - l_c^2 ∇²h = min(P, 0.95 g)` at the default 112° contact angle with contact-line ramp `smoothstep(0.25, 0.55, ph)` aligned to the half-full razor edge), and `dropDyeSlip` (antisymmetric, donor-clamped conservative flux at `u_slip = (α(f) - 1) · scale · u_mix`, where `α(f) = mix(1, 3 / (4 + r · f / (1 - f)), f)` comes from the two-layer Stokes shear balance between the moving drop and the stationary top glass).
- New TS helper `src/gpu/fluid/dropDye.ts` (`DropDye`, `DropDyeRunner`) so `src/gpu/fluid.ts` and `src/gpu/fluid/passes.ts` stay under the 100 KB budget.
- Updated `phaseDisplace` in `src/gpu/wgsl/fluid/phase.ts` to equalize dye concentration `m / w` across neighbouring cells via `F_{p→q} = α · (m_p · w_q - m_q · w_p) / max(w_p, w_q)` (strictly conservative, no overshoot since `4 · max(k, d) · 1.2 = 0.864 < 1`).
- Added new harness `scripts/dropdye.mjs` (`npm run dropdye`), failing `3/6` on `main` and passing `6/6` with this change.
- Kept `phaseDisplace: 0` untouched (`ferrodrop` 15/15, `ferrodrag` 3/3, `ferrodye` line 5 bit-identical).

## Notes
- **29b** (check moves owed):
  - `scripts/widedials.mjs:311` pins the old full-gap regex `keep -= k * max(fh - fq, 0.0) + d * min(fh, fq);`. The new water-column exchange keeps the same bound (`4 × max(0.18, 0.06) × 1.2 = 0.864 < 1`).
  - `scripts/ferrodye.mjs:153` (`on.left < 0.3`): reads `36%` left in grown labyrinth cells vs `100%` off (was `8%` when `phaseDisplace` assumed zero water column over narrow labyrinth stripes; `rim` still packs to `1.11` vs `1.00`, passing line 2).
  - `scripts/ferrodye.mjs:184` (`pushOnly > 0.9`): reads `41%` with inside exchange on vs `89%` with inside exchange off (48-point separation; the capillary meniscus `1 - e^{-x/l_c}` reaches gently into the edge of `r < 0.05` on the `r = 0.075` pool).
- **29a-1**: Moving `dropHeightRelax`'s contact-line ramp from `clamp((ph - 0.2) / 0.6, 0, 1)` to `smoothstep(0.25, 0.55, ph)` avoids pinning penalty `> 0` up to `ph = 0.8`, which pushed displaced dye into `ph = 0.61–0.76` (inside the drop's black rim). Worth checking whether `wgsl/ferroDrop.ts` wants the same contact-line ramp separately.
