/**
 * The light through a shaken dish's standing waves (PLAN 48f, 48f-11): what
 * the plate draws of the Faraday field the solver steps (gpu/faraday.ts).
 *
 * What the projector sees. The lens is focused on the dye, under the water;
 * the surface is the depth D above it and bent into a lattice of waves. A
 * ray leaving a point of the dye is seen moved by −D′ ∇η, where
 * D′ = D (1 − 1/n) is the depth seen through the water: small waves brighten
 * troughs (∇²η > 0) and dim crests (∇²η < 0), to first order 1 + D′ ∇²η.
 *
 * Why a forward ray-map splat and not det(I + D′ H) in place. The previous
 * version drew clamp(det(I + D′ H), 0, 4) locally: whenever the waves were
 * steep enough to fold the map (det below nought), it zeroed the light and
 * painted a dark band across the fold, while the positive side kept extra
 * brightness to compensate (PLAN 48f-11). A real caustic is the sum of every
 * sheet of rays that lands at a point on the wall, brighter rather than dark.
 * It also is not 1 / det(I − D′ H) evaluated at the source: that one puts
 * the light at the wrong point and raises the mean above one (the lab,
 * 90 Hz at 1.4 g, 2026-11-21).
 *
 * Instead, `FARADAY_CAUSTIC_WGSL` (run by gpu/faradayCaustic.ts at the
 * Faraday grid's own n × n resolution, before the display pass) traces each
 * cell's ray forward to w = (i, j) − (lens / dx) ∇η and deposits its flux
 * `kept` (attenuated only by the projection lens's real aperture limit
 * PROJECTOR_NA = DROP_NA) with a separable quadratic B-spline stretched by the
 * local forward-map Jacobian I − lens H (clamped to [1.0, 2.5]). Stretching on
 * diverging crests prevents cell-scale gaps and lattice ripple, while
 * converging and folded regions stay at width 1.0 and pile up as bright
 * caustics. Integer atomicAdd into a u32 buffer keeps the sum across
 * overlapping sheets order-independent and bit-exact, with non-center taps
 * clamped-rounded and the center cell taking the residual so every cell
 * deposits literally round(kept * FARADAY_CAUSTIC_SCALE) counts: exact flux
 * conservation with zero rounding drift. The display shader then reads that
 * buffer bilinearly in binding 25 (no new storage buffer slot, which is at
 * its 8/8 limit per 48c-4), and `faraday.eta` stays untouched for
 * plateSurface.ts and glow.ts.
 *
 * Which instant. The surface swings, η = u cos(Ωt/2), at 5 to 75 Hz:
 * faster than a frame, so the solver freezes it at one strobe phase (eta)
 * and Rock (PLAN 48f-6) slips that strobe by up to 2 Hz.
 *
 * Strength (U.faraday, 1 at real water): the lens's throw, how far past the
 * dye the projector's focus sits, so the same waves bend the wall's light
 * more. The liquid is not touched, and light is still only moved, never made.
 *
 * In linear light, like the lamp: the plate's colour is display-encoded at
 * this point (the soap film beside it encodes its own the same way), so the
 * gain goes on through the curve's 2.2.
 */
import { FARADAY_DEPTH, FARADAY_INDEX } from '../../lib/faraday';
import { PLATE_METRES } from '../fluid/constants';
import { PROJECTOR_NA } from './caustic';

const LENS = FARADAY_DEPTH * (1 - 1 / FARADAY_INDEX);
/** Fixed-point counts per unit of lamp light (2^14: exact for a flat cell's 3×3 B-spline, ~6e-5 step, 262,000× headroom before u32 overflow). */
export const FARADAY_CAUSTIC_SCALE = 16384;

export const FARADAY_CAUSTIC_WGSL = /* wgsl */ `
/* n, lens (m), dx (m), unused. */
@group(0) @binding(0) var<uniform> F: vec4f;
/* The standing wave's surface eta (m), n × n periodic over the plate (gpu/faraday.ts). */
@group(0) @binding(1) var<storage, read> faradayEta: array<f32>;
/* Fixed-point lamp light per cell (FARADAY_CAUSTIC_SCALE = 1.0), cleared before dispatch. */
@group(0) @binding(2) var<storage, read_write> causticOut: array<atomic<u32>>;

const FARADAY_TILT: f32 = ${FARADAY_INDEX - 1};
const FARADAY_NA: f32 = ${PROJECTOR_NA};
const FARADAY_SCALE: f32 = ${FARADAY_CAUSTIC_SCALE}.0;

fn faradayWrap(i: i32, j: i32, n: i32) -> u32 {
  return u32(((j % n) + n) % n) * u32(n) + u32(((i % n) + n) % n);
}

fn faradayEtaAt(i: i32, j: i32, n: i32) -> f32 {
  return faradayEta[faradayWrap(i, j, n)];
}

/* Quadratic B-spline (support [-1.5, 1.5], integral 1, C1). */
fn faradayB2(x: f32) -> f32 {
  let a = abs(x);
  if (a < 0.5) { return 0.75 - a * a; }
  if (a < 1.5) { let t = 1.5 - a; return 0.5 * t * t; }
  return 0.0;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let n = i32(F.x);
  if (i32(gid.x) >= n || i32(gid.y) >= n) { return; }
  let i = i32(gid.x);
  let j = i32(gid.y);
  let lens = F.y;
  let dx = F.z;
  let c = faradayEtaAt(i, j, n);
  let e = faradayEtaAt(i + 1, j, n);
  let w = faradayEtaAt(i - 1, j, n);
  let s = faradayEtaAt(i, j + 1, n);
  let q = faradayEtaAt(i, j - 1, n);
  let xy = faradayEtaAt(i + 1, j + 1, n) - faradayEtaAt(i + 1, j - 1, n) - faradayEtaAt(i - 1, j + 1, n) + faradayEtaAt(i - 1, j - 1, n);
  let gx = (e - w) / (2.0 * dx);
  let gy = (s - q) / (2.0 * dx);
  let hxx = (e - 2.0 * c + w) / (dx * dx);
  let hyy = (s - 2.0 * c + q) / (dx * dx);
  let hxy = xy / (4.0 * dx * dx);

  let tilt = FARADAY_TILT * sqrt(gx * gx + gy * gy);
  let kept = 1.0 - smoothstep(0.6 * FARADAY_NA, FARADAY_NA, tilt);
  let flux = u32(round(kept * FARADAY_SCALE));
  if (flux == 0u) { return; }

  let lc = lens / dx;
  let wx = f32(i) - lc * gx;
  let wy = f32(j) - lc * gy;
  let jxx = 1.0 - lens * hxx;
  let jyy = 1.0 - lens * hyy;
  let jxy = -lens * hxy;
  let sx = clamp(sqrt(jxx * jxx + jxy * jxy), 1.0, 2.5);
  let sy = clamp(sqrt(jxy * jxy + jyy * jyy), 1.0, 2.5);
  let rx = min(4, i32(ceil(1.5 * sx)));
  let ry = min(4, i32(ceil(1.5 * sy)));
  let cx = i32(round(wx));
  let cy = i32(round(wy));

  var sumX = 0.0;
  for (var di = -rx; di <= rx; di++) { sumX += faradayB2((f32(cx + di) - wx) / sx); }
  var sumY = 0.0;
  for (var dj = -ry; dj <= ry; dj++) { sumY += faradayB2((f32(cy + dj) - wy) / sy); }
  if (sumX <= 0.0 || sumY <= 0.0) { return; }

  let invSum = 1.0 / (sumX * sumY);
  var used = 0u;
  for (var dj = -ry; dj <= ry; dj++) {
    let wyv = faradayB2((f32(cy + dj) - wy) / sy);
    if (wyv <= 0.0) { continue; }
    for (var di = -rx; di <= rx; di++) {
      if (di == 0 && dj == 0) { continue; }
      let wxv = faradayB2((f32(cx + di) - wx) / sx);
      if (wxv <= 0.0) { continue; }
      var v = u32(round(f32(flux) * (wxv * wyv * invSum)));
      if (used + v > flux) { v = flux - used; }
      used += v;
      if (v > 0u) { atomicAdd(&causticOut[faradayWrap(cx + di, cy + dj, n)], v); }
    }
  }
  let center = flux - used;
  if (center > 0u) { atomicAdd(&causticOut[faradayWrap(cx, cy, n)], center); }
}
`;

export const FARADAY_PLATE_WGSL = /* wgsl */ `
/* The caustic light summed from the standing wave's forward ray map (gpu/faradayCaustic.ts), fixed-point u32, n × n over the plate; a 4-word stand-in while there is no shaker. The display's seventh storage buffer in its fragment stage, of the eight every device gives without asking (gpu/device.ts asks for no more): an eighth fits, a ninth needs the limit raised. */
@group(0) @binding(25) var<storage, read> faradayH: array<u32>;

const FARADAY_LENS: f32 = ${LENS};
const FARADAY_PLATE: f32 = ${PLATE_METRES};
const FARADAY_TILT: f32 = ${FARADAY_INDEX - 1};
const FARADAY_CAUSTIC_INV: f32 = ${1 / FARADAY_CAUSTIC_SCALE};

fn faradayAt(i: i32, j: i32, n: i32) -> f32 {
  return f32(faradayH[u32(((j % n) + n) % n) * u32(n) + u32(((i % n) + n) % n)]) * FARADAY_CAUSTIC_INV;
}

/* The lamp's light through the surface at the plate's uv: 1 where the water is still. */
fn faradayLight(fuv: vec2f) -> f32 {
  let n = i32(round(sqrt(f32(arrayLength(&faradayH)))));
  if (n < 4) { return 1.0; }
  let p = fuv * f32(n) - 0.5;
  let b = vec2i(floor(p));
  let f = p - floor(p);
  let v00 = faradayAt(b.x, b.y, n);
  let v10 = faradayAt(b.x + 1, b.y, n);
  let v01 = faradayAt(b.x, b.y + 1, n);
  let v11 = faradayAt(b.x + 1, b.y + 1, n);
  return mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y);
}

fn faradayOver(c: vec3f, fuv: vec2f) -> vec3f {
  return c * pow(faradayLight(fuv), 1.0 / 2.2);
}
`;
