/*
  The elastic (Marangoni) soap film step (PLAN 53-20c, docs/plan/32-soap-film.md
  32j; judged by `npm run soaptension` in scripts/soaptension.mjs).

  A vertical soap film hangs in its frame because its surfactant monolayers
  carry its weight. The film sags slightly, stretching the top and crowding the
  bottom so the surfactant concentration ratio `gamma` (relative to its resting
  value 1) is lower at the top and higher at the bottom. With Gibbs elasticity
  `E` (N/m, both faces together), the tension is `T = T0 - E * (gamma - 1)`, so
  the net in-plane force balance under drag `zeta` is:

    zeta * u = -E * grad(gamma) + rho * g * h * yhat

  with the FULL film weight (no mean thickness subtracted). Both surfactant and
  liquid travel on the same staggered face velocities:

    d(gamma)/dt + div(gamma * u) = 0
    dh/dt       + div(h * u)     = 0

  so a parcel keeps both its liquid and its soap (`h / gamma` rides with the
  film).

  Why this is implicit instead of explicit substeps: surfactant evens out as a
  diffusion with diffusivity `D = E / zeta` (~0.027 m^2/s for `E = 0.04` N/m,
  `zeta = 1.5`), giving an explicit stability limit `dx^2 / (4 D) ≈ 9 us` on a
  1 mm grid — more than 5000 times smaller than the film's 50 ms step. Instead,
  each call performs one linearized implicit solve on `gamma`:

    1. Weight-only face velocities `v* = (rho * g / zeta) * h_face` on interior
       vertical faces (walls 0; faces touching ruptured cells 0).
    2. Explicit weight divergence on the right-hand side:
       `rhs = gamma0 - (dt / dx) * div(gammaFace * v*)`.
    3. Solve `gamma * (1 + sum(w)) = rhs + sum(w * gamma_nb)` by SOR to a tight
       residual, where `w = (dt / dx) * (E / (zeta * dx)) * gammaFace` on
       interior faces (0 on walls and ruptured-cell faces). Because `gammaFace`
       is frozen at `gamma0`, the linear system is symmetric positive definite
       and strictly diagonally dominant, well-conditioned even at 5000x the
       explicit limit.
    4. Compute the elastic face velocities from the new `gamma`:
       `u = v* - (E / zeta) * (gamma_R - gamma_L) / dx`.
    5. Update `gamma` conservatively in flux form using `gammaFace * u` (so total
       surfactant is conserved to machine precision), and advect `h` (and `age`)
       with the same minmod-limited second-order scheme on the same faces.

  Note on zero gravity: there is no early return when `v*` is zero. A poked
  film with `g = 0` still has a nonzero `grad(gamma)` and must relax through
  the elastic solve even with no weight on the film.

  Kept beside `src/lib/soapFilm.ts` because `soapFilm.ts` is already past the
  40 KB size warning; `stepSoapFilm` dispatches here when `elasticity > 0` and
  otherwise leaves today's incompressible path untouched to the bit.
*/

import type { SoapFilm } from './soapFilm';

const RHO_WATER = 1000; // kg/m^3

interface ElasticScratch {
  gamma0: Float64Array;
  gammaFaceX: Float64Array;
  gammaFaceY: Float64Array;
  fgX: Float64Array;
  fgY: Float64Array;
  wX: Float64Array;
  wY: Float64Array;
}

const SCRATCH = new WeakMap<SoapFilm, ElasticScratch>();

function getScratch(f: SoapFilm): ElasticScratch {
  const n = f.nx * f.ny;
  const nu = (f.nx + 1) * f.ny;
  const nv = f.nx * (f.ny + 1);
  let s = SCRATCH.get(f);
  if (!s || s.gamma0.length !== n || s.gammaFaceX.length !== nu || s.gammaFaceY.length !== nv) {
    s = {
      gamma0: new Float64Array(n),
      gammaFaceX: new Float64Array(nu),
      gammaFaceY: new Float64Array(nv),
      fgX: new Float64Array(nu),
      fgY: new Float64Array(nv),
      wX: new Float64Array(nu),
      wY: new Float64Array(nv),
    };
    SCRATCH.set(f, s);
  }
  return s;
}

const minmod = (a: number, b: number): number => {
  if (a * b <= 0) return 0;
  return Math.abs(a) < Math.abs(b) ? a : b;
};

/**
 * Advance the film's flow, surfactant concentration `f.gamma`, thickness `f.h`,
 * and Vrij clock `f.age` by `dt` seconds under full weight and Gibbs elasticity
 * `elasticity` (N/m, both faces together). Caller handles border drainage,
 * evaporation, and black spots afterwards.
 */
export function stepSoapFilmElastic(
  f: SoapFilm,
  dt: number,
  g: number,
  zeta: number,
  elasticity: number,
): void {
  const { nx, ny, dx, h, gamma, uf, vf, u, v, p, ruptured, age, ox, oy, rhs, sx, sy, fx, fy, faX, faY } = f;
  const n = nx * ny;
  const sc = getScratch(f);
  const { gamma0, gammaFaceX, gammaFaceY, fgX, fgY, wX, wY } = sc;

  let anyBlack = false;
  for (let c = 0; c < n; c++) {
    gamma0[c] = gamma[c];
    if (ruptured[c]) anyBlack = true;
    else { ox[c] = 0; oy[c] = 0; }
  }

  // 1. Face velocities from the full weight alone (no mean subtracted).
  uf.fill(0);
  vf.fill(0);
  const weightScale = (RHO_WATER * g * 1e-9) / zeta;
  if (g !== 0 && n > 1) {
    for (let j = 1; j < ny; j++) {
      const rowAbove = (j - 1) * nx;
      const rowBelow = j * nx;
      for (let i = 0; i < nx; i++) {
        if (anyBlack && (ruptured[rowAbove + i] || ruptured[rowBelow + i])) continue;
        const hFace = 0.5 * (h[rowAbove + i] + h[rowBelow + i]);
        vf[rowBelow + i] = weightScale * hFace;
      }
    }
  }

  const invDx = 1 / dx;
  const marangoni = elasticity / zeta;
  const elasticDx = marangoni * invDx;

  // With dt <= 0 we still report the instantaneous force balance velocities
  // on the current gamma and h without advancing either field.
  if (dt <= 0) {
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      const uRow = j * (nx + 1);
      for (let i = 1; i < nx; i++) {
        if (anyBlack && (ruptured[row + i - 1] || ruptured[row + i])) continue;
        uf[uRow + i] = -elasticDx * (gamma0[row + i] - gamma0[row + i - 1]);
      }
    }
    for (let j = 1; j < ny; j++) {
      const rowAbove = (j - 1) * nx;
      const rowBelow = j * nx;
      for (let i = 0; i < nx; i++) {
        if (anyBlack && (ruptured[rowAbove + i] || ruptured[rowBelow + i])) continue;
        vf[rowBelow + i] -= elasticDx * (gamma0[rowBelow + i] - gamma0[rowAbove + i]);
      }
    }
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      const uRow = j * (nx + 1);
      for (let i = 0; i < nx; i++) {
        u[row + i] = 0.5 * (uf[uRow + i] + uf[uRow + i + 1]);
        v[row + i] = 0.5 * (vf[row + i] + vf[row + nx + i]);
        p[row + i] = marangoni * (gamma0[row + i] - 1);
      }
    }
    f.lastG = NaN;
    return;
  }

  // 2. Face surfactant values gamma0_face, diffusion weights w, and explicit
  //    weight-flow divergence on the right-hand side.
  const dtdx = dt * invDx;
  const wScale = dtdx * elasticDx;
  gammaFaceX.fill(0);
  gammaFaceY.fill(0);
  wX.fill(0);
  wY.fill(0);
  let maxW = 0;

  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 1; i < nx; i++) {
      if (anyBlack && (ruptured[row + i - 1] || ruptured[row + i])) continue;
      const gFace = Math.max(0, 0.5 * (gamma0[row + i - 1] + gamma0[row + i]));
      gammaFaceX[uRow + i] = gFace;
      const w = wScale * gFace;
      wX[uRow + i] = w;
      if (w > maxW) maxW = w;
    }
  }
  for (let j = 1; j < ny; j++) {
    const rowAbove = (j - 1) * nx;
    const rowBelow = j * nx;
    for (let i = 0; i < nx; i++) {
      if (anyBlack && (ruptured[rowAbove + i] || ruptured[rowBelow + i])) continue;
      const gFace = Math.max(0, 0.5 * (gamma0[rowAbove + i] + gamma0[rowBelow + i]));
      gammaFaceY[rowBelow + i] = gFace;
      const w = wScale * gFace;
      wY[rowBelow + i] = w;
      if (w > maxW) maxW = w;
    }
  }

  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    for (let i = 0; i < nx; i++) {
      const c = row + i;
      if (anyBlack && ruptured[c]) {
        rhs[c] = gamma0[c];
        continue;
      }
      const fS = j < ny - 1 ? gammaFaceY[(j + 1) * nx + i] * vf[(j + 1) * nx + i] : 0;
      const fN = j > 0 ? gammaFaceY[row + i] * vf[row + i] : 0;
      rhs[c] = gamma0[c] - dtdx * (fS - fN);
    }
  }

  // 3. Linearized implicit solve on gamma:
  //      gamma_c * (1 + sum(w)) = rhs_c + sum(w * gamma_nb)
  //    Always runs even when v* = 0 so a poked film with g = 0 relaxes.
  //    The slowest non-constant Neumann mode on the grid sets the Jacobi
  //    spectral radius bound for optimal SOR relaxation.
  let maxRes0 = 0;
  let maxGamma0 = 0;
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 0; i < nx; i++) {
      const c = row + i;
      const gc = gamma0[c];
      if (Math.abs(gc) > maxGamma0) maxGamma0 = Math.abs(gc);
      if (anyBlack && ruptured[c]) continue;
      const wW = i > 0 ? wX[uRow + i] : 0;
      const wE = i < nx - 1 ? wX[uRow + i + 1] : 0;
      const wN = j > 0 ? wY[row + i] : 0;
      const wS = j < ny - 1 ? wY[row + nx + i] : 0;
      const sumW = wW + wE + wN + wS;
      let sumWN = 0;
      if (wW > 0) sumWN += wW * gamma0[c - 1];
      if (wE > 0) sumWN += wE * gamma0[c + 1];
      if (wN > 0) sumWN += wN * gamma0[c - nx];
      if (wS > 0) sumWN += wS * gamma0[c + nx];
      const r = Math.abs(rhs[c] + sumWN - gc * (1 + sumW));
      if (r > maxRes0) maxRes0 = r;
    }
  }

  if (maxRes0 > 0) {
    const m = Math.max(2, nx, ny);
    const muJ = (2 * maxW * (1 + Math.cos(Math.PI / m))) / (1 + 4 * maxW);
    const omega = 2 / (1 + Math.sqrt(Math.max(1e-12, 1 - muJ * muJ)));
    const roundoffFloor = 64 * Number.EPSILON * (1 + 4 * maxW) * Math.max(1, maxGamma0);
    const tol = Math.max(roundoffFloor, 1e-10 * maxRes0);
    const maxIter = 2000;

    // The solve's one mode with no gradient is the film's mean. The walls let no surfactant out, so
    // the fluxes cancel in a sum over the film and the answer's mean is known before it starts: the
    // mean of gamma0. The sweeps cannot find it themselves, because a uniform error meets only the 1
    // on the diagonal against weights of up to 6e4, so it decays by about 1 part in w a sweep: a
    // 48-cell film at 0.4 N/m and 0.25 s steps ran all 2000 sweeps, left a residual of 2e-3, and the
    // flux form of step 5 carried that into the next step's start, where it doubled every step (the
    // stretch grew from 9e-4 to 2e-2 in six steps, on its way to a film with less than no
    // surfactant). Set to its known mean every few sweeps, the same solve converges.
    const meanEvery = 16;
    const holdMean = () => {
      let d = 0, live = 0;
      for (let c = 0; c < n; c++) if (!ruptured[c]) { d += gamma0[c] - gamma[c]; live++; }
      if (live === 0) return;
      d /= live;
      for (let c = 0; c < n; c++) if (!ruptured[c]) gamma[c] += d;
    };

    for (let iter = 0; iter < maxIter; iter++) {
      if (iter > 0 && iter % meanEvery === 0) holdMean();
      let maxRes = 0;
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        const uRow = j * (nx + 1);
        for (let i = 0; i < nx; i++) {
          const c = row + i;
          if (anyBlack && ruptured[c]) continue;
          const wW = i > 0 ? wX[uRow + i] : 0;
          const wE = i < nx - 1 ? wX[uRow + i + 1] : 0;
          const wN = j > 0 ? wY[row + i] : 0;
          const wS = j < ny - 1 ? wY[row + nx + i] : 0;
          const diag = 1 + wW + wE + wN + wS;
          let sumWN = rhs[c];
          if (wW > 0) sumWN += wW * gamma[c - 1];
          if (wE > 0) sumWN += wE * gamma[c + 1];
          if (wN > 0) sumWN += wN * gamma[c - nx];
          if (wS > 0) sumWN += wS * gamma[c + nx];
          const target = sumWN / diag;
          const diff = target - gamma[c];
          gamma[c] += omega * diff;
          const r = Math.abs(diff * diag);
          if (r > maxRes) maxRes = r;
        }
      }
      if (iter >= 4 && maxRes <= tol) break;
    }
  }

  // 4. Face velocities with the new gamma: u = v* - (E / zeta) * d(gamma)/dx.
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    uf[uRow] = 0;
    for (let i = 1; i < nx; i++) {
      if (anyBlack && (ruptured[row + i - 1] || ruptured[row + i])) {
        uf[uRow + i] = 0;
        continue;
      }
      uf[uRow + i] = -elasticDx * (gamma[row + i] - gamma[row + i - 1]);
    }
    uf[uRow + nx] = 0;
  }
  for (let i = 0; i < nx; i++) {
    vf[i] = 0;
    vf[ny * nx + i] = 0;
  }
  for (let j = 1; j < ny; j++) {
    const rowAbove = (j - 1) * nx;
    const rowBelow = j * nx;
    for (let i = 0; i < nx; i++) {
      if (anyBlack && (ruptured[rowAbove + i] || ruptured[rowBelow + i])) {
        vf[rowBelow + i] = 0;
        continue;
      }
      vf[rowBelow + i] -= elasticDx * (gamma[rowBelow + i] - gamma[rowAbove + i]);
    }
  }

  let uMax = 0;
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 0; i < nx; i++) {
      const uc = 0.5 * (uf[uRow + i] + uf[uRow + i + 1]);
      const vc = 0.5 * (vf[row + i] + vf[row + nx + i]);
      u[row + i] = uc;
      v[row + i] = vc;
      p[row + i] = marangoni * (gamma[row + i] - 1);
    }
  }
  for (let i = 0; i < uf.length; i++) { const a = Math.abs(uf[i]); if (a > uMax) uMax = a; }
  for (let i = 0; i < vf.length; i++) { const a = Math.abs(vf[i]); if (a > uMax) uMax = a; }

  // 5. Update gamma conservatively in flux form using the exact face velocities
  //    and gamma0 face values from step 2 so total surfactant is kept to
  //    machine precision.
  fgX.fill(0);
  fgY.fill(0);
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 1; i < nx; i++) {
      fgX[uRow + i] = uf[uRow + i] * gammaFaceX[uRow + i];
    }
  }
  for (let j = 1; j < ny; j++) {
    const rowBelow = j * nx;
    for (let i = 0; i < nx; i++) {
      fgY[rowBelow + i] = vf[rowBelow + i] * gammaFaceY[rowBelow + i];
    }
  }
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    const uRow = j * (nx + 1);
    for (let i = 0; i < nx; i++) {
      const c = row + i;
      if (anyBlack && ruptured[c]) continue;
      gamma[c] = gamma0[c] - dtdx * (fgX[uRow + i + 1] - fgX[uRow + i] + fgY[row + nx + i] - fgY[row + i]);
    }
  }

  // Advect h (minmod second-order TVD) and Vrij's clock `age` (upwind) on the
  // exact same face velocities so h / gamma rides with the film.
  if (uMax > 1e-18) {
    const steps = Math.max(1, Math.ceil((uMax * dt) / (0.45 * dx)));
    const subDt = dt / steps;
    const subDtdx = subDt * invDx;

    for (let s = 0; s < steps; s++) {
      sx.fill(0);
      sy.fill(0);
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        for (let i = 1; i < nx - 1; i++) {
          const c = row + i;
          if (anyBlack && (ruptured[c] || ruptured[c - 1] || ruptured[c + 1])) continue;
          sx[c] = minmod(h[c] - h[c - 1], h[c + 1] - h[c]);
        }
      }
      for (let j = 1; j < ny - 1; j++) {
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const c = row + i;
          if (anyBlack && (ruptured[c] || ruptured[c - nx] || ruptured[c + nx])) continue;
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
          if (anyBlack && (ruptured[cL] || ruptured[cR])) continue;
          const vel = uf[uRow + i];
          const cfl = Math.min(1, Math.abs(vel) * subDtdx);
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
          if (anyBlack && (ruptured[cN] || ruptured[cS])) continue;
          const vel = vf[row + i];
          const cfl = Math.min(1, Math.abs(vel) * subDtdx);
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
          if (anyBlack && ruptured[c]) continue;
          h[c] -= subDtdx * (fx[uRow + i + 1] - fx[uRow + i] + fy[row + nx + i] - fy[row + i]);
          age[c] = Math.max(0, age[c] - subDtdx * (faX[uRow + i + 1] - faX[uRow + i] + faY[row + nx + i] - faY[row + i]));
        }
      }
    }
  }

  // Invalidate incompressible warm-start pressure cache if the caller later
  // switches back to elasticity = 0.
  f.lastG = NaN;
}
