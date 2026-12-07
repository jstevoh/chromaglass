#!/usr/bin/env node
/**
 * The multigrid's first sweep of a level reads its zero guess instead of a
 * dispatch zeroing it first, and the pressure comes out the same bits
 * (PLAN H2c-3).
 *
 *   npm run foldzero
 *
 * What changed. Every V-cycle entered each coarse level with a dispatch of
 * `mgZero` writing zeros over the level's pressure, and every cold projection
 * on the open plate began with one over level 0's packed buffer
 * (`clearBuffer`), so the first red-black sweep had a guess of zero to read.
 * A dispatch to write zeros a sweep then reads. Now the sweep reads them:
 * its red half reads every black neighbour as 0.0, its black half reads the
 * red cells just written, and 0.0 for a read the Neumann wall clamps back
 * onto the cell itself (`mgSmooth` in src/gpu/wgsl/fluid/pressure.ts, and
 * `hsSmooth` in src/gpu/wgsl/thinGap.ts, whose walls are faces of zero and
 * need no such case).
 *
 * What this holds. Four zeros summed are +0.0 whether they were read from
 * memory or written as literals, and every later read is of a cell the
 * sweep wrote, so the claim is equality, not closeness. The same plate is
 * laid and stepped twice on the lab's software WebGPU, once folded (the
 * show) and once with the zeroing dispatches (the solver's `foldZero` off,
 * for this check only), and the pressure after the steps must be equal word
 * for word, with the velocity it projected: the thin gap's (`hsP`) at 128²
 * level by level (`onePass` off, so every level is entered through the
 * folded sweep), at 256² with the one-pass tail below 64², and at 130²,
 * whose levels halve oddly (65, 33, 17: the last column of a level is a
 * clamped read); and the open plate's packed `press` at 128² and 130² with
 * its one-pass tail (PLAN H2c-1b), and at 128² level by level.
 *
 * And the open plate's projection by sweeps alone, the other caller.
 *
 * The controls, so equality cannot come from two runs that both did nothing
 * or from a guess the sweep never reads: the folded run makes no `mgZero`
 * dispatch and no 'clear pressure' while the other makes them, a whole
 * number of cycles over every level the grid should enter (and the tail
 * asked for where it should be); the pressure and the flow over floors set
 * before the run; the folded run twice is equal (the lab is deterministic,
 * or equality means nothing); and the zeroing run with one kind of zeroing
 * dropped, the coarse levels' or level 0's, each on its own (a level then
 * starts from the last cycle's correction), must differ, or the comparison
 * could not see that guess at all. SwiftShader only: Metal's compiler is
 * not asked here (the same +0.0 in the same expression either way).
 */

import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  `stale`: the controls, each a zeroing run with one kind of zeroing dropped
  ('zero' the coarse levels' mgZero, 'clear' level 0's on the open plate), so
  each kind is shown to be seen on its own. `sweeps`: the open plate's
  projection by sweeps alone (`pressureSolver`), the one other caller.
*/
const PLATES = [
  { n: 128, thin: true, onePass: false, again: true, stale: ['zero'] },
  { n: 256, thin: true, onePass: true, stale: ['zero'] },
  { n: 130, thin: true, onePass: true },
  { n: 128, thin: false, onePass: true, again: true, stale: ['zero', 'clear'] },
  { n: 130, thin: false, onePass: true },
  { n: 128, thin: false, onePass: false },
  { n: 128, thin: false, onePass: true, sweeps: true, stale: ['clear'] },
];
const STEPS = 5;

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|validation|device lost|error/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  const rows = await page.evaluate(async ({ plates, steps }) => {
    // One run: dye, two stirs and a press, stepped. `drop` ('zero' or 'clear') drops that kind of zeroing the unfolded run makes (the controls).
    const run = async (plate, fold, drop = '') => {
      await lab.create(plate.n, Math.min(plate.n, 192));
      const s = lab.solver();
      s.onePass = plate.onePass;
      s.foldZero = fold;
      if (plate.sweeps) s.pressureSolver = 'sweeps';
      lab.dye(0.5, 0.5, 0.3, [1.5, 0.8, 0.3], 1);
      lab.dye(0.3, 0.65, 0.12, [0.2, 1.2, 1.6], 2);
      lab.vel(0.4, 0.5, 0.14, [2, 1, 0, 0]);
      lab.vel(0.62, 0.38, 0.1, [-1, 1.5, 0, 0]);
      lab.flush();
      const made = { zero: 0, clear: 0 };
      const dispatchBuf = s.dispatchBuf.bind(s);
      s.dispatchBuf = (pass, name, ...rest) => {
        if (name === 'mgZero') { made.zero++; if (drop === 'zero') return; }
        return dispatchBuf(pass, name, ...rest);
      };
      const clearBuffer = s.clearBuffer.bind(s);
      s.clearBuffer = (pass, buf, key, ...rest) => {
        if (key === 'clear pressure') { made.clear++; if (drop === 'clear') return; }
        return clearBuffer(pass, buf, key, ...rest);
      };
      await lab.step(steps, plate.thin ? { thinGap: 1, holdApart: 0.5, magnetSeconds: 1 / 60 } : { thinGap: 0, holdApart: 0.5 });
      const d = s.device;
      const read = async (buf) => {
        const rb = d.createBuffer({ size: buf.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = d.createCommandEncoder();
        enc.copyBufferToBuffer(buf, 0, rb, 0, buf.size);
        d.queue.submit([enc.finish()]);
        await rb.mapAsync(GPUMapMode.READ);
        const out = Array.from(new Float32Array(rb.getMappedRange().slice(0)));
        rb.unmap(); rb.destroy();
        return out;
      };
      const p = await read(plate.thin ? s.hsP : s.press);
      const v = await lab.field('vel');
      return { p, v, made, thin: s.thinGapLive, levels: s.mg.map((lv) => lv.n), tailLevel: s.tailLevel };
    };
    const differ = (a, b) => {
      const ua = new Uint32Array(new Float32Array(a).buffer), ub = new Uint32Array(new Float32Array(b).buffer);
      let n = 0, worst = 0;
      for (let k = 0; k < ua.length; k++) if (ua[k] !== ub[k]) { n++; worst = Math.max(worst, Math.abs(a[k] - b[k])); }
      return { n, of: ua.length, worst };
    };
    const out = [];
    for (const plate of plates) {
      const fold = await run(plate, true);
      const zero = await run(plate, false);
      const again = plate.again ? await run(plate, true) : null;
      const stale = [];
      for (const kind of plate.stale ?? []) stale.push({ kind, ...differ(zero.p, (await run(plate, false, kind)).p) });
      out.push({
        ...plate, thinLive: fold.thin, levels: fold.levels, tailLevel: fold.tailLevel,
        p: differ(fold.p, zero.p), v: differ(fold.v, zero.v),
        most: fold.p.reduce((m, x) => Math.max(m, Math.abs(x)), 0),
        nonzero: fold.p.filter((x) => x !== 0).length / fold.p.length,
        mostV: fold.v.reduce((m, x) => Math.max(m, Math.abs(x)), 0),
        fold: fold.made, zero: zero.made,
        again: again && differ(fold.p, again.p),
        stale,
      });
    }
    return out;
  }, { plates: PLATES, steps: STEPS });

  for (const r of rows) {
    const what = `${r.n}² ${r.thin ? `thin gap${r.onePass ? '' : ', level by level'}` : `open plate${r.sweeps ? ', sweeps alone' : r.onePass ? '' : ', level by level'}`}`;
    console.log(`${what}: levels ${r.levels.join(', ')}; folded ${r.fold.zero} mgZero and ${r.fold.clear} clears in ${STEPS} steps, zeroing ${r.zero.zero} and ${r.zero.clear}`);
    check(`${what}: the plate ran as asked`, r.thinLive === r.thin, `thin gap ${r.thinLive}`);
    /*
      The levels each cycle enters through a folded sweep: those above the
      one-pass tail, whose top level is zeroed inside hsTail on the thin gap and
      inside mgTail on the open plate (H2c-1b, 2026-12-07; until then the open
      plate entered every coarse level), and every coarse level run level by
      level.
      The zeroing run's count must be a whole number of cycles over those, so a
      run that entered fewer levels than the grid has does not read as a pass.
    */
    const entered = r.sweeps ? 0 : r.onePass ? r.tailLevel : r.levels.length;
    const tailAsked = r.onePass && !r.sweeps ? r.tailLevel >= 1 : true;
    const zeroOk = entered === 0 ? r.zero.zero === 0 : r.zero.zero > 0 && r.zero.zero % (entered * STEPS) === 0;
    check(`${what}: the folded run made no zeroing dispatch, the zeroing run made them, level by level`,
      tailAsked && r.fold.zero === 0 && r.fold.clear === 0 && zeroOk && (r.thin || r.zero.clear > 0),
      `folded ${r.fold.zero} and ${r.fold.clear}; zeroing ${r.zero.zero} mgZero over ${entered} levels entered and ${r.zero.clear} clears; tail at level ${r.tailLevel}`);
    // Floors set before the run: most of the pressure's words not zero, and a flow the stirs left.
    check(`${what}: there was a pressure and a flow to compare`, r.most > 1e-7 && r.nonzero > 0.5 && r.mostV > 1e-3,
      `largest |P| ${r.most.toExponential(2)} (over 1e-7), ${(100 * r.nonzero).toFixed(0)}% of words not zero (over 50%), largest |v| ${r.mostV.toExponential(2)} (over 1e-3)`);
    check(`${what}: the pressure, folded against zeroed, equal bit for bit`, r.p.n === 0, `${r.p.n} of ${r.p.of} words differ, the most by ${r.p.worst.toExponential(2)}`);
    check(`${what}: the velocity it projected, equal bit for bit`, r.v.n === 0, `${r.v.n} of ${r.v.of} words differ, the most by ${r.v.worst.toExponential(2)}`);
    if (r.again) check(`control: ${what}, the folded run twice is equal (the lab is deterministic)`, r.again.n === 0, `${r.again.n} words differ`);
    for (const st of r.stale) {
      check(`control: ${what}, ${st.kind === 'zero' ? 'the coarse levels\' zeroings' : 'level 0\'s clear'} dropped is seen`, st.n > 0, `${st.n} of ${st.of} words of P differ, the most by ${st.worst.toExponential(2)}`);
    }
  }
  check('no GPU error in the console', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
