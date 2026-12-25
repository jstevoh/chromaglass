/**
 * Whether the governor's moves cost the plate a stutter (PLAN.md 14aa-3).
 * On a Mac (or any machine with a real GPU): the full app, governed, each
 * look for a few minutes, counting the frames that took two solver steps.
 *
 *   npm run stutter                       Poster, 1969, Classic and Neon Coral Reef, 180 s each
 *   npm run stutter -- --seconds 90 --looks poster-1969
 *   npm run stutter -- --stamps scratch/stamps.json
 *
 * At sixty steps a second a frame of two steps is the liquid stopping for a
 * refresh and then jumping to catch up. The owner's Mac on main at fd20c71
 * showed where they came from on Poster, 1969: the governor, holding thirty
 * steps at 7.6–8.7 ms of GPU a frame, went back to sixty, where a frame cost
 * 15.6–16 ms and one in five missed a refresh; it held there 8.5 to 16.8 s,
 * 82 to 192 two-step frames a climb. `npm run rungs` replays those costs
 * through the governor in node; this asks the real one on the real GPU.
 *
 * Read from `chromaglassDebug()`: the loop's count of live frames by the steps
 * they took (`solver().stepFrames`), once a second, and the governor's own
 * log of its moves (`governor.moveLog`), which says why each was made and,
 * for a climb, what it predicted the new state would cost.
 *
 * A frame of two steps is told apart by the interval before it: past 25 ms it
 * is a refresh missed and caught up, which is the governor's to prevent; on
 * time, it is the step count landing either side of a step's edge, which is
 * the step clock's (PLAN.md 14aa). The first Mac run of this on PR #474 (c29e9b6)
 * counted 595 on Poster, 1969 with the governor never moving and the GPU at
 * 10.1 ms a frame; this split is what says which of the two they were.
 *
 * Bars, for every look, after the opening (the first 10 s, where the
 * governor opens at sixty steps before it has measured anything):
 *   - missed refreshes caught up with two steps come singly: never more than
 *     two in any ten seconds. A lone miss (a collection pause, another
 *     program's GPU work) is caught up at sixty steps whatever a governor
 *     does, and the second Mac run on #474 (d94c1b1) had one in 170 s; what
 *     the governor answers for is a state that keeps missing, which on main
 *     was 8 to 13 a second for 16 s after a climb;
 *   - no on-time frame of two steps (needs the even step clock of 14aa);
 *   - no climb undone within 10 s: a climb to a state it then leaves is one
 *     whose cost it could have known.
 * On a loop that still counts steps from `Date.now()`, the second fails at
 * sixty steps whatever the governor does (14aa-2: 9.16 % of Poster's frames).
 *
 * `--stamps FILE` also records the screen (PLAN.md 46e-2): a minute of an empty
 * page's requestAnimationFrame stamps before the first look, then each look's
 * own stamps and once-a-second readings, as JSON. `npm run rungs --
 * --stamps=FILE` replays the governor on them, here or on any other machine,
 * so the refreshes its bars are held on can be a panel's and not made up. The
 * bars above are judged the same with or without it. The run is then in a
 * window, because headless Chromium keeps a clock of its own at 60 Hz whatever
 * the screen (16.6 ms on a 120 Hz panel, PLAN.md 47p-7c-2t-e), and a recording
 * of that clock would look like a perfect screen. The file is written as each
 * part is done, so a run stopped early keeps what it had; a screen that cannot
 * be read ends the run there, before any look has had its three minutes.
 *
 * Software WebGPU cannot answer this (a step costs it seconds): in a cloud
 * session the run is refused rather than passed.
 */
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readStamps, readingText } from './screenstamps.mjs';

/** Seconds of the empty page: long enough for a rate a tenth of a hertz off nominal to be a whole refresh out several times over. Above the run below, which awaits before the module has finished loading. */
export const SCREEN_S = 60;

if (path.basename(process.argv[1] ?? '') === 'stutter.mjs') {
  const PORT = port(4361);
  const arg = (name, dflt) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
  };
  const SECONDS = Number(arg('seconds', 180));
  const LOOKS = arg('looks', 'poster-1969,classic,neon-coral-reef').split(',');
  const OPENING_S = 10;
  const STAMPS = arg('stamps', null);
  if (STAMPS) mkdirSync(path.dirname(path.resolve(STAMPS)), { recursive: true });

  const chromium = await resolveChromium();
  if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }

  const { stop } = await startPreviewServer(PORT);

  const browser = await launchChromium(chromium, STAMPS ? { headless: false } : {});
  let failed = false;
  const verdict = (ok, what, detail) => {
    console.log(`  ${ok ? ' ok ' : 'FAIL'}  ${what} — ${detail}`);
    if (!ok) failed = true;
  };

  const record = { headed: true, screen: null, looks: {} };
  const keep = () => { if (STAMPS) writeFileSync(STAMPS, JSON.stringify(record)); };

  try {
    if (STAMPS) {
      record.screen = await recordScreen(browser);
      keep();
      const screen = readStamps(record.screen);
      verdict(screen !== null, 'the screen was read', `${SCREEN_S} s of an empty page in a window: ${readingText(screen)}`);
    }
    for (const look of failed ? [] : LOOKS) {
      const { first, gpu, noGpu, ticks, moves, ladder, stamps } = await measureLookFrames(browser, PORT, look, { seconds: SECONDS, captureRaf: STAMPS !== null });
      if (!first) { verdict(false, `${look}: the plate drew`, 'no frame in a minute'); continue; }
      if (noGpu) {
        console.error(`${look}: no hardware WebGPU here (${gpu?.label ?? 'none'}); this check needs a real GPU.`);
        failed = true;
        break;
      }
      record.looks[look] = { stamps, ticks, moves };
      keep();

      const last = ticks[ticks.length - 1];
      const opening = ticks.find((t) => t.at - first.at >= OPENING_S) ?? last;
      const total = last.frames.reduce((a, b) => a + b, 0) - first.frames.reduce((a, b) => a + b, 0);
      const twoAll = last.frames[2] + last.frames[3] - first.frames[2] - first.frames[3];
      const twoAfter = last.frames[2] + last.frames[3] - opening.frames[2] - opening.frames[3];
      const lateAfter = last.late - opening.late;
      const onTimeAfter = twoAfter - lateAfter;
      const climbs = moves.filter((m) => m.why === 'fast');
      const undone = climbs.filter((m) => {
        const next = moves.find((n) => n.at > m.at);
        return next !== undefined && next.at - m.at < 10;
      });
      const rel = (s) => (s - first.at).toFixed(1);
      console.log(`\n${look}: ${total} frames in ${(last.at - first.at).toFixed(0)} s, ${twoAll} of two steps or more (${twoAfter} after the opening: ${lateAfter} after a missed refresh, ${onTimeAfter} on time)`);
      console.log(`  ends on ${last.rung} at ${last.stepRate} steps/s; GPU ${last.workMs?.toFixed(1)} ms a frame, ${last.stepMs?.toFixed(1)} ms a step`);
      for (const m of moves) {
        console.log(`  ${rel(m.at)} s  ${m.why.padEnd(8)} → ${ladder[m.rung] ?? m.rung} at ${m.stepRate}/s  (GPU ${m.workMs.toFixed(1)} ms${m.predictedMs !== null ? `, predicted ${m.predictedMs.toFixed(1)}` : ''})`);
      }
      // Where the two-step frames fell, by ten-second stretch, so a burst can be laid against a move.
      const bursts = [];
      for (let i = 1; i < ticks.length; i++) {
        const n = ticks[i].frames[2] + ticks[i].frames[3] - ticks[i - 1].frames[2] - ticks[i - 1].frames[3];
        const late = ticks[i].late - ticks[i - 1].late;
        if (n > 0) bursts.push(`${rel(ticks[i].at)} s: ${n} (${late} late)`);
      }
      if (bursts.length) console.log(`  two-step frames by second: ${bursts.join(', ')}`);
      // The most caught-up misses in any ten seconds after the opening, from the once-a-second counts.
      let worst = 0;
      for (let i = ticks.indexOf(opening); i < ticks.length; i++) {
        const j = ticks.findIndex((t) => t.at >= ticks[i].at + 10);
        worst = Math.max(worst, (j < 0 ? last : ticks[j]).late - ticks[i].late);
      }
      verdict(worst <= 2, `${look}: missed refreshes caught up with two steps come singly, at most two in any 10 s (the governor's)`,
        `${lateAfter} in ${(last.at - opening.at).toFixed(0)} s, at most ${worst} in 10 s`);
      verdict(onTimeAfter === 0, `${look}: no on-time frame of two steps after the opening (the step clock's, PLAN.md 14aa)`,
        `${onTimeAfter} in ${(last.at - opening.at).toFixed(0)} s`);
      verdict(undone.length === 0, `${look}: no climb undone within 10 s`,
        undone.length ? undone.map((m) => `${rel(m.at)} s to ${ladder[m.rung]} at ${m.stepRate}/s`).join('; ') : `${climbs.length} climb(s), all kept`);
    }
  } finally {
    await browser.close();
    stop();
  }
  process.exit(failed ? 1 : 0);
}

/**
 * The screen's refreshes as an empty page is told them: one small square that
 * changes shade each frame, and nothing else. It changes because a page with
 * nothing new to show is one a browser or a variable-rate panel may let idle,
 * and the plate is never that; it is small so that what the stamps do is the
 * screen's doing and not the page's.
 */
export async function recordScreen(browser, seconds = SCREEN_S) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.setContent('<body style="margin:0;background:#000"><div id="d" style="width:8px;height:8px"></div>');
  const stamps = await page.evaluate((ms) => new Promise((done) => {
    const out = [], square = document.getElementById('d');
    const tick = (t) => {
      out.push(t);
      square.style.background = out.length % 2 ? '#111' : '#222';
      if (t - out[0] < ms) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
  }), seconds * 1000);
  await page.close();
  return stamps;
}

export async function resolveChromium() {
  for (const resolve of [() => 'playwright', () => 'playwright-core']) {
    try { const m = await import(resolve()); const c = m.chromium ?? m.default?.chromium; if (c) return c; } catch { /* try the next */ }
  }
  return null;
}

export async function startPreviewServer(PORT) {
  const held = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(PORT, '127.0.0.1');
  });
  if (held) { console.error(`port ${PORT} is already in use.`); process.exit(2); }

  const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], {
    detached: true, stdio: ['ignore', 'ignore', 'inherit'],
  });
  const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* already gone */ } };
  process.on('exit', stop);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
  await new Promise((r) => setTimeout(r, 2500));
  return { server, stop };
}

/**
 * Open one look in Chromium, wait for its first drawn frame and hardware
 * WebGPU, and sample `chromaglassDebug()` plus passive `requestAnimationFrame`
 * timestamps for `seconds` seconds (`npm run stutter`, `npm run smooth`).
 */
export async function measureLookFrames(browser, PORT, look, { seconds, beforeGoto, afterGoto, onOpened, beforeClose, captureRaf = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  if (captureRaf) {
    await page.addInitScript(() => {
      window.__cgRafStamps = [];
      const raf = window.requestAnimationFrame.bind(window);
      const tick = (t) => { window.__cgRafStamps.push(t); raf(tick); };
      raf(tick);
    });
  }
  if (beforeGoto) await beforeGoto(page);
  await page.goto(`http://localhost:${PORT}/?debug&tier=local&look=${encodeURIComponent(look)}`, { waitUntil: 'load' });
  if (afterGoto) await afterGoto(page);
  // The opening is counted from the first frame the loop draws, which is
  // when the governor starts its own clock.
  let first = null;
  for (let i = 0; i < 120 && !first; i++) {
    first = await page.evaluate(() => {
      const d = window.chromaglassDebug?.();
      const s = d?.solver?.();
      return s && s.stepFrames.some((n) => n > 0) ? { at: performance.now() / 1000, frames: s.stepFrames, late: s.lateStepFrames } : null;
    });
    if (!first) await page.waitForTimeout(500);
  }
  if (!first) { await page.close(); return { first: null, gpu: null, noGpu: false, ticks: [], moves: [], ladder: [], stamps: [], extra: null }; }

  const gpu = await page.evaluate(() => window.chromaglassDebug?.()?.webgpu ?? null);
  if (!gpu || gpu.fallback || /swiftshader/i.test(gpu.label ?? '')) {
    await page.close();
    return { first, gpu, noGpu: true, ticks: [], moves: [], ladder: [], stamps: [], extra: null };
  }

  if (onOpened) await onOpened(page, first);

  // Once a second: the counts so far, so the two-step frames can be placed in time.
  const ticks = [];
  const until = first.at + seconds;
  for (;;) {
    const t = await page.evaluate(() => {
      const d = window.chromaglassDebug();
      const s = d.solver();
      const g = d.governor;
      return {
        at: performance.now() / 1000, frames: s.stepFrames, late: s.lateStepFrames, stepRate: s.stepRate,
        rung: g ? `${g.rung.grid}²@${g.rung.dpr}` : '?',
        grid: g?.rung?.grid ?? null, dpr: g?.rung?.dpr ?? null,
        workMs: g?.workMs ?? null, stepMs: g?.stepMs ?? null, drawMs: g?.drawMs ?? null,
        refreshMs: d.drawGate?.refreshMs ?? null,
        moves: g?.moveLog?.length ?? null,
      };
    });
    ticks.push(t);
    if (t.at >= until) break;
    await page.waitForTimeout(1000);
  }
  const moves = await page.evaluate(() => (window.chromaglassDebug().governor?.moveLog ?? []).map((m) => ({ ...m })));
  const ladder = await page.evaluate(() => (window.chromaglassDebug().governor?.rungs ?? []).map((r) => `${r.grid}²@${r.dpr}`));
  const stamps = captureRaf ? await page.evaluate(() => window.__cgRafStamps ?? []) : [];
  const extra = beforeClose ? await beforeClose(page) : null;
  await page.close();
  return { first, gpu, noGpu: false, ticks, moves, ladder, stamps, extra };
}
