#!/usr/bin/env node
/**
 * What a frame hands the GPU's queue, submit by submit (PLAN 46n).
 *
 *   npm run submits        (builds first; PW_WEBGPU=1 off a Mac, as CI's browser4 part sets)
 *
 * Every `queue.submit` is a command buffer the driver commits and schedules
 * on its own, and the audit of 2026-11-13 found up to eight a frame: each
 * solver step's, the CPU's deltas before it, each layer's readback after the
 * steps, the frame's own, and the flash guard's probe behind the picture.
 * Some of those must be their own: a step's commands go before the next
 * step's writes to the solver's `sim` uniform, and a delta flush writes
 * `sim` with its own numbers (a flush folded into the step's encoder needs a
 * copy of `sim` of its own: 46n-b). The readback and the probe needed
 * nothing of their own: the readback's downsample reads only the grid's two
 * sizes from `sim`, and the probe reads the picture the frame has just
 * encoded. Since 46n both ride in the frame's own encoder and submit
 * (gpu/stage.ts `riders`, gpu/fluid/reads.ts `frameRider`, gpu/probe.ts).
 *
 * So this runs the built app (Classic with the flash guard on, then Poster,
 * whose music hands pour every step and so flush deltas every step), wraps
 * the device's encoders and the queue to know which encoder each submitted
 * command buffer came from and which passes it opened, and cuts the
 * submits into frames at each one the stage's 'frame' encoder made. What a
 * frame truly needs, quoted from the code: one submit a solver step
 * ('step'), one a delta flush ('deltas', until 46n-b), and the frame
 * ('frame'). The lines, over every frame after the first few:
 *   - no frame submits a 'readback' of its own once a frame has drawn its
 *     solver, and the frame's encoder carries the readback's two
 *     downsamples on frames that read (the read still happens: control);
 *   - no frame submits a 'probe' of its own, and the frame's encoder carries
 *     the probe's pass on every frame (that what it carries still reads the
 *     picture is `npm run framereads`' line, in the lab: under software
 *     WebGPU presented into Xvfb a cloud box can lose the instance, and the
 *     app's mapped reads then never land, which says nothing of the probe);
 *   - every other submit a frame makes is one the list above names, so a
 *     frame submits no more than its steps, its flushes and itself;
 * a device that took every counted submit (no uncaptured error, not lost:
 * a refused buffer or a lost device takes the call and does nothing); the
 * downsamples before the picture's render passes and the probe after them;
 * and a control that the counting sees a readback of its own when there is
 * one: the first frame a solver is drawn, before any frame has armed it,
 * reads in its own submit, and the count shows it.
 *
 * On SwiftShader a frame takes a second or more, the solver steps once a
 * frame (`steps=60`, frame.mjs), and the ring of readbacks fills, so a read
 * is asked on a frame in a few; a Mac at 120 steps a second steps twice a
 * frame and reads on every one. What is counted does not move with that:
 * whether a read or a probe is a submit of its own.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { engineQuery } from './frame.mjs';

const PORT = port(4357);
const FRAMES = 24;
const NEEDED = new Set(['step', 'deltas', 'frame']);

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
await untilServing(PORT);

const browser = await launchChromium(chromium);

/*
  The counting, installed before the app's first line. Each encoder keeps its
  label and the passes it opened; `finish` hands both to its command buffer;
  `submit` writes down, for each buffer, its label and passes, and a buffer
  from the stage's 'frame' encoder closes the frame. Read off the page as
  plain arrays: every submit of each frame, in order.
*/
const counting = () => {
  try { sessionStorage['chromaglass-audio-source'] = 'simulated'; } catch { /* first run */ }
  const frames = [];
  let cur = [];
  window.__submits = frames;
  const make = GPUDevice.prototype.createCommandEncoder;
  GPUDevice.prototype.createCommandEncoder = function (d) { const e = make.call(this, d); e.__cg = { label: d?.label ?? '', passes: [] }; return e; };
  const compute = GPUCommandEncoder.prototype.beginComputePass;
  GPUCommandEncoder.prototype.beginComputePass = function (d) { this.__cg?.passes.push(d?.label ?? ''); return compute.call(this, d); };
  // A render pass is written down as `render:` and its label, so a line can ask where the picture is painted among what rides with it.
  const render = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (d) { this.__cg?.passes.push(`render:${d?.label ?? ''}`); return render.call(this, d); };
  /*
    A submit counted is only a call: a command buffer the device refused (a
    pass out of order, a buffer still mapped) or a device already lost takes
    the call and does nothing. So every device the page asks for has its
    uncaptured errors written down against the frame they fell in, and its
    loss marked on its queue: a submit to a queue whose device is lost is
    written down too. On SwiftShader the app's device is lost and made again
    as it opens, and the old one dropped (Dawn reports it lost); that is not
    a fault of what is counted unless the frames counted were submitted to it.
    A run with an uncaptured error, or a counted submit to a lost device, is red.
  */
  const faults = [];
  window.__gpuFaults = faults;
  window.__deadSubmits = [];
  window.__losses = [];
  /*
    Whether a mapped read lands at all: a readback slot is free again only
    once its map has landed, so where maps never land (a cloud box under
    Xvfb that has lost its instance, PLAN 46n-d) the ring fills and no read
    is asked, and a look carrying none says nothing of the ride.
  */
  const maps = { landed: 0, failed: 0 };
  window.__maps = maps;
  const map = GPUBuffer.prototype.mapAsync;
  GPUBuffer.prototype.mapAsync = function (...a) {
    const p = map.apply(this, a);
    p.then(() => { maps.landed++; }, () => { maps.failed++; });
    return p;
  };
  const ask = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (d) {
    const dev = await ask.call(this, d);
    dev.addEventListener('uncapturederror', (e) => faults.push({ at: frames.length, what: `error: ${String(e.error?.message ?? e.error).slice(0, 160)}` }));
    dev.lost.then((info) => { dev.queue.__dead = true; window.__losses.push({ at: frames.length, what: `${info.reason} ${String(info.message).slice(0, 80)}` }); });
    return dev;
  };
  const finish = GPUCommandEncoder.prototype.finish;
  GPUCommandEncoder.prototype.finish = function (d) { const b = finish.call(this, d); b.__cg = this.__cg; return b; };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (bufs) {
    if (this.__dead) window.__deadSubmits.push(frames.length);
    let framed = false;
    for (const b of bufs) {
      const cg = b.__cg ?? { label: '?', passes: [] };
      cur.push({ label: cg.label, passes: cg.passes.slice() });
      if (cg.label === 'frame') framed = true;
    }
    if (framed) { frames.push(cur); cur = []; }
    return submit.call(this, bufs);
  };
};

const run = async (look, guard) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(counting);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 160)); });
  await page.goto(`http://localhost:${PORT}/?debug&look=${look}&tier=local${engineQuery()}`, { waitUntil: 'load' });
  /*
    Counted once the plate is quiet: on SwiftShader the device is often lost
    and made again as the app opens, and the look laid again on the new one
    (each lay a frame of a few hundred submits: the pipelines' first use, the
    clears, the mix). Quiet is eight frames in a row with none of that. The
    readbacks before then include the control below: a frame whose solver
    was just made reads in a submit of its own, no frame having carried one.
  */
  const quiet = (q) => {
    const f = window.__submits;
    if (f.length < q) return false;
    return f.slice(-q).every((x) => x.every((s) => s.label === 'step' || s.label === 'deltas' || s.label === 'frame' || s.label === 'readback' || s.label === 'pour' || s.label === 'add liquid drop'));
  };
  await page.waitForFunction(quiet, 8, { timeout: 420_000, polling: 500 });
  if (guard) {
    const set = await page.evaluate(() => {
      if (typeof window.chromaglassOutput !== 'function') return false;
      window.chromaglassOutput({ ...window.chromaglassDebug().outputConfig, flashGuard: true });
      return true;
    });
    if (!set) throw new Error('the app has no window.chromaglassOutput hook: the flash guard cannot be turned on, so the probe lines would read nothing');
  }
  const at = await page.evaluate(() => window.__submits.length);
  await page.waitForFunction((n) => window.__submits.length >= n, at + 4 + FRAMES, { timeout: 420_000 });
  const r = await page.evaluate(({ at, n }) => ({
    first: window.__submits.slice(0, at).filter((f) => f.some((s) => s.label === 'clear')),
    frames: window.__submits.slice(at + 4, at + 4 + n),
    faults: window.__gpuFaults.filter((f) => f.at >= at && f.at <= at + 4 + n).map((f) => f.what),
    maps: { ...window.__maps },
    dead: window.__deadSubmits.filter((k) => k >= at + 4 && k < at + 4 + n).length,
    losses: window.__losses.map((f) => `at frame ${f.at - at} of the window: ${f.what}`),
  }), { at, n: FRAMES });
  r.errors = errors;
  if (process.env.SUBMITS_DEBUG) console.log(look, errors.slice(0, 8), r.frames.map((f) => f.map((s) => s.label).join(' ')).join('\n'));
  await page.close();
  return r;
};

/**
 * Each frame's submits by label, whether its 'frame' buffer opened a pass of
 * `pass`, and whether those passes sit where they must among the picture's
 * render passes: the readback's downsamples before the first (they read the
 * grid the steps left, before the frame's own work), the probe after the
 * last (it reads the picture the frame has just painted).
 */
const tally = (frames, pass, where = 'any') => frames.map((f) => {
  const by = {};
  for (const s of f) by[s.label] = (by[s.label] ?? 0) + 1;
  const own = f.find((s) => s.label === 'frame');
  const passes = own?.passes ?? [];
  const at = passes.flatMap((p, i) => (p.startsWith(pass) ? [i] : []));
  const renders = passes.flatMap((p, i) => (p.startsWith('render:') ? [i] : []));
  const ordered = !at.length || where === 'any' || (renders.length > 0 && (where === 'before'
    ? Math.max(...at) < Math.min(...renders)
    : Math.min(...at) > Math.max(...renders)));
  return { by, total: f.length, carried: at.length > 0, ordered };
});
const show = (t) => {
  const sum = {};
  for (const f of t) for (const [k, v] of Object.entries(f.by)) sum[k] = (sum[k] ?? 0) + v;
  return Object.entries(sum).map(([k, v]) => `${k} ${v}`).join(', ');
};

try {
  const classic = await run('classic', true);
  const poster = await run('poster-1969', false);
  /*
    A frame that lays a plate (its pipelines' first use, a clear) makes a new
    solver, which reads in a submit of its own until a frame has carried one:
    that is the control, not a fault, so those frames are left out of the
    first and third lines and counted for the last. On SwiftShader the look
    is sometimes laid again on a device made again a few frames in.
  */
  const lays = (f) => f.some((s) => s.label === 'clear' || s.label === 'first use');
  const quiet = [...classic.frames, ...poster.frames].filter((f) => !lays(f));

  const faults = [...classic.faults.map((f) => `classic ${f}`), ...poster.faults.map((f) => `poster ${f}`)];
  const dead = classic.dead + poster.dead;
  check('the device took every counted frame: no uncaptured GPU error while the submits were counted, and no counted submit went to a lost device (else a submit counted did nothing)',
    faults.length === 0 && dead === 0,
    `${faults.length ? faults.slice(0, 4).join('; ') : 'no errors'}; ${dead} submits to a lost device; devices lost and dropped: ${[...classic.losses, ...poster.losses].length} (${[...classic.losses, ...poster.losses].slice(0, 3).join('; ')})`);

  const reads = tally(quiet, 'downsample', 'before');
  const ownReads = reads.reduce((a, f) => a + (f.by.readback ?? 0), 0);
  const carried = reads.filter((f) => f.carried).length;
  const disordered = reads.filter((f) => f.carried && !f.ordered).length;
  /*
    Each look on its own: one look's carried reads must not stand in for the
    other's. A look whose page landed no mapped read may ask none (its ring
    fills with reads that never come back, PLAN 46n-d) and is said, not
    barred; where reads land, each look must carry one, and in any case at
    least one frame of the two looks must.
  */
  const per = [classic, poster].map((r) => tally(r.frames.filter((f) => !lays(f)), 'downsample').filter((f) => f.carried).length);
  const reading = [classic, poster].map((r) => r.maps.landed > 0);
  check(`46n: the readback rides in the frame's own submit: no frame of ${quiet.length} submits one of its own, and the frame carries it, in each look, before the picture's render passes`,
    quiet.length >= FRAMES && ownReads === 0 && carried >= 1 && per.every((n, i) => !reading[i] || n >= 1) && disordered === 0,
    `${ownReads} readback submits; ${carried} frames carried the two downsamples (Classic ${per[0]}, Poster ${per[1]}), ${disordered} after a render pass; maps landed ${classic.maps.landed}/${classic.maps.landed + classic.maps.failed} and ${poster.maps.landed}/${poster.maps.landed + poster.maps.failed}${reading.every(Boolean) ? '' : ` (${['Classic', 'Poster'].filter((_, i) => !reading[i]).join(', ')} landed none: 46n-d, not barred)`}; ${show(reads)}`);

  const probe = tally(classic.frames, 'probe', 'after');
  const ownProbes = probe.reduce((a, f) => a + (f.by.probe ?? 0), 0);
  const probed = probe.filter((f) => f.carried).length;
  const early = probe.filter((f) => f.carried && !f.ordered).length;
  // The control: Poster runs with the guard off, and its frames must carry no probe (a pass counted whatever the guard says is not the probe's).
  const unasked = tally(poster.frames, 'probe').filter((f) => f.carried).length;
  check('46n: the flash guard\'s probe rides in the frame\'s own submit, on every frame, after the picture is painted, and not when the guard is off (`npm run framereads` holds that it reads the picture as its own submit did)',
    ownProbes === 0 && probed === FRAMES && early === 0 && unasked === 0,
    `${ownProbes} probe submits; ${probed} of ${FRAMES} frames carried the probe, ${early} before the picture's last render pass; guard off, ${unasked} of ${poster.frames.length} frames carried one`);

  const plain = tally(classic.frames.filter((f) => !lays(f)), '');
  const extra = {};
  let most = 0;
  for (const f of plain) {
    most = Math.max(most, f.total);
    for (const [k, v] of Object.entries(f.by)) if (!NEEDED.has(k)) extra[k] = (extra[k] ?? 0) + v;
  }
  const flushes = tally(poster.frames, '').reduce((a, f) => a + (f.by.deltas ?? 0), 0);
  check(`46n: a Classic frame submits only what it needs, its steps, its delta flushes and itself (${[...NEEDED].join(', ')}), one frame submit, at most two steps (SwiftShader steps about once a frame) and a flush a step and one more, and Poster's hands flush`,
    plain.length >= FRAMES / 2 && Object.keys(extra).length === 0 && flushes > 0 && plain.every((f) => f.by.frame === 1 && (f.by.step ?? 0) <= 2 && (f.by.deltas ?? 0) <= (f.by.step ?? 0) + 1),
    `${Object.keys(extra).length ? `also ${Object.entries(extra).map(([k, v]) => `${k} ${v}`).join(', ')}` : 'nothing else'} over ${plain.length} frames; at most ${most} a frame; Poster flushed ${flushes} times`);

  // The control: a frame that made a solver reads in its own submit, before any frame has carried one.
  const firstOwn = [classic, poster].filter((r) => [...r.first, ...r.frames].some((f) => lays(f) && f.some((s) => s.label === 'readback'))).length;
  check('control: the counting sees a readback in a submit of its own (a frame that lays a look and makes its solver, not yet carried by a frame)',
    firstOwn === 2, `${firstOwn} of 2 looks`);
} finally {
  await browser.close();
  stop();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
