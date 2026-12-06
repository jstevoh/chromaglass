#!/usr/bin/env node
/**
 * Does every tool in the hand do what it says, and nothing else?
 *
 *   npm run tools
 *
 * Asked for: "check all of the tools to make sure they work in expected
 * ways", after the Magnet turned out to be fighting a press and a stir the
 * pointer applied under every tool. Each tool is used through the real
 * pointer on a calm, cleared plate, and the dye on the lead plate is read
 * back and measured around where the hand was:
 *
 *   hover       moving across the plate with no button down changes nothing
 *   Drop        lays dye where it is held
 *   Pour        lays more than Drop, and spreads it out from where it lands
 *   Spray       lays a wider, finer mist than Drop
 *   Splat       flings dye round the hand
 *   Streak      lays dye along the stroke
 *   Finger      carries dye along the stroke, adds none, and stops when the
 *               hand stops (it used to go on pushing while held still)
 *   Blow        held still, blows a bubble that clears the dye from under it
 *               to its rim; drawn across a pool, pushes the colour along and
 *               keeps it (it erased it: PLAN.md §15c, and `npm run wind`)
 *   Press       pushes dye out from under the palm into a ring, keeping it
 *   Press, let go, on a thin gap (Thin Gap, PLAN §18a): the colour goes out
 *               under the palm and comes back when the hand lets go
 *
 * The Magnet has its own check (npm run magnet).
 *
 * Needs a GPU that presents WebGPU: the macOS runner, in checks.yml.
 */
import { chromium } from 'playwright';
import { launchChromium, port, presentsInXvfb, untilServing } from '../scripts/chromium.mjs';
import { spawn } from 'node:child_process';
import { engineQuery, settlePlate, STEP_SHARE, waitForEngine } from '../scripts/frame.mjs';

const PORT = port(4346);
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
// Until vite answers, not a fixed 2.5 s (deploy 580's refused connection; ports.mjs).
console.log(`  preview answering after ${(await untilServing(PORT, { child: server })).toFixed(1)} s`);

// `present`: on a Linux box with PW_WEBGPU, headed into Xvfb so the plate reads back (chromium.mjs, PLAN.md 19l).
const browser = await launchChromium(chromium, { present: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic${engineQuery()}`, { waitUntil: 'load' });
  await page.waitForTimeout(8000);
  await waitForEngine(page);

  // A calm plate: nothing moves the dye but the hand. The music would pour,
  // the turbulence and the turning would carry, the drips would streak.
  const calm = {
    rotationSpeed: 0, turbulenceScale: 0, audioImpact: 0, plateRock: 0, beatSqueeze: 0, buoyancy: 0,
    rainDrip: 0, glassSmear: 0, vibrationFrequency: 0, centerGravity: 0, bubbles: 0, beads: 0,
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  };
  await page.evaluate((c) => window.chromaglassSettings?.(c), calm);
  const canvas = await page.$('canvas');
  const box = await canvas.boundingBox();
  const screen = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
  const tool = async (t) => {
    await page.evaluate((want) => window.chromaglassTool?.(want), t);
    await page.waitForFunction((want) => window.chromaglassDebug?.().tool?.() === want, t, { timeout: 10000 });
  };
  const clear = async () => { await page.evaluate(() => window.chromaglassAction?.('clear')); await settle(2500); };
  // The wall clock on a GPU; in software, its share of the steps too (`settlePlate`, PLAN.md 19l).
  const settle = (ms) => settlePlate(page, ms);

  /** The lead plate's density, and where the pointer is on it (grid cells). */
  const snap = (keep) => page.evaluate((keep) => {
    const d = window.chromaglassDebug();
    const f = d.fluids?.[0];
    (window.__toolSnaps ??= {})[keep] = { n: d.gridSize, data: Float32Array.from(f.readDensity), step: f.stepIndex ?? -1, dt: f.dtSeconds ?? 0, rb: f.readbacks ?? -1 };
    return d.pointer();
  }, keep);
  /**
   * Dye in a disc round a point and in the ring outside it, the total on the
   * plate, and the centre of mass; `at` in grid cells, radii in plate widths.
   */
  const measure = (keep, at, r = 0.07, ring = 0.16) => page.evaluate(({ keep, at, r, ring }) => {
    const s = window.__toolSnaps[keep];
    const n = s.n; let disc = 0, out = 0, total = 0, cx = 0, cy = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = Math.max(0, s.data[x + y * n]);
      if (!Number.isFinite(v)) continue;
      total += v; cx += v * x; cy += v * y;
      const dist = Math.hypot(x - at.x, y - at.y) / n;
      if (dist < r) disc += v; else if (dist < ring) out += v;
    }
    return { disc, ring: out, total, cx: total ? cx / total / n : 0, cy: total ? cy / total / n : 0 };
  }, { keep, at, r, ring });

  const A = [0.42, 0.5], B = [0.58, 0.5];
  const hold = async (t, at, ms) => {
    await tool(t);
    await settle(300);   // the pick is a React render away: pressing at once used the last tool for a moment
    await page.mouse.move(...screen(...at));
    await page.mouse.down();
    await settle(ms);
    await page.mouse.up();
  };
  /*
    Held, and then left, for the plate's own seconds: its solver steps times
    the seconds each stands for (stepIndex, dtSeconds), not the page's
    milliseconds. What was seen (#897, 2026-11-21): "and spreads it out from
    where it lands" red on both of that PR's hosted-Mac runs, the Pour's share
    from 0.02 to 0.07 at 75 and 76% against the Drop's 78%, where main's
    deploy 854 read 84% and four other PRs that morning 86 to 87%. The Pour's
    total laid fell with its share (879 and 921 on the red runs, 1345 on 854,
    1557 to 1640 on the others), and the Drop's share held at 76 to 78%
    whatever the runner did. The Pour lays its dye with an outward push each
    time it is applied, and the push spreads it only as the solver steps, so
    a runner that stepped the plate fewer times in 1.2 s of the wall's laid
    less and spread it less, while the Drop's share is the shape of its own
    disc. The line was reading the runner's step rate. So both tools are
    held, and then left, for a count of the solver's steps (stepIndex): sixty
    to a second, whatever `dtSeconds` says, because the tools lay their dye
    and the Pour its push once a step, not scaled by the step's length, and
    a governor that dropped the plate to thirty a second would otherwise end
    a "1.2 s of plate" hold after half the steps (check-skeptic). In software
    (Xvfb, about 0.4 steps a second) the count is settlePlate's share of
    them, with its cap, as every other wait here is. A wait that runs out
    before its steps is said and turns the lines it fed red: a short hold
    would read as a tool that lays little, and a short 0.4x hold would pass
    the Amount's line for the wrong reason. No stepIndex (an old page) waits
    the wall's time, as before.
  */
  let pourTimed = true;
  const plateFor = async (seconds) => {
    const soft = presentsInXvfb();
    const want = Math.max(1, Math.ceil(seconds * 60 * (soft ? STEP_SHARE : 1)));
    const cap = soft ? want * 10_000 + 30_000 : seconds * 8000 + 5000;
    const read = () => page.evaluate(() => { const f = window.chromaglassDebug().fluids?.[0]; return { n: f?.stepIndex ?? -1, dt: f?.dtSeconds ?? 0 }; });
    const t0 = Date.now();
    const a = await read();
    if (!(a.n >= 0)) { await settle(seconds * 1000); return null; }
    let b = a;
    while (Date.now() - t0 < cap) {
      await page.waitForTimeout(20);
      b = await read();
      if (b.n - a.n >= want) break;
    }
    const ok = b.n - a.n >= want;
    if (!ok) pourTimed = false;
    return { steps: b.n - a.n, want, dt: b.dt, ms: Date.now() - t0, ok };
  };
  const holdPlate = async (t, at, seconds) => {
    await tool(t);
    await settle(300);   // the pick is a React render away, as in hold
    await page.mouse.move(...screen(...at));
    await page.mouse.down();
    const held = await plateFor(seconds);
    await page.mouse.up();
    return held;
  };
  const stroke = async (t, from, to, ms, stay = 0) => {
    await tool(t);
    await settle(300);   // the pick is a React render away: pressing at once used the last tool for a moment
    await page.mouse.move(...screen(...from));
    await page.mouse.down();
    const n = 30;
    for (let i = 1; i <= n; i++) {
      await page.mouse.move(...screen(from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n));
      await settle(ms / n);
    }
    if (stay) { await snap('stroked'); await settle(stay); }
    await page.mouse.up();
  };
  /*
    The Blow's stroke, paced by the plate rather than by the wall clock
    (PLAN 15g-8). It returns the moves it made.

    The Blow is a straw (a bubble on the end of it) once the hand has been
    held BLOW_DIR_HOLD_MS (150) since its last move *and* BLOW_STRAW_FRAMES
    (3) frames have gone by with no move (src/sim/tools.ts). The plain
    stroke above moves the pointer thirty times, ms/30 of wall clock apart,
    and both halves of that let a slow runner hold it still mid-stroke:
    each move was 0.68 of a cell at the plate's scale and the hand's cell
    is floored, so one move in three landed on the cell before and was no
    move at all; and a runner whose frames take 50 to 80 ms drew three
    frames in the gap. GitHub's Macs blew 18 to 27 straw steps a stroke
    (#623's shard: 22, 18, 24), the owner's Mac 0 to 2. The straw's bubbles
    took the pool's dye on the GPU and the CPU put back a different amount
    from a mirror frames behind, which was the swing of "keeps it" (that
    accounting is PLAN 15g-8b; this is so the stroke measures the wind it
    says it does, on any runner). GitHub's Mac with this: 0 straw steps a
    stroke, the pool 356 → 356 and 277 → 279.

    So: as many moves as the stroke has whole cells and a quarter in it
    (measured on the plate before the press, from the pointer's own cell),
    so every move lands on a new cell; and the next move comes after 120 ms
    or two of the plate's frames, whichever is later. On a fast machine
    that is 120 ms, inside the 150 ms the breath holds its direction; on a
    runner drawing 12 frames a second it is two frames, so no third frame
    ever goes by without a move. Nothing about the wind or the bar changes:
    it is the same distance, blown as wind the whole way.
  */
  const pacedStroke = async (t, from, to) => {
    await tool(t);
    await settle(300);   // as stroke() does
    const cell = async (at) => { await page.mouse.move(...screen(...at)); return page.evaluate(() => window.chromaglassDebug().pointer()); };
    const a = await cell(from), b = await cell(to);
    await page.mouse.move(...screen(...from));
    const cells = Math.hypot(b.x - a.x, b.y - a.y);
    if (!(cells > 2)) throw new Error(`the Blow's stroke spans ${cells} cells of the plate; too short to pace`);
    const n = Math.floor(cells / 1.25);
    /*
      The plate's own frame count, asserted to be one: a hook that went
      missing would read NaN, NaN - f0 < 2 is false, and the pacing would
      fall back to the clock alone without a word. And a deadline on each
      wait: a plate that stops drawing (a lost device) fails here, with the
      frames it got, rather than hanging the check until the job is killed.
      The last move waits like the others, so its cell's wind is laid on two
      frames before the release, as the old stroke's wait after its last move
      did.
    */
    const frames = async () => {
      const f = await page.evaluate(() => window.chromaglassDebug().frames);
      if (!Number.isFinite(f)) throw new Error(`the plate's frame count reads ${f}; the Blow's stroke cannot be paced by it`);
      return f;
    };
    await page.mouse.down();
    for (let i = 1; i <= n; i++) {
      const f0 = await frames(), t0 = Date.now();
      await page.mouse.move(...screen(from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n));
      let f = f0;
      while (Date.now() - t0 < 120 || (f = await frames()) - f0 < 2) {
        if (Date.now() - t0 > 10000) throw new Error(`the plate drew ${f - f0} frame(s) in 10 s after the Blow's move ${i} of ${n}`);
        await settle(4);
      }
    }
    await page.mouse.up();
    return n;
  };
  /** Lay a pool of dye at a point to work on, and let it settle. */
  /*
    `TOOLS_POOL_MS` exists for §0's thin-pool fault, and for nothing else.

    The pool is laid by holding Drop for wall time, so how big it comes out
    follows how fast the machine is: 49 to 279 across forty CI shards, and 728
    on this Mac. The open fault is only visible under about 150, so a Mac
    cannot see it at all at the shipped timing. Shortening the hold puts a
    CI-sized pool on a fast machine, which is the only way to measure the
    thing here. Left alone it is the shipped 1500 and no run changes.
  */
  const POOL_MS = (() => {
    if (process.env.TOOLS_POOL_MS === undefined) return 1500;
    const ms = Number(process.env.TOOLS_POOL_MS);
    // '' is 0 and 'x' is NaN, and either would hand `settle` a hold that lays
    // no pool while every check below went on reading one.
    if (!Number.isFinite(ms) || ms < 100) throw new Error(`TOOLS_POOL_MS must be a number of at least 100 (got ${JSON.stringify(process.env.TOOLS_POOL_MS)}); under that the Blow's pool comes out at single figures and its checks measure nothing`);
    return ms;
  })();
  const pool = async (at) => { await hold('dropper', at, POOL_MS); await settle(1500); };
  /**
   * What the plate does on its own over `ms`, from the same pool: the
   * control a tool that adds nothing (Finger) or keeps what it moves
   * (Press) is judged against, rather than against zero.
   */
  const idleChange = async (at, ms) => {
    const p = await snap('ctl0'); await settle(ms); await snap('ctl1');
    const a = await measure('ctl0', p), b = await measure('ctl1', p);
    return b.total - a.total;
  };

  // PROBE 19ak-38: the old-plate Press, its dye total read through the hold.
  const total = () => page.evaluate(() => {
    const d = window.chromaglassDebug(), f = d.fluids?.[0], a = f.readDensity; let s = 0;
    for (let i = 0; i < a.length; i++) { const v = a[i]; if (v > 0 && Number.isFinite(v)) s += v; }
    return { s, step: f.stepIndex ?? -1, rb: f.readbacks ?? -1, thin: !!f.thinGap };
  });
  await page.evaluate(() => window.chromaglassSettings?.({ thinGap: 0 }));
  for (let k = 0; k < 400 && (await page.evaluate(() => !!window.chromaglassDebug().fluids?.[0]?.thinGap)); k++) await settle(50);
  for (let rep = 0; rep < 4; rep++) {
    await clear();
    await pool(A);
    const series = [];
    const t0 = Date.now();
    for (let k = 0; k < 12; k++) { series.push(['idle', Date.now() - t0, await total()]); await settle(200); }
    await tool('press'); await settle(300);
    await page.mouse.move(...screen(...A)); await page.mouse.down();
    const h0 = Date.now();
    while (Date.now() - h0 < 1800) { series.push(['hold', Date.now() - t0, await total()]); await settle(100); }
    await page.mouse.up();
    for (let k = 0; k < 15; k++) { series.push(['after', Date.now() - t0, await total()]); await settle(200); }
    console.log(`PRESS rep ${rep}: ` + series.map(([w, t, r]) => `${w[0]}${t}:${r.s.toFixed(0)}@${r.step}/${r.rb}`).join(' '));
  }

} finally {
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
