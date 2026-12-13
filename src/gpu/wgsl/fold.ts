/**
 * A workgroup's sum (or peak) brought to one value, by subgroups where the
 * device has them and by today's shared-memory tree where it does not
 * (PLAN 52-11; `src/gpu/shaderCaps.ts` cuts the two apart at compile time).
 *
 * Where it is used: the reductions that run every frame: the flash guard's
 * probe of the delivered frame (`wgsl/probe.ts`, one dispatch a frame, each
 * tile's linear RGB folded) and the plate's stats (`wgsl/stats.ts`). Each ended in the same tree: every
 * lane writes its partial to shared memory, then log2(group) rounds of half
 * the lanes adding the other half's, with a barrier after each, eight
 * barriers for a group of 256. A barrier stalls the whole workgroup on the
 * slowest lane, and most lanes do nothing in the later rounds.
 *
 * Where it is not yet: the projection's plate mean (`divTiles`, `divFold` in
 * `wgsl/fluid/pressure.ts`). Folded in `f32`, the lab's seeded plate drew 63
 * channels up to 3 levels apart after 24 steps (`npm run gpufeat` while it
 * was in, 2026-11-29), and re-associating the `f32` tree (lanes paired 2i
 * with 2i+1 instead of i with i+32) moved 36–44 channels and the stats by
 * ~1e-3. The mean is a small difference of large sums, its last bits steer
 * the closed plate's one free mode, and the flow carries that onward.
 * `divTiles` and `divFold` now sum in 80-bit `vec4i` fixed point so the
 * answer does not depend on the addition order, while keeping the tree until
 * `wgsl-entry.ts` specialises `KERNELS` for subgroups (PLAN 52-11b-2).
 *
 * With subgroups the lanes of one SIMD group (32 on Apple's GPUs, 4 on
 * SwiftShader) add their values in registers in one instruction
 * (`subgroupAdd`); one lane of each subgroup writes the subgroup's total, one
 * barrier, and every lane adds the few totals (eight on Apple for a group of
 * 256). One barrier instead of eight, and no lanes idling through the rounds.
 *
 * The answer differs from the tree's only in the order the additions are
 * made, which for these sums (a frame's luminance, the plate's dye and
 * peaks) is in the last bits of a 32-bit float: 1e-7 of the stats in the lab,
 * and not one pixel of the plate. The tree path is
 * kept text for text, so a device without subgroups computes exactly what it
 * did before.
 *
 * The caller's entry point takes a `FoldLane` (the builtins the fold needs,
 * gathered in a struct so the entry point's own list does not change with the
 * device) and calls the generated function with its partials; every lane gets
 * the whole workgroup's answer back.
 */

export interface FoldValue {
  /** The partial's name in the generated function's arguments and result. */
  name: string;
  /** Its WGSL type (`f32`, `vec4f`). */
  type: string;
  /** How two partials combine. */
  op: 'add' | 'max';
}

/** The fold's lane builtins: the same struct for every fold in a shader. */
export const FOLD_LANE_WGSL = /* wgsl */ `
struct FoldLane {
  @builtin(local_invocation_index) i: u32,
/*#if subgroups*/
  @builtin(subgroup_id) sg: u32,
  @builtin(num_subgroups) sgs: u32,
  @builtin(subgroup_invocation_id) sgi: u32,
/*#endif*/
};
`;

const SMALLEST_SUBGROUP = 4;

/**
 * `fn <fn>(lane: FoldLane, <values…>) -> <Fn>Out`, the group of `group` lanes
 * folded to one result that every lane receives. Workgroup arrays are named
 * after the function, so two folds can sit in one shader.
 */
export function foldWgsl(fn: string, group: number, values: FoldValue[]): string {
  if (group & (group - 1)) throw new Error(`foldWgsl: a group of ${group} is not a power of two`);
  const out = `${fn[0].toUpperCase()}${fn.slice(1)}Out`;
  const arr = (v: FoldValue) => `${fn}_${v.name}`;
  const combine = (v: FoldValue, a: string, b: string) => (v.op === 'add' ? `${a} + ${b}` : `max(${a}, ${b})`);
  const args = values.map((v) => `${v.name}: ${v.type}`).join(', ');
  const fields = values.map((v) => `  ${v.name}: ${v.type},`).join('\n');
  const slots = group / SMALLEST_SUBGROUP;
  return /* wgsl */ `
struct ${out} {
${fields}
};
/*#if subgroups*/
${values.map((v) => `var<workgroup> ${arr(v)}: array<${v.type}, ${slots}>;`).join('\n')}
fn ${fn}(lane: FoldLane, ${args}) -> ${out} {
${values.map((v) => `  let s_${v.name} = ${v.op === 'add' ? 'subgroupAdd' : 'subgroupMax'}(${v.name});`).join('\n')}
  if (lane.sgi == 0u) {
${values.map((v) => `    ${arr(v)}[lane.sg] = s_${v.name};`).join('\n')}
  }
  workgroupBarrier();
  var o: ${out};
${values.map((v) => `  o.${v.name} = ${arr(v)}[0];`).join('\n')}
  for (var k = 1u; k < lane.sgs; k++) {
${values.map((v) => `    o.${v.name} = ${combine(v, `o.${v.name}`, `${arr(v)}[k]`)};`).join('\n')}
  }
  return o;
}
/*#else*/
${values.map((v) => `var<workgroup> ${arr(v)}: array<${v.type}, ${group}>;`).join('\n')}
fn ${fn}(lane: FoldLane, ${args}) -> ${out} {
${values.map((v) => `  ${arr(v)}[lane.i] = ${v.name};`).join('\n')}
  workgroupBarrier();
  var s = ${group}u / 2u;
  loop {
    if (s == 0u) { break; }
    if (lane.i < s) {
${values.map((v) => `      ${arr(v)}[lane.i] = ${combine(v, `${arr(v)}[lane.i]`, `${arr(v)}[lane.i + s]`)};`).join('\n')}
    }
    workgroupBarrier();
    s = s / 2u;
  }
  var o: ${out};
${values.map((v) => `  o.${v.name} = ${arr(v)}[0];`).join('\n')}
  return o;
}
/*#endif*/
`;
}
