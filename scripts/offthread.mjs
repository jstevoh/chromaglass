/**
 * The plate's frame on its own thread, measured before it is built (PLAN.md
 * 50d-0, 52-12): `npm run offthread`.
 *
 * What was asked. The owner wants the plate drawn off the page's thread at the
 * display's own rate (120 Hz on the coming ProMotion laptop). Today every frame
 * is a `requestAnimationFrame` on the page, in line with React, the desk, the
 * remote and the page's garbage: the 2026-11-13 audit measured one desk render
 * at 14.3 ms and 636 KB of garbage a frame, and at 120 Hz a frame has 8.3 ms.
 * 50d moves the engine into a worker on an `OffscreenCanvas`; before the weeks
 * of moves it takes (50c-3 onward), two things have to be true, and this says
 * whether they are, on whatever browser it is run in:
 *
 *   1. WebGPU runs in a dedicated worker on a canvas the page transferred to
 *      it (`transferControlToOffscreen`), and the worker has its own
 *      `requestAnimationFrame`. Chrome and Electron say they do; Safari's
 *      WebGPU in a worker is the unknown the plan names, so the line reports
 *      what the browser has rather than assuming it.
 *   2. A worker's frames do not wait for the page. The same draw, a full-plate
 *      pass of a few hundred ALU operations a pixel (not free, not the
 *      plate: what moves is where the frame waits, not what it costs), is run
 *      first on the page's thread and then in a worker, each for the same
 *      seconds, while the page is loaded as the audit measured it: a 14.3 ms
 *      task (the desk's render) ten times a second, and 636 KB of fresh
 *      arrays on every page frame. A frame interval past one and a half of
 *      the run's own median refresh is a frame the eye sees held.
 *
 * Why a probe of its own and not the app. The app's frame loop is still one
 * React effect (19ai-10); it cannot be put in a worker to be measured until it
 * is a module (50c). The question here is only the platform's, and it is the
 * one the move's design depends on, so it is asked first and asked cheaply.
 *
 * Lines (ok/FAIL, exit 1 on a FAIL; a phase that cannot measure fails with
 * its error, within its seconds and half a minute, never waits):
 *   - the worker got a WebGPU adapter on a transferred canvas and drew at
 *     least nine in ten of the frames its refresh allows, with no GPU error
 *     (and, on a Mac, not on a software adapter);
 *   - the page carried its load in both phases;
 *   - every frame starts at or after its own vsync (one clock a thread);
 *   - the control: under that load the page's own frames start late (at
 *     least 3 ms at the 95th percentile), so the load is real and a green
 *     last line is not two idle loops agreeing;
 *   - with the page loaded, the worker's frames start at most a quarter as
 *     late at the 95th: the move buys what it is for, on this machine, or
 *     the design is wrong. How many images that holds at this screen's rate
 *     is printed beside it.
 *
 * Both phases are run three times (`--tries N`) and the quarter is judged on
 * the median try; every other line holds on every try. On GitHub's own
 * macOS VM the first line and the quarter are printed as owed, not judged
 * (it cannot draw every refresh; PLAN 19ak-38g, the owner's call).
 *
 * On a machine with no GPU run it as `PW_WEBGPU=1 npm run offthread` (headed
 * under an Xvfb that `scripts/chromium.mjs` starts; software WebGPU draws
 * slowly, so the refresh there is whatever SwiftShader holds, and the line is
 * judged against the run's own median). On the Mac it runs on Metal.
 * `--seconds N` sets each phase's length (default 8); `--json` prints the
 * numbers as one JSON line too.
 *
 * `--app` reads the built app instead of the probe, the plate on the page and
 * then in its worker under a set's own loads (PLAN 53-13-4): see
 * `scripts/offthread-app.mjs`. `--sim N` is its solver grid (default 512).
 * `--gaps` with it says what each long gap between two plate frames was made
 * of, a busy thread, refreshes asked and not drawn, or refreshes never asked
 * (PLAN 53-13-4a): see `scripts/offthread-gaps.mjs`.
 */
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : dflt;
};
const SECONDS = Number(arg('seconds', 8));
const JSON_OUT = process.argv.includes('--json');
// Tries of both phases; the quarter is judged on their median (PLAN 19ak-38g).
const TRIES = Math.max(1, Math.round(Number(arg('tries', 3))));
// GitHub's own VM, not a self-hosted runner (the test scripts/macdeploy.mjs makes).
const HOSTED_VM = !!process.env.GITHUB_ACTIONS && process.env.RUNNER_ENVIRONMENT !== 'self-hosted';
/*
  The draw's size and work. On a GPU, the plate's 1280×800 and 48 rounds of
  trigonometry a pixel. On software WebGPU the GPU process is one CPU thread
  shared by both runs, and a full plate there takes 100 ms a frame on either
  thread (measured: 10 frames a second on the page and in the worker alike),
  so what would be measured is SwiftShader, not where the frame waits; there
  the draw is a postage stamp with four rounds, light enough that the
  display's clock, not the rasteriser, sets the pace.
*/
const SOFTWARE = process.platform !== 'darwin' && !!process.env.PW_WEBGPU;
const W = SOFTWARE ? 256 : 1280, H = SOFTWARE ? 160 : 800, ROUNDS = SOFTWARE ? 4 : 48;

/** The page's load, as measured on the owner's Mac on 2026-11-13 (PLAN.md §46, the audit). */
const DESK_RENDER_MS = 14.3;
const DESK_RENDERS_A_SECOND = 10;
const GARBAGE_KB_A_FRAME = 636;
/*
  And the frame's own script. The audit measured the page's thread busy
  7.75 ms a frame with the band playing, and did not split the frame loop's
  share from React's; the probe gives all of it to the frame, on whichever
  thread draws, which is the hard case for the worker (it carries the whole
  cost with it) and what makes the page's case honest: with the frame free,
  a 14.3 ms task fits inside a 16.7 ms refresh and nothing is held (measured
  so here first: 0 of 298 frames held on the page).
*/
const FRAME_JS_MS = 7.75;

/*
  The draw, the same text on both threads. A full-screen triangle whose
  fragment shader runs a short loop of trigonometry a pixel, so the GPU has
  real work and the draw's own cost shows in the intervals, and a uniform
  of the frame's time so no two frames are the same. It is written as a
  function's source so the page and the worker run one copy: the page calls
  it, the worker is a Blob made of its text.
*/
function drawLoop(canvas, post, raf, ROUNDS, FRAME_JS_MS) {
  const WGSL = `
    @group(0) @binding(0) var<uniform> t: vec4f;
    @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      let p = array(vec2f(-1, -3), vec2f(3, 1), vec2f(-1, 1));
      return vec4f(p[i], 0, 1);
    }
    @fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
      var c = vec3f(0);
      var u = q.xy * 0.01;
      for (var k = 0; k < ${ROUNDS}; k++) {
        u = vec2f(sin(u.y + t.x), cos(u.x - t.x * 0.7)) + u * 0.5;
        c += 0.02 * vec3f(sin(u.x), cos(u.y), sin(u.x + u.y));
      }
      return vec4f(abs(c), 1);
    }`;
  return (async () => {
    if (!navigator.gpu) { post({ error: 'no navigator.gpu here' }); return; }
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) { post({ error: 'no adapter here' }); return; }
    const device = await adapter.requestDevice();
    /*
      A draw the GPU refuses still ticks the animation clock, so frames alone
      prove nothing was drawn (the check-skeptic's control: an invalid shader,
      every submit rejected, read "ok, 180 frames"). Any error the device
      raises is posted and fails the run.
    */
    device.addEventListener('uncapturederror', (e) => post({ error: `GPU error: ${e.error?.message ?? e}` }));
    const ctx = canvas.getContext('webgpu');
    if (!ctx) { post({ error: 'no webgpu context on this canvas' }); return; }
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: 'opaque' });
    device.pushErrorScope('validation');
    const module = device.createShaderModule({ code: WGSL });
    const pipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    });
    const ubuf = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubuf } }] });
    const setupError = await device.popErrorScope();
    if (setupError) { post({ error: `GPU setup: ${setupError.message}` }); return; }
    const tbuf = new Float32Array(4);
    let running = true;
    /*
      Each frame is stamped twice: the time \`requestAnimationFrame\` hands it,
      which is the vsync it was meant for, and the time its callback actually
      ran. The first alone sees nothing: a callback the page's thread ran
      14 ms late still carries its own vsync's time (measured here first, the
      page's loop under the load read 300 frames at 16.7 ms and none held).
      An interval between run times sees it only by phase: one run read 31
      of 300 held, the next 0 of 419, as the desk's task landed early or late
      in a refresh. What decides whether an image is held is whether the
      frame can finish before the next refresh, so that is what is counted
      (\`read\` below).
    */
    const stamps = [];
    const frame = (now) => {
      if (!running) return;
      stamps.push(now, performance.now());
      const busy = performance.now() + FRAME_JS_MS;
      while (performance.now() < busy) { /* the frame's own script */ }
      tbuf[0] = now / 1000;
      device.queue.writeBuffer(ubuf, 0, tbuf);
      const enc = device.createCommandEncoder();
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bind);
      pass.draw(3);
      pass.end();
      device.queue.submit([enc.finish()]);
      raf(frame);
    };
    post({ ready: true, adapter: [adapter.info?.vendor, adapter.info?.architecture, adapter.info?.description].filter(Boolean).join(' ') || 'an adapter' });
    raf(frame);
    return { stop: () => { running = false; post({ stamps }); } };
  })();
}

const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000">
<script>
const drawLoop = ${drawLoop.toString()};
let loadTimer = null, garbage = null;
/* The page's load: the desk's render ten times a second, and the frame's garbage. */
let tasks = 0;
function loadOn() {
  loadTimer = setInterval(() => { tasks++; const end = performance.now() + ${DESK_RENDER_MS}; while (performance.now() < end) {} }, ${1000 / DESK_RENDERS_A_SECOND});
  const pageFrame = () => { garbage = new Float32Array(${GARBAGE_KB_A_FRAME * 256}); if (loadTimer) requestAnimationFrame(pageFrame); };
  requestAnimationFrame(pageFrame);
}
function loadOff() { clearInterval(loadTimer); loadTimer = null; }
window.onPage = (ms) => new Promise((resolve) => {
  tasks = 0;
  const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H};
  document.body.replaceChildren(c);
  let ctl;
  drawLoop(c, (m) => {
    if (m.error) resolve({ error: m.error });
    if (m.ready) { loadOn(); setTimeout(() => { loadOff(); ctl.stop(); }, ms); }
    if (m.stamps) resolve({ stamps: m.stamps, tasks });
  }, requestAnimationFrame, ${ROUNDS}, ${FRAME_JS_MS}).then((x) => { ctl = x; }, (e) => resolve({ error: 'page: ' + e }));
});
window.inWorker = (ms) => new Promise((resolve) => {
  tasks = 0;
  const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H};
  document.body.replaceChildren(c);
  if (!c.transferControlToOffscreen) { resolve({ error: 'no transferControlToOffscreen' }); return; }
  const off = c.transferControlToOffscreen();
  const src = 'const drawLoop = ' + drawLoop.toString() + ';\\n' +
    'onmessage = async (e) => {' +
    '  if (e.data.canvas) {' +
    '    if (typeof requestAnimationFrame !== "function") { postMessage({ error: "no requestAnimationFrame in a worker" }); return; }' +
    '    try { self.ctl = await drawLoop(e.data.canvas, (m) => postMessage(m), (f) => requestAnimationFrame(f), ${ROUNDS}, ${FRAME_JS_MS}); }' +
    '    catch (err) { postMessage({ error: "worker: " + err }); }' +
    '  }' +
    '  if (e.data.stop) self.ctl.stop();' +
    '};';
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  w.onerror = (e) => resolve({ error: 'worker: ' + e.message });
  w.onmessage = (e) => {
    const m = e.data;
    if (m.error) resolve({ error: m.error });
    if (m.ready) { window.workerAdapter = m.adapter; loadOn(); setTimeout(() => { loadOff(); w.postMessage({ stop: true }); }, ms); }
    if (m.stamps) { w.terminate(); resolve({ stamps: m.stamps, adapter: window.workerAdapter, tasks }); }
  };
  w.postMessage({ canvas: off }, [off]);
});
</script>`;

/**
 * The run's frames after its first second (the device warms). A frame is held
 * when its callback started so late after its own vsync that its script
 * (\`FRAME_JS_MS\`) cannot finish before the next one: it presents a refresh
 * late and the image before it stays up twice. The refresh is the run's own
 * median interval of vsync stamps. It is printed, not judged (see the lines).
 */
function read(pairs) {
  const vs = [], late = [];
  for (let i = 0; i < pairs.length; i += 2) { vs.push(pairs[i]); late.push(pairs[i + 1] - pairs[i]); }
  const t0 = vs[0] ?? 0;
  const from = vs.findIndex((v) => v - t0 >= 1000);
  const ivs = [];
  for (let i = Math.max(1, from); i < vs.length; i++) ivs.push(vs[i] - vs[i - 1]);
  const sorted = [...ivs].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const lates = from < 0 ? [] : late.slice(from);
  const slack = Math.max(0, median - FRAME_JS_MS);
  const held = lates.filter((d) => d > slack).length;
  const sortedLate = [...lates].sort((a, b) => a - b);
  return {
    frames: lates.length, median, held, heldShare: lates.length ? held / lates.length : 1,
    longest: sortedLate.at(-1) ?? 0, earliest: sortedLate[0] ?? 0, p95: sortedLate[Math.floor(0.95 * (sortedLate.length - 1))] ?? 0,
    fps: median ? 1000 / median : 0,
  };
}

const fmt = (r) => `${r.frames} frames at ${r.fps.toFixed(0)}/s, started late by ${r.p95.toFixed(1)} ms at the 95th, ${r.longest.toFixed(1)} at worst; ${r.held} held at this screen's rate`;

/*
  `--app`: the same question asked of the app itself, under the loads a set
  has (PLAN 53-13-4). It is another reading with its own server, loads
  and lines, so it lives in `offthread-app.mjs` and this file stays the probe.
*/
if (process.argv.includes('--app')) {
  const { readApp } = await import('./offthread-app.mjs');
  process.exit(await readApp({ seconds: SECONDS, tries: TRIES, json: JSON_OUT, hosted: HOSTED_VM, sim: Number(arg('sim', 512)), gaps: process.argv.includes('--gaps') }) ? 1 : 0);
}

let failed = 0;
const line = (ok, what, detail) => {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${what} — ${detail}`);
};

const browser = await launchChromium(chromium, {
  present: true,
  args: process.platform === 'darwin' ? ['--enable-unsafe-webgpu'] : [],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  /*
    WebGPU is for secure contexts only, and a page set with \`setContent\` is
    about:blank's; localhost is secure, so the page is served there from
    memory, with no server to start or port to take.
  */
  await page.route('http://localhost/offthread', (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.goto('http://localhost/offthread');
  const ms = SECONDS * 1000;
  /*
    A phase that cannot measure ends in an error, not a wait: each is given
    its seconds and half a minute for the device, then the run fails (the
    check-skeptic's control, a setup that threw, waited until it was killed).
  */
  const phase = (name) => Promise.race([
    page.evaluate(([n, m]) => window[n](m), [name, ms]),
    new Promise((resolve) => setTimeout(() => resolve({ error: `${name} did not finish in ${SECONDS + 30} s` }), ms + 30_000)),
  ]);
  /*
    Three tries, each both phases, and the quarter judged on the middle one
    (PLAN 19ak-38g, the owner's call, 2026-12-06: the bar stays a quarter,
    judged as the median of three runs, on a Mac of our own). One try on the
    Air alone read 0.29 once in three (8.9 → 1.2 green, 7.7 → 2.2 red, the
    Air's own spread, PLAN 19ak-27c): one collection pause in the page's
    heap, or the desk's task landing early or late against a vsync, moves
    one 95th by a millisecond, and the ratio of two 95ths carries both. The
    other lines hold on every try: a try that drew too little, carried no
    load or read the clocks wrong is a broken run, not noise to vote away.
  */
  const tries = [];
  for (let t = 0; t < TRIES; t++) {
    const onPage = await phase('onPage');
    const inWorker = await phase('inWorker');
    tries.push({ onPage, inWorker });
    if (onPage.error || inWorker.error) break;
  }
  console.log(`\n  ${TRIES} tries of ${SECONDS} s each phase, a ${W}×${H} draw of ${ROUNDS} rounds, the page loaded with a ${DESK_RENDER_MS} ms task ${DESK_RENDERS_A_SECOND} times a second and ${GARBAGE_KB_A_FRAME} KB a page frame${HOSTED_VM ? "; on GitHub's VM" : ''}\n`);
  const broke = tries.find((t) => t.onPage.error || t.inWorker.error);
  if (broke?.onPage.error) {
    line(false, 'the page itself has WebGPU on a canvas', broke.onPage.error);
  } else if (broke?.inWorker.error) {
    line(false, 'a worker gets WebGPU on a transferred canvas and draws on its own animation clock', broke.inWorker.error);
  } else {
    const runs = tries.map(({ onPage, inWorker }) => ({ onPage, inWorker, a: read(onPage.stamps), b: read(inWorker.stamps) }));
    runs.forEach(({ a, b }, k) => {
      console.log(`  try ${k + 1}, on the page's thread: ${fmt(a)}`);
      console.log(`  try ${k + 1}, in a worker:          ${fmt(b)}`);
    });
    console.log('');
    const every = (f) => runs.every(f);
    const each = (f) => runs.map(f).join('; ');
    /*
      Drew, and drew all along: at least nine in ten of the frames its own
      refresh allows after the first second, with no GPU error (above). On a
      Mac the adapter must be the GPU's: a software fallback there measures
      the rasteriser, not the thread.

      On GitHub's own macOS VM (no self-hosted runner) this and the quarter
      are printed and owed, not judged: its paravirtual GPU draws 279 and 297
      of the 419 frames a refresh allows (PLAN 19ak-38g), so neither phase
      runs at the screen's rate and the lateness of a frame the VM never
      drew is not measured. The Air, and the MacBook Pro's lane, hold them.
    */
    const expected = (r) => 0.9 * (SECONDS - 1) * r.fps;
    const softOnMac = (w) => process.platform === 'darwin' && /swiftshader/i.test(w.adapter ?? '');
    const owed = (what, detail) => console.log(` owed ${what} — ${detail}; GitHub's VM can't draw every refresh, a Mac runner of our own holds it`);
    const drew = every(({ a, b, inWorker }) => b.frames >= expected(b) && a.frames >= expected(a) && !softOnMac(inWorker));
    const drewWhat = 'a worker gets WebGPU on a transferred canvas and draws every refresh on its own animation clock';
    const drewSays = `${runs[0].inWorker.adapter}; ${each(({ a, b, inWorker }) => `${b.frames} in the worker and ${a.frames} on the page of ${Math.round((SECONDS - 1) * b.fps)}${softOnMac(inWorker) ? ', software on a Mac' : ''}`)}`;
    if (HOSTED_VM) owed(drewWhat, drewSays); else line(drew, drewWhat, drewSays);
    /*
      The load ran in both phases, or the comparison is of a loaded page and
      an idle one (the check-skeptic's control: the load off in the worker's
      phase alone, and the last line passed).
    */
    const want = 0.9 * SECONDS * DESK_RENDERS_A_SECOND;
    line(every(({ onPage, inWorker }) => onPage.tasks >= want && inWorker.tasks >= want), 'the page carried its load in both phases, on every try',
      `${each(({ onPage, inWorker }) => `${onPage.tasks} and ${inWorker.tasks}`)} desk renders of the ${SECONDS * DESK_RENDERS_A_SECOND} asked`);
    /*
      Lateness is the frame's run time less its own vsync, on one clock. A
      browser whose worker stamps on another origin would read early frames;
      that is a broken instrument, not a fast thread.
    */
    line(every(({ a, b }) => a.earliest >= -1 && b.earliest >= -1), 'every frame starts at or after its own vsync, to a millisecond (one clock on each thread)',
      `earliest ${each(({ a, b }) => `${a.earliest.toFixed(1)} and ${b.earliest.toFixed(1)}`)} ms`);
    /*
      Judged on how late frames start, at the 95th percentile, not on the
      held count: whether a late start holds an image depends on the screen
      (here, at 60 Hz, a frame 7 ms late still has 9 ms for its 7.75 ms of
      script; at 120 Hz it has 0.6), and this probe runs on whichever screen
      the machine has. Measured first on software WebGPU at 60 Hz, 8 s twice:
      the page's frames 6.8 and 6.9 ms late at the 95th, the worker's 1.2 and
      1.2, none held at 60 Hz either way. The 95th and not the worst, because
      one collection pause in the worker's own heap (5.9 ms once) is the
      worker's and not the page's.
    */
    line(every(({ a }) => a.p95 >= 3), 'control: under the page\'s load the page\'s own frames start late (at least 3 ms at the 95th) on every try, so the load is real',
      `${each(({ a }) => `${a.p95.toFixed(1)} ms late at the 95th, ${a.longest.toFixed(1)} at worst`)}`);
    const ratios = runs.map(({ a, b }) => b.p95 / Math.max(1e-6, a.p95));
    const median = [...ratios].sort((x, y) => x - y)[Math.floor(ratios.length / 2)];
    const quarterWhat = `the worker's frames do not wait for the page: at most a quarter as late at the 95th, the median of ${runs.length} tries`;
    const quarterSays = `${each(({ a, b }) => `${a.p95.toFixed(1)} → ${b.p95.toFixed(1)}`)} ms late at the 95th; ratios ${ratios.map((r) => r.toFixed(2)).join(', ')}, median ${median.toFixed(2)}`;
    if (HOSTED_VM) owed(quarterWhat, quarterSays);
    else line(runs.length === TRIES && median <= 0.25, quarterWhat, quarterSays);
    if (JSON_OUT) console.log(JSON.stringify(runs.map(({ a, b }) => ({ onPage: a, inWorker: b }))));
  }
} finally {
  await browser.close();
}
console.log(failed ? `\n${failed} line(s) FAIL` : '\nall lines ok');
process.exit(failed ? 1 : 0);
