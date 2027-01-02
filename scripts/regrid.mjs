#!/usr/bin/env node
/**
 * The plate's liquids carried across a new grid, measured on the GPU solver
 * alone (scripts/lab.mjs). PLAN 9w.
 *
 *   npm run regrid
 *
 * The quality governor moves the solver to another grid whenever the frame
 * time crosses a rung, and the app builds a new solver for it. The dye and
 * the flow were always carried across, through the CPU's 192² arrays; the
 * liquids that live only on the GPU were not. The ferrofluid was simply gone
 * on the new grid, and the app poured the look's ring in its place whenever
 * Ferrofluid was up: a pool dragged into a shape came back as the ring, and
 * ferrofluid the owner poured from the bottle on Classic came back as a ring
 * nobody poured. Since the Magnet moves only what is on the plate (9y), a
 * pool lost that way mid-show left the magnet nothing to hold. The oil, soap
 * and acidity of the mix and the two reactions went the same way, with
 * nothing poured back at all.
 *
 * Now the old solver hands those fields to the new one on the GPU
 * (handOver, takeOver and the carryArea kernel in src/gpu/fluid.ts), and the
 * lab moves its grid the way the app does (lab.regrid). What this asks:
 *
 *   1. moved down a rung (384² to 256², the governor falling behind), the
 *      ferrofluid on the new grid is the same amount, to the rounding, as
 *      what was poured and played on the old one; each new cell is exactly
 *      the area-weighted mean of the old cells under it (worked out here in
 *      JavaScript from the old field, so the kernel is held to the
 *      definition, not to itself); and it is the same shape in the same
 *      place: the black where it was, its middle within a cell. The same
 *      move with nothing handed over is the control, and reads an empty
 *      plate, so the measure can tell the two
 *   2. moved back up (256² to 384²), the same again, the shape within a
 *      coarse cell of the field it left
 *   3. the new solver plays on with it: the phase stage runs (phaseIsLive),
 *      no liquid is made or lost over two seconds of steps, and the edge is
 *      as sharp as it was before the moves. (Measured while writing this, at
 *      384² and 256²: 1.199 part-full cells per black cell before the moves,
 *      1.200 just moved back up, 1.072 after the steps; the separation holds
 *      its own edge width, so a move barely softens it.)
 *   4. the mix (oil poured as bodies, soap, acid) comes across in the same
 *      amounts and places, cell for cell as 1 asks of the ferrofluid (its
 *      own pipeline and branch), with Oil Bodies' tally of the oil poured,
 *      and plays on: the oil moves
 *   5. the two reactions (the BZ waves, the Liesegang gel) come across as
 *      they were, value for value: their grids are the same size on every
 *      solver
 *   7. the poured liquids (PLAN 18d-10): a bottle of glycerine's species,
 *      a nonpolar oil's drop (its sign in liquids1.b, 15e-13) and a drop of
 *      soap, body, repel and weight come across a move down a rung (192² to
 *      128²) in the same amounts, each channel to 1% and its middle within a
 *      coarse cell, after three thin-gap steps that keep nine tenths of the
 *      oil's nonpolar sign (the carries' floor took all of it before the
 *      split), with the last bottle's tension and density, and the new
 *      solver carries them on three steps;
 *      the same move with nothing handed over loses them (the control: what
 *      the governor did to every poured liquid before)
 *   6. a carry offered to a solver on another device (as after a lost one)
 *      is refused: a bind of another device's textures is a validation
 *      error. (Only another device; a lost one is not made here.)
 *
 * What it is not: the app. Whether the app hands the carry over at the
 * governor's move, and stops laying the look's ring over it, is
 * `npm run magnet`'s last check, on the Mac (a new grid under ferrofluid
 * poured by hand on Classic keeps it, and lays no ring).
 *
 * No canvas, so it runs on any adapter that computes: a Mac's Metal in CI,
 * a Linux box's software WebGPU anywhere else.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** The area-weighted mean of an n² field onto m² cells, channel by channel (`ch` values a cell). */
function areaMean(data, n, m, ch = 1) {
  const out = new Float64Array(m * m * ch), r = n / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const x0 = i * r, x1 = x0 + r, y0 = j * r, y1 = y0 + r;
    for (let y = Math.floor(y0); y < Math.min(n, Math.ceil(y1)); y++) {
      const wy = Math.min(y1, y + 1) - Math.max(y0, y);
      for (let x = Math.floor(x0); x < Math.min(n, Math.ceil(x1)); x++) {
        const w = (Math.min(x1, x + 1) - Math.max(x0, x)) * wy;
        for (let c = 0; c < ch; c++) out[(i + j * m) * ch + c] += w * data[(x + y * n) * ch + c];
      }
    }
    for (let c = 0; c < ch; c++) out[(i + j * m) * ch + c] /= r * r;
  }
  return out;
}

/** What the plate holds of channel `c` (a share of its area), and where its middle is. */
function amount(data, n, ch = 1, c = 0) {
  let t = 0, cx = 0, cy = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = data[(x + y * n) * ch + c];
    t += v; cx += v * (x + 0.5) / n; cy += v * (y + 0.5) / n;
  }
  return { total: t / (n * n), x: t ? cx / t : 0, y: t ? cy / t : 0 };
}

/**
 * How much of the black (over half full) two fields share, the second read
 * at the first's cell centres: shared over either, 1 for the same shape.
 */
function overlap(a, na, b, nb) {
  let both = 0, either = 0;
  for (let y = 0; y < na; y++) for (let x = 0; x < na; x++) {
    const bx = Math.min(nb - 1, Math.floor((x + 0.5) / na * nb)), by = Math.min(nb - 1, Math.floor((y + 0.5) / na * nb));
    const p = a[x + y * na] > 0.5, q = b[bx + by * nb] > 0.5;
    if (p && q) both++;
    if (p || q) either++;
  }
  return either ? both / either : 0;
}

/** The edge: cells part full (between a tenth and nine tenths) per cell of black. */
function softness(data, n) {
  let grey = 0, black = 0;
  for (let i = 0; i < n * n; i++) { const v = data[i]; if (v > 0.1 && v < 0.9) grey++; if (v > 0.5) black++; }
  return black ? grey / black : Infinity;
}

const rel = (a, b) => Math.abs(a / b - 1);
const pct = (v) => `${(v * 100).toFixed(3)}%`;
/*
  The ferrofluid's stage, as a ferrofluid look runs it with no magnet over
  the plate: the separation that keeps its edge, and its own tension.
*/
const FERRO = { phaseSharp: 0.4, phaseTension: 0.18 };

const { page, close } = await openLab();
try {
  /*
    A shape no look pours: an L of drops and a lone pool, off the middle,
    played for a second so the edge is the solver's own and not the splat's.
  */
  const pour = () => page.evaluate(async (FERRO) => {
    for (let k = 0; k < 5; k++) lab.addPhase(0.22 + k * 0.06, 0.3, 0.06, 0.9);
    for (let k = 1; k < 4; k++) lab.addPhase(0.22, 0.3 + k * 0.07, 0.06, 0.9);
    lab.addPhase(0.7, 0.68, 0.1, 0.9);
    await lab.step(60, FERRO);
  }, FERRO);
  const phase = () => page.evaluate(() => lab.phase());
  const live = () => page.evaluate(() => lab.solver().phaseIsLive);

  // ── The control: the move as it was, nothing handed over ─────────────
  await page.evaluate(() => lab.create(384));
  await pour();
  const ctlBefore = await phase();
  const ctlMove = await page.evaluate(() => lab.regrid(256, false));
  const ctlAfter = await phase(), ctlLive = await live();

  // ── 1. Down a rung ───────────────────────────────────────────────────
  await page.evaluate(() => lab.create(384));
  await pour();
  const f384 = await phase();
  const down = await page.evaluate(() => lab.regrid(256));
  const f256 = await phase(), live256 = await live();
  const a384 = amount(f384.data, 384), a256 = amount(f256.data, 256);
  const want256 = areaMean(f384.data, 384, 256);
  let off256 = 0; for (let i = 0; i < want256.length; i++) off256 = Math.max(off256, Math.abs(want256[i] - f256.data[i]));
  const lap256 = overlap(f256.data, 256, f384.data, 384);
  const moved256 = Math.hypot(a256.x - a384.x, a256.y - a384.y) * 256;
  const ctl = amount(ctlBefore.data, 384), ctlNow = amount(ctlAfter.data, ctlAfter.n);
  console.log(`  poured and played at 384²: ${pct(a384.total)} of the plate, its middle at ${a384.x.toFixed(4)}, ${a384.y.toFixed(4)}`);
  console.log(`  moved to 256²: ${pct(a256.total)}, middle ${a256.x.toFixed(4)}, ${a256.y.toFixed(4)}; the most a cell is off the area mean ${off256.toExponential(2)}`);
  console.log(`  the control, moved with nothing handed over: ${pct(ctl.total)} before, ${pct(ctlNow.total)} after, phase stage ${ctlLive ? 'running' : 'off'}\n`);
  check('moved down a rung, the ferrofluid is all there, each cell the area mean of the old ones under it, in the same shape and place',
    down.taken && live256 && f384.n === 384 && f256.n === 256 && ctl.total > 0.02 && !ctlMove.handed && ctlNow.total === 0 && !ctlLive
      && a384.total > 0.02 && rel(a256.total, a384.total) < 1e-4 && off256 < 1e-5 && lap256 > 0.9 && moved256 < 1,
    `${pct(a384.total)} of the plate → ${pct(a256.total)} (${(rel(a256.total, a384.total) * 1e6).toFixed(1)} ppm); `
    + `cells off the area mean by at most ${off256.toExponential(1)}; black shared ${(lap256 * 100).toFixed(1)}%; middle moved ${moved256.toFixed(2)} cell; `
    + `with nothing handed over the same move leaves ${pct(ctlNow.total)}`);

  // ── 2. And back up ───────────────────────────────────────────────────
  const up = await page.evaluate(() => lab.regrid(384));
  const back = await phase(), liveBack = await live();
  const aBack = amount(back.data, 384);
  const wantBack = areaMean(f256.data, 256, 384);
  let offBack = 0; for (let i = 0; i < wantBack.length; i++) offBack = Math.max(offBack, Math.abs(wantBack[i] - back.data[i]));
  const lapBack = overlap(back.data, 384, f384.data, 384);
  const movedBack = Math.hypot(aBack.x - a384.x, aBack.y - a384.y) * 256;
  check('moved back up, the same amount again, within a coarse cell of the field it left',
    up.taken && liveBack && back.n === 384 && rel(aBack.total, a384.total) < 2e-4 && offBack < 1e-5 && lapBack > 0.9 && movedBack < 1,
    `${pct(aBack.total)} (${(rel(aBack.total, a384.total) * 1e6).toFixed(1)} ppm off the first); cells off the area mean by at most ${offBack.toExponential(1)}; `
    + `black shared with the field before the moves ${(lapBack * 100).toFixed(1)}%; middle ${movedBack.toFixed(2)} of a 256² cell from where it was`);

  // ── 3. And plays on ──────────────────────────────────────────────────
  await page.evaluate((FERRO) => lab.step(120, FERRO), FERRO);
  const played = await phase(), livePlayed = await live();
  const aPlayed = amount(played.data, 384);
  const soft0 = softness(f384.data, 384), softUp = softness(back.data, 384), softPlayed = softness(played.data, 384);
  /*
    phaseIsLive alone is a flag takeOver sets, not a stage that ran, and a
    total kept and an edge as sharp as before are both true of a field
    nobody stepped (the check-skeptic's control: with no steps this passed).
    So the steps must have changed it: the edge sharpened past where the
    move left it, and cells moved.
  */
  let stepped = 0; for (let i = 0; i < played.data.length; i++) stepped = Math.max(stepped, Math.abs(played.data[i] - back.data[i]));
  check('the new solver plays on with it: nothing made or lost, and the edge as sharp as before the moves',
    livePlayed && played.n === 384 && rel(aPlayed.total, aBack.total) < 0.005 && softPlayed <= soft0 * 1.15
      && softPlayed < softUp * 0.95 && stepped > 0.01,
    `${pct(aBack.total)} → ${pct(aPlayed.total)} over 120 steps, a cell changing by up to ${stepped.toFixed(3)}; part-full cells per black cell ${soft0.toFixed(3)} before the moves, `
    + `${softUp.toFixed(3)} just moved back up, ${softPlayed.toFixed(3)} after the steps`);

  // ── 4. The mix ───────────────────────────────────────────────────────
  await page.evaluate(() => lab.create(384));
  await page.evaluate(async () => {
    const s = lab.solver();
    for (let k = 0; k < 6; k++) s.addMix(0.25 + 0.1 * k, 0.3 + 0.07 * (k % 3), 0.04, { oil: 1 });
    s.addMix(0.5, 0.7, 0.08, { soap: 0.8 });
    s.addMix(0.3, 0.75, 0.06, { acid: 0.7 });
    await lab.step(40, { oilTension: 0.6, surfactantFlow: 0.2, phIndicator: 1 });
  });
  const m384 = await page.evaluate(() => lab.chemistry('mix')), cover384 = await page.evaluate(() => lab.oilCover());
  await page.evaluate(() => lab.regrid(256));
  const m256 = await page.evaluate(() => lab.chemistry('mix')), cover256 = await page.evaluate(() => lab.oilCover());
  const chans = ['oil', 'soap', 'acid'];
  const was = chans.map((_, c) => amount(m384.data, 384, 4, c).total), now = chans.map((_, c) => amount(m256?.data ?? [], 256, 4, c).total);
  await page.evaluate(() => lab.step(40, { oilTension: 0.6, surfactantFlow: 0.2, phIndicator: 1 }));
  const mPlayed = await page.evaluate(() => lab.chemistry('mix'));
  const oilPlayed = amount(mPlayed.data, 256, 4, 0).total;
  const each = chans.map((c, k) => `${c} ${pct(was[k])} → ${pct(now[k])}`).join(', ');
  // Where, not only how much: a mix moved or flipped keeps its totals.
  const wantMix = areaMean(m384.data, 384, 256, 4);
  let offMix = Infinity;
  if (m256?.n === 256) { offMix = 0; for (let i = 0; i < wantMix.length; i++) offMix = Math.max(offMix, Math.abs(wantMix[i] - m256.data[i])); }
  // And it plays on: the oil itself moves (a frozen mix keeps its total too).
  let oilMoved = 0;
  if (m256?.n === 256 && mPlayed?.n === 256) for (let i = 0; i < m256.data.length; i += 4) oilMoved = Math.max(oilMoved, Math.abs(mPlayed.data[i] - m256.data[i]));
  check('the oil, soap and acidity come across in the same amounts and places, with the tally of oil poured, and play on',
    !!m256 && offMix < 1e-5 && oilMoved > 0.01 && was[0] > 0.01 && was[1] > 0.001 && was[2] > 1e-4
      && rel(now[0], was[0]) < 1e-4 && rel(now[1], was[1]) < 1e-4 && rel(now[2], was[2]) < 1e-4
      && cover256 === cover384 && cover384 > 0 && rel(oilPlayed, now[0]) < 0.005,
    `${each}; each cell within ${offMix.toExponential(1)} of the area mean; oil poured ${cover384.toFixed(4)} → ${cover256.toFixed(4)} of the plate; `
    + `the oil after 40 more steps ${pct(oilPlayed)}, a cell of it changing by up to ${oilMoved.toFixed(3)}`);

  // ── 5. The reactions ─────────────────────────────────────────────────
  await page.evaluate(() => lab.create(384));
  await page.evaluate(async () => {
    const s = lab.solver();
    s.addRxn(0.5, 0.5, 0.04, { bz: 0.9 });
    s.addRxn(0.53, 0.5, 0.04, { bzWake: 0.9 });
    s.addLiesegang(0.5, 0.5, 0.06, 4);
    await lab.step(40, { bzReaction: 1, liesegang: 1, dt: 0.004 });
  });
  const rx0 = await page.evaluate(() => lab.chemistry('rxn')), li0 = await page.evaluate(() => lab.chemistry('lies'));
  await page.evaluate(() => lab.regrid(256));
  const rx1 = await page.evaluate(() => lab.chemistry('rxn')), li1 = await page.evaluate(() => lab.chemistry('lies'));
  const chemLive = await page.evaluate(() => lab.solver().chemistryLive);
  const sameAs = (a, b) => !!a && !!b && a.n === b.n && a.data.length === b.data.length && a.data.every((v, i) => v === b.data[i]);
  const busy = (f) => (f ? f.data.filter((v, i) => i % 4 === 0 && v > 0.01).length : 0);
  check('the BZ waves and the Liesegang gel come across value for value',
    sameAs(rx0, rx1) && sameAs(li0, li1) && busy(rx0) > 50 && chemLive.rxn && chemLive.lies,
    `BZ ${rx0?.n}² with ${busy(rx0)} cells active, ${sameAs(rx0, rx1) ? 'identical' : 'changed'} on the new solver; `
    + `the gel ${li0?.n}², ${sameAs(li0, li1) ? 'identical' : 'changed'}; live on the new solver: BZ ${chemLive.rxn}, gel ${chemLive.lies}`);

  // ── 7. The poured liquids (PLAN 18d-10) ──────────────────────────────
  // A bottle of glycerine into the species, a nonpolar, light oil's drop
  // (its polarity in liquids1.b and its lightness in .g, 15e-13) and a drop
  // of soap, body, repel and weight (liquids0's four) into the forces'
  // fields, each off both axes, so a field laid back transposed or shifted
  // moves its middle. Three thin-gap steps carry them first, then the
  // governor's move down a rung, then three more on the new solver. Read at
  // the lab's own grid (L), so both sides are summed over the same cells.
  // At 192² and 128², where SwiftShader steps a thin gap in seconds.
  const THIN = { thinGap: 1, gapThickness: 0.45 };
  const pourLiquids = () => page.evaluate(async () => {
    lab.addSpecies(0.42, 0.38, 0.08, 1, 'glycerine');
    lab.solver().addLiquidDrop(0.6, 0.63, 0.06, { polarity: -0.9, weight: -0.2 }, 1);
    lab.solver().addLiquidDrop(0.36, 0.66, 0.06, { soap: 0.5, body: 1, repel: 0.4, weight: 0.3 }, 1);
  });
  // Each channel's total and its middle (x, y in cells of L).
  const sums = (d) => {
    const L = Math.round(Math.sqrt(d.length / 4)), t = [0, 0, 0, 0], mx = [0, 0, 0, 0], my = [0, 0, 0, 0];
    for (let k = 0; k < L * L; k++) for (let c = 0; c < 4; c++) { const v = d[k * 4 + c]; t[c] += v; mx[c] += v * (k % L); my[c] += v * Math.floor(k / L); }
    return { t, at: t.map((w, c) => (w > 0 ? [mx[c] / w, my[c] / w] : null)), L };
  };
  const liquids = async () => ({
    sp: sums(await page.evaluate(() => lab.field('species'))),
    l0: sums(await page.evaluate(() => lab.field('liquids0'))),
    l1: sums(await page.evaluate(() => lab.field('liquids1'))),
    // A bottle's soap lands in the mix's surfactant (.g) since 38c-2, where liquids0.r held it before (now always 0).
    mx: sums(await page.evaluate(() => lab.field('mix'))),
    poured: await page.evaluate(() => lab.solver()['speciesPoured']),
  });
  await page.evaluate(() => lab.create(192));
  await pourLiquids();
  const lq0 = await liquids();
  await page.evaluate(() => lab.regrid(128, false));
  const lqCtl = await liquids();
  await page.evaluate(() => lab.create(192));
  await pourLiquids();
  const lqLaid = await liquids();
  await page.evaluate((t) => lab.step(3, t), THIN);
  const lqA = await liquids();
  await page.evaluate(() => lab.regrid(128));
  const lqB = await liquids();
  await page.evaluate((t) => lab.step(3, t), THIN);
  const lqC = await liquids();
  // Each channel named: its total to 1% and its middle within a coarse cell (L/128 lab cells) across the move.
  // The bottle's soap is read in the mix's .g, where addLiquidDrop lays it since 38c-2 (liquids0.r, which
  // held it until then, is written 0 and would fail `t > 1e-3` for having nothing to carry, not for losing it).
  const named = [['sp', 0], ['sp', 1], ['mx', 1], ['l0', 1], ['l0', 2], ['l0', 3], ['l1', 1], ['l1', 2]];
  const coarse = lqA.sp.L / 128;
  const keptAll = named.every(([f, c]) => {
    const a = lqA[f], b = lqB[f];
    return a.t[c] > 1e-3 && Math.abs(b.t[c] / a.t[c] - 1) < 0.01 && Math.hypot(b.at[c][0] - a.at[c][0], b.at[c][1] - a.at[c][1]) < coarse;
  });
  const worst = Math.max(...named.map(([f, c]) => Math.abs(lqB[f].t[c] / lqA[f].t[c] - 1)));
  const playsOn = named.every(([f, c]) => lqC[f].t[c] > 0.9 * lqB[f].t[c]);
  const pouredKept = !!lqA.poured && !!lqB.poured && lqB.poured.sigma === lqA.poured.sigma && lqB.poured.rho === lqA.poured.rho;
  const lost = lqCtl.sp.t[0] < 1e-3 * lq0.sp.t[0] && lqCtl.l0.t[1] < 1e-3 * lq0.l0.t[1] && lqCtl.l1.t[2] < 1e-3 * lq0.l1.t[2];
  check('the poured liquids come across: the species, the bottle\'s soap in the mix, liquids0\'s body, repel and weight, and the oil\'s lightness and nonpolar sign, each to 1% and within a coarse cell of where they were, the last bottle\'s tension and density, and they play on; the control loses them',
    keptAll && playsOn && pouredKept && lost && lqA.l1.t[2] > 0.9 * lqLaid.l1.t[2] && lqLaid.l1.t[2] > 1e-3,
    `species share ${lqA.sp.t[0].toFixed(2)} → ${lqB.sp.t[0].toFixed(2)}, body ${lqA.l0.t[1].toFixed(2)} → ${lqB.l0.t[1].toFixed(2)}, worst channel off by ${(100 * worst).toFixed(3)}%; `
      + `nonpolar ${lqLaid.l1.t[2].toFixed(2)} laid, ${lqA.l1.t[2].toFixed(2)} after three carried steps, ${lqB.l1.t[2].toFixed(2)} moved, ${lqC.l1.t[2].toFixed(2)} three steps on; `
      + `tension ${lqA.poured?.sigma ?? 'none'} → ${lqB.poured?.sigma ?? 'none'}; with nothing handed over ${lqCtl.sp.t[0].toFixed(3)}, ${lqCtl.l0.t[1].toFixed(3)} and ${lqCtl.l1.t[2].toFixed(3)}`);

  // ── 6. Another device's carry ────────────────────────────────────────
  await page.evaluate(() => lab.create(384));
  await pour();
  const strangerHad = amount((await phase()).data, 384).total;
  const strangerTook = await page.evaluate(() => lab.strangerTakes(256));
  check('a carry from another device is refused',
    strangerHad > 0.02 && strangerTook === false && !(await live()),
    `${pct(strangerHad)} on the first device; the second ${strangerTook ? 'took it' : 'refused it'}`);

  // ── 8. A quiet pool across a grid move (PLAN 47g-21) ────────────────
  const qp = await page.evaluate(async () => {
    const direct = GPUComputePassEncoder.prototype.dispatchWorkgroups;
    let groups = 0;
    GPUComputePassEncoder.prototype.dispatchWorkgroups = function counted(x, y = 1, z = 1) { groups += x * y * z; return direct.call(this, x, y, z); };
    const workOf = async (steps, seconds, depth) => {
      groups = 0;
      await lab.step(steps, { magnetSeconds: seconds, layerDepth: depth });
      return groups / steps;
    };
    const pool = async () => {
      const solver = lab.solver(), f = solver.fields;
      if (!f.layer || !(f.layerMetres > 0)) return null;
      const data = await solver.readTexR32(f.layer);
      let sum = 0;
      for (const v of data) sum += v;
      return { mean: sum / data.length, metres: f.layerMetres };
    };
    try {
      await lab.create(192, 192);
      await lab.step(10, { magnetSeconds: 0.1, layerDepth: 0 });
      const bare = await workOf(10, 0.1, 0);
      await lab.create(192, 192);
      lab.setLayer(2, 1);
      const solve = (await workOf(10, 0.1, 1)) - bare;
      let quietW = Infinity, waited = 0;
      for (; waited < 100; waited += 10) {
        quietW = (await workOf(10, 0.1, 1)) - bare;
        if (quietW <= 0.05 * solve) break;
      }
      const before = await pool();
      const moved = await lab.regrid(128);
      const after = await pool();
      await lab.step(100, { magnetSeconds: 0.1, layerDepth: 1 });
      const later = await pool();
      return { bare, solve, quietW, waited, taken: moved.taken, before, after, later };
    } finally {
      GPUComputePassEncoder.prototype.dispatchWorkgroups = direct;
    }
  });
  check('a quiet pool twice its rest depth crosses a grid move with the same depth and water, still handed ten seconds on',
    qp.taken && qp.solve > 1000 && qp.quietW <= 0.05 * qp.solve
      && qp.before && qp.after && qp.later
      && Math.abs(qp.before.mean - 2) <= 0.005
      && Math.abs(qp.after.metres / qp.before.metres - 1) < 1e-6
      && Math.abs(qp.later.metres / qp.before.metres - 1) < 1e-6
      && Math.abs(qp.after.mean / qp.before.mean - 1) <= 0.005
      && Math.abs(qp.later.mean / qp.before.mean - 1) <= 0.005,
    `quiet after ${qp.waited} steps (${(100 * qp.quietW / Math.max(qp.solve, 1)).toFixed(1)}% of ${qp.solve.toFixed(0)} solve workgroups); `
      + (qp.after && qp.later
        ? `before ${qp.before?.mean.toFixed(4)} pools of ${(1000 * (qp.before?.metres ?? 0)).toFixed(3)} mm, moved ${qp.after.mean.toFixed(4)} of ${(1000 * qp.after.metres).toFixed(3)} mm, 10 s on ${qp.later.mean.toFixed(4)} of ${(1000 * qp.later.metres).toFixed(3)} mm`
        : `handed ${qp.after ? 'after move' : 'none after move'}, ${qp.later ? '10 s on' : 'none 10 s on'}`));
} finally {
  await close();
}

const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
