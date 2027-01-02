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
 *   0. the harness runs the step: at rest the drag is up by the pin's gain,
 *      and at the yield the snap moves the flow by the formula's own amount
 *      (both worked out here from src/lib/marbling.ts, so a retune moves them
 *      together);
 *   1. every cell comes out finite: a hand on a paused plate, a hand's thin
 *      edge on a near-still step, a flow of 1e10, a dial past 1;
 *   2. and bounded: the drag is never raised by more than the pin's gain at
 *      full strength, the snap never moves a cell by more than 2 a step;
 *   3. the control: the step with the fix's floors and bounds taken out is
 *      not finite on the paused hand and on the runaway flow.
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
 *
 * lenses. What was reported: the new Fractal Tunnel look had to be registered
 * in four lists by hand, and a look whose lens is missing from the cartridge
 * list draws the lens before it without a word (src/engine/frame/draw.ts
 * clamps the index). `npm run lookfaults -- --part=lens` holds the lists; this
 * holds what a list cannot say, that each registered cartridge is a shader.
 *   0. every built-in lens compiles as the app compiles it (the wrapped
 *      WGSL, its `vs` and `fs` in a render pipeline) with no error;
 *   1. the control: a cartridge with one letter of its body broken is
 *      refused, so 0 can fail.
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
  ['src/lib/marbling.ts', 'STICK_SLIP_CRIT_BASE, STICK_SLIP_CRIT_SPAN, STICK_SLIP_PIN_GAIN, STICK_SLIP_SNAP_GAIN'],
  ['src/gpu/wgsl/physicsCartridges.ts', 'BUILTIN_PHYSICS_CARTRIDGES'],
  ['src/gpu/wgsl/cartridge.ts', 'wrapCartridgeWgsl'],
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
 * drag, the logical grid and the step's displacement. The first two have known answers; the rest are the cells
 * the old step could not survive, and ordinary ones beside them so a step that did nothing would not pass.
 */
const CELLS = [
  { name: 'at rest', u0: [0, 0], ustar: [0, 0], hs: [0, 0, 0], body: [0, 0], strength: 0.5, kdt: 1, l: 256, disp: 0.004 },
  // Filled in below, once the yield is known: a body force that puts the drive exactly on it.
  { name: 'at the yield', u0: [0, 0], ustar: [0, 0], hs: [0, 0, 0], body: [0, 0], strength: 0.5, kdt: 1, l: 256, disp: 0.004 },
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

async function slip(device) {
  const today = await sources();
  const { STICK_SLIP_CRIT_BASE: BASE, STICK_SLIP_CRIT_SPAN: SPAN, STICK_SLIP_PIN_GAIN: PIN, STICK_SLIP_SNAP_GAIN: SNAP } = today;
  // The drive is 8 times the body force; on the yield the release is a half, the snap at its peak.
  const yieldAt = BASE + SPAN * 0.5, push = yieldAt / 8;
  const cells = CELLS.map((c) => (c.name === 'at the yield' ? { ...c, body: [push, 0] } : c));
  const got = await stepCells(device, today, cells);
  const rest = got[0], yielded = got[1];
  const restWant = 1 + 0.5 * PIN, yieldDrag = 1 + 0.5 * PIN * 0.5, yieldSnap = push * 0.5 * SNAP;
  check('slip 0: the harness runs the step (at rest the drag is up by the pin, at the yield the flow snaps)',
    Math.abs(rest.kdtOut - restWant) < 1e-3 * restWant && Math.abs(yielded.kdtOut - yieldDrag) < 1e-3 * yieldDrag && Math.abs(yielded.out[0] - yieldSnap) < 0.02 * yieldSnap && yieldSnap > 1e-4,
    `at rest the drag is ×${rest.kdtOut.toFixed(3)} (the formula: ${restWant.toFixed(3)}); at the yield ×${yielded.kdtOut.toFixed(3)} (${yieldDrag.toFixed(3)}) and the flow moves ${yielded.out[0].toExponential(3)} (${yieldSnap.toExponential(3)})`);
  const notFinite = got.filter((r) => !finite(r));
  check('slip 1: every cell comes out of the step finite', notFinite.length === 0,
    notFinite.length ? `not finite: ${notFinite.map((r) => `${r.name} (drag ${r.kdtOut}, flow ${r.out.join(', ')})`).join('; ')}` : `${got.length} cells, among them a hand on a paused plate and a flow of 1e10`);
  // The pin at full strength is the most the drag is ever raised; 2 a step is the snap's own clamp.
  const most = 1 + PIN, over = got.filter((r) => finite(r) && (r.kdtOut > r.kdt * most * 1.001 || r.kdtOut < r.kdt * 0.999 || Math.max(Math.abs(r.out[0] - r.ustar[0]), Math.abs(r.out[1] - r.ustar[1])) > 2.001));
  const worstDrag = Math.max(...got.filter(finite).map((r) => r.kdtOut / r.kdt)), worstSnap = Math.max(...got.filter(finite).map((r) => Math.max(Math.abs(r.out[0] - r.ustar[0]), Math.abs(r.out[1] - r.ustar[1]))));
  check(`slip 2: the drag is raised by at most ×${most} and the snap moves a cell by at most 2`, over.length === 0 && notFinite.length === 0,
    over.length ? `past it: ${over.map((r) => `${r.name} (drag ×${(r.kdtOut / r.kdt).toFixed(2)}, flow ${r.out.map((v) => v.toPrecision(4)).join(', ')})`).join('; ')}` : `the most the drag is raised is ×${worstDrag.toFixed(2)}, the most a cell moves ${worstSnap.toPrecision(3)}`);

  const old = faulty('slip'), before = await sources([old.plugin]);
  const was = await stepCells(device, before, cells), lost = was.filter((r) => !finite(r)).map((r) => r.name);
  const need = ['a hand on a paused plate', 'a flow of 1e10'];
  check('slip 3: the control, the step without its floors and bounds, is not finite on the paused hand and the runaway flow',
    old.made.n === 1 && need.every((n) => lost.includes(n)),
    old.made.n !== 1 ? `the control's edit was made ${old.made.n} times` : `not finite with the old step: ${lost.join('; ') || 'none'}`);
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

async function compiles(device, src, cartridge) {
  device.pushErrorScope('validation');
  const module = device.createShaderModule({ code: src.wrapCartridgeWgsl(cartridge.wgsl) });
  const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error').map((m) => `line ${m.lineNum}: ${m.message}`);
  let thrown = '';
  if (!errors.length) {
    try {
      await device.createRenderPipelineAsync({ layout: 'auto', vertex: { module, entryPoint: 'vs', constants: { FLIP_Y: -1 } }, fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] }, primitive: { topology: 'triangle-list' } });
    } catch (e) { thrown = String(e?.message ?? e); }
  }
  const refused = await device.popErrorScope();
  return [...errors, thrown, refused?.message ?? ''].filter(Boolean).map((m) => m.split('\n')[0].slice(0, 160));
}

async function lenses(device) {
  const src = await sources(), list = src.BUILTIN_PHYSICS_CARTRIDGES, bad = [];
  for (const c of list) { const e = await compiles(device, src, c); if (e.length) bad.push(`${c.id}: ${e[0]}`); }
  check('lenses 0: every built-in lens compiles as the app compiles it', list.length >= 11 && bad.length === 0,
    bad.length ? bad.join('; ') : `${list.length} cartridges, each a render pipeline: ${list.map((c) => c.id).join(', ')}`);
  // One letter of the last lens's own body: its first `return` cannot be read.
  const last = list[list.length - 1], at = last.wgsl.indexOf('return');
  const broken = { ...last, wgsl: `${last.wgsl.slice(0, at)}retrun${last.wgsl.slice(at + 6)}` };
  const e = at < 0 ? [] : await compiles(device, src, broken);
  check('lenses 1: the control, a lens with one word of its body misspelt, is refused', e.length > 0, e.length ? `${last.id}: ${e[0]}` : at < 0 ? `${last.id} has no return to break` : 'the broken lens compiled');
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
