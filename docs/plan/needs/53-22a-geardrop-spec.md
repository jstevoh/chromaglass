# 53-22a: which field model and spin-rate equation governs the gear drop
Need: owner
Item: 53-22a
Waits: 53-22 (gear drop implementation in src/gpu/ and optional Field spin setting)
Added: 2026-12-17

The 53-22 brief asks for a rotating in-plane field `(B, w)` (`Field spin`, with `w = 0` as the zero-spin control) that breaks a round Hele-Shaw drop into `m > 2` teeth and spins at the rate predicted by Yu & Christov (2021, *Phys. Rev. E* 103, 013103; 2023, *Phys. Rev. E* 107, 055102). Those papers model a static crossed radial + azimuthal field `H = (I / 2pi r) e_theta + (H_0 / L) r e_r` (2021 Eq. 1) with `M = chi H` and no rotation rate `w` (2021 Eqs. 11–12; 2023 Eq. 11), whereas a uniform rotating in-plane field `B(t) = B (cos(wt), sin(wt))` alone excites only `m = 2` normal traction and `m = 0` Shliomis torque. Pick one before building:
1. **Yu & Christov (2021, 2023) crossed radial + azimuthal field**: `N_Br` sets `m > 2` teeth (2021 Eq. 11) and `N_Ba` spins them (2021 Eq. 12 / 2023 Eq. 11), with `N_Ba = 0` as the zero-spin control and no rotating `w`.
2. **Rotating in-plane field + normal/radial destabilizing field with magnetization-lag torque**: name the reference paper and spin-rate equation for `(B, w, Bo_m)` and whether `Field spin` carries `w`.
