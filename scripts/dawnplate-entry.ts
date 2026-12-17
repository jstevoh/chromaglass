/*
 * One look played by the engine outside a page (PLAN 13-native-6a): the lab's
 * solver and the plate's own shader, Classic laid as the app lays it, stepped
 * and drawn a frame at a time into whatever texture the host hands in.
 *
 * Two hosts run this file and nothing else differs between them, which is
 * what makes their numbers comparable. The Mac app's Node helper
 * (scripts/dawnplate-host.mjs) runs it on Dawn, Chromium's own WebGPU, built
 * as a Node addon, and hands it an IOSurface the app shows on its own
 * CAMetalLayer. A page (the web view in the same app, or Chromium) runs it on
 * the browser's WebGPU and hands it its canvas's texture. Either way the
 * plate draws where the frame is shown: no read back, no copy.
 *
 * Why the lab and not the app's own frame loop: the frame loop still lives in
 * the page (50c moves it into src/engine a piece at a time, and 13-native-6b
 * is where it gets a second host). The lab is the same solver class and the
 * same plate shader, laid by the app's own seedPreset, so what this proves,
 * that WGSL written for the page compiles and draws on Dawn outside it and
 * reaches the screen without a copy, holds for the engine when it moves.
 *
 * Since 13-native-6b-6 the engine lane no longer plays a look from here: it
 * mounts the app's own engine, frame loop and all (openApp, in
 * dawnplate-app.ts), so the cords, the hands, the bubbles, the music, the
 * dish's turning, the rings, evolve, the back layer, the phrase and the pace
 * run as they do in the page. What stays here is 6a's frame lane (Classic on
 * the lab, which the Mac app's DawnPlate.swift drives) and 6b-5's openLook,
 * kept until the owner's Mac has read 6b-6 against it (the plan's needs list).
 */
import './lab-entry';
import { createNoise2D } from 'simplex-noise';
import { FluidSimulation } from '../src/sim/fluidSimulation';
import { GRID_SIZE } from '../src/sim/constants';
import { makeRng, restartStreams, setShowSeed, showSeed } from '../src/lib/rng';
import { magnetsOnPlate } from '../src/gpu/plateUniforms';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS } from '../src/presetPlate';
import type { VisualizerSettings } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { stepOver, type EngineLane } from './dawnplate-engine';
// The engine's messages the helper serves (PLAN 13-native-6b-1), for scripts/dawnplate-host.mjs.
export { EngineLane, gridOf, readEngineIn, ENGINE_WIRE_VERSION } from './dawnplate-engine';
// The app's engine on a canvas facade (PLAN 13-native-6b-6), for the engine lane.
export { openApp } from './dawnplate-app';
// The worker's own words the page's plate sends besides the engine shape's (PLAN 13-native-6b-7).
export { MAC_WORKER_WORDS } from '../src/engine/macWire';

/* The lab's API as lab-entry puts it on the global (window.lab in a page). */
type LabApi = {
  create(N: number, L: number): Promise<unknown>;
  look(id: string): { settings: VisualizerSettings };
  solver(): { addMix(x: number, y: number, r: number, o: { oil: number }): void; device: GPUDevice; prepareThinGap(): Promise<void> };
  addDye(d: number[]): void;
  addOilDye(d: number[]): void;
  flush(): void;
  step(n: number, over: Partial<GpuStepParams>, flushed: boolean, wait?: boolean): Promise<void>;
  render(size: number, over: Partial<VisualizerSettings>, cam: Record<string, unknown>): Promise<number[] | null>;
};
const lab = (): LabApi => (globalThis as unknown as { lab: LabApi }).lab;

/*
 * Classic's dish exactly as the app lays it: the app's FluidSimulation runs
 * its own seedPreset('classic') against a stand-in solver that keeps what it
 * is handed (the oil as addMix discs, the dye at the solver's grid by
 * layDye). classicdish.mjs lays its plate the same way and says why.
 */
function classicLay(N: number, seed: number) {
  setShowSeed(seed);
  const sim = new FluidSimulation(192, 0, 0, 0.1) as unknown as {
    gpu: unknown; addDensity: unknown; addOilDensity: unknown; seedPreset(id: string, r: () => number): void;
  };
  const mixes: { x: number; y: number; r: number; oil: number }[] = [];
  let water: number[] | null = null, oil: number[] | null = null;
  sim.gpu = new Proxy({
    N,
    addMix: (x: number, y: number, r: number, o: { oil: number }) => { mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye: Float32Array, o: Float32Array) => {
      if (dye.length !== N * N * 4 || o.length !== N * N * 4) return false;
      oil = Array.from(o);
      water = Array.from(dye, (v, i) => v - oil![i]);
      return true;
    },
    layShare: () => {},
  }, { get: (t, k) => (t as Record<string | symbol, unknown>)[k] });
  sim.addDensity = () => {};
  sim.addOilDensity = () => {};
  sim.seedPreset('classic', () => 0);
  if (!water || !oil) throw new Error('Classic did not lay its dye at the solver\'s grid');
  return { mixes, water: water as number[], oil: oil as number[] };
}

/*
 * The app's own plate, when the helper plays a look as the app does
 * (openLook, PLAN 13-native-6b-5): the app's FluidSimulation on the lab's
 * solver, its noise, its clock, and what the desk last said about the show.
 */
export type AppPlate = {
  sim: FluidSimulation;
  noise2D: (x: number, y: number) => number;
  /** The show's clock in seconds, advanced a step at a time and only while the show runs, as tick.ts's is. */
  time: number;
  /** Whether the show runs (the desk's isActive): a held plate is drawn and not stepped. */
  active: boolean;
  /** The look last laid. */
  look: string;
  /** The dyes its seedPreset laid, as it returned them: where the look landed, not only its id. */
  laid: number[];
};

export type PlateRun = { settings: VisualizerSettings; over: Partial<GpuStepParams>; device: GPUDevice; N: number; app?: AppPlate };

/*
 * Lays Classic's dish on an N² solver and answers what each frame steps and
 * draws with: the look's own settings, or those the page opened the helper
 * with (`open`, PLAN 13-native-6b-1), which the dish is laid the same under.
 */
export async function openClassic(N = 512, seed = 5, settings?: VisualizerSettings): Promise<PlateRun> {
  const L = lab();
  await L.create(N, N);
  const s = settings ?? L.look('classic').settings;
  const lay = classicLay(N, seed);
  const sv = L.solver();
  for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
  L.addDye(lay.water); L.addOilDye(lay.oil);
  L.flush();
  // The look's own liquid, as classicdish steps it (dawnplate-engine.ts's stepOver, which a settings patch reruns).
  return { settings: s, over: stepOver(s), device: sv.device, N };
}

/*
 * A look played as the app plays it (PLAN 13-native-6b-5). openClassic above
 * lays the app's dish and then steps the lab's solver with the eleven liquid
 * settings stepOver reads; everything else the app's step derives from the
 * settings (globalSpeed's timestep, the drift, the stir's cell clock, the
 * slosh, a look's magnets, the liquids' own step) never reached the helper,
 * so a setting the page moved that only deriveStep reads moved nothing on the
 * Mac's plate. Here the app's own FluidSimulation owns the solver, exactly as
 * src/engine/start.ts and layers.ts build it: the app's grid for the
 * simulation's CPU side (192), the look laid by its seedPreset with the
 * show's noise, and each step taken by the same two calls the engine's step
 * stage makes (src/engine/frame/step.ts): stepLiquid at the dye's rate, then
 * step(settings, time, noise2D), which derives the GpuStepParams and steps
 * the solver itself. The plate is drawn from that step (its magnets, its
 * cell clock, the show's time), so the draw and the step read one state.
 *
 * What the app's frame loop adds on top and the helper still leaves out is
 * in the PR and the plan (13-native-6b-6): the patch bay's cords (the page
 * sends settings already folded), magnetFor's hands, bubbles, music, the
 * plates' turning, evolve, the back layer. Those live in the loop's other
 * stages and arrive when the loop itself runs here.
 */
export async function openLook(N = 512, seed = 5, settings?: VisualizerSettings, look = 'classic'): Promise<PlateRun> {
  const L = lab();
  await L.create(N, GRID_SIZE);
  const s = settings ?? L.look(look).settings;
  setShowSeed(seed);
  // The page's noise exactly (src/engine/palette.ts): the same seed draws the same field.
  const noise2D = createNoise2D(makeRng(showSeed(), 'plate.noise').float);
  const sim = new FluidSimulation(GRID_SIZE, s.diffusionRate, 0.0001, 0.01);
  sim.layerIndex = 0;
  const laid = sim.seedPreset(look, noise2D);
  const sv = L.solver();
  sim.attachGpu(sv as unknown as Parameters<FluidSimulation['attachGpu']>[0]);
  /*
    The thin gap's pipelines built before the first frame, not during it.
    The solver builds them itself on its first thin step if nobody asked
    (fluid.ts, prepare), but then that frame waits on a compile the host
    times as a frame. The lab asks the same way before it steps.
  */
  await sv.prepareThinGap();
  return { settings: s, over: stepOver(s), device: sv.device, N, app: { sim, noise2D, time: 0, active: true, look, laid } };
}

/*
 * `steps` of the app's step on an openLook plate: what tick.ts sets on each
 * plate before it steps (the step's length in seconds, the drop's height and
 * fingering), then step.ts's two calls. Nothing runs while the show is held,
 * as in the app, where neither the clock nor the solver moves while the desk
 * says the show is stopped. All of it is encoded and submitted without a
 * wait; the one readback a frame (syncFromGpu, as loop.ts does after the
 * steps) maps asynchronously and lands a frame later, as the page's does.
 */
function stepApp(run: PlateRun, steps: number) {
  const app = run.app!;
  if (!app.active) return;
  const { sim, noise2D } = app;
  const s = run.settings;
  const dt = 1 / 60;
  const adv = s.advection ?? 0.45;
  for (let k = 0; k < steps; k++) {
    sim.dtSeconds = dt;
    sim.dropHeight = s.dropHeight ?? 0;
    sim.dropFingering = s.fingering ?? 0;
    sim.stepLiquid(dt, sim.dt * adv * (GRID_SIZE - 2));
    app.time += dt;
    sim.step(s, app.time, noise2D);
  }
  sim.syncFromGpu();
}

/* What the plate is drawn with besides the settings: on an app plate, the app's own step's state. */
function camOf(run: PlateRun): Record<string, unknown> {
  const app = run.app;
  if (!app) return {};
  return { time: app.time, cellClock: app.sim.cellClock, magnets: magnetsOnPlate(app.sim.lastStep) };
}

/*
 * What the lane holds for the plate, taken between frames (PLAN 13-native-6b-5):
 * whether the show runs, from the desk, and each look the page laid since the
 * last frame (a `command` applyPreset). A look is laid as the engine's
 * applyPreset lays it (src/engine/acts.ts, lay.ts): its extras registered
 * under its id first, since seedPreset reads them, then the streams restarted
 * under the look's name, the dish cleared and the look's dish laid. Only the
 * plate's half: the look's settings come as a `settings` message of their own,
 * as the page sends them, and the phase (a glide from the old dish) is the
 * loop's and waits for it.
 */
export function takeLane(run: PlateRun, lane: EngineLane) {
  const app = run.app;
  if (!app) return;
  app.active = lane.desk?.isActive !== false;
  for (const l of lane.takeLooks()) {
    const id = l.presetId, extras = l.extras;
    if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[id] = extras.contract;
    else if (extras && !extras.contract) delete PRESET_CONTRACTS[id];
    if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[id] = extras.injectStyles;
    if (extras?.liquids) PRESET_LIQUIDS[id] = extras.liquids;
    restartStreams(`look:${id}`, 'plate.');
    app.sim.clearAll();
    app.laid = app.sim.seedPreset(id, app.noise2D);
    app.look = id;
  }
}

/*
 * One frame: `steps` solver steps, then the plate drawn into `into`. Each half
 * waits for the GPU to finish it, so the two times are the GPU's work plus the
 * submit, the same on both hosts; the host needs the frame finished anyway
 * before it hands the surface to the screen.
 */
export async function drawFrame(run: PlateRun, size: number, into: () => { texture: GPUTexture; format: GPUTextureFormat }, steps = 1) {
  const L = lab();
  const q = run.device.queue;
  const t0 = performance.now();
  if (run.app) stepApp(run, steps);
  else await L.step(steps, run.over, true);
  await q.onSubmittedWorkDone();
  const t1 = performance.now();
  // Asked for only now: a canvas's texture lasts one task, and the step's wait above is several.
  await L.render(size, run.settings, { zoom: 1, keepPlate: true, into: into(), ...camOf(run) });
  await q.onSubmittedWorkDone();
  const t2 = performance.now();
  return { stepMs: t1 - t0, drawMs: t2 - t1 };
}

/*
 * One frame handed to the GPU without waiting for it (PLAN 13-native-6a-2),
 * for the Mac app's helper. `drawFrame` above waits twice a frame, once after
 * the step and once after the draw, so the GPU sits idle while the CPU hears
 * it finished and encodes what comes next, and the helper could not take the
 * app's next frame until this one was done: one frame in flight. On the
 * MacBook Pro at 512² that was 11.7 ms from asking to drawn against a
 * refresh of 8.3, so the app showed every other refresh at 120 Hz, 60 frames
 * a second, while the GPU's own work for the frame fitted the refresh.
 *
 * Here the steps and the draw go to the queue back to back and the function
 * returns once they are submitted, with `done`, which resolves when the GPU
 * has finished this frame and everything before it. The queue runs frames in
 * the order they were submitted, so the next frame's step cannot overtake
 * this frame's draw; what the host must still hold back is the surface,
 * which it hands to the screen only once `done` says the GPU wrote it.
 * `encodeMs` is the CPU's share (the submit), the part that overlaps the
 * previous frame's GPU work now.
 */
export async function submitFrame(run: PlateRun, size: number, into: () => { texture: GPUTexture; format: GPUTextureFormat }, steps = 1) {
  const L = lab();
  const t0 = performance.now();
  if (run.app) stepApp(run, steps);
  else await L.step(steps, run.over, true, false);
  await L.render(size, run.settings, { zoom: 1, keepPlate: true, into: into(), ...camOf(run) });
  const t1 = performance.now();
  const done = run.device.queue.onSubmittedWorkDone().then(() => performance.now());
  return { encodeMs: t1 - t0, submitted: t1, done };
}

/** The plate read back once, for a host to see that it drew a look and not a blank (the lab's own readback). */
export async function readFrame(run: PlateRun, size: number): Promise<number[]> {
  return (await lab().render(size, run.settings, { zoom: 1, ...camOf(run) })) as number[];
}

/*
 * The page's side of the comparison: the same frames drawn into a canvas on
 * the page's own WebGPU, a frame a refresh, for `seconds`. Run in Chromium
 * (`node scripts/dawnplate.mjs --web`) and in the Mac app's web view
 * (`--webview`, the app opened on a page with no engine of its own), so the
 * three hosts differ only in where the WGSL runs and how the frame reaches
 * the screen. The frame's gap is from one refresh's callback to the next
 * that drew: what the page's own plate would show.
 */
export async function runPage(N: number, size: number, seconds: number, steps = 1) {
  const run = await openClassic(N);
  const dpr = devicePixelRatio || 1;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.style.cssText = `position:fixed;left:0;top:0;width:${size / dpr}px;height:${size / dpr}px;z-index:2147483647`;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('webgpu') as GPUCanvasContext;
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: run.device, format, alphaMode: 'opaque' });
  const errors: string[] = [];
  run.device.addEventListener('uncapturederror', (e) => { if (errors.length < 20) errors.push((e as GPUUncapturedErrorEvent).error.message.slice(0, 300)); });
  // One frame offscreen first: the plate's pipelines are built on it, not on a canvas texture that lasts one task.
  const warm = run.device.createTexture({ size: [size, size], format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
  await drawFrame(run, size, () => ({ texture: warm, format }), steps);
  warm.destroy();
  const stepMs: number[] = [], drawMs: number[] = [], gaps: number[] = [];
  const t0 = performance.now();
  let last = 0, frames = 0;
  while (performance.now() - t0 < seconds * 1000) {
    const at = await new Promise<number>((r) => requestAnimationFrame(r));
    const t = await drawFrame(run, size, () => ({ texture: ctx.getCurrentTexture(), format }), steps);
    stepMs.push(t.stepMs); drawMs.push(t.drawMs);
    if (last) gaps.push(at - last);
    last = at;
    frames++;
  }
  const took = (performance.now() - t0) / 1000;
  const median = (a: number[]) => { const q = a.slice(Math.min(10, a.length >> 2)).sort((x, y) => x - y); return q.length ? q[q.length >> 1] : 0; };
  canvas.remove();
  return { grid: N, size, steps, seconds: took, frames, framesPerSecond: frames / took, stepMs: median(stepMs), drawMs: median(drawMs), frameGapMs: median(gaps), format, errors };
}

(globalThis as unknown as { dawnplate: unknown }).dawnplate = { openClassic, openLook, takeLane, drawFrame, submitFrame, readFrame, runPage };
