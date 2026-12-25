/**
 * Video feedback in WGSL (docs/filters-plan.md E1, PLAN 59-19): a camera
 * pointed at the screen that shows what the camera sees.
 *
 * Two passes, one text. `LOOP_STEP_WGSL` is one trip round the loop: the
 * picture the screen showed a delay ago, refilmed (zoom, turn, shift, focus),
 * put through the screen's knobs (peaking, contrast, gain, hue), and the live
 * plate keyed over it. `LOOP_VIEW_WGSL` lays the loop on the wall, with the
 * live plate keyed over it again at the picture's own resolution, so the
 * liquid is never softened to the loop's.
 *
 * What makes it feedback and not a trails effect is what is inside the loop.
 * A trail is the last frame, dimmed. A real loop has a lens that blurs a
 * little each trip, a screen whose contrast is steeper than one in the middle
 * and flat at both ends, a peaking circuit that overshoots at an edge, and a
 * sensor with noise. Blur and peaking together favour one width of stripe
 * over every other, and contrast stops it growing without end: that is what
 * draws the spirals and labyrinths Crutchfield photographed in 1984, and none
 * of it is drawn here. Take any of the three out and the loop only smears.
 *
 * The camera has an automatic gain, as every video camera does: past a middle
 * brightness it closes down. It is why a real loop can be left alone, and here
 * it is also what keeps a loop with its gain up from running to a white wall.
 * The mean it meters is read in the vertex stage, sixty-four taps a frame
 * rather than a readback, so there is nothing to wait for and a frame drawn
 * twice is the same frame.
 *
 * The camera has a tube, and a tube has lag: its beam does not wipe the target
 * clean in one scan, so part of the last field is still in this one (LOOP_LAG).
 * It is the comet that follows anything bright across old video, and here it is
 * also what makes the loop one picture and not several. A trip takes Loop Delay,
 * so at a delay of two steps a picture is made from the one two steps back and
 * never from the one before it: two loops that do not meet. Each grew a maze of
 * its own and the wall showed them in turn, thirty times a second (the Screen
 * Maze films of 2026-12-23; in the lab a pixel changed by 112 of 255 to the
 * next frame and by 2 to the one after). At eight steps it was eight pictures
 * in a ring. The lag ties every step to the one before it, whatever the delay,
 * and the pictures of one trip become one picture that moves.
 *
 * (No backticks inside the WGSL: one ends the template literal holding it.)
 */
import { layOut, wgslStruct, type Field } from '../uniforms';

export const LOOP_FIELDS: Field[] = [
  { name: 'aspect', type: 'f32', note: 'the frame, width over height' },
  { name: 'amount', type: 'f32', note: 'Video Feedback: how much of the wall is the loop' },
  { name: 'zoom', type: 'f32', note: 'how much larger the picture comes back each trip' },
  { name: 'turn', type: 'f32', note: 'the camera turned on its axis, radians a trip' },
  { name: 'shiftX', type: 'f32', note: 'the camera off centre, frame widths' },
  { name: 'shiftY', type: 'f32', note: 'the camera off centre, frame heights' },
  { name: 'focus', type: 'f32', note: 'the lens blur, in 720ths of the frame height' },
  { name: 'peaking', type: 'f32', note: 'how far the screen overshoots at an edge' },
  { name: 'contrast', type: 'f32', note: 'the steepness of the screen in its middle, 0 a straight line' },
  { name: 'gain', type: 'f32', note: 'brightness kept each trip' },
  { name: 'hue', type: 'f32', note: 'the colour knob, radians a trip' },
  { name: 'key', type: 'f32', note: 'how bright the plate must be to cover the loop; negative, how dark' },
  { name: 'glass', type: 'f32', note: 'the half-silvered glass: how much of a second, mirrored view is folded in' },
  { name: 'glassTurn', type: 'f32', note: 'that view turned, radians' },
  { name: 'edge', type: 'f32', note: 'how far the screen falls away round towards its edge: 0 a sharp frame' },
  { name: 'physical', type: 'f32', note: '1 when the picture is light (Light = Physical) and not display values' },
  { name: 'step', type: 'u32', note: 'the trip, for the sensor noise' },
];
export const LOOP_LAYOUT = layOut(LOOP_FIELDS);

/** The mean brightness past which the camera closes down. */
export const LOOP_AGC_MEAN = 0.34;
/** The sensor's noise, a share of white: enough that an edge is never perfectly straight, which is what a maze's bends start from. */
export const LOOP_NOISE = 0.012;
/** Light lost each trip whatever the gain: a trail ends in black, never in a grey the ten bits cannot leave. */
export const LOOP_FLOOR = 0.006;
/**
 * The share of the last step's picture still on the camera's tube at this one.
 * A share a scan and not a second: the beam reads the target once a step. A
 * vidicon keeps about a fifth after three fields, 0.58 a field, and a Plumbicon
 * 0.3. Measured on the loops that showed their pictures in turn (a still camera,
 * peaking, gain and contrast at their tops, the change of a pixel to the next
 * frame over its change to the one after): at 0.2 the dials' tops still
 * alternated, at a third 1.5 over 0.4, at a half 0.2 over 0.3, which is the
 * noise.
 */
export const LOOP_LAG = 0.5;
/** How far in from the frame's oval the picture starts to fall away with Loop Edge at 1, as a share of the way from the middle. */
export const LOOP_EDGE_REACH = 0.55;

const HEAD = /* wgsl */ `
${wgslStruct('Loop', LOOP_LAYOUT)}
@group(0) @binding(0) var<uniform> U: Loop;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var live: texture_2d<f32>;
@group(0) @binding(3) var screen: texture_2d<f32>;
override FLIP_Y: f32 = 1.0;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) agc: f32,
};

fn corner(i: u32) -> vec2f {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  return p[i];
}

/* The plate as the camera and the screen carry it: display values, 0 to 1. */
fn liveAt(uv: vec2f) -> vec3f {
  let c = max(textureSampleLevel(live, samp, uv, 0.0).rgb, vec3f(0.0));
  return clamp(select(c, pow(c, vec3f(1.0 / 2.2)), U.physical > 0.5), vec3f(0.0), vec3f(1.0));
}

/* The key: bright parts of the plate cover the loop, or dark ones when it is
   negative. At either end nothing does, and the loop feeds on itself. */
fn keyOf(c: vec3f) -> f32 {
  let l = max(c.r, max(c.g, c.b));
  let at = abs(U.key) * 1.1 - 0.1;
  return smoothstep(at, at + 0.2, select(l, 1.0 - l, U.key < 0.0)) * step(abs(U.key), 0.999);
}
`;

export const LOOP_STEP_WGSL = `${HEAD}
@group(0) @binding(4) var last: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  let xy = corner(i);
  var out: VsOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  var sum = 0.0;
  for (var k = 0; k < 64; k = k + 1) {
    let p = (vec2f(f32(k % 8), f32(k / 8)) + 0.5) / 8.0;
    /* The brightest channel, not the luma: metered on luma, a wall of pure red
       is a third as bright as it looks, the gain never closed down on it, and
       forty red dots filled the frame to 0.99 in eight seconds. */
    let c = textureSampleLevel(screen, samp, p, 0.0).rgb;
    sum += max(c.r, max(c.g, c.b));
  }
  out.agc = min(1.0, ${LOOP_AGC_MEAN} / max(sum / 64.0, 0.001));
  return out;
}

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}

/* The screen, and the dark room round it: past its edge there is nothing to film.
   Loop Edge is a lens that vignettes: the picture falls away to black inside
   the oval the frame holds, sooner the further the dial is up, and at any
   setting above 0 it is black by the middle of each side, so no straight side
   of the frame is filmed (just above 0 the oval's own edge is nearly as hard
   as the frame's was: the dial is a switch there, and softens from it). A camera zoomed out films the whole screen, frame
   and all, and every trip lays that frame down again smaller and turned: the
   Mirror Loop films of 2026-12-23 were rectangles inside rectangles. At 0 the
   frame is as sharp as it was. */
fn screenAt(uv: vec2f) -> vec3f {
  let e = min(uv, 1.0 - uv);
  let inside = smoothstep(-0.002, 0.004, min(e.x, e.y));
  let d = length((uv - 0.5) * 2.0);
  // At 0 the two ends of the fall would meet, which a smoothstep may answer with anything: it is not asked.
  var round = 1.0;
  if (U.edge > 0.001) { round = 1.0 - smoothstep(1.0 - ${LOOP_EDGE_REACH} * U.edge, 1.0, d); }
  return textureSampleLevel(screen, samp, uv, 0.0).rgb * inside * round;
}

/* Where on the screen a point of the camera's frame looks. */
fn aim(uv: vec2f, turn: f32, mirror: f32) -> vec2f {
  var p = (uv - 0.5) * vec2f(U.aspect * mirror, 1.0);
  let c = cos(turn); let s = sin(turn);
  p = vec2f(c * p.x + s * p.y, c * p.y - s * p.x) / max(U.zoom, 0.05);
  return p / vec2f(U.aspect, 1.0) + 0.5 - vec2f(U.shiftX, U.shiftY);
}

fn brightness(c: vec3f) -> f32 { return max(c.r, max(c.g, c.b)); }

/* One view through the lens: the blurred picture, and the screen's overshoot
   where it differs from its wider surround (a peaking circuit is an unsharp
   mask, wound on a coil). The overshoot is the brightness's alone, as it is in
   a composite picture, whose colour is carried on too narrow a band to have
   any: peaked a channel at a time, a loop grows red, green and blue mazes over
   one another and they add up to white speckle. */
fn film(uv: vec2f, turn: f32, mirror: f32) -> vec3f {
  let at = aim(uv, turn, mirror);
  let px = vec2f(1.0 / U.aspect, 1.0) / 720.0;
  let r = max(U.focus, 0.35);
  var core = screenAt(at) * 2.0;
  var ring = 0.0;
  for (var k = 0; k < 6; k = k + 1) {
    /* Six taps make a hexagon, and a loop finds it: the first mazes grew in
       facets at sixty degrees. Turned a golden angle each trip, no direction
       is filmed twice running and the lens is round. */
    let a = f32(k) * 1.0471976 + f32(U.step % 1024u) * 2.3999632;
    core += screenAt(at + vec2f(cos(a), sin(a)) * px * r);
    // Half a step round from the core's six, so the twelve taps point twelve ways.
    ring += brightness(screenAt(at + vec2f(cos(a + 0.5235988), sin(a + 0.5235988)) * px * r * 3.2));
  }
  core = core / 8.0;
  let b = brightness(core);
  return core * max(b + (b - ring / 6.0) * U.peaking, 0.0) / max(b, 0.004);
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  var c = film(in.uv, U.turn, 1.0);
  if (U.glass > 0.001) {
    // Half-silvered: what one view gains the other loses, and the lens is
    // opened to make the brighter of the two whole again.
    let g = clamp(U.glass, 0.0, 1.0);
    c = (c * (1.0 - g) + film(in.uv, U.glassTurn, -1.0) * g) / max(1.0 - g, g);
  }
  c = max(c * U.gain * in.agc, vec3f(0.0));
  /* The screen: steeper than a straight line in the middle, flat at both ends,
     and taken on the brightness with the colour kept. Clipped a channel at a
     time, a loop above unity gain ends in white wherever two colours met. */
  let b = brightness(c);
  let v = min(b, 1.0);
  c = c * (v + U.contrast * v * (1.0 - v) * (2.0 * v - 1.0)) / max(b, 0.004);
  // The colour knob turns every hue the same way, about the grey axis.
  let k = vec3f(0.57735027);
  let ch = cos(U.hue); let sh = sin(U.hue);
  c = c * ch + cross(k, c) * sh + k * dot(k, c) * (1.0 - ch);
  let cell = vec2u(in.pos.xy);
  let n = pcg(cell.x ^ pcg(cell.y ^ pcg(U.step)));
  let noise = f32(n & 1023u) / 1023.0 - 0.5;
  c = c - ${LOOP_FLOOR} + noise * ${LOOP_NOISE * 2};
  /* The tube's lag, after the screen's knobs: what is left on the target is the
     picture as it was shown, and a hue turned or a gain taken each step, and
     not each trip, would be a different dial. A still picture is the same
     picture with it; one that moves trails a short comet. */
  c = mix(c, textureSampleLevel(last, samp, in.uv, 0.0).rgb, ${LOOP_LAG});
  let l = liveAt(in.uv);
  return vec4f(clamp(mix(c, l, keyOf(l)), vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

export const LOOP_VIEW_WGSL = `${HEAD}
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  let xy = corner(i);
  return VsOut(vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0), xy * 0.5 + 0.5, 1.0);
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let plain = textureSampleLevel(live, samp, in.uv, 0.0).rgb;
  let l = liveAt(in.uv);
  var loopLight = textureSampleLevel(screen, samp, in.uv, 0.0).rgb;
  // On Physical the screen is one more light in the room, and the finish takes the curve over all of it.
  if (U.physical > 0.5) { loopLight = pow(loopLight, vec3f(2.2)); }
  return vec4f(mix(plain, mix(loopLight, plain, keyOf(l)), clamp(U.amount, 0.0, 1.0)), 1.0);
}
`;

/** The last picture of a ring being replaced, onto the first layer of the new one. */
export const LOOP_COPY_WGSL = /* wgsl */ `
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var screen: texture_2d<f32>;
override FLIP_Y: f32 = 1.0;
struct VsOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  return VsOut(vec4f(p[i].x, p[i].y * FLIP_Y, 0.0, 1.0), p[i] * 0.5 + 0.5);
}
@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  return vec4f(textureSampleLevel(screen, samp, in.uv, 0.0).rgb, 1.0);
}
`;
