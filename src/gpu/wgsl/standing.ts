/**
 * The ferrofluid standing up into domes under a magnet (PLAN §9t): the layer's
 * thickness, stepped as a thin film in a patch round each magnet.
 *
 * What was wrong. The plate keeps the ferrofluid as one number a cell, how
 * much of it is there, and held that number at or under full (phaseRelax):
 * a plan view of a layer that can only spread sideways. So the liquid kept
 * its area, and a pool under the Magnet could only be pushed into a packed
 * field of domes (spikes.ts's lattice, wells in its chemical potential and
 * a pull eased to half to let it spread): measured in the lab, 84% of the
 * plate within 0.08 of the magnet stayed black, where every reference shows
 * black domes with the colour open between them. A real layer keeps its
 * volume, not its area. A dome standing up takes its height out of the
 * layer round it, so its footprint shrinks and the gaps open on their own:
 * in the lab's thin-film model the cover goes as about 1.55 h0 / H (the
 * layer's depth over the domes' height), 100% flat, 50% just past the
 * onset, 30% at a strong field (an energy-minimising lab model, outside the
 * repo, of the same equations as below).
 *
 * The phenomenon: the normal-field (Rosensweig) instability. A layer of
 * ferrofluid under a field normal to it stays flat below a critical
 * magnetisation and stands up in peaks past it, a capillary wavelength
 * apart, with a jump in height, and hysteretic: turned down, the peaks stay
 * below the field that raised them (Cowley and Rosensweig 1967; Gollwitzer,
 * Rehberg and Richter 2007). In a layer thinner than its peaks the valleys
 * dry out and it breaks into domes and channels (Seric, Afkhami and Kondic
 * 2014).
 *
 * The model, the lab's, in units of the capillary length
 * l_c = sqrt(σ / Δρ g) for heights and distances:
 *
 *   h_t = ∇·(M(h) ∇p),   M = min(h, 1)³   (lubrication flow; time in 3μ l_c / σ)
 *   p   = −∇²h + h − √G S'(h) |k|(√G S(h)) − Π(h)
 *
 *   −∇²h   the surface tension of the ferrofluid against the water over it
 *   +h     gravity: it is the denser liquid
 *   −√G S'|k|√G S   the magnetic normal stress. A bump on a magnetised layer
 *          bends the field so it is stronger on the crest, which pulls the
 *          crest up in proportion to its height times its wavenumber: |k|,
 *          nonlocal, done with an FFT. G is μ0 M² / ((1 + 1/μr) √(Δρ g σ)),
 *          2 at the critical field, where wavelength 2π is the first to go.
 *          S(h) = hs tanh(h / hs) lets the lift stop growing once a peak is a
 *          few l_c tall, which stands for the tip's magnetisation saturating
 *          (without it the small-slope lift has no ceiling and the lab's
 *          peaks ran to 30 l_c).
 *   −Π(h)  the glass's wetting: a precursor film EPS deep and a contact angle,
 *          so a valley dries out without the thickness going negative.
 *
 * How it sits in the plate. The plate's own number a cell (c) is the volume:
 * the layer is h = H0·c + EPS deep, so a cell at full is a layer H0 deep, a
 * dome is a cell past full, and the dry glass between is c = 0 under its
 * precursor film. Each step, round each magnet close enough to raise domes,
 * a square patch of the plate's own cells (no resampling) is gathered into
 * h, stepped, and written back. Nothing in the patch is kept between steps:
 * the plate holds the layer, the patch only steps it. Inside the patch the
 * plate's own keeping of the ferrofluid (separation, Cahn–Hilliard, the
 * maze's flow, the magnet's pull) steps aside by the same window the
 * film's mobility is weighted by, so one physics acts there and not two
 * (fluid.ts, STAND_ASIDE). The relax stays, its ceiling raised to the top
 * glass (FILM_TOP), and so does the flow that carries the layer with the
 * water, at the domes' scale and over: it carries the layer's mean, the
 * film its shape (fluid.ts, carried), so the pool's edge is still fed
 * from its middle and goes out in fingers past the window.
 *
 * The time step is semi-implicit, the lab's: the flux explicit, then the
 * whole change smoothed by 1 / (1 + dt A k⁴), the stiff part of the tension
 * taken implicitly, which is what lets a step be a quarter of a time unit
 * instead of the thousandth an explicit fourth-order flow would need. A is
 * the patch's greatest mobility, as large as the stiff part is: at 1 (the
 * mobility's cap) a pool 0.3 l_c deep, mobility 0.027, rose four times
 * slower than it should, because the smoothing slowed every mode at a
 * dome's scale (k² ≈ 3) along with the stiff ones. Δh comes out
 * of an FFT of a conservative divergence, so its mean is zero and the
 * volume is kept to the float's rounding.
 *
 * Shortcuts, each a PLAN item (§9t):
 *  - S(h) for the magnetisation's saturation on a tall peak; the
 *    small-slope surface energy; no finite-depth factor on the lift; the
 *    water's top taken as flat.
 *  - Π with (9, 3) exponents: the usual (3, 2) reaches far enough that a
 *    layer seven precursors deep dewets with no field at all, which a
 *    half-millimetre layer does not.
 *  - The mobility capped at a thickness of l_c, 3.3 times a full cell (a
 *    dome taller than l_c moves no faster than one that tall), so the
 *    stabiliser's bound (A, at most 1) holds.
 *  - The derivatives are differences on the plate's own cells, and |k| the
 *    difference operator's (√ of the Laplacian's symbol): with the exact
 *    |k| against a difference tension, grid-scale ripples were unstable
 *    past G 3 and the domes set as stripes along the grid. The Laplacian
 *    and the flux are the isotropic 9-point ones (the diagonals at a
 *    quarter of the axes' weight), whose error at a dome's scale does not
 *    depend on direction to second order, where the 5-point one's does.
 *  - Each patch steps its own magnet's field; where two fingers' patches
 *    overlap, each acts on the layer in turn.
 */
import {
  FERRO_CHI,
  FERRO_MS_TESLA,
  MAGNET_BR,
  SPIKE_B_REF,
  SPIKE_PITCH,
  ferroOnsetTesla,
} from './spikes';
import { DISH_GAP_METRES, DISH_METRES } from '../../lib/turntable';

const MU0 = 4e-7 * Math.PI;
const FILM_MS = FERRO_MS_TESLA / MU0;
const TESLA_PER_SHARE = SPIKE_B_REF * MAGNET_BR;
function filmLangevinHost(x: number): number {
  return x < 1e-3 ? x / 3 : 1 / Math.tanh(Math.min(x, 20)) - 1 / x;
}
/** Thin-layer demagnetised EFH1 magnetisation M (A/m) at applied normal field B0 (T), matching labyrinth.ts's mazeLayerM. */
export function filmLayerMagnetisation(b0: number): number {
  const h0 = Math.max(0, b0) / MU0;
  let lo = 0;
  let hi = Math.min(FILM_MS, h0);
  for (let i = 0; i < 60; i++) {
    const m = 0.5 * (lo + hi);
    if (FILM_MS * filmLangevinHost((3 * FERRO_CHI * (h0 - m)) / FILM_MS) > m) lo = m;
    else hi = m;
  }
  return 0.5 * (lo + hi);
}
const FILM_MC = filmLayerMagnetisation(ferroOnsetTesla());
/**
 * Logarithmic lift slope above onset (PLAN 57-10): G = 2 + 0.25 * ln(G_real / 2)
 * where G_real = 2 * (M / Mc)^2 from the real demagnetised EFH1 magnetisation M(B_z).
 * Keeps G in the range resolvable on 384^2 (lambda* >= ~6.8 cells at HAND 99 mT)
 * while preserving the real demagnetisation scale (mu0 * Ms = 44 mT) instead of
 * saturating at 0.78 mT as the un-demagnetised Langevin curve did.
 */
export const FILM_LIFT_LOG = 0.25;
/** Effective lift parameter G at normal field share `bn` (matching WGSL `lift` without tangential stiffening). */
export function filmLiftOf(bn: number): number {
  const mn = filmLayerMagnetisation(Math.abs(bn) * TESLA_PER_SHARE);
  const r = mn / FILM_MC;
  return mn > FILM_MC ? 2 + FILM_LIFT_LOG * Math.log(r * r) : 2 * r * r;
}

/*
  How deep a full cell's layer is, in l_c (standing.ts has why 0.3); the
  plate draws a dome's slope from it (plate.ts).
*/
export const FILM_H0 = 0.3;
export const FILM_FROM = 0.5;
/*
  The plate's ferrofluid packed for the picture (packView) as a share of
  this, so a dome past full reaches the plate: a cell is 16 bits from 0 to
  8, a step of 0.00012, where it was 0 to 1. The lab's tallest domes are
  about 1.6 l_c, 5.2 times full.
*/
export const PHASE_VIEW_TOP = 8;
/*
  The most a cell can hold under the film, as a share of full: the layer
  reaching the top glass. The plate is two glasses 2 mm apart in the middle
  (lib/turntable.ts DISH_GAP_METRES, PLAN 38r), 1.56 l_c, so a column of
  ferrofluid can stand 5.1 times a full cell's depth before it touches the
  glass above (it was 15.6 in the 6 mm gap before: there the lab's tallest
  domes, about 1.6 l_c, were a third of the room; now they reach the glass,
  as a real ferrofluid's peaks in a 2 mm sandwich do, which is 38d's
  labyrinth). phaseRelax caps the plate's cells at this under the film,
  where it caps them at full everywhere else. The cap is not what shapes a
  dome (in the 6 mm gap the lab's tallest were a third of it); it is what keeps the plate's
  own flow, which carries the layer with the water and is only as
  incompressible as its projection makes it, from piling the layer without
  end where it converges, across the window's edge where the flow and the
  film both act in part. Before the cap, with the flow still acting in the
  window, a pool under the Magnet rose past 100 times full in 30 steps and
  the plate went to NaN; it is also what refills a cell the flow's limiter
  takes below empty there, as it does everywhere else.
*/
/** How many full cells' depth fit in `gapMetres` under the standing film (less the 0.03 l_c precursor). */
export function filmTop(gapMetres = DISH_GAP_METRES): number {
  return (gapMetres / DISH_METRES / (SPIKE_PITCH / (2 * Math.PI)) - 0.03) / FILM_H0;
}
export const FILM_TOP = filmTop();

/*
  The noise every real layer has, as a pressure on it, in the film's units
  (Δρ g l_c, a height of l_c): a hundredth, the pressure of 13 µm of
  ferrofluid, which a bench's vibration and the water's convection give a
  real layer many times over (its thermal ripples alone are a few
  nanometres). The instability grows from whatever perturbs the layer, and
  the lab seeded it the same way (a 0.1% whisper of noise on each start).
  Without it the film had nothing to grow from but the grid: a patch
  centred on the magnet, a pool poured round it and a field symmetric about
  it leave the square lattice as the only thing not round, and the domes
  set as a cross of bars along its axes round a square in the middle, at
  every time step tried. Drawn afresh each step (held through its
  substeps) from a hash of the cell and a count of the film's steps, so a
  run is the same every time
  (the seeded runs, `npm run seed`, stay byte for byte).
*/
const NOISE = 0.01;

/** The film's numbers, one buffer per patch. */
const FILM = /* wgsl */ `
struct Film {
  mag: vec4f,             // the patch's magnet (or overlap centre): x, y, height, strength
  at: vec4f,              // the patch's first plate cell (x, y), its size P, log2 P
  grid: vec4f,            // the plate's grid N, l_c a cell, the film's time a substep, H0
  film: vec4f,            // EPS, the wetting's κ, hs, the magnetisation's Langevin scale
  win: vec4f,             // win.x, win.y, the pull's scale (z), the step's count (w)
  size: vec4f,            // magnetRadius (x), 1/(2*(1+CHI0)) tangential stiffening (y), DISH_GAP_FIELD_UV/LC (z), thinOn (w)
  mags: array<vec4f, 3>,  // the other magnets: x, y, height, strength (0 when unused)
};
@group(0) @binding(0) var<uniform> F: Film;
// The field's shape is the magnet's own (spikes.ts, magnetShare), and every
// shader that asks for it says how big the magnet is.
fn magnetRadius() -> f32 { return F.size.x; }
`;

/*
  The field's lift, G, at plate point p: 2 at spikes.ts's onset (Mc, where
  the real demagnetised EFH1 layer reaches Cowley–Rosensweig's critical
  magnetisation), rising with the layer's thin-film demagnetised magnetisation
  M(B_z) from H_in = B_z/μ0 − M and M = Ms L(3χ H_in / Ms) (the same curve
  labyrinth.ts's mazeLayerM and spikes.ts's ferroOnsetTesla solve).

  What was wrong (PLAN 57-10): after PLAN 38k moved the onset to EFH1's real
  4.0 mT (0.033), lift() kept an un-demagnetised Langevin curve scaled to
  SPIKE_ONSET / LIFT_ONSET (0.78 mT), putting Magnet Garden's resting 18.2 mT
  field at x = 23 (L = 0.957, G = 2.824 against the 3.082 ceiling) and its
  kicked 41.9 mT field at G = 2.968 (+5.1% rest→peak, +0.88% across the beat).
  Real EFH1 under thin-layer demagnetisation is only M/Ms = 0.296 at 18.2 mT
  and 0.625 at 41.9 mT, because the opposing −M keeps it unsaturated past
  μ0 Ms = 44 mT.

  Below onset, G = 2 (M / Mc)² exactly. Above onset, the raw Bond ratio
  G_raw = 2 (M / Mc)² reaches 40 at 18 mT, 180 at 42 mT and 378 at 99 mT,
  where the small-slope |k| operator pushes k* = 3G/4 past 384²'s Nyquist
  limit; compressing the excess logarithmically, G = 2 + 0.25 ln(G_raw / 2)
  (FILM_LIFT_LOG), keeps domes resolvable (~6.8 cells at HAND 99 mT) while
  keeping real demagnetisation responsive across the show range (2.75 at
  18.2 mT to 3.12 at 41.9 mT, +13.6% on the kick, 15× main's +0.88%).
  LIFT_ONSET stays exported for ferroDrop.ts's Kelvin pull scale and
  standing.mjs's dispersion check, and tangential stiffening (PLAN 9ad) stays.
*/
export const LIFT_ONSET = 0.18 / 0.035;
const LIFT = /* wgsl */ `
const LIFT_ONSET = ${LIFT_ONSET};
const FILM_MU0 = ${MU0};
const FILM_MS = ${FILM_MS};
const FILM_MC = ${FILM_MC};
const FILM_TESLA_PER_SHARE = ${TESLA_PER_SHARE};
const FILM_LIFT_LOG = ${FILM_LIFT_LOG};
const SAT_FLAT = 0.36;
const SAT_FOCUS = 0.32;
const SAT_WIDTH = 0.80;
fn langevin(x: f32) -> f32 {
  if (x < 0.2) {
    let x2 = x * x;
    return x * (0.33333334 - x2 * (0.022222223 - x2 * 0.0021164022));
  }
  if (x > 15.0) { return 1.0 - 1.0 / x; }
  return 1.0 / tanh(x) - 1.0 / x;
}
// Thin-layer demagnetised EFH1 magnetisation M (A/m) from H_in = B0/μ0 − M,
// matching labyrinth.ts's mazeLayerM (24 bisection steps agree to ~3e-7).
fn filmLayerM(b0: f32) -> f32 {
  if (b0 <= 0.0) { return 0.0; }
  let h0 = b0 / FILM_MU0;
  var lo = 0.0;
  var hi = min(FILM_MS, h0);
  for (var i = 0; i < 24; i++) {
    let m = 0.5 * (lo + hi);
    if (FILM_MS * langevin(${3 * FERRO_CHI} * (h0 - m) / FILM_MS) > m) { lo = m; } else { hi = m; }
  }
  return 0.5 * (lo + hi);
}
fn lift(p: vec2f) -> f32 {
  let bv = magnetsVec(p, F.mag, F.mags);
  let bn = abs(bv.z);
  let bt = length(bv.xy);
  let mn = filmLayerM(bn * FILM_TESLA_PER_SHARE);
  let r = mn / FILM_MC;
  let gBase = select(2.0 * r * r, 2.0 + FILM_LIFT_LOG * log(max(r * r, 1.0)), mn > FILM_MC);
  // Cowley–Rosensweig tangential stiffening (PLAN 9ad): in-plane field raises
  // the threshold where the field leans flat past the rim (weighted by sin²θ).
  let sin2 = (bt * bt) / max(bn * bn + bt * bt, 1e-12);
  let rt = langevin(bt / MAGNET_BS) / langevin(LIFT_ONSET);
  return max(0.0, gBase - 2.0 * F.size.y * sin2 * rt * rt);
}
// The magnet's pull, as a pressure: see filmPressure.
fn kelvin(p: vec2f) -> f32 {
  let x = magnetsShare(p, F.mag, F.mags) / F.film.w;
  if (x < 0.01) { return x * x / 6.0; }
  return x + log((1.0 - exp(-2.0 * x)) / (2.0 * x));
}
fn cellOf(i: vec2i) -> vec2i { return vec2i(F.at.xy) + i; }
fn uvOfCell(q: vec2i) -> vec2f { return (vec2f(q) + 0.5) / F.grid.x; }
fn onPlate(q: vec2i) -> bool { let n = i32(F.grid.x); return q.x >= 0 && q.y >= 0 && q.x < n && q.y < n; }
// How much the film acts here: 1 within win.x cells of the patch's middle, 0
// past win.y, smooth between, and 0 off the plate (nothing flows there).
fn window(i: vec2i) -> f32 {
  if (!onPlate(cellOf(i))) { return 0.0; }
  let r = length(vec2f(i) + 0.5 - 0.5 * F.at.z);
  return 1.0 - smoothstep(F.win.x, F.win.y, r);
}
fn wrap(i: vec2i) -> vec2i { let P = i32(F.at.z); return (i + vec2i(P)) % vec2i(P); }
fn at(i: vec2i) -> u32 { let j = wrap(i); return u32(j.y) * u32(F.at.z) + u32(j.x); }
fn inPatch(id: vec3u) -> bool { return id.x < u32(F.at.z) && id.y < u32(F.at.z); }
// The layer's mobility, h³ capped at a thickness of l_c, weighted by the window.
fn mobility(i: vec2i, h: f32) -> f32 { let c = clamp(h, 0.0, 1.0); return window(i) * c * c * c; }
// Subcritical field focusing on finite-height cones above SAT_FLAT before tip
// saturation at hs (PLAN 9t-3, Friedrichs & Engel 2001): C² at SAT_FLAT so a
// flat pool keeps its exact linear onset G = 2 while risen domes stay standing
// a few per cent below onset and collapse together below the fold.
fn sat(h: f32) -> f32 {
  let base = F.film.z * tanh(h / F.film.z);
  let u = max(h - SAT_FLAT, 0.0);
  if (u <= 0.0) { return base; }
  let q = u / SAT_WIDTH;
  let q4 = q * q * q * q;
  return base + SAT_FOCUS * u * u * u / (1.0 + q4);
}
fn satSlope(h: f32) -> f32 {
  let c = cosh(min(h / F.film.z, 20.0));
  let base = 1.0 / (c * c);
  if (h <= SAT_FLAT) { return base; }
  let u = h - SAT_FLAT;
  let q = u / SAT_WIDTH;
  let q4 = q * q * q * q;
  let d = 1.0 + q4;
  return base + SAT_FOCUS * u * u * (3.0 - q4) / (d * d);
}
`;

/** The kernels. Every one binds the Film at 0. */
export function standingKernels(spikes: string): Record<string, string> {
  const HEAD = `${FILM}${spikes}${LIFT}`;
  const W8 = '@compute @workgroup_size(8, 8)';
  return {
    /*
      The plate's cells into the layer's thickness, and the lift's input for
      the first substep. Off the plate, dry glass.

      The layer takes only the ferrofluid a cell really holds: a share below
      empty is read as empty here, and filmScatter hands the cell its dip back
      untouched. Reported by the sweep of 2027-01-01 (ferropour, three lines
      red on Metal): a ring poured over the magnet gained 0.5% of its
      ferrofluid in the first seconds, 11836.4 cells' worth to 11896.1, where
      the check allows 0.1%. Measured in the lab, the ring alone, 45 steps:
      +0.517% with the layer stepping, 0.000% with only the layer switched off
      and the magnet still on, and by bisection 0 before the haze fix
      (9aa, poured edges sharp), +0.11% after it and +0.52% after the
      flux-limited carry (9aa-2). That carry keeps a sharp edge sharp and pays
      for it with a dip of two to four hundredths below empty beside every
      edge that moves (an unsplit limited scheme in two dimensions is not
      positivity-preserving), balanced to the last digit by the cell next to
      it, so the plate's sum is exact as long as nobody rounds the dip away.
      This kernel did: a dipped cell came in thinner than the precursor film,
      filmApply lifted it to the precursor and counted the lift, and filmTake
      could take that back only from cells inside the round window that hold
      something above the precursor. The patch is square and the window round,
      and a maze's far walls cross the patch's corners, so there (and anywhere
      the window is empty) the lift was paid by nobody: ferrofluid made from
      nothing, every step an edge moved under the magnet.

      Why not the obvious things. Clamping the plate's own share at empty
      after the carry makes the same ferrofluid everywhere, magnet or no
      magnet: the dip is the other half of its neighbour's overshoot. Taking
      the lift back from the whole patch moves ferrofluid in cells the round
      window says are not the layer's to move, and an empty patch still has
      nothing to give. Letting the layer go under the precursor is what the
      precursor is there to stop (the flux goes as the thickness cubed). So the
      dip stays on the plate, where the carry made it and the carry's next
      step pays it back, and the layer never sees it. After: 0.000% in the
      same 45 steps, the lowest share and the fullest as with the layer off
      (-0.025 and 1.032). The dip itself is the carry's to cure (a limit on
      what a cell may give up in a step), an open item in the plan.
    */
    filmGather: `${HEAD}
@group(0) @binding(1) var phase: texture_2d<f32>;
@group(0) @binding(2) var sq: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> h: array<f32>;
@group(0) @binding(4) var<storage, read_write> z: array<vec2f>;
@group(0) @binding(5) var<storage, read_write> gap: array<f32>;
@group(0) @binding(6) var<storage, read_write> sh: array<vec4f>;
${W8} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inPatch(id)) { return; }
  let i = vec2i(id.xy);
  let q = cellOf(i);
  var c = 0.0;
  var g = F.size.z * 0.03;
  if (onPlate(q)) {
    c = max(textureLoad(phase, q, 0).r, 0.0);
    if (F.size.w > 0.5) { g = max(textureLoad(sq, q, 0).r, 0.004) * F.size.z; }
  }
  let gRatio = g / (F.size.z * 0.03);
  let hh = F.grid.w * (c * gRatio) + F.film.x;
  h[at(i)] = hh;
  gap[at(i)] = g;
  // Its mobility, for the first substep's stabiliser (filmSum, filmFft).
  sh[at(i)] = vec4f(0.0, 0.0, mobility(i, hh), 0.0);
  z[at(i)] = vec2f(sqrt(lift(uvOfCell(q))) * sat(hh), 0.0);
}`,

    /*
      One line of the patch through a radix-2 FFT, in workgroup memory: rows
      or columns (T.x), forward or back (T.y, the sign of the exponent; back
      divides by P), and after a forward pass over the columns, the spectrum
      multiplied by what the step asks (T.z): 1, |k|, for the lift; 2,
      1 / (1 + dt A k⁴), the stabiliser, A the patch's greatest mobility
      (filmSum's tot.z). k is the 9-point Laplacian's that
      filmPressure and filmFlux use: k² dx² = (20 − 8 cos θx − 8 cos θy −
      4 cos θx cos θy) / 6, θ = 2π f / P.
    */
    filmFft: `${HEAD}
struct Fft { t: vec4f };
@group(0) @binding(1) var<uniform> T: Fft;
@group(0) @binding(2) var<storage, read_write> z: array<vec2f>;
@group(0) @binding(3) var<storage, read> tot: array<vec4f>;
var<workgroup> line: array<vec2f, 256>;
fn idx(l: u32, i: u32) -> u32 {
  if (T.t.x < 0.5) { return l * u32(F.at.z) + i; }
  return i * u32(F.at.z) + l;
}
fn k2(fx: u32, fy: u32) -> f32 {
  let P = F.at.z;
  let cx = cos(6.28318531 * f32(fx) / P);
  let cy = cos(6.28318531 * f32(fy) / P);
  return (20.0 - 8.0 * cx - 8.0 * cy - 4.0 * cx * cy) / (6.0 * F.grid.y * F.grid.y);
}
@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) t: u32) {
  let P = u32(F.at.z);
  let logP = u32(F.at.w);
  let l = wg.x;
  for (var i = t; i < P; i += 64u) {
    line[reverseBits(i) >> (32u - logP)] = z[idx(l, i)];
  }
  workgroupBarrier();
  for (var s = 1u; s <= logP; s++) {
    let m = 1u << s;
    let half = m >> 1u;
    for (var b = t; b < P / 2u; b += 64u) {
      let k = b % half;
      let i0 = (b / half) * m + k;
      let i1 = i0 + half;
      let a = T.t.y * 6.28318531 * f32(k) / f32(m);
      let w = vec2f(cos(a), sin(a));
      let v = line[i1];
      let wv = vec2f(w.x * v.x - w.y * v.y, w.x * v.y + w.y * v.x);
      let u = line[i0];
      line[i0] = u + wv;
      line[i1] = u - wv;
    }
    workgroupBarrier();
  }
  let scale = select(1.0, 1.0 / f32(P), T.t.y > 0.0);
  for (var i = t; i < P; i += 64u) {
    var v = line[i] * scale;
    if (T.t.z > 0.5) {
      let kk = k2(l, i);
      if (T.t.z < 1.5) { v *= sqrt(kk); } else { v /= 1.0 + F.grid.z * tot[0].z * kk * kk; }
    }
    z[idx(l, i)] = v;
  }
}`,

    /*
      The layer's pressure: tension, gravity, the lift (z.x: |k| of √G S, from
      the FFT), the wetting, and the magnet's pull.

      The pull is the Kelvin force, μ0 M ∇H, on a liquid whose magnetisation
      follows Langevin's curve: a pressure of μ0 ∫ M dH, which is μ0 Ms Hβ
      ln(sinh ξ / ξ) at ξ = H / Hβ, the same ξ the lift is on. In the film's
      units (Δρ g l_c) its scale is the lift's: μ0 Ms² / (Δρ g l_c) is the
      G that full saturation would give, times (1 + 1/μr), and Hβ / Ms is
      1 / (3 χ0), from the curve's slope at nought (standing.ts, CHI0). So
      no new number is chosen here but the liquid's susceptibility.

      Left to the plate's flow (phaseForce, then the advection), the pull
      had nothing in the film to push back against: the pool piled round
      the magnet and set as worms with stepped edges. In the film it meets
      the layer's own weight and tension. For now it is scaled to nothing
      (standing.ts, PULL_SHARE, which has why): on the plate's grid the
      front it drives across the glass sets the domes along the grid.
    */
    filmPressure: `${HEAD}
fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
// The noise every real layer has: see NOISE, below. Uniform in ±½, a
// different draw each cell and step, the same on every run.
fn noise(q: vec2i) -> f32 {
  let k = pcg(u32(q.x) ^ pcg(u32(q.y) ^ pcg(u32(F.win.w))));
  return f32(k >> 8u) * (1.0 / 16777216.0) - 0.5;
}
@group(0) @binding(1) var<storage, read> h: array<f32>;
@group(0) @binding(2) var<storage, read> z: array<vec2f>;
@group(0) @binding(3) var<storage, read> gap: array<f32>;
@group(0) @binding(4) var<storage, read_write> pr: array<f32>;
${W8} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inPatch(id)) { return; }
  let i = vec2i(id.xy);
  let hh = h[at(i)];
  let g = gap[at(i)];
  let dx2 = F.grid.y * F.grid.y;
  let lap = (4.0 * (h[at(i + vec2i(1, 0))] + h[at(i - vec2i(1, 0))] + h[at(i + vec2i(0, 1))] + h[at(i - vec2i(0, 1))])
           + h[at(i + vec2i(1, 1))] + h[at(i - vec2i(1, 1))] + h[at(i + vec2i(1, -1))] + h[at(i - vec2i(1, -1))] - 20.0 * hh) / (6.0 * dx2);
  let r = min(F.film.x / max(hh, 1e-6), 1.25);
  let r3 = r * r * r;
  let wet = F.film.y * (r3 * r3 * r3 - r3);
  // Repulsive upper-wall disjoining pressure from the live cover gap (PLAN 9t-11):
  // zero until a dome reaches within EPS of the top glass, then pushes outward so
  // a press spreads the dome sideways rather than clipping its volume.
  let rt = min(F.film.x / max(g - hh, 1e-4), 1.25);
  let rt3 = rt * rt * rt;
  let wetTop = F.film.y * max(rt3 * rt3 * rt3 - rt3, 0.0);
  let mag = sqrt(lift(uvOfCell(cellOf(i)))) * satSlope(hh) * z[at(i)].x;
  pr[at(i)] = -lap + hh - mag - wet + wetTop - F.win.z * kelvin(uvOfCell(cellOf(i))) + ${NOISE} * noise(cellOf(i));
}`,

    /*
      The flux's divergence, ∇·(M ∇p), face by face so it sums to nothing,
      times the substep: what the stabiliser is then applied to.
    */
    filmFlux: `${HEAD}
@group(0) @binding(1) var<storage, read> h: array<f32>;
@group(0) @binding(2) var<storage, read> pr: array<f32>;
@group(0) @binding(3) var<storage, read_write> z: array<vec2f>;
fn mob(i: vec2i) -> f32 { return mobility(i, h[at(i)]); }
fn face(i: vec2i, e: vec2i) -> f32 {
  return 0.5 * (mob(i) + mob(i + e)) * (pr[at(i + e)] - pr[at(i)]);
}
${W8} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inPatch(id)) { return; }
  let i = vec2i(id.xy);
  let d = (4.0 * (face(i, vec2i(1, 0)) + face(i, vec2i(-1, 0)) + face(i, vec2i(0, 1)) + face(i, vec2i(0, -1)))
         + face(i, vec2i(1, 1)) + face(i, vec2i(-1, -1)) + face(i, vec2i(1, -1)) + face(i, vec2i(-1, 1))) / 6.0;
  z[at(i)] = vec2f(F.grid.z * d / (F.grid.y * F.grid.y), 0.0);
}`,

    /*
      The change taken, and no cell left thinner than the dry glass's
      precursor film (EPS).

      The stabiliser smooths each substep's change over the patch, and a
      smoothed change reaches past where the layer moved: a dome rising
      draws on the valley beside it, and the smoothing spreads that loss
      over the dry glass round it, where the layer's mobility is nothing and
      nothing flows back. Measured, the valleys within 0.12 of the Magnet
      sat at up to half a full cell's depth below nothing (55 cells' worth
      of ferrofluid below empty over the plate), which the plate drew as a
      brown haze over the colour. Borrowing a short cell's shortfall from
      its neighbours made it worse (846): the valleys' middles have no
      neighbour to lend, and the loan fed the domes' edges for the next
      substep to dig deeper. So the error is put back where the smoothing
      took it from, the whole layer: each cell is held at EPS (filmApply),
      the total so made is summed over the patch (filmSum), and taken back
      from every cell in proportion to what it holds above EPS (filmTake).
      Nothing made or lost, and no cell below the precursor. The same sum
      also finds the patch's greatest mobility, for the next substep's
      stabiliser (filmFft).
    */
    filmApply: `${HEAD}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@group(0) @binding(2) var<storage, read> z: array<vec2f>;
@group(0) @binding(3) var<storage, read> gap: array<f32>;
@group(0) @binding(4) var<storage, read_write> sh: array<vec4f>;
${W8} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inPatch(id)) { return; }
  let i = vec2i(id.xy);
  let hn = h[at(i)] + z[at(i)].x;
  let hCeil = max(gap[at(i)] - F.film.x, 2.0 * F.film.x);
  /*
    Off the plate (a patch hanging over its edge, a finger near it) a cell
    holds the precursor and nothing more: the stabiliser's smoothing spreads
    a change a little everywhere, off-plate cells included, and what went
    there filmScatter never wrote back, a little lost each substep. Held
    between EPS and the top glass less EPS, whatever it gained or lost is
    counted and redistributed conservatively on the plate (filmTake).
  */
  let hh = select(F.film.x, clamp(hn, F.film.x, hCeil), onPlate(cellOf(i)));
  h[at(i)] = hh;
  let w = window(i) > 0.0;
  sh[at(i)] = vec4f(hh - hn, select(0.0, max(hh - F.film.x, 0.0), w), mobility(i, hh), select(0.0, max(hCeil - hh, 0.0), w));
}`,
    filmSum: `${HEAD}
@group(0) @binding(1) var<storage, read> sh: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> tot: array<vec4f>;
var<workgroup> part: array<vec4f, 256>;
// Sums of clip, give-room and headroom; the greatest of mobility.
fn join(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.xy + b.xy, max(a.z, b.z), a.w + b.w); }
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_index) t: u32) {
  let n = u32(F.at.z) * u32(F.at.z);
  var a = vec4f(0.0);
  for (var k = t; k < n; k += 256u) { a = join(a, sh[k]); }
  part[t] = a;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { part[t] = join(part[t], part[t + w]); }
    workgroupBarrier();
  }
  if (t == 0u) { tot[0] = part[0]; }
}`,
    filmTake: `${HEAD}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@group(0) @binding(2) var<storage, read> sh: array<vec4f>;
@group(0) @binding(3) var<storage, read> tot: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> z: array<vec2f>;
${W8} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inPatch(id)) { return; }
  let i = vec2i(id.xy);
  let t = tot[0];
  var hh = h[at(i)];
  if (t.x > 0.0 && t.y > 0.0) { hh -= min(t.x / t.y, 1.0) * sh[at(i)].y; }
  else if (t.x < 0.0 && t.w > 0.0) { hh += min(-t.x / t.w, 1.0) * sh[at(i)].w; }
  h[at(i)] = hh;
  z[at(i)] = vec2f(sqrt(lift(uvOfCell(cellOf(i)))) * sat(hh), 0.0);
}`,

    /*
      The layer back into the plate's cells, over the whole plate: the patch's
      cells as their thickness says, every other cell as it was. A cell the
      carry left a little below empty gets that dip back on top (filmGather
      read it as empty and says why), so a layer that did nothing hands back
      exactly what it took and the patch's sum is the layer's own, whatever
      the round window holds.
    */
    filmScatter: `${HEAD}
@group(0) @binding(1) var phase: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> h: array<f32>;
@group(0) @binding(3) var<storage, read> gap: array<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<r32float, write>;
${W8} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = u32(F.grid.x);
  if (id.x >= n || id.y >= n) { return; }
  let q = vec2i(id.xy);
  let i = q - vec2i(F.at.xy);
  var c = textureLoad(phase, q, 0).r;
  let P = i32(F.at.z);
  if (i.x >= 0 && i.y >= 0 && i.x < P && i.y < P) {
    let gRatio = gap[at(i)] / (F.size.z * 0.03);
    c = (h[at(i)] - F.film.x) / (F.grid.w * gRatio) + min(c, 0.0);
  }
  textureStore(dst, q, vec4f(c, 0.0, 0.0, 0.0));
}`,
  };
}

/** The window over the whole plate, for the plate's own passes to step aside by. */
export const STAND_WINDOW = /* wgsl */ `
struct Wins { m: array<vec4f, 4>, n: vec4f };
@group(0) @binding(0) var<uniform> Wn: Wins;
@group(0) @binding(1) var dst: texture_storage_2d<r32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = u32(Wn.n.x);
  if (id.x >= n || id.y >= n) { return; }
  // Each patch's middle (x, y, in cells), and how many there are (n.y); the
  // window's radii in cells (n.z, n.w), the film's own (window()).
  var w = 0.0;
  for (var k = 0; k < 4; k++) {
    if (f32(k) >= Wn.n.y) { break; }
    let r = length(vec2f(id.xy) + 0.5 - Wn.m[k].xy);
    w = max(w, 1.0 - smoothstep(Wn.n.z, Wn.n.w, r));
  }
  textureStore(dst, vec2i(id.xy), vec4f(w, 0.0, 0.0, 0.0));
}`;
