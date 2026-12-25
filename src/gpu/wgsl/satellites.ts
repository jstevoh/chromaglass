/**
 * Satellite bubbles in WGSL (PLAN 47b-8): the step that carries them and the
 * splat that draws each as the small lens it is. The physics and every
 * constant are in `lib/satellites.ts`, whose header says what each law is and
 * where it comes from; this file computes the same laws per speck and per
 * pixel, and `npm run satellites` holds the two together.
 *
 *   STEP   one thread a speck: carried by the flow at the speed a sphere
 *          resting on the top glass rolls (Goldman, Cox and Brenner), pushed
 *          out of any oil it overlaps by surface energy against Stokes's
 *          drag, shrunk by Epstein–Plesset in the water and by Ostwald
 *          ripening through the film where it presses on a cell, and taken
 *          by the cell when the cell has swept over it.
 *   SPLAT  one instance a speck, additive into the glitter's picture of
 *          light and shadow (gpu/glint.ts's `glints`): each pixel of the
 *          disc sampled sixteen times, every sample a ray through the
 *          sphere (crossed, or turned back whole past the critical angle)
 *          judged by the plate's own pupil, bright field and dark field
 *          (lampField's pupilPass, plateDarkField's darkLight). Its alpha is
 *          the share of the pixel the speck covers: the lens pass lays the
 *          speck's light in place of what is behind it.
 *
 * Why here and not on the solver's grid: a speck is a twentieth of a cell
 * across, and oil drops that small dissolve in the phase field (47b-6's
 * thread tried 150 and lost them all in three seconds).
 */

import { PLATE_STRUCT } from './plateFields';
import { LAMP_FIELD_WGSL, STAGE_METRES } from './lampField';
import { LAMP_PASS_WGSL } from './bubbleOptics';
import { DARK_LIGHT_WGSL } from './plateDarkField';
import {
  AIR_DIFFUSIVITY, AIR_SOLUBILITY, AIR_TAKES, COALESCE, CONTACT_FILM, CONTACT_SHARE, DISH_RIM, DROP_NA, GAP_METRES, N_WATER, PLATE_METRES,
  P_ROOM, SAT_FADE, SAT_GONE, SAT_RADIUS, SIGMA, WALL_ROLL, WATER_VISCOSITY,
} from '../../lib/satellites';

const f = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/** One speck, two rows: where and how big (x, y in plate uv, radius in metres, age in seconds), and its state (generation, alive, contact with a cell 0..1, fading in 0 or 1). */
const SAT = /* wgsl */ `
struct Sat {
  a: vec4f,
  b: vec4f,
};
fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rnd(v: u32) -> f32 { return f32(pcg(v) >> 8u) * (1.0 / 16777216.0); }
const PI = 3.14159265359;
`;

/** Bytes per speck. */
export const SAT_STRIDE = 32;

/** The step's own four numbers: how many specks run, the plate-uv a unit of velocity carried the dye this frame, the seconds, a seed. */
export const SAT_STEP_WGSL = /* wgsl */ `${SAT}
struct Step { count: f32, disp: f32, dt: f32, seed: f32 };
@group(0) @binding(0) var<uniform> S: Step;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var view: texture_2d<u32>;
@group(0) @binding(4) var<storage, read_write> sats: array<Sat>;
/* The bubbles' air field (wgsl/air.ts): its coverage, 0 in the liquid, 1 in a pocket's middle. */
@group(0) @binding(5) var air: texture_2d<f32>;

/*
  The share of the gap a pocket of air fills at a plate uv (PLAN 38h-19).
  A speck there is inside the pocket, and two bodies of air in water that
  touch are one: the film of liquid between them drains and breaks, and the
  speck's gas joins the pocket's (lib/satellites AIR_TAKES). Sampled
  through the sampler, as vel is, so a speck moving across a texel sees the
  rim ramp in rather than step.
*/
fn airAt(uv: vec2f) -> f32 {
  if (textureDimensions(air).x <= 1u) { return 0.0; }
  return clamp(textureSampleLevel(air, samp, clamp(uv, vec2f(0.0), vec2f(1.0)), 0.0).r, 0.0, 1.0);
}

/* The oil's share at a plate uv, between texels (the packed view's x, high half: packView, fluid/fields.ts). */
fn oilAt(uv: vec2f) -> f32 {
  let dims = vec2i(textureDimensions(view));
  if (dims.x <= 1) { return 0.0; }
  let q = clamp(uv, vec2f(0.0), vec2f(1.0)) * vec2f(dims) - 0.5;
  let i = vec2i(floor(q));
  let t = q - floor(q);
  let m = dims - 1;
  let o00 = unpack2x16unorm(textureLoad(view, clamp(i, vec2i(0), m), 0).x).y;
  let o10 = unpack2x16unorm(textureLoad(view, clamp(i + vec2i(1, 0), vec2i(0), m), 0).x).y;
  let o01 = unpack2x16unorm(textureLoad(view, clamp(i + vec2i(0, 1), vec2i(0), m), 0).x).y;
  let o11 = unpack2x16unorm(textureLoad(view, clamp(i + vec2i(1, 1), vec2i(0), m), 0).x).y;
  return mix(mix(o00, o10, t.x), mix(o01, o11, t.x), t.y);
}

/* Inside the dish: a speck the flow or a push carries past the rim is held at it (the dish's wall). */
fn inDish(p: vec2f) -> vec2f {
  let d = p - 0.5;
  let r = length(d);
  return select(p, vec2f(0.5) + d * (${f(DISH_RIM)} / r), r > ${f(DISH_RIM)});
}

/*
  Born in the dish's water: up to eight places tried, the first with no more than
  a trace of oil taken. None found (a pressed foam leaves a fifth of the dish
  water, so one speck in six misses all eight), it keeps its generation,
  counts the miss in its age's place (tries) so the next frame tries eight
  other places, and goes again: the first generation still opens without a
  fade, and a speck counts as born again only once it is. A later one fades
  in (lib/satellites' named shortcut).
*/
fn born(i: u32, gen: f32, first: bool, tries: f32) -> Sat {
  var s: Sat;
  s.a = vec4f(0.0, 0.0, 0.0, tries + 1.0);
  s.b = vec4f(gen, 0.0, 0.0, select(1.0, 0.0, first));
  for (var t = 0u; t < 8u; t++) {
    let k = i * 9781u + u32(gen) * 6271u + u32(tries) * 1553u + t * 131u + u32(S.seed);
    let p = vec2f(mix(0.01, 0.99, rnd(k + 1u)), mix(0.01, 0.99, rnd(k + 2u)));
    if (length(p - 0.5) < ${f(DISH_RIM)} && oilAt(p) < 0.15 && airAt(p) < ${f(AIR_TAKES)}) {
      let lnA = mix(log(${f(SAT_RADIUS[0])}), log(${f(SAT_RADIUS[1])}), rnd(k + 3u));
      s.a = vec4f(p, exp(lnA), 0.0);
      s.b.x = gen + 1.0;
      s.b.y = 1.0;
      return s;
    }
  }
  return s;
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (f32(i) >= S.count) { return; }
  var s = sats[i];
  if (s.b.y < 0.5) { sats[i] = born(i, s.b.x, s.b.x < 0.5, s.a.w); return; }
  let a = s.a.z;
  let cell = 1.0 / f32(max(1u, textureDimensions(view).x));

  // Carried, resting on the top glass: it rolls at 6 WALL_ROLL a / H of the liquid's mean (lib/satellites rollShare).
  let k = min(1.0, ${f(6 * WALL_ROLL / GAP_METRES)} * a);
  let v0 = textureSampleLevel(vel, samp, s.a.xy, 0.0).xy;
  let mid = clamp(s.a.xy + v0 * (S.disp * k * 0.5), vec2f(0.0), vec2f(1.0));
  let v1 = textureSampleLevel(vel, samp, mid, 0.0).xy;
  var p = inDish(s.a.xy + v1 * (S.disp * k));

  /*
    Pushed out of the oil: v = σ a |∇φ| / (3 μ) down the oil's gradient,
    felt across the speck (at least most of a cell, the field's own scale).
    Three steps a frame, each at most half a cell and no further than the
    oil runs out along the gradient, so a speck between two cells settles in
    the border's middle and does not leap across it.
  */
  let h = max(a / ${f(PLATE_METRES)}, 0.75 * cell);
  for (var j = 0; j < 3; j++) {
    let o = oilAt(p);
    if (o < 0.002) { break; }
    let g = vec2f(oilAt(p + vec2f(h, 0.0)) - oilAt(p - vec2f(h, 0.0)), oilAt(p + vec2f(0.0, h)) - oilAt(p - vec2f(0.0, h))) / (2.0 * h);
    let gl = length(g);
    if (gl < 1e-3) { break; }
    let speed = ${f(SIGMA / (3 * WATER_VISCOSITY))} * a * gl / ${f(PLATE_METRES)} / ${f(PLATE_METRES)};
    let stepUv = min(min(speed * S.dt / 3.0, 0.5 * cell), o / gl);
    p = inDish(p - g / gl * stepUv);
  }

  // Pressed on a cell: the most oil just past its own outline.
  let r = a / ${f(PLATE_METRES)} + 0.5 * cell;
  let contact = clamp(max(max(oilAt(p + vec2f(r, 0.0)), oilAt(p - vec2f(r, 0.0))), max(oilAt(p + vec2f(0.0, r)), oilAt(p - vec2f(0.0, r)))), 0.0, 1.0);
  // Dissolving: Epstein–Plesset free, Ostwald through the contact film (lib/satellites freeShrink, contactShrink).
  let free = -2.0 * ${f(AIR_DIFFUSIVITY * AIR_SOLUBILITY * (2 * SIGMA / P_ROOM))} / max(a, 1e-7);
  let pressed = -2.0 * ${f(AIR_DIFFUSIVITY * AIR_SOLUBILITY * SIGMA * CONTACT_SHARE / (P_ROOM * CONTACT_FILM))} * contact;
  let a2 = a * a + (free + pressed) * S.dt;
  let aNew = sqrt(max(0.0, a2));

  if (aNew < ${f(SAT_GONE)} || oilAt(p) > ${f(COALESCE)} || airAt(p) > ${f(AIR_TAKES)}) { sats[i] = born(i, s.b.x, false, 0.0); return; }
  s.a = vec4f(p, aNew, s.a.w + S.dt);
  s.b.z = contact;
  if (s.b.w > 0.5 && s.a.w > ${f(SAT_FADE)}) { s.b.w = 0.0; }
  sats[i] = s;
}`;

/** Each speck one quad: six vertices. */
export const SAT_VERTS = 6;

export const SAT_SPLAT_WGSL = /* wgsl */ `${SAT}
${PLATE_STRUCT}
@group(0) @binding(0) var<uniform> U: Plate;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var<storage, read> sats: array<Sat>;
@group(0) @binding(3) var scene: texture_2d<f32>;
${LAMP_FIELD_WGSL}
${LAMP_PASS_WGSL}
${DARK_LIGHT_WGSL}

struct Out {
  @builtin(position) pos: vec4f,
  @location(0) @interpolate(flat) centre: vec2f,
  @location(1) @interpolate(flat) size: vec2f,      // drawn radius px, weight (the true area over the drawn, times the fade)
  @location(2) @interpolate(flat) behind: vec3f,    // the plate's light at the speck, linear (bright field's light through the liquid)
  @location(3) @interpolate(flat) lamp: vec3f,      // the ring's light reaching the speck: the lamp's colour times its field there (lampField)
};

fn culled() -> Out {
  var o: Out;
  o.pos = vec4f(2.0, 2.0, 2.0, 1.0);
  return o;
}

@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Out {
  let s = sats[i];
  if (s.b.y < 0.5) { return culled(); }
  // Plate uv to screen uv: uvToFluid (plate.ts) backwards, as the glitter's splat does.
  let ang = U.rotation0;
  let c = cos(-ang);
  let sn = sin(-ang);
  let maxRes = max(U.resolution.x, U.resolution.y);
  let pxPerUv = maxRes * 1.5 * U.camZoom;
  let q = (s.a.xy - U.camCenter) * pxPerUv;
  let pp = vec2f(c * q.x + sn * q.y, -sn * q.x + c * q.y);
  let uv = pp / U.resolution + 0.5;
  let centre = uv * U.resolution;
  let res = U.resolution;
  let aPx = s.a.z * pxPerUv / ${f(PLATE_METRES)};
  if (centre.x < -aPx - 2.0 || centre.y < -aPx - 2.0 || centre.x > res.x + aPx + 2.0 || centre.y > res.y + aPx + 2.0) { return culled(); }
  // A speck under three quarters of a pixel is drawn that big, its light and cover scaled by the true area: the energy is kept.
  let drawn = max(aPx, 0.75);
  let fade = select(1.0, smoothstep(0.0, ${f(SAT_FADE)}, s.a.w), s.b.w > 0.5);
  var o: Out;
  o.centre = centre;
  o.size = vec2f(drawn, fade * (aPx * aPx) / (drawn * drawn));
  o.behind = pow(max(textureSampleLevel(scene, samp, uv, 0.0).rgb, vec3f(0.0)), vec3f(2.2));
  /*
    The lamp's field where the speck is (the plate's own step, plate.ts's
    hot-spot: on the stage, the lamp does not turn with the dish): a speck
    past the lit disc gets no ring light, as the borders there get none.
  */
  o.lamp = vec3f(U.lampTintR, U.lampTintG, U.lampTintB);
  if (U.lamp.w > 0.001) {
    let stage = ((uv - 0.5) * U.resolution / (maxRes * 1.5 * U.camZoom) + U.camCenter - 0.5) * ${STAGE_METRES.toFixed(4)};
    o.lamp *= lampField(stage, U.lamp.w, U.lamp2.w);
  }
  let corner = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0))[v % 6u];
  let at = centre + corner * (drawn + 1.0);
  // Into a picture the lens pass samples (stored GL's way up, as the glitter's): clip y runs against uv.
  o.pos = vec4f(at.x / res.x * 2.0 - 1.0, -(at.y / res.y * 2.0 - 1.0), 0.0, 1.0);
  return o;
}

/*
  One ray through the sphere at impact parameter s (lib/satellites speckRay):
  x the bright field's share of the lamp it keeps, yzw the dark field's ring
  light, both after Fresnel at the faces it crossed (none lost past the
  critical angle, where the face turns it back whole).

  The lamp is the bulb and the condenser's stray glow round it (lampPass,
  PLAN 38h-16m), as a bubble's meniscus has seen it since 38h-16j. With the
  bulb alone a speck's rim was drawn pure black from the ray that leaves the
  bulb's image (bent past 1.9 aperture radii, s about 0.5) outward, beside a
  bubble's wall that greyed at the same bend: two pieces of the one plate
  under two lamps. The glow reaches 3.36 radii, so the refracted rays out to
  s about 0.69 now keep its share (0.0085 of the plate's light at s 0.6,
  about 0.11 of it on the screen's curve) and the rest of the rim, whose
  rays the sphere turns back by more than the glow is wide, stays as dark as
  it was. keep multiplies light (o.behind is the scene in light), so the
  share goes in as it is, with no screen curve.
*/
fn speckRay(s: f32) -> vec4f {
  let c = clamp(s, 0.0, 0.999999);
  let phi = asin(c);
  var bend: f32;
  var share = 1.0;
  if (${f(N_WATER)} * c < 1.0) {
    let inner = asin(${f(N_WATER)} * c);
    let r0 = ${f(((N_WATER - 1) / (N_WATER + 1)) ** 2)};
    let rIn = r0 + (1.0 - r0) * pow(1.0 - cos(phi), 5.0);
    let rOut = r0 + (1.0 - r0) * pow(1.0 - cos(inner), 5.0);
    share = (1.0 - rIn) * (1.0 - rOut);
    bend = 2.0 * (inner - phi) / ${f(DROP_NA)};
  } else {
    bend = (PI - 2.0 * phi) / ${f(DROP_NA)};
  }
  let keep = lampPass(vec3f(bend)).x;
  return vec4f(share * keep, share * darkLight(bend));
}

@fragment fn fs(o: Out) -> @location(0) vec4f {
  let r = o.size.x;
  var light = vec3f(0.0);
  var cover = 0.0;
  for (var j = 0; j < 16; j++) {
    let sub = vec2f(f32(j % 4) + 0.5, f32(j / 4) + 0.5) * 0.25 - 0.5;
    let s = length(o.pos.xy + sub - o.centre) / r;
    if (s >= 1.0) { continue; }
    let ray = speckRay(s);
    /*
      The plate's light at a level point is the lamp through the liquid times
      (1 - Dark Field), which is o.behind; so bright field's share of it is
      ray.x times o.behind. Dark field's is the ring's light through clear
      water, in the lamp's colour and field (a shortcut, named in PLAN 47b-8c:
      the dye's own filter on the ring's light is not taken; Foam Light is clear).
    */
    light += ray.x * o.behind + U.darkField * ray.yzw * o.lamp;
    cover += 1.0;
  }
  let w = o.size.y / 16.0;
  return vec4f(light * w, cover * w);
}`;
