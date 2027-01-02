/**
 * A foam growing old: gas passing through the films from the cells at higher
 * pressure to the cells at lower (PLAN 53-21, 47z-7).
 *
 * What was reported: the owner reads our foam as drawn, not as gas cells. A
 * laid foam relaxed to Plateau's angles in its first seconds (`npm run foam`)
 * and then stood still for good, where a real foam never stands still: it
 * coarsens. The small cells empty into the large ones, a cell that has lost
 * its last neighbour-swap vanishes as a point, and the pattern that is left
 * is the same pattern at a larger scale.
 *
 * What a real foam does. The gas in a cell is at the cell's own pressure, and
 * that pressure is higher the more its walls bulge outwards (Laplace: the
 * jump across a film is its tension times its curvature, twice, for its two
 * faces). The film liquid dissolves gas at each face in proportion to the
 * pressure of the gas beside it (Henry's law), so a film between two cells
 * holds more dissolved gas at the face of the cell at higher pressure than
 * at the other, and the gas diffuses down that slope (Fick). The diffusion
 * across a film a few cells wide settles in a time far shorter than the
 * cells take to change, so the dissolved gas is the steady field between
 * the faces: no source, no sink, held at each face. Summed around a cell
 * whose walls meet at 120°, the law that comes out is von Neumann's (1952):
 * dA/dt = K (π/3) (n − 6), a cell's area changing at a rate set by nothing
 * but how many sides it has. Five-sided cells shrink, seven-sided grow,
 * six-sided hold, whatever their size.
 *
 * That six is a dry foam's, whose films meet at points. Where the films
 * are thick the corners are fat borders of liquid that gas does not cross,
 * and the law keeps its slope but its zero falls below six (the
 * border-crossing model: Schimming and Durian, Phys. Rev. E 96, 032805,
 * 2017; measured by Chieco and Durian, Phys. Rev. E 103, 012610, 2021:
 * dA/dt = K[(n − 6) + 6Cnr/√(3πA)] for borders of radius r on a cell of
 * area A). Our films are four grid cells across on cells of about fifty,
 * which is a wet foam, and it behaves as one: measured (`npm run foamage`)
 * three- and four-sided cells shrink fast, five-sided slowly, six-sided
 * and seven-sided grow, the line's zero at 5.3 sides. Thinner films would
 * bring it back towards six (PLAN 53-21h).
 *
 * What is modelled here is exactly that chain, on the solver's own fields,
 * with the solver's oil cells standing for the gas cells as they do in the
 * whole foam (src/lib/oilLay.ts):
 *
 *  - `foamGasField` keeps the dissolved gas g. Inside a cell (oil share at
 *    least a half) g is the cell's pressure: the Hele-Shaw solve's pressure
 *    at that grid cell (the `thin gap faces` buffer's z), smoothed through
 *    the cell's own oil and no further. A gas has next to no viscosity, so a
 *    real cell's pressure is one number; our stand-in is a liquid, whose
 *    pressure carries the slopes of its own slow flow (measured 12-25 on the
 *    laid foam at 256²: about 2 to 3 × 10⁻⁴ within a cell against 1 to 5 ×
 *    10⁻⁴ between cells), and read raw those slopes would pass gas between
 *    two faces of one cell. The smoothing is a screened one: each sweep a
 *    cell takes a share of its oil neighbours' g and a small share of its
 *    own pressure, so g follows the mean pressure over a reach of about
 *    √(FIELD_SPREAD / FIELD_PIN) grid cells and a few seconds, and starts at
 *    nothing: the first second of a laid foam, when the pressure is still
 *    settling from the lay, is hardly heard. In the film liquid (oil share
 *    under a half) g is the steady diffusion's: each sweep a film cell takes
 *    the mean of its neighbours, each weighed by how much water the face
 *    between them is open to and by the gap there. One sweep is one Jacobi
 *    step; the field is kept from step to step, and a film four cells wide
 *    settles in a few steps.
 *
 *    Only the films carry the gas. A film is water with a cell's oil within
 *    FOAM_GAS_FILM_WIDE grid cells both ways along one of four axes; wider
 *    water is a Plateau border, a pocket or the open plate, and it is shut:
 *    it holds FOAM_GAS_SHUT, no face of it passes anything, and a readback
 *    shows it as nothing. That is the border-blocking of the papers above
 *    (the gas crosses the thin films and next to none of the fat borders),
 *    and it is also what the solver needs: gas let into a pocket lays oil
 *    there as specks, each speck is an edge of oil to the film clock
 *    (filmDrain.ts), and a pocket full of specks runs the clocks of the
 *    films around it out.
 *
 *    And a film rises in step with its two cells. Since an edge of oil has
 *    one surface tension (PLAN 53-16, capFace.ts) every cell's pressure is
 *    above the water's by the film's push, so g in every cell climbs from
 *    nothing to a common level over the first seconds, as the pin lets it.
 *    A film whose g only followed its faces by Jacobi sweeps trailed that
 *    climb, so for those seconds g fell from both cells into the film
 *    between them, and the pass moved oil off both into the film: its edges
 *    went soft, the film clock read the soft edges as a film draining, and
 *    the films broke. Measured 12-25 on the laid foam at 384², 3.3 s at the
 *    dial's top: 25 of 38 cells left and 1399 grid cells of film run out,
 *    against 37 and 8 with the dial at nothing; with the borders shut and
 *    the films still trailing, 25 and 333; with this, 38 and 32. So on a
 *    step's first sweep a film cell takes, with its neighbours' mean, the
 *    very rise its two cells take from their pressures that step (each
 *    cell's by its nearness along the film's narrowest axis): a level
 *    common to both cells moves the film with them and passes nothing,
 *    as a common pressure does in a real foam, and only the difference
 *    between the two cells is left to drive the gas. The pin of a whole
 *    step is taken on that first sweep, where the film is found, and the
 *    later sweeps only spread.
 *
 *  - `foamGasPass` moves the gas directly from the giving cell's oil edge to
 *    the receiving cell's edge (and, once that edge fills, the water cell in
 *    front of it), never depositing or drawing oil out of the film's interior.
 *    Each water cell on the film's narrowest axis transfers `1 / (cells *
 *    stepLen)` of the segment's steady Fick flux `rate * |g1 - g2| / (physL +
 *    3)`, matching the old steady-state resistance `L + 3` of a film of `L`
 *    cells with half-full edges, and weighted by `min(h_a, h_b)`. Because the
 *    previous face-by-face pass ran on 4 Jacobi sweeps with a linear-distance
 *    `rise` guess and per-face clamping at `FOAM_GAS_FACE_MAX`, non-zero
 *    divergence inside the pure-water film drove shares to −0.101 on the
 *    plate (and −0.33 to −0.50 in 1D/2D tests; PLAN 53-21b). Transferring
 *    directly into fixed-point `i32` deltas (`atomicAdd`, cleared by
 *    `foamGasApply` via `atomicExchange`) keeps `sum(c * h)` conserved to
 *    exact integer zero and caps each ray's draw to `0.999 / (8 * cells)` of
 *    the giver's clamped oil `[0, 1]` and each target's clamped room `[0, 1]`,
 *    so `foamGasPass` cannot push any cell outside `[0, 1]` under any pressure
 *    spike or grid motion.
 *
 * What is not real, said plainly (PLAN 53-21b): the rate. A soap froth
 * between plates takes hours to lose half its cells; the dial runs from
 * nothing to about eleven thousand times that so a show can watch it (the
 * sum is at FOAM_GAS_RATE). And the cells are oil,
 * whose pressure is the solver's, not a gas's: the smoothing above is what
 * makes it one number per cell.
 *
 * What was tried and dropped: storing the dissolved gas and letting it obey
 * Henry's law in time (the oil is then not conserved by itself, and a cell
 * whose pressure falls fizzes, about 1% of a cell); a floor under the
 * Cahn-Hilliard mobility in the water (ripens by curvature of the diffuse
 * edge, which is the very dissolving of small drops PLAN 53-16 removed); a
 * limiter on what a cell can give in a face-by-face pass (it shuts the
 * film's pure-water cells, which hold no oil yet must pass it on); more
 * workgroup-tiled RBGS sweeps with per-face clamping (tile-boundary lag and
 * asymmetric clamping still left film shares at −0.07 to −0.22 and receiving
 * cells above 1.09 at large pressure steps).
 */

import { HEAD, W } from './shared';
import { RIM_SIDE } from './oil';

/** The share of its oil neighbours' g a cell takes each sweep (an explicit diffusion step: stable under 0.25). */
export const FOAM_GAS_SPREAD = 0.24;
/** The share of its own pressure a cell takes each sweep. With FOAM_GAS_SPREAD: a reach of √(0.24 / 0.002) ≈ 11 grid cells. */
export const FOAM_GAS_PIN = 0.002;
/** The most a face may pass in one step, as a share: a guard for a pressure spike, far over what the dial's top asks (about 0.005). */
export const FOAM_GAS_FACE_MAX = 0.05;
/**
 * The widest water, in grid cells between two cells' oil along one of four
 * axes, that still counts as a film and carries the gas. Wider water is a
 * Plateau border, a pocket or the open plate, and is shut (the header's
 * "only the films carry the gas"). A laid film is FOAM_FILM = 4 cells and
 * a relaxed one 3 to 5; read along the nearest of four axes a film crossed
 * at a slant is at most 1.08 times its width, so eight keeps every film
 * with room for its soft edges and shuts the borders, which are 10 to 20.
 */
export const FOAM_GAS_FILM_WIDE = 8;
/** What the gas field holds in water that is shut to the gas: no pressure reaches it (finite, so a readback's range can skip it). */
export const FOAM_GAS_SHUT = 1e30;
/**
 * Fixed-point scale (2^24) for `foamGasPass`'s `atomic<i32>` oil-volume deltas.
 * Integers up to 2^24 are exact in f32, giving ~6e-8 volume resolution per
 * film pixel, and capping each transfer's gap weight at 8 leaves 16× headroom
 * below `i32` max even if all eight directions hit one cell at once.
 */
export const FOAM_GAS_SCALE = 16777216;

const COMMON = `
${RIM_SIDE}
fn gapAt(p: vec2i, n: i32) -> f32 {
  if (S.thinGap < 0.5 || textureDimensions(sq).x <= 1u) { return 1.0; }
  return max(textureLoad(sq, clamp(p, vec2i(0), vec2i(n - 1)), 0).r, 0.004);
}
fn oilAt(p: vec2i) -> f32 { return clamp(textureLoad(mixSrc, p, 0).r, 0.0, 1.0); }
// A face the gas can use: on the grid, and not across the open rim (the plate's edge is a wall to the gas).
fn faceOpen(p: vec2i, q: vec2i, n: f32) -> bool {
  let m = i32(n);
  if (q.x < 0 || q.y < 0 || q.x >= m || q.y >= m) { return false; }
  return !rimSide(p, n) && !rimSide(q, n);
}
// How open a face is to the dissolved gas: the water on its two sides. Nothing between two cells of pure oil.
fn waterFace(cp: f32, cq: f32) -> f32 { return (1.0 - cp) * (1.0 - cq); }
// Water that is shut to the gas holds FOAM_GAS_SHUT; no face of it passes anything.
fn shut(g: f32) -> bool { return g > 1e20; }
const FACES = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
`;

/*
  Is this water a film? The steps to the first oil along d, 0 for none within
  FOAM_GAS_FILM_WIDE; a film has oil both ways along one of four axes with at
  most FOAM_GAS_FILM_WIDE cells of water between. Only the field's first sweep
  of a step asks (up to 64 reads a water cell on the open plate, half that
  where the first side finds nothing); the later sweeps keep its answer.
*/
const FILM = `
const FILM_AXES = array<vec2i, 4>(vec2i(1, 0), vec2i(0, 1), vec2i(1, 1), vec2i(1, -1));
fn oilWithin(p: vec2i, d: vec2i, m: i32) -> i32 {
  for (var s = 1; s <= ${FOAM_GAS_FILM_WIDE}; s++) {
    let q = p + d * s;
    if (q.x < 0 || q.y < 0 || q.x >= m || q.y >= m) { return 0; }
    if (oilAt(q) >= 0.5) { return s; }
  }
  return 0;
}
// x 1 for a film, then its narrowest axis (by physical width across the film) and the steps to the oil each way along it.
fn filmAt(p: vec2i, m: i32) -> vec4i {
  var best = vec4i(0, 0, 0, ${FOAM_GAS_FILM_WIDE + 2});
  var bestLen = 1e9;
  for (var a = 0; a < 4; a++) {
    let d1 = oilWithin(p, FILM_AXES[a], m);
    if (d1 == 0) { continue; }
    let d2 = oilWithin(p, -FILM_AXES[a], m);
    if (d2 > 0 && d1 + d2 - 1 <= ${FOAM_GAS_FILM_WIDE}) {
      let len = f32(d1 + d2 - 1) * select(1.0, 1.41421356, a >= 2);
      if (len < bestLen) { bestLen = len; best = vec4i(1, a, d1, d2); }
    }
  }
  return best;
}
`;

export const FOAM_GAS_KERNELS: Record<string, string> = {
  /*
    One sweep of the dissolved gas (above). A.a.x the spread, A.a.y the pin
    (the whole step's on its first sweep, nothing on the rest), A.a.z 1 on a
    step's first sweep, which asks of every water cell whether it is a film
    (the later sweeps keep the answer: the oil has not moved between them). The pressure buffer is the Hele-Shaw solve's (hsGradient: z the pressure,
    0 on a cell the solve holds, which is then not heard).
  */
  foamGasField: `${HEAD}
@group(0) @binding(2) var gasSrc: texture_2d<f32>;
@group(0) @binding(3) var mixSrc: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<r32float, write>;
@group(0) @binding(6) var<storage, read> flow: array<vec4f>;
${COMMON}
${FILM}
// What a cell's oil at q takes of its own pressure this sweep (the pin): nothing where the solve holds the cell.
fn pinStep(q: vec2i, m: i32) -> f32 {
  let gq = textureLoad(gasSrc, q, 0).r;
  let pr = flow[q.x + q.y * m].z;
  if (shut(gq) || pr == 0.0) { return 0.0; }
  return A.a.y * (pr - gq);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let ni = i32(n);
  if (rimSide(p, n)) { textureStore(dst, p, vec4f(0.0)); return; }
  let g = textureLoad(gasSrc, p, 0).r;
  let c = oilAt(p);
  let hp = gapAt(p, ni);
  var out = g;
  if (c >= 0.5) {
    // A cell's edge that has just walked onto water that was shut (or onto
    // a neighbour that was) finds no pressure there yet: it takes its oil
    // neighbours' that have one, or its own.
    var lap = 0.0;
    var sum = 0.0;
    var cnt = 0.0;
    for (var i = 0; i < 4; i++) {
      let q = p + FACES[i];
      if (!faceOpen(p, q, n) || oilAt(q) < 0.5) { continue; }
      let gq = textureLoad(gasSrc, q, 0).r;
      if (shut(gq)) { continue; }
      lap += gq - g;
      sum += gq;
      cnt += 1.0;
    }
    let pr = flow[p.x + p.y * ni].z;
    if (shut(g)) { out = select(pr, sum / max(cnt, 1.0), cnt > 0.5); }
    else { out = g + A.a.x * lap + pinStep(p, ni); }
  } else {
    var film = !shut(g);
    // What the film's two cells take of their pressures this sweep, the film
    // takes with them, each side's by its nearness (the header's "in step").
    var rise = 0.0;
    if (A.a.z > 0.5) {
      let f = filmAt(p, ni);
      film = f.x == 1;
      if (film) {
        let d = FILM_AXES[f.y];
        rise = (pinStep(p + d * f.z, ni) * f32(f.w) + pinStep(p - d * f.w, ni) * f32(f.z)) / f32(f.z + f.w);
      }
    }
    if (!film) { out = ${FOAM_GAS_SHUT}; }
    else {
      var sum = 0.0;
      var wsum = 0.0;
      for (var i = 0; i < 4; i++) {
        let q = p + FACES[i];
        if (!faceOpen(p, q, n)) { continue; }
        let gq = textureLoad(gasSrc, q, 0).r;
        if (shut(gq)) { continue; }
        let k = waterFace(c, oilAt(q)) * min(hp, gapAt(q, ni));
        sum += k * gq;
        wsum += k;
      }
      if (wsum > 1e-9) { out = sum / wsum + rise; }
      else { out = select(g, 0.0, shut(g)) + rise; }
    }
  }
  let e = bitcast<u32>(out) & 0x7f800000u;
  textureStore(dst, p, vec4f(select(out, 0.0, e == 0x7f800000u), 0.0, 0.0, 0.0));
}`,

  /*
    Direct oil-to-oil transfer across each film (above, PLAN 53-21b). A.a.x is
    the step's rate (the dial's, scaled to the step's seconds and the grid),
    A.a.y the cap per segment (FOAM_GAS_FACE_MAX), A.a.z the fixed-point scale
    (FOAM_GAS_SCALE). Writes matched signed integer oil volumes into `delta`
    (subtracted from the giving edge cell, added to the receiving edge cell and,
    for films at least two cells wide, overflowed into the water cell directly
    in front of it). Because at most 8 ray directions can touch any cell and
    each segment's `cells` water pixels share one budget, capping each pixel's
    draw to `0.999 / (8 * cells)` of clamped `[0, 1]` oil/room makes leaving
    `[0, 1]` impossible even under extreme pressure jumps or rounding.
  */
  foamGasPass: `${HEAD}
@group(0) @binding(2) var gasSrc: texture_2d<f32>;
@group(0) @binding(3) var mixSrc: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var<storage, read_write> delta: array<atomic<i32>>;
${COMMON}
${FILM}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let ni = i32(n);
  if (rimSide(p, n) || oilAt(p) >= 0.5) { return; }
  let f = filmAt(p, ni);
  if (f.x == 0) { return; }
  let d = FILM_AXES[f.y];
  let q1 = p + d * f.z;
  let q2 = p - d * f.w;
  if (rimSide(q1, n) || rimSide(q2, n)) { return; }
  let g1 = textureLoad(gasSrc, q1, 0).r;
  let g2 = textureLoad(gasSrc, q2, 0).r;
  if (shut(g1) || shut(g2)) { return; }
  let dp = abs(g1 - g2);
  if (!(dp > 0.0) || dp > 1e20) { return; }
  let give1 = g1 > g2;
  let qa = select(q2, q1, give1);
  let qb = select(q1, q2, give1);
  let sd = select(d, -d, give1);
  let qbf = qb - sd;
  if (rimSide(qbf, n)) { return; }
  let ha = gapAt(qa, ni);
  let hb = gapAt(qb, ni);
  let hbf = gapAt(qbf, ni);
  let cells = f.z + f.w - 1;
  let cellsF = f32(cells);
  let stepLen = select(1.0, 1.41421356, f.y >= 2);
  let physL = cellsF * stepLen;
  let shareW = min(min(ha, hb), 8.0) / (cellsF * stepLen);
  let raw = (A.a.x * dp / (physL + 3.0)) * shareW;
  let shareCap = A.a.y * shareW;
  let safeBudget = 0.999 / (8.0 * cellsF);
  let availA = oilAt(qa) * min(ha, 8.0) * safeBudget;
  let roomB = (1.0 - oilAt(qb)) * min(hb, 8.0) * safeBudget;
  let roomBF = (1.0 - oilAt(qbf)) * min(hbf, 8.0) * safeBudget;
  let dv = min(min(raw, shareCap), availA);
  let toB = min(dv, roomB);
  let toBF = select(0.0, min(dv - toB, roomBF), cells >= 2);
  let scale = A.a.z;
  let iB = i32(floor(max(toB, 0.0) * scale));
  let iBF = i32(floor(max(toBF, 0.0) * scale));
  let total = iB + iBF;
  if (total > 0i) {
    atomicAdd(&delta[qa.x + qa.y * ni], -total);
    if (iB > 0i) { atomicAdd(&delta[qb.x + qb.y * ni], iB); }
    if (iBF > 0i) { atomicAdd(&delta[qbf.x + qbf.y * ni], iBF); }
  }
}`,

  /*
    Apply and clear `foamGasPass`'s fixed-point oil-volume deltas. A.a.x is
    FOAM_GAS_SCALE. `atomicExchange` zeroes every cell each step so no separate
    clear dispatch is needed; untouched cells pass through bit-for-bit.
  */
  foamGasApply: `${HEAD}
@group(0) @binding(2) var mixSrc: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var<storage, read_write> delta: array<atomic<i32>>;
${COMMON}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let ni = i32(S.n);
  let d = atomicExchange(&delta[p.x + p.y * ni], 0i);
  let m = textureLoad(mixSrc, p, 0);
  if (d == 0i || rimSide(p, S.n)) { textureStore(dst, p, m); return; }
  let hp = gapAt(p, ni);
  let outVal = vec4f(m.r + (f32(d) / A.a.x) / hp, m.gba);
  textureStore(dst, p, select(m, outVal, finite4(outVal)));
}`,
};
