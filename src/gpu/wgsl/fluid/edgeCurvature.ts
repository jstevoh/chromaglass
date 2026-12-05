/**
 * The curvature of the liquid's edge under a lifted glass, for the Laplace
 * pressure σκ that the air edge's solve puts across it (PLAN 38r-16, the
 * fingers; wetPrep in airEdge.ts is its one reader).
 *
 * What was reported. With the air coming in under a gently lifted glass the
 * fingers check (`npm run airedge`) found two seeds of the rim's roughness
 * drawing the same front, correlating 0.57 against a bar of 0.5, and the
 * pattern they shared was the grid's square: mode 4 held 73% of the shared
 * power and mode 8 most of the rest. On a 128² lab plate by 0.6 of the
 * cover, mode 4 was 0.38 of the front's power, its phase on the diagonals
 * (the liquid ahead there, the air ahead along the axes).
 *
 * What was measured. The square was not the solve's faces: putting the
 * pressure at the edge's true sub-cell distance (../thinFace.ts) moved mode
 * 4 from 0.38 to 0.42 to 0.48 as the face's floor went from ½ to a tenth.
 * Turning the curvature off took it to 0.15 (and let the fingers run to the
 * grid's scale, as they must without surface tension's cut-off). So the
 * curvature was the seed. It was read as the divergence of the outward
 * normal, both by Sobel stencils on a blurred copy of w: on a drawn circle
 * of radius 40 cells with a smooth edge that reads κ 12% high on average
 * and its mode 4 at 3.7% of 1/R, phased on the diagonals, the staircase's
 * own anisotropy (15% and 2.7% for the circle cut sharp, as exact cell
 * shares). A Laplace pressure that is higher on the diagonals pushes the
 * liquid out there, and Saffman–Taylor grows what it is given: the
 * deterministic mode 4 out-grew the white roughness.
 *
 * Why this and not a better stencil. The standard cure in volume-of-fluid
 * solvers is the height function (Cummins, Francois and Kothe 2005; Popinet
 * 2009): sum the liquid share along a column of cells across the edge, in
 * the direction the edge faces most, and the sum IS the edge's height there,
 * to within the cut cells' straightness; three neighbouring columns give the
 * height's slope and bend, and κ = −h''/(1 + h'²)^{3/2}. It measures the
 * edge, not a blurred field, so it converges with the grid and has no
 * preferred direction: the same smooth circle reads κ to 0.1% and its mode
 * 4 at 0.1% of 1/R, a cell's scatter about the mean 0.15/R.
 *
 * Columns are 7 cells, which holds the crossing for an edge up to about 70°
 * off the column's axis, and each column is walked out from its own cell:
 * into the liquid until the first full cell (w ≥ 0.9), past which it counts
 * every cell as full, and into the air until the first empty one (w ≤ 0.1),
 * past which it counts every cell as empty. A plain 7-cell sum that only
 * asked its two end cells to be full and empty failed on the hard pull
 * (the fingers' band share 0.47 against 0.5): beside a finger a column runs
 * through two edges, out of one finger and into the next, and sums both. The
 * walk stops at the first edge it crosses. The cells up to and including the
 * full and empty ones it stops at count at their real share: an earlier
 * build counted them as 1 and 0, which put up to a tenth of a cell's error
 * in every column and four times that in the bend, and its κ scattered by
 * 2.6/R a cell on the circle above where this reads 0.15/R (its mean and
 * mode 4 were right, so the fingers check passed on it).
 *
 * Where the dominant axis's three columns do not all hold an edge (a finger
 * narrower than the column, the film left behind the front, an edge near
 * 45°) the other axis is tried, and where neither holds, the old Sobel
 * reading stands for that cell (wetPrep's `select`). Replacing that last
 * fallback with a parabola fitted to the cut cells' centroids (Popinet's) is
 * PLAN 38r-16d. Tried and worse, so not here: a 3×3 average of the height
 * curvature (the hard pull's two seeds correlated more, mode 4 0.36);
 * columns that fall back to 5 cells before trying the other axis (the gentle
 * pull's mode 8 0.34); both axes blended by n² (gentle mode 4 0.17, the hard
 * pull's shared power split between modes 4 and 8).
 *
 * With the heights the cloud's `npm run airedge` passes all four lines with
 * no bar moved: the gentle pull's two seeds correlate 0.15 (0.57 before),
 * the fingers' dominant modes are 27.7, 15.0 and 28.1 against n_max 30.6,
 * 15.2 and 30.1, band shares 0.62, 0.87 and 0.69 (the build that counted
 * end cells whole: 0.64, 0.83 and 0.59, the hard pull's seeds correlating
 * 0.37 where this reads 0.47 against the bar's 0.5).
 *
 * Needs, in the kernel: the sharp `wet` texture, `S.n`, `A.a.w` (the rim is
 * air). The rim, when it is air, and the world past the grid read as air;
 * with the rim flooded the world past the grid reads as liquid. Returns 1e9
 * where no column pair holds an edge, the caller's cue to fall back.
 */

import { OPEN_RIM } from '../../../lib/turntable';

export const EDGE_CURVATURE_WGSL = /* wgsl */ `
fn wHF(p: vec2i, n: i32) -> f32 {
  if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) { return select(1.0, 0.0, A.a.w > 0.5); }
  if (A.a.w > 0.5 && length((vec2f(p) + 0.5) / S.n - vec2f(0.5)) >= ${OPEN_RIM.toFixed(2)}) { return 0.0; }
  return clamp(textureLoad(wet, p, 0).r, 0.0, 1.0);
}
// Height of liquid in the 7-cell column through p along t (air toward +t), walked out to the first full cell
// behind and the first empty cell ahead, cells past them counted full and empty; 1e9 if it finds no full or no empty cell.
fn colHF(p: vec2i, t: vec2i, n: i32) -> f32 {
  var h = 0.0;
  var full = false;
  for (var k = 0; k >= -3; k--) {
    let w = select(wHF(p + k * t, n), 1.0, full);
    h += w;
    full = full || w >= 0.9;
  }
  var empty = wHF(p, n) <= 0.1;
  for (var k = 1; k <= 3; k++) {
    let w = select(wHF(p + k * t, n), 0.0, empty);
    h += w;
    empty = empty || w <= 0.1;
  }
  return select(1e9, h, full && empty);
}
// Curvature from three columns along t (air toward +t), in 1/cells, or 1e9 if one does not hold the edge.
fn kappaCols(q: vec2i, t: vec2i, n: i32) -> f32 {
  let s = vec2i(t.y, t.x);
  let hm = colHF(q - s, t, n);
  let h0 = colHF(q, t, n);
  let hp = colHF(q + s, t, n);
  if (max(hm, max(h0, hp)) > 1e8) { return 1e9; }
  let d1 = 0.5 * (hp - hm);
  let d2 = hp - 2.0 * h0 + hm;
  return -d2 / pow(1.0 + d1 * d1, 1.5);
}
// The edge's curvature at q (outward normal nrm), in 1/cells: the dominant axis's columns, else the other axis's, else 1e9.
fn kappaHF(q: vec2i, nrm: vec2f, n: i32) -> f32 {
  let ax = select(vec2i(0, select(-1, 1, nrm.y > 0.0)), vec2i(select(-1, 1, nrm.x > 0.0), 0), abs(nrm.x) > abs(nrm.y));
  let ay = select(vec2i(select(-1, 1, nrm.x > 0.0), 0), vec2i(0, select(-1, 1, nrm.y > 0.0)), abs(nrm.x) > abs(nrm.y));
  var k = kappaCols(q, ax, n);
  if (k > 1e8) { k = kappaCols(q, ay, n); }
  return k;
}
`;
