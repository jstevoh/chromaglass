#!/usr/bin/env node
/**
 * The coarse levels in one pass solve what the levels one by one solved,
 * to the bit (PLAN H2c-1).
 *
 *   npm run onepass
 *
 * What changed. The thin solve's multigrid and the surface height's
 * levelling ran every level as its own dispatches: a sweep, a restriction,
 * a zeroing, a prolongation each. On the levels of 48² or less a dispatch
 * is nearly all overhead (a 6² sweep is 18 cells), and there were about 134
 * of them a step in the thin solve at 768² and about 103 a level substep in
 * the levelling. Now one workgroup runs each of those V-cycle tails in one
 * dispatch (src/gpu/wgsl/thinCoarse.ts, surfaceTail.ts), with the same
 * arithmetic in the same order, barrier between phases.
 *
 * What this holds. The same arithmetic in the same order is the same bits,
 * so the claim is not "close": it is equal. The same plate is laid and
 * stepped twice on the lab's software WebGPU, which computes the same bytes
 * for the same program every time, once with the one pass and once level by
 * level (each solver's `onePass` switch, for checks only), and the thin
 * solve's pressure and the levelled surface height after the steps must be
 * equal word for word. On three grids: 128² (a tail of 32² to 4²), 256²
 * (the grid small machines run; a tail of 32² to 4² below 128² and 64², and
 * the levelling's 32² to 4²) and 130², whose levels halve oddly (65, 33, 17,
 * 9, 5: the tail's last row and column of coarse cells cover one fine cell,
 * the case `series` and the clamps exist for).
 *
 * The controls, so a pass cannot be read from two runs that both did the
 * old thing or both did nothing: the one pass is counted (its dispatches
 * made, the per-level kernels on the tail's levels not made) and the level
 * by level run is counted the other way; the pressure and the height are
 * not zero and the height moved; the same tree run twice is equal (the lab
 * is deterministic, or equality means nothing); and the one pass with one
 * sweep each way on the tail's levels instead of two, a change of the
 * tail's work alone, must differ, or the comparison cannot see the tail at
 * all, and the levelling's tail run with no sweeps on its levels above
 * the last must move the height, for the same reason. (Not a sweep fewer at the coarsest level: there sixteen and fifteen
 * sweeps on 4² reach the same f32 fixed point and read equal, measured.)
 *
 * And the open plate (PLAN H2c-1b): the old projection's V-cycle runs its
 * levels of 48² or less in one dispatch as well (src/gpu/wgsl/fluid/mgTail.ts),
 * and its pressure (`press`, after the thin gap is turned off) is held the
 * same way on the same three grids, with the same controls but the height's.
 */

import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const GRIDS = [128, 256, 130];
const STEPS = 6;

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|validation|device lost|error/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  const rows = await page.evaluate(async ({ grids, steps }) => {
    /*
      One run: a plate with dye, a stir, a pressed spot and a lens of oil
      (so the surface height is live and levels), stepped on the thin gap.
      `onePass` sets both solvers' switch; `coarse` overrides the tail's
      sweeps each way on its levels above the last (the control).
    */
    const run = async (n, onePass, coarse, surfaceSweeps) => {
      await lab.create(n, Math.min(n, 192));
      const s = lab.solver();
      s.onePass = onePass;
      s.addMix(0.42, 0.5, 0.16, { oil: 1 });
      const sh = s.surfaceHeight;
      if (sh) sh.onePass = onePass;
      lab.dye(0.5, 0.5, 0.3, [1.5, 0.8, 0.3], 1);
      lab.dye(0.3, 0.65, 0.12, [0.2, 1.2, 1.6], 2);
      lab.vel(0.4, 0.5, 0.14, [2, 1, 0, 0]);
      lab.vel(0.62, 0.38, 0.1, [-1, 1.5, 0, 0]);
      lab.flush();
      // Counted: the kernels the steps made, by name, on both solvers.
      const made = {};
      const count = (k) => { made[k] = (made[k] ?? 0) + 1; };
      const hsRun = s.hsRun.bind(s);
      // By its args' label, which names the level (`mg smooth 3 1`, `mg level 3`, `thin coarsen 3`): hsRun has no key string since PLAN 46v.
      s.hsRun = (pass, name, args, ...rest) => { count(/^hs(Smooth|Restrict|Prolong|Coarsen)$/.test(name) ? `${name}@${args.label}` : name); return hsRun(pass, name, args, ...rest); };
      const dispatchBuf = s.dispatchBuf.bind(s);
      s.dispatchBuf = (pass, name, key, ...rest) => { count(`${name}@${key}`); return dispatchBuf(pass, name, key, ...rest); };
      const write = s.argWrite.bind(s);
      s.argWrite = (name) => { if (coarse !== undefined && name === 'thin tail cycle') s.argScratch[2] = coarse; return write(name); };
      if (sh) {
        const d1 = sh.dispatch1D.bind(sh), d2 = sh.dispatch2D.bind(sh);
        sh.dispatch1D = (pass, name, c, res, ind) => { count(`${name}@${res[1]?.label ?? ''}`); return d1(pass, name, c, res, ind); };
        sh.dispatch2D = (pass, name, c, res) => { count(`${name}@${res[1]?.label ?? ''}`); return d2(pass, name, c, res); };
      }
      // The levelling's control: its tail's sweeps a level written over (surfaceHeight.ts's cycle uniform, a.z).
      if (surfaceSweeps !== undefined && sh?.tailU) s.device.queue.writeBuffer(sh.tailU[1], 8, new Float32Array([surfaceSweeps]));
      const h0 = await lab.surfaceHeight();
      await lab.step(steps, { thinGap: 1, holdApart: 0.5, oilTension: 0.5, magnetSeconds: 1 / 60 });
      const d = s.device;
      const rb = d.createBuffer({ size: s.hsP.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = d.createCommandEncoder();
      enc.copyBufferToBuffer(s.hsP, 0, rb, 0, s.hsP.size);
      d.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const p = new Float32Array(rb.getMappedRange().slice(0));
      rb.unmap(); rb.destroy();
      const h = await lab.surfaceHeight();
      const tail = s.tailLevel >= 0 ? s.mg.slice(s.tailLevel).map((lv) => lv.n) : [];
      const shTail = sh && sh.tailLevel >= 0 ? sh.levels.slice(sh.tailLevel).map((lv) => lv.n) : [];
      return { p: Array.from(p), h: Array.from(h.data), h0: Array.from(h0.data), made, tail, tailLevel: s.tailLevel, shTail, thin: s.thinGapLive };
    };
    const differ = (a, b) => {
      const ua = new Uint32Array(new Float32Array(a).buffer), ub = new Uint32Array(new Float32Array(b).buffer);
      let n = 0, worst = 0;
      for (let k = 0; k < ua.length; k++) if (ua[k] !== ub[k]) { n++; worst = Math.max(worst, Math.abs(a[k] - b[k])); }
      return { n, of: ua.length, worst };
    };
    const most = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const out = [];
    for (const n of grids) {
      const one = await run(n, true);
      const level = await run(n, false);
      const again = n === grids[0] ? await run(n, true) : null;
      const fewer = n === grids[0] ? await run(n, true, 1) : null;
      const flat = n === grids[0] ? await run(n, true, undefined, 0) : null;
      out.push({
        n, tail: one.tail, tailLevel: one.tailLevel, shTail: one.shTail, thin: one.thin && level.thin,
        p: differ(one.p, level.p), h: differ(one.h, level.h),
        again: again && { p: differ(one.p, again.p), h: differ(one.h, again.h) },
        fewer: fewer && differ(one.p, fewer.p),
        flat: flat && differ(one.h, flat.h),
        most: { p: most(one.p), h: most(one.h), moved: differ(one.h0, one.h).n },
        one: one.made, level: level.made,
      });
    }
    return out;
  }, { grids: GRIDS, steps: STEPS });

  const sum = (made, re) => Object.entries(made).reduce((a, [k, v]) => a + (re.test(k) ? v : 0), 0);
  for (const r of rows) {
    console.log(`${r.n}²: the thin solve's tail ${r.tail.join(', ')}; the levelling's ${r.shTail.join(', ') || 'none'}`);
    // hsCycle's level l is mg[l - 1]: the tail's own sweeps, restrictions and prolongations are those keyed from tailLevel + 1 down.
    const firstTail = r.tailLevel + 1;
    // `kind` counts one kernel alone: the level comes from a label spelled in passes.ts, so each of the three must be seen on its own (a renamed label would drop out unseen).
    const onTail = (made, kind = '') => Object.entries(made).reduce((a, [k, v]) => {
      const m = /^(?:(?:hsSmooth|hsRestrict|hsProlong|hsCoarsen)@args (?:mg smooth0? |mg level |thin coarsen )|mgZero@\w+:)(\d+)/.exec(k);
      return a + (m && Number(m[1]) >= firstTail && k.startsWith(kind) ? v : 0);
    }, 0);
    const steps = STEPS;
    const oneTail = sum(r.one, /^hsTail$/) / steps, levelTail = sum(r.level, /^hsTail$/) / steps;
    const oneSurf = sum(r.one, /^surfaceTail@/) / steps, levelSurf = sum(r.level, /^surfaceTail@/) / steps;
    // The levelling's own per-level kernels on the tail's levels (keyed by the level's state buffer, 'surface state <n>').
    const surfOnTail = (made) => Object.entries(made).reduce((a, [k, v]) => {
      const m = /^surface(Smooth|Restrict|Prolong|CoarsenProp)@surface (?:state|prop) (\d+)$/.exec(k);
      if (!m || !r.shTail.length) return a;
      const n = Number(m[2]);
      // Smooth on any tail level; a restriction, prolongation or coarsening keyed by its fine level, inside the tail when that is below the top.
      return a + ((m[1] === 'Smooth' ? n <= r.shTail[0] : n < r.shTail[0]) ? v : 0);
    }, 0);
    console.log(`  a step: one pass ${oneTail} hsTail and ${onTail(r.one) / steps} per-level dispatches on the tail's levels, ${oneSurf} surfaceTail; level by level ${levelTail} hsTail and ${onTail(r.level) / steps}, ${levelSurf} surfaceTail`);
    check(`${r.n}²: the plate ran the thin gap, with a tail to run`, r.thin && r.tail.length >= 2, `tail of ${r.tail.length} levels`);
    check(`${r.n}²: the one pass ran it, and the level by level run did not`, oneTail >= 3 && onTail(r.one) === 0 && levelTail === 0 && ['hsSmooth@', 'hsRestrict@', 'hsProlong@'].every((kind) => onTail(r.level, kind) > 0),
      `one pass ${oneTail} hsTail a step and ${onTail(r.one) / steps} per-level; level by level ${levelTail} and ${onTail(r.level) / steps} (smooth ${onTail(r.level, 'hsSmooth@') / steps}, restrict ${onTail(r.level, 'hsRestrict@') / steps}, prolong ${onTail(r.level, 'hsProlong@') / steps})`);
    // 128 and 256 halve down to a tail; 130 halves to 65, odd, where the levelling's levels stop (surfaceHeight.ts), so it has none, by name.
    if (r.n !== 130) {
      check(`${r.n}²: the levelling has a tail, its one pass ran it, and the level by level run did not`,
        r.shTail.length >= 2 && oneSurf >= 3 && surfOnTail(r.one) === 0 && levelSurf === 0 && surfOnTail(r.level) > 0,
        `tail ${r.shTail.join(', ') || 'none'}; one pass ${oneSurf} surfaceTail a step and ${surfOnTail(r.one) / steps} per-level on its levels; level by level ${levelSurf} and ${surfOnTail(r.level) / steps}`);
    }
    check(`${r.n}²: there was a pressure and a height to compare, and the height moved`, r.most.p > 0 && r.most.h > 0 && r.most.moved > 0,
      `largest |P| ${r.most.p.toExponential(2)}, largest h ${r.most.h.toExponential(2)} m, ${r.most.moved} cells of h changed`);
    check(`${r.n}²: the thin solve's pressure, one pass against level by level, equal bit for bit`, r.p.n === 0, `${r.p.n} of ${r.p.of} words differ, the most by ${r.p.worst.toExponential(2)}`);
    check(`${r.n}²: the levelled surface height, one pass against level by level, equal bit for bit`, r.h.n === 0, `${r.h.n} of ${r.h.of} words differ, the most by ${r.h.worst.toExponential(2)}`);
    if (r.again) {
      check(`control: ${r.n}², the one pass run twice is equal (the lab is deterministic)`, r.again.p.n === 0 && r.again.h.n === 0, `${r.again.p.n} and ${r.again.h.n} words differ`);
      check(`control: ${r.n}², one sweep fewer each way on the tail's levels is seen`, r.fewer.n > 0, `${r.fewer.n} of ${r.fewer.of} words of P differ, the most by ${r.fewer.worst.toExponential(2)}`);
      check(`control: ${r.n}², the levelling's tail with no sweeps on its levels above the last is seen in the height`, r.flat.n > 0, `${r.flat.n} of ${r.flat.of} words of h differ, the most by ${r.flat.worst.toExponential(2)}`);
    }
  }

  /*
    The open plate (PLAN H2c-1b): the old projection's vcycle runs its tail
    in one dispatch too (wgsl/fluid/mgTail.ts). The same plate laid and
    stepped with the thin gap off, one pass against level by level, and the
    projection's pressure (`press`, level 0, packed red and black) after the
    steps equal word for word, with the same controls as above: counted both
    ways, not zero, deterministic, and one sweep fewer each way on the tail's
    levels seen.
  */
  const open = await page.evaluate(async ({ grids, steps }) => {
    const run = async (n, onePass, coarse) => {
      await lab.create(n, Math.min(n, 192));
      const s = lab.solver();
      s.onePass = onePass;
      lab.dye(0.5, 0.5, 0.3, [1.5, 0.8, 0.3], 1);
      lab.dye(0.3, 0.65, 0.12, [0.2, 1.2, 1.6], 2);
      lab.vel(0.4, 0.5, 0.14, [2, 1, 0, 0]);
      lab.vel(0.62, 0.38, 0.1, [-1, 1.5, 0, 0]);
      lab.flush();
      const made = {};
      const dispatchBuf = s.dispatchBuf.bind(s);
      s.dispatchBuf = (pass, name, key, ...rest) => { made[`${name}@${key}`] = (made[`${name}@${key}`] ?? 0) + 1; return dispatchBuf(pass, name, key, ...rest); };
      const write = s.argWrite.bind(s);
      s.argWrite = (name) => { if (coarse !== undefined && name === 'open tail cycle') s.argScratch[2] = coarse; return write(name); };
      await lab.step(steps, { thinGap: 0, holdApart: 0.5 });
      const d = s.device;
      const rb = d.createBuffer({ size: s.press.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = d.createCommandEncoder();
      enc.copyBufferToBuffer(s.press, 0, rb, 0, s.press.size);
      d.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const p = new Float32Array(rb.getMappedRange().slice(0));
      rb.unmap(); rb.destroy();
      const tail = s.tailLevel >= 0 ? s.mg.slice(s.tailLevel).map((lv) => lv.n) : [];
      return { p: Array.from(p), made, tail, tailLevel: s.tailLevel, thin: s.thinGapLive };
    };
    const differ = (a, b) => {
      const ua = new Uint32Array(new Float32Array(a).buffer), ub = new Uint32Array(new Float32Array(b).buffer);
      let n = 0, worst = 0;
      for (let k = 0; k < ua.length; k++) if (ua[k] !== ub[k]) { n++; worst = Math.max(worst, Math.abs(a[k] - b[k])); }
      return { n, of: ua.length, worst };
    };
    const out = [];
    for (const n of grids) {
      const one = await run(n, true);
      const level = await run(n, false);
      const again = n === grids[0] ? await run(n, true) : null;
      const fewer = n === grids[0] ? await run(n, true, 1) : null;
      out.push({
        n, tail: one.tail, tailLevel: one.tailLevel, thin: one.thin || level.thin,
        p: differ(one.p, level.p), again: again && differ(one.p, again.p), fewer: fewer && differ(one.p, fewer.p),
        most: one.p.reduce((m, v) => Math.max(m, Math.abs(v)), 0), one: one.made, level: level.made,
      });
    }
    return out;
  }, { grids: GRIDS, steps: STEPS });
  for (const r of open) {
    console.log(`${r.n}², the open plate: the tail ${r.tail.join(', ')}`);
    // vcycle's level l is mg[l - 1]: the tail's own sweeps, restrictions and prolongations are keyed from tailLevel + 1 down.
    const firstTail = r.tailLevel + 1;
    const onTail = (made) => Object.entries(made).reduce((a, [k, v]) => {
      const m = /^(mgSmooth|mgRestrict|mgProlong|mgZero)@\w+:(\d+)/.exec(k);
      return a + (m && Number(m[2]) >= firstTail ? v : 0);
    }, 0);
    const oneTail = sum(r.one, /^mgTail@/) / STEPS, levelTail = sum(r.level, /^mgTail@/) / STEPS;
    const all = (made) => Object.values(made).reduce((a, v) => a + v, 0) / STEPS;
    console.log(`  a step: one pass ${oneTail} mgTail and ${onTail(r.one) / STEPS} per-level dispatches on the tail's levels (${all(r.one)} buffer dispatches in all); level by level ${levelTail} and ${onTail(r.level) / STEPS} (${all(r.level)})`);
    check(`${r.n}², open plate: the plate ran without the thin gap, with a tail to run`, !r.thin && r.tail.length >= 2, `tail of ${r.tail.length} levels`);
    check(`${r.n}², open plate: the one pass ran it, and the level by level run did not`, oneTail >= 4 && onTail(r.one) === 0 && levelTail === 0 && onTail(r.level) > 0,
      `one pass ${oneTail} mgTail a step and ${onTail(r.one) / STEPS} per-level; level by level ${levelTail} and ${onTail(r.level) / STEPS}`);
    check(`${r.n}², open plate: there was a pressure to compare`, r.most > 0, `largest |p| ${r.most.toExponential(2)}`);
    check(`${r.n}², open plate: the projection's pressure, one pass against level by level, equal bit for bit`, r.p.n === 0, `${r.p.n} of ${r.p.of} words differ, the most by ${r.p.worst.toExponential(2)}`);
    if (r.again) {
      check(`control: ${r.n}², open plate, the one pass run twice is equal`, r.again.n === 0, `${r.again.n} words differ`);
      check(`control: ${r.n}², open plate, one sweep fewer each way on the tail's levels is seen`, r.fewer.n > 0, `${r.fewer.n} of ${r.fewer.of} words of p differ, the most by ${r.fewer.worst.toExponential(2)}`);
    }
  }
  check('no GPU error in the console', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
