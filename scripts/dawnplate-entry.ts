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
 * the lab, which the Mac app's DawnPlate.swift drives). 6b-5's openLook, the
 * app's FluidSimulation stepped on the lab's solver with nothing else of the
 * frame loop, went in 13-native-6b-8, once the owner's MacBook Pro had read
 * 6b-6's engine on Metal (the plan's log for 6b-8 has the numbers).
 */
import './lab-entry';
import { FluidSimulation } from '../src/sim/fluidSimulation';
import { setShowSeed } from '../src/lib/rng';
import type { VisualizerSettings } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { stepOver } from './dawnplate-engine';
// The engine's messages the helper serves (PLAN 13-native-6b-1), for scripts/dawnplate-host.mjs.
export { EngineLane, gridOf, readEngineIn, ENGINE_WIRE_VERSION } from './dawnplate-engine';
// The app's engine on a canvas facade (PLAN 13-native-6b-6), for the engine lane.
export { openApp } from './dawnplate-app';
// The worker's own words the page's plate sends besides the engine shape's (PLAN 13-native-6b-7).
export { MAC_WORKER_WORDS, MAC_HELPER_WORDS } from '../src/engine/macWire';
// The film's kind as the app writes it, read back into the engine's command (PLAN 50d-5e-2b).
export { MAC_FILM_LINE, filmCommand } from '../src/engine/macWire';
// The Mac app's fingers straight to the helper, and the hops' timing (PLAN 13-native-6b-4, 6b-2).
export { makeFingerLane, hopStats } from '../src/engine/fingerLane';
// The show's fixed clock, for a stepped film (PLAN 13-native-film-1, the helper's `stepped`):
// the bundle's own copy, the one the engine it opens reads, so stepping it here steps the engine.
export { beginFixedClock, tickFixedClock, endFixedClock, showNow } from '../src/lib/showClock';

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

export type PlateRun = { settings: VisualizerSettings; over: Partial<GpuStepParams>; device: GPUDevice; N: number };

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
 * One frame: `steps` solver steps, then the plate drawn into `into`. Each half
 * waits for the GPU to finish it, so the two times are the GPU's work plus the
 * submit, the same on both hosts; the host needs the frame finished anyway
 * before it hands the surface to the screen.
 */
export async function drawFrame(run: PlateRun, size: number, into: () => { texture: GPUTexture; format: GPUTextureFormat }, steps = 1) {
  const L = lab();
  const q = run.device.queue;
  const t0 = performance.now();
  await L.step(steps, run.over, true);
  await q.onSubmittedWorkDone();
  const t1 = performance.now();
  // Asked for only now: a canvas's texture lasts one task, and the step's wait above is several.
  await L.render(size, run.settings, { zoom: 1, keepPlate: true, into: into() });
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
  await L.step(steps, run.over, true, false);
  await L.render(size, run.settings, { zoom: 1, keepPlate: true, into: into() });
  const t1 = performance.now();
  const done = run.device.queue.onSubmittedWorkDone().then(() => performance.now());
  return { encodeMs: t1 - t0, submitted: t1, done };
}

/** The plate read back once, for a host to see that it drew a look and not a blank (the lab's own readback). */
export async function readFrame(run: PlateRun, size: number): Promise<number[]> {
  return (await lab().render(size, run.settings, { zoom: 1 })) as number[];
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

(globalThis as unknown as { dawnplate: unknown }).dawnplate = { openClassic, drawFrame, submitFrame, readFrame, runPage };
