#!/usr/bin/env node
/**
 * Step cuts: two pieces of a solver step that PLAN says can go, counted.
 *
 *   npm run stepcuts      (any adapter that computes: scripts/lab.mjs)
 *
 * Both are dispatches a step makes today that the plan's own notes say do
 * nothing the liquid keeps, so the frame pays for them and the plate shows
 * nothing for it. They are counted the way `npm run encode` counts a step's
 * kernels: every compute dispatch of one step after the warm ones, by the
 * label its pipeline carries (kit.ts names a pipeline after its cache key,
 * the kernel's name with `:format` or `:thin` after it, so the name is the
 * part before the colon). A count, not a time: SwiftShader's times say
 * nothing of Metal's, but a dispatch that is not made costs nothing on any
 * adapter, and how many a step makes is the same on both.
 *
 *   chsub (PLAN 53-16c). On the thin gap the oil's Cahn-Hilliard runs the
 *   plan of mixCHPlan (src/gpu/fluid/phase.ts) as a hybrid with the phase
 *   field (53-16): each substep takes MIX_PHASE_CH of the full M·dt
 *   (filmDrain.ts, "mix update ch"), but there are still all of the plan's
 *   substeps, each a mixMu and a mixUpdate. Half the mobility over all the
 *   substeps is the same total M·dt as the whole mobility over half of
 *   them, rounded up: ceil(substeps × MIX_PHASE_CH) substeps of the plan's
 *   own m, never past MIX_CH_MAX_M, so no substep is less stable than one
 *   today. At 768² and sixty steps a second the plan is 8 substeps, so 4 of
 *   each kernel a step go, 8 dispatches of 768²; at 384² it is 4 and 2 go.
 *   Asked: a thin step at 768² dispatches mixMu exactly ceil(plan ×
 *   MIX_PHASE_CH) times, both read from the source, and the substeps' m
 *   (read back from the "mix update ch" uniform as it is written) times
 *   their count is the plan's M·dt × MIX_PHASE_CH within 1%, no substep's m
 *   past MIX_CH_MAX_M. Logged at 384² too. A fix keeps that uniform's name.
 *
 *   squeeze (PLAN 38w-19c). On the old (open) plate a step runs the
 *   squeeze stage (fluid.ts): SQUEEZE_SWEEPS red-black sweeps of the plate's
 *   pressure, both colours, then squeezeVelBuf, which pushes the velocity by
 *   that pressure's gradient. 38w-19 found the push is a gradient, so the
 *   step's own projection takes it straight back out: the sweeps change the
 *   liquid only until the first projection. Asked: an open step dispatches
 *   no squeezeRedBlack and no squeezeVelBuf. squeezeUpdate, which writes
 *   the squeeze field the rest of the plate reads, stays: a line asks it is
 *   still dispatched, so the cut cannot take the field with it.
 *
 * Each is an owed line (scripts/encode-owed.mjs's convention): with its id
 * in `--owed=` it prints its pass mark and does not fail while main still
 * reads the old count; once it passes, or once the count moved but misses
 * the mark, it fails so the id is taken out. What the cut must not move is
 * other checks' business, named in the brief: `npm run joinpace`,
 * `cellround`, `pinch`, `filmrate` for chsub; `npm run heldpress` and
 * `presslift` for squeeze.
 *
 * The control lines show the counter sees the old path: on main the thin
 * step's mixMu count is the plan's substeps exactly and the same on two
 * steps, and the open step's sweeps are 2 × SQUEEZE_SWEEPS. A counter that
 * saw nothing (a renamed pipeline, a stage that no longer ran) would read 0
 * and pass the owed lines' marks while measuring nothing; the controls fail
 * that.
 *
 * Measured (SwiftShader, 2026-12-20, main a33c74c): 768² thin step mixMu 8
 * (mark 4), 384² 4 (mark 2); 256² open step squeezeRedBlack 10,
 * squeezeVelBuf 1, squeezeUpdate 1 (marks 0, 0, at least 1).
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);

// The plan and the constants from the source itself, so a retuned plan moves
// the marks with it rather than leaving a number here behind.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'stepcuts', 'consts.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { mixCHPlan, MIX_PHASE_CH, MIX_CH_MAX_M } from './src/gpu/fluid/phase.ts'; export { SQUEEZE_SWEEPS } from './src/gpu/fluid/constants.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const src = await import(pathToFileURL(out).href);
const plan = (n) => src.mixCHPlan(1 / 60, n, new Float64Array(3))[0];
const planM = (n) => src.mixCHPlan(1 / 60, n, new Float64Array(3))[1];

const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok }); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const line = (id, name, ok, detail, mainState) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

// Installed once per page, before any solver: counts a step's dispatches by
// kernel while `on`. Arguments by name, not `...a` (encode.mjs says why).
function installCounter() {
  const counts = { on: false, all: 0, by: {} };
  const kernel = (p) => String(p?.label ?? '?').split(':')[0];
  const setPipeline = GPUComputePassEncoder.prototype.setPipeline;
  GPUComputePassEncoder.prototype.setPipeline = function (p) { this.__kernel = kernel(p); return setPipeline.call(this, p); };
  const dispatch = GPUComputePassEncoder.prototype.dispatchWorkgroups;
  GPUComputePassEncoder.prototype.dispatchWorkgroups = function (x, y, z) {
    if (counts.on) { counts.all++; counts.by[this.__kernel] = (counts.by[this.__kernel] ?? 0) + 1; }
    return dispatch.call(this, x, y, z);
  };
  const indirect = GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect;
  GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect = function (buffer, offset) {
    if (counts.on) { counts.all++; counts.by[this.__kernel] = (counts.by[this.__kernel] ?? 0) + 1; }
    return indirect.call(this, buffer, offset);
  };
  /*
    The Cahn-Hilliard substep's own mobility × dt, as the solver last wrote
    it to the uniform it names "mix update ch" (filmDrain.ts; core.ts's arg
    writes a buffer only when its numbers change, so the last write is what
    every substep reads). A count alone would pass a cut that halved the
    substeps and kept each one's share of the mobility, which is half the
    Cahn-Hilliard and not the same flow in fewer dispatches.
  */
  const writeBuffer = GPUQueue.prototype.writeBuffer;
  GPUQueue.prototype.writeBuffer = function (buffer, offset, data, dataOffset, size) {
    if (buffer?.label === 'args mix update ch' && offset === 0 && ArrayBuffer.isView(data)) counts.chM = new Float32Array(data.buffer, data.byteOffset, 1)[0];
    return writeBuffer.call(this, buffer, offset, data, dataOffset, size);
  };
  window.__cuts = counts;
}

const { page, close } = await openLab();
try {
  await page.evaluate(installCounter);
  // One plate, warmed, then two steps counted apart. The warm steps build the
  // pipelines (some compile off the frame) and the args; a count is taken
  // only from a step after them, and the two must agree.
  const counted = (n, thin) => page.evaluate(async ({ n, thin }) => {
    await lab.create(n, n);
    lab.solver().addMix(0.5, 0.5, 14 / n, { oil: 1 });
    const s = lab.look('splodascope').settings;
    const over = thin
      ? { thinGap: 1, advection: s.advection, oilTension: s.oilTension, oilBodies: 0, diff: s.diffusionRate }
      : { oilTension: s.oilTension, diff: s.diffusionRate };
    await lab.step(6, over, true);
    const c = window.__cuts, steps = [];
    for (let k = 0; k < 2; k++) {
      c.all = 0; c.by = {}; c.on = true;
      await lab.step(1, over);
      c.on = false;
      steps.push({ all: c.all, by: { ...c.by }, chM: c.chM ?? 0 });
    }
    return steps;
  }, { n, thin });

  // chsub: the thin gap's Cahn-Hilliard substeps.
  for (const n of [768, 384]) {
    const [a, b] = await counted(n, true);
    const subs = plan(n), mark = Math.ceil(subs * src.MIX_PHASE_CH);
    const mu = a.by.mixMu ?? 0;
    console.log(`  ${n}² thin step: ${a.all} dispatches, mixMu ${mu} then ${b.by.mixMu ?? 0}, mixUpdate ${a.by.mixUpdate ?? 0}; plan ${subs} substeps × share ${src.MIX_PHASE_CH}`);
    if (n !== 768) continue;
    /*
      Each substep's m and how many there are, multiplied: the step's whole
      Cahn-Hilliard M·dt, which the cut must keep (within 1%, float32's
      share of a rounding), with no substep past MIX_CH_MAX_M (the bound
      mixCHPlan keeps every substep stable under). The count must be the
      mark exactly: fewer at the same total is a substep past the bound or a
      total cut, and both are read here too, but say so plainly.
    */
    const m = a.chM, total = mu * m, want = subs * planM(n) * src.MIX_PHASE_CH;
    check('the counter sees the thin step\'s Cahn-Hilliard: mixMu over 0 and the same on two steps, and its substep\'s M·dt read back',
      mu > 0 && mu === (b.by.mixMu ?? 0) && m > 0 && m === b.chM, `${mu} and ${b.by.mixMu ?? 0}; m ${m.toPrecision(4)} and ${b.chM.toPrecision(4)}`);
    line('chsub', `a 768² thin step runs the oil's Cahn-Hilliard in ceil(${subs} × ${src.MIX_PHASE_CH}) = ${mark} substeps with the same M·dt (53-16c)`,
      mu === mark && Math.abs(total / want - 1) <= 0.01 && m <= src.MIX_CH_MAX_M * (1 + 1e-6),
      `mixMu ${mu} a step (mark ${mark}), M·dt ${mu} × ${m.toPrecision(4)} = ${total.toPrecision(4)} against ${want.toPrecision(4)} (mark within 1%), substep m ≤ ${src.MIX_CH_MAX_M} (main runs the plan's ${subs} at a share each)`,
      mu === subs && Math.abs(m / (planM(n) * src.MIX_PHASE_CH) - 1) <= 1e-5);
  }

  // squeeze: the old plate's sweeps.
  const [o, o2] = await counted(256, false);
  const rb = o.by.squeezeRedBlack ?? 0, vb = o.by.squeezeVelBuf ?? 0, up = o.by.squeezeUpdate ?? 0;
  console.log(`  256² open step: ${o.all} dispatches, squeezeRedBlack ${rb} then ${o2.by.squeezeRedBlack ?? 0}, squeezeVelBuf ${vb}, squeezeUpdate ${up}`);
  check('the counter sees the open step: dispatches over 0 and squeezeUpdate still dispatched (the field the plate reads stays)',
    o.all > 0 && up >= 1, `${o.all} dispatches, squeezeUpdate ${up}`);
  line('squeeze', 'an open-plate step makes no squeeze sweeps: squeezeRedBlack 0 and squeezeVelBuf 0 (38w-19c)',
    rb === 0 && vb === 0, `squeezeRedBlack ${rb}, squeezeVelBuf ${vb}, mark 0 and 0`,
    rb === 2 * src.SQUEEZE_SWEEPS && vb === 1);
} finally { await close(); }

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
