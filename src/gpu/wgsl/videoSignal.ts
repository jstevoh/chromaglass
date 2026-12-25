/**
 * Analogue video in WGSL (PLAN 59-19b): the picture as a signal, one line
 * after another down a wire, and the machines that were built to abuse it.
 *
 * Two passes. `RASTER_WGSL` is the scan processor (Rutt and Etra, 1973): the
 * picture's own brightness is fed to the beam's vertical deflection, so each
 * scan line is drawn as a ridge and the plate stands up as a landscape. It is
 * geometry and not a filter, because the machine moved the beam and not the
 * picture: lines cross, bunch up into light and leave black where they part.
 *
 * `SIGNAL_WGSL` is everything that happens to the picture on the wire, in the
 * order it happens: the set loses its sync and a stretch of
 * lines leans away, the colouriser (Paik and
 * Abe, 1969; Sandin, 1973) throws its colours away and gives each step of
 * brightness one of its own, and the tape records what is left. A tape is
 * worn the way tapes are:
 *
 *   tear    each line starts late or early, worst at the top where the heads
 *           change over, and in a band the tracking has lost
 *   roll    the picture slides past its own blanking bar
 *   smear   colour is recorded on an eighth of the band brightness has, and
 *           late: it runs to the right of the thing it belongs to
 *   snow    noise a line high and a few dots wide, and dropouts, where the
 *           oxide has gone and the head reads white
 *   lines   the tube's beam, thinner where it is dim
 *
 * All of it is a function of the settings, the seconds the show has played
 * and the pixel: nothing here is a recording of a fault, and a frame drawn
 * twice is the same frame. The noise is re-rolled thirty times a second, a
 * frame of video, and not at the display's rate.
 *
 * (No backticks inside the WGSL: one ends the template literal holding it.)
 */
import { layOut, wgslStruct, type Field } from '../uniforms';

export const SIGNAL_FIELDS: Field[] = [
  { name: 'resolution', type: 'vec2f' },
  { name: 'physical', type: 'f32', note: '1 when the picture is light (Light = Physical) and not display values' },
  { name: 'seconds', type: 'f32', note: 'the show has played, wrapped at an hour' },
  { name: 'field', type: 'u32', note: 'the frame of video, thirty a second: what the noise is re-rolled on' },
  { name: 'raster', type: 'f32', note: 'how much of the picture is drawn by the deflected beam' },
  { name: 'rasterLines', type: 'f32', note: 'the scan lines it is drawn with' },
  { name: 'rasterHeight', type: 'f32', note: 'how far full white lifts a line, frame heights' },
  { name: 'rasterSmooth', type: 'f32', note: 'the deflection amplifier bandwidth: how far along the line the lift is averaged, 0 a point' },
  { name: 'glitch', type: 'f32', note: 'how often and how far the set loses its sync (the dial is Lost Sync)' },
  { name: 'colorizer', type: 'f32' },
  { name: 'bands', type: 'f32', note: 'the steps of brightness that get a colour each' },
  { name: 'bandTurn', type: 'f32', note: 'the colours turned round the wheel, 0 to 1' },
  { name: 'tape', type: 'f32', note: 'the tape: how much of all below' },
  { name: 'tear', type: 'f32' },
  { name: 'roll', type: 'f32', note: 'where the picture has rolled to, 0 to 1 of a frame' },
  { name: 'bar', type: 'f32', note: 'the blanking bar let into the picture, a share of the frame: 0 is a held picture' },
  { name: 'smear', type: 'f32' },
  { name: 'snow', type: 'f32' },
  { name: 'lines', type: 'f32' },
];
export const SIGNAL_LAYOUT = layOut(SIGNAL_FIELDS);

/** The lines of a field of video: what a tape and a tube draw, whatever the wall is. */
export const TAPE_LINES = 240;
/** The most scan lines the raster can be asked for, and the segments each is drawn in. */
export const RASTER_LINES_MAX = 240, RASTER_SEGMENTS = 320;
/** The blanking bar between two rolled frames, a share of the frame. */
export const BLANKING = 0.07;

const HEAD = /* wgsl */ `
${wgslStruct('Signal', SIGNAL_LAYOUT)}
@group(0) @binding(0) var<uniform> U: Signal;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var picture: texture_2d<f32>;
override FLIP_Y: f32 = 1.0;

/* The picture as the wire carries it: display values. A highlight past white stays past it. */
fn at(uv: vec2f) -> vec3f {
  let c = max(textureSampleLevel(picture, samp, uv, 0.0).rgb, vec3f(0.0));
  return select(c, pow(c, vec3f(1.0 / 2.2)), U.physical > 0.5);
}
fn out3(c: vec3f) -> vec4f {
  let v = max(c, vec3f(0.0));
  return vec4f(select(v, pow(v, vec3f(2.2)), U.physical > 0.5), 1.0);
}
`;

export const RASTER_WGSL = `${HEAD}
struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) colour: vec3f,
  @location(2) across: f32,
};

/* Instance 0 is the picture under the lines, what the Raster dial leaves of it; the rest are a line each. */
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> VsOut {
  var o: VsOut;
  if (n == 0u) {
    let q = vec2f(f32(min(v, 3u) / 2u), f32(min(v, 3u) % 2u));
    o.pos = vec4f((q.x * 2.0 - 1.0), (q.y * 2.0 - 1.0) * FLIP_Y, 0.0, 1.0);
    o.uv = q; o.across = 2.0;
    return o;
  }
  let lines = max(U.rasterLines, 1.0);
  let x = f32(v / 2u) / ${RASTER_SEGMENTS}.0;
  let side = f32(v % 2u) * 2.0 - 1.0;
  let y = (f32(n - 1u) + 0.5) / lines;
  /* A line is as thick as what it covers: three taps of its own height, or a
     drop between two lines is on neither and winks as it drifts across them. */
  let dy = 0.33 / lines;
  let step = 1.0 / ${RASTER_SEGMENTS}.0;
  var c = (at(vec2f(x, y - dy)) + at(vec2f(x, y)) + at(vec2f(x, y + dy))) / 3.0;
  var e = at(vec2f(min(x + step, 1.0), y));
  /* The deflection amplifier has a bandwidth, and Relief Smooth is how narrow:
     the lift is the picture averaged along the line, thirteen taps under a
     triangle up to three segments either way. A line is drawn in segments and
     its lift was read at one point of each, so over a liquid finer than a
     segment every point fell on a different grain and the line was a
     sawtooth, a tooth a segment (the Scan Relief films of 2026-12-23). At 0
     nothing here runs and the lift is the point it was. */
  if (U.rasterSmooth > 0.001) {
    c = vec3f(0.0); e = vec3f(0.0);
    for (var k = -6; k <= 6; k = k + 1) {
      let w = (7.0 - abs(f32(k))) / 49.0;
      let xk = clamp(x + f32(k) * 0.5 * step * U.rasterSmooth, 0.0, 1.0);
      c += w * (at(vec2f(xk, y - dy)) + at(vec2f(xk, y)) + at(vec2f(xk, y + dy))) / 3.0;
      e += w * at(vec2f(min(xk + step, 1.0), y));
    }
  }
  let h = min(max(c.r, max(c.g, c.b)), 1.0);
  let slope = (min(max(e.r, max(e.g, e.b)), 1.0) - h) * U.rasterHeight / step * U.resolution.y / max(U.resolution.x, 1.0);
  /* The beam crosses a steep place faster and leaves less light on it. */
  let light = (0.09 + 1.25 * h) / sqrt(1.0 + 0.35 * slope * slope);
  let half = max(0.75 / max(U.resolution.y, 1.0), 0.26 / lines) * (0.55 + 0.6 * h);
  let up = y + (h - 0.35) * U.rasterHeight + side * half;
  o.pos = vec4f(x * 2.0 - 1.0, (up * 2.0 - 1.0) * FLIP_Y, 0.0, 1.0);
  o.uv = vec2f(x, y);
  // The dye's own colour at full strength, and the bare plate the tube's faint blue-white.
  o.colour = mix(vec3f(0.62, 0.78, 1.0), c / max(max(c.r, max(c.g, c.b)), 0.02), smoothstep(0.02, 0.12, h)) * light;
  o.across = side;
  return o;
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  if (in.across > 1.5) { return vec4f(textureSampleLevel(picture, samp, in.uv, 0.0).rgb * (1.0 - U.raster), 1.0); }
  let beam = 1.0 - in.across * in.across;
  return vec4f(out3(in.colour * beam).rgb * U.raster, 0.0);
}
`;

export const SIGNAL_WGSL = `${HEAD}
struct VsOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  return VsOut(vec4f(p[i].x, p[i].y * FLIP_Y, 0.0, 1.0), p[i] * 0.5 + 0.5);
}

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn dice(a: u32, b: u32, c: u32) -> f32 { return f32(pcg(a ^ pcg(b ^ pcg(c)))) / 4294967295.0; }
/* Smooth along one axis, for a line's timing error, which drifts and does not jump. */
fn wander(x: f32, salt: u32) -> f32 {
  let i = floor(x); let f = x - i; let k = f * f * (3.0 - 2.0 * f);
  return mix(dice(u32(i32(i) + 65536), salt, 7u), dice(u32(i32(i) + 65537), salt, 7u), k) * 2.0 - 1.0;
}

/* Sync lost (the Lost Sync dial, the glitch setting). A set finds the start of each line
   by a pulse in the signal, and when it misses some the lines below start late,
   further each line, until its flywheel pulls them home: so a break is a place
   where the picture leans away in one curve and comes back, and never a
   rectangle. The first of these was rectangles, blocks read from the wrong
   place six times a second. That is how a file breaks, and the owner wants
   effects as analogue as they can be (2026-12-23). Three breaks at most, each
   with its own place, length and side for the second or so it lasts.

   x is how far the line has gone, y how far this line is out of lock, 0 to 1.
   A function of the line alone, so it is read once a pixel and not once a tap. */
fn breakAt(down: f32) -> vec2f {
  if (U.glitch <= 0.001) { return vec2f(0.0); }
  var off = 0.0; var loose = 0.0;
  for (var k = 0u; k < 3u; k = k + 1u) {
    let t = U.seconds / (0.85 + 0.31 * f32(k)) + 0.37 * f32(k);
    let life = u32(t); let a = fract(t);
    let much = clamp(U.glitch * 1.7 - 0.75 * dice(life, k, 60u), 0.0, 1.0)
      * smoothstep(0.0, 0.16, a) * (1.0 - smoothstep(0.3, 1.0, a));
    let d = max((down - 1.1 * dice(life, k, 61u) + 0.15) / (0.05 + 0.10 * dice(life, k, 62u)), 0.0);
    let bend = d * exp(1.0 - d);
    off += select(-1.0, 1.0, dice(life, k, 63u) > 0.4) * 0.24 * much * bend * bend;
    loose = max(loose, min(1.6 * much * bend, 1.0));
  }
  let line = floor(down * ${TAPE_LINES}.0);
  return vec2f(off + 0.012 * loose * wander(line * 0.33 + U.seconds * 17.0, 67u), loose);
}
var<private> broken: vec2f = vec2f(0.0);

/* Each step of brightness its own colour, black left black: a wall lit to
   its corners by a machine is a lamp, and there is no liquid in it. */
fn stepOf(c: vec3f) -> f32 {
  return pow(clamp(dot(c, vec3f(0.299, 0.587, 0.114)) * 1.15, 0.0, 0.9999), 0.7) * U.bands;
}
/* How much of a step a pixel spans here, taken once: the tape reads the
   picture sixteen times to a pixel, and a derivative between those is of nothing. */
var<private> stepWidth: f32 = 0.05;
fn colorize(c: vec3f) -> vec3f {
  let x = stepOf(c);
  /* The upper part of a step runs into the next. A colouriser's comparators are
     amplifiers driven hard and not switches, and an edge a pixel wide between
     two flat colours is a computer's map of a thing (2026-12-23). */
  let w = clamp(stepWidth, 0.6, 1.0);
  let i = floor(x);
  // The last step has none above it to run into, and keeps its shading to white.
  let on = select(smoothstep(1.0 - w, 1.0, x - i), 0.0, i >= U.bands - 1.0);
  let band = i + on;
  // A little of the shading is left in each step, or the liquid is a paper cut-out; it has gone by the step's end, or each edge is a dark line.
  let shade = 0.82 + min(0.5 * (x - i), 0.26) * (1.0 - on);
  let t = band / max(U.bands - 1.0, 1.0);
  let hue = fract(U.bandTurn + 0.60 + t * 0.56);
  let rgb = clamp(abs(fract(vec3f(hue) + vec3f(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, vec3f(0.0), vec3f(1.0));
  return mix(vec3f(1.0), rgb, 0.94 - 0.35 * t * t) * smoothstep(0.0, 1.0, band) * (0.42 + 0.6 * t) * shade;
}

/* The picture before the tape, at a place on it. */
fn source(uv: vec2f) -> vec3f {
  var c: vec3f;
  if (U.glitch > 0.001) {
    // Off the side of the picture is the blanking between two lines, and then the next line's start.
    // The tape's own reads past the edge are the edge, as they are with no break: only a break brings the blanking in.
    let u = clamp(uv.x, 0.0, 1.0);
    let x = select(u, fract((u - broken.x) / 1.05) * 1.05, abs(broken.x) > 0.0002);
    let lit = 1.0 - smoothstep(1.0, 1.006, x);
    // The same signal come a second way, a little later: a ghost to the right of everything.
    let g = 0.16 * U.glitch + 0.34 * broken.y;
    c = (at(vec2f(min(x, 1.0), uv.y)) + g * at(vec2f(max(x - 0.028, 0.0), uv.y))) / (1.0 + g) * lit;
    /* Colour is a phase against a burst at the head of the line. A line out of
       lock has none to go by, and its hues run round the wheel along it and
       down. Grey has no hue to lose, and where the wheel stands
       opposite the true hue the two cancel and the dye goes pale. */
    let q = yiq(c); let turn = 6.2831853 * (uv.y * 5.0 + uv.x * 0.7 + U.seconds * 0.8);
    let spun = vec2f(q.y * cos(turn) - q.z * sin(turn), q.y * sin(turn) + q.z * cos(turn));
    c = max(rgbOf(vec3f(q.x, mix(q.yz, spun, 0.85 * broken.y))), vec3f(0.0));
  } else { c = at(uv); }
  if (U.colorizer > 0.001) { c = mix(c, colorize(c), U.colorizer); }
  return c;
}

fn yiq(c: vec3f) -> vec3f {
  return vec3f(dot(c, vec3f(0.299, 0.587, 0.114)), dot(c, vec3f(0.596, -0.274, -0.322)), dot(c, vec3f(0.211, -0.523, 0.312)));
}
fn rgbOf(c: vec3f) -> vec3f {
  return vec3f(c.x + 0.956 * c.y + 0.621 * c.z, c.x - 0.272 * c.y - 0.647 * c.z, c.x - 1.106 * c.y + 1.703 * c.z);
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let tape = clamp(U.tape, 0.0, 1.0);
  if (U.colorizer > 0.001) { stepWidth = fwidth(stepOf(at(in.uv))); }
  var uv = in.uv;
  var c: vec3f;
  var blank = 0.0;
  var white = 0.0;
  var down = 1.0 - uv.y;
  if (tape > 0.001) {
    // A dot is as wide on a phone held upright as on a wall: so many to a height, not to a line.
    let aspect = U.resolution.x / max(U.resolution.y, 1.0);
    // Rolled: the frame and its blanking bar are one strip that slides past.
    if (U.bar > 0.0) {
      let strip = fract(down + U.roll) * (1.0 + U.bar);
      blank = smoothstep(1.0, 1.004, strip);
      down = min(strip, 1.0);
      uv.y = 1.0 - down;
    }
    let line = floor(down * ${TAPE_LINES}.0);
    let tear = U.tear * tape;
    broken = breakAt(down);
    // Where the heads change over, the first lines lean; where tracking is lost, a band of them lets go.
    let lean = exp(-down * 26.0) * (0.10 + 0.04 * wander(U.seconds * 2.3, 3u));
    let where_ = fract(U.seconds * 0.071 + 0.15 * wander(U.seconds * 0.31, 5u));
    let off = abs(down - (where_ * 1.3 - 0.15)) / 0.055;
    let band = exp(-off * off);
    let jitter = 0.0022 * wander(line * 0.21 + U.seconds * 9.0, 11u) + 0.0012 * (dice(u32(line), U.field, 13u) - 0.5);
    uv.x += tear * (jitter + lean + band * (0.05 * wander(line * 0.35 + U.seconds * 5.0, 17u) + 0.02 * (dice(u32(line), U.field, 19u) - 0.5)));

    /* Brightness on three megahertz, sharpened back by the machine until it
       rings; colour on less than half of one, and late. */
    let dot_ = 1.0 / (315.0 * aspect);
    let soft = (0.35 + 0.65 * U.smear) * tape;
    let y0 = yiq(source(uv));
    let yl = yiq(source(uv - vec2f(dot_, 0.0))).x; let yr = yiq(source(uv + vec2f(dot_, 0.0))).x;
    let yl2 = yiq(source(uv - vec2f(dot_ * 2.6, 0.0))).x; let yr2 = yiq(source(uv + vec2f(dot_ * 2.6, 0.0))).x;
    let blur = (2.0 * y0.x + yl + yr) * 0.25;
    let luma = mix(y0.x, blur + 0.45 * (blur - 0.5 * (yl2 + yr2)), soft);
    var chroma = vec2f(0.0); var sum = 0.0;
    for (var k = 0; k < 11; k = k + 1) {
      let t = f32(k) / 10.0;
      let w = exp(-t * 2.2) * smoothstep(-0.1, 0.12, t);
      let q = yiq(source(uv - vec2f((t * 0.052 * U.smear + 0.006 * soft - 0.004) * tape, 0.0)));
      chroma += q.yz * w; sum += w;
    }
    chroma = mix(y0.yz, chroma / sum, clamp(tape * 1.5, 0.0, 1.0));
    c = max(rgbOf(vec3f(luma, chroma)), vec3f(0.0));

    let snow = U.snow * tape;
    let cell = vec2u(u32(uv.x * 225.0 * aspect + 300.0), u32(line));
    let grit = dice(cell.x, cell.y, U.field) - 0.5;
    let tint = vec2f(dice(cell.x / 9u, cell.y / 2u, U.field + 31u), dice(cell.x / 9u, cell.y / 2u, U.field + 47u)) - 0.5;
    c += vec3f(grit * snow * (0.16 + 0.9 * band)) + rgbOf(vec3f(0.0, tint * snow * 0.10));
    // A dropout: one line in many, a stretch of it, white and dying away to the right.
    let from_ = dice(u32(line), U.field, 71u) * 1.2 - 0.1;
    let long_ = 0.03 + 0.12 * dice(u32(line), U.field, 73u);
    let run = (uv.x - from_) / long_;
    if (dice(u32(line), U.field, 79u) < snow * (0.012 + 0.30 * band) && run > 0.0 && run < 1.0) { white = (1.0 - run) * 0.75; }
    c = mix(c, vec3f(0.85), white);
    c *= 1.0 - blank;

    /* The tube's lines, one light for one light: where they are bright they
       touch. Not drawn where the wall has too few dots to a line to hold one. */
    let hold = smoothstep(2.0, 3.5, U.resolution.y / ${TAPE_LINES}.0);
    let phase = fract((1.0 - in.uv.y) * ${TAPE_LINES}.0) - 0.5;
    let deep = U.lines * tape * hold * (0.85 - 0.45 * clamp(luma, 0.0, 1.0));
    c *= 1.0 + deep * 0.9 * cos(phase * 6.2831853);
  } else {
    broken = breakAt(down);
    c = source(uv);
  }
  return out3(c);
}
`;
