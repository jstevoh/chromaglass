/**
 * The draining vertical soap film on the GPU (PLAN.md §32, step 32c; judged by
 * `npm run soapgpu` in `scripts/soapgpu.mjs`).
 *
 * The physics, the numerical scheme, and the named shortcuts (a)–(e) are those
 * of the CPU reference (`src/lib/soapFilm.ts`, `stepSoapFilm`), translated pass
 * for pass into compute shaders so the plate can step a thickness field on the
 * GPU without carrying or running the CPU reference:
 *
 * 1. `soapSetup`: reduces the film's spatial mean thickness `hbar` across the
 *    grid, evaluates the unprojected vertical Darcy buoyancy velocity
 *      v* = (rho * g / zeta) * (h_face - hbar) * 1e-9
 *    on the interior horizontal faces (`j = 1 .. ny - 1`) with all four walls
 *    shut (`uf = 0`, `vf = 0` at `j = 0` and `j = ny`), reduces `maxStar = max |v*|`,
 *    and forms the unprojected cell divergence `rhs_ij = vf*[j+1, i] - vf*[j, i]`
 *    (or zeroes `uf`, `vf`, `p` and `rhs` when `maxStar <= 1e-18`, so a uniform
 *    film or `g = 0` moves nothing at all).
 *
 * 2. `soapSorRed` / `soapSorBlack`: solves the Neumann tension Poisson system
 *      deg_ij * p_ij - sum_neighbours(p) = -rhs_ij
 *    on the staggered MAC grid by red-black successive over-relaxation with
 *    optimal relaxation factor `omega = 2 / (1 + sin(pi / max(nx, ny)))`,
 *    warm-started from the previous step's tension `p` (mean-centred in
 *    `soapSetup` so floating-point gauge drift cannot accumulate over thousands
 *    of steps in float32, and reset when `g` changes or a new thickness field is
 *    written). Because red cells depend only on black neighbours and black cells
 *    only on red neighbours, each half-sweep dispatches one thread per cell of
 *    its colour across the grid.
 *
 * 3. `soapProject`: projects the interior MAC face velocities
 *      uf[i, j] = -(p[i, j] - p[i-1, j])
 *      vf[i, j] = vf*[i, j] - (p[i, j] - p[i, j-1])
 *    with all four walls strictly zero, reduces the maximum face speed `uMax`,
 *    and computes the CFL sub-step count `steps = max(1, ceil(uMax * dt / (0.45 * dx)))`
 *    and sub-step size `subDt = dt / steps`, never more than `MAX_SUBSTEPS`.
 *
 * 4. `soapThickProject`: when any black cell is present (`stats[8] > 0`),
 *    re-projects the masked velocity onto `div u = 0` inside the non-ruptured
 *    film (`u_n = 0` on every wall and face touching a black cell), started from
 *    zero pressure each step (why is said where it is zeroed), preventing
 *    the fake divergence that drained cells above a black spot to 0 nm. When no
 *    black cell is present it copies `(uf, vf)` straight into `velT`.
 *
 * 5. `soapTransport`: advances `h` (minmod) and Vrij's clock `age` (upwind)
 *    through `stepsT` conservative flux-form sub-steps on the ordinary film
 *    using `velT`.
 *
 * 6. `soapBlackMove`: when any black cell is present, advances each black
 *    cell's sub-cell offset with the full buoyant velocity `(u, v)`, shares
 *    displacement across neighbouring black cells (surface shear viscosity /
 *    cohesion), and swaps whole parcels front-to-back across columns and rows
 *    (with a lateral line-tension guard) so liquid volume, black area and
 *    every parcel's clock are conserved exactly (PLAN 32g-2b).
 *
 * 7. `soapBorderAndSpots`: marginal regeneration at the frame's Plateau border
 *    (side-border meniscus-pinch plume injection with zero interior diffusivity,
 *    then Laplace suction `sigma / r` with growing radius in `stats[7]`;
 *    53-20a-b, 53-20a, 32f-2), applies optional evaporation down to the DLVO
 *    equilibrium black thickness, and turns black spots on Vrij's clock into
 *    that DLVO thickness while handing their excess liquid to the rim
 *    (32g, 32g-2b).
 */

// Exported for the elastic step's kernels (soapFilmElastic.ts), which read the same arguments.
export const ARGS = /* wgsl */ `
struct SoapArgs {
  // nx, ny, n = nx * ny, resetP (1 when tension p must be zeroed, 0 when warm-started)
  grid: vec4u,
  // dt, dx, g, evap
  step: vec4f,
  // scale = (RHO_WATER * g * 1e-9) / zeta, omega, E / (zeta * dx) in m/s (the
  // elastic step only, soapFilmElastic.ts; 0 on today's path, which never reads it), zeta
  phys: vec4f,
  // minIter, maxIter, halfNx = (nx + 1) / 2, 0
  sor: vec4u,
  // border r0 (m, 0 for none), sigma (N/m), mu (Pa s),
  // vrij = 96 pi^2 sigma mu / A^2 for h in nm (1e-45 of the SI value)
  film: vec4f,
  // vdwCoef = A / (6 pi * 1e-27) in Pa nm^3, 0, 0, 0
  dlvo: vec4f,
};
@group(0) @binding(0) var<uniform> U: SoapArgs;

const RHO_WATER: f32 = 1000.0;
const DEFAULT_ZETA: f32 = 1.5;
const STERIC_BLACK_FLOOR_NM: f32 = 4.0;
const DLVO_DEBYE_NM: f32 = 1.5;
const DLVO_REPULSION_PA: f32 = 7.5e5;
const DLVO_BISECT_LO_NM: f32 = 4.5;
const DLVO_MAX_NM: f32 = 30.0;
const BLACK_COHESION_SWEEPS: u32 = 2u;
const PLATEAU_AREA_FACTOR: f32 = 0.42920367;
const MENISCUS_SUCTION_COEF: f32 = 3.0e-6;
const PINCH_PLUME_RATE: f32 = 0.14;
// The most transport sub-steps one step may take. The count comes from the
// film's top speed, so without a ceiling one bad speed is a shader that never
// returns, and on a screen a plate that stops. A real film asks up to
// 15 at 60 frames a second (a drained film drawn again, 128 square), so some 225
// at the plate's longest step of a quarter second, which this leaves alone. Past
// the ceiling the sub-step keeps its own safe length and the film moves only as
// far as 256 of them carry it: the same flow, slower, so no film is made or lost.
// That is the thick film. Black film is carried cell by cell (BLACK_MOVE) over the
// whole step, ceiling or not: it trades places with its neighbours, so it cannot
// run away, and nothing is made or lost there either.
const MAX_SUBSTEPS: f32 = 256.0;

fn minmod(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return select(b, a, abs(a) < abs(b));
}

fn dlvoPi(hNm: f32, vdwCoef: f32, pc: f32) -> f32 {
  return DLVO_REPULSION_PA * exp(-hNm / DLVO_DEBYE_NM) - vdwCoef / (hNm * hNm * hNm) - pc;
}

fn dlvoBlackThicknessNm(sigma: f32, borderRadius: f32, vdwCoef: f32) -> f32 {
  var pc = 0.0;
  if (borderRadius > 0.0) { pc = sigma / borderRadius; }
  if (dlvoPi(DLVO_BISECT_LO_NM, vdwCoef, pc) <= 0.0) { return STERIC_BLACK_FLOOR_NM; }
  var lo = DLVO_BISECT_LO_NM;
  var hi = 15.0;
  for (var k = 0u; k < 8u; k++) {
    if (dlvoPi(hi, vdwCoef, pc) <= 0.0 || hi >= DLVO_MAX_NM) { break; }
    hi *= 1.25;
  }
  if (dlvoPi(hi, vdwCoef, pc) > 0.0) { return hi; }
  for (var k = 0u; k < 24u; k++) {
    let mid = 0.5 * (lo + hi);
    if (dlvoPi(mid, vdwCoef, pc) > 0.0) { lo = mid; } else { hi = mid; }
  }
  return 0.5 * (lo + hi);
}
`;

const SETUP = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read> h: array<f32>;
@group(0) @binding(2) var<storage, read_write> uf: array<f32>;
@group(0) @binding(3) var<storage, read_write> vf: array<f32>;
@group(0) @binding(4) var<storage, read_write> p: array<f32>;
@group(0) @binding(5) var<storage, read_write> rhs: array<f32>;
@group(0) @binding(6) var<storage, read_write> ruptured: array<u32>;
@group(0) @binding(7) var<storage, read_write> stats: array<f32>;
// What pushes the film from outside, on its faces in m/s: the (nx + 1) * ny
// horizontal faces first, then the nx * (ny + 1) vertical ones. Zero unless a
// caller writes it (the plate's air, src/gpu/soapFilmPlate.ts, 32d); the walls'
// faces are never read, so the frame stays shut whatever is written there.
@group(0) @binding(8) var<storage, read> ext: array<f32>;

var<workgroup> wgScratch: array<vec2f, 256>;
var<workgroup> wgBlack: array<u32, 256>;
var<workgroup> wgMeans: vec2f;
var<workgroup> wgMaxStar: f32;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  let resetP = U.grid.w;
  if (nx == 0u || ny == 0u) { return; }

  var hSum = 0.0;
  var pSum = 0.0;
  var localBlack = 0u;
  for (var i = t; i < n; i += 256u) {
    let hi = h[i];
    hSum += hi;
    if (ruptured[i] != 0u) { localBlack = 1u; }
    if (resetP == 0u) {
      pSum += p[i];
    }
  }
  wgScratch[t] = vec2f(hSum, pSum);
  wgBlack[t] = localBlack;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) {
      wgScratch[t] += wgScratch[t + w];
      wgBlack[t] = max(wgBlack[t], wgBlack[t + w]);
    }
    workgroupBarrier();
  }
  if (t == 0u) {
    let means = wgScratch[0] / f32(n);
    wgMeans = means;
    stats[0] = means.x;
    stats[8] = f32(wgBlack[0]);
  }
  workgroupBarrier();
  let means = workgroupUniformLoad(&wgMeans);
  let hbar = means.x;
  let meanP = means.y;

  let g = U.step.z;
  let scale = U.phys.x;
  let nVf = nx * (ny + 1u);
  let nUf = (nx + 1u) * ny;
  var localMaxStar = 0.0;
  for (var idx = t; idx < nVf; idx += 256u) {
    let j = idx / nx;
    let i = idx % nx;
    var vStar = 0.0;
    if (j > 0u && j < ny) {
      if (g != 0.0 && n > 1u) {
        let hFace = 0.5 * (h[(j - 1u) * nx + i] + h[j * nx + i]);
        vStar = scale * (hFace - hbar);
      }
      vStar += ext[nUf + idx];
      let av = abs(vStar);
      if (av > localMaxStar) { localMaxStar = av; }
    }
    vf[idx] = vStar;
  }
  // The outside push across the film (the interior horizontal faces); the
  // buoyancy has none, so with nothing written these stay the zeros they were.
  for (var idx = t; idx < nUf; idx += 256u) {
    let i = idx % (nx + 1u);
    var uStar = 0.0;
    if (i > 0u && i < nx) {
      uStar = ext[idx];
      let au = abs(uStar);
      if (au > localMaxStar) { localMaxStar = au; }
    }
    uf[idx] = uStar;
  }
  wgScratch[t] = vec2f(localMaxStar, 0.0);
  storageBarrier();
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t].x = max(wgScratch[t].x, wgScratch[t + w].x); }
    workgroupBarrier();
  }
  if (t == 0u) {
    wgMaxStar = wgScratch[0].x;
    stats[1] = wgScratch[0].x;
  }
  workgroupBarrier();
  let maxStar = workgroupUniformLoad(&wgMaxStar);

  if (maxStar <= 1e-18) {
    for (var idx = t; idx < nVf; idx += 256u) {
      vf[idx] = 0.0;
    }
    for (var idx = t; idx < nUf; idx += 256u) {
      uf[idx] = 0.0;
    }
    for (var c = t; c < n; c += 256u) {
      rhs[c] = 0.0;
      p[c] = 0.0;
    }
  } else {
    for (var c = t; c < n; c += 256u) {
      let j = c / nx;
      let i = c % nx;
      let vSouth = select(0.0, vf[(j + 1u) * nx + i], j < ny - 1u);
      let vNorth = select(0.0, vf[j * nx + i], j > 0u);
      let uEast = select(0.0, uf[j * (nx + 1u) + i + 1u], i < nx - 1u);
      let uWest = select(0.0, uf[j * (nx + 1u) + i], i > 0u);
      rhs[c] = vSouth - vNorth + uEast - uWest;
      if (resetP != 0u) {
        p[c] = 0.0;
      } else {
        p[c] -= meanP;
      }
    }
  }
}
`;

const sorHalf = (parity: 0 | 1) => /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read_write> p: array<f32>;
@group(0) @binding(2) var<storage, read> rhs: array<f32>;
@group(0) @binding(3) var<storage, read> stats: array<f32>;

@compute @workgroup_size(256) fn main(@builtin(global_invocation_id) gid: vec3u) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let halfNx = U.sor.z;
  let idx = gid.x;
  if (idx >= halfNx * ny) { return; }
  if (stats[1] <= 1e-18) { return; }

  let j = idx / halfNx;
  let hx = idx % halfNx;
  let i = 2u * hx + ((j + ${parity}u) & 1u);
  if (i >= nx) { return; }

  let c = j * nx + i;
  var sumQ = 0.0;
  var deg = 0.0;
  if (i > 0u) { sumQ += p[c - 1u]; deg += 1.0; }
  if (i + 1u < nx) { sumQ += p[c + 1u]; deg += 1.0; }
  if (j > 0u) { sumQ += p[c - nx]; deg += 1.0; }
  if (j + 1u < ny) { sumQ += p[c + nx]; deg += 1.0; }
  if (deg > 0.0) {
    let qTarget = (sumQ - rhs[c]) / deg;
    p[c] += U.phys.y * (qTarget - p[c]);
  }
}
`;

const SOR_RED = sorHalf(0);
const SOR_BLACK = sorHalf(1);

const PROJECT = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read> p: array<f32>;
@group(0) @binding(2) var<storage, read_write> uf: array<f32>;
@group(0) @binding(3) var<storage, read_write> vf: array<f32>;
@group(0) @binding(4) var<storage, read_write> stats: array<f32>;

var<workgroup> wgScratch: array<f32, 256>;
var<workgroup> wgMaxStar: f32;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  if (nx == 0u || ny == 0u) { return; }
  if (t == 0u) { wgMaxStar = stats[1]; }
  workgroupBarrier();
  let maxStar = workgroupUniformLoad(&wgMaxStar);
  if (maxStar <= 1e-18) {
    if (t == 0u) {
      stats[2] = 0.0;
      stats[3] = 0.0;
      stats[4] = 0.0;
      stats[5] = 0.0;
    }
    return;
  }

  var localUMax = 0.0;
  let nUf = (nx + 1u) * ny;
  for (var idx = t; idx < nUf; idx += 256u) {
    let j = idx / (nx + 1u);
    let i = idx % (nx + 1u);
    var val = 0.0;
    if (i > 0u && i < nx) {
      let row = j * nx;
      val = uf[idx] - (p[row + i] - p[row + i - 1u]);
      let a = abs(val);
      if (a > localUMax) { localUMax = a; }
    }
    uf[idx] = val;
  }

  let nVf = nx * (ny + 1u);
  for (var idx = t; idx < nVf; idx += 256u) {
    let j = idx / nx;
    let i = idx % nx;
    var val = 0.0;
    if (j > 0u && j < ny) {
      val = vf[idx] - (p[j * nx + i] - p[(j - 1u) * nx + i]);
      let a = abs(val);
      if (a > localUMax) { localUMax = a; }
    }
    vf[idx] = val;
  }

  wgScratch[t] = localUMax;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t] = max(wgScratch[t], wgScratch[t + w]); }
    workgroupBarrier();
  }
  if (t == 0u) {
    let uMax = wgScratch[0];
    let dt = U.step.x;
    let dx = U.step.y;
    stats[2] = uMax;
    if (dt > 0.0) {
      let steps = clamp(ceil((uMax * dt) / (0.45 * dx)), 1.0, MAX_SUBSTEPS);
      let subDt = min(dt / steps, (0.45 * dx) / max(uMax, 1e-30));
      stats[3] = steps;
      stats[4] = subDt;
      stats[5] = subDt / dx;
    } else {
      stats[3] = 0.0;
      stats[4] = 0.0;
      stats[5] = 0.0;
    }
  }
}
`;

const THICK_PROJECT = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read> uf: array<f32>;
@group(0) @binding(2) var<storage, read> vf: array<f32>;
@group(0) @binding(3) var<storage, read_write> velT: array<f32>;
@group(0) @binding(4) var<storage, read_write> pT: array<f32>;
@group(0) @binding(5) var<storage, read_write> rhsT: array<f32>;
@group(0) @binding(6) var<storage, read> ruptured: array<u32>;
@group(0) @binding(7) var<storage, read_write> stats: array<f32>;

var<workgroup> wgAnyBlack: f32;
var<workgroup> wgMax: f32;
var<workgroup> wgScratch: array<f32, 256>;
var<workgroup> wgStop: u32;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  if (nx == 0u || ny == 0u) { return; }
  let nUf = (nx + 1u) * ny;
  let nVf = nx * (ny + 1u);

  if (t == 0u) {
    wgAnyBlack = stats[8];
    wgMax = stats[1];
  }
  workgroupBarrier();
  let anyBlack = workgroupUniformLoad(&wgAnyBlack);
  let maxStar = workgroupUniformLoad(&wgMax);

  if (maxStar <= 1e-18) {
    if (t == 0u) {
      stats[9] = 0.0;
      stats[10] = 0.0;
      stats[11] = 0.0;
      stats[12] = 0.0;
    }
    return;
  }

  if (anyBlack == 0.0) {
    for (var idx = t; idx < nUf; idx += 256u) { velT[idx] = uf[idx]; }
    for (var idx = t; idx < nVf; idx += 256u) { velT[nUf + idx] = vf[idx]; }
    if (t == 0u) {
      stats[9] = stats[3];
      stats[10] = stats[4];
      stats[11] = stats[5];
      stats[12] = maxStar;
    }
    return;
  }

  // Mask uf, vf on faces touching black cells into velT.
  var localMaxStar = 0.0;
  for (var idx = t; idx < nUf; idx += 256u) {
    let j = idx / (nx + 1u);
    let i = idx % (nx + 1u);
    var val = 0.0;
    if (i > 0u && i < nx) {
      let row = j * nx;
      if (ruptured[row + i - 1u] == 0u && ruptured[row + i] == 0u) {
        val = uf[idx];
        localMaxStar = max(localMaxStar, abs(val));
      }
    }
    velT[idx] = val;
  }
  for (var idx = t; idx < nVf; idx += 256u) {
    let j = idx / nx;
    let i = idx % nx;
    var val = 0.0;
    if (j > 0u && j < ny) {
      if (ruptured[(j - 1u) * nx + i] == 0u && ruptured[j * nx + i] == 0u) {
        val = vf[idx];
        localMaxStar = max(localMaxStar, abs(val));
      }
    }
    velT[nUf + idx] = val;
  }
  wgScratch[t] = localMaxStar;
  storageBarrier();
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t] = max(wgScratch[t], wgScratch[t + w]); }
    workgroupBarrier();
  }
  if (t == 0u) {
    wgMax = wgScratch[0];
    stats[12] = wgScratch[0];
  }
  workgroupBarrier();
  let maxStarT = workgroupUniformLoad(&wgMax);
  if (maxStarT <= 1e-18) {
    for (var c = t; c < n; c += 256u) { pT[c] = 0.0; }
    if (t == 0u) {
      stats[9] = 0.0;
      stats[10] = 0.0;
      stats[11] = 0.0;
    }
    return;
  }

  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] != 0u) {
      rhsT[c] = 0.0;
      pT[c] = 0.0;
      continue;
    }
    let j = c / nx;
    let i = c % nx;
    let uRow = j * (nx + 1u);
    let vSouth = select(0.0, velT[nUf + (j + 1u) * nx + i], j + 1u < ny);
    let vNorth = select(0.0, velT[nUf + j * nx + i], j > 0u);
    let uEast = select(0.0, velT[uRow + i + 1u], i + 1u < nx);
    let uWest = select(0.0, velT[uRow + i], i > 0u);
    rhsT[c] = vSouth - vNorth + uEast - uWest;
    // Every step starts from zero, not from the last step's pressure. (uf, vf)
    // is already divergence-free over the whole frame, so this solve only has to
    // turn the flow aside at the black film's edge: zero is close, and the last
    // step's answer can be very far off. Each pocket of thick film shut in by
    // black has its own pressure level, which nothing outside sets; when two
    // pockets join, or a black cell heals (at zero) beside one, the step between
    // their levels is read as a push. 160 sweeps do not take it out, it stays in
    // pT for the next step, and it grows. A 20 nm film drawn again went from
    // 0.13 to 160 m/s by the 77th step that way (5,922 transport sub-steps in one
    // frame, the shader running for 36 s on the CPU's WebGPU, the nightly's lab23
    // never finishing); from zero the same film never asks more than 15, and its
    // speeds are those of a solve four times as long.
    pT[c] = 0.0;
  }
  storageBarrier();
  workgroupBarrier();

  let omega = U.phys.y;
  let tol = 5e-5 * maxStarT;
  let halfNx = U.sor.z;
  let nHalf = halfNx * ny;
  for (var iter = 0u; iter < 160u; iter++) {
    var localRes = 0.0;
    for (var parity = 0u; parity < 2u; parity++) {
      for (var idx = t; idx < nHalf; idx += 256u) {
        let j = idx / halfNx;
        let hx = idx % halfNx;
        let i = 2u * hx + ((j + parity) & 1u);
        if (i >= nx) { continue; }
        let c = j * nx + i;
        if (ruptured[c] != 0u) { continue; }
        var sumQ = 0.0;
        var deg = 0.0;
        if (i > 0u && ruptured[c - 1u] == 0u) { sumQ += pT[c - 1u]; deg += 1.0; }
        if (i + 1u < nx && ruptured[c + 1u] == 0u) { sumQ += pT[c + 1u]; deg += 1.0; }
        if (j > 0u && ruptured[c - nx] == 0u) { sumQ += pT[c - nx]; deg += 1.0; }
        if (j + 1u < ny && ruptured[c + nx] == 0u) { sumQ += pT[c + nx]; deg += 1.0; }
        if (deg == 0.0) { continue; }
        let diff = (sumQ - rhsT[c]) / deg - pT[c];
        pT[c] += omega * diff;
        localRes = max(localRes, abs(diff * deg));
      }
      storageBarrier();
      workgroupBarrier();
    }
    if (iter >= 8u) {
      wgScratch[t] = localRes;
      workgroupBarrier();
      for (var w = 128u; w > 0u; w >>= 1u) {
        if (t < w) { wgScratch[t] = max(wgScratch[t], wgScratch[t + w]); }
        workgroupBarrier();
      }
      if (t == 0u) { wgStop = select(0u, 1u, wgScratch[0] < tol); }
      workgroupBarrier();
      if (workgroupUniformLoad(&wgStop) != 0u) { break; }
    }
  }

  var localUMax = 0.0;
  for (var idx = t; idx < nUf; idx += 256u) {
    let j = idx / (nx + 1u);
    let i = idx % (nx + 1u);
    var val = 0.0;
    if (i > 0u && i < nx) {
      let row = j * nx;
      if (ruptured[row + i - 1u] == 0u && ruptured[row + i] == 0u) {
        val = velT[idx] - (pT[row + i] - pT[row + i - 1u]);
        localUMax = max(localUMax, abs(val));
      }
    }
    velT[idx] = val;
  }
  for (var idx = t; idx < nVf; idx += 256u) {
    let j = idx / nx;
    let i = idx % nx;
    var val = 0.0;
    if (j > 0u && j < ny) {
      let cN = (j - 1u) * nx + i;
      let cS = j * nx + i;
      if (ruptured[cN] == 0u && ruptured[cS] == 0u) {
        val = velT[nUf + idx] - (pT[cS] - pT[cN]);
        localUMax = max(localUMax, abs(val));
      }
    }
    velT[nUf + idx] = val;
  }
  wgScratch[t] = localUMax;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t] = max(wgScratch[t], wgScratch[t + w]); }
    workgroupBarrier();
  }
  if (t == 0u) {
    let uMax = wgScratch[0];
    let dt = U.step.x;
    let dx = U.step.y;
    if (dt > 0.0) {
      let steps = clamp(ceil((uMax * dt) / (0.45 * dx)), 1.0, MAX_SUBSTEPS);
      let subDt = min(dt / steps, (0.45 * dx) / max(uMax, 1e-30));
      stats[9] = steps;
      stats[10] = subDt;
      stats[11] = subDt / dx;
    } else {
      stats[9] = 0.0;
      stats[10] = 0.0;
      stats[11] = 0.0;
    }
  }
}
`;

const TRANSPORT = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@group(0) @binding(2) var<storage, read> velT: array<f32>;
@group(0) @binding(3) var<storage, read> ruptured: array<u32>;
@group(0) @binding(4) var<storage, read> stats: array<f32>;
@group(0) @binding(5) var<storage, read_write> slopes: array<vec2f>;
@group(0) @binding(6) var<storage, read_write> fluxes: array<f32>;
@group(0) @binding(7) var<storage, read_write> age: array<f32>;

var<workgroup> wgSteps: u32;
var<workgroup> wgSubDt: f32;
var<workgroup> wgDtdx: f32;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  let dt = U.step.x;
  let dx = U.step.y;
  if (nx == 0u || ny == 0u || dt <= 0.0) { return; }

  if (t == 0u) {
    wgSteps = u32(stats[9]);
    wgSubDt = stats[10];
    wgDtdx = stats[11];
  }
  workgroupBarrier();
  let steps = workgroupUniformLoad(&wgSteps);
  let subDt = workgroupUniformLoad(&wgSubDt);
  let dtdx = workgroupUniformLoad(&wgDtdx);
  if (steps == 0u) { return; }
  let nUf = (nx + 1u) * ny;
  let nVf = nx * (ny + 1u);

  for (var s = 0u; s < steps; s++) {
    for (var c = t; c < n; c += 256u) {
      let j = c / nx;
      let i = c % nx;
      var sx = 0.0;
      var sy = 0.0;
      if (ruptured[c] == 0u) {
        let hc = h[c];
        if (i > 0u && i + 1u < nx && ruptured[c - 1u] == 0u && ruptured[c + 1u] == 0u) {
          sx = minmod(hc - h[c - 1u], h[c + 1u] - hc);
        }
        if (j > 0u && j + 1u < ny && ruptured[c - nx] == 0u && ruptured[c + nx] == 0u) {
          sy = minmod(hc - h[c - nx], h[c + nx] - hc);
        }
      }
      slopes[c] = vec2f(sx, sy);
    }
    storageBarrier();
    workgroupBarrier();

    // Thickness fluxes (minmod second-order upwind on non-ruptured faces).
    for (var idx = t; idx < nUf; idx += 256u) {
      let j = idx / (nx + 1u);
      let i = idx % (nx + 1u);
      var fVal = 0.0;
      if (i > 0u && i < nx) {
        let row = j * nx;
        let cL = row + i - 1u;
        let cR = row + i;
        if (ruptured[cL] == 0u && ruptured[cR] == 0u) {
          let vel = velT[idx];
          let cfl = min(1.0, (abs(vel) * subDt) / dx);
          let hFace = select(
            h[cR] - 0.5 * (1.0 - cfl) * slopes[cR].x,
            h[cL] + 0.5 * (1.0 - cfl) * slopes[cL].x,
            vel >= 0.0
          );
          fVal = vel * hFace;
        }
      }
      fluxes[idx] = fVal;
    }

    for (var idx = t; idx < nVf; idx += 256u) {
      let j = idx / nx;
      let i = idx % nx;
      var fVal = 0.0;
      if (j > 0u && j < ny) {
        let cN = (j - 1u) * nx + i;
        let cS = j * nx + i;
        if (ruptured[cN] == 0u && ruptured[cS] == 0u) {
          let vel = velT[nUf + idx];
          let cfl = min(1.0, (abs(vel) * subDt) / dx);
          let hFace = select(
            h[cS] - 0.5 * (1.0 - cfl) * slopes[cS].y,
            h[cN] + 0.5 * (1.0 - cfl) * slopes[cN].y,
            vel >= 0.0
          );
          fVal = vel * hFace;
        }
      }
      fluxes[nUf + idx] = fVal;
    }
    storageBarrier();
    workgroupBarrier();

    for (var c = t; c < n; c += 256u) {
      if (ruptured[c] != 0u) { continue; }
      let j = c / nx;
      let i = c % nx;
      let uRow = j * (nx + 1u);
      let fxE = fluxes[uRow + i + 1u];
      let fxW = fluxes[uRow + i];
      let fyS = fluxes[nUf + (j + 1u) * nx + i];
      let fyN = fluxes[nUf + j * nx + i];
      h[c] -= dtdx * (fxE - fxW + fyS - fyN);
    }
    storageBarrier();
    workgroupBarrier();

    // Upwind advection of Vrij's clock age on the ordinary film.
    for (var idx = t; idx < nUf; idx += 256u) {
      let j = idx / (nx + 1u);
      let i = idx % (nx + 1u);
      var fVal = 0.0;
      if (i > 0u && i < nx) {
        let row = j * nx;
        let cL = row + i - 1u;
        let cR = row + i;
        if (ruptured[cL] == 0u && ruptured[cR] == 0u) {
          let vel = velT[idx];
          fVal = vel * select(age[cR], age[cL], vel >= 0.0);
        }
      }
      fluxes[idx] = fVal;
    }

    for (var idx = t; idx < nVf; idx += 256u) {
      let j = idx / nx;
      let i = idx % nx;
      var fVal = 0.0;
      if (j > 0u && j < ny) {
        let cN = (j - 1u) * nx + i;
        let cS = j * nx + i;
        if (ruptured[cN] == 0u && ruptured[cS] == 0u) {
          let vel = velT[nUf + idx];
          fVal = vel * select(age[cS], age[cN], vel >= 0.0);
        }
      }
      fluxes[nUf + idx] = fVal;
    }
    storageBarrier();
    workgroupBarrier();

    for (var c = t; c < n; c += 256u) {
      if (ruptured[c] != 0u) { continue; }
      let j = c / nx;
      let i = c % nx;
      let uRow = j * (nx + 1u);
      let fxE = fluxes[uRow + i + 1u];
      let fxW = fluxes[uRow + i];
      let fyS = fluxes[nUf + (j + 1u) * nx + i];
      let fyN = fluxes[nUf + j * nx + i];
      age[c] = max(0.0, age[c] - dtdx * (fxE - fxW + fyS - fyN));
    }
    storageBarrier();
    workgroupBarrier();
  }
}
`;

const BLACK_MOVE = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@group(0) @binding(2) var<storage, read> uf: array<f32>;
@group(0) @binding(3) var<storage, read> vf: array<f32>;
@group(0) @binding(4) var<storage, read_write> ruptured: array<u32>;
@group(0) @binding(5) var<storage, read> stats: array<f32>;
@group(0) @binding(6) var<storage, read_write> age: array<f32>;
@group(0) @binding(7) var<storage, read_write> blackPos: array<vec2f>;
@group(0) @binding(8) var<storage, read_write> slopes: array<vec2f>;

var<workgroup> wgAnyBlack: f32;
var<workgroup> wgMaxStar: f32;

fn blackNeighbours(nx: u32, ny: u32, c: u32, skip: u32) -> u32 {
  let j = c / nx;
  let i = c % nx;
  var k = 0u;
  if (i > 0u && c - 1u != skip && ruptured[c - 1u] != 0u) { k++; }
  if (i + 1u < nx && c + 1u != skip && ruptured[c + 1u] != 0u) { k++; }
  if (j > 0u && c - nx != skip && ruptured[c - nx] != 0u) { k++; }
  if (j + 1u < ny && c + nx != skip && ruptured[c + nx] != 0u) { k++; }
  return k;
}

fn swapBlack(a: u32, b: u32, off: vec2f) {
  let hTmp = h[a]; h[a] = h[b]; h[b] = hTmp;
  let rTmp = ruptured[a]; ruptured[a] = ruptured[b]; ruptured[b] = rTmp;
  let aTmp = age[a]; age[a] = age[b]; age[b] = aTmp;
  let pNew = blackPos[a] - off;
  blackPos[a] = vec2f(0.0, 0.0);
  blackPos[b] = pNew;
}

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  let dt = U.step.x;
  let dx = U.step.y;
  if (nx == 0u || ny == 0u || dt <= 0.0) { return; }

  // Keep sub-cell black-spot offsets synced with external writes to ruptured.
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] == 0u) { blackPos[c] = vec2f(0.0, 0.0); }
  }
  if (t == 0u) {
    wgAnyBlack = stats[8];
    wgMaxStar = stats[1];
  }
  storageBarrier();
  workgroupBarrier();
  let anyBlack = workgroupUniformLoad(&wgAnyBlack);
  let maxStar = workgroupUniformLoad(&wgMaxStar);
  if (anyBlack == 0.0 || maxStar <= 1e-18) { return; }

  let dtdx = dt / dx;
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] == 0u) { continue; }
    let j = c / nx;
    let i = c % nx;
    let uRow = j * (nx + 1u);
    let uc = 0.5 * (uf[uRow + i] + uf[uRow + i + 1u]);
    let vc = 0.5 * (vf[j * nx + i] + vf[(j + 1u) * nx + i]);
    blackPos[c] += vec2f(uc, vc) * dtdx;
  }
  storageBarrier();
  workgroupBarrier();

  for (var it = 0u; it < BLACK_COHESION_SWEEPS; it++) {
    for (var c = t; c < n; c += 256u) {
      if (ruptured[c] == 0u) { slopes[c] = vec2f(0.0, 0.0); continue; }
      let j = c / nx;
      let i = c % nx;
      var sumP = blackPos[c];
      var cnt = 1.0;
      if (i > 0u && ruptured[c - 1u] != 0u) { sumP += blackPos[c - 1u]; cnt += 1.0; }
      if (i + 1u < nx && ruptured[c + 1u] != 0u) { sumP += blackPos[c + 1u]; cnt += 1.0; }
      if (j > 0u && ruptured[c - nx] != 0u) { sumP += blackPos[c - nx]; cnt += 1.0; }
      if (j + 1u < ny && ruptured[c + nx] != 0u) { sumP += blackPos[c + nx]; cnt += 1.0; }
      slopes[c] = sumP / cnt;
    }
    storageBarrier();
    workgroupBarrier();
    for (var c = t; c < n; c += 256u) {
      if (ruptured[c] != 0u) { blackPos[c] = slopes[c]; }
    }
    storageBarrier();
    workgroupBarrier();
  }

  // Front-to-back column sweeps (each column owned by one thread: race-free).
  for (var i = t; i < nx; i += 256u) {
    for (var j = 1u; j < ny; j++) {
      let c = j * nx + i;
      let nb = c - nx;
      if (ruptured[c] != 0u && ruptured[nb] == 0u && blackPos[c].y <= -0.5) {
        swapBlack(c, nb, vec2f(0.0, -1.0));
      }
    }
    for (var j = i32(ny) - 2; j >= 0; j--) {
      let c = u32(j) * nx + i;
      let nb = c + nx;
      if (ruptured[c] != 0u && ruptured[nb] == 0u && blackPos[c].y >= 0.5) {
        swapBlack(c, nb, vec2f(0.0, 1.0));
      }
    }
  }
  storageBarrier();
  workgroupBarrier();

  // Two-colour row sweeps (even rows then odd rows) so blackNeighbours reads
  // rows j-1 and j+1 without racing against concurrent lateral swaps.
  for (var parity = 0u; parity < 2u; parity++) {
    for (var j = t; j < ny; j += 256u) {
      if ((j & 1u) != parity) { continue; }
      let row = j * nx;
      for (var i = 1u; i < nx; i++) {
        let c = row + i;
        let nb = c - 1u;
        if (ruptured[c] != 0u && ruptured[nb] == 0u && blackPos[c].x <= -0.5) {
          if (blackNeighbours(nx, ny, nb, c) >= blackNeighbours(nx, ny, c, nb)) {
            swapBlack(c, nb, vec2f(-1.0, 0.0));
          }
        }
      }
      for (var i = i32(nx) - 2; i >= 0; i--) {
        let c = row + u32(i);
        let nb = c + 1u;
        if (ruptured[c] != 0u && ruptured[nb] == 0u && blackPos[c].x >= 0.5) {
          if (blackNeighbours(nx, ny, nb, c) >= blackNeighbours(nx, ny, c, nb)) {
            swapBlack(c, nb, vec2f(1.0, 0.0));
          }
        }
      }
    }
    storageBarrier();
    workgroupBarrier();
  }

  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] == 0u) { continue; }
    let j = c / nx;
    let i = c % nx;
    var bp = blackPos[c];
    if (i == 0u && bp.x < 0.0) { bp.x = 0.0; }
    if (i + 1u == nx && bp.x > 0.0) { bp.x = 0.0; }
    if (j == 0u && bp.y < 0.0) { bp.y = 0.0; }
    if (j + 1u == ny && bp.y > 0.0) { bp.y = 0.0; }
    blackPos[c] = clamp(bp, vec2f(-0.5, -0.5), vec2f(0.5, 0.5));
  }
}
`;

const BORDER_AND_SPOTS = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@group(0) @binding(2) var<storage, read_write> ruptured: array<u32>;
@group(0) @binding(3) var<storage, read_write> stats: array<f32>;
@group(0) @binding(4) var<storage, read_write> slopes: array<vec2f>;
@group(0) @binding(5) var<storage, read_write> fluxes: array<f32>;
@group(0) @binding(6) var<storage, read_write> age: array<f32>;

var<workgroup> wgRadius: f32;
var<workgroup> wgDrain: array<f32, 256>;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  let dt = U.step.x;
  let dx = U.step.y;
  let g = U.step.z;
  let evap = U.step.w;
  if (nx == 0u || ny == 0u || dt <= 0.0) { return; }
  let nUf = (nx + 1u) * ny;
  let nVf = nx * (ny + 1u);

  // Marginal regeneration at the frame's Plateau border (src/lib/soapFilm.ts
  // marginalRegeneration + drainToBorder, PLAN 53-20a-b, 53-20a, 32f-2):
  // first the side-border meniscus pinch sheds thin film inward (and draws
  // thicker interior film outward to feed the border) within one capillary-
  // gravity wavelength lambda_c = 2 pi sqrt(sigma / (rho |g|)), with zero
  // vertical flux and zero interior diffusivity; then the border's Laplace
  // suction sigma / r drains the side and bottom borders (bottom flips when
  // g < 0), growing stats[7] from cumulative drained nm*cells in stats[6].
  let r0 = U.film.x;
  let sigma = U.film.y;
  let vdwCoef = U.dlvo.x;
  if (r0 > 0.0) {
    let zeta = U.phys.w;
    if (g != 0.0 && nx >= 4u) {
      let absG = abs(g);
      let lambdaC = 6.283185307179586 * sqrt(sigma / (RHO_WATER * absG));
      let halfX = nx >> 1u;
      let maxK = min(halfX, max(1u, u32(round(lambdaC / dx))));
      let rate = (PINCH_PLUME_RATE * RHO_WATER * absG * 1e-9) / zeta;
      for (var j = t; j < ny; j += 256u) {
        let row = j * nx;
        let cL0 = row;
        if (ruptured[cL0] == 0u) {
          for (var k = 1u; k <= maxK; k++) {
            let cIn = row + k;
            if (ruptured[cIn] != 0u) { break; }
            let dh = h[cIn] - h[cL0];
            if (dh > 0.0) {
              let frac = min(0.45, (rate * dh * dt) / (f32(k) * dx));
              let ex = dh * frac;
              h[cL0] += ex;
              h[cIn] -= ex;
            }
          }
        }
        let cR0 = row + nx - 1u;
        if (ruptured[cR0] == 0u) {
          for (var k = 1u; k <= maxK; k++) {
            let cIn = row + nx - 1u - k;
            if (ruptured[cIn] != 0u) { break; }
            let dh = h[cIn] - h[cR0];
            if (dh > 0.0) {
              let frac = min(0.45, (rate * dh * dt) / (f32(k) * dx));
              let ex = dh * frac;
              h[cR0] += ex;
              h[cIn] -= ex;
            }
          }
        }
      }
      storageBarrier();
      workgroupBarrier();
    }

    let areaCoef = PLATEAU_AREA_FACTOR * f32(nx);
    if (t == 0u) {
      let rFrom = sqrt(r0 * r0 + (stats[6] * 1e-9 * dx) / areaCoef);
      let rNow = max(stats[7], rFrom);
      stats[7] = rNow;
      wgRadius = rNow;
    }
    workgroupBarrier();
    let r = workgroupUniformLoad(&wgRadius);
    let hBlackBorder = dlvoBlackThicknessNm(sigma, r, vdwCoef);
    let vb = (MENISCUS_SUCTION_COEF * (sigma / r)) / zeta;
    let dSteps = max(1u, u32(ceil((vb * dt) / (0.2 * dx))));
    let dSubDt = dt / f32(dSteps);
    let fOut = 1.0 - exp((-vb * dSubDt) / dx);
    let bottomAtMaxY = g >= 0.0;
    var stepDrain = 0.0;

    for (var ds = 0u; ds < dSteps; ds++) {
      var localDrain = 0.0;
      for (var j = t; j < ny; j += 256u) {
        let row = j * nx;
        let cW = row;
        let cE = row + nx - 1u;
        if (ruptured[cW] == 0u && h[cW] > hBlackBorder) {
          let out = (h[cW] - hBlackBorder) * fOut;
          h[cW] -= out;
          localDrain += out;
        }
        if (ruptured[cE] == 0u && h[cE] > hBlackBorder) {
          let out = (h[cE] - hBlackBorder) * fOut;
          h[cE] -= out;
          localDrain += out;
        }
      }
      storageBarrier();
      workgroupBarrier();
      if (bottomAtMaxY) {
        let row = (ny - 1u) * nx;
        for (var i = t; i < nx; i += 256u) {
          let cB = row + i;
          if (ruptured[cB] == 0u && h[cB] > hBlackBorder) {
            let out = (h[cB] - hBlackBorder) * fOut;
            h[cB] -= out;
            localDrain += out;
          }
        }
      } else {
        for (var i = t; i < nx; i += 256u) {
          let cT = i;
          if (ruptured[cT] == 0u && h[cT] > hBlackBorder) {
            let out = (h[cT] - hBlackBorder) * fOut;
            h[cT] -= out;
            localDrain += out;
          }
        }
      }
      wgDrain[t] = localDrain;
      workgroupBarrier();
      for (var w = 128u; w > 0u; w >>= 1u) {
        if (t < w) { wgDrain[t] += wgDrain[t + w]; }
        workgroupBarrier();
      }
      if (t == 0u) { stepDrain += wgDrain[0]; }
      storageBarrier();
      workgroupBarrier();
    }

    if (t == 0u) {
      let newDrained = stats[6] + stepDrain;
      stats[6] = newDrained;
      stats[7] = max(stats[7], sqrt(r0 * r0 + (newDrained * 1e-9 * dx) / areaCoef));
    }
    storageBarrier();
    workgroupBarrier();
  }

  if (t == 0u) { wgRadius = select(0.0, stats[7], r0 > 0.0); }
  workgroupBarrier();
  let hBlack = dlvoBlackThicknessNm(sigma, workgroupUniformLoad(&wgRadius), vdwCoef);

  // Evaporation, a real loss to the air; never past the DLVO black thickness.
  if (evap > 0.0) {
    for (var c = t; c < n; c += 256u) {
      if (ruptured[c] == 0u) { h[c] = max(hBlack, h[c] - evap * dt); }
    }
  }

  // Black spots on Vrij's clock (blackSpots in src/lib/soapFilm.ts): the clock,
  // then which cells turn (a clock run out and the largest among its film
  // neighbours), then the rim takes their liquid, then they turn. slopes is
  // free scratch now: x the share each neighbour takes, y 1 for a turning cell.
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] == 0u) {
      let hh = h[c];
      age[c] += dt / (U.film.w * hh * hh * hh * hh * hh);
    }
  }
  storageBarrier();
  workgroupBarrier();
  for (var c = t; c < n; c += 256u) {
    var share = vec2f(0.0, 0.0);
    let a = age[c];
    if (ruptured[c] == 0u && a >= 1.0) {
      let j = c / nx;
      let i = c % nx;
      var film = 0u;
      var top = true;
      var nbs = array<u32, 4>(0u, 0u, 0u, 0u);
      var k = 0u;
      if (i > 0u) { nbs[k] = c - 1u; k++; }
      if (i + 1u < nx) { nbs[k] = c + 1u; k++; }
      if (j > 0u) { nbs[k] = c - nx; k++; }
      if (j + 1u < ny) { nbs[k] = c + nx; k++; }
      for (var q = 0u; q < k; q++) {
        let nb = nbs[q];
        if (ruptured[nb] != 0u) { continue; }
        film++;
        if (age[nb] > a || (age[nb] == a && nb > c)) { top = false; }
      }
      if (top && film > 0u) {
        share = vec2f(max(0.0, h[c] - hBlack) / f32(film), 1.0);
      }
    }
    slopes[c] = share;
  }
  storageBarrier();
  workgroupBarrier();
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] != 0u || slopes[c].y != 0.0) { continue; }
    let j = c / nx;
    let i = c % nx;
    var gain = 0.0;
    var giver = 0.0;
    if (i > 0u && slopes[c - 1u].y != 0.0) { gain += slopes[c - 1u].x; giver = max(giver, age[c - 1u]); }
    if (i + 1u < nx && slopes[c + 1u].y != 0.0) { gain += slopes[c + 1u].x; giver = max(giver, age[c + 1u]); }
    if (j > 0u && slopes[c - nx].y != 0.0) { gain += slopes[c - nx].x; giver = max(giver, age[c - nx]); }
    if (j + 1u < ny && slopes[c + nx].y != 0.0) { gain += slopes[c + nx].x; giver = max(giver, age[c + nx]); }
    if (giver == 0.0) { continue; }
    h[c] += gain;
    if (age[c] >= 1.0 && giver > age[c]) { age[c] = giver; }
  }
  storageBarrier();
  workgroupBarrier();
  for (var c = t; c < n; c += 256u) {
    if (slopes[c].y != 0.0) {
      h[c] = hBlack;
      ruptured[c] = 1u;
    }
  }
}
`;

export const SOAP_KERNELS = {
  soapSetup: SETUP,
  soapSorRed: SOR_RED,
  soapSorBlack: SOR_BLACK,
  soapProject: PROJECT,
  soapThickProject: THICK_PROJECT,
  soapTransport: TRANSPORT,
  soapBlackMove: BLACK_MOVE,
  soapBorderAndSpots: BORDER_AND_SPOTS,
} as const;

export type SoapKernel = keyof typeof SOAP_KERNELS;
