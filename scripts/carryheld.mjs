#!/usr/bin/env node
/**
 * A capped carry never makes colour (PLAN 19ak-38d-2e).
 *
 *   npm run carryheld      (the lab: any adapter that computes; in the lab7 part)
 *
 * What was reported. On GitHub's Mac the kick bubbles' band blew the dye up to
 * its cap over the whole dish (19ak-38d-2d: cells over 2 went from none to
 * 28,000, a face at 1.17e29). #1288 took away the squeeze that drove the flow
 * there, but the reason a fast flow could make colour at all was the carry's
 * own: every thin-gap carry of an amount (bodyAdvect and its kin) moves colour
 * across each face, upwind and limited, and then floors the cell at nothing,
 * `max(src − d, 0)`. A flux step is conservative, each face's amount leaving
 * one cell and entering the next, only while no cell gives out more than it
 * holds. A cell whose four faces all carry out at the flux step's clamp (0.45
 * of a cell each, 1.8 in all) gives out 1.8 times what it has: its neighbours
 * receive all of that, the cell goes below nothing, and the floor puts it back
 * at nothing, so 0.8 of a cell's colour is made from nothing every substep. A
 * pour's or a press's divergence does the same at 0.4 a face, the substeps'
 * own Courant number.
 *
 * Now each face's outflow is held to its donor's share of what the donor
 * holds (wgsl/fluid/held.ts): the face's Courant number over the donor's
 * summed outward ones, times what it holds. A cell can then give at most all
 * it has, and the floor is only rounding again.
 *
 * The known answer, on made fields through the kernels themselves (no step,
 * no solve: the faces are written where carryCourant keeps them, one
 * substep, the plan's pairs given no workgroups):
 *
 *   A. One colour everywhere, depth 1, and the faces a checkerboard of
 *      sources and sinks, every face at the clamp: each source cell's four
 *      faces carry out, each sink's four carry in. Exactly: the sources end
 *      empty, the sinks hold 2 (their own and the four quarters given them),
 *      the total as it was. Main: the sources floored at 0 from −0.8, the
 *      sinks at 2.8, the total 1.4 times what it was.
 *   B. A random colour, a random ride (the corner's transverse share) and
 *      random faces up to four times the clamp: the total kept to rounding
 *      and no cell under nothing. Main makes colour here too.
 *   C. The air's room (bodyAdvectSubAir only): an eastward flow at the clamp
 *      with every other row also sending out north and south (held), lone
 *      cells almost all air among those rows, the give and inflow written by
 *      the solver's own airGiveSub. The total kept and no cell under nothing.
 *      With a full cell's give left at 1, as before this, it makes colour:
 *      the air cell counts a held source's whole first-order face as coming
 *      in, and hands on more than it got.
 *
 * Each for every planned thin-gap carry of an amount the step runs: the
 * colour's (bodyAdvectSub), with the species beside it (bodyAdvectPairSub),
 * the oil's share's (bodyAdvectSharpSub), the dye as its two shares on their
 * first and later substeps (bodyAdvectSplitSub, bodyAdvectSplitOnSub), and
 * the colour's in the air's room with no air (bodyAdvectSubAir), whose air
 * cells keep their own bound (airLiquid in wgsl/fluid.ts; `npm run
 * bubbledye` holds those with bubbles on the plate).
 *
 * A pipeline that never builds, a carry that writes nothing, or a field that
 * comes back empty fails by name rather than reading as kept.
 */
import { openLab } from './lab.mjs';

const N = 64;
// Kept to rounding: f32 sums over 64² cells of order 1.
const KEPT = 1e-5;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const KINDS = [
  { name: 'bodyAdvectSub', fields: 1 },
  { name: 'bodyAdvectSubAir', fields: 1, air: true },
  { name: 'bodyAdvectPairSub', fields: 2 },
  { name: 'bodyAdvectSharpSub', fields: 1 },
  { name: 'bodyAdvectSplitSub', fields: 2, split: true },
  { name: 'bodyAdvectSplitOnSub', fields: 2, split: true },
];

const { page, close } = await openLab();
let failed = false;
try {
  const ready = await page.evaluate(async (N) => {
    const look = lab.look('classic').settings;
    await lab.create(N, N);
    // Two thin steps, so the squeeze and the mobility the carries bind exist.
    await lab.step(2, { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: look.globalSpeed * 0.2, advection: look.advection });
    const s = lab.solver();
    return !!(s.squeeze && s.hsMob && s.carryFaces && s.carrySub && s.sim);
  }, N);
  check('the lab built a thin gap the carries bind to', ready);
  if (!ready) throw new Error('no thin gap');

  // carryCourant's own sum: a stirred plate's step, its faces read back.
  const kept = await page.evaluate(async (N) => {
    const look = lab.look('classic').settings;
    const DT = look.globalSpeed * 0.2;
    lab.vel(0.5, 0.5, 0.25, [0.6, -0.4, 0, 0]);
    lab.vel(0.3, 0.6, 0.12, [-0.5, 0.2, 0, 0]);
    lab.flush(DT);
    await lab.step(1, { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection });
    const s = lab.solver();
    const device = s.device;
    const b = device.createBuffer({ size: N * N * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(s.carryFaces, 0, b, 0, N * N * 16);
    device.queue.submit([enc.finish()]);
    await b.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(b.getMappedRange().slice(0));
    b.unmap();
    let worst = 0, largest = 0, moving = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = (i + j * N) * 4;
      const west = i > 0 ? -f[q - 4] : 0;
      const south = j > 0 ? -f[q - 4 * N + 1] : 0;
      const want = Math.max(f[q], 0) + Math.max(f[q + 1], 0) + Math.max(west, 0) + Math.max(south, 0);
      largest = Math.max(largest, want);
      if (want > 0) moving++;
      worst = Math.max(worst, Math.abs(f[q + 3] - want));
    }
    return { worst, largest, moving };
  }, N);
  console.log(`carryCourant's outflow: ${kept.moving} cells carry out, largest ${kept.largest.toExponential(3)}, worst difference from its faces ${kept.worst.toExponential(2)}`);
  check('carryCourant keeps each cell\'s summed outflow beside its faces', kept.moving > N * N / 4 && kept.largest > 0 && kept.worst <= 1e-5 * kept.largest, `${kept.worst.toExponential(2)} of ${kept.largest.toExponential(2)}`);

  for (const kind of KINDS) {
    for (const made of kind.air ? ['A', 'B', 'C'] : ['A', 'B']) {
      const r = await page.evaluate(async ({ N, kind, made }) => {
        const s = lab.solver();
        const device = s.device;
        let pipe = null;
        for (let k = 0; k < 400 && !pipe; k++) {
          pipe = s.pipeline(kind.name, 'rgba32float');
          if (!pipe) await new Promise((res) => setTimeout(res, 50));
        }
        if (!pipe) return { error: `${kind.name} never built` };
        let seed = 12345;
        const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
        const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;
        const tex = (format = 'rgba32float', data = null) => {
          const t = device.createTexture({ size: [N, N], format, usage });
          if (data) device.queue.writeTexture({ texture: t }, data, { bytesPerRow: N * (format === 'r32float' ? 4 : 16) }, [N, N]);
          return t;
        };
        const field = (scale) => {
          const d = new Float32Array(N * N * 4);
          for (let i = 0; i < d.length; i++) d[i] = made === 'B' ? scale * rnd() : 1;
          return d;
        };
        // The faces carryCourant keeps: each cell's east and north face, in cells a substep at k = 1.
        const faces = new Float32Array(N * N * 4);
        const ride = new Float32Array(N * N * 4);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const q = (i + j * N) * 4;
          if (made === 'C') {
            /*
              C: everything runs east at the clamp, and the even rows also send
              out north and south (1.35 a cell, so held to a third a face), the
              odd rows take that in. An air cell on an even row (below) takes a
              third of its west neighbour's colour and sends out 1.35, all it
              counts as having: with its neighbour counted at the whole face
              (0.45), it hands on more than it got and the floor makes colour.
            */
            faces[q] = 0.45; faces[q + 1] = j % 2 === 0 ? 0.45 : -0.45;
          } else if (made === 'A') {
            // A checkerboard: (i + j) even cells send out through all four faces, each at the clamp (k = 1).
            const sgn = (i + j) % 2 === 0 ? 0.45 : -0.45;
            faces[q] = sgn; faces[q + 1] = sgn;
          } else {
            faces[q] = 3.6 * (rnd() - 0.5); faces[q + 1] = 3.6 * (rnd() - 0.5);
            ride[q] = 0.8 * (rnd() - 0.5); ride[q + 1] = 0.8 * (rnd() - 0.5);
          }
        }
        // And what each cell's four faces carry out, summed, as carryCourant keeps it (.w); none through the wall.
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const q = (i + j * N) * 4;
          if (i === N - 1) faces[q] = 0;
          if (j === N - 1) faces[q + 1] = 0;
        }
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const q = (i + j * N) * 4;
          const west = i > 0 ? -faces[q - 4] : 0;
          const south = j > 0 ? -faces[q - 4 * N + 1] : 0;
          faces[q + 3] = Math.max(faces[q], 0) + Math.max(faces[q + 1], 0) + Math.max(west, 0) + Math.max(south, 0);
        }
        const facesBuf = device.createBuffer({ size: faces.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(facesBuf, 0, faces);
        // One substep of the whole step (sub[0] = 1).
        const subBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(subBuf, 0, new Float32Array([1, 1, 0.45, 0, 0, 0, 0, 0]));
        // A.a: the share of the step done, the air's room (none); A.b.y the displacement, 1/N so a face's k is 1; A.b.w the rest gap.
        const argBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        // C: the air takes all its room (A.a.y = 1), so a cell half air holds half a cell of liquid.
        device.queue.writeBuffer(argBuf, 0, new Float32Array([0, made === 'C' ? 1 : 0, 0, 0, 0, 1 / N, 1, 0.45]));
        const src = field(1);
        if (made === 'C') for (let j = 2; j < N - 2; j += 4) for (let i = 2; i < N - 2; i += 4) src.fill(0.01, (i + j * N) * 4, (i + j * N) * 4 + 4);
        const src2 = kind.split ? src.map((v, i) => v * (made === 'A' ? 0.5 : rnd())) : field(1);
        const a = tex('rgba32float', src);
        const dst = tex();
        const vel = tex('rgba32float', ride);
        const entries = [s.sim, argBuf, a, vel, dst, facesBuf, subBuf, s.squeeze.read, s.hsMob];
        let a2 = null, dst2 = null;
        if (kind.fields === 2) { a2 = tex('rgba32float', src2); dst2 = tex(); entries.push(a2, dst2); }
        if (kind.split) entries.push(tex());
        /*
          The air's room. A and B: no air (A.a.y 0), so every liquid is 1 and
          the held faces are the plain carry's. C: lone cells almost all air
          on C's held rows, and the give and inflow written
          by the solver's own airGiveSub, as carrySubsteps runs it before each
          substep: a full source beside an air cell gives it its held share,
          and the air cell must count that, not the whole first-order face
          (a give of 1 for full cells counts more than comes and makes colour).
        */
        let give = null, airWas = null, airNow = null, inflow = null;
        if (kind.air) {
          const air = new Float32Array(N * N);
          // C: lone cells almost all air (its liquid 0.01, holding the colour of 0.01 of a cell), each with a full cell west.
          if (made === 'C') for (let j = 2; j < N - 2; j += 4) for (let i = 2; i < N - 2; i += 4) air[i + j * N] = 0.99;
          airWas = tex('r32float', air); airNow = tex('r32float', air);
          give = tex('r32float', new Float32Array(N * N).fill(1));
          inflow = tex('rgba32float', new Float32Array(N * N * 4));
          entries.push(airWas, airNow, give, inflow);
        }
        let givePipe = null;
        if (made === 'C') {
          for (let k = 0; k < 400 && !givePipe; k++) {
            givePipe = s.airGivePipe(true);
            if (!givePipe) await new Promise((res) => setTimeout(res, 50));
          }
          if (!givePipe) return { error: 'airGiveSub never built' };
        }
        let group;
        try {
          group = device.createBindGroup({
            layout: pipe.getBindGroupLayout(0),
            entries: entries.map((res, binding) => ({ binding, resource: res instanceof GPUBuffer ? { buffer: res } : res.createView() })),
          });
        } catch (e) { return { error: `${kind.name}: ${String(e).slice(0, 200)}` }; }
        const enc = device.createCommandEncoder();
        const pass = enc.beginComputePass();
        if (givePipe) {
          const g = device.createBindGroup({
            layout: givePipe.getBindGroupLayout(0),
            entries: [s.sim, argBuf, vel, give, facesBuf, subBuf, s.squeeze.read, s.hsMob, airWas, airNow, inflow]
              .map((res, binding) => ({ binding, resource: res instanceof GPUBuffer ? { buffer: res } : res.createView() })),
          });
          pass.setPipeline(givePipe);
          pass.setBindGroup(0, g);
          pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
        }
        pass.setPipeline(pipe);
        pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
        pass.end();
        const read = (t) => {
          const b = device.createBuffer({ size: N * N * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
          enc.copyTextureToBuffer({ texture: t }, { buffer: b, bytesPerRow: N * 16 }, [N, N]);
          return b;
        };
        const outs = [read(dst), ...(dst2 ? [read(dst2)] : [])];
        device.queue.submit([enc.finish()]);
        const got = [];
        for (const b of outs) { await b.mapAsync(GPUMapMode.READ); got.push(new Float32Array(b.getMappedRange().slice(0))); b.unmap(); }
        // The colour the carry moves: the whole dye (the split carries write the water's share and the oil's).
        const before = kind.split && kind.name === 'bodyAdvectSplitSub' ? src : kind.split ? src.map((v, i) => v + src2[i]) : src;
        const after = kind.split ? got[0].map((v, i) => v + got[1][i]) : got[0];
        const sum = (d) => d.reduce((t, v) => t + v, 0);
        let least = Infinity, srcMax = 0, srcMin = Infinity, sinkMax = 0, sinkMin = Infinity;
        for (const d of got) for (const v of d) least = Math.min(least, v);
        // Two cells in from the wall: a source on the wall has three faces (1.35, so a third each), and its sinks take that.
        for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
          const v = after[(i + j * N) * 4];
          if ((i + j) % 2 === 0) { srcMax = Math.max(srcMax, v); srcMin = Math.min(srcMin, v); } else { sinkMax = Math.max(sinkMax, v); sinkMin = Math.min(sinkMin, v); }
        }
        const pairBefore = kind.fields === 2 && !kind.split ? sum(src2) : null;
        const pairAfter = kind.fields === 2 && !kind.split ? sum(got[1]) : null;
        return { t0: sum(before), t1: sum(after), want: 2 * before[(1 + 2 * N) * 4], least, srcMax, srcMin, sinkMax, sinkMin, pairBefore, pairAfter, moved: after.some((v, i) => Math.abs(v - before[i]) > 1e-6) };
      }, { N, kind, made });
      if (r.error) { check(`${kind.name} ${made}: the carry ran`, false, r.error); continue; }
      const gain = (r.t1 - r.t0) / r.t0;
      console.log(`${kind.name} ${made}: total ${r.t0.toFixed(3)} -> ${r.t1.toFixed(3)} (${(100 * gain).toFixed(4)}%), least ${r.least.toExponential(2)}${made === 'A' ? `, sources ${r.srcMin.toFixed(4)}..${r.srcMax.toFixed(4)}, sinks ${r.sinkMin.toFixed(4)}..${r.sinkMax.toFixed(4)}` : ''}`);
      check(`${kind.name} ${made}: the carry moved the colour`, r.moved);
      check(`${kind.name} ${made}: no colour made, the total kept to ${KEPT}`, Math.abs(gain) < KEPT, `${(100 * gain).toFixed(4)}%`);
      check(`${kind.name} ${made}: no cell under nothing`, r.least > -1e-6, r.least.toExponential(2));
      if (r.pairBefore !== null) {
        const g2 = (r.pairAfter - r.pairBefore) / r.pairBefore;
        check(`${kind.name} ${made}: the species beside it kept too`, Math.abs(g2) < KEPT, `${(100 * g2).toFixed(4)}%`);
      }
      if (made === 'A') {
        check(`${kind.name} A: every source cell gave all it held and no more`, Math.abs(r.srcMax) < 1e-5 && Math.abs(r.srcMin) < 1e-5, `${r.srcMin.toFixed(5)}..${r.srcMax.toFixed(5)}`);
        // Twice what each cell held: the split's later substeps carry the water's share and the oil's, 1 and ½.
        check(`${kind.name} A: every sink took its own and its four quarters, ${r.want}`, Math.abs(r.sinkMax - r.want) < 1e-4 && Math.abs(r.sinkMin - r.want) < 1e-4, `${r.sinkMin.toFixed(5)}..${r.sinkMax.toFixed(5)}`);
      }
    }
  }
} catch (e) {
  console.log(` FAIL the lab ran — ${String(e.message ?? e).slice(0, 300)}`);
  failed = true;
} finally {
  await close();
}
failed ||= checks.some((c) => !c.ok);
console.log(failed ? `\n${checks.filter((c) => !c.ok).length} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);
