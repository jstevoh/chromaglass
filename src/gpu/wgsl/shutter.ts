/**
 * The camera's shutter over the plate's picture (PLAN 52-9b): each pixel is the
 * mean, in light, of what passed it while the shutter was open.
 *
 * What passed a pixel s seconds ago has moved on since, and in this frame's
 * picture it lies where the motion has carried it: the pixel's own place,
 * followed forward for s. So the exposure is one walk along the flow from the
 * pixel, taking the picture's light at even times. It is a walk and not a
 * straight line because a turntable's is an arc: at a long exposure a straight
 * streak would throw light off its own circle.
 *
 * The speed at a place is the plate's own framing taken apart (uvToFluid in
 * plate/lighting.ts, rayView in lib/rays.ts). A speck fixed to the glass at
 * plate place X is drawn at o = R(turn)(X - centre) / span, in screen heights
 * from the middle, so
 *
 *   o' = turn' J o - (ln span)' o + R(turn)(flow - centre') / span
 *
 * and the four terms are the turntable, the zoom, the liquid, and the pan.
 * Under the kaleidoscope the picture is that one folded by the mirrors, so the
 * speed is folded back through them with the mirrors' own turning taken off.
 *
 * The liquid's speed is this frame's, held for the whole exposure. For a film
 * shutter that is what it is; for a time exposure of a second the eddy would
 * have turned a little too, and its streaks are drawn as if it had not.
 */
import { MIRRORS_WGSL } from './plate/mirrors';
import { SHUTTER_TAPS } from '../../lib/shutter';

export const SHUTTER_STRUCT = /* wgsl */ `
struct Shutter {
  // Seconds between taps, and where the first lies, in taps.
  every: f32, first: f32, width: f32, height: f32,
  turnRate: f32, zoomRate: f32, panRate: vec2f,
  centre: vec2f, span: f32, turn: f32,
  flowRate: f32, folds: f32, mirrorTurn: f32, mirrorZoom: f32,
  mirrorTurnRate: f32, mirrorZoomRate: f32, dish: f32, light: f32,
};
`;

export const SHUTTER_WGSL = /* wgsl */ `
${SHUTTER_STRUCT}
@group(0) @binding(0) var<uniform> S: Shutter;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var picture: texture_2d<f32>;
@group(0) @binding(3) var velocity: texture_2d<f32>;
${MIRRORS_WGSL}
const TAPS = ${SHUTTER_TAPS};

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}

/* The picture holds light on Physical and display values on Classic (physicalLight.ts). A shutter adds light, so it is light that is averaged: display values would lose most of a small highlight's streak. */
fn toLight(c: vec3f) -> vec3f { return select(pow(max(c, vec3f(0.0)), vec3f(2.2)), max(c, vec3f(0.0)), S.light > 0.5); }
fn fromLight(l: vec3f) -> vec3f { return select(pow(max(l, vec3f(0.0)), vec3f(1.0 / 2.2)), l, S.light > 0.5); }
/*
  The picture's light between its pixels. The sampler can only weigh what is
  stored, and on Classic that is display values: a power of a mean is less than
  the mean of the powers, so every tap on the edge of something bright lost some
  of its light, in both passes, and dots two pixels across came out 7% dimmer
  than they went in (npm run shutter, (g)). So there the four pixels are made
  light first and weighed after; Physical's are light already.
*/
fn lightAt(uv: vec2f) -> vec3f {
  if (S.light > 0.5) { return max(textureSampleLevel(picture, samp, uv, 0.0).rgb, vec3f(0.0)); }
  let last = vec2i(i32(S.width), i32(S.height)) - 1;
  let at = uv * vec2f(S.width, S.height) - 0.5;
  let p = vec2i(floor(at));
  let f = at - floor(at);
  let a = toLight(textureLoad(picture, clamp(p, vec2i(0), last), 0).rgb);
  let b = toLight(textureLoad(picture, clamp(p + vec2i(1, 0), vec2i(0), last), 0).rgb);
  let c = toLight(textureLoad(picture, clamp(p + vec2i(0, 1), vec2i(0), last), 0).rgb);
  let d = toLight(textureLoad(picture, clamp(p + vec2i(1, 1), vec2i(0), last), 0).rgb);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

/* Screen heights a second, at a place on the picture under the mirrors. */
fn plateSpeed(uv: vec2f, aspect: f32) -> vec2f {
  let o = (uv - 0.5) * vec2f(aspect, 1.0);
  let c = cos(S.turn);
  let s = sin(S.turn);
  let on = S.centre + vec2f(c * o.x + s * o.y, c * o.y - s * o.x) * S.span;
  // Dish Spread sets the plate as a disc on a stage: the stage does not turn with it.
  if (S.dish > 0.5 && distance(on, vec2f(0.5)) > 0.5) { return vec2f(0.0); }
  let v = textureSampleLevel(velocity, samp, on, 0.0).rg * S.flowRate - S.panRate;
  return S.turnRate * vec2f(-o.y, o.x) - S.zoomRate * o + vec2f(c * v.x - s * v.y, s * v.x + c * v.y) / S.span;
}

/* Picture widths and heights a second, at a place on the screen. */
fn speedAt(uv: vec2f, aspect: f32) -> vec2f {
  let per = vec2f(aspect, 1.0);
  if (S.folds < 2.0) { return plateSpeed(uv, aspect) / per; }
  /*
    Through the mirrors: the place looked at is F(uv, t), so what is seen
    there moves on the screen at x with dF/duv x + dF/dt = the plate's speed.
    F is turns and reflections with a zoom, so its slope is one number's
    square whatever the wedge; where the difference below straddles a mirror
    it is not, and a pixel on a mirror stays as it is.
  */
  let e = 0.0002;
  let later = 0.01;
  let at = kaleidoUv(uv, aspect, S.folds, S.mirrorTurn, S.mirrorZoom);
  let gx = (kaleidoUv(uv + vec2f(e, 0.0), aspect, S.folds, S.mirrorTurn, S.mirrorZoom) - at) / e;
  let gy = (kaleidoUv(uv + vec2f(0.0, e), aspect, S.folds, S.mirrorTurn, S.mirrorZoom) - at) / e;
  let slid = (kaleidoUv(uv, aspect, S.folds, S.mirrorTurn + S.mirrorTurnRate * later, S.mirrorZoom + S.mirrorZoomRate * later) - at) / later;
  let det = gx.x * gy.y - gy.x * gx.y;
  let own = S.mirrorZoom * S.mirrorZoom;
  if (abs(abs(det) - own) > 0.1 * own) { return vec2f(0.0); }
  let w = plateSpeed(at, aspect) / per - slid;
  return vec2f(gy.y * w.x - gy.x * w.y, gx.x * w.y - gx.y * w.x) / det;
}

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let here = textureLoad(picture, vec2i(pos.xy), 0);
  let size = vec2f(S.width, S.height);
  let aspect = S.width / S.height;
  var uv = pos.xy / size;
  var v = speedAt(uv, aspect);
  // How far this pass's taps reach, in pixels. Under a quarter of one there is
  // nothing to lay, and the pixel is given back as it was, not resampled; the
  // blur comes in over the next half so the edge of a still place never shows.
  let reach = length(v * size) * S.every * f32(TAPS);
  let much = smoothstep(0.25, 0.75, reach);
  if (much <= 0.0) { return here; }
  var sum = vec3f(0.0);
  var seen = 0.0;
  uv += v * S.every * S.first;
  var was = v;
  for (var i = 0; i < TAPS; i++) {
    // What came in from outside the frame was never drawn, so the part of the
    // walk that is on the picture speaks for all of it. Clamping instead would
    // draw the frame's last row of pixels as a comb along its edge.
    if (all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0))) {
      sum += lightAt(uv);
      seen += 1.0;
    }
    // Second order for one speed a tap (Adams and Bashforth): a plain step
    // spirals outward on a turntable, by a third of a pixel a tap at a second's
    // exposure of a fast plate, and all of them the same way.
    v = speedAt(uv, aspect);
    uv += (1.5 * v - 0.5 * was) * S.every;
    was = v;
  }
  if (seen < 1.0) { return here; }
  return vec4f(fromLight(mix(toLight(here.rgb), sum / seen, much)), here.a);
}
`;
