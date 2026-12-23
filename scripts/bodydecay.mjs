#!/usr/bin/env node
/**
 * The step's fade takes the water's colour only (PLAN 12-tv-loops-5u-b).
 *
 *   npm run bodydecay      (any adapter that computes: scripts/lab.mjs)
 *
 * With Oil Bodies on the dye is two liquids' colours: the oil's share in its
 * own field (oilDye) and the water's, the dye less that share. Every step's
 * `decay` (wgsl/fluid/dye.ts) fades the dye by Evaporation (S.evap), empties
 * whatever is past the dish's open rim and caps a cell's density at six. As
 * PR 1673 left it that kernel saw the dye alone: it faded the oil's colour
 * with the water's while the oil's share stood still, so the share stood
 * over the dye after it and the next bodyJoin filled the gap back from the
 * share (oil.ts): the oil was immune to the fade only by that refill, and the
 * water's colour lost the oil's fade on top of its own. Past the rim the dye
 * was emptied and the share was not, so the oil's colour came back there
 * every step, and the cap thinned the dye under a share it left whole. The
 * kernel now has a second build, `decayBodies`, that reads and writes the
 * share too: the fade takes the water's share only (an oil's pigment sits in
 * the oil, which does not evaporate, PLAN 12-tv-loops-5l), the rim empties
 * both, the cap scales both, and the fade opens no gap between them.
 *
 * The plate: Classic's liquid at 96² on the thin gap, ten oil drops with
 * amber in them and teal in the water (splitcarry's lay), a few cells laid
 * past six and colour in the corners past the open rim, Evaporation at 0.9
 * a step so a fade is plain in one dispatch. From that one start the page
 * dispatches the kernels itself, each into the spare textures and read back,
 * the start left as it was:
 *
 *   1. the plain fade fades the water-only cells by 0.9, so the step's
 *      uniform holds the Evaporation this check thinks it does
 *   2. `decayBodies` with no oil's share is the plain kernel to the bit:
 *      without Oil Bodies, and in every cell no oil is in, nothing changed
 *   3. the oil's share kept to the float in every cell inside the rim and
 *      under the cap, and the water's share faded by 0.9 there
 *   4. the fade opens no gap (the share over the dye) where the plain kernel
 *      opens one of more than OPENS (shown: what the old way did here)
 *   5. past the rim both fields empty, in more than a few cells that had
 *      colour
 *   6. a cell over six capped to six with the oil's part of it unchanged
 *   7. a real step with Oil Bodies dispatches `decayBodies` and one without
 *      dispatches `decay`
 *
 * Measured while writing this (software WebGPU, 96², rgba32float): 1: 0.9 to
 * 1e-7; 2: 0 apart; 3: the share 0 apart, the water 6e-8 of its largest cell
 * from 0.9 of itself; 4: 0 against the plain kernel's 5.40; 5: 1,984 cells
 * with colour past the rim, each with an oil's share, all empty after; 6: four
 * cells at eight times their colour (oil's part 1, 0.5, 0.2, 0.1) to 6, the
 * oil's part the same to 1e-7; 7: 1 and 1.
 */
import { openLab } from './lab.mjs';

const N = 96;
const EVAP = 0.9;
// The float's rounding on a sum of two products, by the dye's format.
const SAME = { rgba32float: 1e-6, rgba16float: 2e-3 };
// The gap the plain kernel must open on this plate for check 4 to mean anything.
const OPENS = 0.01;
// At least this many coloured cells past the rim for check 5.
const RIM_CELLS = 20;
// The cells laid over the cap: column, row, the oil's part of the colour.
const CAP_CELLS = [[48, 48, 1], [40, 52, 0.5], [55, 41, 0.2], [44, 37, 0.1]];
const TEAL = [1.1, 0.25, 0.35];
const AMBER = [0.1, 0.5, 1.5];

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
try {
  const base = await page.evaluate(() => {
    const s = lab.look('classic').settings;
    return { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
      oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate, turbScale: 0 };
  });
  if (!(base.oilBodies > 0)) throw new Error('Classic no longer turns Oil Bodies on: this check fades the oil\'s share, which only Oil Bodies keeps');

  const R = await page.evaluate(async ({ N, over, TEAL, AMBER, CAP_CELLS }) => {
    await lab.create(N, N);
    const s = lab.solver();
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 10; k++) s.addMix(0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd(), 0.04 + 0.04 * rnd(), { oil: 1 });
    // Steps until the bodies' build of the fade has compiled (until then the stage falls back to the plain one).
    for (let t = 0; t < 600 && !(s.oilDye && s.pipeline('decayBodies', s.dye.read.format)); t++) { await lab.step(1, over); await new Promise((r) => setTimeout(r, 50)); }
    // One real step with the bodies up, counting what the decay stage dispatches (7).
    const asked = [];
    const runTo = s.runTo;
    s.runTo = function (pass, name, ...rest) { if (name === 'decay' || name === 'decayBodies') asked.push(name); return runTo.call(this, pass, name, ...rest); };
    await lab.step(1, over);
    const withBodies = asked.splice(0).join(',');
    await lab.step(1, { ...over, oilBodies: 0 });
    const without = asked.splice(0).join(',');
    s.runTo = runTo;
    // The step whose uniform the dispatches below read: Evaporation as asked, Clear Surface off.
    await lab.step(1, over);
    const m = await s.readChemistry('mix');
    const d = new Array(N * N * 4).fill(0), o = new Array(N * N * 4).fill(0);
    let capped = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const c = j * N + i, x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5;
      const oil = Math.max(0, Math.min(1, m.data[c * 4]));
      // The plate's middle and its corners past the rim have colour; a ring between is left clear.
      const r = Math.hypot(x, y);
      if (r > 0.38 && r < 0.5) continue;
      // Past the rim the oil's share is laid whatever the mix holds there (the drops are inside),
      // half the colour, so check 5 sees both fields emptied and not an empty share left empty.
      // Four cells over the cap, at fixed places and oil's parts (all oil, half, a fifth, a
      // tenth), so fade-then-cap meets a mixed cell and not only a drop's middle.
      const capAt = CAP_CELLS.findIndex(([ci, cj]) => ci === i && cj === j);
      const f = r >= 0.5 ? 0.5 : capAt >= 0 ? CAP_CELLS[capAt][2] : oil;
      const k = capAt >= 0 ? (capped++, 8) : 1;
      for (let ch = 0; ch < 3; ch++) { d[c * 4 + ch] = k * (0.8 * (1 - f) * TEAL[ch] + 1.2 * f * AMBER[ch]); o[c * 4 + ch] = k * 1.2 * f * AMBER[ch]; }
      d[c * 4 + 3] = k * (0.8 * (1 - f) + 1.2 * f); o[c * 4 + 3] = k * 1.2 * f;
    }
    // Laid straight into the fields, so nothing between the lay and the dispatch moves them.
    const put = (tex, data) => {
      const f32 = tex.format === 'rgba32float';
      if (!f32) throw new Error(`the dye is ${tex.format}: this check lays it as 32-bit floats`);
      s.device.queue.writeTexture({ texture: tex }, new Float32Array(data).buffer, { bytesPerRow: N * 16 }, [N, N]);
    };
    put(s.dye.read, d);
    const zero = new Array(N * N * 4).fill(0);
    const read = async () => ({ dye: Array.from(await lab.field('dye')), oil: Array.from(await lab.field('oilDye')) });
    const ready = async (name) => {
      for (let t = 0; t < 600 && !s.pipeline(name, s.dye.read.format); t++) await new Promise((r) => setTimeout(r, 50));
      if (!s.pipeline(name, s.dye.read.format)) throw new Error(`${name} did not compile`);
    };
    await ready('decay'); await ready('decayBodies');
    const none = s.arg('none', [0, 0, 0, 0]);
    // One dispatch into the spare textures, swapped in to be read and swapped back: the start stays the start.
    const once = async (bodies) => {
      const enc = s.device.createCommandEncoder();
      const pass = enc.beginComputePass();
      /*
        The reads in the order the kernel binds them (wgsl/fluid/dye.ts, PLAN 38f-3): dye, vel, then the squeeze
        film's gap (@binding(4)) and the air's field (@binding(5), a blank one here: no bubbles are up), and for the
        bodies build the oil's share last (@binding(6)). The step's own call (fluid.ts, stage 'decay') passes the
        same list; with the two inserted heat bindings left out these dispatches failed bind-group validation.
      */
      const rd = [s.dye.read, s.vel.read, s.squeeze.read, s.blank('rgba')];
      if (bodies) s.runTo(pass, 'decayBodies', [s.dye.write, s.vel.write, s.oilDye.write], [...rd, s.oilDye.read], none);
      else s.run2(pass, 'decay', s.dye.write, s.vel.write, rd, none);
      pass.end();
      s.device.queue.submit([enc.finish()]);
      s.dye.swap(); s.vel.swap(); if (bodies) s.oilDye.swap();
      const out = await read();
      s.dye.swap(); s.vel.swap(); if (bodies) s.oilDye.swap();
      return out;
    };
    put(s.oilDye.read, zero);
    const plainNoOil = await once(false);
    const bodiesNoOil = await once(true);
    put(s.oilDye.read, o);
    const start = await read();
    const plain = await once(false);
    const bodies = await once(true);
    return { format: s.dyeFormat, capped, start, plain, plainNoOil, bodiesNoOil, bodies, withBodies, without, thin: s.thinGapLive };
  }, { N, over: { ...base, evapFactor: EVAP, surfaceClear: 0 }, TEAL, AMBER, CAP_CELLS });

  const g = (v) => Number(v).toPrecision(3);
  const tol = SAME[R.format] ?? 2e-3;
  console.log(`  the dye in ${R.format} at ${N}², the thin plate ${R.thin}`);
  const S = R.start, P = R.plain, B = R.bodies;
  const past = (c) => { const i = c % N, j = Math.floor(c / N); return Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) >= 0.5 || i === 0 || j === 0 || i === N - 1 || j === N - 1; };
  let big = 0;
  for (const v of S.dye) big = Math.max(big, Math.abs(v));

  // 1. The step's Evaporation is what this check set: the plain fade of water-only cells.
  let fadeOff = 0, waterCells = 0;
  for (let c = 0; c < N * N; c++) {
    if (past(c) || S.oil[c * 4 + 3] > 0 || !(S.dye[c * 4 + 3] > 0.5) || S.dye[c * 4 + 3] > 6) continue;
    waterCells++;
    for (let ch = 0; ch < 4; ch++) fadeOff = Math.max(fadeOff, Math.abs(P.dye[c * 4 + ch] - EVAP * S.dye[c * 4 + ch]));
  }
  check('the plain fade takes Evaporation off the water', R.thin && waterCells > 100 && fadeOff <= tol * big,
    `${waterCells} water-only cells, the largest off ${EVAP} of itself ${g(fadeOff)} (bar ${tol} of the largest cell ${g(big)})`);

  // 2. No share: the two builds the same to the bit.
  let same = 0;
  for (let k = 0; k < S.dye.length; k++) same = Math.max(same, Math.abs(R.plainNoOil.dye[k] - R.bodiesNoOil.dye[k]));
  let noShareOil = 0;
  for (const v of R.bodiesNoOil.oil) noShareOil = Math.max(noShareOil, Math.abs(v));
  const whole = S.dye.length === N * N * 4 && R.plainNoOil.dye.length === N * N * 4 && R.bodiesNoOil.dye.length === N * N * 4 && R.bodiesNoOil.oil.length === N * N * 4;
  check('with no oil\'s share decayBodies is the plain kernel', whole && same === 0 && noShareOil === 0,
    `largest difference ${g(same)}, the share written ${g(noShareOil)} (bar 0 each; ${whole ? 'every field read whole' : 'a field read short'})`);

  // 3. Inside the rim and under the cap: the share kept, the water faded.
  let oilOff = 0, waterOff = 0, oilCells = 0;
  for (let c = 0; c < N * N; c++) {
    if (past(c) || S.dye[c * 4 + 3] > 6) continue;
    if (S.oil[c * 4 + 3] > 0.1) oilCells++;
    for (let ch = 0; ch < 4; ch++) {
      const k = c * 4 + ch, w0 = S.dye[k] - S.oil[k], w1 = B.dye[k] - B.oil[k];
      oilOff = Math.max(oilOff, Math.abs(B.oil[k] - S.oil[k]));
      waterOff = Math.max(waterOff, Math.abs(w1 - EVAP * w0));
    }
  }
  check('the oil\'s share kept and the water\'s faded', oilCells > 100 && oilOff <= tol * big && waterOff <= tol * big,
    `${oilCells} cells with oil: the share ${g(oilOff)} apart, the water ${g(waterOff)} off ${EVAP} of itself (bar ${tol} of ${g(big)} each)`);

  // 4. The gap: the share over the dye after each kernel.
  const gapOf = (F) => { let m = 0; for (let k = 0; k < F.dye.length; k++) m = Math.max(m, F.oil[k] - F.dye[k]); return m; };
  const g0 = gapOf(S), gPlain = gapOf({ dye: P.dye, oil: S.oil }), gBodies = gapOf(B);
  check('the fade opens no gap between the dye and the oil\'s share', gPlain > OPENS && gBodies <= Math.max(g0, 0) + tol * big,
    `the share over the dye by ${g(gBodies)} after (${g(g0)} before); the plain kernel opens ${g(gPlain)} here (bar over ${OPENS}, the old way)`);

  // 5. Past the rim both empty.
  let rimCells = 0, rimOilCells = 0, rimLeft = 0;
  for (let c = 0; c < N * N; c++) {
    if (!past(c) || !(S.dye[c * 4 + 3] > 0.1)) continue;
    rimCells++;
    if (S.oil[c * 4 + 3] > 0.1) rimOilCells++;
    for (let ch = 0; ch < 4; ch++) rimLeft = Math.max(rimLeft, Math.abs(B.dye[c * 4 + ch]), Math.abs(B.oil[c * 4 + ch]));
  }
  check('past the open rim the dye and the share both empty', rimCells >= RIM_CELLS && rimOilCells >= RIM_CELLS && rimLeft === 0,
    `${rimCells} cells with colour past the rim, ${rimOilCells} with an oil's share (bar ${RIM_CELLS} each), the most left in either ${g(rimLeft)} (bar 0)`);

  // 6. The cap scales both.
  let capCells = 0, capOff = 0, partOff = 0;
  for (let c = 0; c < N * N; c++) {
    if (past(c) || !(S.dye[c * 4 + 3] > 6)) continue;
    capCells++;
    const faded = EVAP * (S.dye[c * 4 + 3] - S.oil[c * 4 + 3]) + S.oil[c * 4 + 3];
    capOff = Math.max(capOff, Math.abs(B.dye[c * 4 + 3] - Math.min(6, faded)));
    partOff = Math.max(partOff, Math.abs(B.oil[c * 4 + 3] / B.dye[c * 4 + 3] - S.oil[c * 4 + 3] / faded));
  }
  check('a cell over six capped with its oil\'s part unchanged', capCells === CAP_CELLS.length && R.capped === CAP_CELLS.length && capOff <= 6 * tol && partOff <= tol,
    `${capCells} cells laid over six (${R.capped} asked): the density ${g(capOff)} off six, the oil's part ${g(partOff)} off (bar ${tol})`);

  // 7. Which kernel a real step asks for.
  check('a step with Oil Bodies fades with decayBodies, one without with decay', R.withBodies === 'decayBodies' && R.without === 'decay',
    `with: ${R.withBodies || 'none'}; without: ${R.without || 'none'}`);
  check('no GPU errors', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAILED` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
