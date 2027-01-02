#!/usr/bin/env node
/**
 * How long the plate's opening takes, one way against another, on a cold
 * shader cache (PLAN 14v-10).
 *
 *   npm run openingtime -- --cold --runs 3 --variants ",lanes=2,lanes=6"
 *
 * Not a check, but for one line: with `--bar` it judges the opening's count
 * (below, PLAN.md 46a) and sits in Measure's browser2 part: a count is the
 * same on software WebGPU (2026-12-25: 51 asked of WebGPU, the ledger's 51). It is the instrument
 * for choosing how the opening builds its pipelines, which `npm run startup`
 * cannot be: startup opens the show once as it ships (and once the old way,
 * as its control), on whatever the runner gives it that minute, and a cold
 * Mac's opening varies by seconds from one opening to the next (first step
 * 10.04 to 14.60 s over eight of CI's runs on 2026-10-28). Telling two ways
 * apart takes several openings of each, interleaved so a runner that slows
 * down slows both.
 *
 * What it found first (PR #540's run 40683027073, CI's Mac, three cold
 * openings of each): the intro held still to the end of the opening, and six
 * lanes once the render pipelines were done, each opened within the spread of
 * the opening as it ships (first step 13.47 to 14.77 s for all twelve). Six
 * lanes doubled every compile (median 0.69 s against 0.36) and built no
 * faster: the Mac's compiler, not the lanes, sets the pace. PLAN 14v-10 has
 * the numbers; the two flags were taken out again.
 *
 * Each variant is a query string added to the opening's address (any the
 * app reads, `lanes` in `gpu/prepare.ts` among them; empty is the opening as
 * it ships). Each opening gets its own browser, and on a Mac
 * the compiled-shader cache is emptied before it with `--cold` (and on CI),
 * the same emptying as `npm run startup`'s: it costs every app on the machine
 * one slow start, so on the owner's machine it is asked for, never assumed.
 * Without it a Mac times a warm opening, which compiles almost nothing.
 *
 * What it prints, per opening: when the device was given, when the opening's
 * builds began and ended, the first step, the longest wait for a frame from
 * load to two seconds past the first step, when the intro was held still,
 * and the slowest compiles from their own ask, with when each was asked.
 * Then, per variant, the median of each over its runs.
 */

import { spawn, execFileSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { engineQuery } from './frame.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
};
const RUNS = Number(arg('runs', '3'));
const BAR = process.argv.includes('--bar');
const VARIANTS = BAR ? [''] : arg('variants', ',lanes=2,lanes=6').split(',');
/*
  `--bar` (PLAN.md 46a): the one line this instrument judges, on the opening
  as it ships, and the only reason it is in a shard. The opening Classic waits
  for before its first step, counted, at most OPENING_MOST pipelines.

  Why a count and not the seconds. The seconds are what the owner feels, and
  they are printed on every run, but a cold Mac's opening varies by seconds
  from one opening to the next on the same commit (10.04 to 14.60 s over eight
  of CI's runs on 2026-10-28, above), so a bar in seconds on one CI opening
  would be a coin toss, and three openings would add a minute to a shard. The
  count does not vary, and the seconds follow it: 14v-10 measured that the
  Mac's compiler sets the pace (more lanes built no faster), so an opening is
  its compiles over three lanes, about 0.2 s each in all, plus Chromium's GPU
  start. The opening was forty-three shared pipelines and a look's own few
  when it was written (gpu/opening.ts); on the owner's Mac on 2026-11-08
  (main 06add19, `npm run startup` in the deploy's open shard) Classic waited
  for 65, built in 13.51 s, first step 15.48 s from load, and the looks waited
  for 65 to 85. OPENING_MOST is a fifth fewer than that 65: the fused kernels
  and the opening's own reach (docs/plan/46-quality-efficiency-hunt.md) are
  where they come from. The owner's to move, never the builder's.

  `--owed=count` excuses the line while main waits for more, and is red the
  day it passes with the id still listed (the convention of rungs-owed.mjs).
  The line was met on 2026-12-25 (53-12d-4), so its run line excuses nothing.
*/
const OPENING_MOST = 52;
const OWED = (process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? arg('owed', '')).split(',').filter(Boolean);
const COLD = process.argv.includes('--cold') || !!process.env.CI;
const PORT = port(4363);

function coldCache() {
  if (!COLD || process.platform !== 'darwin') return 'left as it was (--cold empties it)';
  let root;
  try { root = execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim(); } catch { return 'no DARWIN_USER_CACHE_DIR'; }
  const found = [];
  const walk = (dir, depth) => {
    let names = [];
    try { names = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of names) {
      if (!e.isDirectory()) continue;
      const p = join(dir, e.name);
      if (e.name === 'com.apple.metal') found.push(p);
      else if (depth < 3) walk(p, depth + 1);
    }
  };
  walk(root, 0);
  for (const p of found) rmSync(p, { recursive: true, force: true });
  return `emptied ${found.length}`;
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await new Promise((r) => setTimeout(r, 2500));

/** Frames by when they ran, and the device's ask and gift, from the page's first moment. */
function instruments() {
  const frames = [];
  window.__otFrames = frames;
  const tick = (t) => { frames.push(t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const gpu = navigator.gpu;
  if (gpu?.requestAdapter) {
    const ra = gpu.requestAdapter.bind(gpu);
    gpu.requestAdapter = async (...a) => {
      const adapter = await ra(...a);
      if (adapter) {
        const rd = adapter.requestDevice.bind(adapter);
        adapter.requestDevice = async (...b) => {
          const d = await rd(...b);
          window.__otDevice = performance.now();
          // Every pipeline the page asks WebGPU for, by when: what a count
          // read from the app's own ledger could leave out (PLAN.md 46a).
          const pipes = (window.__otPipes ??= []);
          for (const m of ['createComputePipeline', 'createComputePipelineAsync', 'createRenderPipeline', 'createRenderPipelineAsync']) {
            const f = d[m]?.bind(d);
            if (f) d[m] = (...c) => {
              // Read in a try: a report that throws must not lose the ask, nor fail the app's kernel.
              let step = -1;
              try { step = window.chromaglassDebug?.()?.fluids?.[0]?.stepIndex ?? -1; } catch { /* before the first step */ }
              pipes.push([performance.now(), step, !m.endsWith('Async')]);
              return f(...c);
            };
          }
          return d;
        };
      }
      return adapter;
    };
  }
}

async function openOnce(variant) {
  const cache = coldCache();
  const browser = await launchChromium(chromium);
  try {
    const page = await browser.newPage({ viewport: { width: 1060, height: 700 } });
    await page.addInitScript(instruments);
    await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic${variant ? `&${variant}` : ''}${engineQuery()}`, { waitUntil: 'load' });
    return await page.evaluate(async (cacheSaid) => {
      const t0 = performance.now();
      const step = () => window.chromaglassDebug?.()?.fluids?.[0]?.stepIndex ?? -1;
      let first = null;
      // Kept as it is seen: on software WebGPU the device is lost every few
      // seconds, and with it, for a moment, the debug hooks that hold the log.
      let p = null, openings = [], onFrame = null;
      while (performance.now() - t0 < 90000) {
        const all = window.chromaglassDebug?.()?.pipelines?.()?.prepares?.filter((x) => x.stage === 'opening') ?? [];
        // The builds the app's own ledger saw on a frame (`PipelineCache.onFrame`), kept the same way.
        const led = window.chromaglassDebug?.()?.pipelines?.()?.ledger?.onFrame;
        if (led && led.length >= (onFrame?.length ?? 0)) onFrame = led.map((e) => [e.name, e.at]);
        if (all.length >= openings.length) openings = all.map((x) => ({ asked: x.asked, timedOut: x.timedOut }));
        p ??= all[0] ?? null;
        if (first === null && step() > 0) first = performance.now();
        if (first !== null && performance.now() > first + 2000) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      const until = (first ?? performance.now()) + 2000;
      const f = window.__otFrames.filter((t) => t <= until);
      let gap = 0, gapAt = 0;
      for (let i = 1; i < f.length; i++) if (f[i] - f[i - 1] > gap) { gap = f[i] - f[i - 1]; gapAt = f[i - 1]; }
      /*
        Which asks count. `first` is when this loop next looked, up to 50 ms
        after the step, and by then the list built behind the show has begun:
        five of the 76 counted on 25 December were that list's, asked for
        after the step the bar is about (PLAN.md 53-12d-4). What tells the two
        apart is not the clock but how they were asked. A build that holds a
        frame is asked for synchronously, so every one of those up to `first`
        counts, whenever the list behind began. One asked for with `Async`
        holds nothing once the plate is stepping, and counts only when it was
        asked for before any step had begun, which is the opening's own list,
        whole or split in two. (A cut at the list's own start was tried
        first: it trusted where in the step the app starts that list, and a
        list started at the top of the step would have hidden every build on
        the frame after it.)
      */
      const still = window.__cgIntro?.still ?? [];
      return {
        cache: cacheSaid,
        device: window.__otDevice ?? null,
        from: p ? p.at : null,
        to: p ? p.at + p.ms : null,
        first,
        gap, gapAt,
        still: still.map(([a, b]) => [a, b]),
        asked: p?.asked ?? 0,
        // Every 'opening' entry the ledger holds, not only the first, and
        // WebGPU's own count of pipelines asked for before the first step.
        ledger: openings.reduce((n, x) => n + (x.asked ?? 0), 0),
        created: first == null ? null : (window.__otPipes ?? []).filter(([t, st, sync]) => t <= first && (sync || st <= 0)).length,
        onStep: first == null ? null : (window.__otPipes ?? []).filter(([t, st, sync]) => t <= first && sync).length,
        capped: openings.some((x) => x.timedOut), useWait: p?.useWait ?? null,
        // By name, up to where the frames above are read to; null when the ledger was never seen.
        onFrame: onFrame ? onFrame.filter(([, at]) => at <= until).map(([name]) => name) : null,
        // Frames drawn past the first step: with none, "nothing built past it" would say nothing.
        after: first == null ? 0 : f.filter((t) => t > first).length,
        raw: (p?.raw ?? []).map(([k, at, c]) => [k, at, c]),
      };
    }, cache);
  } finally {
    await browser.close();
  }
}

const s = (ms) => (ms == null ? '—' : `${(ms / 1000).toFixed(2)} s`);
const median = (xs) => {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
};

const results = Object.fromEntries(VARIANTS.map((v) => [v, []]));
for (let run = 0; run < RUNS; run++) {
  for (const v of VARIANTS) {
    const r = await openOnce(v);
    results[v].push(r);
    const slow = r.raw.filter((x) => x[2] != null).sort((a, b) => b[2] - a[2]).slice(0, 5)
      .map(([k, at, c]) => `${k.replace(/^(fluid|plate)\//, '')} ${s(c)} from ${s(at)}`).join(', ');
    const compiles = r.raw.map((x) => x[2]).filter((x) => x != null);
    // The most compiles in flight at once, from their own asks to their compiles: what the lanes came to.
    const edges = r.raw.filter((x) => x[2] != null).flatMap(([, at, c]) => [[at, 1], [at + c, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let inFlight = 0, most = 0;
    for (const [, d] of edges) most = Math.max(most, inFlight += d);
    console.log(`run ${run + 1} [${v || 'as shipped'}] (cache ${r.cache}): device ${s(r.device)}; built ahead ${s(r.from)}–${s(r.to)} (${r.asked}, at most ${most} at once, median compile ${s(median(compiles))}, all told ${s(compiles.reduce((a, b) => a + b, 0))}); first step ${s(r.first)}; longest frame wait ${s(r.gap)} from ${s(r.gapAt)}; held still ${r.still.map(([a, b]) => `${s(a)}–${s(b)}`).join(', ') || 'never'}`);
    console.log(`    slowest: ${slow}; ${compiles.length} of ${r.ledger} compiled, first uses paid in ${s(r.useWait)}${r.capped ? "; CUT SHORT by the opening's own time cap" : ''}`);
  }
}
console.log('\nmedians over the runs:');
for (const v of VARIANTS) {
  const rs = results[v];
  const build = rs.map((r) => (r.to != null && r.from != null ? r.to - r.from : null));
  const afterDevice = rs.map((r) => (r.first != null && r.device != null ? r.first - r.device : null));
  console.log(`  ${(v || 'as shipped').padEnd(32)} first step ${s(median(rs.map((r) => r.first)))}, from the device ${s(median(afterDevice))}, building ${s(median(build))}, longest frame wait ${s(median(rs.map((r) => r.gap)))} (worst ${s(Math.max(...rs.map((r) => r.gap)))})`);
}
if (BAR) {
  const rs = results[''];
  const seen = rs.filter((r) => r.asked > 0 && r.first != null);
  let failed = 0;
  const line = (id, name, ok, detail) => {
    const owed = id && OWED.includes(id);
    const word = ok ? (owed ? 'FAIL' : 'ok  ') : owed ? 'owed' : 'FAIL';
    if (word === 'FAIL') failed++;
    console.log(`${word} ${name} — ${detail}${ok && owed ? ` (passes with '${id}' still in --owed: take it out)` : ''}`);
  };
  line(null, 'control: every opening was seen building ahead and stepping', seen.length === rs.length && rs.length > 0,
    `${seen.length} of ${rs.length} openings with a build list and a first step`);
  /*
    The count judged below is the greater of two, so it needs both alive. A
    counter that never got onto the device reads nought and would leave the
    ledger to pass alone, blind to every build on the frame; WebGPU has to
    have seen at least each compile the ledger timed. And an opening its cap
    cut in the middle of its compiles is short in both, so it cannot be judged.
  */
  const timed = (r) => r.raw.filter((x) => x[2] != null).length;
  line(null, 'control: WebGPU was watched, and every build in the list compiled', rs.length > 0 && rs.every((r) => timed(r) > 0 && r.created >= timed(r) && (!r.capped || timed(r) >= r.ledger)),
    rs.map((r) => `${r.created} asks seen for ${timed(r)} compiles of ${r.ledger} listed${r.capped ? ', the cap reached' : ''}`).join('; '));
  /*
    The count judged is WebGPU's own: every pipeline the page asked for before
    the first step, wherever it was asked (the ledger's opening entries, the
    boot, anything else). A build moved out of the ledger's list, or the
    opening split into two lists, counts the same here. The ledger's own sum
    is printed beside it.

    The opening gives up at thirty seconds (`PREPARE_TIMEOUT_MS`) whether or
    not its list is done, and a slow software GPU reaches that. The ledger
    keeps the whole list's length whatever was asked, so the greater of the
    two is judged. Measured on 25 December: the cap fell on the first uses,
    with all 51 of 51 compiled, and on `main` the same day with 71 of 71.
  */
  const created = Math.max(...rs.map((r) => Math.max(r.created ?? Infinity, r.ledger)));
  line('count', `Classic's opening asks WebGPU for at most ${OPENING_MOST} pipelines before its first step`, seen.length > 0 && created <= OPENING_MOST,
    `${created} (WebGPU was asked for ${Math.max(...rs.map((r) => r.created ?? Infinity))}, ${Math.max(...rs.map((r) => r.onStep ?? Infinity))} of them holding a frame; the ledger's opening lists ${Math.max(...rs.map((r) => r.ledger))}; first step ${s(median(rs.map((r) => r.first)))}, building ${s(median(rs.map((r) => (r.to != null && r.from != null ? r.to - r.from : null))))})`);
  /*
    And none of them on a frame. The count above is what the opening waits
    for; this is what it forgot to wait for and so compiled while a frame
    was being drawn, which is a held frame the audience sees. `npm run startup`
    reads the same ledger across every look, but only a real GPU can run it
    (the app loses a software device within seconds of its first step), so
    a build on Classic's own opening frames went unseen by every cloud run:
    on 2027-01-01 the Mac read `plate/beadRings` there, and had since
    2026-12-28. It was the first frame drawn before the first step, whose
    bead field had not yet been told the look wants drops and so drew the
    rings' mask, which a look of drops builds behind the show. Two seconds
    past the first step, as the frames above are read; a ledger never seen
    is a failure, not a pass, and so is an opening with no first step or
    with no frame drawn after it (a device lost at the first step draws
    nothing, so it builds nothing, and would read as clean).
  */
  const held = [...new Set(rs.flatMap((r) => r.onFrame ?? []))];
  line('frame', "Classic's opening builds no pipeline on a frame", rs.length > 0 && rs.every((r) => r.onFrame !== null && r.after > 0) && held.length === 0,
    rs.some((r) => r.onFrame === null) ? 'the ledger was never seen' : rs.some((r) => !(r.after > 0)) ? 'an opening drew no frame past its first step' : held.length ? `${held.length} built on a frame: ${held.join(', ')}` : `0 built on a frame in ${rs.length} opening${rs.length === 1 ? '' : 's'}, to two seconds past the first step (${Math.min(...rs.map((r) => r.after))} frames drawn past it)`);
  process.exit(failed ? 1 : 0);
}
process.exit(0);
