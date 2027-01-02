/**
 * What the CPU needs to know about the plate, worked out on the GPU
 * (docs/webgpu-plan.md, P2).
 *
 * Four of the five things the app reads the whole field for are summaries:
 * how much dye there is (the evaporation regulator and the current pass both
 * want the mean), what colour the plate is on average (the text pour picks a
 * contrasting ink), whether there is anything on the plate at all, and how
 * fast the fastest part of it is moving (the macro detail pass). Bringing a
 * megabyte back to answer them is the wrong shape; this brings 32 bytes.
 *
 * Two dispatches: a fixed number of workgroups each stride over the field and
 * reduce their share, then one workgroup reduces those partials. The sums
 * stay small until the end, which keeps them accurate in 32-bit floats.
 */

import { OPEN_RIM } from '../../lib/turntable';

import { FOLD_LANE_WGSL, foldWgsl } from './fold';

const HEAD = /* wgsl */ `
struct StatsArgs {
  n: f32,              // the grid
  groups: u32,         // how many workgroups the first pass ran
  thinGap: f32,        // 1 on thin gap (measure inside the circular dish only), 0 on legacy plate
  pad: f32,
};
@group(0) @binding(0) var<uniform> A: StatsArgs;

const GROUP = 256u;
${FOLD_LANE_WGSL}
${foldWgsl('fold', 256, [{ name: 'sum', type: 'vec4f', op: 'add' }, { name: 'peak', type: 'vec4f', op: 'max' }])}
`;

export const STATS_KERNELS: Record<string, string> = {
  /** Each workgroup's share of the plate: the sum of the dye, and the peaks. */
  statsTiles: `${HEAD}
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> partials: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wid: vec3u, lane: FoldLane) {
  let n = u32(A.n);
  let total = n * n;
  let stride = GROUP * A.groups;
  var sum = vec4f(0.0);
  var peak = vec4f(0.0);
  var i = gid.x;
  loop {
    if (i >= total) { break; }
    let p = vec2i(i32(i % n), i32(i / n));
    let d = textureLoad(dye, p, 0);
    let v = textureLoad(vel, p, 0);
    if (A.thinGap < 0.5 || length((vec2f(p) + 0.5) / A.n - vec2f(0.5)) < ${OPEN_RIM.toFixed(2)}) {
      sum += d;
    }
    peak = max(peak, vec4f(d.a, abs(v.x), abs(v.y), length(v.xy)));
    i += stride;
  }
  let all = fold(lane, sum, peak);
  if (lid.x == 0u) {
    partials[wid.x * 2u] = all.sum;
    partials[wid.x * 2u + 1u] = all.peak;
  }
}`,

  /** The partials into one answer: sum in [0], peaks in [1]. */
  statsFold: `${HEAD}
@group(0) @binding(1) var<storage, read> partials: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> result: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_id) lid: vec3u, lane: FoldLane) {
  var sum = vec4f(0.0);
  var peak = vec4f(0.0);
  var i = lid.x;
  loop {
    if (i >= A.groups) { break; }
    sum += partials[i * 2u];
    peak = max(peak, partials[i * 2u + 1u]);
    i += GROUP;
  }
  let all = fold(lane, sum, peak);
  if (lid.x == 0u) {
    result[0] = all.sum;
    result[1] = all.peak;
  }
}`,
};

/** How many workgroups the first pass runs. */
export const STATS_GROUPS = 64;

const MOTION_HEAD = /* wgsl */ `
struct StatsArgs {
  n: f32,
  groups: u32,
  thinGap: f32,
  pad: f32,
};
@group(0) @binding(0) var<uniform> A: StatsArgs;

const GROUP = 256u;
${FOLD_LANE_WGSL}
${foldWgsl('foldMotion', 256, [{ name: 'a', type: 'vec4f', op: 'add' }, { name: 'b', type: 'vec4f', op: 'add' }])}
`;

/**
 * The plate's motion sums (docs/link.md, PLAN 61a-4), reduced in two passes
 * into 32 bytes: [0] holds (spin, arm, speedSum, cells) inside the dish on a
 * thin gap or across the square plate otherwise; [1] holds (ink, driftX, driftY, 0)
 * weighted by dye alpha over the full grid. Kept separate from STATS_KERNELS
 * so neither pass runs unless a caller asks for motion.
 */
export const MOTION_KERNELS: Record<string, string> = {
  motionTiles: `${MOTION_HEAD}
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> partials: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wid: vec3u, lane: FoldLane) {
  let n = u32(A.n);
  let total = n * n;
  let stride = GROUP * A.groups;
  var a = vec4f(0.0);
  var b = vec4f(0.0);
  var i = gid.x;
  loop {
    if (i >= total) { break; }
    let p = vec2i(i32(i % n), i32(i / n));
    let xy = (vec2f(p) + 0.5) / A.n - vec2f(0.5);
    let d = textureLoad(dye, p, 0);
    let v = textureLoad(vel, p, 0);
    let ink = d.a;
    b += vec4f(ink, ink * v.x, ink * v.y, 0.0);
    if (A.thinGap < 0.5 || length(xy) < ${OPEN_RIM.toFixed(2)}) {
      a += vec4f(xy.x * v.y - xy.y * v.x, dot(xy, xy), length(v.xy), 1.0);
    }
    i += stride;
  }
  let all = foldMotion(lane, a, b);
  if (lid.x == 0u) {
    partials[wid.x * 2u] = all.a;
    partials[wid.x * 2u + 1u] = all.b;
  }
}`,

  motionFold: `${MOTION_HEAD}
@group(0) @binding(1) var<storage, read> partials: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> result: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_id) lid: vec3u, lane: FoldLane) {
  var a = vec4f(0.0);
  var b = vec4f(0.0);
  var i = lid.x;
  loop {
    if (i >= A.groups) { break; }
    a += partials[i * 2u];
    b += partials[i * 2u + 1u];
    i += GROUP;
  }
  let all = foldMotion(lane, a, b);
  if (lid.x == 0u) {
    result[0] = all.a;
    result[1] = all.b;
  }
}`,
};
