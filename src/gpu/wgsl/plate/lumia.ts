/**
 * The lumia's light on the wall (PLAN 59-36). The machine and its law are in
 * lib/lumia.ts, whose numbers these are; `npm run lumia` holds this text to rays
 * thrown one at a time.
 *
 * Two halves. LUMIA_KERNEL works the light out once a frame on a coarse grid
 * (gpu/lumia.ts runs it), and LUMIA_WGSL is what the display reads it with. The
 * integral is some seven hundred sines a place: asked at every pixel it cost 26
 * times the noise it replaced (432 ms against 16 for 1024 x 1024 on software),
 * and the lamp is soft enough that LUMIA_ROWS rows hold all there is to see: its
 * half-width is over three of them.
 *
 * The grid crosses in a uniform buffer because the display's eight storage
 * buffers are all taken and so are its sixteen textures. Two half floats a cell,
 * four cells a vector, it just fits the 64 KB every device allows one.
 */
import { LUMIA_LAMP, LUMIA_LEVEL, LUMIA_RATE, LUMIA_SEGMENTS, LUMIA_SHEETS } from '../../../lib/lumia';

const f = (n: number) => { const s = String(n); return /[.e]/.test(s) ? s : `${s}.0`; };

/** One sheet as WGSL: its bends unrolled, so the compiler folds the constants. */
const sheet = (s: (typeof LUMIA_SHEETS)[number], i: number) => `
fn lumiaRay${i}(u: f32, y: f32, t: f32) -> vec2f {
  let ph = vec3f(${s.bends.map((b) => `${f(b.k)} * u + ${f(b.p)} + ${f(b.w)} * t`).join(', ')});
  let q = vec3f(${s.bends.map((b) => f(b.q)).join(', ')});
  let ay = vec3f(${s.bends.map((b) => f(b.a * b.q / b.k)).join(', ')});
  // v from y by Newton's steps: two, from the flat sheet's own answer.
  var v = y;
  var g = ph + q * v;
  for (var k = 0; k < 2; k++) {
    v -= (v + dot(ay, sin(g)) - y) / (1.0 + dot(ay * q, cos(g)));
    g = ph + q * v;
  }
  return vec2f(u + dot(vec3f(${s.bends.map((b) => f(b.a)).join(', ')}), sin(g)), abs(1.0 + dot(ay * q, cos(g))));
}
fn lumiaSheet${i}(p: vec2f, t: f32) -> f32 {
  let a = ${f(s.turn)} + ${f(s.rate)} * t;
  let c = cos(a);
  let n = sin(a);
  let x = p.x * c + p.y * n - ${f(s.at)};
  let y = p.y * c - p.x * n;
  let du = ${f(2 * s.half / LUMIA_SEGMENTS)};
  var e = 0.0;
  var r0 = lumiaRay${i}(${f(-s.half)}, y, t);
  var s0 = lumiaLit(x - r0.x);
  for (var j = 1; j <= ${LUMIA_SEGMENTS}; j++) {
    let r1 = lumiaRay${i}(${f(-s.half)} + du * f32(j), y, t);
    let s1 = lumiaLit(x - r1.x);
    let w = r1.x - r0.x;
    // The piece's metal over the wall it covers; a piece landing on one spot is the lamp's own shape there.
    var share = lumiaLampAt(x - 0.5 * (r0.x + r1.x));
    if (abs(w) > ${f(LUMIA_LAMP * 0.05)}) { share = (s0 - s1) / w; }
    e += du * share * 2.0 / (r0.y + r1.y);
    r0 = r1;
    s0 = s1;
  }
  return e;
}`;

/** The grid's cells across and up the picture, whatever its shape. */
export const LUMIA_COLUMNS = 160;
export const LUMIA_ROWS = 96;
/** The grid's bytes: two half floats a cell. */
export const LUMIA_BYTES = LUMIA_COLUMNS * LUMIA_ROWS * 4;

/** The machine itself: `lumiaWall(p, t)`, each glass's light at a place on the wall. */
export const LUMIA_LAW = /* wgsl */ `
/** How much of the lamp's width lies below d: the smooth step whose slope is lumiaLampAt. */
fn lumiaLit(d: f32) -> f32 { return smoothstep(${f(-LUMIA_LAMP)}, ${f(LUMIA_LAMP)}, d); }
/** The lamp's image on the wall, across: brightest in the middle, none past its half-width, and one in all. */
fn lumiaLampAt(d: f32) -> f32 {
  let z = clamp(d / ${f(LUMIA_LAMP)}, -1.0, 1.0);
  return ${f(0.75 / LUMIA_LAMP)} * (1.0 - z * z);
}
${LUMIA_SHEETS.map(sheet).join('\n')}

/** The two lamps' light on the wall at p (picture heights from the middle): x through the first glass, y through the second. */
fn lumiaWall(p: vec2f, t: f32) -> vec2f {
  return vec2f(${[0, 1].map((g) => LUMIA_SHEETS.map((s, i) => (s.glass === g ? `lumiaSheet${i}(p, t)` : '')).filter(Boolean).join(' + ')).join(', ')});
}
`;

/** The frame's light on the grid. `args`: the picture's width over its height, and the show's time. */
export const LUMIA_KERNEL = /* wgsl */ `
@group(0) @binding(0) var<uniform> args: vec4f;
@group(0) @binding(1) var<storage, read_write> wall: array<vec4u>;
${LUMIA_LAW}
fn cell(i: u32) -> u32 {
  let uv = (vec2f(f32(i % ${LUMIA_COLUMNS}u), f32(i / ${LUMIA_COLUMNS}u)) + 0.5) / vec2f(${f(LUMIA_COLUMNS)}, ${f(LUMIA_ROWS)});
  return pack2x16float(lumiaWall((uv - 0.5) * vec2f(args.x, 1.0), args.y * ${f(LUMIA_RATE)}) * ${f(LUMIA_LEVEL)});
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= ${LUMIA_COLUMNS * LUMIA_ROWS / 4}u) { return; }
  let i = id.x * 4u;
  wall[id.x] = vec4u(cell(i), cell(i + 1u), cell(i + 2u), cell(i + 3u));
}
`;

/** The display's half: the grid read back smooth, in the two glasses' colours. */
export const LUMIA_WGSL = /* wgsl */ `
@group(0) @binding(28) var<uniform> lumiaGrid: array<vec4u, ${LUMIA_COLUMNS * LUMIA_ROWS / 4}>;
fn lumiaCell(c: vec2i) -> vec2f {
  let at = clamp(c, vec2i(0), vec2i(${LUMIA_COLUMNS - 1}, ${LUMIA_ROWS - 1}));
  let i = at.y * ${LUMIA_COLUMNS} + at.x;
  return unpack2x16float(lumiaGrid[i / 4][i % 4]);
}
/** The lumia's light at uv: two coloured lamps off turning bent metal (lib/lumia.ts), graded. Read through a quadratic spline, since straight lines between cells crease along a fold. */
fn lumiaLight(uv: vec2f) -> vec3f {
  let g = uv * vec2f(${f(LUMIA_COLUMNS)}, ${f(LUMIA_ROWS)});
  let c = floor(g);
  let d = g - c - 0.5;
  let w0 = 0.5 * (0.5 - d) * (0.5 - d);
  let w1 = 0.75 - d * d;
  let w2 = 0.5 * (0.5 + d) * (0.5 + d);
  let wx = vec3f(w0.x, w1.x, w2.x);
  let wy = vec3f(w0.y, w1.y, w2.y);
  var e = vec2f(0.0);
  for (var y = 0; y < 3; y++) {
    for (var x = 0; x < 3; x++) { e += lumiaCell(vec2i(c) + vec2i(x - 1, y - 1)) * wx[x] * wy[y]; }
  }
  return gradeMix(U.lumiaA * e.x + U.lumiaB * e.y, U.mixGrade[5]);
}
`;
