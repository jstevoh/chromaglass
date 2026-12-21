/**
 * Bilinear velocity sampling for oil beads and drops (PLAN 29a-9).
 *
 * A drop in `BeadField` carries continuous logical-grid coordinates `(x, y)` in
 * `[0, gridSize]` (where plate UV is `(x / gridSize, y / gridSize)` and each
 * downsampled logical cell `(i, j)` in `readVx`/`readVy` sits at cell center
 * `(i + 0.5, j + 0.5)`). Sampling from the nearest rounded cell (`Math.round`)
 * held a drop's velocity constant across each cell and stepped it abruptly
 * whenever `x` or `y` crossed a cell boundary (`i + 0.5` under `Math.round`),
 * making drops jerk in a shear or gradient at close zoom.
 *
 * Sampling bilinearly at `(x - 0.5, y - 0.5)` matches the solver's own
 * advection (`BILERP_N` in `src/gpu/wgsl/fluid/shared.ts`: `p = uv * n - 0.5`,
 * clamped to `[0, n - 1]`), keeping every drop's speed continuous across cell
 * edges while writing into a caller-supplied `[number, number]` tuple with zero
 * per-step allocations (PLAN 53-13-1) and rejecting non-finite inputs so a bad
 * cell or coordinate never feeds NaN back into `BeadField`.
 */

/**
 * Sample `(vx, vy)` bilinearly at continuous logical-grid coordinates `(bx, by)`
 * on a `gridSize × gridSize` velocity grid, scaled by `scale`, writing `[vx, vy]`
 * into `out`.
 */
export function sampleBeadFlow(
  vx: Float32Array,
  vy: Float32Array,
  gridSize: number,
  bx: number,
  by: number,
  scale: number,
  out: [number, number],
): void {
  if (
    !Number.isFinite(bx) ||
    !Number.isFinite(by) ||
    !Number.isFinite(scale) ||
    gridSize <= 0 ||
    vx.length < gridSize * gridSize ||
    vy.length < gridSize * gridSize
  ) {
    out[0] = 0;
    out[1] = 0;
    return;
  }

  const maxIdx = gridSize - 1;
  const px = bx - 0.5;
  const py = by - 0.5;
  const cx = px < 0 ? 0 : px > maxIdx ? maxIdx : px;
  const cy = py < 0 ? 0 : py > maxIdx ? maxIdx : py;
  const i0 = Math.floor(cx);
  const j0 = Math.floor(cy);
  const i1 = i0 < maxIdx ? i0 + 1 : maxIdx;
  const j1 = j0 < maxIdx ? j0 + 1 : maxIdx;
  const fx = cx - i0;
  const fy = cy - j0;
  const omx = 1 - fx;
  const omy = 1 - fy;

  const r0 = j0 * gridSize;
  const r1 = j1 * gridSize;
  const k00 = r0 + i0;
  const k10 = r0 + i1;
  const k01 = r1 + i0;
  const k11 = r1 + i1;

  const sx = ((vx[k00] * omx + vx[k10] * fx) * omy + (vx[k01] * omx + vx[k11] * fx) * fy) * scale;
  const sy = ((vy[k00] * omx + vy[k10] * fx) * omy + (vy[k01] * omx + vy[k11] * fx) * fy) * scale;
  out[0] = Number.isFinite(sx) ? sx : 0;
  out[1] = Number.isFinite(sy) ? sy : 0;
}
