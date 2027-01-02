#!/usr/bin/env node
/**
 * Three shader faults of the first week of 2027, each held by a measure and
 * each with its fault written back as the control (PLAN 50l-4;
 * `npm run shaderfaults`, or one with `-- --part=slip|rim|lenses`).
 *
 * The week's shader work landed without a check of its own: nothing under
 * scripts/ named the stick-slip step, the oil rim or a lens cartridge. These
 * are the three of its fixes a shader can be asked about directly, on the
 * node lab (the real WGSL on Dawn, scripts/nodelab.mjs).
 *
 * slip. What was reported: with Stick-Slip up, the plate washed out to NaN.
 * The step (STICK_SLIP_STEP, src/gpu/wgsl/marbling.ts, spliced into hsPrep)
 * divided the hand's speed by the step's displacement with a floor of 1e-9,
 * so a hand held down on a paused plate read as a speed of a billion; the
 * ratio of drive to yield went to the fourth power, overflowed a float, and
 * Inf / (1 + Inf) is NaN, which went into the drag and the flow. The same
 * happened to a flow that had already run away. The fix floors and bounds
 * each quantity and refuses a kick that is not finite. What could NOT be
 * reproduced in a cloud session is the washed-out plate itself: the whole
 * solver on Mesa's software Vulkan stayed finite with the old step in nine
 * runs (still, slow, fast and jumping hands, whirls, a paused hand), because
 * what reads the flow next refuses a value that is not finite. So this asks
 * the step itself, which is where the NaN was made: the step's own text is
 * spliced into a small compute shader that gives it the names hsPrep gives
 * it (u0, ustar, kdt, hs, chi, A, R, S), and is run over a table of cells.
 *   0. every cell comes out at the law's own drag and move, worked out here
 *      from the app's own release law (src/lib/marbling.ts
 *      `stickSlipRelease`) and the step's own floors: at rest, on the yield,
 *      well past it, under a slow hand, and the cells the old step could not
 *      survive. So the shader and the law the desk's words are written from
 *      agree, and a step that ignored the hand, the flow or the force is a
 *      different number (a slow hand's drag is ×10.2; with the hand left out
 *      of the drive it would be ×11.7);
 *   1. every cell comes out finite: a hand on a paused plate, a hand's thin
 *      edge on a near-still step, a flow of 1e10, a dial past 1;
 *   2. and bounded: the drag is never raised by more than the pin's gain at
 *      full strength, and the snap never moves a cell by more than its own
 *      limiter allows (0.08 and 0.35 of the flow it is added to);
 *   3. the control: the step with the fix's floors and bounds taken out is
 *      not finite on the paused hand and on the runaway flow;
 *   4. the solver uses it: hsPrep as the solver builds it holds the step
 *      once, after the names it reads and before the drag is applied. A
 *      step that is right and is not in the solver guards nothing.
 *
 * rim. What was reported: an oil body's dark rim in the close-up was patchy
 * and stepped. The rim is the oil's gradient, and the gradient was read at
 * `fuvBase`, the place after the crisp interface has snapped it to the oil's
 * edge, so neighbouring pixels read the same snapped place and the rim came
 * in blocks; it is now read at `rim0`, the place before
 * (src/gpu/wgsl/plate/phaseChem.ts). A round oil body on a dyed pool, drawn
 * at three times close-up, is crossed by 180 rays from its middle; each
 * ray's darkest point is how dark the rim is there.
 *   0. there is a rim: the darkest ray is well under the body's own light;
 *   1. the rim is whole: its faintest ray darkens the body's light by at
 *      least 0.7 of what its darkest ray does (0.90 today on software
 *      Vulkan);
 *   2. the control: the gradient read at `fuvBase` again is under that bar
 *      (0.38).
 * What this does not hold is where the rim sits: a rim moved a hundredth of
 * the plate off the body's edge is as whole (0.89), and no ray here asks its
 * distance from the edge. The fault was a broken ring, and that is the
 * measure.
 *
 * lenses. What was reported: the new Fractal Tunnel look had to be registered
 * in four lists by hand, and a look whose lens is missing from the cartridge
 * list draws the lens before it without a word (src/engine/frame/draw.ts
 * clamps the index). `npm run lookfaults -- --part=lens` holds the lists; this
 * holds what a list cannot say, that each registered cartridge is a shader.
 *   0. every built-in lens compiles in the app's own lens pass
 *      (src/gpu/cartridgePass.ts `compile`: the wrapped WGSL, its `vs` and
 *      `fs`, against the pass's own fourteen bindings) with no error;
 *   1. the control: a cartridge with one letter of its body broken is
 *      refused, so 0 can fail;
 *   2. and a second: a lens that reads the nematic field through the
 *      smoothing sampler is good WGSL and is refused all the same, because
 *      the pass binds that texture as one that cannot be smoothed. A check
 *      that let the pipeline lay out its own bindings would have passed it.
 *
 *   npm run shaderfaults      (a cloud session needs mesa-vulkan-drivers; about 1 minute)
 */
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { labStack, openNodeLab } from './nodelab.mjs';

labStack();

const part = (process.argv.find((a) => a.startsWith('--part=')) ?? '').slice(7);
const PARTS = ['slip', 'rim', 'lenses'];
if (part && !PARTS.includes(part)) { console.error(`shaderfaults: --part is one of ${PARTS.join(', ')}`); process.exit(2); }
const wanted = (p) => !part || part === p;

let failed = 0, lines = 0;
const check = (name, ok, detail) => { lines++; if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${detail}`); };

/**
 * The faults, written back. Each is today's text, found exactly once, and what stood there before the fix
 * (scripts/mutants.json holds the same two for the weekly run). A control whose edit was not applied would be
 * the shipped shader passing as its own control, so each build says which edits it made.
 */
const FAULTS = {
  slip: {
    file: 'src/gpu/wgsl/marbling.ts',
    find: [
      '    let rawHandVel = select(vec2f(0.0), hs.xy / max(hs.z, 1e-4) / max(S.l * S.disp, 1e-4), chi > 0.01);',
      '    let handVel = clamp(select(vec2f(0.0), rawHandVel, finite2(rawHandVel)), vec2f(-8.0), vec2f(8.0));',
      '    let ssDrive = min(length(u0) * 6.0 + length(A.b.zw) * 8.0 + length(handVel) * 3.0, 64.0);',
      '    let ssCrit = max(${STICK_SLIP_CRIT_BASE.toFixed(4)} + ${STICK_SLIP_CRIT_SPAN.toFixed(4)} * ssStrength, 1e-4);',
      '    let ssR = min(ssDrive / ssCrit, 32.0);',
    ].join('\n'),
    replace: [
      '    let handVel = select(vec2f(0.0), hs.xy / max(hs.z, 1e-6) / max(S.l * S.disp, 1e-9), chi > 0.01);',
      '    let ssDrive = length(u0) * 6.0 + length(A.b.zw) * 8.0 + length(handVel) * 3.0;',
      '    let ssCrit = ${STICK_SLIP_CRIT_BASE.toFixed(4)} + ${STICK_SLIP_CRIT_SPAN.toFixed(4)} * ssStrength;',
      '    let ssR = ssDrive / ssCrit;',
    ].join('\n'),
  },
  rim: {
    file: 'src/gpu/wgsl/plate/phaseChem.ts',
    find: 'viewAt(rim0 + vec2f(e, 0.0)).oil - viewAt(rim0 - vec2f(e, 0.0)).oil,\n                       viewAt(rim0 + vec2f(0.0, e)).oil - viewAt(rim0 - vec2f(0.0, e)).oil',
    replace: 'viewAt(fuvBase + vec2f(e, 0.0)).oil - viewAt(fuvBase - vec2f(e, 0.0)).oil,\n                       viewAt(fuvBase + vec2f(0.0, e)).oil - viewAt(fuvBase - vec2f(0.0, e)).oil',
  },
};
function faulty(key) {
  const { file, find, replace } = FAULTS[key], made = { n: 0 };
  return {
    made,
    plugin: {
      name: `fault-${key}`,
      setup(b) {
        b.onLoad({ filter: new RegExp(file.split('/').pop().replace('.', '\\.') + '$') }, (a) => {
          if (!a.path.replaceAll('\\', '/').endsWith(file)) return null;
          const s = readFileSync(a.path, 'utf8');
          if (s.split(find).length !== 2) throw new Error(`shaderfaults: the ${key} control found its text ${s.split(find).length - 1} times in ${file}`);
          made.n++;
          return { contents: s.replace(find, replace), loader: 'ts' };
        });
      },
    },
  };
}

/** The shader text and the numbers the parts need, from the tree, through the same bundler the lab uses. */
// Each file by its whole path in one quoted string: that is how `npm run quick` and the mutation run
// trace what a check reads (scripts/checks.mjs `trace`), and a file named any other way is a file
// whose change would not select this check.
const READS = [
  ['src/gpu/wgsl/marbling.ts', 'STICK_SLIP_STEP'],
  ['src/gpu/wgsl/fluid/shared.ts', 'HEAD'],
  ['src/gpu/wgsl/fluid/shared.ts', 'W, NOISE_WGSL'],
  ['src/gpu/wgsl/thinGap.ts', 'thinGapKernels'],
  ['src/lib/marbling.ts', 'STICK_SLIP_CRIT_BASE, STICK_SLIP_CRIT_SPAN, STICK_SLIP_PIN_GAIN, STICK_SLIP_SNAP_GAIN, stickSlipRelease, stickSlipStrength'],
  ['src/gpu/wgsl/physicsCartridges.ts', 'BUILTIN_PHYSICS_CARTRIDGES'],
  ['src/gpu/cartridgePass.ts', 'WebGPUCartridgePass'],
];
let seq = 0;
async function sources(plugins = []) {
  const root = process.cwd(), out = join(root, 'node_modules', '.cache', `shaderfaults-${process.pid}-${++seq}.mjs`);
  const contents = READS.map(([file, names]) => `export { ${names} } from './${file}';`).join('\n');
  await build({ stdin: { contents, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning', absWorkingDir: root, plugins });
  try { return await import(pathToFileURL(out).href); } finally { rmSync(out, { force: true }); }
}

// ---------------------------------------------------------------- slip

/**
 * One cell each, sixteen floats: u0, ustar, the hand texel (Σχ·U, Σχ, -), the body force, the strength, the
 * drag, the logical grid and the step's displacement. Every one has a known answer (`law` below): the ordinary
 * cells so that a step that did nothing, or left the hand out, is a different number, and beside them the
 * cells the old step could not survive.
 */
const CELLS = [
  { name: 'at rest', u0: [0, 0], ustar: [0, 0], hs: [0, 0, 0], body: [0, 0], strength: 0.5, kdt: 1, l: 256, disp: 0.004 },
  // Filled in below, once the yield is known: a body force that puts the drive exactly on it.
  { name: 'at the yield', u0: [0, 0], ustar: [0, 0], hs: [0, 0, 0], body: [0, 0], strength: 0.5, kdt: 1, l: 256, disp: 0.004 },
  { name: 'well past the yield', u0: [0, 0], ustar: [0, 0], hs: [0, 0, 0], body: [0.2, 0], strength: 0.5, kdt: 1, l: 256, disp: 0.004 },
  { name: 'a slow hand', u0: [0.02, 0], ustar: [0.03, 0.01], hs: [0.05, 0.02, 1], body: [0.01, 0], strength: 0.78, kdt: 2, l: 256, disp: 0.004 },
  { name: 'a hand on a paused plate', u0: [0, 0], ustar: [0.01, 0], hs: [2, 1, 1], body: [0, 0], strength: 0.78, kdt: 2, l: 256, disp: 0 },
  { name: "a hand's thin edge, a near-still step", u0: [0.01, 0], ustar: [0.01, 0], hs: [0.03, 0.01, 0.011], body: [0, 0], strength: 0.78, kdt: 2, l: 256, disp: 1e-12 },
  { name: 'a flow of 1e10', u0: [1e10, -1e10], ustar: [1, 1], hs: [0, 0, 0], body: [0, 0], strength: 0.78, kdt: 2, l: 256, disp: 0.004 },
  { name: 'the dial at 4', u0: [0, 0], ustar: [0, 0], hs: [0, 0, 0], body: [0, 0], strength: 4, kdt: 1, l: 256, disp: 0.004 },
];

async function stepCells(device, src, cells) {
  const finite2 = src.HEAD.match(/fn finite2\([\s\S]*?\n\}/);
  if (!finite2) throw new Error('shaderfaults: finite2 is not in the solver head any more');
  const code = `${finite2[0]}
struct Cell { u0: vec2f, ustar: vec2f, hs: vec4f, body: vec2f, strength: f32, kdt: f32, l: f32, disp: f32, pad: vec2f }
struct Out { kdt: f32, pad: f32, ustar: vec2f }
struct Pair { a: vec4f, b: vec4f }
struct Scale { l: f32, disp: f32 }
@group(0) @binding(0) var<storage, read> cells: array<Cell>;
@group(0) @binding(1) var<storage, read_write> outs: array<Out>;
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let k = cells[id.x];
  // The names hsPrep has when it reaches the step (src/gpu/wgsl/thinGap.ts).
  let u0 = k.u0;
  let hs = k.hs;
  let chi = clamp(hs.z, 0.0, 1.0);
  let A = Pair(vec4f(0.0), vec4f(0.0, 0.0, k.body));
  let R = Pair(vec4f(0.0), vec4f(0.0, 0.0, 0.0, k.strength));
  let S = Scale(k.l, k.disp);
  var kdt = k.kdt;
  var ustar = k.ustar;
${src.STICK_SLIP_STEP}
  outs[id.x] = Out(kdt, 0.0, ustar);
}`;
  device.pushErrorScope('validation');
  const module = device.createShaderModule({ code });
  const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error');
  if (errors.length) throw new Error(`shaderfaults: the step did not compile in the harness: ${errors[0].message}`);
  const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const data = new Float32Array(cells.length * 16);
  cells.forEach((c, i) => data.set([...c.u0, ...c.ustar, ...c.hs, 0, ...c.body, c.strength, c.kdt, c.l, c.disp, 0, 0], i * 16));
  const inB = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(inB, 0, data);
  const outB = device.createBuffer({ size: cells.length * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const readB = device.createBuffer({ size: cells.length * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const enc = device.createCommandEncoder(), pass = enc.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: inB } }, { binding: 1, resource: { buffer: outB } }] }));
  pass.dispatchWorkgroups(cells.length);
  pass.end();
  enc.copyBufferToBuffer(outB, 0, readB, 0, cells.length * 16);
  device.queue.submit([enc.finish()]);
  await readB.mapAsync(GPUMapMode.READ);
  const f = new Float32Array(readB.getMappedRange().slice(0));
  readB.unmap();
  const refused = await device.popErrorScope();
  if (refused) throw new Error(`shaderfaults: the harness was refused: ${refused.message}`);
  return cells.map((c, i) => ({ ...c, kdtOut: f[i * 4], out: [f[i * 4 + 2], f[i * 4 + 3]] }));
}
const finite = (r) => [r.kdtOut, ...r.out].every(Number.isFinite);
const len = (v) => Math.hypot(v[0], v[1]);
// The floors and caps the fix gave the step, read here as the step states them: the hand's speed is floored
// at HAND_FLOOR in each divisor and held to HAND_MOST, the drive to DRIVE_MOST, the snap to its limiter.
const HAND_FLOOR = 1e-4, HAND_MOST = 8, DRIVE = { flow: 6, force: 8, hand: 3, most: 64 }, SNAP_LIMIT = { still: 0.08, ofFlow: 0.35 };

/**
 * What the step owes one cell, from the app's own law rather than from the shader's text: the release is
 * `stickSlipRelease` of the drive (src/lib/marbling.ts, the function the desk's words are written from), the
 * drag is raised by the pin where the paint is not released, and the snap is largest half way.
 */
function law(c, k) {
  if (!(c.strength > 0)) return { drag: c.kdt, move: [0, 0] };
  const s = k.stickSlipStrength(c.strength), chi = Math.min(1, Math.max(0, c.hs[2]));
  const over = Math.max(c.hs[2], HAND_FLOOR) * Math.max(c.l * c.disp, HAND_FLOOR);
  const hand = chi > 0.01 ? [c.hs[0] / over, c.hs[1] / over].map((v) => Math.min(HAND_MOST, Math.max(-HAND_MOST, v))) : [0, 0];
  const drive = Math.min(len(c.u0) * DRIVE.flow + len(c.body) * DRIVE.force + len(hand) * DRIVE.hand, DRIVE.most);
  const rel = k.stickSlipRelease(drive, s);
  const snap = s * k.STICK_SLIP_SNAP_GAIN * 4 * rel * (1 - rel);
  const dir = [c.body[0] + hand[0] * chi + c.u0[0] * 0.25, c.body[1] + hand[1] * chi + c.u0[1] * 0.25], mag = len(dir);
  const scale = snap > 1e-5 && mag > 1e-5 ? snap * Math.min(1, (len(c.ustar) * SNAP_LIMIT.ofFlow + SNAP_LIMIT.still) / Math.max(mag * snap, 1e-5)) : 0;
  return { drag: c.kdt * (1 + s * k.STICK_SLIP_PIN_GAIN * (1 - rel)), move: [dir[0] * scale, dir[1] * scale] };
}

async function slip(device) {
  const today = await sources();
  const { STICK_SLIP_CRIT_BASE: BASE, STICK_SLIP_CRIT_SPAN: SPAN, STICK_SLIP_PIN_GAIN: PIN } = today;
  // The drive is 8 times the body force; on the yield the release is a half, the snap at its peak.
  const yieldAt = BASE + SPAN * 0.5, push = yieldAt / DRIVE.force;
  const cells = CELLS.map((c) => (c.name === 'at the yield' ? { ...c, body: [push, 0] } : c));
  const got = await stepCells(device, today, cells);
  const moved = (r) => [r.out[0] - r.ustar[0], r.out[1] - r.ustar[1]];
  // A hundredth of the drag, and of the move a fiftieth and a float's own grain beside a flow of 1: a single
  // precision shader and a double precision law differ by less, and a hand left out of the drive by 15%.
  const DRAG_WITHIN = 0.01, MOVE_WITHIN = 0.02, GRAIN = 2e-6;
  const offLaw = got.filter((r) => {
    const want = law(r, today), m = moved(r);
    return !(Math.abs(r.kdtOut - want.drag) <= DRAG_WITHIN * want.drag && [0, 1].every((a) => Math.abs(m[a] - want.move[a]) <= MOVE_WITHIN * Math.abs(want.move[a]) + GRAIN));
  });
  const say = (r) => { const want = law(r, today), m = moved(r); return `${r.name}: drag ×${(r.kdtOut / r.kdt).toFixed(3)} (the law: ×${(want.drag / r.kdt).toFixed(3)}), move ${len(m).toExponential(2)} (${len(want.move).toExponential(2)})`; };
  const slow = got.find((r) => r.name === 'a slow hand'), handless = law({ ...slow, hs: [0, 0, 0] }, today);
  // The known answers must be able to tell a step that left the hand out: the two drags are far apart, and some cell moves.
  const tells = Math.abs(handless.drag - law(slow, today).drag) > 0.1 * handless.drag && got.some((r) => len(law(r, today).move) > 1e-4) && got.some((r) => law(r, today).drag > r.kdt * (1 + 0.4 * PIN));
  check(`slip 0: every cell comes out at the law's own drag and move (${got.length} cells, within ${DRAG_WITHIN * 100}% and ${MOVE_WITHIN * 100}%)`,
    offLaw.length === 0 && tells,
    offLaw.length ? `off the law: ${offLaw.map(say).join('; ')}` : !tells ? 'the cells no longer tell a hand from none' : `${got.slice(0, 4).map(say).join('; ')}; a slow hand's drag with the hand left out would be ×${(handless.drag / slow.kdt).toFixed(3)}`);
  const notFinite = got.filter((r) => !finite(r));
  check('slip 1: every cell comes out of the step finite', notFinite.length === 0,
    notFinite.length ? `not finite: ${notFinite.map((r) => `${r.name} (drag ${r.kdtOut}, flow ${r.out.join(', ')})`).join('; ')}` : `${got.length} cells, among them a hand on a paused plate and a flow of 1e10`);
  // The pin at full strength is the most the drag is ever raised; the snap's limiter is the most a cell is moved.
  const most = 1 + PIN, reach = (r) => SNAP_LIMIT.still + SNAP_LIMIT.ofFlow * len(r.ustar);
  const over = got.filter((r) => finite(r) && (r.kdtOut > r.kdt * most * 1.001 || r.kdtOut < r.kdt * 0.999 || len(moved(r)) > reach(r) * 1.001 + GRAIN));
  const worstDrag = Math.max(...got.filter(finite).map((r) => r.kdtOut / r.kdt)), worstSnap = Math.max(...got.filter(finite).map((r) => len(moved(r)) / reach(r)));
  check(`slip 2: the drag is raised by at most ×${most} and the snap moves a cell by at most its limiter (${SNAP_LIMIT.still} and ${SNAP_LIMIT.ofFlow} of the flow)`, over.length === 0 && notFinite.length === 0,
    over.length ? `past it: ${over.map((r) => `${r.name} (drag ×${(r.kdtOut / r.kdt).toFixed(2)}, moved ${len(moved(r)).toPrecision(4)} of ${reach(r).toPrecision(4)})`).join('; ')}` : `the most the drag is raised is ×${worstDrag.toFixed(2)}, the most a cell moves ${worstSnap.toFixed(3)} of its limiter`);

  const old = faulty('slip'), before = await sources([old.plugin]);
  const was = await stepCells(device, before, cells), lost = was.filter((r) => !finite(r)).map((r) => r.name);
  const need = ['a hand on a paused plate', 'a flow of 1e10'];
  check('slip 3: the control, the step without its floors and bounds, is not finite on the paused hand and the runaway flow',
    old.made.n === 1 && need.every((n) => lost.includes(n)),
    old.made.n !== 1 ? `the control's edit was made ${old.made.n} times` : `not finite with the old step: ${lost.join('; ') || 'none'}`);

  // hsPrep as the solver builds it: the step once, after the hand's texel and its cover are read and the
  // flow and drag it changes are declared, and before the line that applies the drag.
  const prep = today.thinGapKernels(today.HEAD, today.W, today.NOISE_WGSL).hsPrep ?? '';
  const at = prep.indexOf(today.STICK_SLIP_STEP), times = prep.split(today.STICK_SLIP_STEP).length - 1;
  const reads = ['let hs = ', 'let chi = ', 'var ustar', 'var kdt'].map((t) => [t, prep.indexOf(t)]), after = prep.indexOf('let c = 1.0 / (1.0 + kdt + grip);');
  const missing = reads.filter(([, i]) => i < 0 || i > at).map(([t]) => t.trim());
  check('slip 4: the solver uses the step: hsPrep holds it once, after the names it reads and before the drag is applied',
    times === 1 && missing.length === 0 && after > at,
    times !== 1 ? `hsPrep holds the step ${times} times` : missing.length ? `not declared before the step: ${missing.join(', ')}` : after > at ? `at character ${at} of ${prep.length}, the drag applied at ${after}` : 'the drag is applied before the step, or its line is gone');
}

// ---------------------------------------------------------------- rim

const RIM = { N: 128, SIZE: 384, ZOOM: 3, AT: 0.5, RADIUS: 0.1, RAYS: 180, REACH: 0.03, WHOLE: 0.7, LOOK: 'classic' };

async function rimOf(plugins) {
  const { lab, close } = await openNodeLab({ plugins });
  const { N, SIZE, ZOOM, AT, RADIUS, RAYS, REACH } = RIM;
  await lab.create(N, N);
  const s = { ...lab.look(RIM.LOOK).settings }, dt = s.globalSpeed * 0.2;
  const over = { thinGap: 1, dt, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
  // A dyed pool and, in its middle, one round body of dyed oil.
  const water = new Array(N * N * 4).fill(0), oil = new Array(N * N * 4).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4;
    if (Math.hypot(x - 0.5, y - 0.5) > 0.45) continue;
    const [into, dye] = Math.hypot(x - AT, y - AT) < RADIUS ? [oil, [1.2, 0.5, 0.15]] : [water, [0.25, 0.8, 0.6]];
    for (let c = 0; c < 3; c++) into[k + c] = 0.8 * dye[c];
    into[k + 3] = 0.8;
  }
  lab.solver().addMix(AT, AT, RADIUS, { oil: 1 });
  lab.addDye(water);
  lab.addOilDye(oil);
  lab.flush(dt);
  await lab.step(10, over, true);
  // The rim is drawn only in the close-up (macroAmount), so that is where it is read.
  const p = new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 1, view: true, cx: AT, cy: AT }));
  close();
  const perPlate = SIZE * 1.5 * ZOOM;
  const light = (x, y) => { const k = (Math.round(x) + Math.round(y) * SIZE) * 4; return 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]; };
  const darkest = [];
  for (let a = 0; a < RAYS; a++) {
    const th = a / RAYS * 2 * Math.PI;
    // As far either side of the edge as the picture holds: at this close-up its border is 19 pixels outside the rim.
    let low = Infinity;
    for (let r = RADIUS - REACH; r <= Math.min(RADIUS + REACH, (SIZE / 2 - 2) / perPlate); r += 0.25 / perPlate) low = Math.min(low, light(SIZE / 2 + Math.cos(th) * r * perPlate, SIZE / 2 + Math.sin(th) * r * perPlate));
    darkest.push(low);
  }
  const body = light(SIZE / 2, SIZE / 2), deep = Math.min(...darkest), faint = Math.max(...darkest);
  return { body, deep, faint, whole: (body - faint) / Math.max(body - deep, 1e-6) };
}

async function rim() {
  const now = await rimOf([]);
  const says = (r) => `the body's light ${r.body.toFixed(1)}, the rim's darkest ray ${r.deep.toFixed(1)}, its faintest ${r.faint.toFixed(1)}: ${r.whole.toFixed(2)} of the darkening all the way round`;
  check('rim 0: the oil body has a dark rim in the close-up', now.body > 40 && now.deep < 0.6 * now.body, says(now));
  check(`rim 1: the rim is whole (its faintest ray holds ${RIM.WHOLE} of its darkest ray's darkening)`, now.whole >= RIM.WHOLE, says(now));
  const old = faulty('rim'), was = await rimOf([old.plugin]);
  check('rim 2: the control, the gradient read at the snapped place, breaks the rim up', old.made.n === 1 && was.deep < 0.6 * was.body && was.whole < RIM.WHOLE,
    old.made.n !== 1 ? `the control's edit was made ${old.made.n} times` : says(was));
}

// ---------------------------------------------------------------- lenses

/**
 * The app's own pass compiles it (src/gpu/cartridgePass.ts): the same wrapping, the same two entry points and
 * the pass's own fourteen bindings, which is what decides whether a lens that is good WGSL can be drawn.
 */
async function compiles(pass, cartridge, revision) {
  const r = await pass.compile(cartridge.wgsl, revision, cartridge.id);
  return r.ok ? '' : (r.error || 'refused without a word').split('\n')[0].slice(0, 160);
}

async function lenses(device) {
  const src = await sources(), list = src.BUILTIN_PHYSICS_CARTRIDGES, bad = [];
  const pass = new src.WebGPUCartridgePass(device, 'rgba16float');
  let revision = 0;
  for (const c of list) { const e = await compiles(pass, c, ++revision); if (e) bad.push(`${c.id}: ${e}`); }
  check('lenses 0: every built-in lens compiles in the app\'s own lens pass', list.length >= 11 && bad.length === 0,
    bad.length ? bad.join('; ') : `${list.length} cartridges, each a render pipeline on the pass's bindings: ${list.map((c) => c.id).join(', ')}`);
  // One letter of the last lens's own body: its first `return` cannot be read.
  const last = list[list.length - 1], at = last.wgsl.indexOf('return');
  const broken = { ...last, wgsl: `${last.wgsl.slice(0, at)}retrun${last.wgsl.slice(at + 6)}` };
  const e = at < 0 ? '' : await compiles(pass, broken, ++revision);
  check('lenses 1: the control, a lens with one word of its body misspelt, is refused', e.length > 0, e ? `${last.id}: ${e}` : at < 0 ? `${last.id} has no return to break` : 'the broken lens compiled');
  // Good WGSL the pass cannot draw: the nematic field is bound as a texture that cannot be smoothed (rgba32float),
  // and this reads it through the smoothing sampler. A pipeline left to lay out its own bindings takes it.
  const smoothed = { id: 'smoothed-nematic', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return textureSample(nematicQTex, samp, uv); }' };
  const f = await compiles(pass, smoothed, ++revision);
  check('lenses 2: and a lens the pass\'s own bindings cannot draw is refused, though its WGSL is good', f.length > 0, f || 'a lens that smooths the nematic field compiled: this is not the app\'s layout');
  pass.dispose();
}

// ----------------------------------------------------------------

async function gpu() {
  // The lab's own opening brings Dawn up (and says so when a cloud session has no Vulkan driver).
  const { close } = await openNodeLab();
  const adapter = await navigator.gpu.requestAdapter();
  return { device: await adapter.requestDevice(), close };
}

try {
  if (wanted('slip') || wanted('lenses')) {
    const { device } = await gpu();
    if (wanted('slip')) await slip(device);
    if (wanted('lenses')) await lenses(device);
  }
  if (wanted('rim')) await rim();
} catch (e) {
  check('shaderfaults ran', false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | '));
}
console.log(failed ? `\n${failed} of ${lines} FAILED` : `\nall ${lines} hold`);
process.exit(failed ? 1 : 0);
