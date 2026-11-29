/**
 * What the device's shaders may use beyond core WGSL: half-precision floats
 * (`shader-f16`) and subgroups (`subgroups`), PLAN 52-11.
 *
 * What was asked: the owner wants the plate pushed to the limit of what a
 * real-time GPU can draw, on the M4 Air today and the M5 Max soon. Both
 * features are on every Apple GPU WebGPU runs on (Metal's `half` and
 * SIMD-group functions), and on most desktop GPUs, but WebGPU hands them out
 * only to a device that asked for them, and a shader that says `enable f16;`
 * on a device without them does not compile at all. So the ask is made where
 * the adapter offers them (`optionalFeatures`, called by `requestGpu` and the
 * lab), and each shader is written once with both versions side by side and
 * cut to the one this device can run when it is compiled (`specialise`,
 * called by `PipelineCache.module`, which every pipeline in `src/gpu/`
 * passes through).
 *
 * Why a cut in the source and not two copies of each kernel: the version a
 * device without the features runs must stay exactly today's code, so a
 * phone or an old browser draws the picture it drew before to the bit, and
 * a reviewer reading the kernel sees both versions of the one reduction
 * next to each other rather than two files that can drift apart. The marks
 * are WGSL comments, so the uncut text is still the fallback a reader sees
 * first:
 *
 *     /*#if subgroups*\/ … /*#else*\/ … /*#endif*\/
 *     /*#if f16*\/ … /*#else*\/ … /*#endif*\/
 *
 * They do not nest; a shader that keeps a subgroups or f16 branch gets the
 * matching `enable` line put at its top.
 *
 * Subgroups count only where WGSL also has the `subgroup_id` builtin
 * (`wgslLanguageFeatures`): a reduction needs to know which subgroup a lane
 * is in, and taking it from `local_invocation_index / subgroup_size` assumes
 * the lanes of a subgroup are consecutive, which WGSL does not promise.
 * Chromium has had it since 2025 (the lab's Chromium 158 and the Mac app's
 * Electron 44 both list it); a browser without it keeps the shared-memory
 * tree.
 *
 * `?gpufeat=off` withholds both, `?f16=0` or `?subgroups=0` one of them: the
 * same build measured with and without (`npm run gpufeat`), and a way out
 * if a driver gets one of them wrong on a machine we have not seen.
 */

export interface ShaderCaps {
  /** `shader-f16` granted: `f16`, `vec3h` and the rest compile. */
  f16: boolean;
  /** `subgroups` granted and `subgroup_id` known: `subgroupAdd` and its kin compile. */
  subgroups: boolean;
}

const NONE: ShaderCaps = { f16: false, subgroups: false };

/** Which of the two the page has been told to withhold, from its address. */
function withheld(search: string | undefined): { f16: boolean; subgroups: boolean } {
  let q: URLSearchParams | null = null;
  try { q = new URLSearchParams(search ?? window.location.search); } catch { /* no window */ }
  const off = q?.get('gpufeat') === 'off';
  return { f16: off || q?.get('f16') === '0', subgroups: off || q?.get('subgroups') === '0' };
}

/**
 * The optional features to ask `requestDevice` for: those of the two the
 * adapter offers and the address does not withhold. `search` is for a
 * harness (the lab) that is not reading the app's own address.
 */
export function optionalFeatures(adapter: GPUAdapter, search?: string): GPUFeatureName[] {
  const w = withheld(search);
  const out: GPUFeatureName[] = [];
  if (!w.f16 && adapter.features.has('shader-f16')) out.push('shader-f16');
  if (!w.subgroups && adapter.features.has('subgroups' as GPUFeatureName)) out.push('subgroups' as GPUFeatureName);
  return out;
}

/** Whether WGSL here knows `@builtin(subgroup_id)`. */
function hasSubgroupId(): boolean {
  try {
    return !!(navigator.gpu as { wgslLanguageFeatures?: ReadonlySet<string> } | undefined)?.wgslLanguageFeatures?.has('subgroup_id');
  } catch { return false; }
}

const capsOf = new WeakMap<GPUDevice, ShaderCaps>();

/** What this device's shaders may use, read once from what it was granted. */
export function shaderCaps(device: GPUDevice): ShaderCaps {
  let c = capsOf.get(device);
  if (!c) {
    // A stand-in device (a node harness's) has no feature set: nothing extra.
    const f = device.features;
    c = f ? { f16: f.has('shader-f16'), subgroups: f.has('subgroups') && hasSubgroupId() } : NONE;
    capsOf.set(device, c);
  }
  return c;
}

const MARK = /\/\*#if (subgroups|f16)\*\/([\s\S]*?)(?:\/\*#else\*\/([\s\S]*?))?\/\*#endif\*\//g;

/**
 * The shader as this device runs it: each marked branch cut to the side the
 * device can compile, and the `enable` lines the kept sides need. Text with
 * no marks comes back as it was (the string itself, so a cache keyed by the
 * source still hits).
 */
export function specialise(code: string, caps: ShaderCaps): string {
  if (!code.includes('/*#if ')) return code;
  const used = { subgroups: false, f16: false };
  const out = code.replace(MARK, (_all, what: 'subgroups' | 'f16', yes: string, no: string | undefined) => {
    if (yes.includes('/*#if ')) throw new Error('shaderCaps: a /*#if*/ inside another does not nest');
    if (no?.includes('/*#else*/')) throw new Error('shaderCaps: an /*#if*/ with two /*#else*/');
    if (caps[what]) { used[what] = true; return yes; }
    return no ?? '';
  });
  if (out.includes('/*#if ')) throw new Error('shaderCaps: an /*#if*/ without its /*#endif*/');
  const enables = (used.f16 ? 'enable f16;\n' : '') + (used.subgroups ? 'enable subgroups;\n' : '');
  return enables + out;
}
