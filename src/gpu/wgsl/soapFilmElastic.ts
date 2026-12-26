/**
 * The soap film's elastic step on the GPU (PLAN.md 53-20e): the port of
 * `stepSoapFilmElastic` (`src/lib/soapFilmElastic.ts`), held to it by
 * `npm run soapgpu`.
 *
 * The film of `soapFilm.ts` cannot stretch: its tension is whatever pressure
 * makes the flow divergence-free, so a film of even thickness has nothing to
 * hang by and the mean weight has to be taken out of the push by hand. A real
 * film hangs because its surfactant is thinner at the top than at the bottom.
 * Thinner surfactant is higher tension, and the difference carries the weight.
 * With gamma the surfactant per area over its rest value and E the Gibbs
 * elasticity (N/m), the balance on every face is
 *
 *   zeta u = -E grad(gamma) + rho g h yhat + zeta * (the plate's push)
 *
 * and gamma and h are both carried by u. Gamma's own equation is then a
 * diffusion with coefficient E / zeta, which for a real film is 0.027 m2/s: an
 * explicit step on 1 mm cells would have to be under 10 microseconds. So gamma
 * is solved implicitly, once a step, and the faces' speeds are read off it.
 *
 * What differs from the model, and why:
 *
 * - **The deviation is stored, not gamma.** A hanging film's gamma is 1 to a few
 *   parts in a thousand and the part that drives the flow is the difference
 *   between neighbours, about 2e-7. In 32-bit floats 1 + 2e-7 is one or two
 *   steps of the format, so the flow would be noise. e = gamma - 1 keeps every
 *   digit, and the solve is written in differences of e for the same reason.
 * - **Red-black sweeps, a fixed count.** The model sweeps in order until the
 *   residual is small; the GPU cannot read a residual back inside a step. The
 *   count comes from the same estimate of the slowest mode that sets omega
 *   (`elasticSweeps`, src/gpu/soapFilm.ts), and the solve starts from the last
 *   step's answer.
 * - **Gamma becomes the solved field.** The model moves gamma by the fluxes its
 *   solved field gives, which is the same thing when the solve has converged and
 *   is a fine way to keep the total exact. With a residual left over it is not:
 *   the update multiplies what is left by up to 8 E dt / (zeta dx2), 5e5 on a
 *   stiff film, and the next step starts from that. The solved field itself is a
 *   backward Euler step and stays bounded whatever is left of the residual. The
 *   total is kept by MEAN instead, which knows it.
 */
import { ARGS } from './soapFilm';

// The mean weight, the outside push and the first right-hand side. The film's
// whole weight is on the faces here (no mean taken out): the surfactant carries it.
const ELASTIC_SETUP = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read> h: array<f32>;
@group(0) @binding(2) var<storage, read_write> uf: array<f32>;
@group(0) @binding(3) var<storage, read_write> vf: array<f32>;
@group(0) @binding(4) var<storage, read> e0: array<f32>;
@group(0) @binding(5) var<storage, read_write> rhs: array<f32>;
@group(0) @binding(6) var<storage, read> ruptured: array<u32>;
@group(0) @binding(7) var<storage, read_write> stats: array<f32>;
@group(0) @binding(8) var<storage, read> ext: array<f32>;

var<workgroup> wgScratch: array<vec2f, 256>;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  let scale = U.phys.x;
  let nUf = (nx + 1u) * ny;
  let nVf = nx * (ny + 1u);

  var acc = vec2f(0.0);
  for (var c = t; c < n; c += 256u) {
    acc += vec2f(h[c], 0.0);
    if (ruptured[c] != 0u) { acc.y = 1.0; }
  }
  // A face beside a black cell is shut, as in the model: black film has no liquid
  // core to shear, and nothing of the thick film may be drained through it.
  for (var f = t; f < nVf; f += 256u) {
    let j = f / nx;
    var v = 0.0;
    if (j > 0u && j < ny && ruptured[f - nx] == 0u && ruptured[f] == 0u) {
      v = scale * 0.5 * (h[f - nx] + h[f]) + ext[nUf + f];
    }
    vf[f] = v;
  }
  for (var f = t; f < nUf; f += 256u) {
    let j = f / (nx + 1u);
    let i = f % (nx + 1u);
    var u = 0.0;
    if (i > 0u && i < nx) {
      let c = j * nx + i;
      if (ruptured[c - 1u] == 0u && ruptured[c] == 0u) { u = ext[f]; }
    }
    uf[f] = u;
  }
  wgScratch[t] = acc;
  storageBarrier();
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t] = vec2f(wgScratch[t].x + wgScratch[t + w].x, max(wgScratch[t].y, wgScratch[t + w].y)); }
    workgroupBarrier();
  }
  if (t == 0u) {
    stats[0] = wgScratch[0].x / f32(n);
    stats[8] = wgScratch[0].y;
  }

  // e after the push alone: e0 - dt div(gamma v*), with gamma at the faces as it stood.
  let dtdx = U.step.x / U.step.y;
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] != 0u) { rhs[c] = e0[c]; continue; }
    let j = c / nx;
    let i = c % nx;
    let e = e0[c];
    var out = 0.0;
    if (j + 1u < ny) { out += max(0.0, 1.0 + 0.5 * (e + e0[c + nx])) * vf[c + nx]; }
    if (j > 0u) { out -= max(0.0, 1.0 + 0.5 * (e + e0[c - nx])) * vf[c]; }
    let fu = j * (nx + 1u) + i;
    if (i + 1u < nx) { out += max(0.0, 1.0 + 0.5 * (e + e0[c + 1u])) * uf[fu + 1u]; }
    if (i > 0u) { out -= max(0.0, 1.0 + 0.5 * (e + e0[c - 1u])) * uf[fu]; }
    rhs[c] = e - dtdx * out;
  }
}
`;

// One colour of (1 + sum w) e - sum w e_nb = rhs, w = dt E / (zeta dx2) times the
// face's gamma. The residual is summed from differences of e, never from the two
// large products, which agree to five digits on a stiff film.
const elasticSor = (parity: 0 | 1) => /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read_write> e: array<f32>;
@group(0) @binding(2) var<storage, read> rhs: array<f32>;
@group(0) @binding(3) var<storage, read> e0: array<f32>;
@group(0) @binding(4) var<storage, read> ruptured: array<u32>;

@compute @workgroup_size(256) fn main(@builtin(global_invocation_id) gid: vec3u) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let halfNx = U.sor.z;
  let idx = gid.x;
  if (idx >= halfNx * ny) { return; }
  let j = idx / halfNx;
  let i = 2u * (idx % halfNx) + ((j + ${parity}u) & 1u);
  if (i >= nx) { return; }
  let c = j * nx + i;
  if (ruptured[c] != 0u) { e[c] = e0[c]; return; }
  let w = (U.step.x / U.step.y) * U.phys.z;
  let ec = e[c];
  let ec0 = e0[c];
  var r = rhs[c] - ec;
  var d = 1.0;
  if (i > 0u && ruptured[c - 1u] == 0u) {
    let a = w * max(0.0, 1.0 + 0.5 * (ec0 + e0[c - 1u]));
    r -= a * (ec - e[c - 1u]); d += a;
  }
  if (i + 1u < nx && ruptured[c + 1u] == 0u) {
    let a = w * max(0.0, 1.0 + 0.5 * (ec0 + e0[c + 1u]));
    r -= a * (ec - e[c + 1u]); d += a;
  }
  if (j > 0u && ruptured[c - nx] == 0u) {
    let a = w * max(0.0, 1.0 + 0.5 * (ec0 + e0[c - nx]));
    r -= a * (ec - e[c - nx]); d += a;
  }
  if (j + 1u < ny && ruptured[c + nx] == 0u) {
    let a = w * max(0.0, 1.0 + 0.5 * (ec0 + e0[c + nx]));
    r -= a * (ec - e[c + nx]); d += a;
  }
  e[c] = ec + U.phys.y * r / d;
}
`;

// The film's total surfactant, put back. Nothing crosses the walls or a black
// cell's edge, so the live cells' mean after the step is their mean before it.
// The sweeps are slowest exactly there (a uniform error has no gradient for them
// to work on), so this both speeds the solve and keeps the total.
const ELASTIC_MEAN = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read_write> e: array<f32>;
@group(0) @binding(2) var<storage, read> e0: array<f32>;
@group(0) @binding(3) var<storage, read> ruptured: array<u32>;

var<workgroup> wgScratch: array<vec2f, 256>;
var<workgroup> wgShift: f32;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let n = U.grid.z;
  var acc = vec2f(0.0);
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] == 0u) { acc += vec2f(e0[c] - e[c], 1.0); }
  }
  wgScratch[t] = acc;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t] += wgScratch[t + w]; }
    workgroupBarrier();
  }
  if (t == 0u) { wgShift = wgScratch[0].x / max(1.0, wgScratch[0].y); }
  let shift = workgroupUniformLoad(&wgShift);
  for (var c = t; c < n; c += 256u) {
    if (ruptured[c] == 0u) { e[c] += shift; }
  }
}
`;

// The faces' speeds from the solved field, the CFL sub-steps for the shared
// transport, and the solved field kept as the film's.
const ELASTIC_FINISH = /* wgsl */ `${ARGS}
@group(0) @binding(1) var<storage, read> e: array<f32>;
@group(0) @binding(2) var<storage, read_write> e0: array<f32>;
@group(0) @binding(3) var<storage, read_write> uf: array<f32>;
@group(0) @binding(4) var<storage, read_write> vf: array<f32>;
@group(0) @binding(5) var<storage, read_write> velT: array<f32>;
@group(0) @binding(6) var<storage, read> ruptured: array<u32>;
@group(0) @binding(7) var<storage, read_write> stats: array<f32>;

var<workgroup> wgScratch: array<f32, 256>;

@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let nx = U.grid.x;
  let ny = U.grid.y;
  let n = U.grid.z;
  let nUf = (nx + 1u) * ny;
  let nVf = nx * (ny + 1u);
  let pull = U.phys.z;
  var top = 0.0;
  for (var f = t; f < nUf; f += 256u) {
    let j = f / (nx + 1u);
    let i = f % (nx + 1u);
    var u = 0.0;
    if (i > 0u && i < nx) {
      let c = j * nx + i;
      if (ruptured[c - 1u] == 0u && ruptured[c] == 0u) { u = uf[f] - pull * (e[c] - e[c - 1u]); }
    }
    uf[f] = u;
    velT[f] = u;
    top = max(top, abs(u));
  }
  for (var f = t; f < nVf; f += 256u) {
    let j = f / nx;
    var v = 0.0;
    if (j > 0u && j < ny && ruptured[f - nx] == 0u && ruptured[f] == 0u) {
      v = vf[f] - pull * (e[f] - e[f - nx]);
    }
    vf[f] = v;
    velT[nUf + f] = v;
    top = max(top, abs(v));
  }
  for (var c = t; c < n; c += 256u) { e0[c] = e[c]; }
  wgScratch[t] = top;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { wgScratch[t] = max(wgScratch[t], wgScratch[t + w]); }
    workgroupBarrier();
  }
  if (t == 0u) {
    let dt = U.step.x;
    let dx = U.step.y;
    let uMax = wgScratch[0];
    var steps = 0.0;
    var subDt = 0.0;
    if (dt > 0.0 && uMax > 1e-18) {
      // As PROJECT: past the ceiling a sub-step keeps its own safe length.
      steps = clamp(ceil((uMax * dt) / (0.45 * dx)), 1.0, MAX_SUBSTEPS);
      subDt = min(dt / steps, (0.45 * dx) / max(uMax, 1e-30));
    }
    stats[1] = uMax;
    stats[2] = uMax;
    stats[3] = steps;
    stats[4] = subDt;
    stats[5] = subDt / dx;
    stats[9] = steps;
    stats[10] = subDt;
    stats[11] = subDt / dx;
    stats[12] = uMax;
  }
}
`;

export const SOAP_ELASTIC_KERNELS = {
  soapElasticSetup: ELASTIC_SETUP,
  soapElasticRed: elasticSor(0),
  soapElasticBlack: elasticSor(1),
  soapElasticMean: ELASTIC_MEAN,
  soapElasticFinish: ELASTIC_FINISH,
} as const;

export type SoapElasticKernel = keyof typeof SOAP_ELASTIC_KERNELS;
