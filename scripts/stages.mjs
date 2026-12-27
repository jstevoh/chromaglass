/**
 * Where a solver step's time goes, stage by stage (H0, docs/webgpu-plan.md).
 *
 * A step is one compute pass with one timestamp pair on it, so what the
 * profiler reports is about nine milliseconds for a hundred-odd dispatches
 * and no way to tell which of them it is. `?stages` opens a pass per named
 * stage instead, and this reads them back.
 *
 * It prints two tables: the stages at the grid asked for, and the same totals
 * against the single-pass number, because splitting adds a dozen pass
 * boundaries a step and the sum is therefore a little high. Read the shares.
 *
 *   npm run stages                  the local ladder's top rung (768²)
 *   npm run stages -- --grid 512    somewhere else on it
 *   npm run stages -- --seconds 30  longer, for a quieter median
 *   npm run stages -- --looks classic,lava-lamp   those looks, one after another
 *   npm run stages -- --looks all   every look in src/presets.ts (PLAN 46d)
 *   npm run stages -- --kernels     each kernel inside each stage as well (PLAN 52-13a-8)
 *
 * `--looks` is for 46d's question, which is not "where does a step go" but
 * "on which look": a look that turns on the second layer, ferrofluid, the
 * mix gap or a garden runs stages Classic never opens, and the hunt for the
 * next millisecond has to start from the look that spends it. Each look gets
 * its own load (a fresh `?stages` plate at the same pinned grid, so the
 * governor is not choosing a different rung per look), its two tables, and a
 * line in the summary at the end: the frame, a step whole, and the three
 * stages that cost most. Thirty-three looks at twenty seconds and eight more
 * whole is about twenty minutes on the Mac, so the run belongs under
 * maclock. The default is still Classic alone, the plate every earlier
 * number in docs/webgpu-plan.md was read on.
 *
 * `--kernels` is for the question the stage table raises and cannot answer:
 * "advect dye" is 57 % of a 768² step on the owner's Macs, and that stage is
 * the faces, the substep plan and a carry for each thing the flow carries.
 * `?stages=kernels` gives every kernel a pass of its own
 * (`src/gpu/fluid/kernelPass.ts`), and the table under each look names them
 * as `stage/kernel` with how many passes a step each took. Several hundred
 * pass boundaries a step make the split sum read higher than `--kernels`
 * off; the line above the table gives both, and a kernel's share is what to
 * read. The browser is started with its developer features on for this, so
 * its timestamps are not rounded to a tenth of a millisecond: a kernel's pass
 * at a small grid is shorter than that.
 *
 * **Compare two settings by alternating runs in pairs, not by running each
 * once.** The plate is chaotic and its state changes what a step costs: one
 * pass over the grids read 384² as *slower* than 512², which would have meant
 * a rung on the quality ladder that costs more than the finer one above it.
 * Run again at eighteen seconds, alternating, and 384² is 6.60 ms against
 * 512²'s 8.26 — the first reading was the weather. Two runs each way, and
 * read the pair, not the number.
 */

import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const PORT = port(4331);
const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const GRID = Number(argOf('grid', 768)) || 768;
const SECONDS = Number(argOf('seconds', 20)) || 20;
/** `--set turbScale=0;spin=0` — measure the same plate with a force switched off. */
const SET = argOf('set', null);
/** The looks' ids, read from src/presets.ts as startup.mjs and rig.mjs read them. */
const PRESET_IDS = [...readFileSync('src/presets.ts', 'utf8').matchAll(/^ {4}id: '([^']+)'/gm)].map((m) => m[1]);
const LOOKS_ARG = argOf('looks', 'classic');
const LOOKS = LOOKS_ARG === 'all' ? PRESET_IDS : LOOKS_ARG.split(',').map((x) => x.trim()).filter(Boolean);
{
  // A misspelt id would load the default look under the wrong name and the
  // summary would compare Classic with itself: refuse it before the browser.
  const unknown = LOOKS.filter((id) => !PRESET_IDS.includes(id));
  if (unknown.length || !LOOKS.length) {
    console.error(`unknown look(s): ${unknown.join(', ') || '(none given)'}; the ids are ${PRESET_IDS.join(', ')}`);
    process.exit(2);
  }
}
/** `--kernels`: time each kernel inside each stage, not only the stage. */
const KERNELS = process.argv.includes('--kernels');
/** `--json out.json` — every look's tables as numbers, for a write-up or a diff of two runs. */
const JSON_OUT = argOf('json', null);

{
  const held = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(PORT, '127.0.0.1');
  });
  if (held) { console.error(`port ${PORT} is already in use.`); process.exit(2); }
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
await new Promise((r) => setTimeout(r, 2500));

const browser = await launchChromium(chromium, KERNELS ? { args: ['--enable-webgpu-developer-features'] } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.addInitScript(() => { try { sessionStorage['chromaglass-audio-source'] = 'simulated'; } catch { /* first run */ } });

const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);
const summary = [];

for (const LOOK of LOOKS) {
  if (LOOKS.length > 1) console.log(`\n=== ${LOOK} (${LOOKS.indexOf(LOOK) + 1} of ${LOOKS.length}) ===`);
  // `?stages` from the first frame, a pinned grid so the governor is not also
  // moving, and the look named so the plate is the same plate every run.
  await page.goto(`http://localhost:${PORT}/?debug&stages${KERNELS ? '=kernels' : ''}&look=${LOOK}&tier=local&sim=${GRID}${argOf('steps', null) ? `&steps=${argOf('steps', '')}` : ''}`, { waitUntil: 'load' });
  await page.waitForFunction((g) => window.chromaglassDebug?.().status?.grid === g, GRID, { timeout: 60_000 });
  if (SET) {
    const patch = Object.fromEntries(SET.split(';').map((kv) => {
      const [k, v] = kv.split('=');
      return [k, v === 'true' ? true : v === 'false' ? false : Number(v)];
    }));
    await page.evaluate((x) => window.chromaglassSettings(x), patch);
    console.log(`  set ${JSON.stringify(patch)}`);
}
console.log(`\n${await page.evaluate(() => window.chromaglassDebug().engine)}  ·  ${SECONDS}s\n`);

// Let the plate fill and the profiler's smoothing settle before reading.
// Over the last half of the wait, what the thin gap's carries asked is read
// every quarter second: a carry costs its kernel times its substeps, and one
// reading at the end would be whichever step happened to land last.
const asked = [];
await page.waitForTimeout(SECONDS * 500);
for (let t = 0; t < SECONDS * 2; t++) {
  await page.waitForTimeout(250);
  const c = await page.evaluate(() => window.chromaglassDebug().webgpu?.carrySubsteps?.[0] ?? null);
  if (c) asked.push(c.asked);
}
asked.sort((a, b) => a - b);

const read = async () => page.evaluate(() => {
  const d = window.chromaglassDebug();
  return {
    solver: d.webgpu?.solver ?? [],
    untimed: d.webgpu?.untimedKernels ?? [],
    carry: d.webgpu?.carrySubsteps ?? [],
    stage: d.webgpu?.timings ?? {},
    steps: d.solver().stepsPerSec,
    layers: d.solver().layers,
    // The timestep itself: what the loop is stepping the liquid by. Motion a
    // second is this times the rate, and H2b's whole claim is that the
    // product holds while the rate falls.
    dt: d.fluids?.[0]?.dt ?? 0,
    lean: d.fluids?.[0]?.clockLean ?? 1,
    drive: d.phrase?.().drive ?? 1,
    speed: d.settings?.globalSpeed ?? 0,
    frameMs: d.status?.frameMs ?? 0,
  };
});
const split = await read();
if (asked.length) {
  console.log(`the carries' substeps a step: median ${asked[asked.length >> 1]}, most ${asked[asked.length - 1]}, of ${split.carry[0]?.encoded ?? '?'} encoded\n`);
}
/*
  Under `--kernels` a layer's readings are named `stage/kernel#turn`, one per
  pass. Folded twice: by stage, so the tables below and the summary read as
  they do without the flag, and by kernel, summing the turns, because a carry
  that comes back to the same kernel after another's turn costs the step all
  of its passes.
*/
const fold = (layer, key) => {
  const out = {};
  for (const [k, ms] of Object.entries(layer ?? {})) {
    const name = key(k);
    out[name] = (out[name] ?? 0) + ms;
  }
  return out;
};
const kernels = KERNELS ? split.solver.map((layer) => {
  const ms = fold(layer, (k) => k.replace(/#\d+$/, ''));
  const passes = fold(Object.fromEntries(Object.keys(layer ?? {}).map((k) => [k, 1])), (k) => k.replace(/#\d+$/, ''));
  return Object.entries(ms).filter(([k]) => k.includes('/')).map(([k, v]) => ({ kernel: k, ms: v, passes: passes[k] })).sort((a, b) => b.ms - a.ms);
}) : null;
const staged = KERNELS ? { ...split, solver: split.solver.map((layer) => fold(layer, (k) => k.split('/')[0])) } : split;

// The same plate with the splitting off, for what a step really costs.
await page.evaluate(() => window.chromaglassDebug().webgpu.stageTimings(false));
await page.waitForTimeout(8000);
const whole = await read();

for (let i = 0; i < staged.solver.length; i++) {
  const rows = Object.entries(staged.solver[i] ?? {}).filter(([k]) => k !== 'solver step');
  if (!rows.length) continue;
  const sum = rows.reduce((a, [, ms]) => a + ms, 0);
  console.log(`layer ${i} — ${rows.length} stages, ${sum.toFixed(2)} ms a step split, ` +
    `${(whole.solver[i]?.['solver step'] ?? 0).toFixed(2)} ms whole\n`);
  console.log(`  ${pad('stage', 18)}${padL('ms', 8)}${padL('share', 8)}`);
  for (const [k, ms] of rows.sort((a, b) => b[1] - a[1])) {
    console.log(`  ${pad(k, 18)}${padL(ms.toFixed(3), 8)}${padL((ms / sum * 100).toFixed(1) + '%', 8)}`);
  }
  console.log('');
  if (kernels?.[i]?.length) {
    const untimed = split.untimed[i] ?? 0;
    console.log(`  ${kernels[i].length} kernels in ${kernels[i].reduce((n, r) => n + r.passes, 0)} passes a step` +
      (untimed ? `; ${untimed} passes went UNTIMED for want of a slot, so these shares are short` : '') + '\n');
    console.log(`  ${pad('stage/kernel', 44)}${padL('ms', 8)}${padL('share', 8)}${padL('passes', 8)}`);
    for (const r of kernels[i].slice(0, 30)) {
      console.log(`  ${pad(r.kernel, 44)}${padL(r.ms.toFixed(3), 8)}${padL((r.ms / sum * 100).toFixed(1) + '%', 8)}${padL(r.passes, 8)}`);
    }
    console.log('');
  }
}

const drawing = Object.entries(whole.stage).reduce((a, [, ms]) => a + ms, 0);
const stepMs = whole.solver.reduce((a, s) => a + (s?.['solver step'] ?? 0), 0);
console.log(`a frame at ${GRID}²: ${whole.frameMs.toFixed(1)} ms, ` +
  `${whole.steps.toFixed(1)} steps/s over ${whole.layers} layer(s)`);
// The same two while the step was split: a split that changed how fast the plate steps changed what it measured.
console.log(`  while split: ${split.frameMs.toFixed(1)} ms a frame, ${split.steps.toFixed(1)} steps/s`);
console.log(`  dt ${whole.dt.toExponential(3)} — ${(whole.steps * whole.dt).toExponential(3)} of liquid a second` +
  `  (speed ${whole.speed}, clock lean ${whole.lean.toFixed(3)}, phrase drive ${whole.drive.toFixed(3)})`);
console.log(`  the solver   ${stepMs.toFixed(2)} ms a step, every layer`);
console.log(`  the drawing  ${drawing.toFixed(2)} ms a frame`);

// The summary's three costliest stages are read from the split pass, summed
// over the layers: a look with a second layer pays each stage twice, and that
// is the cost the hunt is after.
const byStage = {};
for (const layer of staged.solver) for (const [k, ms] of Object.entries(layer ?? {})) if (k !== 'solver step') byStage[k] = (byStage[k] ?? 0) + ms;
const top = Object.entries(byStage).sort((a, b) => b[1] - a[1]).slice(0, 3);
summary.push({ look: LOOK, frameMs: whole.frameMs, stepMs, drawingMs: drawing, steps: whole.steps, layers: whole.layers, top, staged: staged.solver, whole: whole.solver, stage: whole.stage, splitSteps: split.steps, splitFrameMs: split.frameMs, substeps: asked.length ? { median: asked[asked.length >> 1], most: asked[asked.length - 1], encoded: split.carry[0]?.encoded } : null, ...(kernels ? { kernels, untimed: split.untimed } : {}) });
}

if (LOOKS.length > 1) {
  console.log(`\nevery look at ${GRID}², costliest step first\n`);
  console.log(`  ${pad('look', 20)}${padL('frame', 8)}${padL('step', 8)}${padL('draw', 8)}${padL('steps/s', 9)}  layers  costliest stages (ms a step, split)`);
  for (const r of [...summary].sort((a, b) => b.stepMs - a.stepMs)) {
    console.log(`  ${pad(r.look, 20)}${padL(r.frameMs.toFixed(1), 8)}${padL(r.stepMs.toFixed(2), 8)}${padL(r.drawingMs.toFixed(2), 8)}${padL(r.steps.toFixed(1), 9)}  ${padL(r.layers, 6)}  ${r.top.map(([k, ms]) => `${k} ${ms.toFixed(2)}`).join(', ')}`);
  }
}
if (JSON_OUT) {
  // The Air's batch of 2026-12-18 ran in a fresh worktree, which has no git-ignored scratch/, and
  // the write threw ENOENT after twenty minutes of readings, losing the JSON (the table had printed).
  mkdirSync(dirname(JSON_OUT), { recursive: true });
  writeFileSync(JSON_OUT, JSON.stringify({ grid: GRID, seconds: SECONDS, set: SET, looks: summary }, null, 1));
  console.log(`\nwrote ${JSON_OUT}`);
}

await browser.close();
stop();
