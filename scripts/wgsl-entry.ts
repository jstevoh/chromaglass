// Bundled into a page by scripts/wgsl.mjs: every solver kernel and the plate's
// display shader, compiled on whatever WebGPU the browser has.
import { KERNELS, kernel } from '../src/gpu/wgsl/fluid';
import { plateWgsl, DISPLAY_MAIN, DERIVE_WGSL } from '../src/gpu/wgsl/plate';
import { SPIKES_WGSL } from '../src/gpu/wgsl/spikes';
import { STAND_WINDOW, standingKernels } from '../src/gpu/wgsl/standing';
import { DROP_KERNELS } from '../src/gpu/wgsl/ferroDrop';
import { SLOSH_KERNELS } from '../src/gpu/wgsl/slosh';
import { SPLAT_KERNELS, splatKernel } from '../src/gpu/wgsl/splat';
import { BEAD_KERNELS } from '../src/gpu/wgsl/beadMask';
import { SOAP_KERNELS } from '../src/gpu/wgsl/soapFilm';
import { SOAP_ELASTIC_KERNELS } from '../src/gpu/wgsl/soapFilmElastic';
import { SOAP_PLATE_KERNELS } from '../src/gpu/wgsl/soapFilmPlate';
import { SOAP_AIR_KERNELS } from '../src/gpu/wgsl/soapAir';
import { FINE_NOW_WGSL, FINE_RANGE_WGSL, FINE_HEAL_WGSL, FINE_ADVECT_WGSL, FINE_DIFFUSE_WGSL, FINE_EDGE_ROW_WGSL, FINE_EDGE_COL_WGSL, FINE_REDUCE_WGSL, FINE_WIDEN_WGSL, FINE_DETAIL_WGSL } from '../src/gpu/wgsl/fineDye';
import { FINE_ADVECT_PLAIN_WGSL, FINE_REDUCE_PLAIN_WGSL, FINE_DETAIL_PLAIN_WGSL } from '../src/gpu/wgsl/fineDyePlain';
import { STEP_WGSL, SPLAT_WGSL, LENS_WGSL } from '../src/gpu/wgsl/glint';
import { PROJECTOR_LENS_WGSL } from '../src/gpu/wgsl/projectorLens';
import { SAT_STEP_WGSL, SAT_SPLAT_WGSL } from '../src/gpu/wgsl/satellites';
import { TANK_KERNELS } from '../src/gpu/wgsl/tank';
import { TANK_DRAW_WGSL } from '../src/gpu/tankDraw';
import { RING_DRAW_WGSL } from '../src/gpu/ringDraw';
import { FARADAY_KERNELS } from '../src/gpu/wgsl/faraday';
import { WALKER_KERNELS } from '../src/gpu/wgsl/walkers';
import { SURFACE_KERNELS } from '../src/gpu/wgsl/surfaceHeight';
import { CAUSTIC_KERNELS, CAUSTIC_MESH_WGSL } from '../src/gpu/wgsl/caustic';
import { SURFACE_KERNEL } from '../src/gpu/wgsl/plateSurface';
import { GLOW_KERNELS } from '../src/gpu/wgsl/glow';
import { displayGateTests, displayMayMask, gateBit, leanDisplayWgsl, leanDisplayWgslCounted } from '../src/gpu/displayLean';
import { stripDeadWgsl } from '../src/gpu/wgslStrip';
import { splitRig, timeHalves } from './wgsl-split';
import { REAL_TEXT_WITHIN, exactGap, halvesLane, sumHalves, type Shown } from './wgsl-split-run';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';

/** The closeup's fine dye (PLAN 47a): carried, averaged and turned into detail, built behind the show. */
const FINE_KERNELS: Record<string, string> = { plainAdvect: FINE_ADVECT_PLAIN_WGSL, plainReduce: FINE_REDUCE_PLAIN_WGSL, plainDetail: FINE_DETAIL_PLAIN_WGSL, now: FINE_NOW_WGSL, range: FINE_RANGE_WGSL, heal: FINE_HEAL_WGSL, advect: FINE_ADVECT_WGSL, diffuse: FINE_DIFFUSE_WGSL, edgeRow: FINE_EDGE_ROW_WGSL, edgeCol: FINE_EDGE_COL_WGSL, reduce: FINE_REDUCE_WGSL, widen: FINE_WIDEN_WGSL, detail: FINE_DETAIL_WGSL };

const FORMATS: Record<string, string> = {};
let leanCount = 0;
/*
  `npm run wgsl -- --time` (PLAN 50e-3): what the strip saves a compile, not a
  check. Classic's lean display with only its tests written false, against
  the same stripped, and the whole one: the module (the browser's parse and
  type check) and then a render pipeline from it, four rounds interleaved.
  Measured 2026-12-14 on the cloud's software WebGPU: module 91-146 ms
  unstripped against 51-67 stripped, pipeline 2.65-3.03 s against
  2.35-2.55 s (the whole display 7.3-8.1 s).

  Each round's text is made unique twice (PLAN 50e-4). A trailing comment
  beats the browser's own cache, which is keyed on the WGSL; but on a Mac the
  WGSL becomes Metal source, comments gone and names renamed, and Apple's
  compiler keeps its own cache of what it has built, across processes and
  across runs. A comment alone would let rounds 1-3 (and every round of a
  second run) be answered from that cache, and the Mac would look fast for
  the wrong reason. Measured on the Air 2026-12-15: main's comment-only
  timing built every round after the first in 14-27 ms; salted, every round
  is a real build (whole 2.09-2.31 s, Classic lean stripped 1.00-1.08 s).
  So the fragment's last line also takes `max` with a
  number no other round uses: it survives into the Metal source as a
  literal and changes nothing drawn (no alpha is a million below zero). It
  goes on the colour, the one output with a target here, as an output with
  no target is dropped before Metal sees it, and the salt with it.

  Each round ends with two copies of the stripped display built at once
  (PLAN 50e-7, see below), the parallel-compile half of the split's gate.
  Measured 2026-12-17 on the cloud's software WebGPU (four cores): the pair
  took 1.50-1.95 of the one (median 1.92), so there the builds queue and
  halves would save nothing; the Macs' numbers decide (needs/50e-7a).

  The strip itself is timed too, cold, from the whole text each round, as
  the opening pays it once a mask (`leanDisplayWgsl` caches after): the
  50e-3 note said 10-27 ms of the main thread on the cloud, and this says
  what a Mac pays.
*/
function unique(code: string, r: number, k: string): string {
  const salt = 1 + Math.floor(Math.random() * 1e6);
  const fs = code.indexOf('@fragment fn fs(');
  const at = code.indexOf('\n  return result;\n}', fs);
  if (fs < 0 || at < 0) throw new Error('display fs: no `return result;` to make the round unique');
  return `${code.slice(0, at)}\n  result.color.a = max(result.color.a, -${salt}.0);${code.slice(at)}\n// ${r} ${k} ${salt}\n`;
}

async function timeStrip(adapter: GPUAdapter, device: GPUDevice): Promise<string[]> {
  const out: string[] = [];
  const info = adapter.info;
  out.push(`lean displays: adapter ${info?.vendor || '?'} ${info?.architecture || '?'} ${info?.description || ''}`.trim());
  const whole = plateWgsl(DISPLAY_MAIN);
  const classic = PRESETS.find((p) => p.id === 'classic');
  const mask = displayMayMask({ ...DEFAULT_SETTINGS, ...classic?.settings });
  for (let r = 0; r < 4; r++) {
    let t = performance.now();
    const unstripped = leanDisplayWgslCounted(whole, mask).code;
    const written = performance.now() - t;
    t = performance.now();
    stripDeadWgsl(unstripped);
    out.push(`lean displays: time ${r} strip, falses ${written.toFixed(1)} ms, strip ${(performance.now() - t).toFixed(1)} ms`);
  }
  const texts: Record<string, string> = { whole, unstripped: leanDisplayWgslCounted(whole, mask).code, stripped: leanDisplayWgsl(whole, mask) };
  const pipeline = (module: GPUShaderModule) => device.createRenderPipelineAsync({
    layout: 'auto', primitive: { topology: 'triangle-list' },
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
  });
  const ratios: number[] = [];
  for (let r = 0; r < 4; r++) {
    let one = 0;
    for (const [k, code] of Object.entries(texts)) {
      const text = unique(code, r, k);
      let t = performance.now();
      const module = device.createShaderModule({ code: text });
      await module.getCompilationInfo();
      const parse = performance.now() - t;
      t = performance.now();
      await pipeline(module);
      const built = performance.now() - t;
      if (k === 'stripped') one = built;
      out.push(`lean displays: time ${r} ${k} ${(code.length / 1000).toFixed(1)} KB, module ${parse.toFixed(0)} ms, pipeline ${built.toFixed(0)} ms`);
    }
    /*
      PLAN 50e-7 asks whether the display split in two passes would open a
      look sooner, because Dawn builds async pipelines off the calling
      thread and two halves could compile side by side; the split is built
      only if a pair at once takes under 0.6 of the one. Before anyone
      writes the halves, this asks the half of that question the split
      cannot change: does this device compile two pipelines at once at all?
      Two copies of the same stripped display, salted apart (so neither the
      browser's cache nor Metal's answers the second from the first), are
      asked for together and timed to the later of the two, against the one
      built alone just above in the same round. A ratio near 2 says the
      builds queue one behind the other, and two halves would then cost
      about what the one does, whatever the split; near 1 says they run
      side by side, and halves of half the size would land near half the
      time if compile cost grows with size no faster than linearly. So
      the pair's ratio over two is the halves' predicted share: under 0.6
      the halves are worth writing and timing for real; over it, the split
      cannot pass by parallel compile alone and would need a superlinear
      compile (a half costing under half) that only real halves can show.
    */
    const pair = [unique(texts.stripped, r, 'pair a'), unique(texts.stripped, r, 'pair b')].map((code) => device.createShaderModule({ code }));
    await Promise.all(pair.map((m) => m.getCompilationInfo()));
    const t = performance.now();
    await Promise.all(pair.map(pipeline));
    const both = performance.now() - t;
    ratios.push(both / one);
    out.push(`lean displays: time ${r} pair of stripped at once ${both.toFixed(0)} ms against one ${one.toFixed(0)} ms, ratio ${(both / one).toFixed(2)}`);
  }
  const sorted = [...ratios].sort((a, b) => a - b);
  const median = (sorted[1] + sorted[2]) / 2;
  out.push(`lean displays: parallel compile, pair over one median ${median.toFixed(2)} (2 = one at a time, 1 = side by side); halves predicted ${(median / 2).toFixed(2)} of the one against 50e-7's 0.6`);
  return out;
}

/**
 * The entry points a WGSL text declares, by stage. A kernel text here is
 * the plain source, so the attribute and the next `fn` name is all it takes;
 * a text with a `@workgroup_size` line between them is handled by reading up
 * to the first `fn`.
 */
function entriesOf(code: string): { compute: string[]; vertex: string[]; fragment: { name: string; targets: GPUTextureFormat[]; returns: boolean }[] } {
  const compute: string[] = [], vertex: string[] = [];
  const fragment: { name: string; targets: GPUTextureFormat[]; returns: boolean }[] = [];
  /*
    The attribute, then the next `fn name(`, then the parameter list read to
    its matching parenthesis (a parameter's own `@builtin(vertex_index)` has
    parentheses a `[^)]*` would stop at, which is how a first reading found
    3 of 700-odd entries), then an optional `-> type` up to the body's brace.
  */
  const re = /@(compute|vertex|fragment)\b[^{;]*?\bfn\s+(\w+)\s*\(/g;
  for (let m: RegExpExecArray | null; (m = re.exec(code));) {
    const [, stage, name] = m;
    let depth = 1, i = re.lastIndex;
    for (; i < code.length && depth > 0; i++) depth += code[i] === '(' ? 1 : code[i] === ')' ? -1 : 0;
    const arrow = /^\s*->\s*([^{]+)\{/.exec(code.slice(i, i + 200));
    if (stage === 'compute') compute.push(name);
    else if (stage === 'vertex') vertex.push(name);
    else fragment.push({ name, targets: fragmentTargets(code, arrow?.[1] ?? ''), returns: !!arrow });
  }
  return { compute, vertex, fragment };
}

/** A render target for each `@location` a fragment returns, of the sort its type asks for (a float one unless it writes integers). */
function fragmentTargets(code: string, ret: string): GPUTextureFormat[] {
  const r = ret.trim();
  /*
    A target's component count has to match what the fragment writes (a
    one-component output into rgba8unorm is a pipeline error, which this
    check found in plate.derive on its first run), so the format follows the
    type's width: a scalar is r, a vec2 rg, anything wider rgba, and an
    integer type takes the 32-bit integer formats of the same width.
  */
  const format = (type: string): GPUTextureFormat => {
    const t = type.trim();
    const width = /vec2/.test(t) ? 2 : /vec[34]/.test(t) ? 4 : 1;
    const kind = /\bu32\b|vec\d?u\b|vec\d<u32>/.test(t) ? 'uint' : /\bi32\b|vec\d?i\b|vec\d<i32>/.test(t) ? 'sint' : 'unorm';
    if (kind === 'unorm') return width === 1 ? 'r8unorm' : width === 2 ? 'rg8unorm' : 'rgba8unorm';
    return (width === 1 ? `r32${kind}` : width === 2 ? `rg32${kind}` : `rgba32${kind}`) as GPUTextureFormat;
  };
  const direct = /@location\((\d+)\)\s*(.*)$/.exec(r);
  if (direct) return [format(direct[2])];
  const struct = new RegExp(`struct\\s+${r.replace(/[^\w]/g, '')}\\s*\\{([^}]*)\\}`).exec(code);
  if (!struct) return [];
  const targets: GPUTextureFormat[] = [];
  for (const f of struct[1].matchAll(/@location\((\d+)\)[^:]*:\s*([^,\n]+)/g)) targets[Number(f[1])] = format(f[2]);
  return Array.from(targets, (t) => t ?? 'rgba8unorm');
}

/**
 * Every pipeline a module's entries make (PLAN 19ai-8), as the error lines
 * the check prints: none when the device builds them all. The async builders
 * reject with the validation message, so a limit or an interface fault
 * is a line naming the shader and the entry rather than an uncaptured
 * error on a console nobody reads.
 */
const made = { compute: 0, render: 0 };

async function pipelinesOf(device: GPUDevice, label: string, code: string, module: GPUShaderModule): Promise<string[]> {
  const out: string[] = [];
  const { compute, vertex, fragment } = entriesOf(code);
  /*
    The text's own count of entry attributes against the ones read: an entry
    the reader missed (a signature it did not match) would be a pipeline
    never asked for, and a check that quietly builds fewer pipelines than
    the shaders declare has stopped saying what it says.
  */
  const declared = (code.match(/@(compute|vertex|fragment)\b/g) ?? []).length;
  if (declared !== compute.length + vertex.length + fragment.length) out.push(`${label}: read ${compute.length + vertex.length + fragment.length} entry points of ${declared} declared`);
  // A fragment that returns a value yet read no target would be built against no colour attachment and so
  // against nothing the shader writes: its output type was not understood, which is a line, not a quiet pass.
  for (const f of fragment) if (f.returns && f.targets.length === 0) out.push(`${label}: fragment ${f.name} returns a value but no output target could be read from its type`);
  const asked: Promise<unknown>[] = [];
  const ask = (what: string, p: Promise<unknown>) => asked.push(p.catch((e: unknown) => { out.push(`${label}: ${what}: ${String((e as Error)?.message ?? e).split('\n')[0]}`); }));
  for (const entryPoint of compute) { made.compute++; ask(`compute ${entryPoint}`, device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint } })); }
  for (const v of vertex) {
    for (const f of fragment) {
      made.render++;
      ask(`render ${v}+${f.name}`, device.createRenderPipelineAsync({
        layout: 'auto', primitive: { topology: 'triangle-list' },
        vertex: { module, entryPoint: v },
        fragment: { module, entryPoint: f.name, targets: f.targets.map((format) => ({ format })) },
      }));
    }
  }
  await Promise.all(asked);
  return out;
}

/**
  The lean displays this file builds, each mask with the look that first asks for it ('' when none does): every shipped look's, the
  one with every gate out, and each gate alone. One list for the two runs that use it, `npm run wgsl` (each compiled and built) and
  `npm run halves` (each cut in two), so the halves are cut from the displays the other run compiles and not from a list of their own
  that could fall behind it.
*/
function leanMasks(): Map<number, string> {
  const masks = new Map<number, string>([[0, '']]);
  displayGateTests().forEach((_t, i) => masks.set(gateBit(i), ''));
  for (const p of PRESETS) {
    const m = displayMayMask({ ...DEFAULT_SETTINGS, ...p.settings });
    if (!masks.get(m)) masks.set(m, p.id);
  }
  return masks;
}

/*
  `npm run halves` (PLAN 50e-7, scripts/wgsl-split-run.ts): the whole display and every lean one cut in two passes, both halves
  compiled and built as pipelines, enough lean displays drawn that everything the splitter writes is drawn once and held to the
  one-pass picture value for value, every carried float sent back through the restores, and two red controls. A run of its own and
  not a part of `npm run wgsl`, which it was while it was written: there it took that check from 4 min 13 s to 10 min 23 s on the
  cloud's software adapter, in a nightly part that already runs 19 to 25 minutes of the 35 its job is given, and on the Mac shard
  it would have asked Metal for a float-for-float picture nobody has read there yet (needs file 50e-7d). The plate does not draw in
  halves, so nothing a look shows waits on this: it keeps the splitter honest while 50e-7 is open. `runHalves` does one lane of
  `lanes` and `sumHalves` adds them up; `scripts/wgsl.mjs` gives each lane a browser of its own.
*/
Object.assign(window, {
  sumHalves,
  runHalves: async (lane: number, lanes: number) => {
    const real = plateWgsl(DISPLAY_MAIN), whole = exactGap(real);
    const masks = leanMasks();
    const shown: Shown[] = [{ label: 'plate.display whole', code: stripDeadWgsl(whole), draw: false }];
    let least = Infinity, most = 0;
    // Some of what the splitter writes is there only where two gates are open together, and no look opens just those two: on the
    // lists above only the whole display holds it, which this rig cannot draw. The second dish's edge (`dish1`: a second plate, and
    // dishes that spread); the glasses' whole view sent without its phase and oil (the camera, and a second plate, which moves the
    // cut to where only its gap is still read); and the first dish's own stretch replayed past the cut (the camera, and dishes that
    // spread). A pair that stops being enough is an error of the run and not a silence: `unshown` in `choose` (wgsl-split-run.ts).
    const gateOf = (test: string) => {
      const i = displayGateTests().indexOf(test);
      if (i < 0) throw new Error(`the halves run: no gate of the display reads \`${test}\` now`);
      return gateBit(i);
    };
    const camera = gateOf('U.cameraOn > 1'), second = gateOf('U.layerCount > 1'), spread = gateOf('U.dishSpread > 0.001');
    for (const pair of [second + spread, camera + second, camera + spread]) if (!masks.has(pair)) masks.set(pair, '');
    for (const [m, look] of masks) {
      const code = leanDisplayWgsl(whole, m);
      least = Math.min(least, code.length); most = Math.max(most, code.length);
      shown.push({ label: look ? `plate.display lean ${m} (${look})` : `plate.display lean ${m}`, code, draw: true, always: look === 'classic' });
    }
    // The camera's once more, from the plate's own text: the one place the swapped constant (`exactGap`) shows.
    shown.push({ label: `plate.display lean ${camera}, the plate's own text`, code: leanDisplayWgsl(real, camera), draw: true, always: true, within: REAL_TEXT_WITHIN });
    const said = `lean displays: ${masks.size} to cut, ${(least / 1000).toFixed(1)}–${(most / 1000).toFixed(1)} KB each against ${(whole.length / 1000).toFixed(1)} KB whole`;
    return { said, part: await halvesLane(shown, lane, lanes) };
  },
});

(window as unknown as { runWgsl: (time?: boolean) => Promise<string[]> }).runWgsl = async (time = false) => {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return ['no adapter'];
  const device = await adapter.requestDevice();
  if (time) {
    // The strip and the pair first, as before; then Classic's lean display against its two real halves (PLAN 50e-7, scripts/wgsl-split.ts).
    const timed = await timeStrip(adapter, device);
    const rig = await splitRig();
    if (typeof rig === 'string') return [...timed, rig];
    const classic = PRESETS.find((p) => p.id === 'classic');
    return [...timed, ...await timeHalves(rig, leanDisplayWgsl(plateWgsl(DISPLAY_MAIN), displayMayMask({ ...DEFAULT_SETTINGS, ...classic?.settings })))];
  }
  const out: string[] = [];
  /*
    Each shader is built twice (PLAN 19ai-8). The module's own report (the
    parse, the types, a reserved word, a missing name) is what this check
    always read; but a pipeline is where the device's limits and the
    entry's interface are first held against the module: more storage
    textures, sampled textures or workgroup memory than the device grants, a
    workgroup larger than its invocation limit, an `override` with no value,
    a fragment output with no matching target. None of those is a module
    error, so a shader could pass the report above and still be the blank
    plate that the first harness with a presenting GPU finds ten minutes
    in. So every compute entry gets a compute pipeline, and every vertex
    entry with a fragment entry beside it a render pipeline, on an
    automatic layout (the shader's own bindings are the layout, which is
    what a bind-group mismatch would be checked against later) and with
    the targets the fragment's own outputs declare.
  */
  const checkInto = async (sink: string[], label: string, code: string) => {
    const m = device.createShaderModule({ code, label });
    const info = await m.getCompilationInfo();
    let bad = false;
    for (const msg of info.messages) {
      if (msg.type === 'error') { sink.push(`${label}:${msg.lineNum}:${msg.linePos} ${msg.message}`); bad = true; }
    }
    // A module the report already refused has no pipeline to ask for: one line per fault, not two.
    if (!bad) sink.push(...await pipelinesOf(device, label, code, m));
    return bad;
  };
  const check = async (label: string, code: string) => { await checkInto(out, label, code); };
  for (const name of Object.keys(KERNELS)) await check(`fluid.${name}`, kernel(name, FORMATS[name] ?? 'rgba16float'));
  await check('plate.display', plateWgsl(DISPLAY_MAIN));
  await check('plate.derive', DERIVE_WGSL);
  /*
    The lean displays (PLAN 14v-12, 50e-3): the text with the tests a look
    cannot reach written false and what that leaves unreachable stripped
    (src/gpu/wgslStrip.ts), a different program text from the whole one.
    Every shipped look's, the one with every gate out, and each gate alone,
    so a strip that cut a function something still calls, or left an `else`
    with no `if`, is an error here in seconds rather than a blank plate.
  */
  const whole = plateWgsl(DISPLAY_MAIN);
  const masks = leanMasks();
  let least = Infinity, most = 0;
  for (const m of masks.keys()) {
    const code = leanDisplayWgsl(whole, m);
    least = Math.min(least, code.length); most = Math.max(most, code.length);
    await check(`plate.display lean ${m}`, code);
  }
  out.push(`lean displays: ${masks.size} compiled, ${(least / 1000).toFixed(1)}–${(most / 1000).toFixed(1)} KB each against ${(whole.length / 1000).toFixed(1)} KB whole`);
  leanCount = masks.size;
  // The standing layer's film (PLAN §9t), built behind the show.
  const film = standingKernels(SPIKES_WGSL);
  for (const [name, code] of Object.entries(film)) await check(`standing.${name}`, code);
  await check('standing.window', STAND_WINDOW);
  // The closeup's ferrofluid drop (PLAN §29a), built behind the show too.
  for (const [name, code] of Object.entries(DROP_KERNELS)) await check(`drop.${name}`, code);
  // The slosh dish (PLAN 18a-13a, 13d): two layers of shallow water under the plate's tilt and presses.
  for (const [name, code] of Object.entries(SLOSH_KERNELS)) await check(`slosh.${name}`, code);
  // What lands on the plate (wgsl/splat.ts): the splats, the poured picture, the deltas' upsample and the video pour (PLAN 14ab-2).
  for (const name of Object.keys(SPLAT_KERNELS)) await check(`splat.${name}`, splatKernel(name, 'rgba32float'));
  // The oil beads' mask (PLAN 14ab-6), drawn by the plate from the beads' list.
  for (const [name, code] of Object.entries(BEAD_KERNELS)) await check(`beads.${name}`, code);
  // The draining soap film (PLAN 32c) and what the plate adds to it (32d): stepped behind Soap Film.
  for (const [name, code] of Object.entries(SOAP_KERNELS)) await check(`soap.${name}`, code);
  for (const [name, code] of Object.entries(SOAP_ELASTIC_KERNELS)) await check(`soapElastic.${name}`, code);
  for (const [name, code] of Object.entries(TANK_KERNELS)) await check(`tank.${name}`, code);
  await check('tank.draw', TANK_DRAW_WGSL);
  // The Vortex Rings look's rings drawn over the plate (PLAN 56-1b).
  await check('rings.draw', RING_DRAW_WGSL);
  // The dish on a shaker (PLAN 48f): its standing wave's step, built behind the show unless the look opens shaken.
  for (const [name, code] of Object.entries(FARADAY_KERNELS)) await check(`faraday.${name}`, code);
  // The drops walking on it, while Physics Lens 6 is up (PLAN 34a-22-pilotwave).
  for (const [name, code] of Object.entries(WALKER_KERNELS)) await check(`walkers.${name}`, code);
  for (const [name, code] of Object.entries(SURFACE_KERNELS)) await check(`surface.${name}`, code);
  // The lamp's light traced through the liquid (PLAN 31s-2), built behind the show.
  for (const [name, code] of Object.entries(CAUSTIC_KERNELS)) await check(`caustic.${name}`, code);
  await check('caustic.mesh', CAUSTIC_MESH_WGSL);
  await check('plate.surface', SURFACE_KERNEL);
  for (const [name, code] of Object.entries(SOAP_PLATE_KERNELS)) await check(`soapPlate.${name}`, code);
  for (const [name, code] of Object.entries(SOAP_AIR_KERNELS)) await check(`soapAir.${name}`, code);
  for (const [name, code] of Object.entries(FINE_KERNELS)) await check(`fine.${name}`, code);
  // The water's glow (PLAN 48c), stepped behind Glow.
  for (const [name, code] of Object.entries(GLOW_KERNELS)) await check(`glow.${name}`, code);
  // The lens pass after the plate (PLAN 47e, 47d, 47b-side): glitter, the lens, the side lamp.
  // The satellite bubbles (PLAN 47b-8) run inside the glitter's lens pass.
  const glint = { step: STEP_WGSL, splat: SPLAT_WGSL, lens: LENS_WGSL, satStep: SAT_STEP_WGSL, satSplat: SAT_SPLAT_WGSL };
  for (const [name, code] of Object.entries(glint)) await check(`glint.${name}`, code);
  // The projector's head lens and prism (PLAN 31f-2), built behind the show: it runs only off Classic,
  // so no harness that draws the default plate ever compiles it.
  await check('projector.lens', PROJECTOR_LENS_WGSL);
  out.push(`pipelines: ${made.compute} compute and ${made.render} render built`);
  /*
    The red controls (PLAN 19ai-8): a check that cannot fail says nothing, so
    two texts known to be wrong are put through the very same path as the
    shaders above, and the run says so only when each one is refused. One
    uses a reserved word (`enum`), which the module's own report refuses.
    The other is clean to that report and refused only by a pipeline: five
    write-only storage textures in one compute stage, one more than the
    four the default device grants, so only the pipeline can tell it from
    a good shader (the module report is asked first and must stay empty,
    or this control would be proving the report again and not the pipeline).
    A control the device accepts is an error line, which fails the run.
  */
  const word: string[] = [];
  await checkInto(word, 'control.reserved', '@compute @workgroup_size(1) fn main() { let enum = 1; }');
  out.push(word.length ? 'control ok: reserved word refused by the module report' : 'control.reserved: a reserved word was accepted');
  const limitCode = Array.from({ length: 5 }, (_, i) => `@group(0) @binding(${i}) var t${i}: texture_storage_2d<rgba8unorm, write>;`).join('\n')
    + '\n@compute @workgroup_size(1) fn main() { textureStore(t0, vec2u(0), vec4f(1)); textureStore(t1, vec2u(0), vec4f(1)); textureStore(t2, vec2u(0), vec4f(1)); textureStore(t3, vec2u(0), vec4f(1)); textureStore(t4, vec2u(0), vec4f(1)); }';
  const over: string[] = [];
  const reported = await checkInto(over, 'control.limit', limitCode);
  if (reported) out.push(`control.limit: the module report refused it (${over[0]}), so the pipeline was never the test`);
  else out.push(over.length && /storage/i.test(over[0]) ? `control ok: over-limit storage textures refused by the pipeline only (${over[0].slice(0, 90)})` : over.length ? `control.limit: refused, but not for the storage textures (${over[0]})` : 'control.limit: five storage textures were accepted');
  out.push(`checked ${Object.keys(glint).length + Object.keys(KERNELS).length + 2 + Object.keys(film).length + 1 + Object.keys(DROP_KERNELS).length + Object.keys(SLOSH_KERNELS).length + Object.keys(SPLAT_KERNELS).length + Object.keys(BEAD_KERNELS).length + Object.keys(SOAP_KERNELS).length + Object.keys(SOAP_ELASTIC_KERNELS).length + Object.keys(SOAP_PLATE_KERNELS).length + Object.keys(SOAP_AIR_KERNELS).length + Object.keys(TANK_KERNELS).length + Object.keys(FARADAY_KERNELS).length + Object.keys(WALKER_KERNELS).length + Object.keys(SURFACE_KERNELS).length + 1 + Object.keys(GLOW_KERNELS).length + 2 + Object.keys(FINE_KERNELS).length + 1 + leanCount} shaders`);
  return out;
};
