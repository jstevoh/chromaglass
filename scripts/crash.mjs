#!/usr/bin/env node
/**
 * The black box records (docs/crash-plan.md).
 *
 *   npm run crash
 *
 * A crash log that has never been seen to record is a box that might be
 * empty. So each way a stop announces itself is made to happen, and the line
 * it should leave is looked for:
 *
 *   1. errors, rejections and console lines land, with a snapshot, and the
 *      ignore patterns keep the noise out; and a panel that throws (S14) is
 *      a card and a `panel` line, not a fatal, and comes back on Try again;
 *   2. a report from a page whose device is destroyed still returns, with
 *      `screenshot: null` — the report is for exactly the moment things broke;
 *   3. a device loss is logged, and so is the recovery from it, which lays the
 *      liquid kept before it (PLAN 54r-4; the lab's half is `npm run keepliquid`);
 *   4. frames that stop in a visible tab are a stall at 6 s and a fatal at 20 s,
 *      and the fatal lights the button;
 *   5. the log survives the reload: `crash.last()` is the line before it, and
 *      the button is still lit for a fatal the previous load ended on.
 *
 * Checks that need a drawing device (3, 4, and the screenshot half of 2) say
 * so and skip on a machine with no WebGPU that can present — a Linux runner's
 * software adapter cannot; macOS runners can.
 *
 *   node scripts/crash.mjs --worker
 *
 * runs the same checks with the engine in its worker (`?engine=worker`, PLAN
 * 50d-5e, 50c-2c). The log is the page's either way: the worker's copy sends
 * its lines and frame counts there (src/lib/crashLog.ts `carryTo`). So every
 * read of the log stays on the page, and every call that acts on the engine
 * (a frame count, the ring, a lost device, a throwing frame, the fault
 * hooks, the held animation frame) goes to `eng`, which is the worker's own
 * global under --worker and the page otherwise (scripts/engineside.mjs).
 */

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { launchChromium, port } from './chromium.mjs';
import { engineSide, onWorker, workerQuery } from './engineside.mjs';

const PORT = port(4331, 'CRASH_PORT');
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const skip = (name, why) => console.log(`skip  ${name} — ${why}`);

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
const URL_BASE = `http://localhost:${PORT}/?debug&look=classic&tier=local${workerQuery()}`;
console.log(`engine  ${onWorker() ? 'in its worker (?engine=worker)' : 'on the page'}`);

const browser = await launchChromium(chromium, { headless: true });
try {
  // One context, so the second page sees the first one's localStorage.
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, acceptDownloads: true });
  const page = await context.newPage();
  // Asked before the page loads, so the engine's worker is seen being made.
  const eng = engineSide(page);
  await page.goto(URL_BASE, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.removeItem('chromaglass-crash-seen'));
  // `?.()?.`: on the worker path the page's first report is null, until the worker's first answer is in.
  await page.waitForFunction(() => !!window.chromaglassDebug?.()?.crash, null, { timeout: 30_000 });
  await eng.ready(60_000);
  const frames = () => eng.evaluate(() => window.chromaglassDebug().webgpu?.frames ?? 0);
  const drawing = await eng.waitFor(() => window.chromaglassDebug().webgpu?.frames > 30, null, { timeout: 20_000 }).then(() => true).catch(() => false);
  /*
    On a Mac (where both this and its `-- --worker` entry in checks.json run),
    a plate that does not draw is a failure, not a reason to skip: else the
    device checks below would skip there on the very fault they exist for.
    Elsewhere a headless browser has no WebGPU that presents, whichever thread
    the engine is in (measured in a cloud session: the worker's solver steps,
    but its stage counts no frames), so there they skip with a note.
  */
  if (!drawing && process.platform === 'darwin') check('the plate draws', false, 'no frames in 20 s');
  else if (!drawing) console.log('note  no WebGPU that presents here: the device checks skip');

  // ── 1. Lines land ─────────────────────────────────────────────────
  const lines = await page.evaluate(async () => {
    console.error('crash-soak: a console error');
    console.warn('ResizeObserver loop completed with undelivered notifications.');
    void Promise.reject(new Error('crash-soak: a rejection'));
    setTimeout(() => { throw new Error('crash-soak: a throw'); });
    await new Promise((r) => setTimeout(r, 300));
    return window.chromaglassDebug().crash.thisLoad();
  });
  const find = (re) => lines.find((e) => re.test(e.msg));
  check('the boot line is written', lines.some((e) => e.source === 'boot'));
  const consoleLine = find(/crash-soak: a console error/);
  check('console.error lands, with a snapshot', consoleLine?.level === 'error' && consoleLine.snap && 'engine' in consoleLine.snap && 'preset' in consoleLine.snap,
    consoleLine ? JSON.stringify(consoleLine.snap).slice(0, 160) : 'missing');
  check('an unhandled rejection lands', find(/crash-soak: a rejection/)?.source === 'promise');
  check('an uncaught throw lands', find(/crash-soak: a throw/)?.source === 'window');
  check('the ignore patterns keep noise out', !find(/ResizeObserver loop/));
  check('the ring is on disk', await page.evaluate(() => (localStorage.getItem('chromaglass-crashlog') ?? '').includes('crash-soak: a console error')));
  // 50c-2c: a line said where the engine runs. On the worker path it was the
  // worker's own copy of the log's, which persisted over the page's ring at the
  // same key and never reached the page's log: this line and the one above
  // could not both be on disk. On the page path it is check 1 again.
  await eng.evaluate(() => console.error('crash-soak: an engine line'));
  const engineLine = await page.waitForFunction(
    () => window.chromaglassDebug().crash.thisLoad().find((e) => /crash-soak: an engine line/.test(e.msg)), null, { timeout: 5000 },
  ).then((h) => h.jsonValue()).catch(() => null);
  // Marked as the worker's only when it came across (`via`), and stamped with a
  // running engine: a key that is merely there would hold for a line the page
  // wrote itself, whose snapshot carries the worker's last one.
  check(`a line said where the engine runs (${eng.worker ? 'its worker' : 'the page'}) lands in the page's log, with the engine's snapshot`,
    engineLine?.level === 'error' && engineLine.via === (eng.worker ? 'worker' : undefined)
      && engineLine.snap?.engine && engineLine.snap.engine !== 'none' && typeof engineLine.snap.rung === 'string',
    engineLine ? `via ${engineLine.via ?? 'page'}; ${JSON.stringify(engineLine.snap).slice(0, 120)}` : 'missing');
  await page.waitForTimeout(1200);
  const onDisk = await page.evaluate(() => localStorage.getItem('chromaglass-crashlog') ?? '');
  check('and both are on disk in the one ring', onDisk.includes('crash-soak: an engine line') && onDisk.includes('crash-soak: a console error'));

  // ── 1b. A panel that throws is a card, not the end of the show (S14) ──
  // Before PanelGuard, Boot was the only boundary: a render error in any panel
  // unmounted the plate with it and the screen said "could not start". The
  // fault is armed by name through the guard's own debug hook and aimed at the
  // crash report button, which is mounted on every layout this check opens at
  // and which section 4 presses later, so the panel coming back is asserted
  // twice. Asked first that the panel is mounted: a fault armed at a name no
  // guard carries would throw nowhere and every line below would pass on an
  // untouched page.
  const PANEL = 'The crash report';
  const before1b = await page.evaluate(() => ({
    panels: window.chromaglassPanels?.() ?? [],
    fatals: window.chromaglassDebug().crash.thisLoad().filter((e) => e.level === 'fatal').length,
  }));
  before1b.frames = await frames();
  check('the panel to fault is mounted inside a guard', before1b.panels.includes(PANEL), before1b.panels.join(', ') || 'no guards mounted');
  await page.evaluate((n) => window.chromaglassPanelFault(n), PANEL);
  const card = await page.locator(`[data-testid="panel-failed"][data-panel="${PANEL}"]`).waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
  if (drawing) await eng.waitFor((f) => (window.chromaglassDebug().webgpu?.frames ?? 0) >= f + 20, before1b.frames, { timeout: 10_000 }).catch(() => {});
  const after1b = await page.evaluate((n) => ({
    line: window.chromaglassDebug?.().crash.thisLoad().find((e) => e.source === 'panel' && e.msg.startsWith(`${n} stopped`))?.msg ?? '',
    fatals: window.chromaglassDebug?.().crash.thisLoad().filter((e) => e.level === 'fatal').length ?? -1,
    canvas: document.querySelectorAll('canvas').length,
    button: document.querySelectorAll('[data-testid="crash-report-button"]').length,
  }), PANEL);
  after1b.frames = await frames();
  check('a panel that throws draws its card, with the button gone', card && after1b.button === 0, `card ${card ? 'up' : 'not up'}, ${after1b.button} buttons`);
  check('and writes its line to the box', !!after1b.line, after1b.line.split('\n')[0] || 'no panel line');
  check('and is not a fatal: the plate is still mounted', after1b.fatals === before1b.fatals && after1b.canvas > 0,
    `${after1b.fatals - before1b.fatals} new fatals, ${after1b.canvas} canvases`);
  if (drawing) check('and the plate keeps drawing', after1b.frames >= before1b.frames + 20, `${after1b.frames - before1b.frames} frames`);
  else skip('and the plate keeps drawing', 'no drawing device');
  await page.evaluate(() => window.chromaglassPanelFault(null));
  await page.locator('[data-testid="panel-failed"] [data-testid="panel-retry"]').click({ timeout: 5000 }).catch(() => {});
  const back = await page.locator('[data-testid="crash-report-button"]').waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
  check('Try again brings the panel back once the fault is gone', back && await page.locator('[data-testid="panel-failed"]').count() === 0);

  // ── 2. A report always returns ───────────────────────────────────
  const healthy = await page.evaluate(async () => {
    const r = await window.chromaglassDebug().crash.report('soak: healthy');
    const gpu = r.env?.gpu;
    return { note: r.note, log: r.log.length, debug: !!r.debug, look: !!r.look, gpu: gpu && { label: gpu.label, format: gpu.format, lost: gpu.lost, failed: gpu.failed }, shot: r.screenshot && { w: r.screenshot.width, painted: r.screenshot.painted, bytes: r.screenshot.dataUrl.length }, size: JSON.stringify(r).length };
  });
  check('a report builds', healthy.note === 'soak: healthy' && healthy.log > 0 && healthy.debug && healthy.look, `${(healthy.size / 1024).toFixed(0)} kB`);
  /*
    The report's gpu part comes from the engine (start.ts registers it with the
    crash log of whichever thread runs it). On the worker path the page's copy
    had none until 50c-2e: it asks the worker at report time. So the part is
    held present in both runs, and the canvas format is the proof it is the
    engine's own answer and not a stand-in: only a configured stage knows it.
    No drawing device is needed: the adapter and the stage exist on software
    WebGPU too. `lost` is not held: in a cloud session the page path's own
    part said lost: true (its first stage was replaced while the headless
    plate presented nothing), and that is the report telling the truth.
  */
  /*
    And when the plate draws, the part is the live stage's (`lost` false): a part
    for a stage that was replaced would name a GPU, but not the engine's own.
    The label is held non-empty and the format to one a configured canvas takes,
    so an empty stand-in cannot pass (the check-skeptic's pass on 50c-2e).
  */
  const g = healthy.gpu;
  check('it names the engine\'s GPU, wherever the engine runs',
    !!g && !g.failed && typeof g.label === 'string' && g.label.length > 0 && /^(bgra8unorm|rgba8unorm|rgba16float)$/.test(g.format ?? '') && (!drawing || g.lost === false),
    JSON.stringify(g));
  if (drawing) check('its screenshot is a painted frame, no wider than 960', healthy.shot && healthy.shot.w <= 960 && healthy.shot.painted, JSON.stringify(healthy.shot));
  else skip('its screenshot is a painted frame', 'no drawing device');

  if (drawing) {
    // The liquid kept against the loss below (PLAN 54r-4, engine/liquidRing.ts): a moment kept before it is taken away.
    const ringReady = await eng.waitFor(() => (window.chromaglassDebug().ring?.()?.layers?.[0] ?? 0) >= 1, null, { timeout: 15_000 }).then(() => true).catch(() => false);
    const ringBefore = await eng.evaluate(() => window.chromaglassDebug().ring?.() ?? null);
    // Classic's oil is in the mix: a ring of the dye and the flow alone would be today's recovery again.
    check('the liquid is kept every few seconds against a loss, its mix with it', ringReady && ringBefore?.newestFields?.includes('mix'), JSON.stringify(ringBefore));
    // The device lost where the engine is, and the report asked of the page's log at once after.
    await eng.evaluate(() => window.chromaglassDebug().loseDevice());
    const dead = await page.evaluate(async () => {
      const d = window.chromaglassDebug();
      const t0 = performance.now();
      const r = await Promise.race([d.crash.report('soak: dead device'), new Promise((r) => setTimeout(() => r('timeout'), 8000))]);
      return r === 'timeout' ? { timeout: true } : { screenshot: r.screenshot, ms: Math.round(performance.now() - t0) };
    });
    check('a report from a destroyed device still returns, with screenshot: null', !dead.timeout && dead.screenshot === null, dead.timeout ? 'timed out' : `${dead.ms} ms`);

    // ── 3. The loss and the recovery ─────────────────────────────────
    const recovered = await page.waitForFunction(
      () => window.chromaglassDebug().crash.thisLoad().some((e) => e.source === 'recovery'), null, { timeout: 15_000 },
    ).then(() => true).catch(() => false);
    const after = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad());
    check('the loss is logged', after.some((e) => e.source === 'gpu' && /device lost/.test(e.msg)));
    check('and so is the recovery', recovered, after.find((e) => e.source === 'recovery')?.msg ?? 'none in 15s');
    check('one loss is not a fatal', !after.some((e) => e.level === 'fatal'));
    // S1: the plate came back, not a freshly laid look.
    const recoveryLine = after.find((e) => e.source === 'recovery')?.msg ?? '';
    check('the plate is carried across the loss, not laid again', /carried across/.test(recoveryLine), recoveryLine || 'no recovery line');
    // 54r-4: and with its liquid (the mix, the ferrofluid, the poured liquids), not its dye alone, faded up from black.
    // Its control on the Mac: the same run with ?ring=0 reads red on both 54r-4 lines.
    // Laid is not taken: the new solver must have opened on the carry (`openedOnCarry`), which a carry on the wrong device would not.
    const opened = await eng.waitFor(() => window.chromaglassDebug().ring?.()?.opened?.[0] === true, null, { timeout: 15_000 }).then(() => true).catch(() => false);
    const ringAfter = await eng.evaluate(() => window.chromaglassDebug().ring?.() ?? null);
    check('it comes back with its liquid, laid from the ring and taken by the new solver, not its dye alone',
      /with its liquid/.test(recoveryLine) && ringAfter?.lays >= 1 && opened,
      `${recoveryLine || 'no recovery line'}; ring ${JSON.stringify(ringAfter)}`);

    // ── 3b. A frame that throws is not the end of the show ───────────
    // It used to be: the next frame was only asked for on the loop's last
    // line. Ten throws and the frames carry on; past the self-heal limit
    // the stage is rebuilt, and the recovery says so.
    // Counted by the loop's own heartbeat, not the stage's frames: a stage
    // just rebuilt by the recovery above draws nothing until its solver and
    // pipelines are up, and at a headless runner's ten frames a second that
    // read as "0 frames" while the loop was plainly running.
    // Counted where the loop runs (the worker's own count under the worker):
    // the page's count is the worker's sent twice a second, so up to half a
    // second of frames from before the throws would land "after" them.
    const beatsBefore = await eng.evaluate(() => window.chromaglassDebug().crash.beats());
    await eng.evaluate(() => window.chromaglassDebug().throwFrames(10));
    const counted = await eng.evaluate(async (start) => {
      const c = () => window.chromaglassDebug().crash;
      const t0 = performance.now();
      // Ten throws, then twenty frames that get through: the loop carried on.
      while (c().beats() - start < 20 && performance.now() - t0 < 15_000) await new Promise((r) => setTimeout(r, 100));
      return { advanced: c().beats() - start, ms: Math.round(performance.now() - t0) };
    }, beatsBefore);
    const tail = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().slice(-6).map((e) => `${e.level} ${e.source}: ${e.msg.split('\n')[0].slice(0, 80)}`));
    const carriedOn = { ...counted, tail };
    check('frames that throw do not stop the loop', carriedOn.advanced >= 20,
      carriedOn.advanced >= 20 ? `${carriedOn.advanced} frames through the loop in ${carriedOn.ms} ms after 10 throws` : `${carriedOn.advanced} frames in ${carriedOn.ms} ms; log: ${carriedOn.tail.join(' | ')}`);
    const recoveriesBefore = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => e.source === 'recovery').length);
    await eng.evaluate(() => window.chromaglassDebug().throwFrames(200));
    const healed = await page.waitForFunction(
      (n) => window.chromaglassDebug().crash.thisLoad().filter((e) => e.source === 'recovery').length > n, recoveriesBefore, { timeout: 20_000 },
    ).then(() => true).catch(() => false);
    check('frames that keep throwing rebuild the stage', healed);
    await eng.evaluate(() => window.chromaglassDebug().throwFrames(0));
    await eng.waitFor(() => window.chromaglassDebug().webgpu?.frames > 10, null, { timeout: 15_000 }).catch(() => {});

    // ── 3c. The doors S0 closed, each walked through (stability S6) ──
    // In an order that keeps the stage's own limit in mind: it rebuilds
    // itself at most three times a minute, and the throws above spent one.
    const litShare = () => eng.evaluate(async () => {
      for (let i = 0; i < 20; i++) {
        const g = await window.chromaglassDebug().grabFrame?.();
        if (g?.painted) {
          let lit = 0;
          for (let p = 0; p < g.pixels.length; p += 4) if (g.pixels[p] + g.pixels[p + 1] + g.pixels[p + 2] > 30) lit++;
          return lit / (g.pixels.length / 4);
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      return 0;
    });
    const recoveries = () => page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => e.source === 'recovery').length);
    const waitRecovery = (n, ms) => page.waitForFunction((k) => window.chromaglassDebug().crash.thisLoad().filter((e) => e.source === 'recovery').length > k, n, { timeout: ms })
      .then(() => true).catch(() => false);
    const grid = () => eng.evaluate(() => window.chromaglassDebug().status?.grid ?? 0);
    // Frames again, and then past the five seconds after which a device
    // counts as healthy: each door here is its own incident, not a device
    // dying at birth, and must not inherit the last one's backoff.
    const settleFrames = async () => {
      await eng.waitFor(() => window.chromaglassDebug().webgpu?.frames > 20, null, { timeout: 20_000 }).catch(() => {});
      await page.waitForTimeout(6000);
    };

    // S3: two rungs lost on consecutive frames — a solver swapped out before
    // its first readback lands — used to carry a blank plate across.
    await settleFrames();
    const litBefore = await litShare();
    const gridBefore = await grid();
    await eng.evaluate(() => window.chromaglassDebug().stepDownFrames(2));
    await page.waitForTimeout(3000);
    const litAfter = await litShare();
    const gridAfter = await grid();
    check('two rung changes a frame apart keep the plate', litAfter > 0.2 && litAfter > litBefore * 0.5,
      `${gridBefore}² → ${gridAfter}²; ${(litBefore * 100).toFixed(0)}% lit before, ${(litAfter * 100).toFixed(0)}% after`);
    await settleFrames();

    // Out of memory at the bottom rung: capped, and rebuilt rather than stopped.
    let before = await recoveries();
    await eng.evaluate(() => window.chromaglassDebug().simulateOutOfMemory());
    const oomRebuilt = await waitRecovery(before, 20_000);
    const oom = {
      cap: await eng.evaluate(() => window.chromaglassDebug().gridCap?.()),
      line: await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().find((e) => /out of GPU memory/.test(e.msg))?.msg ?? ''),
    };
    check('out of memory caps the grid and the show carries on', Number.isFinite(oom.cap) && oomRebuilt && !!oom.line,
      `cap ${oom.cap}; ${oom.line.slice(0, 120) || 'no line'}${oomRebuilt ? '' : '; no rebuild'}`);
    await settleFrames();

    // A storm of GPU errors: the objects have gone invalid; rebuild.
    before = await recoveries();
    await eng.evaluate(() => window.chromaglassDebug().errorStorm(600));
    check('a storm of GPU errors rebuilds the stage', await waitRecovery(before, 30_000));
    await eng.evaluate(() => window.chromaglassDebug().errorStorm(0));
    await settleFrames();

    // No adapter on the first asks after a loss: asked again, not given up on.
    before = await recoveries();
    // `navigator.gpu` where the engine asks it: the worker has its own.
    await eng.evaluate(() => {
      const gpu = navigator.gpu;
      const real = gpu.requestAdapter.bind(gpu);
      let nulls = 2;
      gpu.requestAdapter = (o) => (nulls-- > 0 ? Promise.resolve(null) : real(o));
      window.chromaglassDebug().loseDevice();
    });
    const adapterBack = await waitRecovery(before, 30_000);
    const retries = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => /no device yet after a loss/.test(e.msg)).length);
    check('no adapter after a loss is asked for again', adapterBack && retries >= 2, `${retries} retries${adapterBack ? ', then back' : ', never back'}`);
    await settleFrames();

    // A request that never answers: it times out, and the retry brings it back.
    before = await recoveries();
    await eng.evaluate(() => {
      const gpu = navigator.gpu;
      const real = gpu.requestAdapter.bind(gpu);
      let hangs = 1;
      gpu.requestAdapter = (o) => (hangs-- > 0 ? new Promise(() => {}) : real(o));
      window.chromaglassDebug().loseDevice();
    });
    const hangBack = await waitRecovery(before, 45_000);
    const timedOut = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().some((e) => /did not answer/.test(e.msg)));
    check('a GPU request that never answers times out and recovers', hangBack && timedOut, `${timedOut ? 'timed out' : 'no timeout line'}${hangBack ? ', then back' : ', never back'}`);
    await settleFrames();

    // S17: a pipeline that fails to build is skipped, not fatal.
    const pipeFramesBefore = await frames();
    const fatalsBefore = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => e.level === 'fatal').length);
    await eng.evaluate(() => window.chromaglassFailPipeline('forcesB'));
    const pipeAdvanced = await eng.waitFor(
      (fb) => (window.chromaglassDebug().webgpu?.frames ?? 0) >= fb + 15,
      pipeFramesBefore,
      { timeout: 10_000 },
    ).then(() => true).catch(() => false);
    const pipeLine = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().find((e) => e.source === 'pipeline' && /forcesB/.test(e.msg)));
    const fatalsAfter = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => e.level === 'fatal').length);
    const newFatal = fatalsAfter > fatalsBefore;
    check('a pipeline that fails to build is skipped and logged, not fatal', pipeAdvanced && !newFatal && !!pipeLine,
      `${pipeAdvanced ? 'frames advanced' : 'frames stalled'}; ${pipeLine?.msg?.slice(0, 100) ?? 'no pipeline error'}${newFatal ? '; new fatal recorded' : ''}`);
    await eng.evaluate(() => window.chromaglassResetFailures());
    await settleFrames();

    // ── 4. Frames that stop ──────────────────────────────────────────
    await eng.waitFor(() => window.chromaglassDebug().webgpu?.frames > 10, null, { timeout: 15_000 }).catch(() => {});
    // The engine's frames held where it draws: on the worker path the page's own loop is not the plate's.
    await eng.evaluate(() => { window.requestAnimationFrame = () => 0; });
    const fatal = await page.waitForFunction(
      () => window.chromaglassDebug().crash.thisLoad().find((e) => e.level === 'fatal' && e.source === 'heartbeat'), null, { timeout: 35_000 },
    ).then((h) => h.jsonValue()).catch(() => null);
    const stallLine = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().find((e) => e.level === 'error' && e.source === 'heartbeat'));
    check('frames that stop are first a stall', !!stallLine, stallLine?.msg ?? 'no stall line');
    check('and then a fatal', !!fatal, fatal?.msg ?? 'none in 35s');
    check('the fatal carries the state it stopped in', !!fatal?.snap?.rung && !!fatal?.snap?.engine, JSON.stringify(fatal?.snap ?? {}).slice(0, 160));
    // Waited for, not read at once: the log records the fatal synchronously
    // and React draws the chip a moment later.
    const chipUp = await page.locator('[data-testid="crash-chip"]').waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    const lit = await page.locator('[data-testid="crash-report-button"][data-lit="true"]').count();
    check('the button lights, and the chip asks', lit === 1 && chipUp, `lit ${lit}, chip ${chipUp ? 'up' : 'not up'}`);
  } else {
    skip('a destroyed device, the loss, the recovery, the stall', 'no drawing device');
    // Without one, a fatal can still be written by hand to prove the rest.
    await page.evaluate(() => window.chromaglassDebug().crash.record('fatal', 'soak', 'a fatal written by hand'));
    const lit = await page.locator('[data-testid="crash-report-button"][data-lit="true"]').count();
    check('a fatal lights the button', lit === 1);
  }

  // Read off the button, not the chip: the chip has gone by itself after 12 s.
  const nowWords = await page.locator('[data-testid="crash-report-button"]').getAttribute('title');
  check('a stop on this load is worded as now', /^The plate stopped — /.test(nowWords ?? ''), nowWords ?? 'no words');

  // The sheet: nothing is captured until a button is pressed.
  await page.locator('[data-testid="crash-report-button"]').click();
  check('the sheet opens, with the log tail', await page.locator('[data-testid="crash-sheet"]').isVisible()
    && /\S/.test(await page.locator('[data-testid="crash-tail"]').innerText()));
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15_000 }).catch(() => null),
    page.locator('[data-testid="crash-save"]').click(),
  ]);
  check('Save file downloads a report', !!download && /chromaglass-report-.*\.json$/.test(download.suggestedFilename()), download?.suggestedFilename() ?? 'no download');
  await page.keyboard.press('Escape');

  // The corner dot: one click, no sheet, a report in Downloads with the whole ring.
  const [dotFile] = await Promise.all([
    page.waitForEvent('download', { timeout: 15_000 }).catch(() => null),
    page.locator('[data-testid="quick-report"]').click(),
  ]);
  let dotHistory = -1;
  if (dotFile) { try { dotHistory = JSON.parse(await (await import('node:fs/promises')).readFile(await dotFile.path(), 'utf8')).history?.length ?? -1; } catch { /* unreadable */ } }
  check('the corner dot saves a report in one click, with the whole ring', !!dotFile && dotHistory > 0,
    dotFile ? `${dotFile.suggestedFilename()}, ${dotHistory} lines of history` : 'no download');

  // ── 5. Across the reload ─────────────────────────────────────────
  const beforeReload = await page.evaluate(() => { window.chromaglassDebug().crash.record('error', 'soak', 'the line before the reload'); return window.chromaglassDebug().crash.load; });
  // No pagehide: a tab that dies does not get one either.
  await page.evaluate(() => localStorage.removeItem('chromaglass-crash-seen'));
  const page2 = await context.newPage();
  // Kept for the phone below: once page2 loads, it is page2 that is the load before. Read
  // by hand, because context.storageState() opens a page of its own, which is a load too.
  const stopped = await page.evaluate(() => ({ origin: location.origin, localStorage: Object.entries(localStorage).map(([name, value]) => ({ name, value })) }));
  await page.close({ runBeforeUnload: false });
  await page2.goto(URL_BASE, { waitUntil: 'load' });
  await page2.waitForFunction(() => !!window.chromaglassDebug?.()?.crash, null, { timeout: 30_000 });
  const across = await page2.evaluate(() => {
    const c = window.chromaglassDebug().crash;
    return { last: c.last(), previous: c.previous().length, load: c.load, };
  });
  check('crash.last() is the line before the reload', across.last?.load === beforeReload && /the line before the reload/.test(across.last?.msg ?? ''), across.last?.msg ?? 'none');
  check('the previous load\'s tail is kept', across.previous > 0, `${across.previous} lines`);
  check('the button is still lit for the previous load\'s fatal', await page2.locator('[data-testid="crash-report-button"][data-lit="true"]').count() === 1);
  // Both the chip and the button, because the chip is what is read at a show and
  // the button is what is left after it. A stop from the load before was worded as
  // if this plate had stopped, over one drawing 119 frames a second (13-native-6b-27e).
  const oldChip = await page2.locator('[data-testid="crash-chip"] span').first().innerText({ timeout: 5000 }).catch(() => null);
  const oldLabel = await page2.locator('[data-testid="crash-report-button"]').getAttribute('title');
  check('and says it was last time, on the chip and the button', /stopped last time/.test(oldChip ?? '') && /stopped last time/.test(oldLabel ?? ''),
    `chip "${oldChip ?? 'not up'}", button "${oldLabel ?? 'no words'}"`);
  // The chip does not wrap, so longer words can run off a phone's left edge. The same
  // stop, carried to the narrowest phone still sold, in the phone's own layout.
  const phone = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, storageState: { cookies: [], origins: [stopped] } });
  const small = await phone.newPage();
  await small.goto(URL_BASE, { waitUntil: 'load' });
  const box = await small.locator('[data-testid="crash-chip"]').first().boundingBox({ timeout: 30_000 }).catch(() => null);
  const onPhone = await small.locator('[data-testid="crash-chip"] span').first().innerText({ timeout: 2000 }).catch(() => '');
  check('and on a 360-wide phone the whole chip is on the screen', !!box && box.x >= 0 && box.x + box.width <= 360 && /stopped last time/.test(onPhone),
    box ? `x ${box.x.toFixed(0)} to ${(box.x + box.width).toFixed(0)} of 360, "${onPhone}"` : 'no chip');
  await phone.close();
} finally {
  await browser.close();
  stop();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
