# 53-22: gear drop physics and reference gap (no code changed)

Ships: none

Audited the primary papers cited by the 53-22 brief (`Phys. Rev. E` 103, 013103, 2021, `arXiv:2009.04644`; `Proc. R. Soc. A` 477, 20210550, 2021, `arXiv:2105.09269`; and `Phys. Rev. E` 107, 055102, 2023, `arXiv:2211.09758`) against Hele-Shaw ferrohydrodynamics and the brief's pass mark before changing any solver or UI code. No code was changed because the brief mixes two incompatible physical models:

1. **Yu & Christov (2021, 2023) do not model a rotating in-plane field or magnetic torque.** Their field is a static crossed radial + azimuthal in-plane field `H = (I / 2pi r) e_theta + (H_0 / L) r e_r` (2021 Eq. 1; 2023 Sec. II; 2023 slowly varies the amplitude `H_0(t)` for delayed Hopf bifurcation), with instantaneous linear magnetization `M = chi H` (zero phase lag, zero `M x H` torque, and no field rotation rate `w`). The teeth count `k_m` comes from 2021 Eq. (11), `k_m = sqrt((1 - 2 N_Ba / R + 2(1 + chi) N_Br R^3) / 3)`, and the gear's angular wave speed comes from 2021 Eq. (12) / 2023 Eq. (11), `v_p = 2 chi sqrt(N_Ba N_Br) k / R^2`, in terms of the two static magnetic Bond numbers `N_Ba` and `N_Br` rather than a field rotation rate `w`.
2. **A uniform rotating in-plane field alone cannot form `m > 2` teeth in a 2D Hele-Shaw cell.** For `B(t) = B (cos(wt), sin(wt))` uniform in the plate plane, the Kelvin body force `phi grad(|B|^2)` is zero, the magnetic normal traction `-(mu_0 / 2)(M . n)^2 grad(phi) ~ cos^2(theta - wt)` excites only `m = 2` (an ellipse, not `> 2` gear teeth), and Shliomis magnetic torque `(1/2) curl(mu_0 M x H)` is axisymmetric (`m = 0`). Breaking a round drop into `m > 2` teeth requires either a normal field `B_z` (Rosensweig/labyrinthine instability) or a radially varying field `H_r(r)`, and Yu & Christov (2021, 2023) give no spin-rate formula for `(B, w, Bo_m)` in that regime.

Filed `docs/plan/needs/53-22a-geardrop-spec.md` (`Need: owner`) so the physical model, reference equation, and whether `Field spin` is added are chosen before implementation.

## Found
- **53-22a** (S, open, owner): choose the physical model and reference equation for 53-22's gear drop (`docs/plan/needs/53-22a-geardrop-spec.md`): either Yu & Christov (2021 Eqs. 1, 11, 12; 2023 Eqs. 3, 11) crossed radial + azimuthal fields with no rotating `w`, or a rotating in-plane field + normal/radial destabilizing field with Shliomis torque and its own named paper/equation and `Field spin` setting.

## Notes
- **53-22a**: Yu & Christov (2021, 2023) assume instantaneous `M = chi H` and spin the `k_m`-toothed interface via the asymmetric normal-traction cross term `-2 chi sqrt(N_Ba N_Br) (e_theta . n)(e_r . n)` (2021 Eq. 14), not via magnetization lag. Their APS DFD 2023 abstract on magnetic torque (*"Magnetic torque-induced wave propagation on a ferrofluid thin film"*) models a 1D open-surface thin film rather than a confined Hele-Shaw droplet gear.
