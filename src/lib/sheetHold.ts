/**
 * Per-node suction hold under live presses on the rhythm sheet (PLAN 38r-11).
 *
 * Why this lives beside `sheet.ts`: `sheet.ts` is past the 40 KB warning bar,
 * and keeping the hold's spatial weight in its own module leaves `sheet.ts`
 * under its size on `main`.
 */

/** A live press on the sheet's metre grid (`RhythmSheet` internal `Press`). */
export interface SheetPress {
  readonly x: number;
  readonly y: number;
  readonly hold: number;
  readonly age: number;
}

/**
 * Fill `out` (`(h + 1) × (h + 1)`, row stride `h + 1`) with the fraction of
 * the film's suction keep that still acts at each sheet node on the plate
 * during a step of `dt` seconds: `1` away from every live press, `0` under a
 * live press's peak, and `(1 − share · exp(−r² / 2σ²))` multiplied across any
 * overlapping live presses.
 *
 * Why a per-node weight (a named shortcut, PLAN 38r-11): `38r-10` skipped the
 * suction's keep across the whole sheet whenever any press was live, which
 * froze the lip past rest and any earlier dent elsewhere on the dish while
 * another kick pressed. On the rigid glass, `KickRelease` holds only inside the
 * kick's own discs. Scaling the suction's log-rate by `1 − weight` holds
 * directly under the fingertip's load (`FINGER_SIGMA`) while letting the rest
 * of the sheet go on relaxing; the real law (the press's load spread through
 * the sheet's own stiffness against the suction) is left to replace it.
 *
 * Returns `true` when at least one press is live during this step (`out` is
 * populated); returns `false` without touching `out` when no press is live.
 */
export function sheetUnheldWeights(
  presses: readonly SheetPress[],
  dt: number,
  h: number,
  dx: number,
  sigma: number,
  gx: Float64Array,
  gy: Float64Array,
  out: Float64Array,
): boolean {
  if (!(dt > 0) || !(sigma > 0) || presses.length === 0) return false;
  let any = false;
  const inv2s2 = 0.5 / (sigma * sigma);
  const stride = h + 1;

  for (let pIdx = 0; pIdx < presses.length; pIdx++) {
    const p = presses[pIdx];
    const rem = p.hold - p.age;
    if (!(rem > 0)) continue;
    if (!any) {
      out.fill(1);
      any = true;
    }
    const share = rem < dt ? rem / dt : 1;
    // The Gaussian load e^(−r² / 2σ²) separates in x and y, so each press
    // needs 2(h + 1) exponentials rather than (h + 1)².
    for (let ii = 0; ii <= h; ii++) {
      const rx = ii * dx - p.x;
      gx[ii] = Math.exp(-rx * rx * inv2s2);
    }
    for (let jj = 0; jj <= h; jj++) {
      const ry = jj * dx - p.y;
      gy[jj] = share * Math.exp(-ry * ry * inv2s2);
    }
    for (let jj = 0; jj <= h; jj++) {
      const wy = gy[jj];
      if (wy <= 1e-12) continue;
      const row = jj * stride;
      for (let ii = 0; ii <= h; ii++) {
        out[row + ii] *= 1 - gx[ii] * wy;
      }
    }
  }
  return any;
}
