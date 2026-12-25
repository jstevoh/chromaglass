/**
 * Held-press suction balance on the rhythm sheet (PLAN 38r-11b).
 *
 * Why this lives beside `sheet.ts`: `sheet.ts` is past the 40 KB warning bar,
 * and keeping the hold's stiffness-spread solve in its own module leaves
 * `sheet.ts` near its size on `main`.
 *
 * What replaced `38r-11`: `38r-11` scaled the suction keep per node by a
 * Gaussian under the fingertip (`FINGER_SIGMA`, 5 mm), while the sheet's dent
 * reaches 15–42 mm through its own bending stiffness D, hydrostatic weight ρg,
 * and film mobility M = h₀³/12μ. Suction therefore pulled the shoulders and
 * lifted ring of a still-pressed dent shut (default oil 97.18% of its own
 * unsprung volume after nine steps at 0.00048, glycerine 97.95%).
 *
 * The law: by linearity of the floating sheet equation,
 *
 *   w_t = M∇²(D∇⁴w + ρg w − F),
 *
 * the total deflection splits into `w = w_held + w_free`, where `w_held` is
 * the exact elastohydrodynamic response carried by the live presses through
 * the sheet's own stiffness and the film's mobility,
 *
 *   ŵ_p(k) = e^(−λ(k)·releaseDt) · ((1 − e^(−λ(k)·age)) / (Dk⁴ + ρg)) · F̂_p(k),
 *   λ(k)   = M k² (D k⁴ + ρg),
 *
 * and `w_free = w − w_held` is everything unheld (earlier released dents and
 * any residual). A press held for fraction `share` of the step balances the
 * film's suction across its full deflected shape — dent and lifted ring alike,
 * preserving zero net displaced volume — while `w_free` keeps relaxing at the
 * full Stefan suction rate `expNear0(lnFree · x³)` at the cell's local gap.
 */

/** A live press on the sheet's metre grid (`RhythmSheet` internal `Press`). */
export interface SheetPress {
  readonly x: number;
  readonly y: number;
  readonly force: number;
  readonly hold: number;
  readonly age: number;
}

/**
 * Record each live press's remaining hold before `evolve` advances `age`.
 * Returns `true` when at least one press is active during this step (`dt > 0`).
 */
export function recordHeldRems(
  presses: readonly SheetPress[],
  dt: number,
  rems: number[],
): boolean {
  rems.length = presses.length;
  if (!(dt > 0) || presses.length === 0) return false;
  let any = false;
  for (let p = 0; p < presses.length; p++) {
    const rem = presses[p].hold - presses[p].age;
    if (rem > 0) {
      rems[p] = rem;
      any = true;
    } else {
      rems[p] = 0;
    }
  }
  return any;
}

/**
 * Sum the held presses' exact Fourier deflection `ŵ_held(k)` (purely real,
 * weighted by each press's fraction `share = min(1, rem / dt)` of the step)
 * into `ur` over the columns `0..n/2` that `toSpace` reads.
 *
 * Called after `evolve` advances each press's `age` and before released
 * presses are filtered out, so a press that lifts mid-step carries its exact
 * deflection decayed for `dt − rem` after lift and scaled by `share`.
 *
 * Because `kx[n − j] = −kx[j]` while `k²` and `finger` are even in `j`, each
 * mode obeys `ur[i, n − j] = −ur[i, j]` and vanishes on `i = 0` and `j = 0`.
 * Evaluating `1 ≤ i ≤ n/2` and `1 ≤ j ≤ n/2` cuts the exponentials to a
 * quarter of the grid.
 */
export function sumHeldSheetModes(
  presses: readonly SheetPress[],
  rems: readonly number[],
  dt: number,
  n: number,
  kx: Float64Array,
  k2: Float64Array,
  finger: Float64Array,
  M: number,
  D: number,
  rhoG: number,
  sx: Float64Array,
  sy: Float64Array,
  ur: Float64Array,
): boolean {
  if (!(dt > 0) || presses.length === 0) return false;
  const h = n / 2;
  let any = false;
  ur.fill(0);

  for (let pIdx = 0; pIdx < presses.length; pIdx++) {
    const rem = rems[pIdx];
    if (!(rem > 0)) continue;
    const p = presses[pIdx];
    const share = rem < dt ? rem / dt : 1;
    const age = p.age;
    const releaseDt = rem < dt ? dt - rem : 0;
    if (!(age > 0) || !(share > 0)) continue;
    any = true;

    for (let m = 0; m <= h; m++) {
      sx[m] = Math.sin(kx[m] * p.x);
      sy[m] = Math.sin(kx[m] * p.y);
    }
    const amp = -4 * p.force * share;
    const hasRelease = releaseDt > 0;

    for (let j = 1; j <= h; j++) {
      const sj = amp * sy[j];
      if (sj === 0) continue;
      const row = j * n;
      const mRow = j < h ? (n - j) * n : -1;
      for (let i = 1; i <= h; i++) {
        const q = i + row;
        const km2 = k2[q];
        const stiff = D * km2 * km2 + rhoG;
        const lam = M * km2 * stiff;
        let gain = -Math.expm1(-lam * age) / stiff;
        if (hasRelease) gain *= Math.exp(-lam * releaseDt);
        const val = sj * finger[q] * sx[i] * gain;
        ur[q] += val;
        if (mRow >= 0) ur[i + mRow] -= val;
      }
    }
  }
  return any;
}

/**
 * Compute per-cell non-sheet gap closure (`other = max(0, rest − plateGap − held)`)
 * on the app's `L × L` grid so the rhythm sheet's suction reads the plate's own
 * film thickness instead of `rest − w/G` alone (PLAN 38l-3).
 *
 * When a hand press, bass press, or bubble narrows the same cells a kick's sheet
 * occupies, the GPU's `squeezeUpdate` computes Stefan's suction keep at the
 * plate's thinner gap. Passing `plateGap` (paired with `gapHeld`, the sheet dent
 * in gap units when `plateGap` was captured — or defaulting to `heldMetres / G`
 * when synchronous) lets both `RhythmSheet.step` and `applySprungSheetHold`
 * take that exact gap. Negative differences are clamped to zero so a floor-held
 * dome (`owed > 0`) never invents a phantom opening above rest.
 *
 * Returns `true` when at least one cell holds positive non-sheet closure; when
 * `false`, callers skip bilinear sampling onto the sheet's own grid.
 */
export function computeOtherDent(
  L: number,
  restL: Float64Array,
  plateGap: Float32Array,
  gapHeld: Float32Array | null,
  heldMetres: Float64Array,
  gapMetres: number,
  out: Float64Array,
): boolean {
  const len = L * L;
  const invG = 1 / gapMetres;
  let any = false;
  for (let i = 0; i < len; i++) {
    const g = plateGap[i];
    if (!Number.isFinite(g)) { out[i] = 0; continue; }
    const h = gapHeld ? gapHeld[i] : heldMetres[i] * invG;
    const d = restL[i] - g - h;
    if (d > 0) { out[i] = d; any = true; }
    else out[i] = 0;
  }
  return any;
}

/** Bilinear sample of `otherL` (`L × L`, cell centres at `(i + 0.5) / L`) at plate fraction `(u, v)`. */
function sampleOther(otherL: Float64Array, L: number, u: number, v: number): number {
  const fx = Math.max(0, Math.min(L - 1, u * L - 0.5));
  const fy = Math.max(0, Math.min(L - 1, v * L - 0.5));
  const i0 = Math.floor(fx);
  const j0 = Math.floor(fy);
  const i1 = i0 + 1 < L ? i0 + 1 : i0;
  const j1 = j0 + 1 < L ? j0 + 1 : j0;
  const tx = fx - i0;
  const ty = fy - j0;
  const r0 = j0 * L;
  const r1 = j1 * L;
  return (1 - ty) * ((1 - tx) * otherL[i0 + r0] + tx * otherL[i1 + r0])
    + ty * ((1 - tx) * otherL[i0 + r1] + tx * otherL[i1 + r1]);
}

/**
 * Apply the film's Stefan suction keep to the unheld deflection
 * `w_free = w − w_held` across the plate quadrant and mirror it with odd
 * symmetry onto the other three quadrants, writing the result back into `w`.
 *
 * `wPlate` holds the plate quadrant `(h + 1) × (h + 1)` copied out of `w`
 * before `wHeld` occupied the shared `toSpace` scratch buffer. `w` and `wHeld`
 * may alias that buffer because `ii, jj` walk `0..h` and every mirror write
 * `(mi, jj)`, `(ii, mj)`, `(mi, mj)` lands at index `≥ h` (equal only at the
 * current cell). Because `keep` lies in `(0, 1]`, `w_held + keep · (w − w_held)`
 * is a convex combination of `w` and `w_held`: it preserves odd rim symmetry,
 * keeps a lone held press unchanged (zero net volume drift), and lets any
 * overlapping released dent keep relaxing at the local gap's suction rate.
 * When `otherL` (`L × L`) is supplied, each node subtracts the bilinearly
 * sampled non-sheet closure so suction reads the plate's own gap (PLAN 38l-3).
 */
export function applySprungSheetHold(
  w: Float64Array,
  wPlate: Float64Array,
  wHeld: Float64Array | null,
  n: number,
  restN: Float64Array,
  invN: Float64Array,
  lnFree: number,
  gapMetres: number,
  gapFloor: number,
  stefanFilm: number,
  expNear0: (z: number) => number,
  otherL: Float64Array | null = null,
  L = 0,
): void {
  const h = n / 2;
  const stride = h + 1;
  const maxX = 2 / stefanFilm;
  const useOther = !!otherL && L > 0;
  const invH = 1 / h;

  if (!wHeld) {
    for (let jj = 0; jj <= h; jj++) {
      const mj = (n - jj) % n;
      const row = jj * n;
      const v = jj * invH;
      for (let ii = 0; ii <= h; ii++) {
        const q = ii + row;
        const mi = (n - ii) % n;
        const other = useOther ? sampleOther(otherL!, L, ii * invH, v) : 0;
        const x = Math.min(maxX, Math.max(gapFloor, restN[q] - other - w[q] / gapMetres) * invN[q]);
        const keep = expNear0(lnFree * x * x * x);
        // The node and its three images (on the plate's edges and middle lines some are the node itself, which is zero there).
        w[q] *= keep;
        if (mi !== ii) w[mi + row] *= keep;
        if (mj !== jj) {
          w[ii + mj * n] *= keep;
          if (mi !== ii) w[mi + mj * n] *= keep;
        }
      }
    }
    return;
  }

  for (let jj = 0; jj <= h; jj++) {
    const mj = (n - jj) % n;
    const pRow = jj * stride;
    const row = jj * n;
    const v = jj * invH;
    for (let ii = 0; ii <= h; ii++) {
      const q = ii + row;
      const mi = (n - ii) % n;
      const wq = wPlate[ii + pRow];
      const wh = wHeld[q];
      const other = useOther ? sampleOther(otherL!, L, ii * invH, v) : 0;
      const x = Math.min(maxX, Math.max(gapFloor, restN[q] - other - wq / gapMetres) * invN[q]);
      const keep = expNear0(lnFree * x * x * x);
      const kept = wh + keep * (wq - wh);
      w[q] = kept;
      if (mi !== ii) w[mi + row] = -kept;
      if (mj !== jj) {
        w[ii + mj * n] = -kept;
        if (mi !== ii) w[mi + mj * n] = kept;
      }
    }
  }
}

/**
 * Copy the plate quadrant `(0..n/2, 0..n/2)` of `w` (stride `n`) into
 * `wPlate` (stride `n/2 + 1`) before a second `toSpace` overwrites `w`.
 */
export function copyPlateQuadrant(w: Float64Array, wPlate: Float64Array, n: number): void {
  const h = n / 2;
  const stride = h + 1;
  for (let jj = 0; jj <= h; jj++) {
    const pRow = jj * stride;
    const row = jj * n;
    for (let ii = 0; ii <= h; ii++) wPlate[ii + pRow] = w[ii + row];
  }
}
