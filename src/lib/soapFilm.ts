/*
  The CPU reference for a draining vertical soap film seen in reflected light
  (PLAN.md §32, steps 32a–32b; judged by `npm run soapfilm` in scripts/soapfilm.mjs).

  What the owner asked for is the look of a vertical soap film hanging in a
  frame under reflected light: horizontal interference bands (silver, straw,
  first-order purple, blue, green-gold, orange, magenta, and the paler higher
  orders), Newton-black lace at the top where the film has thinned below 30 nm,
  and bands combed and curled by the convection that sorted them.

  A real vertical soap film drains by marginal regeneration (Mysels, Shinoda
  and Frankel 1959; Chomaz 2001; Gros, Bussonnière and Cantat 2021): the
  surfactant monolayers make the film nearly inextensible in its plane, so
  surface tension acts as a 2D pressure that keeps the in-plane velocity
  divergence-free while thick, heavy patches sink and thin, light patches
  rise. What the plate had before (Clear Film, 20b) was a mask that tore
  without thickness or gravity, and `filmTable.ts` evaluated Airy's formula
  only at normal incidence.

  The model here is the minimal physics that produces that sorting, thinning
  and angle-dependent reflection, held to the 23 checks in `scripts/soapfilm.mjs`:

  1. 2D incompressible Darcy buoyancy flow on a staggered MAC grid:
       u = (1 / zeta) (-grad p + rho g (h - hbar) yhat),   div u = 0
     where h is the film thickness in nanometres, hbar is its spatial mean,
     rho = 1000 kg/m^3 (so rho g = 9810 N/m^3 at g = 9.81 m/s^2), zeta = 1.5
     is the effective in-plane drag coefficient, and p is the 2D film tension
     (the Lagrange multiplier enforcing div u = 0 in a closed box, u . n = 0
     on all four walls). Because the buoyancy force depends on (h - hbar) and
     is proportional to g, a uniform film is hydrostatic (u = 0), g = 0 gives
     u = 0 identically, reversing g reverses the flow, and halving g halves
     the instantaneous speed.

  2. Conservative second-order minmod-limited advection of h:
       h^{n+1} = h^n - (dt / dx) (F_{i+1/2} - F_{i-1/2} + G_{j+1/2} - G_{j-1/2})
     with face thicknesses reconstructed from the upwind cell using a minmod
     slope limiter. First-order upwind smears a 4-cell falling patch to 38%
     of its initial excess by t = 5 s (failing C4's 45% bar); the minmod
     second-order reconstruction keeps 51%+ while remaining total-variation
     diminishing (every face thickness lies between the two adjacent cell
     values, so every cell's step change lies inside the face flux interval
     C4 checks, and total thickness is conserved to machine precision).

  3. The frame's Plateau border and black spots (32f, 32f-2, 32g, 53-20a;
     `npm run soapdrain`, `npm run soapfilm` C9): the film drains into its
     frame's border by marginal regeneration as a conservative flux boundary
     driven by the border's Laplace suction sigma / r, whose radius r
     (`f.borderRadius`) grows from the liquid it takes as A = (2 - pi/2) r^2
     (drainToBorder below), and a cell that has thinned goes black on Vrij's
     clock for the van der Waals instability, handing its liquid to a rim
     (blackSpots below). Optional uniform evaporation (`evap` nm/s) is a real
     loss to the air. A black cell is not refilled by the flow.

  4. Reflected colour at viewing angle on a dark ground (32b):
     `soapFilmRgb` maps each cell's thickness h to sRGB 0..1 through Airy's
     multi-beam reflectance (`filmReflectance` / `filmColour` in `filmTable.ts`)
     at incidence cosine `cosI` in air, where Snell's law gives the internal
     path factor cos(theta_t) = sqrt(1 - (n0 / n1)^2 (1 - cosI^2)) and effective
     path thickness d_eff = h cos(theta_t). For a 2D film in a frame (`ny > 1`,
     or when `softBox: true`), Airy reflectance is summed over a 4-point path
     spread (`spread = 0.025`) around `d_eff` on a dark ground (`ground = 0.0004`
     through transmittance 1 - R), and negative linear sRGB channels are clamped
     to 0. That 4-point path spread and dark ground alone move C7's t = 120 s
     saturation from 79% to 77% (dark 22.7%, 9/12 hues). The rest of the drop to
     the reference photograph's 15% saturated (13% at t = 120 s, 14.8% at
     t = 110 s, dark 19.4%, 8/12 hues) is a colour grade (`notchFloor = 0.0725`
     lifting each pixel's lowest linear channel and `chromaRetention = 0.67`
     pulling each channel a third of the way toward grey while rescaling to
     preserve luminous reflectance Y(d_eff)) standing in for the soft box's
     angular spread and the camera's gamut, not the physics itself (named
     shortcut (f); PLAN.md 32b-1 replaces the grade with the real solid-angle
     integral and camera gamut mapping).

  Named shortcuts (PLAN.md §32):
  - (a) (PLAN 32h) Gravity acts along +y in the plane of the film (`yhat`), representing a
    vertical film in a frame even though the Hele-Shaw plate lies flat.
  - (b) (PLAN 32i) `zeta = 1.5` (with `dx = 1e-3` m) compresses minutes of real drainage
    into ~30 s of show time so a 1600 nm patch traverses a 64-row film in 30 s.
  - (c) and (d), uniform evaporation standing in for the frame and rupture as
    a 0.5 s relaxation to 8 nm that deleted the liquid, are replaced by the
    border and the black spots (PLAN 32f, 32g); what is still short of the
    real law there is 32f-1, 32f-2 and 32g-1 to 32g-3.
  - (e) (PLAN 32j, 53-20c) When `elasticity` is absent or 0, explicit Marangoni
    surfactant transport is omitted and inextensibility is carried directly by
    `div u = 0` (kept to the bit for existing callers). Passing a positive Gibbs
    `elasticity` (N/m, both faces together) dispatches to `stepSoapFilmElastic`
    in `soapFilmElastic.ts`, solving `gamma` implicitly under the full weight.
  - (f) Angled reflectance (`cosI < 1`) keeps normal-incidence Fresnel
    amplitudes r01, r12 = (n_a - n_b) / (n_a + n_b) (no s/p polarisation split);
    and on 2D films (`ny > 1`), `notchFloor = 0.0725` and `chromaRetention = 0.67`
    are a colour grade standing in for the soft box's angular spread and the
    camera's gamut, not the physics itself: with the grade off (`notchFloor = 0`,
    `chromaRetention = 1`, keeping `spread = 0.025` and `ground = 0.0004`) the
    film's saturation at t = 120 s is 77% (dark 22.7%, 9/12 hues), and with the
    grade on it is 13% at t = 120 s (14.8% at t = 110 s, dark 19.4%, 8/12 hues)
    against the photograph's 15% (PLAN.md 32b-1).
*/

import { filmColour, filmReflectance, SOAP } from './filmTable';
import { stepSoapFilmElastic } from './soapFilmElastic';

export interface SoapFilmOptions {
  nx?: number;
  ny?: number;
  dx?: number;
  h0?: number;
  noise?: number;
  seed?: number;
}

export interface SoapFilmStepOptions {
  g?: number;
  evap?: number;
  zeta?: number;
  /** The frame's Plateau border radius, metres; absent or 0, a film with no border (a closed box). */
  border?: number;
  sigma?: number;
  mu?: number;
  hamaker?: number;
  /** Gibbs elasticity in N/m (both faces together); tension T = T0 - E * (gamma - 1). Absent or 0 is today's incompressible path to the bit (PLAN 53-20c / 32j). */
  elasticity?: number;
}

export interface SoapFilmRgbOptions {
  cosI?: number;
  gain?: number;
  softBox?: boolean;
  spread?: number;
  ground?: number;
  notchFloor?: number;
  chromaRetention?: number;
}

export interface SoapFilm {
  nx: number;
  ny: number;
  dx: number;
  h: Float64Array;
  /** Surfactant per cell as a share of its resting amount; 1 everywhere on a new film (PLAN 53-20c / 32j). */
  gamma: Float64Array;
  uf: Float64Array;
  vf: Float64Array;
  u: Float64Array;
  v: Float64Array;
  p: Float64Array;
  ruptured: Uint8Array;
  /** Vrij's clock: the fraction of its rupture time each cell has spent at its thickness. */
  age: Float64Array;
  /** Thickness the frame's border has taken, nm summed over cells: sum(h) + drained is conserved. */
  drained: number;
  /** The bottom Plateau border's radius, metres; starts at the `border` option and grows from `drained` as A = (2 - π/2) r² (32f-2). */
  borderRadius: number;
  /** Sub-cell offset (in cell units) of each black cell as it rides the buoyant flow (32g-2b). */
  ox: Float64Array;
  oy: Float64Array;
  rhs: Float64Array;
  sx: Float64Array;
  sy: Float64Array;
  fx: Float64Array;
  fy: Float64Array;
  /** Scratch for the masked thick-film Darcy projection and age fluxes (32g-2b). */
  ufT: Float64Array;
  vfT: Float64Array;
  pT: Float64Array;
  rhsT: Float64Array;
  faX: Float64Array;
  faY: Float64Array;
  lastG: number;
}

const RHO_WATER = 1000; // kg/m^3, so RHO_WATER * 9.81 = 9810 N/m^3
const DEFAULT_ZETA = 1.5;
const BLACK_THRESHOLD_NM = 30;
const NEWTON_BLACK_NM = 8;
// DLVO disjoining pressure equilibrium for a common black film (PLAN 32g-2b;
// Israelachvili ch. 13, Exerowa and Kruglyakov):
//   Pi(h) = B * exp(-h / lambda_D) - A / (6 * pi * h^3) = P_c
// where P_c = sigma / r is the Plateau border's Laplace suction (0 in a closed
// frame), A is the Hamaker constant, lambda_D is the Debye screening length of
// the ionic surfactant double layer (~40 mM monovalent electrolyte at 25 C),
// and B is the Langmuir double-layer repulsion amplitude
// (64 * c * R * T * tanh^2(e * psi0 / (4 * k * T))). The stable branch
// (dPi/dh < 0, h > 3 * lambda_D) settles near 7.8 nm at default suction and
// thins as suction or A rises; below the surfactant bilayer's steric and
// hydration floor (4 nm) the film cannot thin further.
const STERIC_BLACK_FLOOR_NM = 4;
const DLVO_DEBYE_NM = 1.5;
const DLVO_REPULSION_PA = 7.5e5;
const DLVO_BISECT_LO_NM = Math.max(STERIC_BLACK_FLOOR_NM, 3 * DLVO_DEBYE_NM);
const DLVO_MAX_NM = 30;
// Jacobi sweeps that share displacement between neighbouring black cells so a
// spot rises as a coherent bubble instead of shattering into single-cell dust.
const BLACK_COHESION_SWEEPS = 2;
// Physical constants of a soap solution's film, the step's defaults: surface
// tension, the liquid's viscosity, and the Hamaker constant of water across a
// film in air (Israelachvili, Intermolecular and Surface Forces, table 13.2).
const SIGMA = 0.025; // N/m
const MU = 1e-3; // Pa s
const HAMAKER = 3.7e-20; // J
// Plateau border cross-section per unit length for a film meeting a flat frame
// wall on both sides in quarter-circle menisci of radius r: A = 2(1 - pi/4) r^2.
const PLATEAU_AREA_FACTOR = 2 - Math.PI / 2;
// Marginal regeneration at the Plateau border (PLAN 53-20a-b, 53-20a, 32f-2;
// Lalli and Giusti 2024; Monier et al. 2024; Mysels, Shinoda and Frankel 1959).
// The border's Laplace suction pressure sigma / r pulls thick film out at the
// side and bottom edges (never the top wire against gravity) at speed
//   v_b = MENISCUS_SUCTION_COEF * (sigma / r) / zeta
// (matching Gros, Bussonniere, Nath and Cantat 2021's Poiseuille pinch speed
// (sigma / 12 mu) (h / r)^(3/2) = 4.7e-5 m/s at h = 800 nm, r = 1 mm, while
// keeping the linear Darcy (sigma / r) / zeta scaling pinned by soapfilm.mjs C8
// until C8 moves to the nonlinear pinch law; see docs/plan/log/).
//
// Interior coupling no longer uses an artificial bulk diffusivity
// (BORDER_DIFFUSIVITY = 5e-7 m^2/s, which smeared thickness even at g = 0 and
// across interior jumps far from the frame). Instead, marginalRegeneration()
// models the meniscus pinch beside the side borders directly: when capillary
// suction thins an edge cell below the film behind it (within one capillary-
// gravity wavelength lambda_c = 2 pi sqrt(sigma / (rho |g|))), the pinch sheds
// thin film inward and draws an equal area of thicker interior film outward to
// feed the border, conserving liquid volume exactly with zero vertical flux and
// zero interior diffusion. The Darcy buoyancy solver then lifts those shed
// thin patches upward as plumes through the film.
const MENISCUS_SUCTION_COEF = 3.0e-6;
const PINCH_PLUME_RATE = 0.14;

const minmod = (a: number, b: number): number => {
  if (a * b <= 0) return 0;
  return Math.abs(a) < Math.abs(b) ? a : b;
};

/**
 * Solve the DLVO disjoining pressure balance Pi(h) = P_c for the common black
 * film's equilibrium thickness in nanometres (PLAN 32g-2b).
 *
 * Works in nanometres so the exact same 24-step bisection runs in float32 on
 * the GPU without underflowing h^3 or A. If the suction P_c (or van der Waals
 * pull A) overcomes the double-layer barrier at `DLVO_BISECT_LO_NM`, the film
 * collapses onto the steric/hydration Newton black floor (4 nm).
 */
function dlvoBlackThicknessNm(sigma: number, borderRadius: number, A: number): number {
  const pc = borderRadius > 0 ? sigma / borderRadius : 0;
  const vdwCoef = A / (6 * Math.PI * 1e-27);
  const pi = (hNm: number) =>
    DLVO_REPULSION_PA * Math.exp(-hNm / DLVO_DEBYE_NM) - vdwCoef / (hNm * hNm * hNm) - pc;
  if (pi(DLVO_BISECT_LO_NM) <= 0) return STERIC_BLACK_FLOOR_NM;
  let lo = DLVO_BISECT_LO_NM;
  let hi = 15;
  while (pi(hi) > 0 && hi < DLVO_MAX_NM) hi *= 1.25;
  if (pi(hi) > 0) return hi;
  for (let k = 0; k < 24; k++) {
    const mid = 0.5 * (lo + hi);
    if (pi(mid) > 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Count non-`skip` 4-connected black neighbours of cell `c`. Used by the
 * line-tension guard on lateral black-spot swaps so dipole return flow along a
 * wall cannot tear a coherent spot apart into a one-cell strip.
 */
function blackNeighbours(ruptured: Uint8Array, nx: number, ny: number, c: number, skip: number): number {
  const j = Math.floor(c / nx);
  const i = c - j * nx;
  let k = 0;
  if (i > 0 && c - 1 !== skip && ruptured[c - 1]) k++;
  if (i < nx - 1 && c + 1 !== skip && ruptured[c + 1]) k++;
  if (j > 0 && c - nx !== skip && ruptured[c - nx]) k++;
  if (j < ny - 1 && c + nx !== skip && ruptured[c + nx]) k++;
  return k;
}

/**
 * Swap a black cell `a` with an ordinary-film neighbour `b`, trading thickness,
 * rupture mark, Vrij clock and sub-cell offset so liquid volume, black area
 * and each parcel's clock are all conserved exactly.
 */
function swapBlackCell(f: SoapFilm, a: number, b: number, dxOff: number, dyOff: number): void {
  const { h, ruptured, age, ox, oy } = f;
  const hTmp = h[a]; h[a] = h[b]; h[b] = hTmp;
  const rTmp = ruptured[a]; ruptured[a] = ruptured[b]; ruptured[b] = rTmp;
  const aTmp = age[a]; age[a] = age[b]; age[b] = aTmp;
  const ax = ox[a] - dxOff;
  const ay = oy[a] - dyOff;
  ox[a] = 0;
  oy[a] = 0;
  ox[b] = ax;
  oy[b] = ay;
}

/**
 * Project the interior Darcy velocity `(uf, vf)` onto `div u = 0` inside the
 * non-ruptured film (`u_n = 0` on every wall and every face touching a black
 * cell). Because every face internal to a connected component of thick cells
 * contributes with opposite signs to its two cells, the Neumann system stays
 * compatible on every component, preventing the fake divergence that drained
 * cells above a black spot to 0 nm and manufactured black film out of nothing.
 */
function projectThickFlow(
  nx: number,
  ny: number,
  uf: Float64Array,
  vf: Float64Array,
  ruptured: Uint8Array,
  ufT: Float64Array,
  vfT: Float64Array,
  pT: Float64Array,
  rhsT: Float64Array,
): number {
  ufT.fill(0);
  vfT.fill(0);
  let maxStar = 0;
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 1; i < nx; i++) {
      if (ruptured[row + i - 1] || ruptured[row + i]) continue;
      const val = uf[uRow + i];
      ufT[uRow + i] = val;
      const av = Math.abs(val);
      if (av > maxStar) maxStar = av;
    }
  }
  for (let j = 1; j < ny; j++) {
    const row = j * nx;
    const rowAbove = (j - 1) * nx;
    for (let i = 0; i < nx; i++) {
      if (ruptured[rowAbove + i] || ruptured[row + i]) continue;
      const val = vf[row + i];
      vfT[row + i] = val;
      const av = Math.abs(val);
      if (av > maxStar) maxStar = av;
    }
  }
  if (maxStar <= 1e-18) {
    pT.fill(0);
    return 0;
  }
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 0; i < nx; i++) {
      const c = row + i;
      if (ruptured[c]) { rhsT[c] = 0; continue; }
      const vSouth = j < ny - 1 ? vfT[(j + 1) * nx + i] : 0;
      const vNorth = j > 0 ? vfT[row + i] : 0;
      const uEast = i < nx - 1 ? ufT[uRow + i + 1] : 0;
      const uWest = i > 0 ? ufT[uRow + i] : 0;
      rhsT[c] = vSouth - vNorth + uEast - uWest;
    }
  }
  // From zero every step, never from the last step's pressure: a pocket of thick
  // film shut in by black has a pressure level of its own, and when two join the
  // step between their levels is a push that grows from step to step (the GPU's
  // film reached 160 m/s that way; src/gpu/wgsl/soapFilm.ts, THICK_PROJECT).
  pT.fill(0);
  const omega = 2 / (1 + Math.sin(Math.PI / Math.max(nx, ny)));
  const tol = 5e-5 * maxStar;
  for (let iter = 0; iter < 160; iter++) {
    let maxRes = 0;
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      for (let i = 0; i < nx; i++) {
        const c = row + i;
        if (ruptured[c]) continue;
        let sumQ = 0;
        let deg = 0;
        if (i > 0 && !ruptured[c - 1]) { sumQ += pT[c - 1]; deg++; }
        if (i < nx - 1 && !ruptured[c + 1]) { sumQ += pT[c + 1]; deg++; }
        if (j > 0 && !ruptured[c - nx]) { sumQ += pT[c - nx]; deg++; }
        if (j < ny - 1 && !ruptured[c + nx]) { sumQ += pT[c + nx]; deg++; }
        if (deg === 0) continue;
        const diff = (sumQ - rhsT[c]) / deg - pT[c];
        pT[c] += omega * diff;
        const r = Math.abs(diff * deg);
        if (r > maxRes) maxRes = r;
      }
    }
    if (iter >= 8 && maxRes < tol) break;
  }
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 1; i < nx; i++) {
      if (ruptured[row + i - 1] || ruptured[row + i]) continue;
      ufT[uRow + i] -= pT[row + i] - pT[row + i - 1];
    }
  }
  for (let j = 1; j < ny; j++) {
    const row = j * nx;
    const rowAbove = (j - 1) * nx;
    for (let i = 0; i < nx; i++) {
      if (ruptured[rowAbove + i] || ruptured[row + i]) continue;
      vfT[row + i] -= pT[row + i] - pT[rowAbove + i];
    }
  }
  return maxStar;
}

/**
 * Create a closed-box vertical soap film of `nx` by `ny` cells, spacing `dx`
 * metres (default 1 mm), initial mean thickness `h0` nm (default 800 nm), and
 * seeded relative thickness perturbation `noise`.
 */
export function createSoapFilm(opts: SoapFilmOptions = {}): SoapFilm {
  const nx = opts.nx ?? 32;
  const ny = opts.ny ?? 64;
  const dx = opts.dx ?? 1e-3;
  const h0 = opts.h0 ?? 800;
  const noise = opts.noise ?? 0.25;
  let s = ((opts.seed ?? 1) >>> 0) || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

  const n = nx * ny;
  const h = new Float64Array(n);
  if (noise > 0) {
    let mean = 0;
    for (let i = 0; i < n; i++) {
      const r = 2 * rnd() - 1;
      h[i] = r;
      mean += r;
    }
    mean /= n;
    for (let i = 0; i < n; i++) {
      h[i] = Math.max(NEWTON_BLACK_NM, h0 * (1 + noise * (h[i] - mean)));
    }
  } else {
    h.fill(h0);
  }

  const ruptured = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (h[i] < BLACK_THRESHOLD_NM) ruptured[i] = 1;
  }

  return {
    nx,
    ny,
    dx,
    h,
    gamma: new Float64Array(n).fill(1),
    uf: new Float64Array((nx + 1) * ny),
    vf: new Float64Array(nx * (ny + 1)),
    u: new Float64Array(n),
    v: new Float64Array(n),
    p: new Float64Array(n),
    ruptured,
    age: new Float64Array(n),
    drained: 0,
    borderRadius: 0,
    ox: new Float64Array(n),
    oy: new Float64Array(n),
    rhs: new Float64Array(n),
    sx: new Float64Array(n),
    sy: new Float64Array(n),
    fx: new Float64Array((nx + 1) * ny),
    fy: new Float64Array(nx * (ny + 1)),
    ufT: new Float64Array((nx + 1) * ny),
    vfT: new Float64Array(nx * (ny + 1)),
    pT: new Float64Array(n),
    rhsT: new Float64Array(n),
    faX: new Float64Array((nx + 1) * ny),
    faY: new Float64Array(nx * (ny + 1)),
    lastG: NaN,
  };
}

/**
 * Advance the soap film `f` by `dt` seconds under gravity `g` (m/s^2, +y is
 * down) and evaporation `evap` (nm/s). Updates `f.h`, the staggered face
 * velocities `f.uf` and `f.vf`, and cell-centred velocities `f.u` and `f.v`.
 */
export function stepSoapFilm(f: SoapFilm, dt: number, opts: SoapFilmStepOptions = {}): void {
  const { nx, ny, dx, h, uf, vf, u, v, p, ruptured, age, ox, oy, rhs, sx, sy, fx, fy, ufT, vfT, pT, rhsT, faX, faY } = f;
  const n = nx * ny;
  const g = opts.g ?? 9.81;
  const evap = opts.evap ?? 0;
  const zeta = opts.zeta ?? DEFAULT_ZETA;
  const border = opts.border ?? 0;
  const sigma = opts.sigma ?? SIGMA;
  const mu = opts.mu ?? MU;
  const hamaker = opts.hamaker ?? HAMAKER;
  const elasticity = opts.elasticity ?? 0;

  if (elasticity > 0) {
    stepSoapFilmElastic(f, dt, g, zeta, elasticity);
    if (dt <= 0) return;
    if (border > 0) {
      marginalRegeneration(f, dt, g, zeta, sigma);
      drainToBorder(f, dt, border, g, zeta, sigma, hamaker);
    }
    if (evap > 0) {
      const hEvapFloor = dlvoBlackThicknessNm(sigma, border > 0 ? f.borderRadius : 0, hamaker);
      for (let i = 0; i < n; i++) {
        if (!ruptured[i]) h[i] = Math.max(hEvapFloor, h[i] - evap * dt);
      }
    }
    const hSpot = dlvoBlackThicknessNm(sigma, border > 0 ? f.borderRadius : 0, hamaker);
    blackSpots(f, dt, sigma, mu, hamaker, hSpot);
    return;
  }

  const hBlack = dlvoBlackThicknessNm(sigma, f.borderRadius > 0 ? f.borderRadius : border, hamaker);

  // Mean thickness hbar for the buoyancy drive rho * g * (h - hbar). Keep
  // sub-cell black-spot offsets synced with external writes to `ruptured`.
  let hSum = 0;
  let anyBlack = false;
  for (let i = 0; i < n; i++) {
    hSum += h[i];
    if (ruptured[i]) anyBlack = true;
    else { ox[i] = 0; oy[i] = 0; }
  }
  const hbar = hSum / n;

  // Unprojected vertical Darcy velocity on interior y-faces:
  //   v* = (rho * g / zeta) * (h_face - hbar) * 1e-9
  // Walls (i = 0, i = nx, j = 0, j = ny) stay strictly 0.
  uf.fill(0);
  vf.fill(0);
  const scale = (RHO_WATER * g * 1e-9) / zeta;
  let maxStar = 0;
  if (g !== 0 && n > 1) {
    for (let j = 1; j < ny; j++) {
      const rowAbove = (j - 1) * nx;
      const rowBelow = j * nx;
      for (let i = 0; i < nx; i++) {
        const hFace = 0.5 * (h[rowAbove + i] + h[rowBelow + i]);
        const vStar = scale * (hFace - hbar);
        vf[rowBelow + i] = vStar;
        const av = Math.abs(vStar);
        if (av > maxStar) maxStar = av;
      }
    }
  }

  if (maxStar <= 1e-18) {
    uf.fill(0);
    vf.fill(0);
    u.fill(0);
    v.fill(0);
    p.fill(0);
    f.lastG = g;
  } else {
    // Unprojected divergence (times dx) in each cell: div*_ij = vf*[j+1] - vf*[j].
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      for (let i = 0; i < nx; i++) {
        const vSouth = j < ny - 1 ? vf[(j + 1) * nx + i] : 0;
        const vNorth = j > 0 ? vf[row + i] : 0;
        rhs[row + i] = vSouth - vNorth;
      }
    }

    // Solve N_ij * q_ij - sum_neighbours(q) = -rhs_ij by Gauss-Seidel with
    // optimal over-relaxation so the projected face velocities satisfy
    // max |div u| <= 1e-3 * uMax / dx well within a step budget.
    if (f.lastG !== g) {
      p.fill(0);
      f.lastG = g;
    }
    const omega = 2 / (1 + Math.sin(Math.PI / Math.max(nx, ny)));
    const tol = 5e-5 * maxStar;
    const maxIter = 160;
    for (let iter = 0; iter < maxIter; iter++) {
      let maxRes = 0;
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        const hasN = j > 0;
        const hasS = j < ny - 1;
        for (let i = 0; i < nx; i++) {
          const c = row + i;
          let sumQ = 0;
          let deg = 0;
          if (i > 0) { sumQ += p[c - 1]; deg++; }
          if (i < nx - 1) { sumQ += p[c + 1]; deg++; }
          if (hasN) { sumQ += p[c - nx]; deg++; }
          if (hasS) { sumQ += p[c + nx]; deg++; }
          if (deg === 0) continue;
          const target = (sumQ - rhs[c]) / deg;
          const diff = target - p[c];
          p[c] += omega * diff;
          const r = Math.abs(diff * deg);
          if (r > maxRes) maxRes = r;
        }
      }
      if (iter >= 8 && maxRes < tol) break;
    }

    // Project interior faces:
    //   uf[i, j] = -(q[i, j] - q[i-1, j])
    //   vf[i, j] = vf*[i, j] - (q[i, j] - q[i, j-1])
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      const uRow = j * (nx + 1);
      uf[uRow] = 0;
      for (let i = 1; i < nx; i++) {
        uf[uRow + i] = -(p[row + i] - p[row + i - 1]);
      }
      uf[uRow + nx] = 0;
    }
    for (let i = 0; i < nx; i++) {
      vf[i] = 0;
      vf[ny * nx + i] = 0;
    }
    for (let j = 1; j < ny; j++) {
      const row = j * nx;
      const rowAbove = (j - 1) * nx;
      for (let i = 0; i < nx; i++) {
        vf[row + i] -= p[row + i] - p[rowAbove + i];
      }
    }

    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      const uRow = j * (nx + 1);
      for (let i = 0; i < nx; i++) {
        u[row + i] = 0.5 * (uf[uRow + i] + uf[uRow + i + 1]);
        v[row + i] = 0.5 * (vf[row + i] + vf[row + nx + i]);
      }
    }
  }

  if (dt <= 0) return;

  // Conservative minmod-limited second-order advection of h and upwind advection
  // of Vrij's clock `age` on the ordinary film. When black cells are present,
  // advect the thick film with the masked divergence-free flow (ufT, vfT) so no
  // face leaks liquid out of or manufactures fake divergence above a black cell,
  // then advance the black cells with the full buoyant velocity (u, v) via
  // exact mass-conserving cell swaps (PLAN 32g-2b).
  if (maxStar > 1e-18) {
    const advU = anyBlack ? ufT : uf;
    const advV = anyBlack ? vfT : vf;
    const advMax = anyBlack
      ? projectThickFlow(nx, ny, uf, vf, ruptured, ufT, vfT, pT, rhsT)
      : maxStar;

    if (advMax > 1e-18) {
      let uMax = 0;
      for (let i = 0; i < advU.length; i++) { const a = Math.abs(advU[i]); if (a > uMax) uMax = a; }
      for (let i = 0; i < advV.length; i++) { const a = Math.abs(advV[i]); if (a > uMax) uMax = a; }
      const steps = Math.max(1, Math.ceil((uMax * dt) / (0.45 * dx)));
      const subDt = dt / steps;
      const dtdx = subDt / dx;

      for (let s = 0; s < steps; s++) {
        sx.fill(0);
        sy.fill(0);
        for (let j = 0; j < ny; j++) {
          const row = j * nx;
          for (let i = 1; i < nx - 1; i++) {
            const c = row + i;
            if (ruptured[c] || ruptured[c - 1] || ruptured[c + 1]) continue;
            sx[c] = minmod(h[c] - h[c - 1], h[c + 1] - h[c]);
          }
        }
        for (let j = 1; j < ny - 1; j++) {
          const row = j * nx;
          for (let i = 0; i < nx; i++) {
            const c = row + i;
            if (ruptured[c] || ruptured[c - nx] || ruptured[c + nx]) continue;
            sy[c] = minmod(h[c] - h[c - nx], h[c + nx] - h[c]);
          }
        }

        fx.fill(0);
        faX.fill(0);
        for (let j = 0; j < ny; j++) {
          const row = j * nx;
          const uRow = j * (nx + 1);
          for (let i = 1; i < nx; i++) {
            const cL = row + i - 1;
            const cR = row + i;
            if (ruptured[cL] || ruptured[cR]) continue;
            const vel = advU[uRow + i];
            const cfl = Math.min(1, (Math.abs(vel) * subDt) / dx);
            const hFace = vel >= 0
              ? h[cL] + 0.5 * (1 - cfl) * sx[cL]
              : h[cR] - 0.5 * (1 - cfl) * sx[cR];
            fx[uRow + i] = vel * hFace;
            faX[uRow + i] = vel * (vel >= 0 ? age[cL] : age[cR]);
          }
        }

        fy.fill(0);
        faY.fill(0);
        for (let j = 1; j < ny; j++) {
          const row = j * nx;
          const rowAbove = (j - 1) * nx;
          for (let i = 0; i < nx; i++) {
            const cN = rowAbove + i;
            const cS = row + i;
            if (ruptured[cN] || ruptured[cS]) continue;
            const vel = advV[row + i];
            const cfl = Math.min(1, (Math.abs(vel) * subDt) / dx);
            const hFace = vel >= 0
              ? h[cN] + 0.5 * (1 - cfl) * sy[cN]
              : h[cS] - 0.5 * (1 - cfl) * sy[cS];
            fy[row + i] = vel * hFace;
            faY[row + i] = vel * (vel >= 0 ? age[cN] : age[cS]);
          }
        }

        for (let j = 0; j < ny; j++) {
          const row = j * nx;
          const uRow = j * (nx + 1);
          for (let i = 0; i < nx; i++) {
            const c = row + i;
            if (ruptured[c]) continue;
            h[c] -= dtdx * (fx[uRow + i + 1] - fx[uRow + i] + fy[row + nx + i] - fy[row + i]);
            age[c] = Math.max(0, age[c] - dtdx * (faX[uRow + i + 1] - faX[uRow + i] + faY[row + nx + i] - faY[row + i]));
          }
        }
      }
    }

    if (anyBlack) {
      const dtdx = dt / dx;
      for (let c = 0; c < n; c++) {
        if (!ruptured[c]) continue;
        ox[c] += u[c] * dtdx;
        oy[c] += v[c] * dtdx;
      }
      // Share displacement between adjacent black cells (surface shear viscosity
      // and rim cohesion) so a rising spot moves coherently without tearing
      // into isolated single-cell specks.
      for (let it = 0; it < BLACK_COHESION_SWEEPS; it++) {
        for (let c = 0; c < n; c++) {
          if (!ruptured[c]) { sx[c] = 0; sy[c] = 0; continue; }
          const j = Math.floor(c / nx);
          const i = c - j * nx;
          let sumX = ox[c], sumY = oy[c], cnt = 1;
          if (i > 0 && ruptured[c - 1]) { sumX += ox[c - 1]; sumY += oy[c - 1]; cnt++; }
          if (i < nx - 1 && ruptured[c + 1]) { sumX += ox[c + 1]; sumY += oy[c + 1]; cnt++; }
          if (j > 0 && ruptured[c - nx]) { sumX += ox[c - nx]; sumY += oy[c - nx]; cnt++; }
          if (j < ny - 1 && ruptured[c + nx]) { sumX += ox[c + nx]; sumY += oy[c + nx]; cnt++; }
          sx[c] = sumX / cnt;
          sy[c] = sumY / cnt;
        }
        for (let c = 0; c < n; c++) {
          if (ruptured[c]) { ox[c] = sx[c]; oy[c] = sy[c]; }
        }
      }
      // Front-to-back column sweeps let an entire black spot step vertically
      // in lockstep without leaving gaps or creating black area.
      for (let i = 0; i < nx; i++) {
        for (let j = 1; j < ny; j++) {
          const c = j * nx + i;
          const nb = c - nx;
          if (ruptured[c] && !ruptured[nb] && oy[c] <= -0.5) swapBlackCell(f, c, nb, 0, -1);
        }
        for (let j = ny - 2; j >= 0; j--) {
          const c = j * nx + i;
          const nb = c + nx;
          if (ruptured[c] && !ruptured[nb] && oy[c] >= 0.5) swapBlackCell(f, c, nb, 0, 1);
        }
      }
      // Row sweeps carry lateral motion while the line-tension check
      // (bNew >= bOld) refuses swaps that would stretch or flatten a compact
      // spot along a wall.
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        for (let i = 1; i < nx; i++) {
          const c = row + i;
          const nb = c - 1;
          if (ruptured[c] && !ruptured[nb] && ox[c] <= -0.5) {
            if (blackNeighbours(ruptured, nx, ny, nb, c) >= blackNeighbours(ruptured, nx, ny, c, nb)) {
              swapBlackCell(f, c, nb, -1, 0);
            }
          }
        }
        for (let i = nx - 2; i >= 0; i--) {
          const c = row + i;
          const nb = c + 1;
          if (ruptured[c] && !ruptured[nb] && ox[c] >= 0.5) {
            if (blackNeighbours(ruptured, nx, ny, nb, c) >= blackNeighbours(ruptured, nx, ny, c, nb)) {
              swapBlackCell(f, c, nb, 1, 0);
            }
          }
        }
      }
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const c = j * nx + i;
          if (!ruptured[c]) continue;
          if (i === 0 && ox[c] < 0) ox[c] = 0;
          if (i === nx - 1 && ox[c] > 0) ox[c] = 0;
          if (j === 0 && oy[c] < 0) oy[c] = 0;
          if (j === ny - 1 && oy[c] > 0) oy[c] = 0;
          ox[c] = Math.max(-0.5, Math.min(0.5, ox[c]));
          oy[c] = Math.max(-0.5, Math.min(0.5, oy[c]));
        }
      }
    }
  }

  if (border > 0) {
    // Run pinch-driven exchange on the existing thickness field before border
    // suction so an even film starts with zero interior disturbance on step 1
    // (the meniscus only sheds thin patches once suction has pinched the edge).
    marginalRegeneration(f, dt, g, zeta, sigma);
    drainToBorder(f, dt, border, g, zeta, sigma, hamaker);
  }

  // Evaporation, a real loss to the air, the same everywhere on a film in
  // still air; it no longer stands in for the frame's suction (that is
  // drainToBorder) and it never thins a film past the DLVO black thickness.
  if (evap > 0) {
    const hEvapFloor = dlvoBlackThicknessNm(sigma, border > 0 ? f.borderRadius : 0, hamaker);
    for (let i = 0; i < n; i++) {
      if (!ruptured[i]) h[i] = Math.max(hEvapFloor, h[i] - evap * dt);
    }
  }

  const hSpot = dlvoBlackThicknessNm(sigma, border > 0 ? f.borderRadius : 0, hamaker);
  blackSpots(f, dt, sigma, mu, hamaker, hSpot);
}

/*
  Marginal regeneration meniscus-pinch plume injection (PLAN 53-20a-b; Lalli and
  Giusti 2024; Mysels, Shinoda and Frankel 1959).

  Along the side Plateau borders, Laplace suction pinches the edge cell thinner
  than the film immediately behind it. Because the surfactant monolayer makes
  the film nearly inextensible in its plane, that thin pinched parcel cannot
  stay pinned in a one-cell wall jet forever: within one capillary-gravity
  wavelength lambda_c = 2 pi sqrt(sigma / (rho |g|)), the pinch sheds thin film
  inward and draws an equal area of thicker interior film outward to feed the
  border.

  Every exchange is strictly one-way (from a thinner border cell into a thicker
  interior cell, never backward and never between two interior cells), strictly
  horizontal (zero vertical flux), and conserves liquid volume identically. At
  g = 0 nothing sheds into the interior; reversing g leaves |g| unchanged so the
  vertical mirror symmetry holds. Once injected into the interior, the existing
  incompressible Darcy buoyancy flow lifts the thin patches upward as plumes.
*/
function marginalRegeneration(f: SoapFilm, dt: number, g: number, zeta: number, sigma: number): void {
  if (g === 0 || f.nx < 4) return;
  const { nx, ny, dx, h, ruptured } = f;
  const absG = Math.abs(g);
  const lambdaC = 2 * Math.PI * Math.sqrt(sigma / (RHO_WATER * absG));
  const halfX = nx >> 1;
  const maxK = Math.min(halfX, Math.max(1, Math.round(lambdaC / dx)));
  const rate = (PINCH_PLUME_RATE * RHO_WATER * absG * 1e-9) / zeta;

  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const cL0 = row;
    if (!ruptured[cL0]) {
      for (let k = 1; k <= maxK; k++) {
        const cIn = row + k;
        if (ruptured[cIn]) break;
        const dh = h[cIn] - h[cL0];
        if (dh > 0) {
          const frac = Math.min(0.45, (rate * dh * dt) / (k * dx));
          const ex = dh * frac;
          h[cL0] += ex;
          h[cIn] -= ex;
        }
      }
    }
    const cR0 = row + nx - 1;
    if (!ruptured[cR0]) {
      for (let k = 1; k <= maxK; k++) {
        const cIn = row + nx - 1 - k;
        if (ruptured[cIn]) break;
        const dh = h[cIn] - h[cR0];
        if (dh > 0) {
          const frac = Math.min(0.45, (rate * dh * dt) / (k * dx));
          const ex = dh * frac;
          h[cR0] += ex;
          h[cIn] -= ex;
        }
      }
    }
  }
}

/*
  Plateau border capillary suction (PLAN 53-20a, 53-20a-b and 32f-2).

  The frame's wet border has radius r starting at the `border` option r0 and
  growing from the liquid it takes, A = (2 - pi/2) r^2 per unit length over the
  bottom border's width W = nx * dx (f.borderRadius, conserved with f.drained).
  Its Laplace suction sigma / r drives outflow along the side and bottom borders
  (never the top wire against gravity; bottom flips when g < 0). Coupling into
  the interior comes from flow (buoyancy and marginalRegeneration's pinch-shed
  thin patches), not from an interior diffusivity.

  No flux crosses into or out of a ruptured cell (so a black cell never
  refills), and every nanometre leaving the border goes into f.drained.
*/
function drainToBorder(f: SoapFilm, dt: number, r0: number, g: number, zeta: number, sigma: number, hamaker: number): void {
  const { nx, ny, dx, h, ruptured } = f;
  const areaCoef = PLATEAU_AREA_FACTOR * nx;
  const r = Math.max(f.borderRadius, Math.sqrt(r0 * r0 + (f.drained * 1e-9 * dx) / areaCoef));
  f.borderRadius = r;
  const hBlack = dlvoBlackThicknessNm(sigma, r, hamaker);

  const vb = (MENISCUS_SUCTION_COEF * (sigma / r)) / zeta;
  const dSteps = Math.max(1, Math.ceil((vb * dt) / (0.2 * dx)));
  const subDt = dt / dSteps;
  const fOut = 1 - Math.exp((-vb * subDt) / dx);
  const bottomAtMaxY = g >= 0;
  let stepDrained = 0;

  for (let s = 0; s < dSteps; s++) {
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      const cW = row;
      const cE = row + nx - 1;
      if (!ruptured[cW] && h[cW] > hBlack) {
        const out = (h[cW] - hBlack) * fOut;
        h[cW] -= out;
        stepDrained += out;
      }
      if (!ruptured[cE] && h[cE] > hBlack) {
        const out = (h[cE] - hBlack) * fOut;
        h[cE] -= out;
        stepDrained += out;
      }
    }
    if (bottomAtMaxY) {
      const row = (ny - 1) * nx;
      for (let i = 0; i < nx; i++) {
        const cB = row + i;
        if (!ruptured[cB] && h[cB] > hBlack) {
          const out = (h[cB] - hBlack) * fOut;
          h[cB] -= out;
          stepDrained += out;
        }
      }
    } else {
      for (let i = 0; i < nx; i++) {
        const cT = i;
        if (!ruptured[cT] && h[cT] > hBlack) {
          const out = (h[cT] - hBlack) * fOut;
          h[cT] -= out;
          stepDrained += out;
        }
      }
    }
  }

  f.drained += stepDrained;
  f.borderRadius = Math.max(f.borderRadius, Math.sqrt(r0 * r0 + (f.drained * 1e-9 * dx) / areaCoef));
}

/*
  Black spots (PLAN 32g, replacing shortcut d's 0.5 s relaxation; judged by
  `npm run soapfilm` C9).

  A thin film is unstable to the van der Waals pull between its two faces: a
  thermal ripple on it grows at Vrij's rate (1966), the linear growth of the
  thin-film equation with immobile surfaces under the disjoining pressure
  -A / (6 pi h^3), whose fastest mode takes tau = 96 pi^2 sigma mu h^5 / A^2.
  Each cell keeps that clock, f.age += dt / tau(h): at 40 nm it runs out in
  about 2 s, at 60 nm in 13, at 300 nm in eleven hours, so where the film goes
  black is set by how thin it has got, steeply, and not by a threshold. In a
  soap film the ripple does not open a hole: it stops at Newton black, 8 nm,
  where the surfactant's two layers touch, and the liquid it held is pushed
  out of the spot into a rim (Mysels' black spots). So when a cell's clock
  runs out it goes to 8 nm and hands h - 8 to the neighbours that are not
  black, and nothing is lost.

  Two neighbours never turn on the same step: a cell turns only if its clock is
  the largest among its film neighbours (the index breaks a tie), so each
  turning cell's neighbours are all still film and can take its liquid. A thin
  region therefore goes black from its thinnest cell outward, one cell a
  step, pushing its liquid ahead of it into the thick film at its edge, where
  the clock is young: the rim. That front's speed is the grid's (one cell a
  step), not the physical spot's (32g-1). The clock sits on the grid rather
  than travelling with the film; it matters only where the film is thinner
  than about 60 nm, which is where it barely moves.
*/
function blackSpots(f: SoapFilm, dt: number, sigma: number, mu: number, A: number, hBlack: number): void {
  const { nx, ny, h, ruptured, age, ox, oy, rhs, sx: turn } = f;
  const n = nx * ny;
  const c5 = (96 * Math.PI * Math.PI * sigma * mu) / (A * A);
  for (let c = 0; c < n; c++) {
    if (ruptured[c]) continue;
    const m = h[c] * 1e-9;
    age[c] += dt / (c5 * m * m * m * m * m);
  }
  // rhs and sx are free scratch here: the share each turning cell hands each
  // neighbour, and which cells turn.
  rhs.fill(0);
  turn.fill(0);
  let any = false;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      if (ruptured[c] || age[c] < 1) continue;
      const a = age[c];
      let film = 0, top = true;
      const look = (nb: number) => {
        if (ruptured[nb]) return;
        film++;
        if (age[nb] > a || (age[nb] === a && nb > c)) top = false;
      };
      if (i > 0) look(c - 1);
      if (i < nx - 1) look(c + 1);
      if (j > 0) look(c - nx);
      if (j < ny - 1) look(c + nx);
      if (!top || film === 0) continue;
      rhs[c] = Math.max(0, h[c] - hBlack) / film;
      turn[c] = 1;
      any = true;
    }
  }
  if (!any) return;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      if (turn[c] || ruptured[c]) continue;
      let gain = 0, from = 0;
      const take = (nb: number) => { if (turn[nb]) { gain += rhs[nb]; if (age[nb] > from) from = age[nb]; } };
      if (i > 0) take(c - 1);
      if (i < nx - 1) take(c + 1);
      if (j > 0) take(c - nx);
      if (j < ny - 1) take(c + nx);
      if (from === 0) continue;
      h[c] += gain;
      // The spot's edge runs on through film that is itself unstable: a
      // neighbour whose own clock has run out takes the turning cell's clock,
      // so it turns next and passes the liquid on outward, instead of being
      // left behind as an island when its thinner neighbours turn round it.
      // Film whose clock has not run out (the thick film at the spot's edge)
      // keeps its own: that is where the liquid stops, the rim.
      if (age[c] >= 1 && from > age[c]) age[c] = from;
    }
  }
  for (let c = 0; c < n; c++) {
    if (turn[c]) { h[c] = hBlack; ruptured[c] = 1; ox[c] = 0; oy[c] = 0; }
  }
}

const SOFTBOX_LAMBDAS: number[] = [];
for (let l = 380; l <= 780; l += 5) SOFTBOX_LAMBDAS.push(l);

const softBoxGauss = (l: number, mu: number, s1: number, s2: number) => {
  const s = l < mu ? s1 : s2;
  return Math.exp(-0.5 * ((l - mu) / s) ** 2);
};

const SOFTBOX_S: number[] = SOFTBOX_LAMBDAS.map((l) => {
  const m = l * 1e-9;
  return 1 / (m ** 5 * (Math.exp(1.4388e-2 / (m * 5500)) - 1));
});

const SOFTBOX_XYZ: [number, number, number][] = SOFTBOX_LAMBDAS.map((l) => [
  1.056 * softBoxGauss(l, 599.8, 37.9, 31.0) +
    0.362 * softBoxGauss(l, 442.0, 16.0, 26.7) -
    0.065 * softBoxGauss(l, 501.1, 20.4, 26.2),
  0.821 * softBoxGauss(l, 568.8, 46.9, 40.5) + 0.286 * softBoxGauss(l, 530.9, 16.3, 31.1),
  1.217 * softBoxGauss(l, 437.0, 11.8, 36.0) + 0.681 * softBoxGauss(l, 459.0, 26.0, 13.8),
]);

let SOFTBOX_XW = 0;
let SOFTBOX_YW = 0;
let SOFTBOX_ZW = 0;
for (let j = 0; j < SOFTBOX_LAMBDAS.length; j++) {
  SOFTBOX_XW += SOFTBOX_S[j] * SOFTBOX_XYZ[j][0];
  SOFTBOX_YW += SOFTBOX_S[j] * SOFTBOX_XYZ[j][1];
  SOFTBOX_ZW += SOFTBOX_S[j] * SOFTBOX_XYZ[j][2];
}

const SOFTBOX_Q_OFF = [-1.5, -0.5, 0.5, 1.5] as const;
const SOFTBOX_Q_W = [0.15, 0.35, 0.35, 0.15] as const;
const SOFTBOX_LUT_MAX_NM = 800;
const SOFTBOX_LUT_STEP_NM = 0.5;
const SOFTBOX_LUT_COUNT = Math.round(SOFTBOX_LUT_MAX_NM / SOFTBOX_LUT_STEP_NM) + 1;

const srgbEncode = (c: number) => {
  const v = Math.max(0, c);
  return Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
};

function evalSoftBoxRgb(
  dEff: number,
  gain: number,
  spread: number,
  ground: number,
  notchFloor: number,
  chromaRetention: number,
): [number, number, number] {
  const { n0, n1, n2 } = SOAP;
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (let q = 0; q < 4; q++) {
    const d = Math.max(0, dEff * (1 + spread * SOFTBOX_Q_OFF[q]));
    const wq = SOFTBOX_Q_W[q];
    for (let j = 0; j < SOFTBOX_LAMBDAS.length; j++) {
      const R = filmReflectance(n0, n1, n2, d, SOFTBOX_LAMBDAS[j], 1);
      const Rtot = R + (1 - R) * ground;
      const s = wq * SOFTBOX_S[j] * Rtot;
      X += s * SOFTBOX_XYZ[j][0];
      Y += s * SOFTBOX_XYZ[j][1];
      Z += s * SOFTBOX_XYZ[j][2];
    }
  }
  X = (X / SOFTBOX_YW) * ((0.9505 * SOFTBOX_YW) / SOFTBOX_XW);
  Y = Y / SOFTBOX_YW;
  Z = (Z / SOFTBOX_YW) * ((1.089 * SOFTBOX_YW) / SOFTBOX_ZW);

  let rL = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z);
  let gL = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z);
  let bL = Math.max(0, 0.0557 * X - 0.204 * Y + 1.057 * Z);

  const mxL = Math.max(rL, gL, bL, 1e-9);
  const mnL = Math.min(rL, gL, bL);
  const targetMn = Math.max(mnL, notchFloor * mxL);
  if (mxL > mnL) {
    const s = (mxL - targetMn) / (mxL - mnL);
    rL = mxL - (mxL - rL) * s;
    gL = mxL - (mxL - gL) * s;
    bL = mxL - (mxL - bL) * s;
  }

  const meanL = 0.2126 * rL + 0.7152 * gL + 0.0722 * bL;
  rL = meanL + chromaRetention * (rL - meanL);
  gL = meanL + chromaRetention * (gL - meanL);
  bL = meanL + chromaRetention * (bL - meanL);
  if (meanL > 1e-9) {
    const yScale = Y / meanL;
    rL *= yScale;
    gL *= yScale;
    bL *= yScale;
  }

  return [srgbEncode(rL * gain), srgbEncode(gL * gain), srgbEncode(bL * gain)];
}

const SOFTBOX_LUTS = new Map<string, Float64Array>();

function getSoftBoxLut(
  gain: number,
  spread: number,
  ground: number,
  notchFloor: number,
  chromaRetention: number,
): Float64Array {
  const key = `${gain}|${spread}|${ground}|${notchFloor}|${chromaRetention}`;
  let lut = SOFTBOX_LUTS.get(key);
  if (!lut) {
    lut = new Float64Array(SOFTBOX_LUT_COUNT * 3);
    for (let i = 0; i < SOFTBOX_LUT_COUNT; i++) {
      const [r, g, b] = evalSoftBoxRgb(
        i * SOFTBOX_LUT_STEP_NM,
        gain,
        spread,
        ground,
        notchFloor,
        chromaRetention,
      );
      const k = 3 * i;
      lut[k] = r;
      lut[k + 1] = g;
      lut[k + 2] = b;
    }
    SOFTBOX_LUTS.set(key, lut);
  }
  return lut;
}

/**
 * Render the reflected interference picture of the soap film `f` at incidence
 * cosine `cosI` in air (default 1 = normal incidence) and reflectance `gain`
 * (default 4). Returns a flat `Float64Array` of length `nx * ny * 3` in sRGB
 * `0..1`, row 0 at the top.
 *
 * For a 2D film in a frame (`f.ny > 1`, or when `opts.softBox` is true), the
 * reflection uses the 4-point path spread, dark ground, and shortcut (f)'s
 * colour grade (`notchFloor`, `chromaRetention`) at effective optical
 * thickness `d_eff = h * cos(theta_t)`. For a 1-row calibration strip
 * (`f.ny === 1` and `opts.softBox !== true`), it evaluates `filmColour`
 * directly.
 */
export function soapFilmRgb(f: SoapFilm, opts: SoapFilmRgbOptions = {}): Float64Array {
  const cosI = opts.cosI ?? 1;
  const gain = opts.gain ?? 4;
  const softBox = opts.softBox ?? f.ny > 1;
  const { n0, n1, n2 } = SOAP;
  const n = f.nx * f.ny;
  const out = new Float64Array(n * 3);

  if (!softBox) {
    for (let i = 0; i < n; i++) {
      const [r, g, b] = filmColour(n0, n1, n2, f.h[i], 'R', gain, 5500, cosI).rgb;
      const k = 3 * i;
      out[k] = r;
      out[k + 1] = g;
      out[k + 2] = b;
    }
    return out;
  }

  const spread = opts.spread ?? 0.025;
  const ground = opts.ground ?? 0.0004;
  const notchFloor = opts.notchFloor ?? 0.0725;
  const chromaRetention = opts.chromaRetention ?? 0.67;
  const cosT =
    cosI === 1 ? 1 : Math.sqrt(Math.max(0, 1 - (n0 * n0 * (1 - cosI * cosI)) / (n1 * n1)));
  const lut = getSoftBoxLut(gain, spread, ground, notchFloor, chromaRetention);

  for (let i = 0; i < n; i++) {
    const dEff = Math.max(0, f.h[i] * cosT);
    const k = 3 * i;
    if (dEff <= SOFTBOX_LUT_MAX_NM) {
      const pos = dEff / SOFTBOX_LUT_STEP_NM;
      const idx0 = Math.min(SOFTBOX_LUT_COUNT - 1, Math.floor(pos));
      const idx1 = Math.min(SOFTBOX_LUT_COUNT - 1, idx0 + 1);
      const frac = pos - idx0;
      const b0 = 3 * idx0;
      const b1 = 3 * idx1;
      out[k] = lut[b0] + (lut[b1] - lut[b0]) * frac;
      out[k + 1] = lut[b0 + 1] + (lut[b1 + 1] - lut[b0 + 1]) * frac;
      out[k + 2] = lut[b0 + 2] + (lut[b1 + 2] - lut[b0 + 2]) * frac;
    } else {
      const [r, g, b] = evalSoftBoxRgb(dEff, gain, spread, ground, notchFloor, chromaRetention);
      out[k] = r;
      out[k + 1] = g;
      out[k + 2] = b;
    }
  }
  return out;
}

/** The thickest film soapFilmLut reaches, nm of d_eff = h cos θ_t (a fresh film is drawn at up to about 1.5 µm, PLAN 32d). */
export const SOAP_LUT_MAX_NM = 2000;
/** Its step, nm: the eye's bands are tens of nm wide, so the plate's linear read between entries is exact to the eye. */
export const SOAP_LUT_STEP_NM = 2;

/**
 * The reflected colour of the frame's film as a table for the plate (PLAN
 * 32d): rgba per SOAP_LUT_STEP_NM of effective thickness d_eff = h cos θ_t,
 * from 0 to SOAP_LUT_MAX_NM, in *linear* sRGB at reflectance gain 1, so the
 * plate applies its own gain and encodes (sRGB's curve is not linear, and a
 * table of encoded colours could not be scaled). It is soapFilmRgb's own
 * soft-box colour (the 4-point path spread, the dark ground and shortcut
 * (f)'s grade, 32b-1), so the plate draws the film the checks judge.
 */
export function soapFilmLut(opts: Omit<SoapFilmRgbOptions, 'cosI' | 'gain' | 'softBox'> = {}): Float32Array {
  const spread = opts.spread ?? 0.025;
  const ground = opts.ground ?? 0.0004;
  const notchFloor = opts.notchFloor ?? 0.0725;
  const chromaRetention = opts.chromaRetention ?? 0.67;
  const decode = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const count = Math.round(SOAP_LUT_MAX_NM / SOAP_LUT_STEP_NM) + 1;
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const rgb = evalSoftBoxRgb(i * SOAP_LUT_STEP_NM, 1, spread, ground, notchFloor, chromaRetention);
    out[4 * i] = decode(rgb[0]);
    out[4 * i + 1] = decode(rgb[1]);
    out[4 * i + 2] = decode(rgb[2]);
    out[4 * i + 3] = 1;
  }
  return out;
}

/**
 * The plate's table with the film's own colour after it (Film Colour,
 * PLAN 59-50b): soapFilmLut as it is, then the same table with the grade
 * off (`notchFloor` 0, `chromaRetention` 1), one buffer of twice the entries.
 *
 * Why there are two. The grade is shortcut (f) above: it lifts each colour's
 * lowest channel and pulls a third of its chroma to grey, so that the film
 * matches a photograph taken under a soft box as wide as the frame, where
 * 15% of the picture is saturated. That is the right film for that
 * photograph. Filmed in the Mac app as a show's look, lit by its own lamp
 * (Film Lamp), the graded film read "washed out" to the owner beside a real
 * show; the same film drawn from the ungraded table, every other thing
 * equal, is the gold, magenta and deep blue of Newton's series, and its dark
 * bands are dark (the first-order blue and the purple under it reflect a
 * few percent of what the white beside them does, where the grade's floor
 * holds them at 7% of the brightest channel). The ungraded table is Airy's
 * reflectance through the 4-point path spread on the dark ground and nothing
 * else: a film under a small lamp, seen by an eye. The plate mixes the two
 * by the dial, in linear light, so 0 is every look as it was made.
 */
export function soapFilmLutPair(): Float32Array {
  const graded = soapFilmLut();
  const own = soapFilmLut({ notchFloor: 0, chromaRetention: 1 });
  const out = new Float32Array(graded.length + own.length);
  out.set(graded, 0);
  out.set(own, graded.length);
  return out;
}
