// The same measurement body for both engines (PLAN 13-native-speed). In the native app it is
// the --check-eval file; in Chromium the driver wraps it in an async function and evaluates it.
// speed.mjs fills the __CAPS__ fields. Mode A only: no projector, no wall.
const WARM = __WARM__, MEASURE = __MEASURE__;
const MARK = '__MARK__';          // the driver's listener, told when measuring starts and ends
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mark = (what) => fetch(`${MARK}/${what}`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
const out = { ua: navigator.userAgent, gpu: !!navigator.gpu };
if (!navigator.gpu) return JSON.stringify({ ...out, error: 'no navigator.gpu' });

// The show drawing at all, on WebGPU.
let drew = false;
for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) {
  const d = dbg();
  if (d && d.webgpu && d.webgpu.frames > 120) { drew = true; break; }
}
if (!drew) {
  const d = dbg();
  return JSON.stringify({ ...out, error: 'show never drew 120 WebGPU frames', status: d && d.status, webgpu: d && d.webgpu ? { label: d.webgpu.label, frames: d.webgpu.frames } : null });
}

// Frame clock: the show's own call for the canvas texture it draws into, once a frame.
const stamps = [];
const proto = GPUCanvasContext.prototype;
const gct = proto.getCurrentTexture;
proto.getCurrentTexture = function () {
  if (this.canvas && this.canvas.id === 'liquid-canvas') stamps.push(performance.now());
  return gct.call(this);
};

await sleep(WARM);

// Measure.
const steps = (s) => s.stepFrames.reduce((a, n, k) => a + n * k, 0);   // slot 3 is "3 or more"
const frames = (s) => s.stepFrames.reduce((a, n) => a + n, 0);
const solver0 = dbg().solver();
const gpu0 = dbg().webgpu.frames;
stamps.length = 0;
let rafs = 0;
const raf = () => { rafs++; requestAnimationFrame(raf); };
requestAnimationFrame(raf);
// The solver's GPU time per step: chromaglassDebug().webgpu.solver[layer]['solver step'], the
// timestamp-query time of the one compute pass a step is encoded into (an EMA over steps),
// summed over layers — what gpuStepMs() returns. Sampled twice a second over the window.
const stepGpu = [], stepCpu = [], stagePass = [];
let sampling = true;
(async () => {
  while (sampling) {
    const w = dbg().webgpu;
    let ms = 0;
    for (const layer of w.solver || []) if (layer) for (const v of Object.values(layer)) ms += v;
    stepGpu.push(ms);
    let st = 0;
    for (const v of Object.values(w.timings || {})) st += v;
    stagePass.push(st);
    stepCpu.push(dbg().solver().simMs);
    await sleep(500);
  }
})();
await mark('start');
const t0 = performance.now();
await sleep(MEASURE);
const t1 = performance.now();
sampling = false;
await mark('end');
const clock = stamps.filter((t) => t >= t0 && t <= t1);
const solver1 = dbg().solver();

const summary = (xs) => {
  if (!xs.length) return { n: 0, mean: 0, p50: 0, p95: 0, max: 0 };
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2);
  return { n: s.length, mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(3), p50: q(0.5), p95: q(0.95), max: +s[s.length - 1].toFixed(2) };
};
const gaps = clock.slice(1).map((t, i) => t - clock[i]);
out.seconds = +((t1 - t0) / 1000).toFixed(2);
out.fps = +(clock.length / out.seconds).toFixed(2);
out.frameMs = summary(gaps);
out.steps = {
  taken: steps(solver1) - steps(solver0),
  frames: frames(solver1) - frames(solver0),
  late: solver1.lateStepFrames - solver0.lateStepFrames,
  byCount: solver1.stepFrames.map((n, k) => n - solver0.stepFrames[k]),
  emaPerSec: +solver1.stepsPerSec.toFixed(2),
  stepRate: solver1.stepRate,
  layers: solver1.layers,
};
out.stepsPerSec = +(out.steps.taken / out.seconds).toFixed(2);
out.gpuStepMs = summary(stepGpu);
out.cpuStepMs = summary(stepCpu);
out.gpuStageMs = summary(stagePass);
const w = dbg().webgpu;
out.webgpu = { label: w.label, gpuClass: w.gpuClass, fallback: w.fallback, timestamps: w.timestamps, format: w.format };
const st = dbg().status;
out.status = st ? { label: st.label, grid: st.grid, dpr: st.dpr, frameMs: st.frameMs, simMs: st.simMs } : null;
out.rafFps = +(rafs / out.seconds).toFixed(2);
out.gpuFrames = w.frames - gpu0;
out.visibility = document.visibilityState;
out.focus = document.hasFocus();
out.window = [innerWidth, innerHeight, devicePixelRatio];
const cv = document.getElementById('liquid-canvas');
out.canvas = cv ? [cv.width, cv.height] : null;
return JSON.stringify(out);
