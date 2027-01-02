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
 *      the button is still lit for a fatal the previous load ended on;
 *   6, 7. a GPU that stays gone ends on the "GPU stopped" page, on a desk and
 *      on a phone (55-20);
 *   8. the browser's own GPU process is crashed, which takes the adapter as well
 *      as the device, and the plate comes back from it with its liquid
 *      (54r-4d). `--worker` walks the same through the worker's loss path (54r-4e),
 *      where the plate comes back only on a new canvas (54r-4g): see the section.
 *
 * The comeback says how long the plate was dark and where the time went (54r-4b);
 * 3 and 8 hold that line, and `npm run lossdark` holds its arithmetic with no GPU.
 *
 * Checks that need a drawing device (3, 4, 6 to 8, and the screenshot half of 2) say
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
/** How long one question to the engine's worker may go unanswered (ms): the slowest here, a report built on a software GPU, is under five seconds. */
const ANSWER_WITHIN = 60_000;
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
let crashed = null; // section 8's own browser
/**
 * The dark after a loss, as the engine timed it (PLAN 54r-4b, engine/lossDark.ts): from the loss
 * to the first new frame the GPU finished, in four parts. The engine's parts add up by the way they
 * are made, so the reading is held against something it was not made from: the times the page's log
 * gave the loss, the comeback and the dark's own line. The dark is the time between the first and
 * the last, and longer than the first to the second, which is written before anything is drawn; a
 * clock stopped at "a new device" would read short there. And the line's own number is the
 * reading's, since the log is where a performer's report will carry it from. How long is not held:
 * a bench's own compile time is most of it, so the seconds are printed for whoever reads the run.
 * The line is `gpu` and not `recovery`, because the button's words and half this file count
 * `recovery` lines as comebacks.
 *
 * It gives back whether the new solver opened on the liquid, read in the same breath as the dark:
 * the dark ends only once the new solver has drawn, so the answer is the new one's. Asked any
 * earlier, a lost solver that had itself opened on a carry (a grid moved by the governor) still
 * answers yes for it.
 */
const darkChecks = async (page, eng, what, ms) => {
  // Asked every half second and not once a frame: a page whose frames take half a minute (software
  // WebGPU, just rebuilt) polls once a frame too seldom to see the reading inside its time.
  const read = await eng.waitFor(() => { const r = window.chromaglassDebug().ring?.(); return r?.dark ? { dark: r.dark, opened: r.opened?.[0] === true } : null; }, null, { timeout: ms, polling: 500 }).catch(() => null);
  const dark = read?.dark ?? null;
  const lines = await page.waitForFunction(() => {
    const log = window.chromaglassDebug().crash.thisLoad();
    const i = log.findIndex((e) => /the plate was dark for/.test(e.msg));
    if (i < 0) return null;
    const before = (re) => log.slice(0, i).filter(re).at(-1)?.t ?? null;
    return { line: log[i], lost: before((e) => /device lost/.test(e.msg)), back: before((e) => e.source === 'recovery') };
  }, null, { timeout: 5000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
  const line = lines?.line;
  const said = Number(/dark for ([\d.]+) s/.exec(line?.msg ?? '')?.[1] ?? NaN) * 1000;
  // A second on a Mac, five where a frame takes seconds and the log's line waits for its turn.
  const slack = process.platform === 'darwin' ? 1000 : 5000;
  const byLog = line && lines.lost !== null ? line.t - lines.lost : NaN;
  const toBack = lines?.back != null && lines.lost !== null ? lines.back - lines.lost : NaN;
  check(`${what}: how long the plate was dark is timed, by the engine and by the log's own clock alike`,
    !!dark && dark.losses === 1 && [dark.wait, dark.device, dark.pipelines, dark.frame].every((v) => v >= 0) && Math.abs(byLog - dark.ms) <= slack && dark.ms >= toBack - 50,
    dark ? `${JSON.stringify(dark)}; by the log ${byLog} ms, the comeback's line at ${toBack} ms` : `no reading in ${ms / 1000} s`);
  check(`${what}: and the page's log says so, as a GPU line and not a second comeback`, line?.source === 'gpu' && line?.level === 'info' && !!dark && Math.abs(said - dark.ms) <= 51, line?.msg ?? 'no line');
  return { opened: read?.opened === true };
};
try {
  // One context, so the second page sees the first one's localStorage.
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, acceptDownloads: true });
  const page = await context.newPage();
  // Asked before the page loads, so the engine's worker is seen being made.
  /*
    Every question this check puts to the engine is a quick one (a count, a hook, a frame), so
    one that goes a minute unanswered is the finding and not a wait: on the Mac this check
    stopped at its 12-minute timeout twice with the engine in its worker, a line apart, and
    could not say where (19ak-30p). Now it stops there with the question named.
  */
  const eng = engineSide(page, undefined, { answerWithin: ANSWER_WITHIN });
  await page.goto(URL_BASE, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.removeItem('chromaglass-crash-seen'));
  // `?.()?.`: on the worker path the page's first report is null, until the worker's first answer is in.
  await page.waitForFunction(() => !!window.chromaglassDebug?.()?.crash, null, { timeout: 30_000 });
  await eng.ready(60_000);
  /*
    Every "the plate draws" here reads `paintedFrames` (55-20d): `frames`
    counts submits, and a painter that declines still submits, so a black
    plate advances it at full rate.
  */
  const paintedFrames = () => eng.evaluate(() => window.chromaglassDebug().webgpu?.paintedFrames ?? 0);
  const drawing = await eng.waitFor(() => window.chromaglassDebug().webgpu?.paintedFrames > 30, null, { timeout: 20_000 }).then(() => true).catch(() => false);
  /*
    On a Mac (where both this and its `-- --worker` entry in checks.json run),
    a plate that does not draw is a failure, not a reason to skip: else the
    device checks below would skip there on the very fault they exist for.
    Elsewhere a headless browser has no WebGPU that presents, whichever thread
    the engine is in (measured in a cloud session: the worker's solver steps,
    but its stage counts no frames), so there they skip with a note.
    A stage that submits and mostly paints nothing is the other case: WebGPU
    presents there and the plate is black, so that fails on every platform
    rather than skipping as if there were no GPU.
  */
  if (!drawing) {
    const submitted = await eng.evaluate(() => window.chromaglassDebug().webgpu?.frames ?? 0);
    const shown = await paintedFrames();
    const black = submitted > 30 && shown * 2 < submitted;
    if (black || process.platform === 'darwin') check('the plate draws', false, `in 20 s: ${submitted} frames submitted, ${shown} of them painted`);
    else console.log(`note  no WebGPU that presents here (${submitted} frames submitted, ${shown} painted): the device checks skip`);
  }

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
  before1b.frames = await paintedFrames();
  check('the panel to fault is mounted inside a guard', before1b.panels.includes(PANEL), before1b.panels.join(', ') || 'no guards mounted');
  await page.evaluate((n) => window.chromaglassPanelFault(n), PANEL);
  const card = await page.locator(`[data-testid="panel-failed"][data-panel="${PANEL}"]`).waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
  if (drawing) await eng.waitFor((f) => (window.chromaglassDebug().webgpu?.paintedFrames ?? 0) >= f + 20, before1b.frames, { timeout: 10_000 }).catch(() => {});
  const after1b = await page.evaluate((n) => ({
    line: window.chromaglassDebug?.().crash.thisLoad().find((e) => e.source === 'panel' && e.msg.startsWith(`${n} stopped`))?.msg ?? '',
    fatals: window.chromaglassDebug?.().crash.thisLoad().filter((e) => e.level === 'fatal').length ?? -1,
    canvas: document.querySelectorAll('canvas').length,
    button: document.querySelectorAll('[data-testid="crash-report-button"]').length,
  }), PANEL);
  after1b.frames = await paintedFrames();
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
    // The dark's own lines come first, since the answer is only the new solver's once it has drawn.
    const { opened } = await darkChecks(page, eng, 'a destroyed device', 30_000);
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
    const pipeFramesBefore = await paintedFrames();
    const fatalsBefore = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => e.level === 'fatal').length);
    await eng.evaluate(() => window.chromaglassFailPipeline('forcesB'));
    const pipeAdvanced = await eng.waitFor(
      (fb) => (window.chromaglassDebug().webgpu?.paintedFrames ?? 0) >= fb + 15,
      pipeFramesBefore,
      { timeout: 10_000 },
    ).then(() => true).catch(() => false);
    const pipeLine = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().find((e) => e.source === 'pipeline' && /forcesB/.test(e.msg)));
    const fatalsAfter = await page.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => e.level === 'fatal').length);
    const newFatal = fatalsAfter > fatalsBefore;
    check('a pipeline that fails to build is skipped and logged, not fatal', pipeAdvanced && !newFatal && !!pipeLine,
      `${pipeAdvanced ? 'painted frames advanced' : 'painted frames stalled'}; ${pipeLine?.msg?.slice(0, 100) ?? 'no pipeline error'}${newFatal ? '; new fatal recorded' : ''}`);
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
    // "No drawing device" has a third case besides a plate that never drew: one that draws too
    // slowly to count (software WebGPU that presents gave a frame every few seconds in a cloud
    // session, under the thirty in twenty seconds `drawing` asks). Its heartbeat is armed, so a
    // gap of six seconds and the frame after it write a real "frames resumed" in the middle of
    // section 4b's hand-written order, and a real fatal can land there too. Its frames are held
    // for good here, as section 4 holds the fast plate's, and the heartbeat's own fatal is waited
    // out, so the log 4b writes into is still. Nothing is checked: this is the bench, not a reading.
    if (await page.evaluate(() => window.chromaglassDebug().crash.beats() > 0)) {
      await eng.evaluate(() => { window.requestAnimationFrame = () => 0; });
      await page.waitForFunction(() => window.chromaglassDebug().crash.thisLoad().some((e) => e.level === 'fatal' && e.source === 'heartbeat'), null, { timeout: 35_000 }).catch(() => {});
    }
    // Without one, a fatal can still be written by hand to prove the rest.
    await page.evaluate(() => window.chromaglassDebug().crash.record('fatal', 'soak', 'a fatal written by hand'));
    const lit = await page.locator('[data-testid="crash-report-button"][data-lit="true"]').count();
    check('a fatal lights the button', lit === 1);
  }

  // Read off the button, not the chip: the chip has gone by itself after 12 s.
  const nowWords = await page.locator('[data-testid="crash-report-button"]').getAttribute('title');
  check('a stop on this load is worded as now', /^The plate stopped — /.test(nowWords ?? ''), nowWords ?? 'no words');
  // ── 4b. What the button and the chip say once the plate is back (55-20) ──
  /*
    The chip said "The plate stopped" for twelve seconds whether or not the
    plate had come back, and said it again each time the button was mounted
    (a desk opened, the phone's More sheet closed), over a plate that had been
    drawing for an hour: mid-show that reads as a second fault. The words now
    follow the log: a fatal with a comeback after it on the same load (a
    recovery line, or the heartbeat's "frames resumed") is "stopped, then
    recovered"; a fatal after that comeback is a stop again.

    Written by hand here, in both branches, because the answer is the log's
    order and nothing else, and because on this page the frames are held for
    good (section 4, or the slow plate's hold above) or never came. The real order, a loss long enough for the
    heartbeat's fatal and then a device that comes back, is section 6.

    Each step has the line that must NOT change the words beside the one that
    must: an info line that is no comeback, then the comeback. A check that
    only read "recovered" at the end would pass on a button that said it for
    every fatal.

    Read off the button's title, which stays; the chip is read where it is
    known to be up (it goes by itself after twelve seconds).
  */
  const STOPPED = 'The plate stopped — save a report';
  const BACK = 'The plate stopped, then recovered — save a report';
  const titleOf = (p) => p.locator('[data-testid="crash-report-button"]').getAttribute('title').catch(() => null);
  const titleIs = (p, words, ms = 5000) => p.waitForFunction(
    (w) => document.querySelector('[data-testid="crash-report-button"]')?.getAttribute('title') === w, words, { timeout: ms },
  ).then(() => true).catch(() => false);
  const chipOf = (p) => p.locator('[data-testid="crash-chip"] span').first().innerText({ timeout: 3000 }).catch(() => null);
  const write = (p, level, source, msg) => p.evaluate(([l, s, m]) => { window.chromaglassDebug().crash.record(l, s, m); }, [level, source, msg]);

  const said0 = await titleOf(page);
  check('a stop with no comeback after it is worded as a stop', said0 === STOPPED, said0 ?? 'no words');
  await write(page, 'info', 'soak', 'a line that is no comeback');
  await page.waitForTimeout(400);
  const said1 = await titleOf(page);
  check('and a line that is no comeback leaves it so', said1 === STOPPED, said1 ?? 'no words');
  await write(page, 'info', 'recovery', 'a comeback written by hand');
  const back1 = await titleIs(page, BACK);
  const chip1 = await chipOf(page);
  check('a comeback after the stop turns the button and the chip to "stopped, then recovered"', back1 && chip1 === 'The plate stopped, then recovered',
    `button "${await titleOf(page)}", chip "${chip1 ?? 'not up'}"`);
  await write(page, 'fatal', 'soak', 'a second stop written by hand');
  const stopped2 = await titleIs(page, STOPPED);
  const chip2 = await chipOf(page);
  check('a stop after that comeback is a stop again', stopped2 && chip2 === 'The plate stopped — save a report?', `button "${await titleOf(page)}", chip "${chip2 ?? 'not up'}"`);
  // The heartbeat's own comeback, in the words it writes (lib/crashLog.ts: "frames resumed after Ns").
  await write(page, 'info', 'heartbeat', 'frames resumed after 21.0s');
  const back2 = await titleIs(page, BACK);
  check('and the heartbeat\'s "frames resumed" is a comeback too', back2, await titleOf(page) ?? 'no words');

  // The sheet: nothing is captured until a button is pressed.
  await page.locator('[data-testid="crash-report-button"]').click();
  check('the sheet opens, with the log tail', await page.locator('[data-testid="crash-sheet"]').isVisible()
    && /\S/.test(await page.locator('[data-testid="crash-tail"]').innerText()));
  const sheetSays = await page.locator('[data-testid="crash-sheet"]').innerText().catch(() => '');
  check('and the sheet says the plate recovered', /The plate stopped, then recovered:/.test(sheetSays), sheetSays.split('\n').find((l) => /The plate stopped/.test(l))?.slice(0, 120) ?? 'no such line');
  // Longer than a report waits for its picture (FRAME_PATIENCE_MS, lib/crashLog.ts).
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 25_000 }).catch(() => null),
    page.locator('[data-testid="crash-save"]').click(),
  ]);
  check('Save file downloads a report', !!download && /chromaglass-report-.*\.json$/.test(download.suggestedFilename()), download?.suggestedFilename() ?? 'no download');
  await page.keyboard.press('Escape');

  // The corner dot: one click, no sheet, a report in Downloads with the whole ring.
  const [dotFile] = await Promise.all([
    page.waitForEvent('download', { timeout: 25_000 }).catch(() => null),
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
  // Asked before it loads, as the first page's was: section 6 loses this page's device where its engine is.
  const eng2 = engineSide(page2, undefined, { answerWithin: ANSWER_WITHIN });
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
  const oldPhone = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, storageState: { cookies: [], origins: [stopped] } });
  const small = await oldPhone.newPage();
  await small.goto(URL_BASE, { waitUntil: 'load' });
  const oldBox = await small.locator('[data-testid="crash-chip"]').first().boundingBox({ timeout: 30_000 }).catch(() => null);
  const onPhone = await small.locator('[data-testid="crash-chip"] span').first().innerText({ timeout: 2000 }).catch(() => '');
  check('and on a 360-wide phone the whole chip is on the screen', !!oldBox && oldBox.x >= 0 && oldBox.x + oldBox.width <= 360 && /stopped last time/.test(onPhone),
    oldBox ? `x ${oldBox.x.toFixed(0)} to ${(oldBox.x + oldBox.width).toFixed(0)} of 360, "${onPhone}"` : 'no chip');
  await oldPhone.close();
  // The stop the button is lit for here happened on the load before, and that load's last hand-written
  // lines were a stop and then a comeback (section 4b). "Recovered" is a word about the plate on
  // the screen now: this load's plate never stopped, so nothing came back, and the words must not
  // borrow the last load's comeback. Nor this load's: a comeback is written here by hand, and the
  // words are given time to turn before they are read. Without it the line passed with the guard
  // in `cameBackAfter` deleted, since there was no comeback on this load for it to find (the
  // check-skeptic's pass on 55-20).
  await write(page2, 'info', 'recovery', 'a comeback written by hand on the load after the stop');
  await titleIs(page2, BACK, 1500);
  const prevTitle = await titleOf(page2);
  check('and a stop on the load before is never called recovered', /^The plate stopped/.test(prevTitle ?? '') && !/recovered/.test(prevTitle ?? ''), prevTitle ?? 'no words');

  // ── 6. A GPU that stays gone (55-20) ─────────────────────────────
  // What was reported (docs/plan/55-ui-red-team.md, 55-20): after a loss the engine asks for a
  // device nine times, backing off, for about two and a half minutes (engine/start.ts), and when the last
  // ask fails the plate fell to the page a first visitor gets on a browser without WebGPU:
  // "ChromaGlass needs WebGPU… runs in Chrome or Edge", with "Be the laptop's remote" offered on
  // the laptop itself. That page is right for somebody who has never seen the plate and wrong for
  // a performer whose plate was drawing a minute ago. So this section makes the GPU stay gone the
  // way a dead GPU process does (every adapter request answers null, which is what Chrome hands
  // back then), loses the device, and reads what the screen says when the engine gives up.
  //
  // The ladder's waits are 1, 2, 4, 8, 16, 30, 30, 30 and 30 seconds. The five long ones are cut to
  // two seconds here and nothing else is touched: the same nine asks in the same order, about
  // 25 seconds instead of 151, which is still longer than the 20 seconds the heartbeat takes to
  // call the stall fatal, so the button's words are read in the state a performer meets them
  // in (lit for a stop, the plate not back). The waits below would also pass on the uncut ladder
  // (151 seconds of the page's 160), slowly; the cut is only so that the check does not spend four minutes of the Mac's shard
  // waiting on a timer. A timer of exactly 16 or 30 seconds that is somebody else's would fire
  // early while the GPU is held away: nothing this section reads hangs on one.
  //
  // It needs a plate that has drawn: `crash.beats()` (the frames the heartbeat has counted, the
  // worker's among them) is what the page itself goes by to tell mid-show from first-run. Software
  // WebGPU that presents draws slowly (a frame every few seconds on a cloud machine) and that is
  // enough here, so this part runs wherever `PW_WEBGPU=1 PW_PRESENT=1` does, not only on the Mac.
  const drew = (p, ms = 45_000) => p.waitForFunction(() => (window.chromaglassDebug?.()?.crash?.beats() ?? 0) > 0, null, { timeout: ms }).then(() => true).catch(() => false);
  const goneForGood = (side) => side.evaluate(() => {
    const g = globalThis;
    g.__crashCheckTimeout = g.setTimeout;
    g.setTimeout = (fn, ms, ...rest) => g.__crashCheckTimeout(fn, ms === 16_000 || ms === 30_000 ? 2000 : ms, ...rest);
    // An own property over the prototype's method, as the "no adapter" lines above do it: taking
    // the property off again (`givenBack`) is the real request back.
    navigator.gpu.requestAdapter = () => Promise.resolve(null);
    window.chromaglassDebug().loseDevice();
  });
  const givenBack = (side) => side.evaluate(() => {
    const g = globalThis;
    delete navigator.gpu.requestAdapter;
    if (g.__crashCheckTimeout) { g.setTimeout = g.__crashCheckTimeout; delete g.__crashCheckTimeout; }
  });
  const stoppedPage = async (p, ms = 160_000) => {
    const up = await p.locator('[data-testid="gpu-stopped"]').waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
    return up ? await p.locator('[data-testid="gpu-stopped"]').innerText().catch(() => '') : null;
  };
  const says = (t) => (t ?? 'no page').replace(/\s+/g, ' ').slice(0, 90);
  // The plate's own frame, read back through the report's door, has something on it: true, false,
  // or null when the report carried no picture at all. `painted` alone is the painter's word that
  // it ran, and a plate held at black by the fade after a loss is painted too, all of it black
  // (the check-skeptic's pass on 54r-4b), so the picture itself is opened: a twentieth of its
  // pixels must be brighter than a sixth of full. Measured on the looks' own stills
  // (public/looks/*.webp, 2026-12-25): the darkest, Chemical Garden, has 6.3 % of its pixels over
  // that. (The look on the plate here is the one a first visit opens on, whatever the address asks
  // for, and has no still of its own.) Asked again every three seconds, since the
  // first frames after a new device are laid before the liquid is. The report gave its picture
  // two seconds and then went without, and software WebGPU that presents takes about three to
  // draw one frame in a cloud session, so there the answer was null every time (measured
  // 2026-12-25: fourteen reports over 108 s of a healthy plate, no picture in any). It waits
  // twenty now (FRAME_PATIENCE_MS, lib/crashLog.ts, 55-20g). No ask is begun after thirty
  // seconds without one, two asks at the least, and that is taken as a bench with none to give.
  let litShare = 0; // of the last picture opened
  const painted = async (p, ms = 90_000) => {
    litShare = 0;
    let seen = false;
    for (const from = Date.now(); Date.now() - from < (seen ? ms : 30_000); await p.waitForTimeout(3000)) {
      const shot = await p.evaluate(async () => (await window.chromaglassDebug().crash.report('crash check: is the plate painted'))?.screenshot ?? null).catch(() => null);
      if (shot?.painted === true) {
        litShare = await p.evaluate(async (url) => {
          const img = new Image();
          img.src = url;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          const x = c.getContext('2d');
          x.drawImage(img, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height).data;
          let lit = 0;
          for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 42) lit++;
          return lit / (d.length / 4);
        }, shot.dataUrl).catch(() => 0);
        if (litShare >= 0.05) return true;
      }
      if (shot) seen = true;
    }
    return seen ? false : null;
  };
  // The loop's count rises before the frame is drawn (engine/frame/loop.ts), and a rebuilt stage
  // draws nothing until its solver and pipelines are up, so a retry or a reload that came back
  // black would turn the loop and pass on the count alone (the check-skeptic's pass on 55-20).
  // So the picture is its own line. On a Mac it must be there and painted; elsewhere a bench
  // with no picture to give skips it by name rather than passing it.
  const paintedLine = async (p, name, came) => {
    const picture = came ? await painted(p) : false;
    if (picture === null && process.platform !== 'darwin') skip(name, 'this bench\'s report carries no picture: its frame is not read back inside the report\'s patience');
    else check(name, picture === true, picture === true ? `the report's frame is painted, ${(litShare * 100).toFixed(0)} % of it lit` : picture === null ? 'no report carried a picture, asked for 30 s and more' : `no painted frame with light in it in 90 s (the last ${(litShare * 100).toFixed(1)} % lit)`);
  };
  // Where presenting was asked for (the Mac; software WebGPU with PW_PRESENT), a load that never
  // draws is a failure, not a reason to skip: a skip there would be green on the one bench that
  // can run these lines. Such a bench is slow, so it is given longer to draw its first frame.
  const mustDraw = process.platform === 'darwin' || (!!process.env.PW_WEBGPU && !!process.env.PW_PRESENT);
  // Two minutes on a Mac; three on software WebGPU, where the engine in its worker showed its first
  // frame 130 s after the load (thirty of them its pipelines, the rest one frame drawn by the CPU;
  // measured 2026-12-25), so that two minutes read a healthy plate as one that never drew.
  const drawWait = !mustDraw ? 45_000 : process.platform === 'darwin' ? 120_000 : 180_000;

  await eng2.ready(60_000).catch(() => false);
  if (await drew(page2, drawWait)) {
    await goneForGood(eng2);
    const text = await stoppedPage(page2);
    check('a GPU that stays gone ends on a page that says the GPU stopped', /The GPU stopped/.test(text ?? ''), says(text));
    // Equal lines in a row are kept as one with a count (lib/crashLog.ts), so the four 30 s asks
    // are one line with three repeats, unless the heartbeat's fatal lands between two of them and
    // splits it. Each line is counted once and once more per repeat, so both read "30 30 30 30",
    // and a ladder that gave up after seven or eight tries reads two or three and is red: read as one
    // "30" per line, six tries and nine all looked the same (the check-skeptic's pass).
    // A device lost in its first five seconds is "short-lived" (engine/start.ts): the loss itself
    // waits the ladder's first second, with no line, and the lines begin at 2. This page's device
    // may be either, so both are the whole ladder.
    const ladder = await page2.evaluate(() => window.chromaglassDebug().crash.thisLoad().filter((e) => /no device yet after a loss/.test(e.msg))
      .flatMap((e) => Array(1 + (e.repeats ?? 0)).fill(/asking again in (\d+)s/.exec(e.msg)?.[1])).join(' '));
    check('after the whole ladder, not before', /^(1 )?2 4 8 16 30 30 30 30$/.test(ladder), `asked again after ${ladder || 'nothing'} s`);
    const tryText = await page2.locator('[data-testid="gpu-retry"]').innerText({ timeout: 3000 }).catch(() => null);
    const reloadText = await page2.locator('[data-testid="gpu-reload"]').innerText({ timeout: 3000 }).catch(() => null);
    check('it offers Try again and Reload', tryText === 'Try again' && reloadText === 'Reload', `"${tryText}" and "${reloadText}"`);
    check('and says the set is kept', /set and saved looks are kept/i.test(text ?? ''), says(text));
    const firstRun = await page2.locator('[data-testid="needs-webgpu"], [data-testid="needs-webgpu-remote"], [data-testid="webgpu-help-toggle"]').count();
    check('it is not the first-run page: no browser list, no "be the laptop\'s remote"', text !== null && firstRun === 0 && !/Chrome|Edge|Safari|remote|WebGPU/i.test(text),
      `${firstRun} first-run parts${/Chrome|Edge|Safari|remote|WebGPU/i.test(text ?? '') ? ', and first-run words' : ''}`);
    // The heartbeat calls the stall fatal 20 s after the last frame, and nothing has come back:
    // the button is lit for this load's stop and must not say recovered yet.
    const fatalNow = await page2.waitForFunction(() => { const c = window.chromaglassDebug().crash; const f = c.lastFatal(); return !!f && f.load === c.load && f.source === 'heartbeat'; }, null, { timeout: 30_000 }).then(() => true).catch(() => false);
    const goneWords = await titleIs(page2, STOPPED);
    check('while the GPU is gone the button says the plate stopped, not that it recovered', fatalNow && goneWords, `${fatalNow ? 'a heartbeat fatal on this load' : 'no heartbeat fatal on this load'}, button "${await titleOf(page2)}"`);

    // Try again, with the GPU answering again: the page goes, a device comes, frames are drawn.
    await givenBack(eng2);
    const then = await page2.evaluate(() => { const c = window.chromaglassDebug().crash; return [c.thisLoad().filter((e) => e.source === 'recovery').length, c.beats()]; });
    await page2.locator('[data-testid="gpu-retry"]').click();
    const pageGone = await page2.locator('[data-testid="gpu-stopped"]').waitFor({ state: 'detached', timeout: 15_000 }).then(() => true).catch(() => false);
    const plateBack = await page2.waitForFunction(([r, b]) => { const c = window.chromaglassDebug().crash; return c.thisLoad().filter((e) => e.source === 'recovery').length > r && c.beats() > b; }, then, { timeout: 150_000 }).then(() => true).catch(() => false);
    check('Try again takes the page away and the engine runs again', pageGone && plateBack, `${pageGone ? 'page gone' : 'page still up'}, ${plateBack ? 'a new device and the loop turning' : 'no new device or no turn of the loop in 150 s'}`);
    await paintedLine(page2, 'and the frame it then draws is painted', pageGone && plateBack);
    const backWords = await titleIs(page2, BACK, 10_000);
    check('and the button then says the plate stopped, then recovered', backWords, await titleOf(page2) ?? 'no words');
  } else if (mustDraw) {
    check('the plate draws on the second load', false, `no frame in ${drawWait / 1000} s`);
  } else {
    // No frame was ever drawn, so the other half can be read instead: whatever page this browser
    // gets, it is not the mid-show one, which is only for a plate that was drawing. Any of the
    // three pages is waited for, the mid-show one among them: waiting for the first-run page alone
    // and then counting mid-show pages could not fail, since the product shows one or the other
    // and a wrong mid-show page would only have skipped the line (the check-skeptic's pass).
    const anyPage = '[data-testid="needs-webgpu"], [data-testid="app-no-webgpu"], [data-testid="gpu-stopped"]';
    const anyUp = await page2.locator(anyPage).first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false);
    const firstRunUp = await page2.locator('[data-testid="needs-webgpu"], [data-testid="app-no-webgpu"]').count();
    const midShowUp = await page2.locator('[data-testid="gpu-stopped"]').count();
    const pageSays = anyUp ? await page2.locator(anyPage).first().innerText().catch(() => '') : '';
    if (anyUp) check('a browser that never drew gets the first-run page, not the mid-show one', firstRunUp > 0 && midShowUp === 0, `${firstRunUp} first-run, ${midShowUp} mid-show; the page up says "${says(pageSays)}"`);
    skip('a GPU that stays gone, its page, Try again', 'no frame was drawn here (run with PW_WEBGPU=1 PW_PRESENT=1, or on the Mac)');
  }

  // ── 7. The same on a phone (55-20) ───────────────────────────────
  // The chip and the page are the desk's own components, not a phone copy, so what a phone can
  // get wrong is room: a chip that does not wrap ran 20 px off a 360-wide screen once when its
  // words grew, and a page laid under the phone's controls would show two buttons nobody can
  // press. Both are measured on a 360 by 740 touch screen, the narrowest the phone checks use.
  const phoneContext = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, storageState: await context.storageState() });
  // The second page has said all it has to say, and a plate still drawing behind the phone's
  // halves the frames software WebGPU has to give (measured in a cloud session: with it open the
  // phone drew no frame in 45 s; with it closed, the phone's page came up and drew).
  await page2.close({ runBeforeUnload: false });
  const phone = await phoneContext.newPage();
  const engPhone = engineSide(phone);
  await phone.goto(URL_BASE, { waitUntil: 'load' });
  await phone.waitForFunction(() => !!window.chromaglassDebug?.()?.crash, null, { timeout: 30_000 });
  const within = (b) => !!b && b.x >= 0 && b.x + b.width <= 360 && b.y >= 0 && b.y + b.height <= 740;
  const box = (b) => (b ? `x ${Math.round(b.x)} to ${Math.round(b.x + b.width)}, y ${Math.round(b.y)} to ${Math.round(b.y + b.height)}` : 'not on the page');
  await write(phone, 'fatal', 'soak', 'a stop written by hand on the phone');
  await write(phone, 'info', 'recovery', 'a comeback written by hand on the phone');
  const phoneChip = phone.locator('[data-testid="crash-chip"]');
  // The stored log brings the earlier loads' stops with it, so the chip can be up on arrival with
  // the "stopped" words and turn a moment later, and it slides in over 0.15 s: its words are
  // waited for, then its entry, before either is read.
  await phone.waitForFunction(() => /^The plate stopped, then recovered/.test(document.querySelector('[data-testid="crash-chip"]')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {});
  await phone.waitForTimeout(300);
  const phoneChipWords = await chipOf(phone);
  const phoneChipBox = await phoneChip.boundingBox().catch(() => null);
  check('on a 360-wide phone the recovered chip is whole on the screen', phoneChipWords === 'The plate stopped, then recovered' && within(phoneChipBox), `"${phoneChipWords ?? 'not up'}", ${box(phoneChipBox)}`);

  await engPhone.ready(60_000).catch(() => false);
  if (await drew(phone, drawWait)) {
    await goneForGood(engPhone);
    const text = await stoppedPage(phone);
    const tryBox = await phone.locator('[data-testid="gpu-retry"]').boundingBox().catch(() => null);
    const reloadBox = await phone.locator('[data-testid="gpu-reload"]').boundingBox().catch(() => null);
    check('on the phone a GPU that stays gone ends on the same page', /The GPU stopped/.test(text ?? ''), says(text));
    check('its two buttons are on the screen and a finger tall', within(tryBox) && within(reloadBox) && tryBox.height >= 44 && reloadBox.height >= 44,
      `Try again ${box(tryBox)}; Reload ${box(reloadBox)}`);
    // A trial click goes through every step of a tap but the tap: it fails when something else
    // (the phone's controls, a sheet) would take the touch at the button's middle.
    const reach = (id) => phone.locator(`[data-testid="${id}"]`).click({ trial: true, timeout: 5000 }).then(() => true).catch(() => false);
    const tryReach = await reach('gpu-retry');
    const reloadReach = await reach('gpu-reload');
    check('and nothing lies over them', tryReach && reloadReach, `Try again ${tryReach ? 'takes the tap' : 'is covered'}, Reload ${reloadReach ? 'takes the tap' : 'is covered'}`);
    // Reload is the page's own reload: a new load, with the GPU as the browser now has it.
    const loadBefore = await phone.evaluate(() => window.chromaglassDebug().crash.load);
    await phone.locator('[data-testid="gpu-reload"]').tap().catch(() => {});
    const reloaded = await phone.waitForFunction((was) => { const l = window.chromaglassDebug?.()?.crash?.load; return l !== undefined && l !== was; }, loadBefore, { timeout: 30_000 }).then(() => true).catch(() => false);
    const runsAgain = reloaded && await drew(phone, drawWait);
    check('Reload starts the page again and the engine runs', reloaded && runsAgain && await phone.locator('[data-testid="gpu-stopped"]').count() === 0,
      `${reloaded ? 'a new load' : 'the same load'}, ${runsAgain ? 'the loop turning' : `no turn of the loop in ${drawWait / 1000} s`}`);
    await paintedLine(phone, 'and the frame the reloaded phone draws is painted', reloaded && runsAgain);
  } else if (mustDraw) {
    check('the plate draws on the phone', false, `no frame in ${drawWait / 1000} s`);
  } else {
    skip('the phone\'s mid-show page and its two buttons', 'no frame was drawn here (run with PW_WEBGPU=1 PW_PRESENT=1, or on the Mac)');
  }
  await phoneContext.close();

  // ── 8. The browser's GPU process crashes (54r-4d, 54r-4e) ────────
  /*
    Every loss above is a device destroyed in a browser whose GPU process is
    alive and well: the next ask is answered at once by the same adapter. A
    driver fault at a show is not that. The GPU process itself dies, the
    adapter goes with the device, the canvas's own surface goes too, and the
    asks land while Chrome is starting another. So here the process is really
    crashed, through the browser's own door for it (CDP
    `Browser.crashGpuProcess`; going to `chrome://gpucrash` under Playwright is
    refused and loses nothing, measured 2026-12-25).

    In a browser of its own, for two reasons. The crash takes the device of
    every page in the browser, and Chrome counts them: two within a short while
    and it refuses the page an adapter for two minutes (measured the same day:
    120.2 s), which would colour whatever ran next. One browser, one crash.

    The process ids are the control. Without them a crash that never happened
    would read as "no loss logged", and a loss from somewhere else as a pass.
    Under --worker this is the only line that walks the worker's own loss path
    against a dead process, and it is the line that found what that path lacked.

    What it found (2026-12-25, PLAN 54r-4g). The liquid was laid, the line was logged, three
    frames were drawn, and then the worker was given no animation frame again: watched for five
    minutes more, with its timers and its messages still answered. It is the browser's fault and
    not the engine's: a page with none of our code, a canvas transferred to a worker and cleared
    to a colour every frame, stops the same way 10 to 30 frames after the crash. Frames driven by
    a timer go on being drawn and never reach the screen, nor does a resize bring it back; a new
    canvas handed over does, at once. A device that is only destroyed (section 3) does not do it,
    and neither does a canvas the page draws itself. So after every loss the worker now asks the
    page for a new canvas and builds on that one (`canvasAsk` and `canvas` in
    src/engine/workerLane.ts), and the lines below hold it: the loop turning again, and the page
    painted. The first read of the count, before the loop was asked to turn three times more once
    the picture was back, passed on the frames drawn on the way down.
  */
  await browser.close();
  crashed = await launchChromium(chromium, { headless: true });
  const gpuPage = await (await crashed.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const engGpu = engineSide(gpuPage);
  await gpuPage.goto(URL_BASE, { waitUntil: 'load' });
  await gpuPage.waitForFunction(() => !!window.chromaglassDebug?.()?.crash, null, { timeout: 30_000 });
  await engGpu.ready(60_000).catch(() => false);
  if (await drew(gpuPage, drawWait)) {
    const cdp = await crashed.newBrowserCDPSession();
    const gpuPid = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'GPU')?.id ?? null;
    // Twice the first frame's time: on software WebGPU the liquid's way back from the GPU took 80 s
    // in the worker and over 120 s on the page (measured 2026-12-25), and the dark after the crash
    // 115 to 145 s. A Mac answers each in seconds, and a real failure there must not eat the
    // shard's own time, so it is given one minute and no more.
    const slow = process.platform === 'darwin' ? 60_000 : drawWait * 2;
    const kept = await engGpu.waitFor(() => (window.chromaglassDebug().ring?.()?.layers?.[0] ?? 0) >= 1, null, { timeout: slow, polling: 500 }).then(() => true).catch(() => false);
    const pidBefore = await gpuPid();
    const logOf = () => gpuPage.evaluate(() => window.chromaglassDebug().crash.thisLoad());
    const then = await logOf();
    const lossesThen = then.filter((e) => /device lost/.test(e.msg)).length, comebacksThen = then.filter((e) => e.source === 'recovery').length;
    // The canvas the plate is on when the process dies, to say below whether it was replaced.
    await gpuPage.evaluate(() => { window.__plateThen = document.getElementById('liquid-canvas'); });
    // Its promise is not waited on: the answer can go down with the process it was asked through.
    void cdp.send('Browser.crashGpuProcess').catch(() => {});
    const lost = await gpuPage.waitForFunction((n) => window.chromaglassDebug().crash.thisLoad().filter((e) => /device lost/.test(e.msg)).length > n, lossesThen, { timeout: 30_000 }).then(() => true).catch(() => false);
    // The comeback's line is written before the new device has drawn anything.
    const wordsIn = await gpuPage.waitForFunction((n) => window.chromaglassDebug().crash.thisLoad().filter((e) => e.source === 'recovery').length > n, comebacksThen, { timeout: 150_000, polling: 500 }).then(() => true).catch(() => false);
    let pidAfter = await gpuPid().catch(() => null);
    for (let i = 0; i < 20 && (pidAfter === null || pidAfter === pidBefore); i++) { await gpuPage.waitForTimeout(500); pidAfter = await gpuPid().catch(() => null); }
    const log = await logOf();
    check('the browser\'s GPU process is really crashed, and another started', pidBefore !== null && pidAfter !== null && pidAfter !== pidBefore, `process ${pidBefore}, then ${pidAfter}`);
    check('a crashed GPU process is logged as a lost device', lost, log.find((e) => /device lost/.test(e.msg))?.msg?.slice(0, 120) ?? 'no loss line in 30 s');
    const words = log.filter((e) => e.source === 'recovery').at(-1)?.msg ?? '';
    const { opened: openedOn } = await darkChecks(gpuPage, engGpu, 'a crashed GPU process', wordsIn ? slow : 5000);
    // Then the loop is asked to turn three times more, and the count starts three seconds after the
    // first finished picture (the end of the dark), for a reason on either side. Started from the
    // comeback's line, as it was first, it ran while the new device was still making its pipelines:
    // in a cloud session that took two of its four minutes, a frame there takes about 43 s, and the
    // third turn came 9 s after the wait had ended, on a plate that went on to draw seven frames in
    // the five minutes it was watched (measured on the page, 2026-12-25). Started at the picture
    // itself, a Mac would pass it on the 10 to 30 frames a browser still gives a worker before it
    // stops (54r-4g, above) on the canvas it had: half a second's worth at its rate, so three seconds outlasts them.
    await gpuPage.waitForTimeout(3000);
    const beatsThen = await gpuPage.evaluate(() => window.chromaglassDebug().crash.beats());
    const back = wordsIn && await gpuPage.waitForFunction((b) => window.chromaglassDebug().crash.beats() >= b + 3, beatsThen, { timeout: slow, polling: 500 }).then(() => true).catch(() => false);
    const swapped = await gpuPage.evaluate(() => document.getElementById('liquid-canvas') !== window.__plateThen).catch(() => null);
    check('and the plate comes back from it with its liquid, taken by the new solver', kept && back && openedOn && /with its liquid/.test(words),
      `${words || 'no recovery line in 150 s'}${kept ? '' : '; no liquid had been kept'}${back || !wordsIn ? '' : `; the loop did not turn again${engGpu.worker ? ` (54r-4g: a worker's canvas gets no more frames after the crash, and the page ${swapped ? 'did give it a new one' : 'never gave it a new one'})` : ''}`}${openedOn ? '' : '; the new solver did not open on the liquid'}`);
    if (engGpu.worker) check('on a new canvas the page gave the engine for it (54r-4g)', swapped === true, swapped === null ? 'not read' : swapped ? '' : 'the element is the one from before the crash');
    check('without the "GPU stopped" page', back && await gpuPage.locator('[data-testid="gpu-stopped"]').count() === 0, back ? '' : 'not read: the plate did not come back');
    await paintedLine(gpuPage, 'and the frame it then draws is painted, after the crash', back);
    // The canvas that replaced the one the worker lost is a new element (54r-4g), with none of the old one's listeners,
    // so a plate can come back and take no hand. A press is held on it and read where the engine is. On the page the
    // element is the same one and this is the control. Off the middle, clear of the desk's own bars.
    const box = back ? await gpuPage.locator('#liquid-canvas').boundingBox() : null;
    let pressed = false;
    if (box) {
      await gpuPage.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
      await gpuPage.mouse.down();
      pressed = await engGpu.waitFor(() => window.chromaglassDebug().pointer?.()?.down === true, null, { timeout: slow, polling: 300 }).then(() => true).catch(() => false);
      await gpuPage.mouse.up();
    }
    check('and a press on it reaches the engine, after the crash', pressed, pressed ? '' : box ? 'the press never arrived' : 'not read: the plate did not come back');
  } else if (mustDraw) {
    check('the plate draws in the browser whose GPU process is crashed', false, `no frame in ${drawWait / 1000} s`);
  } else {
    skip('a crashed GPU process', 'no frame was drawn here (run with PW_WEBGPU=1 PW_PRESENT=1, or on the Mac)');
  }
} finally {
  await crashed?.close();
  await browser.close();
  stop();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
