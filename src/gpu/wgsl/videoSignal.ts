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
 * order it happens: the glitch slips blocks of it, the colouriser (Paik and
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
 * and the pixel: nothing here is a recording of a glitch, and a frame drawn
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
  { name: 'glitch', type: 'f32', note: 'how much of the picture is slipped' },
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
  let c = (at(vec2f(x, y - dy)) + at(vec2f(x, y)) + at(vec2f(x, y + dy))) / 3.0;
  let h = min(max(c.r, max(c.g, c.b)), 1.0);
  let step = 1.0 / ${RASTER_SEGMENTS}.0;
  let e = at(vec2f(min(x + step, 1.0), y));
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

/* The glitch: some of the picture's rows of blocks are read from the wrong
   place, held for a sixth of a second and dealt again. Which rows and how far
   are the dice's; how many are the dial's, so at a kick more of it lets go. */
fn slipped(uv: vec2f) -> vec3f {
  if (U.glitch <= 0.001) { return vec3f(uv, 0.0); }
  let deal = u32(U.seconds * 6.0);
  var p = uv; var hit = 0.0;
  for (var k = 0u; k < 2u; k = k + 1u) {
    let rows = select(9.0, 34.0, k == 1u);
    let row = u32(floor(uv.y * rows));
    let col = u32(floor(uv.x * select(3.0, 7.0, k == 1u) + dice(row, deal, 40u + k)));
    if (dice(row, deal + k * 977u, col) < U.glitch * 0.45) {
      // Round the end of the line for a slipped block alone; anything else reads past the edge as the edge.
      p.x = fract(p.x + (dice(row, deal, 60u + k) - 0.5) * 0.5 * U.glitch);
      hit = max(hit, dice(col, row, deal + 90u));
    }
  }
  return vec3f(p, hit);
}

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
  let w = clamp(stepWidth, 0.02, 1.0);
  let i = floor(x);
  // The last step has nothing above it to blend into: past it was one colour more than the dial asked for.
  let band = min(i + smoothstep(1.0 - w, 1.0, x - i), U.bands - 1.0);
  // A little of the shading is left in each step, or the liquid is a paper cut-out.
  let t = band / max(U.bands - 1.0, 1.0);
  let hue = fract(U.bandTurn + 0.60 + t * 0.56);
  let rgb = clamp(abs(fract(vec3f(hue) + vec3f(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, vec3f(0.0), vec3f(1.0));
  return mix(vec3f(1.0), rgb, 0.94 - 0.35 * t * t) * smoothstep(0.0, 1.0, band) * (0.42 + 0.6 * t) * (0.82 + 0.26 * (x - i));
}

/* The picture before the tape, at a place on it. */
fn source(uv: vec2f) -> vec3f {
  let s = slipped(uv);
  var c = at(s.xy);
  if (s.z > 0.0) {
    // A block out of step has its colours out of step too.
    let d = 0.012 * U.glitch * (1.0 + 2.0 * s.z);
    c = vec3f(at(s.xy + vec2f(d, 0.0)).r, c.g, at(s.xy - vec2f(d, 0.0)).b);
    if (s.z > 0.72) { c = c.brg; }
  }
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
    c = source(uv);
  }
  return out3(c);
}
`;
