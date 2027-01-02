#!/usr/bin/env node
/**
 * Known answers for the solver's reaction-diffusion kernels from linear
 * stability theory (PLAN.md 53-6b, first part).
 *
 *   npm run rxntheory   (node only: CPU reference against linear theory)
 *
 * The app steps two distinct reaction-diffusion systems in
 * `src/gpu/wgsl/fluid/reactions.ts`:
 *
 *   1. `rxnStep` (`this.rxn`, stepped in `src/gpu/fluid.ts` for Chemical Clock,
 *      `bzReaction = 0.78`): this is NOT Gray-Scott. It is the two-variable
 *      Tyson-Fife Oregonator for the Belousov-Zhabotinsky (BZ) reaction, with
 *      eps = 0.05, q = 0.002, f = 1.4, D_u = 1.0, D_v = 0. Its non-trivial
 *      uniform steady state (u* = v* = 0.011605) has J(0) with positive trace
 *      (+11.51) and positive determinant (+7.25): the k = 0 mode itself is
 *      unstable (lam(0) = 10.845), and Re(lam(k)) decreases monotonically with
 *      k^2 because D_v = 0. So Chemical Clock is an excitable/oscillatory wave
 *      medium (dominant linear mode k* = 0, infinite wavelength) rather than a
 *      finite-wavelength Turing instability.
 *
 *   2. `grayScott` (`this.chem`, stepped via `stepChemistry` in
 *      `src/gpu/fluid/inputs.ts` and driven by `LiquidVisualizer.tsx` for the
 *      chemistry looks): this IS Gray-Scott, mapped from `chemistryPattern`
 *      p in [0, 1] and `chemistryWidth` w = 2^((width - 0.5) * 4) on CHEM_REF = 384:
 *        F = 0.03 + 0.01 * p,  k = 0.055 + 0.005 * p,  Du = 0.16 * w,  Dv = 0.08 * w
 *      (diffusion ratio Du / Dv = 2).
 *      - `turing-print` (p = 1, w = 1): F = 0.04, k = 0.06 sits on the
 *        saddle-node F = 4(F + k)^2 with uniform steady state (u*, v*) = (0.5, 0.2).
 *        Linear stability gives a finite-wavelength peak at k* = 0.3486 rad/cell
 *        (dominant wavelength 18.03 cells at CHEM_REF = 384, discrete bin m* = 7
 *        with wavelength 18.29 cells on N = 128) and growth rate lam* = 2.701e-2.
 *      - Interior chemistry curve `p = 0.8` (F = 0.038, k = 0.059): uniform
 *        steady state (u*, v*) = (0.45106, 0.21505) has a genuine Turing band
 *        separated from k = 0 by damped modes, peaking at k* = 0.4960 rad/cell
 *        (wavelength 12.67 cells, discrete bin m* = 5 with wavelength 12.80
 *        cells on N = 64) and growth rate lam* = 1.032e-2.
 *      - `neon-coral-reef` (p = 0, F = 0.03, k = 0.055): steady state
 *        (u*, v*) = (0.40426, 0.21026) has tr(J(0)) = +1.079e-2 > 0 and
 *        Re(lam(k)) peaking at k* = 0 (no finite-wavelength linear Turing peak;
 *        coral grows from finite-amplitude seeds).
 *
 * Each check compares the CPU reference of the discrete five-point explicit
 * step (`grayScott` / `rxnStep`) on a small periodic grid against exact linear
 * stability theory (growth rate within 10%, 2D FFT spectral peak within 1 bin)
 * plus the control where Du / Dv = 1 destroys the Turing peak.
 */

const GROWTH_TOL = 0.10;
const BIN_TOL = 1;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** In-place radix-2 Cooley-Tukey 1D FFT. */
function fft1d(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    const wr0 = Math.cos(a);
    const wi0 = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let j = 0; j < len / 2; j++) {
        const u = i + j;
        const v = u + len / 2;
        const tr = re[v] * wr - im[v] * wi;
        const ti = re[v] * wi + im[v] * wr;
        re[v] = re[u] - tr;
        im[v] = im[u] - ti;
        re[u] += tr;
        im[u] += ti;
        const nwr = wr * wr0 - wi * wi0;
        wi = wr * wi0 + wi * wr0;
        wr = nwr;
      }
    }
  }
}

/**
 * Radially averaged 2D power spectrum of `field` on an N x N periodic grid.
 * Averaging per ring (rather than summing) removes the 2*pi*r mode-count bias
 * toward high-wavenumber rings.
 */
function radialAveragePsd(field, N) {
  const re = new Float64Array(N * N);
  const im = new Float64Array(N * N);
  let mean = 0;
  for (let i = 0; i < N * N; i++) mean += field[i];
  mean /= N * N;
  for (let i = 0; i < N * N; i++) re[i] = field[i] - mean;

  const r = new Float64Array(N);
  const m = new Float64Array(N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      r[x] = re[y * N + x];
      m[x] = im[y * N + x];
    }
    fft1d(r, m);
    for (let x = 0; x < N; x++) {
      re[y * N + x] = r[x];
      im[y * N + x] = m[x];
    }
  }
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      r[y] = re[y * N + x];
      m[y] = im[y * N + x];
    }
    fft1d(r, m);
    for (let y = 0; y < N; y++) {
      re[y * N + x] = r[y];
      im[y * N + x] = m[y];
    }
  }

  const half = N >> 1;
  const sum = new Float64Array(half);
  const cnt = new Int32Array(half);
  for (let ky = 0; ky < N; ky++) {
    const sy = ky <= half ? ky : ky - N;
    for (let kx = 0; kx < N; kx++) {
      const sx = kx <= half ? kx : kx - N;
      const rad = Math.round(Math.hypot(sx, sy));
      if (rad > 0 && rad < half) {
        const idx = ky * N + kx;
        sum[rad] += re[idx] * re[idx] + im[idx] * im[idx];
        cnt[rad]++;
      }
    }
  }
  const avg = new Float64Array(half);
  for (let b = 1; b < half; b++) avg[b] = cnt[b] > 0 ? sum[b] / cnt[b] : 0;
  return avg;
}

/** Leading eigenvalue and eigenvector of a 2x2 reaction-diffusion Jacobian. */
function leadingEigen(fu, fv, gu, gv, Du, Dv, lap) {
  const a11 = fu + Du * lap;
  const a22 = gv + Dv * lap;
  const tr = a11 + a22;
  const det = a11 * a22 - fv * gu;
  const disc = tr * tr - 4 * det;
  const reLam = disc >= 0 ? 0.5 * (tr + Math.sqrt(disc)) : 0.5 * tr;
  return { lam: reLam, disc, vec: [fv, reLam - a11] };
}

/** Project cosine mode amplitude along x at integer bin `m` on an N x N grid. */
function cosineModeAmplitude(field, base, N, m) {
  const kx = (2 * Math.PI * m) / N;
  let s = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      s += (field[y * N + x] - base) * Math.cos(kx * x);
    }
  }
  return Math.abs((2 * s) / (N * N));
}

/** Deterministic zero-mean white-noise perturbation around `(uStar, vStar)`. */
function seedNoise(N, uStar, vStar, amp, seed = 424242) {
  let rng = seed;
  const rand = () => ((rng = (rng * 16807) % 2147483647) / 2147483647) - 0.5;
  const u = new Float64Array(N * N);
  const v = new Float64Array(N * N);
  let mu = 0;
  let mv = 0;
  for (let i = 0; i < N * N; i++) {
    const du = amp * rand();
    const dv = amp * rand();
    u[i] = uStar + du;
    v[i] = vStar + dv;
    mu += du;
    mv += dv;
  }
  mu /= N * N;
  mv /= N * N;
  for (let i = 0; i < N * N; i++) {
    u[i] -= mu;
    v[i] -= mv;
  }
  return { u, v };
}

/** Seed a single linear eigenmode `m` along x around `(uStar, vStar)`. */
function seedMode(N, uStar, vStar, vec, m, amp) {
  const norm = Math.hypot(vec[0], vec[1]);
  const eU = vec[0] / norm;
  const eV = vec[1] / norm;
  const kx = (2 * Math.PI * m) / N;
  const u = new Float64Array(N * N);
  const v = new Float64Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const c = Math.cos(kx * x);
      const i = y * N + x;
      u[i] = uStar + amp * eU * c;
      v[i] = vStar + amp * eV * c;
    }
  }
  return { u, v };
}

/**
 * Analytic linear stability for Gray-Scott (`reactions.ts:grayScott`) on both
 * the continuous plane and the 5-point periodic N x N grid.
 */
function grayScottTheory(F, k, Du, Dv, N) {
  const s2 = Math.max(0, 1 - (4 * (F + k) * (F + k)) / F);
  const uStar = 0.5 * (1 - Math.sqrt(s2));
  const vStar = (F * (1 - uStar)) / (F + k);
  const fu = -vStar * vStar - F;
  const fv = -2 * (F + k);
  const gu = vStar * vStar;
  const gv = F + k;

  const eigenAtBin = (m) => {
    const lap = m === 0 ? 0 : 2 * (Math.cos((2 * Math.PI * m) / N) - 1);
    return leadingEigen(fu, fv, gu, gv, Du, Dv, lap);
  };

  let bestBin = 0;
  let bestLam = eigenAtBin(0).lam;
  for (let m = 1; m < N >> 1; m++) {
    const { lam } = eigenAtBin(m);
    if (lam > bestLam) {
      bestLam = lam;
      bestBin = m;
    }
  }

  let contK = 0;
  let contLam = eigenAtBin(0).lam;
  for (let i = 1; i <= 4000; i++) {
    const kk = i * 0.0005;
    const { lam } = leadingEigen(fu, fv, gu, gv, Du, Dv, -kk * kk);
    if (lam > contLam) {
      contLam = lam;
      contK = kk;
    }
  }

  return {
    uStar,
    vStar,
    fu,
    gv,
    eigenAtBin,
    bestBin,
    bestLam,
    lam0: eigenAtBin(0).lam,
    contK,
    contWavelength: contK > 0 ? (2 * Math.PI) / contK : Infinity,
  };
}

/** CPU reference of `REACTION_KERNELS.grayScott` (explicit 5-point step). */
function stepGrayScott(N, F, k, Du, Dv, dt, steps, uInit, vInit) {
  let u0 = new Float64Array(uInit);
  let v0 = new Float64Array(vInit);
  let u1 = new Float64Array(N * N);
  let v1 = new Float64Array(N * N);
  for (let s = 0; s < steps; s++) {
    for (let y = 0; y < N; y++) {
      const ym = ((y - 1 + N) % N) * N;
      const yp = ((y + 1) % N) * N;
      const y0 = y * N;
      for (let x = 0; x < N; x++) {
        const xm = (x - 1 + N) % N;
        const xp = (x + 1) % N;
        const i = y0 + x;
        const uc = u0[i];
        const vc = v0[i];
        const lu = u0[y0 + xm] + u0[y0 + xp] + u0[ym + x] + u0[yp + x] - 4 * uc;
        const lv = v0[y0 + xm] + v0[y0 + xp] + v0[ym + x] + v0[yp + x] - 4 * vc;
        const uvv = uc * vc * vc;
        u1[i] = Math.min(1, Math.max(0, uc + dt * (Du * lu - uvv + F * (1 - uc))));
        v1[i] = Math.min(1, Math.max(0, vc + dt * (Dv * lv + uvv - (F + k) * vc)));
      }
    }
    [u0, u1] = [u1, u0];
    [v0, v1] = [v1, v0];
  }
  return { u: u0, v: v0 };
}

/** Run the full Gray-Scott linear-growth + broadband-spectrum suite. */
function measureGrayScott({ F, k, Du, Dv, N, dt, growthSteps, noiseSteps, noiseAmp, targetBin }) {
  const th = grayScottTheory(F, k, Du, Dv, N);
  const modeBin = targetBin ?? th.bestBin;
  const modeTh = th.eigenAtBin(modeBin);
  const seeded = seedMode(N, th.uStar, th.vStar, modeTh.vec, modeBin, 1e-4);
  const a0 = cosineModeAmplitude(seeded.v, th.vStar, N, modeBin);
  const afterMode = stepGrayScott(N, F, k, Du, Dv, dt, growthSteps, seeded.u, seeded.v);
  const a1 = cosineModeAmplitude(afterMode.v, th.vStar, N, modeBin);
  const measLam = Math.log(a1 / a0) / (growthSteps * dt);
  const growthRelErr = Math.abs(measLam - modeTh.lam) / Math.max(1e-12, Math.abs(modeTh.lam));

  const noise = seedNoise(N, th.uStar, th.vStar, noiseAmp);
  const afterNoise = stepGrayScott(N, F, k, Du, Dv, dt, noiseSteps, noise.u, noise.v);
  const avgPsd = radialAveragePsd(afterNoise.v, N);
  let peakBin = 1;
  for (let b = 2; b < avgPsd.length; b++) {
    if (avgPsd[b] > avgPsd[peakBin]) peakBin = b;
  }
  const hasTuringPeak =
    th.bestBin >= 2 &&
    th.bestLam > th.lam0 &&
    peakBin >= 2 &&
    Math.abs(peakBin - th.bestBin) <= BIN_TOL &&
    avgPsd[peakBin] > avgPsd[1];

  return { th, modeBin, modeTh, measLam, growthRelErr, peakBin, avgPsd, hasTuringPeak };
}

// ── 1. Gray-Scott: Turing Print (F = 0.04, k = 0.06, Du = 0.16, Dv = 0.08) ──
{
  const cfg = { F: 0.04, k: 0.06, Du: 0.16, Dv: 0.08, N: 128, dt: 1.0, growthSteps: 100, noiseSteps: 700, noiseAmp: 1e-11 };
  const gs = measureGrayScott(cfg);
  check(
    'Gray-Scott (turing-print): seeded mode growth rate within 10% of linear theory',
    gs.growthRelErr <= GROWTH_TOL,
    `m=${gs.modeBin} meas=${gs.measLam.toExponential(4)} vs theory=${gs.modeTh.lam.toExponential(4)} (err=${(gs.growthRelErr * 100).toFixed(2)}%)`
  );
  check(
    'Gray-Scott (turing-print): broadband spectrum peak within 1 bin of linear theory',
    gs.hasTuringPeak,
    `peakBin=${gs.peakBin} (wl=${(cfg.N / gs.peakBin).toFixed(2)}) vs theoryBin=${gs.th.bestBin} (contWl=${gs.th.contWavelength.toFixed(2)} cells, avg[${gs.peakBin}]=${gs.avgPsd[gs.peakBin].toExponential(2)} > avg[1]=${gs.avgPsd[1].toExponential(2)})`
  );

  const ctrl = measureGrayScott({ ...cfg, Dv: cfg.Du, targetBin: gs.th.bestBin });
  check(
    'Control (turing-print, Du/Dv = 1): finite-wavelength Turing pattern vanishes',
    !ctrl.hasTuringPeak && ctrl.peakBin === 1 && ctrl.th.bestBin === 0,
    `Du=Dv=${cfg.Du}: theoryPeakBin=${ctrl.th.bestBin}, spectrumPeakBin=${ctrl.peakBin}, avg[${gs.th.bestBin}]=${ctrl.avgPsd[gs.th.bestBin].toExponential(2)} < avg[1]=${ctrl.avgPsd[1].toExponential(2)}`
  );
}

// ── 2. Gray-Scott: chemistryPattern = 0.8 (F = 0.038, k = 0.059) ───────────
{
  const cfg = { F: 0.038, k: 0.059, Du: 0.16, Dv: 0.08, N: 64, dt: 1.0, growthSteps: 100, noiseSteps: 500, noiseAmp: 1e-6 };
  const gs = measureGrayScott(cfg);
  check(
    'Gray-Scott (chemistryPattern=0.8): seeded Turing-band growth rate within 10% of linear theory',
    gs.growthRelErr <= GROWTH_TOL,
    `m=${gs.modeBin} meas=${gs.measLam.toExponential(4)} vs theory=${gs.modeTh.lam.toExponential(4)} (err=${(gs.growthRelErr * 100).toFixed(2)}%)`
  );
  check(
    'Gray-Scott (chemistryPattern=0.8): broadband spectrum peak within 1 bin of linear theory',
    gs.hasTuringPeak,
    `peakBin=${gs.peakBin} (wl=${(cfg.N / gs.peakBin).toFixed(2)}) vs theoryBin=${gs.th.bestBin} (contWl=${gs.th.contWavelength.toFixed(2)} cells, avg[${gs.peakBin}]=${gs.avgPsd[gs.peakBin].toExponential(2)} > avg[1]=${gs.avgPsd[1].toExponential(2)})`
  );

  const ctrl = measureGrayScott({ ...cfg, Dv: cfg.Du, targetBin: gs.th.bestBin });
  check(
    'Control (chemistryPattern=0.8, Du/Dv = 1): Turing mode is damped and peak disappears',
    !ctrl.hasTuringPeak && ctrl.peakBin === 1 && ctrl.modeTh.lam < 0,
    `Du=Dv=${cfg.Du}: theoryLam(${gs.th.bestBin})=${ctrl.modeTh.lam.toExponential(3)} (<0), spectrumPeakBin=${ctrl.peakBin}, avg[${gs.th.bestBin}]=${ctrl.avgPsd[gs.th.bestBin].toExponential(2)}`
  );
}

// ── 3. Gray-Scott: Neon Coral Reef (p = 0, F = 0.03, k = 0.055) ────────────
{
  const th = grayScottTheory(0.03, 0.055, 0.16, 0.08, 128);
  check(
    'Gray-Scott (neon-coral-reef, p=0): uniform state peaks at k=0 (no linear Turing peak)',
    th.bestBin === 0 && th.lam0 > 0,
    `u*=${th.uStar.toFixed(4)}, v*=${th.vStar.toFixed(4)}, lam(0)=${th.lam0.toExponential(3)}, peakBin=${th.bestBin}`
  );
}

// ── 4. Belousov-Zhabotinsky Oregonator (rxnStep, Chemical Clock) ───────────
{
  const EPS = 0.05;
  const Q = 0.002;
  const F_BZ = 1.4;
  const DU_BZ = 1.0;
  const DV_BZ = 0.0;
  const b = F_BZ + Q - 1;
  const c = -(1 + F_BZ) * Q;
  const uStar = 0.5 * (-b + Math.sqrt(b * b - 4 * c));
  const vStar = uStar;
  const fu = (1 - 2 * uStar - (F_BZ * vStar * 2 * Q) / (uStar + Q) ** 2) / EPS;
  const fv = (-F_BZ * (uStar - Q) / (uStar + Q)) / EPS;
  const gu = 1;
  const gv = -1;

  const bzEigen = (m, N) => {
    const lap = m === 0 ? 0 : 2 * (Math.cos((2 * Math.PI * m) / N) - 1);
    return leadingEigen(fu, fv, gu, gv, DU_BZ, DV_BZ, lap);
  };

  const stepBZ = (N, dt, steps, uInit, vInit) => {
    let u0 = new Float64Array(uInit);
    let v0 = new Float64Array(vInit);
    let u1 = new Float64Array(N * N);
    let v1 = new Float64Array(N * N);
    for (let s = 0; s < steps; s++) {
      for (let y = 0; y < N; y++) {
        const ym = ((y - 1 + N) % N) * N;
        const yp = ((y + 1) % N) * N;
        const y0 = y * N;
        for (let x = 0; x < N; x++) {
          const xm = (x - 1 + N) % N;
          const xp = (x + 1) % N;
          const i = y0 + x;
          const uc = u0[i];
          const vc = v0[i];
          // As the shader steps it since 62-5: the nine-cell Laplacian, and the
          // stiff term held from hopping its rest. Along an axis, where the seeded mode
          // runs, the nine cells are the five, so the theory's `lap` stands.
          const side = u0[y0 + xm] + u0[y0 + xp] + u0[ym + x] + u0[yp + x];
          const corner = u0[ym + xm] + u0[ym + xp] + u0[yp + xm] + u0[yp + xp];
          const lu = (4 * side + corner - 20 * uc) / 6;
          const slope = (F_BZ * vc * 2 * Q) / ((uc + Q) * (uc + Q) * EPS);
          const du = (uc - uc * uc - F_BZ * vc * ((uc - Q) / (uc + Q))) / EPS + DU_BZ * lu;
          const dv = uc - vc;
          u1[i] = Math.min(1, Math.max(0, uc + (dt * du) / Math.max(1, dt * slope)));
          v1[i] = Math.min(1, Math.max(0, vc + dt * dv));
        }
      }
      [u0, u1] = [u1, u0];
      [v0, v1] = [v1, v0];
    }
    return { u: u0, v: v0 };
  };

  const N = 64;
  const dt = 0.005;
  const steps = 40;
  const measureMode = (m) => {
    const th = bzEigen(m, N);
    const seeded = seedMode(N, uStar, vStar, th.vec, m, 1e-6);
    const a0 = cosineModeAmplitude(seeded.u, uStar, N, m);
    const res = stepBZ(N, dt, steps, seeded.u, seeded.v);
    const a1 = cosineModeAmplitude(res.u, uStar, N, m);
    const meas = Math.log(a1 / a0) / (steps * dt);
    const relErr = Math.abs(meas - th.lam) / th.lam;
    return { th, meas, relErr };
  };

  const m1 = measureMode(1);
  const m6 = measureMode(6);
  const lam0 = bzEigen(0, N).lam;
  let monotoneDown = true;
  for (let m = 1; m < N >> 1; m++) {
    if (bzEigen(m, N).lam >= bzEigen(m - 1, N).lam) monotoneDown = false;
  }

  check(
    'Oregonator BZ (rxnStep, chemical-clock): seeded mode growth rate within 10% of linear theory',
    m6.relErr <= GROWTH_TOL,
    `m=6 meas=${m6.meas.toFixed(4)} vs theory=${m6.th.lam.toFixed(4)} (err=${(m6.relErr * 100).toFixed(2)}%, u*=v*=${uStar.toFixed(6)})`
  );
  check(
    'Oregonator BZ (rxnStep, chemical-clock): monotone dispersion peaks at k=0 (oscillatory/excitable, not Turing)',
    monotoneDown && lam0 > 0 && m1.meas > m6.meas,
    `lam(0)=${lam0.toFixed(4)} > meas(m=1)=${m1.meas.toFixed(4)} > meas(m=6)=${m6.meas.toFixed(4)} (Dv=0, k*=0)`
  );
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
