/**
 * Smoke rings in three dimensions: a vortex-filament model (PLAN 56-1b).
 *
 * A smoke ring is a closed line of spin. Cut through by the plate it is the
 * vortex pair the Rings tool lays (lib/vortexPair.ts), but a pair on a plate
 * can only be bent and drawn thin, never spun up: in two dimensions the peak
 * spin can only fall (which is why the two-dimensional equations are proved
 * smooth, Ladyzhenskaya 1969). In three a ring can be stretched, and a
 * stretched core thins and spins faster, as a skater's arms pulled in do.
 * Two rings fired head on are the classic case: each grows as it nears the
 * other (each one's flow pushes the other's core outward), their cores are
 * drawn long and thin, and the spin in them climbs until the cores touch
 * (Lim and Nickels 1992; Kerr's numerical studies since). Viscosity races
 * the stretching: in thick enough liquid the cores widen faster than they
 * are drawn out and the spin falls instead. That race is the Vortex Rings
 * look's Edge dial, and it is the whole of what this module is for.
 *
 * The model is the textbook one, with the red team's fixes from the preview
 * (12-05) kept, each measured there and again in `npm run vortexrings`:
 *
 *  - Each ring is a closed polyline of points carrying a circulation Γ. Every
 *    point moves with the velocity all the rings induce on it, by
 *    Biot–Savart, the law that turns a line of spin into flow, summed over
 *    straight segments.
 *  - The core is a Gaussian, the shape viscosity gives any core (spin ∝
 *    e^(−r²/a²)), and the singular kernel is smoothed over δ = 0.643a
 *    (Rosenhead–Moore's form). For a thin ring that reproduces Saffman's
 *    speed for a Gaussian core, U = Γ/(4πR)(ln(8R/a) − 0.558). The 0.472a of
 *    the first plan is the uniform core's (Kelvin's −1/4); the core viscosity
 *    makes is the Gaussian one, so the check holds the ring to Saffman's law.
 *  - δ never falls below half the current point spacing: a ring drawn out
 *    has points further apart, and a kernel narrower than the spacing lets
 *    each point see its neighbours as separate spikes, which kinks the line
 *    and lets a kink pierce the other ring long before the cores touch.
 *  - Stretching keeps each core's volume, a²L constant over the ring's length
 *    L; viscosity widens it as the heat equation widens a Gaussian, a² gains
 *    4νΔt a step. The peak spin in a core is Γ/(πa²), so the spin a ring
 *    shows, relative to its start, is (Γ/Γ₀)(a₀²/a²).
 *  - A fourth-difference filter (μ 0.01) takes out point-to-point noise
 *    (a wave two spacings long loses 16% a step) and barely touches the
 *    ring's real waves (a wave ten spacings long loses 0.15%).
 *  - The ring is re-laid at even spacing whenever it has grown past its
 *    points: spacing never over the core radius a, and never more than
 *    MAX_POINTS a ring (the cost is the square of the points).
 *  - The rings step by the midpoint rule (second order). Dye riding the flow
 *    steps by the fourth-order rule with the rings held at mid-step: it
 *    circles the core many times a second, and a first-order (Euler) step
 *    flings it outward, which no real dye does.
 *
 * The line model cannot cut and re-join: once the cores are within two core
 * radii (gap < 2a) they overlap and the real flow cancels the spin between
 * them and reconnects the lines, which this model does not hold. The layer
 * that draws the rings (sim/vortexRingsLayer.ts) stops trusting the
 * filaments there and lets the rings fade.
 *
 * Everything is in the model's own units: the starting ring radius is 1,
 * the time unit is whatever Γ = 1 makes it. Plain arrays and no imports, so
 * the check runs it in node as the app does.
 */

import { hypot, hypot3 } from './hypot.ts';

const TAU = Math.PI * 2;
/** The most points a ring is ever re-laid at. */
export const MAX_POINTS = 220;
/** Rosenhead–Moore's δ for a Gaussian core, as a share of a: (0.643)² = 0.4134. */
const DELTA2 = 0.4134;
/** The fourth-difference filter's strength. */
const FILTER = 0.01;

export interface Ring {
  /** Points, x y z interleaved. */
  p: Float64Array;
  /** How many points. */
  n: number;
  /** The core radius squared. */
  a2: number;
  /** The ring's length the last step, for the stretch. */
  L: number;
  /** Which way it was fired: −1 from the near side, +1 from the far, 0 a lone ring. */
  s: number;
}

export interface Rings {
  rings: Ring[];
  /** Each ring's circulation now (the layer lets it fade after the cores meet). */
  G: number;
  /** And at the start, for the spin shown. */
  G0: number;
  /** The model time. */
  t: number;
  /** The starting point spacing, which a re-lay never exceeds. */
  ds: number;
  /** The starting core radius. */
  a0: number;
}

export interface RingsSetup {
  /** Points a ring at the start. */
  N: number;
  /** Circulation. */
  G: number;
  /** Starting core radius (the ring's radius is 1). */
  a0: number;
  /** Half the distance between the two rings' planes; ignored for one ring. */
  d: number;
  /** Each ring tipped by this many radians about the x axis, opposite ways, so they meet off axis. */
  tilt: number;
  /** One ring alone (the check's lone ring) or two head on. */
  count?: 1 | 2;
  /** A seed for the small waves laid on each ring (real rings are never perfect circles). */
  seed?: number;
}

/** Saffman's speed for a thin ring with a Gaussian core: U = Γ/(4πR)(ln(8R/a) − 0.558). */
export function saffmanSpeed(G: number, R: number, a: number): number {
  return (G / (4 * Math.PI * R)) * (Math.log((8 * R) / a) - 0.558);
}

/**
 * Lay the rings. Two head on sit at z = ∓d, each in its own plane, turning
 * so that each travels toward the other; a lone ring sits at z = 0 and
 * travels toward +z. Each carries a few tiny waves (0.4%, 0.3%, 0.2% of the
 * radius at 5, 7 and 11 to the round): a perfect circle never meets a
 * perfect circle in a real tank, and the waves are what the stretching
 * grows, as it does in a real collision.
 */
export function makeRings(o: RingsSetup): Rings {
  const rings: Ring[] = [];
  let seed = o.seed ?? 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const sides = o.count === 1 ? [0] : [-1, 1];
  for (const s of sides) {
    const N = o.N, p = new Float64Array(N * 3), t = -s * o.tilt;
    const ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU];
    for (let k = 0; k < N; k++) {
      const th = ((TAU * k) / N) * (s < 0 || s === 0 ? 1 : -1);
      const w = 1 + 0.004 * Math.sin(5 * th + ph[0]) + 0.003 * Math.sin(7 * th + ph[1]) + 0.002 * Math.sin(11 * th + ph[2]);
      const x = Math.cos(th) * w, y = Math.sin(th) * w;
      p[k * 3] = x;
      p[k * 3 + 1] = y * Math.cos(t);
      p[k * 3 + 2] = y * Math.sin(t) + s * o.d;
    }
    const r: Ring = { p, n: N, a2: o.a0 * o.a0, L: 0, s };
    r.L = ringLength(r);
    rings.push(r);
  }
  return { rings, G: o.G, G0: o.G, t: 0, ds: TAU / o.N, a0: o.a0 };
}

export function ringLength(r: Ring): number {
  let L = 0;
  const p = r.p, n = r.n;
  for (let j = 0; j < n; j++) {
    const k = j + 1 === n ? 0 : j + 1;
    L += hypot3(p[k * 3] - p[j * 3], p[k * 3 + 1] - p[j * 3 + 1], p[k * 3 + 2] - p[j * 3 + 2]);
  }
  return L;
}

/*
  The segments every evaluation sums over, gathered once per evaluation
  rather than once per point asked about: each segment's middle, its vector
  and its ring's smoothing δ². With 2 × 220 points that is 440 segments, and
  the field at 440 filament points plus the dye is the cost of a step.
*/
interface Segs { mx: Float64Array; my: Float64Array; mz: Float64Array; dx: Float64Array; dy: Float64Array; dz: Float64Array; d2: Float64Array; m: number }

function gather(st: Rings, segs?: Segs): Segs {
  let m = 0;
  for (const r of st.rings) m += r.n;
  const s: Segs = segs && segs.mx.length >= m ? segs : {
    mx: new Float64Array(m), my: new Float64Array(m), mz: new Float64Array(m),
    dx: new Float64Array(m), dy: new Float64Array(m), dz: new Float64Array(m), d2: new Float64Array(m), m,
  };
  s.m = m;
  let i = 0;
  for (const r of st.rings) {
    const p = r.p, n = r.n, sp = ringLength(r) / n;
    // (0.643 a)², never below half the current point spacing.
    const d2 = Math.max(DELTA2 * r.a2, 0.25 * sp * sp);
    for (let j = 0; j < n; j++, i++) {
      const k = j + 1 === n ? 0 : j + 1;
      const ax = p[j * 3], ay = p[j * 3 + 1], az = p[j * 3 + 2], bx = p[k * 3], by = p[k * 3 + 1], bz = p[k * 3 + 2];
      s.mx[i] = (ax + bx) * 0.5; s.my[i] = (ay + by) * 0.5; s.mz[i] = (az + bz) * 0.5;
      s.dx[i] = bx - ax; s.dy[i] = by - ay; s.dz[i] = bz - az;
      s.d2[i] = d2;
    }
  }
  return s;
}

/** The velocity the rings induce at each point of `pos` (x y z interleaved), into `out`. */
function fieldFrom(s: Segs, G: number, pos: Float64Array, out: Float64Array): void {
  const c = G / (4 * Math.PI), m = s.m;
  const { mx, my, mz, dx, dy, dz, d2 } = s;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let u = 0, v = 0, w = 0;
    for (let j = 0; j < m; j++) {
      const rx = x - mx[j], ry = y - my[j], rz = z - mz[j];
      const r2 = rx * rx + ry * ry + rz * rz + d2[j];
      const f = 1 / (r2 * Math.sqrt(r2));
      u += (dy[j] * rz - dz[j] * ry) * f;
      v += (dz[j] * rx - dx[j] * rz) * f;
      w += (dx[j] * ry - dy[j] * rx) * f;
    }
    out[i] = u * c; out[i + 1] = v * c; out[i + 2] = w * c;
  }
}

/** The velocity the rings induce at points `pos`, for a caller that wants the flow somewhere (the plate's slice). */
export function ringsField(st: Rings, pos: Float64Array, out: Float64Array): void {
  fieldFrom(gather(st), st.G, pos, out);
}

/** Re-lay a ring at even spacing once it has outgrown its points (spacing ≤ min(start, a), at most MAX_POINTS). */
function relay(r: Ring, ds: number): void {
  const p = r.p, n = r.n, cum = new Float64Array(n + 1);
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    cum[j + 1] = cum[j] + hypot3(p[k * 3] - p[j * 3], p[k * 3 + 1] - p[j * 3 + 1], p[k * 3 + 2] - p[j * 3 + 2]);
  }
  const L = cum[n];
  const M = Math.min(MAX_POINTS, Math.max(n, Math.ceil(L / Math.min(ds, Math.sqrt(r.a2)))));
  if (M === n) return;
  const q = new Float64Array(M * 3);
  let j = 0;
  for (let m = 0; m < M; m++) {
    const s = (L * m) / M;
    while (cum[j + 1] < s) j++;
    const k = (j + 1) % n, f = (s - cum[j]) / Math.max(1e-12, cum[j + 1] - cum[j]);
    for (let c = 0; c < 3; c++) q[m * 3 + c] = p[j * 3 + c] + (p[k * 3 + c] - p[j * 3 + c]) * f;
  }
  r.p = q;
  r.n = M;
}

function smooth(r: Ring, mu: number): void {
  const p = r.p, n = r.n, q = p.slice();
  for (let j = 0; j < n; j++) {
    const a = (j - 2 + n) % n, b = (j - 1 + n) % n, c = (j + 1) % n, d = (j + 2) % n;
    for (let k = 0; k < 3; k++) p[j * 3 + k] = q[j * 3 + k] - mu * (q[a * 3 + k] - 4 * q[b * 3 + k] + 6 * q[j * 3 + k] - 4 * q[c * 3 + k] + q[d * 3 + k]);
  }
}

/** Scratch kept between steps so a frame allocates nothing it need not. */
const scratch: { segs?: Segs } = {};

/**
 * One step of dt in model time: the filaments by the midpoint rule, the dye
 * (x y z interleaved, may be null) by the fourth-order rule with the rings
 * at mid-step, then each core's stretch and viscous widening at viscosity
 * nu, the filter and the re-lay.
 */
export function stepRings(st: Rings, dt: number, nu: number, dye: Float64Array | null): void {
  const rs = st.rings;
  const keep = rs.map(r => r.p.slice());
  const v0 = rs.map(r => new Float64Array(r.p.length));
  let segs = gather(st, scratch.segs);
  rs.forEach((r, i) => fieldFrom(segs, st.G, r.p, v0[i]));
  rs.forEach((r, i) => { const p = r.p, k = keep[i], v = v0[i]; for (let j = 0; j < p.length; j++) p[j] = k[j] + 0.5 * dt * v[j]; });
  segs = gather(st, segs);
  scratch.segs = segs;
  const vm = rs.map(r => new Float64Array(r.p.length));
  rs.forEach((r, i) => fieldFrom(segs, st.G, r.p, vm[i]));
  if (dye && dye.length) {
    const m = dye.length, k1 = new Float64Array(m), k2 = new Float64Array(m), k3 = new Float64Array(m), k4 = new Float64Array(m), q = new Float64Array(m);
    fieldFrom(segs, st.G, dye, k1);
    for (let j = 0; j < m; j++) q[j] = dye[j] + 0.5 * dt * k1[j];
    fieldFrom(segs, st.G, q, k2);
    for (let j = 0; j < m; j++) q[j] = dye[j] + 0.5 * dt * k2[j];
    fieldFrom(segs, st.G, q, k3);
    for (let j = 0; j < m; j++) q[j] = dye[j] + dt * k3[j];
    fieldFrom(segs, st.G, q, k4);
    for (let j = 0; j < m; j++) dye[j] += (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
  }
  rs.forEach((r, i) => { const p = r.p, k = keep[i], v = vm[i]; for (let j = 0; j < p.length; j++) p[j] = k[j] + dt * v[j]; });
  for (const r of rs) {
    smooth(r, FILTER);
    const L = ringLength(r);
    r.a2 = r.a2 * (r.L / L) + 4 * nu * dt;
    relay(r, st.ds);
    r.L = ringLength(r);
  }
  st.t += dt;
}

/** The nearest two points of the two rings come (0 for a lone ring's nothing to meet: Infinity). */
export function ringsGap(st: Rings): number {
  if (st.rings.length < 2) return Infinity;
  const [A, B] = st.rings;
  let m = Infinity;
  for (let i = 0; i < A.n; i++) {
    const x = A.p[i * 3], y = A.p[i * 3 + 1], z = A.p[i * 3 + 2];
    for (let j = 0; j < B.n; j++) {
      const d = (x - B.p[j * 3]) ** 2 + (y - B.p[j * 3 + 1]) ** 2 + (z - B.p[j * 3 + 2]) ** 2;
      if (d < m) m = d;
    }
  }
  return Math.sqrt(m);
}

/** A ring's mean radius about its own axis (the axis is z). */
export function ringRadius(r: Ring): number {
  let cx = 0, cy = 0;
  for (let j = 0; j < r.n; j++) { cx += r.p[j * 3]; cy += r.p[j * 3 + 1]; }
  cx /= r.n; cy /= r.n;
  let R = 0;
  for (let j = 0; j < r.n; j++) R += hypot(r.p[j * 3] - cx, r.p[j * 3 + 1] - cy);
  return R / r.n;
}

/** Where a ring's middle is along the axis. */
export function ringCentreZ(r: Ring): number {
  let z = 0;
  for (let j = 0; j < r.n; j++) z += r.p[j * 3 + 2];
  return z / r.n;
}

/** The spin at a ring's core relative to the start: Γ/(πa²) over Γ₀/(πa₀²). */
export function ringSpin(st: Rings, r: Ring): number {
  return ((st.G / st.G0) * st.a0 * st.a0) / r.a2;
}

/**
 * Dye laid round each ring's core at the start: `per` grains a ring, each a
 * random way round the core at 0.3a to 2a from the line (the slug of dyed
 * liquid a nozzle pushes out rolls up into the core this way). Returns the
 * grains (x y z interleaved) and which ring each was laid round.
 */
export function seedRingDye(st: Rings, per: number, seed = 11): { pos: Float64Array; ring: Uint8Array } {
  const pos = new Float64Array(per * st.rings.length * 3), ring = new Uint8Array(per * st.rings.length);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  st.rings.forEach((R, ri) => {
    const p = R.p;
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < R.n; j++) { cx += p[j * 3]; cy += p[j * 3 + 1]; cz += p[j * 3 + 2]; }
    cx /= R.n; cy /= R.n; cz /= R.n;
    for (let m = 0; m < per; m++) {
      const k = (r() * R.n) | 0, k1 = (k + 1) % R.n;
      let tx = p[k1 * 3] - p[k * 3], ty = p[k1 * 3 + 1] - p[k * 3 + 1], tz = p[k1 * 3 + 2] - p[k * 3 + 2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let nx = p[k * 3] - cx, ny = p[k * 3 + 1] - cy, nz = p[k * 3 + 2] - cz;
      const dn = nx * tx + ny * ty + nz * tz;
      nx -= dn * tx; ny -= dn * ty; nz -= dn * tz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const rho = Math.sqrt(R.a2) * (0.3 + 1.7 * r()), ph = r() * TAU;
      const i = (ri * per + m) * 3;
      pos[i] = p[k * 3] + rho * (Math.cos(ph) * nx + Math.sin(ph) * bx);
      pos[i + 1] = p[k * 3 + 1] + rho * (Math.cos(ph) * ny + Math.sin(ph) * by);
      pos[i + 2] = p[k * 3 + 2] + rho * (Math.cos(ph) * nz + Math.sin(ph) * bz);
      ring[ri * per + m] = ri;
    }
  });
  return { pos, ring };
}
