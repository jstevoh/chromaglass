/**
 * What lands on the plate, laid down on the GPU (docs/webgpu-plan.md, P2).
 *
 * Until now everything poured — a brush, a drop, a beat, a preset's opening
 * spray — was painted into three 192² CPU arrays and uploaded once a step.
 * That costs a megabyte across the bus per step, the arrays have to be wiped
 * afterwards, and a pour is stuck at the logical grid however fine the
 * simulation is.
 *
 * Here the same pours are *records*: a few floats each, read by one dispatch
 * that writes the delta fields at full resolution. The solver's own delta
 * passes are unchanged — they read the same three textures either way, which
 * is what lets `npm run parity` pour the same drop through both paths and
 * compare.
 *
 * Geometry stays in logical cells (0..L), so every radius tuned over the
 * years still means what it meant.
 */

import { DYE_ABSORBANCE_WGSL } from '../../lib/dye';
import { VIDEO_LUMA, VIDEO_KEY, VIDEO_DYE, VIDEO_CHANGE, VIDEO_GRAD2, VIDEO_FLOW } from '../../lib/videoFlow';

/** A literal WGSL reads as an f32 whatever the number. */
const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : `${x}`);

const SPLAT_STRUCT = /* wgsl */ `
struct Splat {
  // x, y and radius in logical cells; w is the kind: 0 disc, 1 line.
  a: vec4f,
  // What it deposits: the dye's absorbance (lib/dye.ts) × amount in rgb, density in a.
  b: vec4f,
  // vx, vy, temperature, and the change in the plate gap.
  c: vec4f,
  // The dye multiplier at the centre (1 leaves it alone), the falloff
  // (0 flat, 1 linear, 2 squared, 3 gaussian, 4 plate), and a line's far end.
  d: vec4f,
};

struct SplatArgs {
  count: u32,
  n: f32,              // physical grid
  l: f32,              // logical grid the radii are in
  scale: f32,          // dt / (1/60) for frame-rate-independent videoFlow (38v-8)
  angle: f32,          // dish turn in radians, for videoFlow (37x-12e-j)
  cosA: f32,
  sinA: f32,
  _pad: f32,
};
@group(0) @binding(0) var<uniform> A: SplatArgs;

/** How much of a splat lands at distance d from its middle. */
fn falloff(mode: f32, d: f32, r: f32) -> f32 {
  if (d > r) { return 0.0; }
  if (mode < 0.5) { return 1.0; }                      // flat
  let t = 1.0 - d / max(r, 0.0001);
  if (mode < 1.5) { return t; }                        // linear
  if (mode < 2.5) { return t * t; }                    // squared
  if (mode > 3.5) {                                    // plate: a clamped glass's deflection
    let q = 1.0 - (d * d) / max(r * r, 0.0001);
    return q * q;
  }
  let s = max(r * 0.5, 0.0001);                        // gaussian, as splatBlob
  return exp(-(d * d) / (2.0 * s * s));
}

/** Distance from p to a splat's shape, in logical cells. */
fn splatDist(s: Splat, p: vec2f) -> f32 {
  if (s.a.w < 0.5) { return length(p - s.a.xy); }
  let e = s.d.zw - s.a.xy;                             // the line, middle to far end
  let t = clamp(dot(p - s.a.xy, e) / max(dot(e, e), 0.0001), 0.0, 1.0);
  return length(p - (s.a.xy + e * t));
}
`;

const W = '@compute @workgroup_size(8, 8)';

/**
 * A lift's spokes at a point of the solver's grid (PLAN 18a-15): lib/squish.ts's
 * `liftShare`, with `onSpoke` and `spokeProp`, in WGSL, the hashes in u32 (JS's
 * `>>> 0` of an exact double is the same wrap; smoothstep over 0..1 is its
 * `smooth`). What was owed: the lift laid its opening on the 192² grid and the
 * bilinear carried it to the solver as facets, the press's fault 18a-14
 * mended. Why every edge of a spoke is eased is liftShare's. `npm run gridlay`
 * holds this against liftShare at every solver cell.
 */
const SPOKE_LIFT = /* wgsl */ `
fn spokeLift(s: Splat, p: vec2f) -> f32 {
  let o = p - s.a.xy;
  let dist = length(o);
  let reach = s.a.z;
  let radius = s.d.z;
  if (dist >= reach || dist < 0.0001) { return 0.0; }
  let n = s.b.x;
  let ph = s.b.y;
  let seed = u32(s.b.z) | (u32(s.b.w) << 16u);
  let tau = 6.283185307179586;
  let theta = atan2(o.y, o.x);
  let warped = theta + 0.35 * cos((floor(n * 0.5) + 1.0) * theta + ph * 1.7) / n * tau;
  let k = floor((n * warped + ph) / tau + 0.5);
  let spoke = u32(((k % n) + n) % n);
  let h = (spoke + 1u) * 2654435761u + seed;
  let w = 0.5 + f32(h & 255u) / 255.0 * 0.9;
  let len = 0.45 + f32((h >> 8u) & 255u) / 255.0 * 0.6;
  let strength = 0.25 + f32((h >> 16u) & 255u) / 255.0 * 0.75;
  let ang = clamp((cos(n * warped + ph) - (1.0 - w * 0.85)) / (w * 0.85), -1.0, 1.0);
  if (ang <= 0.0) { return 0.0; }
  let inner = radius * (1.0 - len);
  let along = clamp((dist - inner) / max(1.0, radius - inner), 0.0, 1.0);
  let ends = smoothstep(0.0, 1.0, dist - inner) * smoothstep(0.0, 1.0, reach - dist);
  return smoothstep(0.0, 1.0, ang) * strength * (0.35 + 0.65 * smoothstep(0.0, 1.0, along)) * ends;
}

/** What of a record lands at p: its falloff, or a lift's spokes. */
fn splatWeight(s: Splat, p: vec2f) -> f32 {
  if (s.d.y > 4.5) { return spokeLift(s, p); }
  return falloff(s.d.y, splatDist(s, p), s.a.z);
}
`;

export const SPLAT_KERNELS: Record<string, string> = {
  /**
   * Every record, at every cell it touches, into the three delta fields.
   *
   * One pass over the grid with the records in a loop, rather than one
   * dispatch per record: a frame's pours are a few hundred at most, each
   * rejected in two instructions where it does not reach.
   */
  splatDeltas: `${SPLAT_STRUCT}
@group(0) @binding(1) var<storage, read> splats: array<Splat>;
@group(0) @binding(2) var dye: texture_storage_2d<rgba32float, write>;
@group(0) @binding(3) var vel: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var mul: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  // The cell's place on the logical grid, where every radius is measured.
  let p = (vec2f(id.xy) + 0.5) * (A.l / A.n);
  var dyeAcc = vec4f(0.0);
  var velAcc = vec4f(0.0);
  var mulAcc = 1.0;
  for (var i = 0u; i < A.count; i = i + 1u) {
    let s = splats[i];
    let d = splatDist(s, p);
    if (d > s.a.z) { continue; }
    let w = falloff(s.d.y, d, s.a.z);
    if (w <= 0.0) { continue; }
    dyeAcc += s.b * w;
    velAcc += s.c * w;
    mulAcc *= 1.0 - (1.0 - s.d.x) * w;
  }
  textureStore(dye, vec2i(id.xy), dyeAcc);
  textureStore(vel, vec2i(id.xy), velAcc);
  textureStore(mul, vec2i(id.xy), vec4f(mulAcc, 0.0, 0.0, 0.0));
}`,

  /**
   * A picture poured onto the plate, sampled at the plate's own resolution
   * rather than at 192² (`injectImage` in the app, and the text pour through
   * it). The caller passes the box in `splats[0].a` (0..1 plate coords); the
   * app's poured-still box follows the picture's shape inside 0.62×0.56 via
   * `fitBox` in `src/lib/pourMapBridge.ts` (PLAN 37x-12e-l).
   *
   * A.count is 1 here; the box and the strength ride in the uniform's tail.
   */
  pourImage: `${SPLAT_STRUCT}
${DYE_ABSORBANCE_WGSL}
@group(0) @binding(1) var<storage, read> splats: array<Splat>;
@group(0) @binding(2) var dye: texture_storage_2d<rgba32float, write>;
@group(0) @binding(3) var src: texture_2d<f32>;
@group(0) @binding(4) var lin: sampler;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let s = splats[0];
  let box = vec4f(s.a.x, s.a.y, s.a.z, s.a.w);          // x0, y0, x1, y1 in 0..1
  let uv = (vec2f(id.xy) + 0.5) / A.n;
  if (uv.x < box.x || uv.x >= box.z || uv.y < box.y || uv.y >= box.w) {
    textureStore(dye, vec2i(id.xy), vec4f(0.0));
    return;
  }
  var t = (uv - box.xy) / (box.zw - box.xy);
  if (s.d.y > 0.5) { t.y = 1.0 - t.y; }                 // the plate counts up, a picture counts down
  let px = textureSampleLevel(src, lin, t, 0.0);
  if (px.a < 0.05) { textureStore(dye, vec2i(id.xy), vec4f(0.0)); return; }
  // As the app: brighter pixels pour more dye, and the colour becomes an
  // absorption. s.d.x is the strength, s.b.a the floor under it, s.d.y the flip.
  let luma = dot(px.rgb, vec3f(0.299, 0.587, 0.114));
  let amount = (s.b.a + s.d.x * luma) * px.a;
  let absorb = dyeAbsorbance(px.rgb);
  textureStore(dye, vec2i(id.xy), vec4f(absorb * amount, amount));
}`,

  /**
   * A title poured as ink (PLAN 37x-10, `pourInk`): a coverage mask of any
   * size, its rows counting up the plate as the grid's do, laid at the
   * solver's own grid as dye. Each cell is the mean of a few bilinear taps
   * over its footprint, up to four a side, as the video pour samples its
   * frame: letters taken at one point a cell alias, and a reference pour
   * laid by nearest cell read 0.789 against the 0.8 the check asks of a
   * title just landed (`npm run inktitle`). A mask already at the grid's
   * size takes one tap at each texel's centre, its own value.
   *
   * The record's b is the ink: its absorbances × density in rgb, the density
   * in a. Written to the dye's delta, which the caller adds to the dye.
   */
  pourInk: `${SPLAT_STRUCT}
@group(0) @binding(1) var<storage, read> splats: array<Splat>;
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var lin: sampler;
@group(0) @binding(4) var dye: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let taps = vec2u(clamp(ceil(vec2f(textureDimensions(src)) / A.n), vec2f(1.0), vec2f(4.0)));
  var cover = 0.0;
  for (var j = 0u; j < taps.y; j = j + 1u) {
    for (var i = 0u; i < taps.x; i = i + 1u) {
      let uv = (vec2f(id.xy) + (vec2f(f32(i), f32(j)) + 0.5) / vec2f(taps)) / A.n;
      cover += textureSampleLevel(src, lin, uv, 0.0).r;
    }
  }
  textureStore(dye, vec2i(id.xy), splats[0].b * (cover / f32(taps.x * taps.y)));
}`,

  /** Bilinear from the CPU's 192² delta arrays onto the full grid. */
  upsampleDelta: upsample(false),

  /**
   * The rhythm sheet's change, from its 192² solve onto the full grid by
   * Catmull–Rom, not the bilinear (PLAN 18a-15). The sheet is a plate's
   * deflection solved as one (lib/sheet.ts), smooth to its fourth
   * derivative, and the bilinear drew it as a surface of flat facets whose
   * slope jumps at every CPU cell's edge: curvature there and none between,
   * which the gap's closing (squeezeUpdate, h³) turned into creases in the
   * flow, as it had the press's bowl (18a-14). A cubic through the same
   * samples keeps the slope continuous across them and reproduces any cubic
   * exactly, so a smooth field stays smooth; it is still the 192² solve's
   * field (solving at N would cost the sheet's whole CPU budget again).
   * `npm run gridlay` measures it.
   */
  upsampleCubic: `${SPLAT_STRUCT}
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var dst: texture_storage_2d<DST_FORMAT, write>;
fn cr(t: f32) -> vec4f {
  let t2 = t * t;
  let t3 = t2 * t;
  return vec4f(-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1.0, -1.5 * t3 + 2.0 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let p = (vec2f(id.xy) + 0.5) / A.n * A.l - 0.5;
  let i = floor(p);
  let wx = cr(p.x - i.x);
  let wy = cr(p.y - i.y);
  var sum = vec4f(0.0);
  for (var b = 0; b < 4; b = b + 1) {
    var row = vec4f(0.0);
    let y = i32(clamp(i.y + f32(b - 1), 0.0, A.l - 1.0));
    for (var a = 0; a < 4; a = a + 1) {
      let x = i32(clamp(i.x + f32(a - 1), 0.0, A.l - 1.0));
      row += wx[a] * textureLoad(src, vec2i(x, y), 0);
    }
    sum += wy[b] * row;
  }
  textureStore(dst, vec2i(id.xy), sum);
}`,

  /**
   * The same, with a press's bowl added where it is laid, at the solver's
   * own cells (PLAN 18a-14). A press on a thin gap is the glass bending under
   * a palm, a clamped plate's deflection, −3·amount·(1 − d²/R²)², smooth to
   * the rim (lib/squish.ts). Laid on the 192² grid, at a whole cell, and
   * carried up by the bilinear above, that bowl reached a 384² or 768²
   * solver as flat facets a grid cell wide with creases between them, and
   * the creases are where the film's closing (Stefan's law, squeezeUpdate)
   * changes rate: the liquid driven out of the gap left in a polygon, which
   * the owner saw as a pixelated press. At a full Amount the middle reaches
   * the floor and the creases sit under glass that is closed anyway; at a
   * low Amount nothing reaches the floor and every crease shows. The bowl is
   * one record with an unrounded centre and radius, evaluated here at every
   * solver cell, so the glass is as smooth as the solver can draw it. Added
   * in the same pass as the CPU's deltas, so the step still folds once: the
   * gap's rate (dh/dt, the Reynolds source) is worked out per fold, and a
   * second fold would also spring the glass twice.
   */
  upsampleDeltaPress: upsample(false, true),

  /**
   * The same, of the CPU's deltas and the video pour's added (PLAN 14ab-2):
   * the step that takes the CPU's writes takes the video's frames since the
   * last step with them, as when the pour wrote into the CPU's arrays. The
   * bilinear is linear, so the sum's is the sum of each one's.
   */
  upsampleDeltaSum: upsample(true),

  /** Both: a press during a video pour (upsampleDeltaPress's bowl, on the sum). */
  upsampleDeltaSumPress: upsample(true, true),

  /**
   * The video pour's frame, drawn at the logical grid (PLAN 14ab-2). The app
   * drew it into a 192² canvas and read it back; here the frame is a texture
   * at the video's own size and each cell is the mean of a few bilinear taps
   * over its footprint, up to four a side, so a 1280-wide frame is not read
   * at one point in every six or seven and its fine detail does not alias into
   * motion that is not there. A frame already at the grid's size takes one tap
   * at each texel's centre, its own value. Rows as the frame's, counting down,
   * as the canvas's were: the loop laid them on the grid's rows as they came.
   *
   * Stored as 8 bits, as the canvas's bytes were, so the thresholds below see
   * the same numbers the loop did.
   */
  videoSample: `${SPLAT_STRUCT}
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var lin: sampler;
@group(0) @binding(3) var dst: texture_storage_2d<rgba8unorm, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.l) || id.y >= u32(A.l)) { return; }
  let taps = vec2u(clamp(ceil(vec2f(textureDimensions(src)) / A.l), vec2f(1.0), vec2f(4.0)));
  var acc = vec4f(0.0);
  for (var j = 0u; j < taps.y; j = j + 1u) {
    for (var i = 0u; i < taps.x; i = i + 1u) {
      let uv = (vec2f(id.xy) + (vec2f(f32(i), f32(j)) + 0.5) / vec2f(taps)) / A.l;
      acc += textureSampleLevel(src, lin, uv, 0.0);
    }
  }
  textureStore(dst, vec2i(id.xy), acc / f32(taps.x * taps.y));
}`,

  /**
   * The video pour's deltas from its frame and the last (PLAN 14ab-2): the
   * loop in lib/videoFlow.ts, a cell a thread, its numbers interpolated from
   * there. A.count carries two flags: 1, `prev` holds the last frame (a first
   * frame pours dye and no flow); 2, `dyeIn` and `velIn` hold frames the step
   * has not taken yet, which this one adds to, as the loop's writes summed in
   * the CPU's arrays until the step flushed them.
   *
   * When `A.angle` is non-zero (PLAN 37x-12e-j), both `cur` and `prev` are
   * sampled bilinearly at the dish's present turn with black outside the frame
   * (never clamp-to-edge), so a film lands level, its flow points in the
   * grid's axes, and a still picture on a turning dish produces zero diff.
   * At `A.angle == 0.0` the original integer texel reads run untouched.
   */
  videoFlow: `${SPLAT_STRUCT}
${DYE_ABSORBANCE_WGSL}
@group(0) @binding(1) var cur: texture_2d<f32>;
@group(0) @binding(2) var prev: texture_2d<f32>;
@group(0) @binding(3) var dyeIn: texture_2d<f32>;
@group(0) @binding(4) var velIn: texture_2d<f32>;
@group(0) @binding(5) var dyeOut: texture_storage_2d<rgba32float, write>;
@group(0) @binding(6) var velOut: texture_storage_2d<rgba32float, write>;
const LUMA = vec3f(${f(VIDEO_LUMA[0])}, ${f(VIDEO_LUMA[1])}, ${f(VIDEO_LUMA[2])});
// The canvas's bytes, 0..255, as whole numbers.
fn pixel(t: texture_2d<f32>, p: vec2i) -> vec3f { return round(textureLoad(t, p, 0).rgb * 255.0); }
// Bilinear read in texel-index coords (0..n-1 at texel centers); outside the frame is black.
// Unrounded so resampled frames do not add byte-step jitter to the gradient or difference.
fn sampleTurned(t: texture_2d<f32>, q: vec2f, n: i32) -> vec3f {
  if (q.x < -0.5 || q.y < -0.5 || q.x >= f32(n) - 0.5 || q.y >= f32(n) - 0.5) { return vec3f(0.0); }
  let base = floor(q);
  let f = q - base;
  let i0 = vec2i(base);
  var acc = vec3f(0.0);
  if (i0.x >= 0 && i0.x < n && i0.y >= 0 && i0.y < n) { acc += textureLoad(t, i0, 0).rgb * (1.0 - f.x) * (1.0 - f.y); }
  if (i0.x + 1 >= 0 && i0.x + 1 < n && i0.y >= 0 && i0.y < n) { acc += textureLoad(t, i0 + vec2i(1, 0), 0).rgb * f.x * (1.0 - f.y); }
  if (i0.x >= 0 && i0.x < n && i0.y + 1 >= 0 && i0.y + 1 < n) { acc += textureLoad(t, i0 + vec2i(0, 1), 0).rgb * (1.0 - f.x) * f.y; }
  if (i0.x + 1 >= 0 && i0.x + 1 < n && i0.y + 1 >= 0 && i0.y + 1 < n) { acc += textureLoad(t, i0 + vec2i(1, 1), 0).rgb * f.x * f.y; }
  return acc * 255.0;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = u32(A.l);
  if (id.x >= n || id.y >= n) { return; }
  let p = vec2i(id.xy);
  var dye = vec4f(0.0);
  var vel = vec4f(0.0);
  if ((A.count & 2u) != 0u) { dye = textureLoad(dyeIn, p, 0); vel = textureLoad(velIn, p, 0); }
  if (id.x >= 1u && id.y >= 1u && id.x + 1u < n && id.y + 1u < n) {
    if (A.angle == 0.0) {
      let c = pixel(cur, p);
      let l = dot(c, LUMA);
      if (l > ${f(VIDEO_KEY)}) {
        let amount = l / 255.0 * ${f(VIDEO_DYE)} * A.scale;
        dye += vec4f(dyeAbsorbance(c / 255.0) * amount, amount);
      }
      if ((A.count & 1u) != 0u) {
        let diff = l - dot(pixel(prev, p), LUMA);
        if (abs(diff) > ${f(VIDEO_CHANGE)}) {
          let gx = dot(pixel(cur, p + vec2i(1, 0)), LUMA) - dot(pixel(cur, p - vec2i(1, 0)), LUMA);
          let gy = dot(pixel(cur, p + vec2i(0, 1)), LUMA) - dot(pixel(cur, p - vec2i(0, 1)), LUMA);
          let g2 = gx * gx + gy * gy;
          if (g2 > ${f(VIDEO_GRAD2)}) { vel += vec4f(-diff * gx / g2 * ${f(VIDEO_FLOW)} * A.scale, -diff * gy / g2 * ${f(VIDEO_FLOW)} * A.scale, 0.0, 0.0); }
        }
      }
    } else {
      let ni = i32(n);
      let mid = A.l * 0.5 - 0.5;
      let rel = vec2f(p) - mid;
      let q = vec2f(A.cosA * rel.x - A.sinA * rel.y, A.sinA * rel.x + A.cosA * rel.y) + mid;
      let stepX = vec2f(A.cosA, A.sinA);
      let stepY = vec2f(-A.sinA, A.cosA);
      let c = sampleTurned(cur, q, ni);
      let l = dot(c, LUMA);
      if (l > ${f(VIDEO_KEY)}) {
        let amount = l / 255.0 * ${f(VIDEO_DYE)} * A.scale;
        dye += vec4f(dyeAbsorbance(c / 255.0) * amount, amount);
      }
      if ((A.count & 1u) != 0u) {
        let diff = l - dot(sampleTurned(prev, q, ni), LUMA);
        if (abs(diff) > ${f(VIDEO_CHANGE)}) {
          let gx = dot(sampleTurned(cur, q + stepX, ni), LUMA) - dot(sampleTurned(cur, q - stepX, ni), LUMA);
          let gy = dot(sampleTurned(cur, q + stepY, ni), LUMA) - dot(sampleTurned(cur, q - stepY, ni), LUMA);
          let g2 = gx * gx + gy * gy;
          if (g2 > ${f(VIDEO_GRAD2)}) { vel += vec4f(-diff * gx / g2 * ${f(VIDEO_FLOW)} * A.scale, -diff * gy / g2 * ${f(VIDEO_FLOW)} * A.scale, 0.0, 0.0); }
        }
      }
    }
  }
  textureStore(dyeOut, p, dye);
  textureStore(velOut, p, vel);
}`,
};

/** The upsample's source, of one delta grid or (`sum`) of two added, and (`press`) the records' bowls on top. */
function upsample(sum: boolean, press = false): string {
  const at = (q: string) => (sum ? `(textureLoad(src, ${q}, 0) + textureLoad(more, ${q}, 0))` : `textureLoad(src, ${q}, 0)`);
  const bind = (sum ? 3 : 2) + (press ? 1 : 0);
  // At the splat records' own place for this cell, uv·L, as splatDeltas measures it.
  const bowls = press ? `
  var add = vec4f(0.0);
  for (var k = 0u; k < A.count; k = k + 1u) {
    let s = splats[k];
    add += s.c * splatWeight(s, uv * A.l);
  }` : '';
  return `${SPLAT_STRUCT}${press ? SPOKE_LIFT : ''}
@group(0) @binding(1) var src: texture_2d<f32>;
${sum ? '@group(0) @binding(2) var more: texture_2d<f32>;\n' : ''}${press ? `@group(0) @binding(${bind - 1}) var<storage, read> splats: array<Splat>;\n` : ''}@group(0) @binding(${bind}) var dst: texture_storage_2d<DST_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let uv = (vec2f(id.xy) + 0.5) / A.n;
  let p = uv * A.l - 0.5;
  let i = floor(p);
  let f = p - i;
  let lo = vec2i(clamp(i, vec2f(0.0), vec2f(A.l - 1.0)));
  let hi = vec2i(clamp(i + 1.0, vec2f(0.0), vec2f(A.l - 1.0)));
  let a = ${at('vec2i(lo.x, lo.y)')};
  let b = ${at('vec2i(hi.x, lo.y)')};
  let c = ${at('vec2i(lo.x, hi.y)')};
  let d = ${at('vec2i(hi.x, hi.y)')};
  let up = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);${bowls}
  textureStore(dst, vec2i(id.xy), up${press ? ' + add' : ''});
}`;
}

/** `splatKernel`'s answers, kept: the reason is `kernel`'s, in wgsl/fluid.ts. */
const formatted = new Map<string, Map<string, { src: string; out: string }>>();

/** A splat kernel's source, with its storage format filled in. */
export function splatKernel(name: string, dstFormat = 'rgba32float'): string {
  const src = SPLAT_KERNELS[name];
  if (!src) throw new Error(`no such splat kernel: ${name}`);
  let byFormat = formatted.get(name);
  if (!byFormat) { byFormat = new Map(); formatted.set(name, byFormat); }
  const hit = byFormat.get(dstFormat);
  if (hit && hit.src === src) return hit.out;
  const out = src.replaceAll('DST_FORMAT', dstFormat);
  byFormat.set(dstFormat, { src, out });
  return out;
}
