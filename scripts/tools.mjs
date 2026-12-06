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
import { launchChromium, port, presentsInXvfb, untilServing } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { engineQuery, settlePlate, STEP_SHARE, waitForEngine } from './frame.mjs';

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

  // ── Hover ────────────────────────────────────────────────────────
  await clear();
  await pool(A);
  await settle(3000);   // past the pool's own settling, as for the Finger below
  await snap('idleA');
  await settle(2000);
  await snap('idle0');
  await settle(2000);
  const at = await (async () => { await page.mouse.move(...screen(...A)); return page.evaluate(() => window.chromaglassDebug().pointer()); })();
  await snap('idle1');
  // The same two seconds with the pointer swept back and forth over the pool, no button.
  for (let i = 0; i < 40; i++) { await page.mouse.move(...screen(A[0] + 0.06 * Math.sin(i / 3), A[1] + 0.04 * Math.cos(i / 4))); await settle(50); }
  await snap('hover');
  /*
    Judged per solver step, against the larger of two windows left alone
    before it.

    It was judged against the one two seconds before, as a total, and went
    red once in 75 runs (deploy 36270301147, a commit that changed only
    PLAN.md): 192 → 174 hovering against 195 → 192 left alone. Across those
    75 runs the hover window lost more than the window before it in 56, which
    a pointer that does nothing should not do half the time, let alone three
    quarters. Two reasons, neither the hand: the sweep's forty moves take
    longer than their forty fifty-millisecond waits (every move is a round
    trip to the browser), so the hover window is the longer one; and a single
    two-second window of a settling pool is a noisy control (the idle change
    ranged from 3 to over 20 in those runs), and the allowance is twice it,
    so a quiet one shrank the bar under an ordinary hover. So each window is
    counted in the solver steps it spanned (stepIndex, read with the dye),
    and the plate's own rate is the larger of two windows before.

    Not after. A window after the hover was the first version's second
    control, and the check-skeptic review saw what that does: if the hover
    does stir the pool, the stir goes on settling after it, the after window
    loses more, and the allowance grows with the very fault it is judging.
    It is still read and printed, so a stir that lingers is seen.
  */
  await settle(2000);
  await snap('idle2');
  const iA = await measure('idleA', at), i0 = await measure('idle0', at), i1 = await measure('idle1', at), hv = await measure('hover', at), i2 = await measure('idle2', at);
  const stepsAt = await page.evaluate(() => ['idleA', 'idle0', 'idle1', 'hover', 'idle2'].map(k => window.__toolSnaps[k].step));
  const span = (a, b) => stepsAt[b] - stepsAt[a];
  const stepsOk = stepsAt.every(n => n >= 0) && [0, 1, 2, 3].every(k => span(k, k + 1) > 0);
  const idleRate = Math.max(Math.abs(i0.disc - iA.disc) / Math.max(1, span(0, 1)), Math.abs(i1.disc - i0.disc) / Math.max(1, span(1, 2)));
  const hoverMove = Math.abs(hv.disc - i1.disc), idleMove = idleRate * span(2, 3);
  // A pool to hover over: with none (an empty plate, or readbacks of zeros)
  // nothing moves, hovering or not, and the check would pass on nothing.
  const pooled = i1.disc > 5;
  check('moving over the plate with no button down leaves it alone',
    stepsOk && pooled && hoverMove <= Math.max(2, 2 * idleMove) + 0.05 * i1.disc,
    !stepsOk ? `the plate did not step through every window (steps ${stepsAt.join(', ')})`
      : !pooled ? `no pool under the pointer to hover over (${i1.disc.toFixed(1)})`
        : `dye under the pointer ${i1.disc.toFixed(0)} → ${hv.disc.toFixed(0)} hovering over ${span(2, 3)} steps; left alone before ${iA.disc.toFixed(0)} → ${i0.disc.toFixed(0)} → ${i1.disc.toFixed(0)} over ${span(0, 1)} and ${span(1, 2)} steps (${(Math.abs(i0.disc - iA.disc) / Math.max(1, span(0, 1))).toFixed(3)} and ${(Math.abs(i1.disc - i0.disc) / Math.max(1, span(1, 2))).toFixed(3)} a step), ${idleMove.toFixed(1)} at the faster rate over the hover's steps; after, ${hv.disc.toFixed(0)} → ${i2.disc.toFixed(0)} over ${span(3, 4)}`);

  /*
    The plate left alone gains no colour (PLAN.md 18c-14). The app used to
    seed itself: three points orbiting a quarter to a third of the plate out
    laid dye and heat every frame, whatever the performer did, so a plate
    nobody touched grew colour (+26 then +18 over two idle windows on a
    plate reading 64, the Finger's section below found). A liquid on a glass
    plate gains no dye unless someone adds it: it spreads and it mixes, and
    that is all. So over the four seconds before the
    hover, a pooled plate with every hand off and the music silent may keep
    its colour or lose some, and gain at most 1% (the readback's own noise
    on a settled pool is well under that). Whole plate, not the disc: the
    orbits laid their dye a quarter of the plate out, far from the pool.
    Judged only when the plate stepped through both windows and has a pool,
    so a plate that never ran cannot pass it as "flat", and only when dye
    readbacks landed in both windows: the mirror it reads is refreshed by the
    async readback alone, and a stalled one reads flat whatever the plate did.
  */
  const rbAt = await page.evaluate(() => ['idleA', 'idle0', 'idle1'].map(k => window.__toolSnaps[k].rb));
  const rbOk = rbAt[1] > rbAt[0] && rbAt[2] > rbAt[1];
  check('a plate left alone gains no colour',
    stepsOk && rbOk && pooled && i1.total <= 1.01 * iA.total,
    !stepsOk ? `the plate did not step through every window (steps ${stepsAt.join(', ')})`
      : !rbOk ? `no dye readback landed in a window (readbacks ${rbAt.join(', ')})`
      : !pooled ? `no pool on the plate to watch (${i1.disc.toFixed(1)})`
        : `the plate's colour ${iA.total.toFixed(0)} → ${i0.total.toFixed(0)} → ${i1.total.toFixed(0)} over ${span(0, 2)} steps with nothing touching it (${((i1.total / Math.max(1e-6, iA.total) - 1) * 100).toFixed(1)}%)`);

  // ── The pouring tools ───────────────────────────────────────────
  const laid = {};
  const plateSaid = (w) => w ? `held ${w.steps} of ${w.want} steps (a step ${(1000 * w.dt).toFixed(1)} ms of plate) in ${(w.ms / 1000).toFixed(1)} s` : 'held by the wall clock (no stepIndex)';
  const timedSaid = () => pourTimed ? '' : '; a hold or its wait ran out before its steps';
  for (const t of ['dropper', 'pour', 'spray', 'splatter']) {
    await clear();
    await page.mouse.move(...screen(...A));
    const p = await snap(`${t}0`);
    const held = await holdPlate(t, A, 1.2);
    await plateFor(0.7);
    await snap(`${t}1`);
    const a = await measure(`${t}0`, p), b = await measure(`${t}1`, p);
    const an = await measure(`${t}0`, p, 0.02, 0.07), bn = await measure(`${t}1`, p, 0.02, 0.07);
    laid[t] = { disc: b.disc - a.disc, ring: b.ring - a.ring, total: b.total - a.total, near: bn.disc - an.disc, spread: bn.ring - an.ring };
    console.log(`     ${t.padEnd(8)} laid ${laid[t].total.toFixed(0)}: ${laid[t].disc.toFixed(0)} within 0.07 of the hand, ${laid[t].ring.toFixed(0)} from 0.07 to 0.16; ${plateSaid(held)}`);
  }
  check('Drop lays dye where it is held', pourTimed && laid.dropper.disc > 5 && laid.dropper.disc > 0.6 * laid.dropper.total,
    `${laid.dropper.disc.toFixed(0)} of ${laid.dropper.total.toFixed(0)} within 0.07`);
  check('Pour lays more than Drop', pourTimed && laid.pour.total > 10 && laid.pour.total > 1.3 * laid.dropper.total,
    `${laid.pour.total.toFixed(0)} against ${laid.dropper.total.toFixed(0)}`);
  // At the pour's own scale: its stream is about 0.03 of the plate across.
  const spreadOf = (l) => l.spread / Math.max(1e-6, l.near + l.spread);
  // Pour's "spreads it out from where it lands" stood here until PLAN.md
  // 19ak-21: the tools are held for wall time, so the share it compared
  // moved with the runner's frame rate (19ak-13), and it only ever flaked.
  console.log(`     Pour spread ${(100 * spreadOf(laid.pour)).toFixed(0)}% from 0.02 to 0.07, Drop's ${(100 * spreadOf(laid.dropper)).toFixed(0)}% (printed, not judged)${timedSaid()}`);
  check('Spray lays a wider mist than Drop', pourTimed && laid.spray.total > 5 && laid.spray.ring / laid.spray.total > laid.dropper.ring / Math.max(1e-6, laid.dropper.total),
    `${(100 * laid.spray.ring / Math.max(1e-6, laid.spray.total)).toFixed(0)}% beyond 0.07`);
  check('Splat flings dye round the hand', pourTimed && laid.splatter.total > 5 && laid.splatter.disc + laid.splatter.ring > 0.7 * laid.splatter.total,
    `${laid.splatter.total.toFixed(0)} laid, ${(100 * (laid.splatter.disc + laid.splatter.ring) / Math.max(1e-6, laid.splatter.total)).toFixed(0)}% within 0.16`);

  // ── The Amount ──────────────────────────────────────────────────
  // A mouse can say where and for how long, not how much; each tool's Amount
  // says how much. Turned down, the same hold of the dropper lays less dye.
  // Down rather than up: the middle of a drop reaches the plate's density
  // ceiling, so more is not all measurable as more, and less always is.
  {
    await clear();
    await page.evaluate(() => window.chromaglassToolAmount?.('dropper', 0.4));
    await page.mouse.move(...screen(...A));
    const p = await snap('amt0');
    // In the plate's seconds, as the 1x hold it is judged against was.
    await holdPlate('dropper', A, 1.2);
    await plateFor(0.7);
    await snap('amt1');
    const a = await measure('amt0', p), b = await measure('amt1', p);
    await page.evaluate(() => window.chromaglassToolAmount?.('dropper', 1));
    const less = b.total - a.total;
    check("a tool's Amount sets how much it does — the dropper at 0.4x lays less dye", pourTimed && less > 0 && less < 0.7 * laid.dropper.total,
      `${less.toFixed(0)} against ${laid.dropper.total.toFixed(0)} at 1x`);
  }

  // ── Streak ──────────────────────────────────────────────────────
  await clear();
  await page.mouse.move(...screen(...A));
  const s0 = await snap('streak0');
  await stroke('streak', A, B, 1200);
  await settle(700);
  await snap('streak1');
  const pB = await (async () => { await page.mouse.move(...screen(...B)); return page.evaluate(() => window.chromaglassDebug().pointer()); })();
  const mid = { x: (s0.x + pB.x) / 2, y: (s0.y + pB.y) / 2 };
  const st0 = await measure('streak0', mid, 0.1), st1 = await measure('streak1', mid, 0.1);
  check('Streak lays dye along the stroke', st1.disc - st0.disc > 5 && st1.disc - st0.disc > 0.5 * (st1.total - st0.total),
    `${(st1.disc - st0.disc).toFixed(0)} of ${(st1.total - st0.total).toFixed(0)} within 0.1 of the stroke's middle`);

  // ── Finger ──────────────────────────────────────────────────────
  /*
    Nothing lays dye but the hand. The plate used to seed itself: three
    points orbiting a quarter to a third of the plate out laid dye and heat
    every frame, whatever the performer did (PLAN.md 18c-14, removed). This
    section switched that off through a debug hook, because it is what made
    `adds none` fail on commits that never touched the Finger: with the
    seeder on and *nothing dropped at all*, the plate read 64 and gained +26
    then +18 over the two idle windows, so "the plate left alone" was the
    seeder's rate, not the pool's behaviour. The hook is gone with the
    seeder, and the idle windows measure the pool as they did with it off.

    The 2026-09-27 finding this item carried — the Finger adding +11 to +21
    on pools under 150 across 40 shards — was read through those seeded
    windows, so it is withdrawn rather than confirmed: at that size the
    seeder alone laid about as much as the Drop does.
  */
  await clear();
  await pool(A);
  // Past the pool's own settling, so the plate left alone and the plate
  // stroked are the same plate at the same stage.
  await settle(3000);
  const fIdle = await idleChange(A, 3800);
  const f0p = await snap('finger0');
  await stroke('finger', A, B, 1500, 1500);
  await settle(700);
  await snap('finger1');
  const fa = await measure('finger0', f0p), fs = await measure('stroked', f0p), fb = await measure('finger1', f0p);
  /*
    And the plate left alone again after the stroke. What the plate does on
    its own after a pool is laid swings from +29 to +139 between runs, and
    one window before the stroke is a single reading of that: a stroke that
    moved 576 -> 766 against +49 failed by one unit (main's #146 deploy) on
    runs where the same code passed. Bracketed, the slack spans what the
    plate did alone before and after; a Finger that makes dye still has to
    beat both.
  */
  const fIdleAfter = await idleChange(A, 3800);
  const moved = Math.hypot(fs.cx - fa.cx, fs.cy - fa.cy);
  const drift = Math.hypot(fb.cx - fs.cx, fb.cy - fs.cy);
  // Toward B on the plate: B's grid point less A's.
  const dirB = { x: pB.x - f0p.x, y: pB.y - f0p.y };
  const along = ((fs.cx - fa.cx) * dirB.x + (fs.cy - fa.cy) * dirB.y) / Math.max(1e-6, Math.hypot(dirB.x, dirB.y));
  check('Finger carries the dye along the stroke', along > 0.005,
    `centre of mass moved ${(along * 100).toFixed(1)}% of the plate toward where the stroke went`);
  // Bracketed by what the plate did alone before and after: a stroke that
  // neither creates nor destroys dye must fall within the plate's natural
  // idle drift bracket (spanning fIdle, fIdleAfter and 0) plus `fSlack` below.
  /*
    Gains only, and in proportion to the pool.

    One-sided because the fault is dye *arriving* from something the check does
    not control — which is what the seeder was doing, and what would make `adds
    none` pass a Finger that creates dye. A window that loses dye only narrows
    the bracket downward and cannot excuse a hand; the Press's guard
    (`own(on) <= 1.01`) is gains-only for the same reason, and the Mac's after
    window reads −1, so the negative side is live and would be charged for
    nothing.

    2% of the pool, and 1 more. This was 5% floored at 5, held loose until
    the shards had measured the quantity with the seeder off, because no run
    had and a bar resting on unmeasured variance is the flake this repo keeps
    relearning. They have now (PR #449, 2026-10-24): 48 trials of
    TOOLS_FINGER_TRIALS on four Mac runners, pools of 39 to 357, and the
    plate left alone gained at most +0.74 (on 357) — at most 0.26% of its
    pool, and +0.02 on every pool under 80. The six shard runs before them
    and the five beside them read +0.72 at most; the owner's Mac reads +1 on
    611. The tightest of all 48 sits at a tenth of this bar (+0.54 on 209,
    against 5.2), so it is ten times the noise, and on a 357 pool it is 8.1
    where it was 17.9. The 1 keeps a thin pool's bar off zero, where a
    reading of +0.02 is rounding.
  */
  const fQuietBar = 0.02 * fa.total + 1;
  const fQuiet = Math.max(fIdle, fIdleAfter) <= fQuietBar;
  // A pool, or there is nothing to judge: an empty plate reads 0 → 0 and every
  // bound below is 0, so `adds none` would pass on nothing (check-skeptic).
  const fPooled = fa.total > 5;
  const fMinIdle = Math.min(0, fIdle, fIdleAfter);
  const fMaxIdle = Math.max(0, fIdle, fIdleAfter);
  /*
    How far past the plate's own bracket the stroke may land: 2% of the pool,
    and 1 more. It was 15% and 5 more, set when the windows were the seeder's
    +35 and had to be that wide; with the seeder off it granted ±59 on a pool
    of 357 against a hand that measured under a unit, so it passed a Finger
    that created a sixth of the pool. Measured on the shards (PR #449): 48
    trials, pools 39 to 357, the stroke's Δ landed at most 0.48 outside the
    bracket, 0.17% of its pool, and 0.05 at most on pools under 80. The
    nearest of them to this bar is a sixteenth of it. On a 357 pool it is
    ±8.1, seven times sharper. What fails is a Δ beyond the plate's own
    bracket by more than 2% of the pool and 1: on a quiet plate a Finger
    that makes 3% of a pool over 100 fails, and on a pool under 50 two units
    do. The bracket itself may widen by as much as `quiet` lets the plate
    gain alone, so the worst case it can pass is 4% and 2.
  */
  const fSlack = 0.02 * fa.total + 1;
  const fDelta = fb.total - fa.total;
  check('and adds none', fPooled && fQuiet && fDelta >= fMinIdle - fSlack && fDelta <= fMaxIdle + fSlack,
    `${!fPooled ? `no pool to judge (${fa.total.toFixed(1)}); ` : !fQuiet ? 'the plate was not quiet, so nothing below is the hand; ' : ''}${fa.total.toFixed(0)} → ${fb.total.toFixed(0)} (Δ ${fDelta >= 0 ? '+' : ''}${fDelta.toFixed(2)}), bracketed within [${fMinIdle >= 0 ? '+' : ''}${fMinIdle.toFixed(2)}, ${fMaxIdle >= 0 ? '+' : ''}${fMaxIdle.toFixed(2)}] ± ${fSlack.toFixed(1)} from ${fIdle >= 0 ? '+' : ''}${fIdle.toFixed(2)} before and ${fIdleAfter >= 0 ? '+' : ''}${fIdleAfter.toFixed(2)} after`);
  check('and stops when the hand stops', drift < Math.max(0.003, 0.5 * moved),
    `${(moved * 100).toFixed(1)}% moved during the stroke, ${(drift * 100).toFixed(1)}% while held still after it`);
  /*
    With the seeder off nothing lays dye but the hand, so the idle windows
    must be about nothing. A plate still gaining is still being painted by
    something the check does not control, and its drift is not the pool's —
    the same guard the Press carries ("colour still arriving with nothing
    touching it"). The seeded plate missed this by an order of magnitude.
  */
  check('and the plate it was measured on was quiet', fQuiet,
    `left alone, the pool of ${fa.total.toFixed(0)} gained ${fIdle >= 0 ? '+' : ''}${fIdle.toFixed(1)} before the stroke and ${fIdleAfter >= 0 ? '+' : ''}${fIdleAfter.toFixed(1)} after, against ${fQuietBar.toFixed(1)} allowed`);

  /*
    The control §0 asks for: the same shape of run with the stroke taken out.

    `and adds none` is bracketed by what the plate did alone *before* and
    *after* the stroke, and the check-skeptic review of that bracket is one
    sentence: the after window may carry the stroke's own aftermath rather
    than the plate's behaviour, in which case the stroke is widening its own
    allowance and the bracket proves nothing.

    What this settles is the narrower claim, and the printed line says so: the
    second window is not biased by *where it sits in the run* — plate age,
    ordering, the pointer parked over the pool. It cannot settle bias that
    only exists when a stroke happened, because it has no stroke; for that,
    the pair `fIdle`/`fIdleAfter` in the check's own detail is the evidence,
    and this calibrates that pair rather than replacing it.

    It runs here rather than in a script of its own, on the same helpers and
    the same timings, because every helper and every timing would otherwise be
    a near-copy and a near-copy is not a control. Reporting, not gating. Set
    TOOLS_FINGER_CONTROL=1.

    Counted in solver steps, not milliseconds. The real path pays 30
    `mouse.move` round trips that the control does not, so matching the wall
    time leaves the control's second window up to 1.4 s earlier in the pool's
    life under load — the same fault the Hover check was rewritten to fix. The
    step spans are printed so a run that is not comparable says so.
  */
  if (process.env.TOOLS_FINGER_CONTROL) {
    await clear();
    await pool(A);
    await settle(3000);
    const cIdle = await idleChange(A, 3800);
    const c0p = await snap('ctlFinger0');
    // The stroke's shape, without the stroke: the tool is picked, the pointer
    // ends where the stroke would have left it, and the same time passes, but
    // the mouse never goes down.
    /** Solver steps between two snapshots, read from the page's own store. */
    const stepsBetween = (a, b) => page.evaluate(([a, b]) => {
      const s = window.__toolSnaps;
      return (s[b]?.step ?? -1) - (s[a]?.step ?? -1);
    }, [a, b]);
    const stepNow = () => page.evaluate(() => window.chromaglassDebug().fluids?.[0]?.stepIndex ?? -1);
    const fSpan = await stepsBetween('finger0', 'finger1');
    await tool('finger');
    const c0step = await page.evaluate(() => window.__toolSnaps.ctlFinger0.step);
    /*
      Wait out the stroke in solver steps, not milliseconds. At equal wall time
      the real path ran 274 steps against this one's 122 on the Mac, because its
      30 `mouse.move` round trips cost more than the settles that stand in for
      them — so the two windows sat at stages of the pool a factor of two apart
      and the comparison was void. Halfway through, the pointer goes where the
      stroke would have left it, since hovering is not nothing either (Hover).
    */
    let moved2B = false, timedOut = false;
    // `?? -1` catches a missing stepIndex but not a NaN one, and NaN makes every
    // `done >= fSpan` false: the loop would burn the deadline and then the
    // tenth-test, also false, would print "the same stage of the pool" for a run
    // that measured nothing (check-skeptic).
    const spanRead = Number.isFinite(fSpan) && fSpan > 0;
    if (!spanRead) console.log(`\n  control void: the stroke's step span did not read (${fSpan})`);
    const deadline = Date.now() + 120000;
    while (spanRead) {
      const done = (await stepNow()) - c0step;
      if (!moved2B && done >= fSpan / 2) { await page.mouse.move(...screen(...B)); moved2B = true; }
      if (done >= fSpan) break;
      if (Date.now() > deadline) { timedOut = true; break; }
      await settle(100);
    }
    if (!moved2B) await page.mouse.move(...screen(...B));
    await snap('ctlFinger1');
    const ca = await measure('ctlFinger0', c0p), cb = await measure('ctlFinger1', c0p);
    const cIdleAfter = await idleChange(A, 3800);
    const cDelta = cb.total - ca.total;
    const cSpan = await stepsBetween('ctlFinger0', 'ctlFinger1');
    // A pool, or there is nothing to run a control on: zeros would print a
    // difference of 0 and a sentence of reassurance (check-skeptic). It says so
    // and stands down rather than throwing, because a reporting-only block that
    // can end the run is a gate, whatever its comment claims.
    const cVoid = !(ca.total > 5) || !spanRead || timedOut;
    const gap = Math.abs(cIdleAfter - cIdle);
    console.log(`\n  control — the Finger picked, never pressed:`);
    console.log(`    pool ${ca.total.toFixed(0)} → ${cb.total.toFixed(0)} (Δ ${cDelta >= 0 ? '+' : ''}${cDelta.toFixed(1)}), the stroke's own ${(fDelta - cDelta) >= 0 ? '+' : ''}${(fDelta - cDelta).toFixed(1)} against a slack of ±${fSlack.toFixed(0)}`);
    console.log(`    plate alone: ${cIdle >= 0 ? '+' : ''}${cIdle.toFixed(1)} before, ` +
      `${cIdleAfter >= 0 ? '+' : ''}${cIdleAfter.toFixed(1)} after, differing by ${gap.toFixed(1)}`);
    const matched = spanRead && !timedOut && Math.abs(cSpan - fSpan) <= 0.1 * Math.max(1, fSpan);
    console.log(`    over ${cSpan} solver steps against the stroke's ${fSpan}` +
      `${timedOut ? ' — the control timed out before it caught up' : ''}` +
      `${matched ? ' — within a tenth, so the same stage of the pool' : ' — not the same stage of the pool, so this run says nothing'}`);
    if (cVoid) console.log(`    the control measured nothing${!(ca.total > 5) ? ` (no pool: ${ca.total.toFixed(1)})` : ''}\n`);
    else console.log(`    with no stroke the second window is ${gap <= fQuietBar ? 'not' : ''} biased by where it sits in the run\n`);
  }
  /*
    The noise `fSlack` is set from, measured where it lives.

    The bar above is only as sharp as the plate's noise allows, and that noise
    is a property of the runner: the pool a 1.5 s Drop lays follows the
    machine's speed (49 to 356 across CI's shards, 611 on the owner's Mac), and
    a thin pool is where advection's rounding is largest against what is
    there. One run reads one pool, so a slack set from the shards' own `adds
    none` lines needs forty pushes. This repeats the same stroke on the same
    helpers, cycling the Drop's hold so one runner reads thin pools and thick
    ones, and prints each with the hand's excess over the plate's own bracket,
    as a share of the pool. Reporting, not gating. Set TOOLS_FINGER_TRIALS=<n>.
  */
  const fTrials = Number(process.env.TOOLS_FINGER_TRIALS ?? 0);
  if (fTrials > 0) {
    const holds = [300, 600, 1000, 1500];
    let worst = 0, worstShare = 0;
    for (let i = 0; i < fTrials; i++) {
      await clear();
      await hold('dropper', A, holds[i % holds.length]);
      await settle(1500);
      await settle(3000);
      const tIdle = await idleChange(A, 3800);
      const t0p = await snap('trial0');
      await stroke('finger', A, B, 1500, 1500);
      await settle(700);
      await snap('trial1');
      const ta = await measure('trial0', t0p), tb = await measure('trial1', t0p);
      const tIdleAfter = await idleChange(A, 3800);
      const tDelta = tb.total - ta.total;
      const excess = Math.max(tDelta - Math.max(0, tIdle, tIdleAfter), Math.min(0, tIdle, tIdleAfter) - tDelta, 0);
      const share = ta.total > 5 ? excess / ta.total : NaN;
      if (Number.isFinite(share)) { worst = Math.max(worst, excess); worstShare = Math.max(worstShare, share); }
      console.log(`  finger trial ${i + 1}/${fTrials}: hold ${holds[i % holds.length]} ms, pool ${ta.total.toFixed(2)}, Δ ${tDelta >= 0 ? '+' : ''}${tDelta.toFixed(2)}, ` +
        `alone ${tIdle >= 0 ? '+' : ''}${tIdle.toFixed(2)} before and ${tIdleAfter >= 0 ? '+' : ''}${tIdleAfter.toFixed(2)} after, ` +
        `outside the bracket by ${excess.toFixed(2)} (${Number.isFinite(share) ? `${(share * 100).toFixed(2)}% of the pool` : 'no pool'})`);
    }
    console.log(`  finger trials: worst ${worst.toFixed(2)} outside the bracket, ${(worstShare * 100).toFixed(2)}% of its pool\n`);
  }

  // ── Blow, moved ─────────────────────────────────────────────────
  /*
    The wind (PLAN.md §15c). A Blow drawn across the plate multiplied the
    dye under it by 0.8 a step and moved nothing, so it wiped a trail out of
    a pool rather than pushing it; it now carries the colour as the Finger
    does. `npm run wind` measures the carry itself in the lab, where the old
    eraser lost 21% of a pool and moved its middle 1.05% of the plate the
    wrong way (it cleared the side the wind went to) while the carry kept
    all of it and moved it 1.06% the wind's way. This asks the same of the
    app through the real pointer, which is what the lab cannot: that a
    moving Blow reaches the wind, not the straw or the old eraser.

    Each against the plate left alone, before and after the stroke (the
    Finger's bracket above): the pool the Dropper lays in 1.5 s varies with
    the runner's speed (49 to 279 for the Finger's), and a settling pool
    gains or loses on its own. So "along" has to beat the pool's own drift
    by 0.002 of the plate (a fifth of the lab's move), and "keeps" may lose
    no more than a tenth of the pool beyond the lower of the two windows
    left alone, which the eraser's 21% fails even on the smallest pool.

    And the app has to have run the wind, not the straw: the pointer's Blow
    counts its steps each way and what the wind carried (blowSteps in
    chromaglassDebug). On a thin gap (every look) the moving wind carries
    nothing by hand: it is air on the film, a force the solve takes in, and
    the flow moves the colour (PLAN.md §15g, `npm run airblow` in the lab),
    so what it counts there is the steps it laid the breath on (aired). A
    slow runner whose moves come further apart than the 150 ms the wind is
    held for would blow the straw along the stroke, and a middle that moved
    then would be the straw's, not the wind's.
  */
  {
    /*
      Nothing seeds the plate through the Blow (PLAN.md 18c-14). When the
      app laid dye at three orbiting points every frame, on a cleared plate
      that was the only colour beyond the pool, and it moved the pool's
      middle whichever way the orbits happened to be: the same wind moved
      the middle +0.87% toward B on two runs of #249 an hour apart, against
      +0.45% to beat on the first and +1.00% on the second (the pool grew 6
      and 7 in each 2.5 s window with nothing touching it). This section
      switched the seeder off through a debug hook; seeder and hook are gone.
    */
    {
      const idleWindow = async (ms) => {
        const p = await snap('wIdle0'); await settle(ms); await snap('wIdle1');
        const a = await measure('wIdle0', p), b = await measure('wIdle1', p);
        const steps = await page.evaluate(() => window.__toolSnaps.wIdle1.step - window.__toolSnaps.wIdle0.step);
        return { total: b.total - a.total, cx: b.cx - a.cx, cy: b.cy - a.cy, steps };
      };
      // `sign` 1 toward B, -1 toward A: the way this stroke goes.
      const toward = (sign, dx, dy) => sign * (dx * dirB.x + dy * dirB.y) / Math.max(1e-6, Math.hypot(dirB.x, dirB.y));
      const windRun = async (from, to, sign) => {
        await clear();
        await pool(from);
        await settle(3000);
        const before = await idleWindow(2500);
        const steps0 = await page.evaluate(() => window.chromaglassDebug().blowSteps);
        const rb0 = await page.evaluate(() => window.chromaglassDebug().fluids?.[0]?.readbacks ?? NaN);
        // Cells of glass the hand pressed (applySquish counts them by presser): a Blow stroke should press none (below).
        const pc0 = await page.evaluate(() => window.chromaglassDebug().fluids?.[0]?.pressedCells?.hand ?? NaN);
        const w0p = await snap('wind0');
        const t0 = Date.now();
        /*
          Paced by the plate now (pacedStroke above, PLAN 15g-8): a move a cell
          and a quarter long every 120 ms or two frames, whichever is later, so
          no runner holds the Blow still long enough to blow the straw. What
          follows is why the stroke was made long, and it still holds: the
          paced stroke takes about two seconds on a fast machine and more on a
          slow one, as many frames as it needs.

          The stroke took 3000 ms of waiting (4.1 to 4.6 s with its 30 pointer
          round trips), not 1500 (2.6 to 3.3 s). What the Blow's push follows is the
          solver steps the wind is laid on, not the pool or the clock: over the
          28 strokes of 14 Mac runs it correlates 0.73 with the wind steps (-0.22
          with the pool's size, -0.32 with the moves' time), and the CI Macs step
          only 12 to 23 times a second, so a stroke of fixed wall time got 38 to
          71 wind steps and the push read -0.07% to +1.64% against +0.15% to beat.
          The four reds in those runs each had a stroke of 41 to 53 wind steps
          and read -0.07% to +0.05%. One Mac run (#465) drew nine strokes at
          three paces: 45 to 53 wind steps read +0.46% to +0.79% (750 ms of
          waiting), 67 to 70 read +0.92% to +1.64%, and the slowest paces, 92 and
          112 wind steps, +1.55% and +2.97% (those at 3000), at 14 to 29
          solver steps a second, with no straw step in any (the moves 140 to 155 ms apart at 3000, where
          the straw is a hand held still for three frames). Twice the time gave
          about twice the wind steps and a push six to twenty times the bar's.
        */
        const moves = await pacedStroke('blow', from, to);
        const strokeMs = Date.now() - t0;
        await settle(700);
        await snap('wind1');
        const steps1 = await page.evaluate(() => window.chromaglassDebug().blowSteps);
        const rb1 = await page.evaluate(() => window.chromaglassDebug().fluids?.[0]?.readbacks ?? NaN);
        const pc1 = await page.evaluate(() => window.chromaglassDebug().fluids?.[0]?.pressedCells?.hand ?? NaN);
        const strokeSteps = await page.evaluate(() => window.__toolSnaps.wind1.step - window.__toolSnaps.wind0.step);
        const wa = await measure('wind0', w0p), wb = await measure('wind1', w0p);
        // In two halves, printed: whether the drift after dies away.
        const early = await idleWindow(1250), late = await idleWindow(1250);
        const along = toward(sign, wb.cx - wa.cx, wb.cy - wa.cy);
        const idle = toward(sign, before.cx, before.cy);
        const bar = 0.0015 + Math.max(0, idle / Math.max(1, before.steps)) * strokeSteps;
        const d = (k) => (steps1?.[k] ?? 0) - (steps0?.[k] ?? 0);
        return {
          before, early, late, strokeSteps, wa, wb, along, idle, bar,
          earlyAlong: toward(sign, early.cx, early.cy), lateAlong: toward(sign, late.cx, late.cy),
          stepsOk: before.steps > 0 && early.steps > 0 && late.steps > 0 && strokeSteps > 0,
          wind: d('wind'), straw: d('straw'), carried: d('carried'), directed: d('directed'), carries: d('carries'), aired: d('aired'),
          readings: rb1 - rb0, pressed: pc1 - pc0, strokeMs, moves, poolX: wa.cx - from[0], poolY: wa.cy - from[1],
          strawFirst: (steps1?.strawFirst ?? NaN) - (steps0?.strawFirst ?? NaN),
        };
      };
      // Both from the plate's middle, out to either side (below).
      const C = [0.5, 0.5], half = (B[0] - A[0]);
      const fwd = await windRun(C, [C[0] + half, C[1]], 1);
      const back = await windRun(C, [C[0] - half, C[1]], -1);
      /*
        Printed, not judged: the stroke out to the right went red twice on
        4 October (+0.17% and -0.03% against +0.20% to beat) while the one to
        the left moved +1.76% and +1.86%, and over 36 runs the right carried
        less colour than the left on 27 (145.9 against 352.4, 144.0 against
        303.0 on the two reds). The right is always drawn first. A third
        stroke, out to the right again after both, says whether it is the
        way or the order; and for each, the wind steps that had a way to go,
        the carries that found a fresh reading, the readings that landed,
        how long the moves took (how many: a cell and a quarter each) and where the pool's middle sat.
      */
      const again = await windRun(C, [C[0] + half, C[1]], 1);
      for (const [name, r] of [['right', fwd], ['left', back], ['right again', again]]) {
        console.log(`     ${name.padEnd(11)} ${(r.along * 100).toFixed(2)}% along, ${r.wind} wind steps (${r.directed} with a way to go, ${r.aired} as air on the film, ${r.straw} straw), ${r.carries} carries moving ${r.carried.toFixed(1)}, ${r.readings} readings landed, ${r.pressed} cells of glass pressed by the hand, ${r.moves} moves took ${r.strokeMs} ms, pool's middle ${(r.poolX * 100).toFixed(2)}%, ${(r.poolY * 100).toFixed(2)}% from where it was laid`);
      }
      /*
        The plate's own drift, signed, at its rate toward where the stroke
        went in the window before it, over the solver steps the stroke
        spanned, and the stroke drawn both ways (why, at the end). The first
        version took the larger drift either way (the absolute value) of
        each window as it came. On CI that failed a wind that ran 40 wind steps
        and carried 34.7 of colour: its middle moved 2.09% of the plate toward
        B against 2.50% "left alone", from a pool of 56, and that printout never
        said which way the plate had drifted. Two things were wrong with it,
        and the check-skeptic review found the second:
        - a drift away from B was charged against the wind, though it can only
          hide a push, never fake one; only a drift toward B can pass a wind
          that pushed nothing, so that is the one the stroke has to beat;
        - the windows are not the same length. Each idle window is one 2.5 s
          wait, but the stroke's is 2.5 s of waits plus the tool pick, 32
          pointer round trips and React, so a plate drifting steadily toward B
          at CI's 2.5% a window passes a wind that does nothing once the
          stroke's window is about 8% longer. So each window is counted in the
          steps it spanned (stepIndex, kept with the dye, as the Hover check
          above does), and the drift is scaled to the stroke's span.
        Every window's drift is printed signed, so the next failure says which
        way the plate was going.

        And not the window after, and the wind both ways. Main's deploy of
        5505a2a (run 37196539858) went red on a wind that ran 57 wind steps
        and carried 277.1: its middle moved +0.70% toward B against +0.56% to
        beat, all of that from the window after (+0.39% over 2.5 s), the one
        before reading -0.00%. Over the five runs with the seeder off that
        reached this line (#249's three, main's deploy and one PR after it,
        4 October) the window before read -0.08% to +0.00%, and the window
        after +0.24% to +0.39%, toward B on every one. With Thin Gap on in
        every look (#248) the stroke's own push is smaller, +0.70% to +2.31%
        on the four on main's code against +0.76% to +4.15% on the eighteen
        runs of 3-4 October before, so a drift after it of that size is a
        third to half of what is judged.
        What that drift is, the window after cannot say: the wind's liquid
        going on, or a drift that starts with the stroke (the Blow picked,
        the pointer at B) and runs through it. Split in halves (#254's first
        run, 37199382477) it did not die away as the thin gap's drag, a
        tenth of a second, would have it: +0.30% over 33 steps, then +0.16%
        over 26, against -0.00% before. Charged at the second half's rate
        the wind's +0.64% met +0.69% to beat. Charging it guesses one way;
        not charging it guesses the other, and the second guess passes a
        wind that pushed nothing on a plate that starts drifting toward B
        when the stroke does.
        So the wind is drawn both ways, each on its own fresh pool laid in the
        plate's middle, out to the right and out to the left (the same length
        as A to B). Each has to
        beat the window before it (the plate on its own, toward that stroke's
        end, never below zero) by 0.002. A drift the wind did not make goes
        the same way whichever way the wind blows, so it helps one stroke
        exactly as much as it holds the other back, and a wind that pushes
        nothing fails one of the two. The windows after, in halves, are
        printed for both, not judged: if they turn round with the wind, the
        drift after is the wind's.
        From the middle and not A to B and back, after the check-skeptic
        review of the two-way version: pools at A and B sit either side of
        the middle and both strokes ran in through it, so a drift toward the
        middle (the plate's rim, its pressure) would have turned round with
        the wind too. From the middle, such a drift moves neither pool's
        middle. A drift toward wherever the pointer is turns round as well,
        and that one is the Hover line's (moving with no button down changes
        nothing). And a wind that blows the colour off the plate rather than
        along it reads its centre of mass from what is left, so each stroke
        has to keep half its pool to be judged at all.
      */
      const pct = (v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)}%`;
      const { wind, straw, carried, strawFirst, aired } = fwd;
      console.log(`     the stroke ran ${wind} wind steps and ${straw} straw steps; the wind blew ${aired} as air on the film and carried ${carried.toFixed(1)} of colour (back the other way: ${back.wind}, ${back.straw}, ${back.aired}, ${back.carried.toFixed(1)})`);
      /*
        The wind reached the liquid: as air on the film on a thin gap, on
        every step it had a way to go (layBreath lays nothing only at the
        plate's border, which a stroke from the middle never reaches), or by
        its carries off one. Whether it moved the colour is the line after
        next, from the colour itself.
      */
      /*
        And the stroke ran as wind its whole length: at least two wind steps a
        move, which is what pacedStroke waits for, so a stroke whose moves the
        plate never stepped between reads red here and not as a quiet pass of
        "keeps it" on a stroke that blew nothing. The paced stroke is shorter
        in time than the 3000 ms one (on GitHub's Mac 61 and 62 wind steps a
        stroke against the old 92 to 112, which carried 18 to 27 straw steps
        in them), and it pushes more, not less: +4.80%, +6.50% and +4.09%
        against the old +1.55% and +2.97%, because no straw step interrupts
        the wind. The push line's bar scales with the stroke's steps as before.
      */
      const reached = (r) => (r.directed > 0 && r.aired >= r.directed) || r.carried > 1;
      check('Blow drawn across a pool is the wind, and the wind reaches the liquid', wind > straw && wind >= 2 * fwd.moves && reached(fwd) && back.wind > back.straw && back.wind >= 2 * back.moves && reached(back),
        `${wind} wind steps against ${straw} straw (at least two a move: ${fwd.moves} moves), ${aired} as air on the film, ${carried.toFixed(1)} carried; the other way ${back.wind} against ${back.straw}, ${back.aired}, ${back.carried.toFixed(1)}`);
      /*
        And no straw where it was pressed. A straw step blows a real bubble,
        whose air takes the dye under it off the plate while it sits there
        (airExclude), and a press has no move before it, so the straw's old
        clock ("no move in 150 ms") blew one on every step between the press
        and the first move the pointer reported: main's deploy after #230 lost
        54 of a pool of 229 under "keeps it" with 5 straw steps in the stroke
        (49 wind steps, 156.5 carried). The press now counts as a move, so a
        drag that starts moving at once (this stroke's first move follows the
        press with no wait) blows none before it; strawFirst counts them. And
        the stroke has to have run as a Blow at all (wind steps), or a tool pick
        that missed would blow no straw either.
      */
      check('and blows no straw where it was pressed', strawFirst === 0 && wind > 0 && back.strawFirst === 0 && back.wind > 0,
        `${Number.isFinite(strawFirst) ? strawFirst : 'no count of'} straw step(s) before the stroke's first move, ${Number.isFinite(back.strawFirst) ? back.strawFirst : 'no count of'} the other way`);
      /*
        And presses no glass along the way. The pointer handler pressed the
        glass under the pointer (applySquish, a bowl 24 cells across) and
        stirred along the move on every pointer event with the button down,
        whatever the tool; the Drop, the Finger and the Magnet were taken out
        of it one by one as each was found copying or scattering the colour,
        and the Blow was not, so a Blow stroke was the breath once a solver
        step and a press once a pointer event besides. The pointer leads the
        pool it blows across, so each press squeezed the pool's liquid back
        the way the stroke came, against the breath, and the gap it closed
        along the stroke opened again over the gap's memory for seconds
        after, drawing the liquid toward the stroke's end: the drift in the
        two windows after read +0.2% to +0.35% toward the stroke on every Mac
        run, the strokes that pushed nothing included, where the breath's
        own flow is still within half a second (the lab). The stroke's 30
        presses came whatever the pace, and its steps of breath with the
        runner's: the CI Macs step 12 to 23 times a second, so a stroke of
        fixed wall time got 38 to 71 against a fast machine's 180, and the
        push read -0.07% to +1.6% against +0.15% (PLAN 15g-7, QA-20b). In the
        lab at the app's own step, geometry and pool, 30 moves over 45
        steps: the breath alone +1.74%, flat after 0.4 s; with the press on
        each move -0.32%, then +0.75% of creep in the 2.5 s after. Counted by
        the solver (pressedCells.hand, as `npm run squeeze` reads the kicks'),
        not inferred from the colour, and asked of a stroke that ran as a Blow
        (wind steps), or a tool pick that missed would press nothing either.
        The hand's count alone: a bubble's standing squeeze on its footprint
        is the bubble's (pressedCells.bubble), the straw's included, which a
        runner slow enough to hold the Blow still between moves blows
        mid-stroke (15g-8).
      */
      check('and presses no glass along the way', fwd.pressed === 0 && wind > 0 && back.pressed === 0 && back.wind > 0,
        `${Number.isFinite(fwd.pressed) ? fwd.pressed : 'no count of'} cell(s) of glass pressed by the hand in the stroke, ${Number.isFinite(back.pressed) ? back.pressed : 'no count of'} the other way`);
      const pushed = (r, name) => !r.stepsOk
        ? `${name}: the plate did not step through every window (${r.before.steps}, ${r.strokeSteps}, ${r.early.steps}, ${r.late.steps} steps)`
        : `${name}: ${pct(r.along)} over ${r.strokeSteps} steps against ${pct(r.idle)} over ${r.before.steps} left alone before (${pct(r.bar)} to beat), from a pool of ${r.wa.total.toFixed(0)} (${r.wb.total.toFixed(0)} after); after it ${pct(r.earlyAlong)} over ${r.early.steps} then ${pct(r.lateAlong)} over ${r.late.steps} (printed, not judged)`;
      const beats = (r) => r.stepsOk && r.wa.total > 20 && r.wb.total > 0.5 * r.wa.total && r.along > r.bar;
      check('and pushes the colour along, whichever way it blows', beats(fwd) && beats(back),
        `centre of mass moved toward where the stroke went: ${pushed(fwd, 'out to the right')}; ${pushed(back, 'out to the left')}`);
      const sgn = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}`;
      const kept = (r) => {
        const after = r.early.total + r.late.total, lowIdle = Math.min(r.before.total, after);
        return { ok: r.wa.total > 20 && (r.wb.total - r.wa.total) - lowIdle > -(0.1 * r.wa.total + 5),
          says: `${r.wa.total.toFixed(0)} → ${r.wb.total.toFixed(0)}, against ${sgn(r.before.total)} before and ${sgn(after)} after with the plate left alone as long; ${r.straw} straw step(s) in the stroke` };
      };
      const kf = kept(fwd), kb = kept(back);
      // "and keeps it rather than erasing it" was judged here until PLAN.md
      // 19ak-21: the stroke is wall time, so its pool moved with the runner
      // (272 plate steps on the owner's Mac, 83 to 144 on GitHub's, 19aj-1),
      // and it only ever flaked. Printed, not judged.
      console.log(`     Blow kept: ${kf.says}; the other way ${kb.says} (printed, not judged)`);
    }
  }

  // ── Blow and Press ──────────────────────────────────────────────
  for (const t of ['blow', 'press']) {
    /*
      The Press here on the old plate, Thin Gap off. What this asks is the
      old plate's move: squeezeOut lays the colour under the palm out on a
      ring from 0.05 to 0.25, and on a thin gap, which every look runs on
      since PLAN 18a-every, squeezeOut moves nothing. There the flow moves
      the colour as the film under the palm thins: the liquid between two
      closing glasses spreads as r ∝ h^-½ (a disc keeps its volume, πr²h),
      so a pool 0.011 from the palm's middle went to 0.028 with the gap at a
      sixth (Mac, run 37187495749: √6 × 0.011 = 0.027), still inside this
      line's 0.05 disc, and read 234 → 213 here. That is the physics, not a
      Press that failed to push, and the let-go check below asks it of the
      thin gap in its own terms (the colour's mean distance from the palm,
      and that it comes back).
    */
    if (t === 'press') {
      await page.evaluate(() => window.chromaglassSettings?.({ thinGap: 0 }));
      // Turned off in a show that opened thin, the plate stays thin until the old plate's pipelines are built.
      for (let k = 0; k < 400 && (await page.evaluate(() => !!window.chromaglassDebug().fluids?.[0]?.thinGap)); k++) await settle(50);
    }
    await clear();
    await pool(A);
    // The solver's steps across the idle control and across the hold, printed (PLAN 19ak-35d): the
    // Press's "keeps it" lost 13% on most runs and 19 to 22% on some, by runner, and both are wall time.
    const stepNow = () => page.evaluate(() => window.chromaglassDebug().fluids?.[0]?.stepIndex ?? -1);
    const i0 = await stepNow();
    const idle = await idleChange(A, 2500);
    const i1 = await stepNow();
    const p = await snap(`${t}0`);
    const h0 = await stepNow();
    await hold(t, A, 1800);
    await settle(700);
    const h1 = await stepNow();
    await snap(`${t}1`);
    console.log(`     ${t}: ${i1 - i0} solver steps across the idle control, ${h1 - h0} across the hold and its settle (printed, not judged)`);
    // Held still, the Blow is a straw: it blows a bubble, and what it clears
    // is what is under the bubble, pushed out to the bubble's rim.
    let bubble = null;
    if (t === 'blow') {
      const bub = await page.evaluate(() => {
        const d = window.chromaglassDebug(); const n = d.gridSize;
        return (d.bubbles?.bubbles ?? []).filter((b) => b.straw).map((b) => ({ x: b.x, y: b.y, r: b.r / n }));
      });
      bubble = bub.sort((u, v) => v.r - u.r)[0] ?? null;
      console.log(`     the straw blew ${bub.length} bubble(s)${bubble ? `, the biggest ${bubble.r.toFixed(3)} of the plate across its radius` : ''}`);
    }
    const a = await measure(`${t}0`, p, 0.05, 0.25), b = await measure(`${t}1`, p, 0.05, 0.25);
    if (t === 'blow') {
      if (!bubble) { check('Blow held still blows a bubble', false, 'no bubble on the plate'); continue; }
      const at = { x: bubble.x, y: bubble.y };
      const under0 = await measure(`${t}0`, at, bubble.r * 0.6, bubble.r * 1.6);
      const under1 = await measure(`${t}1`, at, bubble.r * 0.6, bubble.r * 1.6);
      check('Blow held still clears the dye from under the bubble it blows', under1.disc < 0.3 * under0.disc + 2,
        `${under0.disc.toFixed(0)} → ${under1.disc.toFixed(0)} under it`);
      // Moved to the rim, not made: what was under it and round it, against the plate left alone.
      const was = under0.disc + under0.ring, now = under1.disc + under1.ring;
      /*
        And the whole plate, on the record. This judges what is under the
        bubble and round it, so dye carried in from further out reads as made
        (CI: 480 -> 1092 against +47 left alone, failing a deploy). The plate's
        total says which it was, so the next failure shows moved or made
        (from #158, folded in with PLAN 15d).
      */
      console.log(`     the plate as a whole ${a.total.toFixed(0)} → ${b.total.toFixed(0)} across the blow, against ${idle >= 0 ? '+' : ''}${idle.toFixed(0)} left alone`);
      check('and pushes it out to the rim rather than making more', now - was - idle < 0.5 * was + 5 + 3 * Math.abs(idle),
        `${was.toFixed(0)} → ${now.toFixed(0)} under it and round it, against ${idle >= 0 ? '+' : ''}${idle.toFixed(0)} left alone`);
    } else {
      check('Press on the old plate (Thin Gap off) pushes the dye out from under the palm', b.disc < 0.8 * a.disc,
        `${a.disc.toFixed(0)} → ${b.disc.toFixed(0)} under it, ${a.ring.toFixed(0)} → ${b.ring.toFixed(0)} from 0.05 to 0.25`);
      /*
        Loses none, and makes no more than it had. Not 'keeps it exactly', as
        the Finger does: the press squeezes the film, the gap under the palm
        closes and the liquid runs out from under it, and the solver carries
        the dye's concentration through that spreading flow without thinning
        it, so a press can add up to about as much again as it had (CI:
        +64, +253 beyond the plate left alone). That is the dye advection,
        not the tool, and it is tracked on its own (a conserving advection
        where the flow spreads, which touches the beat squeeze, bubbles and
        currents too).
      */
      /*
        The slack is the plate's own: what it did alone over the same time,
        not a fixed 5. The pool a press sits in varies by run (90 to 374 of
        dye round the hand), and on a small one a fixed 5 was less than the
        plate moves by itself (-11 to +70 left alone), so the check failed on
        whether the idle sample landed high or low (CI: 90 -> 194 against -11,
        the same press that passed at 374 -> 554 against +70).
      */
      const slack = 5 + 3 * Math.abs(idle);
      const made = (b.total - a.total) - idle;
      check('and keeps it', made > -0.15 * a.total - slack && made < 1.0 * a.total + slack,
        `${a.total.toFixed(0)} → ${b.total.toFixed(0)}, against ${idle >= 0 ? '+' : ''}${idle.toFixed(0)} with the plate left alone as long`);
    }
  }

  // Back on the thin gap every look plays.
  await page.evaluate(() => window.chromaglassSettings?.({ thinGap: 1 }));

  // ── Press, let go, on a thin gap ────────────────────────────────
  /*
    The owner, 2026-09-28: the Press "just pushes everything out instead of
    bringing it back when you release". With Thin Gap on, the flow between
    the glasses is reversible, so what the glass pushed out it draws back
    as it lifts; this asks it of the app, through the real pointer, on
    Classic. Measured as the colour's mean distance from the palm, over the
    whole cleared plate: it has to grow under the press, and once the hand
    lets go a half of that growth has to come back within three seconds
    (the lab's `npm run presslift` reads the same colour, under the palm,
    77% back at 3 s on Classic's glass, and its ring 72%; a glass on the
    look's clock, as it was, came back 4% in the first second, and a carry
    that moved the colour out to a ring never brought it back at all). Turned off again after, so nothing
    below or in later checks runs on it.

    Two controls. The same press with Thin Gap off, the Press the owner
    reported, which must come back less than half: a check that passed it
    would not be measuring the fault. And each pool against itself: a pool
    on this plate keeps spreading on its own (the look's flow and the dye's
    spread), so before the hand comes down the same pool is watched for three
    of the plate's seconds, and that drift is taken off what the press and
    the lift do. The mean distance also falls if colour is lost from the
    outside of the pool (the look's own fade, or colour pushed over the
    dish's rim), and would read as colour come back, and rises if colour
    under the palm is deleted rather than moved (the old press's cleared
    centre): so neither the press nor the lift may lose more colour than
    the pool lost on its own over the drift window (5% of it, for the
    plate's own flicker).
  */
  {
    /*
      Held and let go in the plate's own seconds, not the page's. The first
      Mac run held the Press 1.5 s and waited 3 s by the wall clock, and read
      it pushed out 0.027 and a third back; on a runner that cannot keep the
      step rate, the solver runs fewer steps than the wall's seconds and the
      glass both closes and lifts less (the glass springs in the show's
      seconds, `dtSeconds` a step). So each wait counts the solver's steps,
      times what each stands for, and prints how long it took.
    */
    const waits = [];
    const plateWait = async (seconds, record = true) => {
      const t0 = Date.now();
      const read = () => page.evaluate(() => { const f = window.chromaglassDebug().fluids?.[0]; return { n: f?.stepIndex ?? -1, dt: f?.dtSeconds ?? 0 }; });
      const a = await read();
      let b = a;
      while (Date.now() - t0 < seconds * 8000 + 5000) {
        await settle(50);
        b = await read();
        if (a.n >= 0 && b.dt > 0 && (b.n - a.n) * b.dt >= seconds) break;
      }
      const plate = a.n >= 0 ? (b.n - a.n) * b.dt : 0;
      if (record) waits.push(`${plate.toFixed(2)} s of plate in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      return plate >= seconds;
    };
    /*
      The pool settles for twelve of the plate's seconds before anything is
      read, and the hand holds for two and a half. With 1.5 s of the wall's
      the pool was a fresh drop still spreading, as fast as the press's
      whole net push (the idle pool 0.009 to 0.016 out in three seconds
      against pushes of 0.015 to 0.020), and one run passed a press whose
      own colour never came in (0.077 → 0.076; check-skeptic). Settled eight
      seconds it still drifted 0.012 in three against a push of 0.023, so
      the push is made longer and the drift smaller.
    */
    const settlePool = () => plateWait(12, false);
    const HOLD = 2.5;
    let timed = true;
    /*
      One press and let go on a settled pool at A. Read four times: settled;
      three of the plate's seconds later with nothing touching it (its own
      drift); held down HOLD seconds; three seconds after letting go.

      Each pool is its own control. The runs before this laid a second,
      idle pool as the control, and the two pools of one run started 15 to
      40% apart in mean distance (37148523629: 0.105 against 0.072; the
      re-run of 37150787513: 0.071 against 0.084) and drifted at different
      rates, so the control's noise was as big as the effect.
    */
    const pressLift = async (name) => {
      await clear();
      await pool(A);
      await settlePool();
      const where = await snap(`${name}0`);
      timed = (await plateWait(3)) && timed;
      await snap(`${name}1`);
      await tool('press');
      await settle(300);
      await page.mouse.move(...screen(...A));
      await page.mouse.down();
      timed = (await plateWait(HOLD)) && timed;
      await snap(`${name}2`);
      await page.mouse.up();
      timed = (await plateWait(3)) && timed;
      await snap(`${name}3`);
      return where;
    };
    const spread = (keep, at) => page.evaluate(({ keep, at }) => {
      const s = window.__toolSnaps[keep];
      const n = s.n; let w = 0, d = 0, near = 0, far = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = Math.max(0, s.data[x + y * n]);
        if (!Number.isFinite(v)) continue;
        const r = Math.hypot(x - at.x, y - at.y) / n;
        w += v; d += v * r;
        if (r < 0.05) near += v;
        else if (r > 0.2) far += v;
      }
      // A snapshot with no colour would read a mean of 0 and agree to anything below (check-skeptic): it stops the check instead.
      if (!(w > 5)) throw new Error(`${keep}: no colour on the plate to measure`);
      return { total: w, mean: d / w, under: near / w, far: far / w, step: s.step, dt: s.dt };
    }, { keep, at });
    const readRun = async (name, at) => Promise.all([0, 1, 2, 3].map((k) => spread(`${name}${k}`, at)));

    /*
      Each solver set, and the plate left three seconds, before its pool:
      the fifth Mac run laid its pools straight after a change of Thin Gap
      with less colour and further out than the others.
    */
    /*
      On the calm plate (scripts/mirror.mjs's CALM: no turbulence, no sound
      driving the flow, no rocking, rain or spin), where anything the hand
      did not do stands out. On Classic as it plays, a pool settled twelve
      seconds still drifted out 0.0041 of the plate a second, so over the
      three seconds after the lift the drift (0.012) was half the press's
      whole push (0.023, run 37163762683): a press frozen at the lift read
      54%, and the check could not tell. The Press is the same Press; the
      plate's own stirring, which no lift can undo, is what is taken away.
      And no bubbles: the page's first click (an earlier check's) starts the
      built-in band, whose kicks drop bubbles near the middle of the plate
      whatever Audio Impact says, and a bubble is a held press of its own
      (#225; the mirror check's thread found the band there, #238). Bubbles
      at 0 clears the look's and stops the kicks laying more. Put back after.

      And no seeding. On the calm plate with no bubbles the pool used to
      drift out 0.0043 a second (run 37166234101), the same settled 1.5, 8 or
      12 seconds: not a drop still spreading, which would slow as it aged,
      but a source that never stopped. Every look laid dye at three points
      orbiting a quarter to a third of the plate out, 0.05 a frame each; the
      plate's colour grew 6% in the three seconds nothing touched it. That
      seeder is gone (PLAN.md 18c-14), and the `quiet` test below is now
      the check that it stays gone: colour arriving with nothing touching
      the plate fails it. The share beyond 0.2 of the palm is printed so the
      next run shows what is out there.
    */
    const before = await page.evaluate(() => ({ ...window.chromaglassSettings?.() }));
    await page.evaluate(() => window.chromaglassSettings?.({
      thinGap: 0, turbulenceScale: 0, audioImpact: 0, plateRock: 0, beatSqueeze: 0, buoyancy: 0,
      rainDrip: 0, glassSmear: 0, vibrationFrequency: 0, centerGravity: 0, rotationSpeed: 0, spinImpulse: 0, bubbles: 0,
      audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
    }));
    let off, on, thin = false;
    try {
      await settle(3000);
      // The Press on the old plate, Thin Gap off: what every look had before
      // Thin Gap went on in all of them (PLAN 18a-every), and the bar the
      // thin gap's return is read against.
      off = await readRun('off', await pressLift('off'));

      await page.evaluate(() => window.chromaglassSettings?.({ thinGap: 1 }));
      // The thin gap's pipelines are built before the show opens now that every
      // look opens on one, so this finds it at once; a show that opened with it
      // off would run the old way until they were built.
      const thinBy = Date.now() + 20000;
      while (!thin && Date.now() < thinBy) {
        await settle(250);
        thin = await page.evaluate(() => !!window.chromaglassDebug().fluids?.[0]?.thinGap);
      }
      await settle(3000);
      on = await readRun('lift', await pressLift('lift'));
    } finally {
      // Back as it was, Thin Gap included: on, as every look has it, so the
      // checks after this one run on the plate the show plays.
      await page.evaluate((b) => window.chromaglassSettings?.({ ...b }), before);
    }

    /*
      Net of the pool's own drift. `drift` is how far its mean moved a
      plate second over the three before the hand. The push is what the
      held pool did beyond that drift over the hold (the 0.3 s to pick the
      tool adds a hundredth of the drift window's change, against it); the
      return is how far it came in over the three seconds after letting go,
      plus the three seconds of drift it would otherwise have made, as a
      share of the push. Reversible flow brings the pool back to where it
      would have drifted to had the glass never moved: that is 100%. The
      lab's colour under the palm (`npm run presslift`) is 77% back at 3 s,
      and the bar is half.

      And the drift must not do the work: a press frozen where the hand left
      it, its colour not moving at all after the lift, has to read under
      half (check-skeptic's control: on an earlier run's numbers the frozen
      press read 107%), and the pressed colour's own mean has to fall. The
      push has to be real: the mean grows by a fifth more than the drift,
      which is the film under the palm thinned by a third (the colour moving
      with its liquid stretches by √(h₀/h)); the lab's press grows it ×2.13.
    */
    // Each window's length in the plate's seconds as the solver stepped it, not the wait asked for (a wait stops past its target, and the hold holds the 0.3 s tool pick too).
    const span = (a, b) => (b.step - a.step) * b.dt;
    const drift = (r) => (r[1].mean - r[0].mean) / Math.max(span(r[0], r[1]), 1e-3);
    const pushOf = (r) => (r[2].mean - r[1].mean) - drift(r) * span(r[1], r[2]);
    const backOf = (r) => (pushOf(r) > 0 ? ((r[2].mean - r[3].mean) + drift(r) * span(r[2], r[3])) / pushOf(r) : 0);
    /*
      And a quarter of the push has to come back on its own, before any drift
      is credited. The frozen press rules out a return of nothing; it does not
      rule out a token return plus a drift that slowed after the press (a
      pushed-out pool spreads more slowly), which the pre-press rate then
      over-credits: with drift 0.004 a second halving under the hand and a 2%
      return on a 0.03 push, the formula reads 50% (check-skeptic). With this
      the drift can supply at most half the bar.
    */
    const cameIn = (r) => r[2].mean - r[3].mean >= 0.25 * pushOf(r);
    const pushed = (r) => pushOf(r) > 0.2 * r[1].mean;
    const frozen = (r) => [r[0], r[1], r[2], { ...r[2], step: r[3].step, dt: r[3].dt }];
    const resolves = (r) => backOf(frozen(r)) < 0.5;
    const ratio = (a, b) => (a.total > 0 ? b.total / a.total : 0);
    const own = (r) => ratio(r[0], r[1]);
    const pressKept = ratio(on[1], on[2]), liftKept = ratio(on[2], on[3]);
    const laid = on[0].total > 5 && off[0].total > 5;
    /*
      Nothing lays colour but the hand, so no pool may gain colour over the
      three seconds before it. It gained 6% while the app seeded itself
      (PLAN.md 18c-14): this is that item's check, on every run, with no
      switch to turn the seeder off, since there is none. A plate still
      gaining colour is being painted by something the check does not
      control, and its drift is not the pool's.
    */
    const quiet = own(on) <= 1.01 && own(off) <= 1.01;
    const quietNote = quiet ? '' : `; colour still arriving with nothing touching it (${(own(off) * 100).toFixed(0)}% and ${(own(on) * 100).toFixed(0)}% over the drift window)`;
    const timing = timed ? `; waited ${waits.join(', ')}` : `; the plate did not step through every wait: ${waits.join(', ')}`;
    const frozenNote = resolves(on) ? '' : `; the pool drifted too much to tell: a press frozen at the lift would read ${(backOf(frozen(on)) * 100).toFixed(0)}% back`;
    const fmt = (r) => r.map((x) => x.mean.toFixed(3)).join(' → ');
    // Printed, not asserted: the share of the colour within 0.05 of the palm, as the lab's presslift reads it.
    const under = (r) => r.map((x) => `${(x.under * 100).toFixed(0)}%`).join(' → ');
    check('Press on a thin gap pushes the colour out from under the palm',
      thin && timed && laid && quiet && pushed(on) && pressKept >= own(on) - 0.05,
      !thin ? 'the plate never ran as a thin gap' : `the colour's mean distance from the palm ${fmt(on)} (settled, its own drift, held down, let go): drifting ${drift(on).toFixed(4)} a second, pushed ${pushOf(on).toFixed(3)} net, against a fifth of ${on[1].mean.toFixed(3)}; ${(pressKept * 100).toFixed(0)}% of the colour kept against its own ${(own(on) * 100).toFixed(0)}% before the hand${quietNote}${timing}`);
    check('and draws it back when the hand lets go, where the Press as it was did not',
      thin && timed && laid && quiet && pushed(on) && resolves(on) && cameIn(on) && backOf(on) >= 0.5 && liftKept >= own(on) - 0.05
        && pushed(off) && backOf(off) < 0.5,
      `${on[2].mean.toFixed(3)} → ${on[3].mean.toFixed(3)} three of the plate's seconds after letting go: ${(backOf(on) * 100).toFixed(0)}% of the way back net of its drift, ${(((on[2].mean - on[3].mean) / Math.max(pushOf(on), 1e-6)) * 100).toFixed(0)}% before it (a quarter needed); ${(liftKept * 100).toFixed(0)}% of the colour kept against its own ${(own(on) * 100).toFixed(0)}%; with Thin Gap off (the control) ${fmt(off)}, pushed ${pushOf(off).toFixed(3)} net, ${(backOf(off) * 100).toFixed(0)}% back${frozenNote}`);
    console.log(`     the colour within 0.05 of the palm: pressed on the thin gap ${under(on)}; Thin Gap off ${under(off)}`);
    const farOf = (r) => r.map((x) => `${(x.far * 100).toFixed(0)}%`).join(' → ');
    console.log(`     the colour beyond 0.2 of the palm: pressed on the thin gap ${farOf(on)}; Thin Gap off ${farOf(off)}`);
    console.log(`     the Press's waits, in the plate's seconds: ${waits.join(', ')}`);
  }

  // ── A press does not turn the liquid ────────────────────────────
  {
    /*
      PLAN.md 15g-18. The mouse's press used to add a vortex on top of the
      squeeze, w = (1 − d/R)²·40·pa·kSoft over the palm ("the Photoscope's
      slides twisted against each other"), and a remote's press had none, so
      the same press did two things by hand. A palm pressed straight down
      onto a cover glass does not turn it: the film under it thins, the
      liquid is squeezed out radially, and a radial source has no curl. The
      only real twist is the cover turned (Couette, 42b), which is another
      tool.

      The solver's velocity is not read back, so the curl is read through
      what it would do: a pool beside the palm, inside its disc, is carried
      round the palm by a twist and only out from it by a squeeze. So the
      pool's centre of mass is followed about the palm's middle while the
      hand is held: its turn (the arc it moved, r·Δθ, in plate widths)
      against its move outward, and against the same pool's turn left alone
      for as long just before, which is its own drift. Once with the mouse
      and once as a remote's hand, the same palm.

      And once more of each with Thin Gap off. The first version of this
      check ran only on the thin gap every look plays, and it passed on the
      plate as it was, twist and all (the mouse's pool turned 0.0008 there
      against 0.0004 on the branch): the twist was 40 x pa = 0.16·k a cell
      a frame, and the thin gap's wall drag takes a velocity nobody keeps
      pushing down within a few steps, while the squeeze is a source the
      pressure answers every step. So on the thin gap the twist was a
      small thing, and the check could not see it. On the open plate
      nothing drags it away and it adds up frame on frame, which is where
      a press that turns would show. A palm pressed down does not turn the
      liquid on either plate, so the claim is the same on both. Both run on
      the quiet plate the Press's own check uses (no turbulence, no sound,
      no rock, no turn), so the pool's own drift is the pool's.
    */
    const palmAt = [A[0] + 0.05, A[1]];
    const about = (keep, c) => page.evaluate(({ keep, c }) => {
      const s = window.__toolSnaps[keep]; const n = s.n; let t = 0, x = 0, y = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = Math.max(0, s.data[i + j * n]); if (!Number.isFinite(v)) continue; t += v; x += v * i; y += v * j; }
      if (!t) return null;
      const dx = x / t - c.x, dy = y / t - c.y;
      return { r: Math.hypot(dx, dy) / n, a: Math.atan2(dy, dx), total: t };
    }, { keep, c });
    const turnOf = (a, b) => {
      if (!a || !b) return null;
      let d = b.a - a.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      return { arc: Math.abs(d) * a.r, out: b.r - a.r, r: a.r };
    };
    const HOLD = 1500;
    const run = async (remote, gap) => {
      await page.evaluate((g) => window.chromaglassSettings?.({ thinGap: g }), gap);
      for (let k = 0; k < 400 && (await page.evaluate(() => !!window.chromaglassDebug().fluids?.[0]?.thinGap)) !== !!gap; k++) await settle(50);
      const gapNow = await page.evaluate(() => !!window.chromaglassDebug().fluids?.[0]?.thinGap);
      await clear();
      await pool(A);
      await settle(1500);
      await tool('press');
      await settle(300);
      // The remote's hand lands where the mouse's does: the same grid cell,
      // sent as the plate's fraction a gesture carries (`performGesture`).
      await page.mouse.move(...screen(...palmAt));
      const palm = await page.evaluate(() => window.chromaglassDebug().pointer());
      const sent = [palm.x / palm.grid, palm.y / palm.grid];
      await snap('tw0'); await settle(HOLD); await snap('tw1');
      if (remote) {
        const t0 = Date.now();
        while (Date.now() - t0 < HOLD) { await page.evaluate((p) => window.chromaglassDebug().gesture({ tool: 'press', x: p[0], y: p[1], layer: 0 }), sent); await settle(50); }
      } else { await page.mouse.down(); await settle(HOLD); }
      await snap('tw2');
      if (!remote) await page.mouse.up();
      const s = await page.evaluate(() => ['tw0', 'tw1', 'tw2'].map((k) => window.__toolSnaps[k]));
      const p0 = await about('tw0', palm), p1 = await about('tw1', palm), p2 = await about('tw2', palm);
      /*
        Steps advancing is not the dye copy advancing: `readDensity` is the
        async readback's mirror, and a mirror that stopped landing reads as a
        pool that neither turned nor moved, which is exactly a pass. So each
        window must have had readbacks land in it as well as steps.
      */
      const fresh = s[1].rb > s[0].rb && s[2].rb > s[1].rb;
      return { idle: turnOf(p0, p1), held: turnOf(p1, p2), steps: [s[1].step - s[0].step, s[2].step - s[1].step], fresh, gapOk: gapNow === !!gap };
    };
    const quietBefore = await page.evaluate(() => ({ ...window.chromaglassSettings?.() }));
    await page.evaluate(() => window.chromaglassSettings?.({
      turbulenceScale: 0, audioImpact: 0, plateRock: 0, beatSqueeze: 0, buoyancy: 0,
      rainDrip: 0, glassSmear: 0, vibrationFrequency: 0, centerGravity: 0, rotationSpeed: 0, spinImpulse: 0, bubbles: 0,
      audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
    }));
    try {
      for (const [remote, gap] of [[false, 1], [true, 1], [false, 0], [true, 0]]) {
        const r = await run(remote, gap);
        const ok = r.gapOk && r.idle && r.held && r.fresh && r.steps.every((n) => n > 0) && r.held.r > 0.02 && r.held.r < 0.12;
        /*
          "Does not turn" alone is passed by a press that pressed nothing (a
          gesture on the wrong cell, one the drain gate dropped), so the claim
          carries its first half too: held down, the pool is pushed out from
          the palm, by more than it drifted left alone.
        */
        const squeezed = ok && r.held.out > Math.max(0.003, 3 * Math.abs(r.idle.out));
        check(`a press${remote ? ' from a remote' : ''}${gap ? '' : ' with Thin Gap off'} squeezes the liquid out and does not turn it`,
          ok && squeezed && r.held.arc <= 0.002 + 2 * r.idle.arc,
          !r.gapOk ? `Thin Gap never went ${gap ? 'on' : 'off'}`
            : !ok ? `nothing to follow: the pool ${r.held ? `${r.held.r.toFixed(3)} from the palm` : 'not found'}, steps ${r.steps.join(', ')}, readbacks ${r.fresh ? 'landing' : 'stalled'}`
            : `the pool ${r.held.r.toFixed(3)} from the palm turned ${r.held.arc.toFixed(4)} round it held down over ${r.steps[1]} steps and moved ${r.held.out >= 0 ? '+' : ''}${r.held.out.toFixed(4)} outward; left alone before, ${r.idle.arc.toFixed(4)} over ${r.steps[0]}`);
      }
    } finally {
      await page.evaluate((b) => window.chromaglassSettings?.({ ...b }), quietBefore);
    }
  }
} finally {
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
