/**
 * The sound in the dish and the bubbles that shine in it, as kernels (PLAN
 * 34a-22-sonoluminescence; the numbers and one bubble's table are in
 * lib/sono.ts, the buffers in gpu/sonoPlate.ts).
 *
 * In the order they run in a step:
 *
 *   sonoBed    what the sound meets in each cell: the liquid's depth, the oil
 *              in it and what the bubbles there took last step; and the speed
 *              the bubbles' drag would hold the liquid to
 *   sonoWave   the sound, stepped through its own cycle (56 steps of it)
 *   sonoAmp    how hard it swings in each cell, and its phase
 *   sonoLive   which bubbles there are: births at the glass's crevices, and
 *              what each bubble does inside a cycle, from the table
 *   sonoMove   the pushes on each and where they take it; on the last turn,
 *              what each took from the sound, its drag and its light
 *   sonoGlow   that light spreading through the liquid, less what the dye takes
 *   sonoShow   the glow, as the texture the lens reads
 *   SONO_STREAK_WGSL  the bubbles themselves drawn as light, where they went
 *
 * The sound is a thin layer's: a few millimetres of liquid under a 54 mm
 * wavelength has no room for the pressure to differ from top to bottom, so
 * it is the plane wave equation with the depth inside it (Webster's horn
 * equation, in two directions):
 *
 *   (h / rho c^2) p_tt + loss = div( (h / rho) grad p ) + the sounder
 *
 * and a place where the liquid is deeper, or where oil lies in it, bends the
 * sound. That is how a hand or a beat reaches the light: it moves the
 * liquid, the standing wave moves, and the bubbles go to where it now is.
 */
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_METRES } from '../../lib/turntable';
import {
  SONO_ATM, SONO_BASE_LOSS, SONO_BIRTH_PA, SONO_BUBBLES, SONO_C, SONO_DEATH_PA, SONO_DISC_EDGE_M, SONO_DISC_M, SONO_ETA, SONO_HZ,
  SONO_LIFE_S, SONO_MERGE_M, SONO_N, SONO_OIL_C, SONO_OIL_RHO, SONO_REACH_M, SONO_RHO, SONO_RIM_M, SONO_ROWS, SONO_ROW_PA, SONO_SITES,
  SONO_SLOW, SONO_STEPS, SONO_STIR_MS, SONO_WAIT_S, SONO_WEIGHT,
} from '../../lib/sono';

export type SonoKernel = 'sonoBed' | 'sonoWave' | 'sonoAmp' | 'sonoLive' | 'sonoMove' | 'sonoGlow' | 'sonoShow';

/** Turns the bubbles move in, each step of the plate. */
export const SONO_TURNS = 2;
/** Half sweeps of sonoGlow a step: it starts from the last step's answer, which the light has barely left. */
export const SONO_GLOW_SWEEPS = 8;
/** The glow's numbers, per metre: how light wanders in a layer of liquid between two sheets (its step is about the layer's depth), how much leaves through them, and what one unit of dye takes (Beer and Lambert at the plate's own strength, 2.8 over 2 mm). */
export const SONO_GLOW_D = 0.0033;
export const SONO_GLOW_ESCAPE = 34;
export const SONO_GLOW_DYE = 1400;
/** How wide a bubble's light lands, as the blur of an eye or a lens, metres (one standard deviation). The bubble itself is a hundredth of a millimetre. */
export const SONO_STAR_M = 0.00013;

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};
const W = '@compute @workgroup_size(8, 8)';

const HEADER = /* wgsl */ `
struct SonoArgs {
  // drive: the sounder's push, atmospheres; seconds: one turn of the bubbles, on their own slowed clock; ours: the same on the plate's;
  // travel: plate widths a speed of 1 moves in one turn; tick: this step's number, for the dice; keep: what the eye keeps of a light over the step;
  // live: 1 while there is sound at all.
  drive: f32, seconds: f32, ours: f32, travel: f32, tick: f32, keep: f32, live: f32, spare: f32,
};
const N: i32 = ${SONO_N};
const NF: f32 = ${f(SONO_N)};
const DISH: f32 = ${f(DISH_METRES)};
const DX: f32 = ${f(DISH_METRES / SONO_N)};
const OMEGA: f32 = ${f(2 * Math.PI * SONO_HZ)};
const RHO: f32 = ${f(SONO_RHO)};
const RHOC2: f32 = ${f(SONO_RHO * SONO_C * SONO_C)};
const H0: f32 = ${f(DISH_GAP_METRES)};
const PI: f32 = 3.14159265;
// How the cells' sums are kept as whole numbers, so that adding them in any order gives the same picture twice.
const LOSS_ONE: f32 = 4096.0;
const DRAG_ONE: f32 = 1e9;
const LIGHT_ONE: f32 = 1e4;
fn cell(c: vec2i) -> u32 { let q = clamp(c, vec2i(0), vec2i(N - 1)); return u32(q.y * N + q.x); }
// Metres from the dish's middle.
fn placeOf(c: vec2i) -> vec2f { return (vec2f(c) + 0.5) * DX - 0.5 * DISH; }
`;

/** One bubble followed. `age` is below zero while its place waits for the next. */
const BUBBLE = /* wgsl */ `
struct Bubble { at: vec2f, was: vec2f, age: f32, swing: f32, light: f32, spare: f32 };
`;

/** Reading the sound and the table at a bubble. */
const AT_BUBBLE = /* wgsl */ `
struct Row { push: f32, drift: f32, radius: f32, rate: f32, loss: f32, light: f32 };
fn rowAt(pa: f32) -> Row {
  let t = clamp(pa / ${f(SONO_ROW_PA)}, 0.0, ${f(SONO_ROWS.length - 1)} - 0.001);
  let i = u32(t);
  let a = mix(rows[i * 2u], rows[i * 2u + 2u], t - f32(i));
  let b = mix(rows[i * 2u + 1u], rows[i * 2u + 3u], t - f32(i));
  return Row(a.x, a.y, a.z, a.w, b.x, b.y);
}
// (pressure in step with the sounder, a quarter cycle behind, depth, oil) between the four cells round a place.
fn soundAt(m: vec2f) -> vec4f {
  let p = clamp((m + 0.5 * DISH) / DX - 0.5, vec2f(0.0), vec2f(NF - 1.001));
  let i = vec2i(floor(p));
  let t = p - floor(p);
  return mix(mix(field[cell(i)], field[cell(i + vec2i(1, 0))], t.x), mix(field[cell(i + vec2i(0, 1))], field[cell(i + vec2i(1, 1))], t.x), t.y);
}
`;

export const SONO_KERNELS: Record<SonoKernel, string> = {
  /*
    The sound runs along the layer, so oil and water lying on each other
    carry it side by side: each adds its own depth over its own density to
    what the push moves, and its own depth over rho c^2 to what gives. The
    depth is the gap's, held between a quarter and twice the rest gap so a
    finger pressed to the glass is a wall and not a hole in the numbers.

    What the bubbles took is spread over the nine cells about each (a
    wavelength is 26): in one cell alone a crowd of them cut a hole in the
    sound sharper than the grid can carry.

    The drag. A bubble pushed through the liquid pushes the liquid, and a
    body force F on a column holds it to F h^2 / 12 eta against the glass.
    F itself is 12 pi eta times radius times speed (a bubble whose wall
    slips), so the water's thickness divides out. It is as slow as the
    bubbles' clock, and bends over at SONO_STIR_MS: their real streaming
    would mix a dish in seconds and leave no colours to light.
  */
  sonoBed: `${HEADER}
@group(0) @binding(0) var gap: texture_2d<f32>;
@group(0) @binding(1) var oil: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> sums: array<i32>;
@group(0) @binding(3) var<storage, read_write> bed: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> room: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> flow: array<vec2f>;
@group(0) @binding(6) var<uniform> A: SonoArgs;
fn bil(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  let size = vec2i(textureDimensions(t));
  let p = clamp(uv * vec2f(size) - 0.5, vec2f(0.0), vec2f(size - 1));
  let i = vec2i(floor(p));
  let w = p - floor(p);
  let j = min(i + 1, size - 1);
  return mix(mix(textureLoad(t, i, 0), textureLoad(t, vec2i(j.x, i.y), 0), w.x),
             mix(textureLoad(t, vec2i(i.x, j.y), 0), textureLoad(t, j, 0), w.x), w.y);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  let k = cell(c);
  let uv = (vec2f(c) + 0.5) / NF;
  let h = clamp(bil(gap, uv).x * ${f(DISH_GAP_FIELD_METRES)}, 0.25 * H0, 2.0 * H0);
  let share = clamp(bil(oil, uv).x, 0.0, 1.0);
  let moves = (h / H0) * (1.0 - share + share * ${f(SONO_RHO / SONO_OIL_RHO)});
  let gives = (h / H0) * (1.0 - share + share * ${f((SONO_RHO * SONO_C * SONO_C) / (SONO_OIL_RHO * SONO_OIL_C * SONO_OIL_C))});
  var took = 0.0;
  var drag = vec2f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let j = cell(c + vec2i(x, y)) * 4u;
      took += f32(sums[j]) / LOSS_ONE;
      drag += vec2f(f32(sums[j + 1u]), f32(sums[j + 2u])) / DRAG_ONE;
    }
  }
  took /= 9.0;
  drag /= 9.0;
  let r = length(placeOf(c));
  let sounder = 1.0 / (1.0 + exp((r - ${f(SONO_DISC_M)}) / ${f(SONO_DISC_EDGE_M)}));
  bed[k] = vec4f(moves, 1.0 / gives, (took + ${f(SONO_BASE_LOSS)}) * OMEGA, select(-1.0, sounder, r < ${f(SONO_RIM_M)}));
  // What the cell is to the bubbles and the glow: its depth, its oil, and its light as the eye keeps it.
  let now = f32(sums[k * 4u + 3u]) / LIGHT_ONE;
  room[k] = vec4f(h, share, mix(now, room[k].z, A.keep), 0.0);
  let u = PI * drag * ${f(SONO_WEIGHT / SONO_SLOW)} * H0 * H0 / (h * DX * DX);
  flow[k] = u / (1.0 + length(u) / ${f(SONO_STIR_MS)});
}`,

  /*
    Leapfrog, in place: a cell's next pressure needs its neighbours' present
    one and only its own last one, so the next is written over the last. Two
    cells share a face by the harmonic mean of what each lets through, which
    is never more than twice either, and with that no depth beside another
    can make a step too long for its cell: SONO_STEPS is set so that the
    fastest liquid crosses under half a cell in one.
  */
  sonoWave: `${HEADER}
@group(0) @binding(0) var<uniform> A: SonoArgs;
// The sounder's place in its cycle.
@group(0) @binding(1) var<uniform> beat: vec4f;
@group(0) @binding(2) var<storage, read> bed: array<vec4f>;
@group(0) @binding(3) var<storage, read> now: array<f32>;
@group(0) @binding(4) var<storage, read_write> next: array<f32>;
const DT: f32 = ${f(1 / (SONO_HZ * SONO_STEPS))};
const CR2: f32 = ${f((SONO_C / (SONO_HZ * SONO_STEPS) / (DISH_METRES / SONO_N)) ** 2)};
fn across(k: u32, o: u32, p: f32) -> f32 {
  let a = bed[k].x;
  let b = bed[o].x;
  return 2.0 * a * b / (a + b) * (now[o] - p);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  let k = cell(c);
  let here = bed[k];
  if (here.w < 0.0) { next[k] = 0.0; return; }
  let p = now[k];
  let bend = (across(k, k - 1u, p) + across(k, k + 1u, p) + across(k, k - ${SONO_N}u, p) + across(k, k + ${SONO_N}u, p)) * here.y;
  let a = 0.5 * here.z * DT;
  let push = A.drive * beat.x * here.w * ${f(SONO_ATM * (2 * Math.PI / SONO_STEPS) ** 2)};
  next[k] = (2.0 * p - (1.0 - a) * next[k] + CR2 * bend + push) / (1.0 + a);
}`,

  /*
    A wave of one pitch is two numbers in each cell, how hard it swings and
    when, and two moments of it a known time apart give both. Halfway between
    them it is their mean and a quarter cycle on it is their difference, each
    over how far the cycle turned between.
  */
  sonoAmp: `${HEADER}
@group(0) @binding(0) var<storage, read> now: array<f32>;
@group(0) @binding(1) var<storage, read> before: array<f32>;
@group(0) @binding(2) var<storage, read> room: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> field: array<vec4f>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let k = cell(vec2i(id.xy));
  let p = now[k];
  let q = before[k];
  field[k] = vec4f((p + q) * ${f(0.5 / Math.cos(Math.PI / SONO_STEPS))}, (q - p) * ${f(0.5 / Math.sin(Math.PI / SONO_STEPS))}, room[k].x, room[k].y);
}`,

  /*
    A bubble starts where a crevice in the glass holds a little gas and the
    sound pulls on it past an atmosphere. In oil none does: it is some thirty
    times as thick, and holds a bubble's wall back from ever falling in.
  */
  sonoLive: `${HEADER}${BUBBLE}
struct Turn { first: f32, last: f32, a: f32, b: f32 };
@group(0) @binding(0) var<uniform> A: SonoArgs;
@group(0) @binding(1) var<uniform> turn: Turn;
@group(0) @binding(2) var<storage, read> field: array<vec4f>;
@group(0) @binding(3) var<storage, read> rows: array<vec4f>;
@group(0) @binding(4) var<storage, read> sites: array<vec2f>;
@group(0) @binding(5) var<storage, read_write> bubbles: array<Bubble>;
// (where, how fast its volume swings, age), as the others feel it.
@group(0) @binding(6) var<storage, read_write> near: array<vec4f>;
${AT_BUBBLE}
fn dice(slot: u32, salt: u32) -> f32 {
  var v = vec3u(slot, u32(A.tick), salt) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  return f32(v.x >> 8u) / 16777216.0;
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= ${SONO_BUBBLES}u) { return; }
  var b = bubbles[i];
  if (turn.first > 0.5) { b.was = b.at; }
  if (b.age < 0.0) {
    b.age += A.ours;
    if (b.age >= 0.0) {
      let seat = sites[i % ${SONO_SITES}u];
      let s = soundAt(seat);
      if (A.live > 0.5 && length(s.xy) > ${f(SONO_BIRTH_PA)} && s.w < 0.5) {
        b.at = seat + (vec2f(dice(i, 1u), dice(i, 2u)) - 0.5) * 6e-4;
        b.was = b.at;
        b.age = 0.0;
      } else { b.age = -1e-3 - dice(i, 3u) * 0.3; }
    }
  }
  b.light = 0.0;
  b.swing = 0.0;
  if (b.age >= 0.0) {
    b.swing = length(soundAt(b.at).xy);
    let row = rowAt(b.swing);
    b.light = row.light;
    near[i] = vec4f(b.at, row.rate, b.age);
  } else { near[i] = vec4f(0.0, 0.0, 0.0, -1.0); }
  bubbles[i] = b;
}`,

  /*
    The pushes. From the sound: its volume against the slope of the pressure,
    in step (toward where it swings harder, or away past 1.7 atmospheres) and
    a quarter cycle behind (away from the sounder). From each other bubble:
    density times both volumes' rates over 4 pi d^2, the pull of two sources
    in open water, and past the layer's own depth h twice that over h d, where
    the two sheets of glass hold the swelling in the plane. The pull between
    is a row of mirrored bubbles, one a depth above the next, summed: the cube
    root of the two laws' cubes is within 4% of that sum at every distance,
    and the two laws added were half as much again too strong at one depth. Between
    bubbles that touch it is the size of the pair that counts, not their
    middles, hence the third of a millimetre that is never closer. Against
    them all: 12 pi eta times radius times speed.
  */
  sonoMove: `${HEADER}${BUBBLE}
struct Turn { first: f32, last: f32, a: f32, b: f32 };
@group(0) @binding(0) var<uniform> A: SonoArgs;
@group(0) @binding(1) var<uniform> turn: Turn;
@group(0) @binding(2) var<storage, read> field: array<vec4f>;
@group(0) @binding(3) var<storage, read> rows: array<vec4f>;
@group(0) @binding(4) var<storage, read> near: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> bubbles: array<Bubble>;
@group(0) @binding(6) var<storage, read_write> sums: array<atomic<i32>>;
@group(0) @binding(7) var vel: texture_2d<f32>;
${AT_BUBBLE}
const REACH: f32 = ${f(SONO_REACH_M)};
fn carried(m: vec2f) -> vec2f {
  let size = vec2i(textureDimensions(vel));
  let p = clamp((m / DISH + 0.5) * vec2f(size) - 0.5, vec2f(0.0), vec2f(size - 1));
  let i = vec2i(floor(p));
  let w = p - floor(p);
  let j = min(i + 1, size - 1);
  return mix(mix(textureLoad(vel, i, 0), textureLoad(vel, vec2i(j.x, i.y), 0), w.x),
             mix(textureLoad(vel, vec2i(i.x, j.y), 0), textureLoad(vel, j, 0), w.x), w.y).xy * A.travel * DISH;
}
fn add(j: u32, v: f32) { atomicAdd(&sums[j], i32(round(v))); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= ${SONO_BUBBLES}u) { return; }
  var b = bubbles[i];
  if (b.age < 0.0) { return; }
  let me = near[i];
  let s = soundAt(me.xy);
  let e = vec2f(DX, 0.0);
  let gx = (soundAt(me.xy + e.xy).xy - soundAt(me.xy - e.xy).xy) / (2.0 * DX);
  let gy = (soundAt(me.xy + e.yx).xy - soundAt(me.xy - e.yx).xy) / (2.0 * DX);
  let pa = max(length(s.xy), 1.0);
  let row = rowAt(pa);
  let slope = vec2f(dot(s.xy, gx), dot(s.xy, gy)) / pa;
  let phase = vec2f(s.x * gx.y - s.y * gx.x, s.x * gy.y - s.y * gy.x) / pa;
  var force = row.push * slope + row.drift * phase;
  var merged = false;
  for (var o = 0u; o < ${SONO_BUBBLES}u; o++) {
    let it = near[o];
    if (it.w < 0.0 || o == i) { continue; }
    let d = it.xy - me.xy;
    let d2 = dot(d, d);
    if (d2 > 4.0 * REACH * REACH) { continue; }
    let r = sqrt(d2) + 1e-9;
    let open = 1.0 / (d2 + 9e-8);
    let shut = 2.0 * sqrt(open) / s.z;
    force += d / r * (RHO / (4.0 * PI) * me.z * it.z * pow(open * open * open + shut * shut * shut, 1.0 / 3.0) * exp(-d2 / (REACH * REACH)));
    if (d2 < ${f(SONO_MERGE_M * SONO_MERGE_M)} && (it.w > me.w || (it.w == me.w && o < i))) { merged = true; }
  }
  var v = force / (12.0 * PI * ${f(SONO_ETA)} * row.radius);
  v *= min(1.0, 3.0 / (length(v) + 1e-9));
  let go = v * A.seconds;
  b.at = me.xy + go * min(1.0, 1.5e-3 / (length(go) + 1e-12)) + carried(me.xy);
  b.age += A.ours;
  if (turn.last > 0.5) {
    // Shared among the four cells round it, each by how near it is.
    let p = clamp((b.at + 0.5 * DISH) / DX - 0.5, vec2f(0.0), vec2f(NF - 1.001));
    let c = vec2i(floor(p));
    let t = p - floor(p);
    let took = min(row.loss * ${f(SONO_WEIGHT)} / (s.z * DX * DX * pa * pa / (2.0 * RHOC2)) / OMEGA, 100.0) * LOSS_ONE;
    let drag = v * row.radius * DRAG_ONE;
    for (var y = 0; y < 2; y++) {
      for (var x = 0; x < 2; x++) {
        let w = select(1.0 - t.x, t.x, x == 1) * select(1.0 - t.y, t.y, y == 1);
        let j = cell(c + vec2i(x, y)) * 4u;
        add(j, took * w);
        add(j + 1u, drag.x * w);
        add(j + 2u, drag.y * w);
        add(j + 3u, b.light * w * LIGHT_ONE);
      }
    }
  }
  if (merged || pa < ${f(SONO_DEATH_PA)} || s.w > 0.5 || b.age > ${f(SONO_LIFE_S)} || length(b.at) > ${f(SONO_RIM_M - 0.001)}) {
    b.age = -1e-3 - fract(b.at.x * 91733.0 + b.at.y * 57731.0) * ${f(SONO_WAIT_S)};
    if (turn.last < 0.5) { b.light = 0.0; }
  }
  bubbles[i] = b;
}`,

  /*
    Light loose in the layer wanders, leaves through the glass, or ends in
    the dye: D lap(g) - (escape + dye) g + source = 0, for each primary. Red
    cells then black, in place, from the last step's answer.
  */
  sonoGlow: `${HEADER}
@group(0) @binding(0) var dye: texture_2d<f32>;
@group(0) @binding(1) var<storage, read> room: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> glow: array<vec4f>;
@group(0) @binding(3) var<uniform> sweep: vec4f;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  if (((c.x + c.y) & 1) != i32(sweep.x)) { return; }
  let k = cell(c);
  if (length(placeOf(c)) > ${f(SONO_RIM_M)}) { glow[k] = vec4f(0.0); return; }
  let size = vec2i(textureDimensions(dye));
  // Four of the plate's own cells in this one, and not their mean's place: a thread of dye is thinner than a cell here.
  var takes = vec3f(0.0);
  for (var y = 0; y < 2; y++) {
    for (var x = 0; x < 2; x++) {
      let p = vec2i((vec2f(c) + 0.25 + 0.5 * vec2f(f32(x), f32(y))) / NF * vec2f(size));
      takes += max(textureLoad(dye, clamp(p, vec2i(0), size - 1), 0).rgb, vec3f(0.0)) * 0.25;
    }
  }
  let side = ${f(SONO_GLOW_D)} / (DX * DX);
  let round = glow[cell(c + vec2i(1, 0))].rgb + glow[cell(c - vec2i(1, 0))].rgb + glow[cell(c + vec2i(0, 1))].rgb + glow[cell(c - vec2i(0, 1))].rgb;
  // The light of the cell over its floor, per square millimetre, as the streaks are.
  let source = vec3f(room[k].z / (DX * DX * 1e6)) * ${f(SONO_GLOW_ESCAPE)};
  glow[k] = vec4f((source + side * round) / (4.0 * side + ${f(SONO_GLOW_ESCAPE)} + ${f(SONO_GLOW_DYE)} * takes), 1.0);
}`,

  sonoShow: `${HEADER}
@group(0) @binding(0) var<storage, read> glow: array<vec4f>;
@group(0) @binding(1) var shown: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) { textureStore(shown, vec2i(id.xy), glow[cell(vec2i(id.xy))]); }`,
};

/**
 * The bubbles as the eye takes them in: each a point of light that crossed a
 * line this step, laid down as that line with the eye's own blur. What a
 * bubble gives in the step is shared along the line, so one that holds still
 * is a star and one that flies is a faint thread, with the same light in
 * both. Lights add, in any order.
 */
export const SONO_STREAK_WGSL = /* wgsl */ `${HEADER}${BUBBLE}
@group(0) @binding(0) var<uniform> A: SonoArgs;
@group(0) @binding(1) var<storage, read> bubbles: array<Bubble>;
struct Out { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) line: vec2f };
const SPREAD: f32 = ${f(SONO_STAR_M)};
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Out {
  let b = bubbles[i];
  let d = b.at - b.was;
  let len = length(d);
  let along = select(vec2f(1.0, 0.0), d / max(len, 1e-9), len > 1e-7);
  let side = vec2f(-along.y, along.x);
  let corner = vec2f(f32(v & 1u), f32(v >> 1u));
  let m = vec2f(mix(-3.5 * SPREAD, len + 3.5 * SPREAD, corner.x), mix(-3.5 * SPREAD, 3.5 * SPREAD, corner.y));
  let uv = (b.was + along * m.x + side * m.y) / DISH + 0.5;
  let light = b.light * (1.0 - A.keep);
  var out: Out;
  out.pos = select(vec4f(2.0, 2.0, 0.0, 1.0), vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0), light > 0.0);
  out.at = m / SPREAD;
  out.line = vec2f(len / SPREAD, light);
  return out;
}
// The normal law's sum up to x (the tanh form is within 2% of it, which no eye sees in a star's edge).
// Six widths out it has long been 0 or 1, and held there: a graphics chip makes tanh from two exponentials,
// and past about 90 both are infinite and their ratio is not a number. A bubble that crossed 3 mm in a step
// left black dashes along its trail that way, in the first picture this lens ever drew.
fn upTo(at: f32) -> f32 {
  let x = clamp(at, -6.0, 6.0);
  return 0.5 + 0.5 * tanh(0.8 * x + 0.045 * x * x * x);
}
@fragment fn fs(q: Out) -> @location(0) vec4f {
  let len = max(q.line.x, 1e-3);
  let run = select((upTo(q.at.x) - upTo(q.at.x - len)) / len, exp(-0.5 * q.at.x * q.at.x) * 0.39894228, len < 0.05);
  // Per square millimetre of the dish.
  return vec4f(q.line.y * run * exp(-0.5 * q.at.y * q.at.y) * 0.39894228 / (SPREAD * SPREAD * 1e6), 0.0, 0.0, 1.0);
}`;

/** What the eye keeps of the light already there: the target times the blend constant. */
export const SONO_FADE_WGSL = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32((v << 1u) & 2u) * 2.0 - 1.0, f32(v & 2u) * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs() -> @location(0) vec4f { return vec4f(0.0); }`;
