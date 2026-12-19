#!/usr/bin/env node
/**
 * Do the bubbles belong to the liquid they are in?
 *
 *   npm run bubbles
 *
 * The complaint was that they "stick out and don't blend". That is a claim
 * about pixels, so it is measured as one: for every bubble on the plate,
 * compare the disc it covers against the ring of plate immediately outside
 * it. A bubble that belongs is a lens — it bends and brightens what is behind
 * it, so it keeps the ground's *hue and saturation* and moves its luminance.
 * A bubble that is pasted on washes the colour out, because the light it adds
 * is neutral white that does not care what it lands on.
 *
 * Two numbers, both per-bubble and then averaged:
 *
 *   ΔS  saturation lost inside the bubble, as a fraction of the ring's
 *   Δh  hue shift between disc and ring, in degrees
 *
 * The gate: a bubble may not wash out more than a third of the local
 * saturation, nor shift the hue more than 25°. Luminance is deliberately not
 * gated — a bubble is *supposed* to be brighter.
 *
 * Runs on the GPU path (`?gpu=mid`). A software adapter classifies as
 * `software`, which the quality ladder pins to a single 256² rung on a
 * machine measuring software-rasterised frame times — so the override is
 * what keeps the run on a grid fine enough for the bubbles to be worth
 * measuring.
 */

import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { engineSide, workerQuery } from './engineside.mjs';
import { engineQuery, installFrameReader, isGpuEngine, settlePlate, waitForEngine, developPlate } from './frame.mjs';

const PORT = port(4321);
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  const line = `${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`;
  console.log(line);
  // Mirrored to stderr when stdout is a file: Node block-buffers it there, and
  // a run this slow (software rasterisation, six frames a second) looks hung
  // for minutes if nothing appears. In a terminal both go to the same place,
  // so the mirror would only double every line.
  if (!process.stdout.isTTY) process.stderr.write(line + '\n');
};

/*
  Its own server, and it must be its own.

  A previous run that was killed left a `vite preview` holding this port. The
  new run's server lost the race, `--strictPort` killed it quietly, and the
  browser happily loaded the *old bundle* from the survivor — so the harness
  spent three iterations measuring a build that did not contain the change it
  was checking. The port is now checked before anything is spawned, and an
  occupied one is a hard stop rather than a silent substitution.
*/
{
  const held = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(PORT, '127.0.0.1');
  });
  if (held) {
    console.error(`port ${PORT} is already in use — a previous run's preview server is still up.`);
    console.error(`kill it first, or this run would measure whatever build it is serving.`);
    process.exit(2);
  }
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], {
  detached: true, stdio: ['ignore', 'ignore', 'inherit'],
});
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* already gone */ } };
// `exit` alone is not enough: `timeout` sends SIGTERM, which ends this process
// without running exit handlers, and the preview server outlives it holding
// the port — which is how three runs ended up measuring a stale bundle.
process.on('exit', stop);
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });

await new Promise(r => setTimeout(r, 2500));

// `present`: on a Linux box with PW_WEBGPU, headed into Xvfb so the plate reads back (chromium.mjs, PLAN.md 19l).
const browser = await launchChromium(chromium, { present: true });

try {
  const page = await browser.newPage({ viewport: { width: 1060, height: 700 } });
  /*
    Where the engine is (PLAN 50c-2d). The bubbles, the air field and the
    density mirror are the engine's live objects, so every call on them goes
    to its side: the page itself on the default path, the engine's worker under
    `--worker`, where the page's report carries no methods. The sliders, the
    photographs (`__cgShot`, which since 50c-2d asks the worker for its frame)
    and the arithmetic on them stay on the page.
  */
  const eng = engineSide(page);
  await installFrameReader(page);
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic${engineQuery({ lockstep: true })}${workerQuery()}`, { waitUntil: 'load' });
  await eng.ready(240_000);
  // In software, the opening's first step first (25 to 100 s), then the Mac's nine seconds in steps (frame.mjs).
  await waitForEngine(page);
  await developPlate(page, 9000);

  // The bundle the page loaded must be the one just built. `bubbleUniforms`
  // was added alongside the change under test, so its absence means the page
  // is serving an older build — the exact failure that wasted three runs.
  const fresh = await eng.evaluate(() => typeof window.chromaglassDebug?.().bubbleUniforms === 'function');
  check('the page is running the build that was just made', fresh,
    fresh ? 'bubbleUniforms present' : 'stale bundle — rebuild, or a stray preview server is answering');

  /*
    `gpu=mid`, not `gpu=weak`: weak starts the quality ladder at its bottom
    rung, so a governor measuring software-rasterised frame times has nowhere
    to step down to and the run spends its whole length at 256², where a
    bubble is a handful of cells across. `mid` starts at 384², which has
    somewhere to fall to and is fine enough to measure.
  */
  const engine = await eng.evaluate(() => window.chromaglassDebug?.().engine ?? null);
  check('the GPU solver is the one being measured', isGpuEngine(engine), engine ?? 'no debug hook');
  if (!isGpuEngine(engine)) throw new Error('not on the GPU path — nothing below would mean anything');

  /*
    What does a bubble do to the picture?

    Two earlier versions of this check tried to work out where each bubble
    landed on screen and sample a disc and a ring around it. Both were wrong
    about the mapping — fluid UV reaches the canvas through a rotation and a
    1.5×max(w,h) scale — and both were noisy enough that the same build
    measured 43° one run and 0.1° the next. A check that disagrees with itself
    cannot tell a fix from a coincidence.

    So the plate is frozen and photographed twice: once with bubbles on it and
    once with the same plate bare. Every pixel that changed is, by
    construction, a bubble pixel, and its own "before" is the liquid that was
    underneath it. No geometry, no guessing, and the comparison is exactly the
    one the complaint was about: does what the bubble draws still look like
    the liquid it is in?
  */
  /*
    Photographs come from Playwright, and the arithmetic happens in the page.

    Three earlier versions of this got it wrong in ways worth recording.
    The first read the canvas back with `drawImage`, which a presented canvas
    answers with black, so the gates dutifully reported "100% of the
    saturation lost". The second shipped both images back over CDP as plain
    arrays — 2.2 million JSON numbers, twice — and never finished. The third
    froze the plate with F to hold it still, and froze it so completely that
    the compositor stopped producing frames: all three screenshots came back
    byte-identical, so the bubbles "changed 0 pixels".

    What works: slow the plate down instead of stopping it, photograph it
    bare, put bubbles on it, photograph it again, and check that the first
    two bare shots agree before believing the third. Slowing rather than
    stopping is why the hold-still gate is a tolerance and not a zero.
  */
  const setSlider = (testId, value) => page.evaluate(({ testId, value }) => {
    const input = document.querySelector(`[data-testid="${testId}"] input`);
    if (!input) return false;
    // React listens on 'input' and tracks the value itself, so a bare
    // assignment is swallowed; the native setter is what it notices.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
      .set.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }, { testId, value });
  /*
    A control is drawn once on a tab (`drawnElsewhere` in lib/deskLayout.ts):
    with the Rides out, Speed and Evolve Speed are theirs and not the
    Recipe's, so the control is looked for on the Rides first.
  */
  const setControl = async (key, value) => await setSlider(`ride-${key}`, value) || await setSlider(`recipe-${key}`, value);

  // Only the plate, not the desk around it. A full-page shot at 1200x800 is
  // a megapixel of mostly-static UI to encode, decode and walk three times
  // over, which under software rasterisation took longer than the run's own
  // timeout. The preview box is the only part any of this is about.
  /*
    The canvas reads back directly, and the arithmetic happens in the page.

    This took four wrong turns worth writing down. Reading the canvas with
    `drawImage` came back black, so the harness moved to page screenshots;
    those shipped 2.2 million pixel values over CDP twice and never finished;
    computing in-page fixed that but `locator.screenshot()` waits for the
    element to be "stable", which over a canvas repainting six times a second
    never resolves. The whole detour was unnecessary: the context is created
    with `preserveDrawingBuffer: true` (LiquidVisualizer.tsx), so the canvas
    has been readable at any moment all along.

    What crosses the wire now is a handful of numbers.
  */
  // `scripts/frame.mjs` keeps the picture in the page under the same name
  // this harness has always used, and photographs it the way the engine in
  // front of it requires — a presented WebGPU canvas answers `drawImage`
  // with black, which is the fifth way this could have gone wrong.
  const grab = (slot) => page.evaluate((s) => window.__cgShot(s), slot);

  const movedBetween = (a, b) => page.evaluate(({ a, b }) => {
    const A = window.__shots[a].data, B = window.__shots[b].data;
    let n = 0;
    for (let i = 0; i < A.length; i += 4) {
      if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 10) n++;
    }
    return { n, total: A.length / 4 };
  }, { a, b });

  // Let a look develop on the plate first — a bubble over bare glass has
  // nothing to blend into and would flatter any version of this shader.
  // Developed, not settled: the age of the plate is what this wait is for.
  await developPlate(page, 9000);
  const slowed = await setControl('globalSpeed', 0.005) && await setControl('automateRate', 0);
  check('the plate can be slowed down to be photographed', slowed, slowed ? 'Speed and Evolve on the bench' : 'no recipe sliders found');
  await eng.evaluate(() => window.chromaglassDebug().bubbles.clear());
  await settlePlate(page, 1500);

  /*
    Three photographs, bracketing the bubbles.

    Two is not enough. The bare shot and the bubbled shot are seconds apart —
    placing twelve bubbles means a `page.evaluate` behind a render loop doing
    six frames a second — and in that gap the plate drifts. The first version
    of this counted 375,000 changed pixels for twelve bubbles covering maybe
    7% of the plate, and reported that a bubble *gains* 10% saturation, which
    is drift talking, not optics.

    So the bubbles are bracketed: bare, bubbled, bare again. A pixel counts as
    a bubble pixel only if the two bare shots agree with each other there (the
    plate did not move) and the bubbled shot differs from both (something was
    drawn on it). Everything the liquid did on its own is excluded by
    construction rather than by tolerance.
  */
  await grab('bareBefore');
  // The Mac's 1.2 s in its 72 steps, not a twentieth of them: how far a slowed
  // plate moves in that window is the line below's whole question.
  await developPlate(page, 1200);
  await grab('bareAgain');
  const still = await movedBetween('bareBefore', 'bareAgain');
  // A slowed plate is not a stopped one: the lamp wanders, the gel wheel
  // turns and the second layer drifts on wall-clock time, none of which the
  // speed slider governs, and in 1.2 seconds that moves a few percent of a
  // smooth gradient past this test's threshold. Ten runs on an M4 across two
  // builds measured 29,564 to 59,543 of 742,000 — 4.0% to 8.0% — so a gate at
  // 5% failed about two runs in three while nothing was wrong.
  //
  // What the bracket needs is not a still plate but enough still *pixels*,
  // and it excludes the ones that moved by construction. So the gate is set
  // where it still catches the thing that would ruin the measurement — a
  // plate running at full speed, which moves most of the frame — and not the
  // drift the bracket was built to tolerate.
  check('the plate holds nearly still while it is photographed',
    still.n < still.total * 0.15,
    `${still.n} of ${still.total} pixels moved between two shots of the same plate`);

  const colour = await page.evaluate(() => {
    const A = window.__shots.bareBefore.data;
    let n = 0;
    for (let i = 0; i < A.length; i += 4) {
      const mx = Math.max(A[i], A[i + 1], A[i + 2]), mn = Math.min(A[i], A[i + 1], A[i + 2]);
      if (mx > 40 && (mx - mn) / mx > 0.25) n++;
    }
    return n;
  });
  check('there is coloured liquid on it to blend into', colour > 20000, `${colour} saturated pixels`);

  // Bubbles on the thickest dye, which is where they are supposed to gather.
  const placed = await eng.evaluate(() => {
    const d = window.chromaglassDebug();
    d.bubbles.clear();
    const N = d.gridSize;
    const dens = d.fluids?.[0]?.readDensity;
    if (!dens) return 0;
    const cells = [];
    for (let y = 8; y < N - 8; y += 3) for (let x = 8; x < N - 8; x += 3) cells.push([x, y, dens[x + y * N]]);
    cells.sort((a, b) => b[2] - a[2]);
    const put = [];
    for (const [x, y] of cells) {
      if (put.length >= 12) break;
      if (put.some(([px, py]) => Math.hypot(px - x, py - y) < N * 0.09)) continue;
      put.push([x, y]);
      d.bubbles.spawn(x, y, N * 0.045, 1, 0);
      // Born already grown: pack() ramps opacity over the first 0.35s of life.
      d.bubbles.bubbles[d.bubbles.bubbles.length - 1].age = 1.0;
    }
    return put.length;
  });
  check('the bubbles are on dye, not on bare glass', placed >= 8, `${placed} placed on the thickest cells`);

  // Developed too: a bubble is a hole the air opens in the dye over steps, and
  // the lines below read how far it has opened (in software, at settlePlate's
  // three steps against the Mac's 54, 14 of 850 bubble pixels were lit).
  await developPlate(page, 900);
  const told = await eng.evaluate(() => window.chromaglassDebug().bubbleUniforms());
  check('and the shader is told about them',
    told.count >= 8 && told.strength > 0.05,
    `count ${told.count}, strength ${told.strength.toFixed(2)}, setting ${told.amount}`);
  await grab('withBubbles');

  /*
    The dye under a bubble is gone (H6 · A).

    This is the claim H6 makes, stated where it can be measured without
    guessing: the air field says which cells a bubble stands on, and the
    CPU's density mirror says how much dye is in them. Both are in grid
    coordinates, so nothing has to be mapped.

    It was written against the *picture* first — inside a bubble against a
    ring of liquid around it — and the control caught that immediately: the
    ratio came out the same with the bubbles there and with them gone, which
    means the measurement was not finding them. The plate is drawn through a
    dish, aspect-corrected and offset per layer, so a straight grid-to-pixel
    map lands nowhere near. Reimplementing that mapping in a harness would be
    a second copy of it to keep right.

    How it *looks* is judged by looking, which is what the pictures in the
    pull request are for. What a harness can hold is the physics, and the
    physics is that there is no liquid where the air is.
  */
  const hole = await eng.evaluate(async () => {
    const d = window.chromaglassDebug();
    const field = await d.readAir();
    const dens = d.fluids?.[0]?.readDensity;
    const G = d.gridSize;
    if (!field || !dens) return null;
    const { n, data } = field;
    const step = n / G;                     // solver cells per logical cell
    const air = (gx, gy) => data[Math.round(gy * step) * n + Math.round(gx * step)];
    const D = 6;                            // logical cells: past the rim, still the same liquid
    const spots = [];
    let inD = 0, outD = 0, k = 0;
    for (let y = D; y < G - D; y++) {
      for (let x = D; x < G - D; x++) {
        if (air(x, y) <= 0.7) continue;
        const ring = [[D, 0], [-D, 0], [0, D], [0, -D]]
          .filter(([dx, dy]) => air(x + dx, y + dy) < 0.02)
          .map(([dx, dy]) => dens[(x + dx) + (y + dy) * G]);
        if (ring.length < 2) continue;
        spots.push([x, y]);
        inD += dens[x + y * G];
        outD += ring.reduce((p, q) => p + q, 0) / ring.length;
        k++;
      }
    }
    window.__holeSpots = spots;
    window.__holeG = G;
    return { k, inD: k ? inD / k : 0, outD: k ? outD / k : 0 };
  });

  check('a bubble is found standing on liquid, with liquid around it',
    hole !== null && hole.k > 30, hole === null ? 'no air field or no density mirror' : `${hole.k} cells`);
  if (hole && hole.k > 30) {
    /*
      A hole holds no liquid. That is the whole of H6 as a number, and it is
      the piece that is not finished: the interior thins to about 0.7 of its
      surroundings and stops.

      The exchange in `airExclude` flows dye between cells by their
      difference in air, so it empties the rim and cannot touch the middle,
      where the air is uniform and there is no difference to flow down. The
      mechanism that reaches the middle is the plan's **divergence source at
      the rim**: the liquid is pushed aside as the bubble grows, and the
      advection that already runs carries the dye out on it.

      Adding a velocity down the air gradient does *not* work, and it is
      worth writing down why: a gradient field is precisely what the pressure
      projection exists to remove, so the next projection cancels it. The
      source has to go into the divergence the projection solves, not into
      the velocity afterwards.

      This check is left failing rather than loosened. It states what a
      bubble is, and until the divergence source lands it is not yet true.
    */
    check('and there is no dye left under it',
      hole.inD < hole.outD * 0.25,
      `${hole.inD.toFixed(3)} under the bubbles against ${hole.outD.toFixed(3)} around them ` +
      `— the rim empties, the middle needs the divergence source (H6, bubbles-plan A)`);
  }

  // …and straight back off again, so the "after" is as close in time as the
  // machine allows.
  await eng.evaluate(() => window.chromaglassDebug().bubbles.clear());
  await settlePlate(page, 400);
  await grab('bareAfter');
  /*
    And then however long it takes, which is the number worth having.

    400ms was enough while the exclusion was a neighbour exchange, because
    that only ever moved dye one cell and clearing the bubbles let it step
    straight back. The exclusion is a multiply now -- the only operator that
    reaches the middle of a bubble -- and the dye it displaces is put back as
    a ring outside the rim, so closing a hole means advecting that ring
    inward on a plate deliberately slowed to a crawl for the photographs.

    A fixed wait was tried and is the wrong instrument: eight seconds is
    plenty at a preset's own speed of 0.009 and nowhere near enough at the
    0.005 this harness pins, so the check failed on the clock rather than on
    the physics. It polls instead, and prints the time. How long a popped
    bubble takes to give the plate its colour back is a property of the
    plate, not a tolerance to be tuned until it passes.
  */

  /*
    The control: the same cells, with the bubbles gone.

    Without it, "no dye under the bubbles" could be measuring a plate that
    happens to be thin where they landed — and the first version of this
    check, written against the picture, failed exactly that way: it read the
    same ratio with the bubbles there and with them cleared, which is how it
    was caught.
  */
  if (hole && hole.k > 30) {
    const refill = async () => eng.evaluate(() => {
      const d = window.chromaglassDebug();
      const dens = d.fluids?.[0]?.readDensity;
      const spots = window.__holeSpots ?? [];
      const G = window.__holeG ?? 0;
      if (!dens || !G || !spots.length) return null;
      const D = 6;
      let inD = 0, outD = 0, k = 0;
      for (const [x, y] of spots) {
        inD += dens[x + y * G];
        outD += (dens[(x + D) + y * G] + dens[(x - D) + y * G]
               + dens[x + (y + D) * G] + dens[x + (y - D) * G]) / 4;
        k++;
      }
      return { inD: inD / k, outD: outD / k, k };
    });
    /*
      And the plate let go of, first.

      This check could not pass and it was not the physics. The harness pins
      the plate at a globalSpeed of 0.005 so it holds still for the
      photographs, and a hole closes by the liquid flowing back into it --
      advection, on a plate deliberately stopped, in a look whose diffusion
      is measured at zero. So the check asked the dye to move on a plate held
      still on purpose, waited twenty-four seconds for it, and reported the
      freeze as a defect in the bubbles.

      The speed goes back to something a plate runs at for this one check.
      That is not a loosened gate: it is the difference between measuring the
      liquid and measuring the tripod.
    */
    await setControl('globalSpeed', 0.05);
    let flat = await refill(), took = 0;
    for (const t of [2, 4, 6, 8, 10, 12, 15, 18, 21, 24]) {
      if (flat && flat.inD > flat.outD * 0.5) break;
      await settlePlate(page, (t - took) * 1000);
      took = t;
      flat = await refill();
    }
    check('and the dye comes back once they are gone',
      flat !== null && flat.inD > flat.outD * 0.5,
      flat === null ? 'no cells kept'
        : `${flat.inD.toFixed(3)} against ${flat.outD.toFixed(3)} over ${flat.k} cells, ` +
          `${took}s after the pop (the ring advects back in)`);
  }

  const report = await page.evaluate(() => {
    const P = window.__shots.bareBefore.data;   // before
    const Q = window.__shots.bareAfter.data;    // after
    const B = window.__shots.withBubbles.data;  // with
    const hsv = (r, g, b) => {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
      let h = 0;
      if (c > 1e-6) {
        if (mx === r) h = ((g - b) / c) % 6;
        else if (mx === g) h = (b - r) / c + 2;
        else h = (r - g) / c + 4;
        h *= 60; if (h < 0) h += 360;
      }
      return { h, s: mx < 1e-6 ? 0 : c / mx, v: mx };
    };
    const d3 = (X, Y, i) =>
      (Math.abs(X[i] - Y[i]) + Math.abs(X[i + 1] - Y[i + 1]) + Math.abs(X[i + 2] - Y[i + 2])) / 255;

    let n = 0, hueShift = 0, hueWeight = 0, lumGain = 0, worstSat = -1, worstHue = -1;
    let changed = 0, drifted = 0, biggest = 0;
    let lit = 0;
    // [how bright the plate was here, how much brighter the bubble made it]
    const pairs = [];
    // [light the bubble added here, saturation lost here]
    const satPairs = [];
    for (let i = 0; i < B.length; i += 4) {
      if (d3(P, Q, i) > 0.03) { drifted++; continue; }        // the plate moved here: not evidence
      const dp = d3(B, P, i), dq = d3(B, Q, i);
      const delta = Math.min(dp, dq);
      if (delta > biggest) biggest = delta;
      if (delta < 0.02) continue;                             // nothing drawn here
      changed++;
      const ar = Q[i] / 255, ag = Q[i + 1] / 255, ab = Q[i + 2] / 255;
      const br = B[i] / 255, bg = B[i + 1] / 255, bb = B[i + 2] / 255;
      const a = hsv(ar, ag, ab), b = hsv(br, bg, bb);
      if (a.s < 0.25 || a.v < 0.1) continue;   // near-grey or near-black under it: nothing to wash out

      /*
        What separates a hole from paint: how the light it adds depends on
        what was in the way.

        This used to take the angle between the light the bubble adds and the
        ground's own colour, on the reasoning that neutral white on a red
        plate is a wide angle and light carrying the dye's colour is a narrow
        one. That was right while a bubble *shaded over* the dye, and it is
        the wrong question now, in a way that got worse the better the
        feature got.

        A backlit dish filters the lamp through the dye: red dye passes red
        and absorbs green and blue, so the ground is nearly (r, 0, 0). A hole
        passes the lamp unfiltered. So the light a *correct* hole adds is
        nearly (0, g, b) — the complement of the ground, ninety degrees from
        it, which is the "worst 90.0" that showed up in every run. The check
        failed hardest on the most physically correct hole, and no choice of
        reference fixes that, because the claim itself is false: light through
        a hole is the lamp's, not the liquid's.

        The claim it was standing in for — that a bubble does not wash the
        colour out of the picture — is already held by the two checks beside
        it, on saturation and on hue, which measure the finished pixel.

        So this asks the thing those two cannot. **Paint adds the same light
        wherever it lands; a hole reveals the lamp in proportion to how much
        dye was stopping it.** Pair each pixel's gain in brightness with how
        thick the dye under it was, split at the median, and a hole brightens
        the thick half more than the thin. A pasted highlight does not care.
      */
      const gndLum = 0.299 * ar + 0.587 * ag + 0.114 * ab;
      const bubLum = 0.299 * br + 0.587 * bg + 0.114 * bb;
      if (bubLum - gndLum > 0.01) { pairs.push([gndLum, bubLum - gndLum]); lit++; }

      let dh = Math.abs(b.h - a.h); if (dh > 180) dh = 360 - dh;
      const sl = (a.s - b.s) / a.s;
      /*
        The interior and the rim are different claims, and averaging them was
        measuring neither.

        A flat mean over the whole footprint reads whatever mixture of the
        two happens to fall in the sample, and that mixture moves with where
        twelve bubbles land on a drifting plate: 2%, 8%, 9%, 10% and 39% on
        one build, against a gate of a third. Weighting by the light added
        made it *stable* at 51-56% and consistently failing, which is the
        useful result — it was then measuring the interiors, and **a real
        hole is supposed to desaturate there.** The interior is the lamp
        coming through unfiltered; that is the whole of H6.

        What must not wash out is the picture: the rim, and the liquid the
        bubble sits in. So the two are split by how much light the bubble
        added — the half it barely touched is the rim — and the claim is
        made about that half. The core's figure is printed beside it, not
        gated, because there is no number it ought to hold.
      */
      satPairs.push([Math.max(0, b.v - a.v), sl]);
      lumGain += (b.v - a.v) / Math.max(a.v, 1e-3);
      worstSat = Math.max(worstSat, sl);
      /*
        Hue only counts where there is a hue.

        The filter above asks that the *ground* be coloured, which is not
        enough: a pixel the bubble lightens toward grey has no meaningful hue
        of its own, and the angle between an arbitrary hue and a real one is
        up to 180 degrees. Every run of this reported "worst 180.0", and the
        mean read 32.3 and then 4.9 on the same build, because how many of
        those pixels fell inside the bubbles varied with where they landed.

        So the shift is weighted by the saturation that survives, and a pixel
        the bubble has washed to grey contributes nothing to the angle rather
        than contributing noise. It is still caught, by `satLost` beside it,
        which is the check for washing colour out and does not need a hue to
        do its job.
      */
      const hw = Math.min(a.s, b.s);
      if (hw > 0.12) {
        hueShift += dh * hw; hueWeight += hw;
        worstHue = Math.max(worstHue, dh);
      }
      n++;
    }
    return { n, changed, drifted, biggest, total: B.length / 4,
      lit,
      /*
        The median split. Thick dye is dark dye — it is stopping more of the
        lamp — so the darker half of the ground is the thick half, and a hole
        should brighten it more.
      */
      ...(() => {
        if (pairs.length < 40) return { thickGain: 0, thinGain: 0 };
        const byGround = [...pairs].sort((u, v) => u[0] - v[0]);
        const half = Math.floor(byGround.length / 2);
        const mean = (xs) => xs.reduce((t, q) => t + q[1], 0) / xs.length;
        return { thickGain: mean(byGround.slice(0, half)), thinGain: mean(byGround.slice(half)) };
      })(),
      ...(() => {
        if (satPairs.length < 40) return { satLost: 0, satCore: 0 };
        const byGain = [...satPairs].sort((u, v) => u[0] - v[0]);
        const half = Math.floor(byGain.length / 2);
        const mean = (xs) => xs.reduce((t, q) => t + q[1], 0) / xs.length;
        // The half it barely lit is the rim; the half it lit hardest is the core.
        return { satLost: mean(byGain.slice(0, half)), satCore: mean(byGain.slice(half)) };
      })(), hueShift: hueWeight ? hueShift / hueWeight : 0, lumGain: n ? lumGain / n : 0,
      worstSat, worstHue };
  });

  /*
    A hole is not measured by taking it away (H6 · A).

    This check used to difference the plate against itself with the bubbles
    cleared, and exclude whatever had moved in between as drift. That worked
    while a bubble was *shading over* the dye: clearing it changed only the
    pixels it had shaded.

    A bubble is a hole in the liquid now. Clearing one lets the dye back in,
    so the difference is enormous and real — 292,500 pixels on the run that
    caught this — and almost everything the check wanted to look at was
    thrown away as drift. It was not wrong about the plate. It was asking a
    question that no longer means anything.

    So it stops differencing and reads one frame. Three claims, each about
    what a hole *is*, and each measurable where the bubble is rather than
    where it was:
  */
  /*
    Pixels of the Mac's frame. The two floors were set on a 1060×700 page at
    one device pixel a pixel, 742,000 of them, which is every Mac run's frame.
    A cloud session draws the same page at `dpr=0.25` (frame.mjs's
    `engineQuery`), 46,375 pixels, so the same bubbles there are a sixteenth
    of the count: the first run with a developed plate read 347 drawn on, 0.75%
    of its frame, against the Mac's floor of 0.40%, and was red on arithmetic.
    So the floors are the same share of whatever frame was read, never more
    than the Mac's own: on a Mac the scale is exactly 1 and nothing moves.
  */
  const MAC_FRAME = 1060 * 700;
  const ofFrame = (px) => px * Math.min(1, report.total / MAC_FRAME);
  const drawnFloor = ofFrame(3000), onLiquidFloor = ofFrame(800);
  check('the bubbles are actually drawn', report.changed > drawnFloor && report.n > onLiquidFloor,
    `${report.changed} pixels drawn on, ${report.n} of them over coloured liquid ` +
    `(${report.drifted} excluded as drift; biggest change ${report.biggest.toFixed(3)})` +
    (report.total < MAC_FRAME ? `; floors ${Math.round(drawnFloor)} and ${Math.round(onLiquidFloor)} of this ${report.total}-pixel frame` : ''));

  if (report.n > onLiquidFloor) {
    check('a bubble keeps the colour of the liquid it is in',
      report.satLost <= 1 / 3,
      `${Math.round(report.satLost * 100)}% of the local saturation lost at the rim, ` +
      `${Math.round(report.satCore * 100)}% in the core — the core is the lamp through a hole ` +
      `and is meant to lose it`);
    check('and does not shift its hue',
      report.hueShift <= 12,
      `${report.hueShift.toFixed(1)}° mean (worst ${report.worstHue.toFixed(1)}°)`);
    check('and it lets the lamp through rather than painting light on top',
      report.lit > ofFrame(500) && report.thickGain > report.thinGain * 1.15,
      `brightens the thick dye by ${report.thickGain.toFixed(3)} and the thin by ` +
      `${report.thinGain.toFixed(3)} over ${report.lit} lit pixels — paint would brighten both alike`);
    console.log(`     and it is brighter, as a lens should be: ${Math.round(report.lumGain * 100)}% more light`);
  }

  /*
    Where the air is (H6 · A).

    Last, because it clears the plate and puts a single bubble somewhere of
    its own choosing: every check above wants the twelve that were placed on
    the thickest dye, and this one wants to know exactly where one is.

    The air field is stamped by a render pass, and a render pass writes clip
    space, which is y-up where these textures are read y-down. A field
    flipped in y holds exactly the right amount of air, in exactly the right
    number of discs, of exactly the right size — and every question except
    *where* passes on it.

    So this puts one bubble somewhere deliberately off-centre in both axes,
    reads the whole field back, and asks where the air actually landed. The
    flipped position is named explicitly, because "near where I put it" and
    "nowhere near the mirror of where I put it" are two different claims and
    only the pair of them rules out the trap.
  */
  /*
    Half a second, and at least two of the plate's steps. The air field is
    drawn by the frame loop, so a read before a frame has run since the spawn
    (or the clear) reads a field that does not have it yet. On a Mac half a
    second is thirty frames and the steps change nothing; in a cloud session a
    frame is seconds long and half a second often holds none, and the first
    developed run there read "air at 0.32,0.13 against 0.33,0.20" (0.073 off,
    the bar 0.06). Five minutes at most, for a plate that has stopped.
  */
  await eng.evaluate(() => {
    window.__airSettles = async (ms) => {
      const steps = () => { const f = window.chromaglassDebug().fluids?.[0]; return f?.stepCount ?? f?.stepIndex; };
      const s0 = steps(), t0 = performance.now();
      while (performance.now() - t0 < ms
        || (typeof s0 === 'number' && steps() - s0 < 2 && performance.now() - t0 < 300_000)) {
        await new Promise((r) => setTimeout(r, 50));
      }
    };
  });
  {
    const air = await eng.evaluate(async () => {
      const d = window.chromaglassDebug();
      d.bubbles.clear();
      const N = d.gridSize;
      // A third across, a fifth down: distinct from its own mirror in both axes.
      const bx = Math.round(N * 0.33), by = Math.round(N * 0.20);
      d.bubbles.spawn(bx, by, N * 0.05, 1, 0);
      d.bubbles.bubbles[d.bubbles.bubbles.length - 1].age = 1.0;
      await window.__airSettles(500);
      const field = await d.readAir();
      if (!field) return null;
      const { n, data } = field;
      let peak = -1, px = -1, py = -1, total = 0;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const v = data[y * n + x];
          total += v;
          if (v > peak) { peak = v; px = x; py = y; }
        }
      }
      return { n, peak, px: px / n, py: py / n, want: { x: bx / N, y: by / N }, mean: total / (n * n) };
    });

    check('the air field has air in it at all', air !== null && air.peak > 0.2,
      air === null ? 'no field — the solver is not the GPU one' : `peak ${air.peak.toFixed(2)}, mean ${air.mean.toFixed(4)}`);

    if (air) {
      const near = Math.hypot(air.px - air.want.x, air.py - air.want.y);
      const mirrored = Math.hypot(air.px - air.want.x, air.py - (1 - air.want.y));
      check('and it is where the bubble was put', near < 0.06,
        `air at ${air.px.toFixed(2)},${air.py.toFixed(2)} against ${air.want.x.toFixed(2)},${air.want.y.toFixed(2)} — ${near.toFixed(3)} away`);
      check('and not at the mirror of it, which is what a flipped field looks like',
        mirrored > 0.12, `${mirrored.toFixed(3)} from the flipped position`);
    }

    // And the control: with nothing on the plate the field is empty. Without
    // this, a field that is simply full of air passes everything above.
    const empty = await eng.evaluate(async () => {
      const d = window.chromaglassDebug();
      d.bubbles.clear();
      await window.__airSettles(500);
      const field = await d.readAir();
      if (!field) return null;
      let peak = 0;
      for (const v of field.data) if (v > peak) peak = v;
      return peak;
    });
    check('and no air at all once the bubbles are gone', empty !== null && empty < 0.02,
      empty === null ? 'no field' : `peak ${empty.toFixed(4)} with an empty plate`);
  }
} finally {
  await browser.close();
  stop();
}

const passed = checks.filter(c => c.ok).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
