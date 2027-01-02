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
 *   D. A capped step (PLAN 19ak-38d-2g): A's checkerboard with every face
 *      asking twice the clamp, 0.9 of a cell. Each face carries 0.45, so a
 *      source's four carry 1.8 of it and each must be held to a quarter of
 *      what it holds: the same answer as A. Held over what the faces asked
 *      (3.6), as #1301 shipped, each source kept half its colour where its
 *      liquid left it whole. In the planned substeps the step runs the
 *      solver's carryClamped first, as carryPlan dispatches it past the
 *      clamp (B too, whose faces reach four times it).
 *
 * Each for every planned thin-gap carry of an amount the step runs: the
 * colour's (bodyAdvectSub), with the species beside it (bodyAdvectPairSub),
 * the oil's share's (bodyAdvectSharpSub), the dye as its two shares on their
 * first and later substeps (bodyAdvectSplitSub, told which by A.a.z), and
 * the colour's in the air's room with no air (bodyAdvectSubAir), whose air
 * cells keep their own bound (airLiquid in wgsl/fluid.ts; `npm run
 * bubbledye` holds those with bubbles on the plate).
 *
 * And for the carries that build or read their faces with no plan (PLAN
 * 19ak-38d-2f): the maze's sixths on a thin gap (bodyAdvectThin and its Air
 * kernel, k at the sixth's displacement, the faces carryCourant kept, the
 * give by the solver's own airGiveThin), and the old plate's bodyAdvect,
 * bodyAdvectSharp and both shares' bodyAdvectSplit, whose faces are built
 * once a step by pressedFaces from a velocity and the packed pressure: A
 * and D there are a checkerboard of the pressure (the Rhie–Chow term sees
 * it whole: each face 2P·n), B a random velocity and pressure. First,
 * pressedFaces itself: its faces against bodyAdvect's own arithmetic done
 * here.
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

// plate: 'plan' the planned substeps (sub bound), 'maze' the maze's sixths (no plan), 'old' the old plate (pressedFaces' kept faces).
const KINDS = [
  { name: 'bodyAdvectSub', fields: 1, plate: 'plan' },
  { name: 'bodyAdvectSubAir', fields: 1, air: true, plate: 'plan' },
  { name: 'bodyAdvectPairSub', fields: 2, plate: 'plan' },
  { name: 'bodyAdvectSharpSub', fields: 1, plate: 'plan' },
  { name: 'bodyAdvectSplitSub', label: 'bodyAdvectSplitSub first', fields: 2, split: true, first: true, plate: 'plan' },
  { name: 'bodyAdvectSplitSub', label: 'bodyAdvectSplitSub later', fields: 2, split: true, plate: 'plan' },
  { name: 'bodyAdvectThin', fields: 1, plate: 'maze' },
  { name: 'bodyAdvectThinAir', fields: 1, air: true, plate: 'maze' },
  { name: 'bodyAdvect', fields: 1, plate: 'old' },
  { name: 'bodyAdvectSharp', fields: 1, plate: 'old' },
  // Writes the whole dye (both shares) and the oil's share.
  { name: 'bodyAdvectSplit', fields: 2, split: true, whole: true, plate: 'old' },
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

  /*
    Where the fastest face was (PLAN 47p-7c-2w-d-3): carryCourant keys every
    workgroup's fastest face with its place and carryPlan reads it back as
    the step's face (sub[6]). The same stirred step's faces, read back and
    searched on the CPU with carryCourant's own mask (both cells inside the
    rim, the mobility not below zero): the face carryPlan names must be the
    fastest, or within the key's half-percent step of it (the key ranks the
    Courant number on a log scale, 128 to an octave).
  */
  const where = await page.evaluate(async (N) => {
    const s = lab.solver();
    const device = s.device;
    const read = async (buf, size) => {
      const b = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      enc.copyBufferToBuffer(buf, 0, b, 0, size);
      device.queue.submit([enc.finish()]);
      await b.mapAsync(GPUMapMode.READ);
      const f = new Float32Array(b.getMappedRange().slice(0));
      b.unmap();
      return f;
    };
    const f = await read(s.carryFaces, N * N * 16), mob = await read(s.hsMob, N * N * 4), sub = await read(s.carrySub, 128);
    let best = 0, at = -1;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      for (const ax of [0, 1]) {
        const bi = i + (ax ? 0 : 1), bj = j + (ax ? 1 : 0);
        if (bi >= N || bj >= N || mob[i + j * N] < 0 || mob[bi + bj * N] < 0) continue;
        const v = Math.abs(f[(i + j * N) * 4 + ax]);
        if (v > best) { best = v; at = (i + j * N) * 2 + ax; }
      }
    }
    const named = sub[6], k = named >> 1, ax = named % 2;
    const v = named >= 0 ? Math.abs(f[k * 4 + ax]) : NaN;
    return { best, at, named, v, peak: sub[7], courant: sub[2] };
  }, N);
  console.log(`the step's fastest face: carryPlan names ${where.named} (|v| ${where.v.toExponential(4)}), the CPU's search ${where.at} (|v| ${where.best.toExponential(4)}); peak so far ${where.peak.toFixed(4)} cells, this step ${where.courant.toFixed(4)}`);
  check('carryPlan names the step\'s fastest face (PLAN 47p-7c-2w-d-3)', where.best > 0 && where.v >= where.best * 0.994 && where.peak >= where.courant,
    `${where.named} against ${where.at}, ${(where.v / where.best).toFixed(4)} of the fastest`);

  /*
    carryPlan sizes carryClamped's dispatch (the indirect slot after the
    pairs'): workgroups on a step whose largest face asks past the clamp a
    substep, none on any other. Its own kernel, made largest faces: 0.3 of
    a cell a step (one substep, under the clamp), 0.8 with up to three
    substeps (three, 0.27 each, under), and 5 (capped at three, 1.67 each).
  */
  const plan = await page.evaluate(async () => {
    const s = lab.solver();
    const device = s.device;
    const pipe = s.thinPipe('carryCourant');
    if (!pipe) return { error: 'carryCourant (whose plan this is, PLAN 53-12d-3b) is not built' };
    const PAIRS = 1, W = 8;
    const out = [];
    for (const c of [0.3, 0.8, 5]) {
      const most = device.createBuffer({ size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(most, 0, new Float32Array([c, 0, 0, 0]));
      const ind = device.createBuffer({ size: 12 * (PAIRS + 1), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      const sub = device.createBuffer({ size: 128, usage: GPUBufferUsage.STORAGE });
      const args = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      // As the solver writes it (passes.ts planCarry): the encoded most and pairs, then the grid's most and pairs, here the same (PLAN 47p-7c-2w-d).
      device.queue.writeBuffer(args, 0, new Float32Array([0.4, 3, W, PAIRS, 0.45, 3, PAIRS, 0]));
      const back = device.createBuffer({ size: 12 * (PAIRS + 1), usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [s.sim, args, most, ind, sub, s.squeeze.read, s.hsMob, s.hsFlow, s.hsFlowStar, s.carryFaces, s.blank('rgba'), s.blank('rgba')].map((r, binding) => ({ binding, resource: r instanceof GPUBuffer ? { buffer: r } : r.createView() })) }));
      pass.dispatchWorkgroups(1);
      pass.end();
      enc.copyBufferToBuffer(ind, 0, back, 0, 12 * (PAIRS + 1));
      device.queue.submit([enc.finish()]);
      await back.mapAsync(GPUMapMode.READ);
      const u = new Uint32Array(back.getMappedRange().slice(0));
      back.unmap();
      out.push({ c, slot: [u[3 * PAIRS], u[3 * PAIRS + 1], u[3 * PAIRS + 2]] });
    }
    return { out };
  });
  if (plan.error) check('carryPlan sizes carryClamped', false, plan.error);
  else {
    const [a, b, c] = plan.out;
    console.log(`carryPlan's slot for carryClamped: ${plan.out.map((o) => `${o.c} -> ${o.slot.join(',')}`).join('; ')}`);
    check('carryPlan gives carryClamped no workgroups on a step under the clamp', a.slot[0] === 0 && b.slot[0] === 0 && a.slot[1] === 0 && b.slot[1] === 0, `${a.slot} ${b.slot}`);
    check('carryPlan gives carryClamped the grid on a step past it', c.slot[0] === 8 && c.slot[1] === 8 && c.slot[2] === 1, `${c.slot}`);
  }

  /*
    And what carryPlan keeps of the fastest face (PLAN 47p-7c-2w-d-3), its
    own kernel on made numbers: a step whose fastest face is the north face
    of cell (10, 20) at 5 cells, keyed as carryCourant keys it, over a made
    gap of 0.006 there and 0.009 above it (0.2 and 0.3 of the 0.03 rest),
    closing at -2 and -1, with two cells two to the west past the rim. Then
    a slower step (3 cells) at the east face of (30, 5). Known answers: the
    first step's face, 5, 0.2 of rest, -1.5 and 2 cells past the rim; after
    the second, the step's face is the second's and the peak still the
    first's, with its gap and its rate.
  */
  const placed = await page.evaluate(async () => {
    const s = lab.solver();
    const device = s.device, n = s.N;
    const pipe = s.thinPipe('carryCourant');
    if (!pipe) return { error: 'carryCourant (whose plan this is, PLAN 53-12d-3b) is not built' };
    const key = (c, x, y, ax) => ((Math.min(2047, Math.max(1, Math.round((Math.log2(c) + 8) * 128))) << 21) | (((x + y * n) << 1) | ax)) >>> 0;
    const sqData = new Float32Array(n * n * 4);
    for (let i = 0; i < n * n; i++) sqData[i * 4] = 0.03;
    const put = (x, y, g, r) => { sqData[(x + y * n) * 4] = g; sqData[(x + y * n) * 4 + 1] = r; };
    put(10, 20, 0.006, -2); put(10, 21, 0.009, -1); put(30, 5, 0.02, 0.5); put(31, 5, 0.03, 0.5);
    const sq = device.createTexture({ size: [n, n], format: 'rgba32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: sq }, sqData, { bytesPerRow: n * 16 }, [n, n]);
    const mobData = new Float32Array(n * n).fill(1);
    mobData[8 + 20 * n] = -1; mobData[9 + 20 * n] = -55; mobData[10 + 21 * n] = 0.25;
    const mob = device.createBuffer({ size: n * n * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(mob, 0, mobData);
    const most = device.createBuffer({ size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    const ind = device.createBuffer({ size: 24, usage: GPUBufferUsage.STORAGE });
    const sub = device.createBuffer({ size: 128, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const args = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(args, 0, new Float32Array([0.4, 3, 8, 1, 0.45, 3, 1, 0.03]));
    // The face's parts (PLAN 47p-7c-2w-d-3b): carried -2 (so 2.5 cells a step per unit at Courant 5), the solve's -1.2, u* 0.4, oil 0.9 | 0.1 across it.
    const buf = (len, at, vals) => {
      const d = new Float32Array(len);
      d.set(vals, at);
      const b = device.createBuffer({ size: d.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(b, 0, d);
      return b;
    };
    const cellA = 10 + 20 * n;
    // And round it (the solve's P, the mobility, each cell's four faces): P 0.7 | -0.4, mobility 1 | 0.25, the faces below.
    const flow = buf(n * n * 4, cellA * 4, [0.3, -1.2, 0.7, 0]);
    {
      const d = new Float32Array(n * n * 4);
      d.set([0.3, -1.2, 0.7, 0], cellA * 4);
      d.set([0.5, 0.2, -0.4, 0], (cellA + n) * 4);
      d[(cellA - 1) * 4] = 0.6; d[(cellA - n) * 4 + 1] = 0.1; d[(cellA + n - 1) * 4] = 0.9;
      device.queue.writeBuffer(flow, 0, d);
    }
    const flowStar = buf(n * n * 2, cellA * 2, [0.1, 0.4]);
    const faces = buf(n * n * 4, cellA * 4, [0.3, -2, 0, 0]);
    const mixData = new Float32Array(n * n * 4);
    mixData[cellA * 4] = 0.9; mixData[(cellA + n) * 4] = 0.1;
    const mixT = device.createTexture({ size: [n, n], format: 'rgba32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: mixT }, mixData, { bytesPerRow: n * 16 }, [n, n]);
    const group = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [s.sim, args, most, ind, sub, sq, mob, flow, flowStar, faces, mixT, s.blank('rgba')].map((r, binding) => ({ binding, resource: r instanceof GPUBuffer ? { buffer: r } : r.createView() })) });
    const after = async (c, x, y, ax) => {
      const m = new Uint32Array([new Uint32Array(new Float32Array([c]).buffer)[0], key(c, x, y, ax), 0, 0]);
      device.queue.writeBuffer(most, 0, m);
      const back = device.createBuffer({ size: 128, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(1);
      pass.end();
      enc.copyBufferToBuffer(sub, 0, back, 0, 128);
      device.queue.submit([enc.finish()]);
      await back.mapAsync(GPUMapMode.READ);
      const f = Array.from(new Float32Array(back.getMappedRange().slice(0)));
      back.unmap();
      return f;
    };
    const first = await after(5, 10, 20, 1), second = await after(3, 30, 5, 0);
    return { n, first, second, faceA: (10 + 20 * n) * 2 + 1, faceB: (30 + 5 * n) * 2 };
  });
  if (placed.error) check('carryPlan keeps the fastest face', false, placed.error);
  else {
    const { first: a, second: b, faceA, faceB } = placed;
    const near = (x, y) => Math.abs(x - y) <= 1e-5 * Math.max(1, Math.abs(y));
    console.log(`carryPlan's place: first step face ${a[6]} peak ${a[7]} at ${a[8]} gap ${a[9].toFixed(4)} rate ${a[10]} edge ${a[11]}; second step face ${b[6]}, peak ${b[7]} at ${b[8]}`);
    check('carryPlan keeps the fastest face and what lay there (cell, axis, gap over rest, rate, rim and air)', a[6] === faceA && a[7] === 5 && a[8] === faceA && near(a[9], 0.2) && near(a[10], -1.5) && a[11] === 2,
      `face ${a[6]} (want ${faceA}), gap ${a[9]} (0.2), rate ${a[10]} (-1.5), edge ${a[11]} (2)`);
    check('a slower step names its own face and leaves the peak where it was', b[6] === faceB && b[7] === 5 && b[8] === faceA && near(b[9], 0.2),
      `face ${b[6]} (want ${faceB}), peak ${b[7]} at ${b[8]}`);
    console.log(`carryPlan's parts: steps ${a[12]}, ${b[12]}; peak's step ${a[13]}, ${b[13]}; carried ${a[14]}, solve ${a[15]}, u* ${a[16]}, oil ${a[17]} | ${a[18]}`);
    check('carryPlan keeps the peak\'s parts: its step, the face as carried and the solve\'s (signed, cells a step), u* and the oil across it', a[12] === 1 && a[13] === 1 && near(a[14], -5) && near(a[15], -3) && near(a[16], 1) && near(a[17], 0.9) && near(a[18], 0.1),
      `step ${a[13]} (1), carried ${a[14]} (-5), solve ${a[15]} (-3), u* ${a[16]} (1), oil ${a[17]} | ${a[18]} (0.9 | 0.1)`);
    const round = [0.7, -0.4, 1, 0.25, 0.75, -3, -1.5, -0.25, 1.25, 0.5, -2.25, 3];
    console.log(`carryPlan round the peak: ${a.slice(19, 31).join(' ')} (want ${round.join(' ')})`);
    check('carryPlan keeps the solve\'s P, the mobility and each cell\'s four faces outward round the peak (cells a step)', round.every((v, k) => near(a[19 + k], v)),
      `${a.slice(19, 31).map(x => +x.toFixed(4)).join(' ')} against ${round.join(' ')}`);
    check('a slower step counts itself and leaves the peak\'s parts where they were', b[12] === 2 && b[13] === 1 && near(b[14], -5),
      `steps ${b[12]} (2), peak's step ${b[13]} (1), carried ${b[14]} (-5)`);
  }

  // pressedFaces: the old plate's faces, built as bodyAdvect builds them.
  const pf = await page.evaluate(async ({ N }) => {
    // The packed pressure's index of cell (i, j) (PACKED in src/gpu/wgsl/fluid/shared.ts): by colour, then row, then half the column.
    const packedIndex = (i, j, n) => ((i + j) & 1) * n * (n / 2) + j * (n / 2) + (i >> 1);
    const s = lab.solver();
    const device = s.device;
    let pipe = null;
    for (let k = 0; k < 400 && !pipe; k++) {
      pipe = s.pipeline('pressedFaces', 'r32float');
      if (!pipe) await new Promise((res) => setTimeout(res, 50));
    }
    if (!pipe) return { error: 'pressedFaces never built' };
    let seed = 777;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const vel = new Float32Array(N * N * 4).map((_, i) => (i % 4 < 2 ? 2 * (rnd() - 0.5) : 0));
    const pr = new Float32Array(N * N).map(() => (rnd() - 0.5) / N);
    const RC = 1.25;
    const velT = device.createTexture({ size: [N, N], format: 'rgba32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: velT }, vel, { bytesPerRow: N * 16 }, [N, N]);
    const prBuf = device.createBuffer({ size: pr.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(prBuf, 0, pr);
    const argBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(argBuf, 0, new Float32Array([0, 0, 0, 0, 0, 1 / N, RC, 0]));
    const kept = device.createBuffer({ size: N * N * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const back = device.createBuffer({ size: N * N * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe);
    pass.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [s.sim, argBuf, velT, prBuf, kept].map((r, binding) => ({ binding, resource: r instanceof GPUBuffer ? { buffer: r } : r.createView() })) }));
    pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
    pass.end();
    enc.copyBufferToBuffer(kept, 0, back, 0, N * N * 16);
    device.queue.submit([enc.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(back.getMappedRange().slice(0));
    back.unmap();
    // bodyAdvect's face (src/gpu/wgsl/fluid/carry.ts), done here in doubles.
    const cl = (v) => Math.max(0, Math.min(N - 1, v));
    const P = (i, j) => pr[packedIndex(cl(i), cl(j), N)];
    const V = (i, j, c) => vel[(cl(i) + cl(j) * N) * 4 + c];
    const face = (i, j, ex, ey) => {
      const bi = i + ex, bj = j + ey, tx = ey, ty = ex;
      const va = [0, 1].map((c) => V(i - tx, j - ty, c) + 2 * V(i, j, c) + V(i + tx, j + ty, c));
      const vb = [0, 1].map((c) => V(bi - tx, bj - ty, c) + 2 * V(bi, bj, c) + V(bi + tx, bj + ty, c));
      const pa = P(i, j), pb = P(bi, bj);
      const wide = 0.25 * ((pb - P(i - ex, j - ey)) + (P(bi + ex, bj + ey) - pa));
      return ((va[0] + vb[0]) * ex + (va[1] + vb[1]) * ey) * 0.125 + (wide - (pb - pa)) * N * RC;
    };
    let worstFace = 0, largest = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = (i + j * N) * 4;
      const east = i + 1 < N ? face(i, j, 1, 0) : 0;
      const north = j + 1 < N ? face(i, j, 0, 1) : 0;
      largest = Math.max(largest, Math.abs(east), Math.abs(north));
      worstFace = Math.max(worstFace, Math.abs(f[q] - east), Math.abs(f[q + 1] - north));
    }
    return { worstFace, largest };
  }, { N });
  if (pf.error) check('pressedFaces ran', false, pf.error);
  else {
    console.log(`pressedFaces: largest face ${pf.largest.toFixed(3)}, worst difference from bodyAdvect's face ${pf.worstFace.toExponential(2)}`);
    check('pressedFaces builds each face as bodyAdvect builds it', pf.largest > 0.5 && pf.worstFace <= 1e-5 * pf.largest, pf.worstFace.toExponential(2));
  }

  for (const kind of KINDS) {
    for (const made of kind.air ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'D']) {
      const r = await page.evaluate(async ({ N, kind, made }) => {
        // As packedIndex above (the page cannot see this script's functions).
        const packedIndex = (i, j, n) => ((i + j) & 1) * n * (n / 2) + j * (n / 2) + (i >> 1);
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
          } else if (made === 'A' || made === 'D') {
            // A checkerboard: (i + j) even cells send out through all four faces, each at the clamp (k = 1); D at twice it.
            const at = made === 'D' ? 0.9 : 0.45;
            const sgn = (i + j) % 2 === 0 ? at : -at;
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
        /*
          The old plate builds its faces itself (pressedFaces) from a velocity
          and the packed pressure. A and D: no velocity and a checkerboard of
          pressure ±P, which the Rhie–Chow term sees whole (wide is 0 inside
          the grid), so every face inside is 2P·n out of the high cells: P for
          0.45 a face at k = 1, or 0.9. B: a random velocity and pressure.
        */
        let oldVel = null, prBuf = null;
        if (kind.plate === 'old') {
          const v = new Float32Array(N * N * 4);
          const pr = new Float32Array(N * N);
          const P = (made === 'D' ? 0.9 : 0.45) / (2 * N);
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            if (made === 'B') { v[(i + j * N) * 4] = 2 * (rnd() - 0.5); v[(i + j * N) * 4 + 1] = 2 * (rnd() - 0.5); pr[packedIndex(i, j, N)] = 1.2 * (rnd() - 0.5) / N; }
            else pr[packedIndex(i, j, N)] = (i + j) % 2 === 0 ? P : -P;
          }
          oldVel = tex('rgba32float', v);
          prBuf = device.createBuffer({ size: pr.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
          device.queue.writeBuffer(prBuf, 0, pr);
        }
        // One substep of the whole step (sub[0] = 1) and its largest face (sub[2]), as carryPlan writes them.
        let largest = 0;
        for (let q = 0; q < faces.length; q += 4) largest = Math.max(largest, Math.abs(faces[q]), Math.abs(faces[q + 1]));
        const subBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(subBuf, 0, new Float32Array([1, 1, largest, 0, 0, 0, 0, 0]));
        /*
          A planned step past the clamp (B and D: a face asks more than 0.45 a
          substep) runs the solver's own carryClamped before its carries, as
          carryPlan's indirect slot dispatches it: each cell's kept outflow
          made what its faces carry (PLAN 19ak-38d-2g).
        */
        let clampPipe = null;
        if (kind.plate === 'plan' && largest > 0.45) {
          for (let k = 0; k < 400 && !clampPipe; k++) {
            clampPipe = s.thinPipe('carryClamped');
            if (!clampPipe) await new Promise((res) => setTimeout(res, 50));
          }
          if (!clampPipe) return { error: 'carryClamped never built' };
        }
        // A.a: the share of the step done, the air's room (none), and 1 on the split's first substep; A.b.y the displacement, 1/N so a face's k is 1; A.b.w the rest gap.
        const argBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        // C: the air takes all its room (A.a.y = 1), so a cell half air holds half a cell of liquid.
        device.queue.writeBuffer(argBuf, 0, new Float32Array([0, made === 'C' ? 1 : 0, kind.first ? 1 : 0, 0, 0, 1 / N, 1, kind.plate === 'old' ? 0 : 0.45]));
        const src = field(1);
        if (made === 'C') for (let j = 2; j < N - 2; j += 4) for (let i = 2; i < N - 2; i += 4) src.fill(0.01, (i + j * N) * 4, (i + j * N) * 4 + 4);
        const src2 = kind.split ? src.map((v, i) => v * (made === 'A' || made === 'D' ? 0.5 : rnd())) : field(1);
        const a = tex('rgba32float', src);
        const dst = tex();
        const vel = oldVel ?? tex('rgba32float', ride);
        let a2 = null, dst2 = null;
        if (kind.fields === 2) { a2 = tex('rgba32float', src2); dst2 = tex(); }
        // Bound as each plate's runner binds: carrySubsteps, runThinFaced (no plan), runPressed and runPressed2 (the kept faces in the pressure's slot).
        let entries, kept = null;
        if (kind.plate === 'old') {
          kept = device.createBuffer({ size: N * N * 16, usage: GPUBufferUsage.STORAGE });
          entries = kind.split ? [s.sim, argBuf, a, a2, vel, dst, dst2, kept] : [s.sim, argBuf, a, vel, dst, kept];
        } else {
          entries = [s.sim, argBuf, a, vel, dst, facesBuf, ...(kind.plate === 'plan' ? [subBuf] : []), s.squeeze.read, s.hsMob];
          if (kind.fields === 2) entries.push(a2, dst2);
          if (kind.split) entries.push(tex());
        }
        let keptPipe = null;
        if (kept) {
          for (let k = 0; k < 400 && !keptPipe; k++) {
            keptPipe = s.pipeline('pressedFaces', 'r32float');
            if (!keptPipe) await new Promise((res) => setTimeout(res, 50));
          }
          if (!keptPipe) return { error: 'pressedFaces never built' };
        }
        /*
          The air's room. A and B: no air (A.a.y 0), so every liquid is 1 and
          the held faces are the plain carry's. C: lone cells almost all air
          on C's held rows, and the give and inflow written
          by the solver's own airGiveSub, as carrySubsteps runs it before each
          substep: a full source beside an air cell gives it its held share,
          and the air cell must count that, not the whole first-order face
          (a give of 1 for full cells counts more than comes and makes colour).
          What each cell hands on is then solved by the solver's own donor
          kernels (airDonorStart and its step), the texture the carry binds
          since 15g-8f. Two steps: the air cells here stand alone, so colour
          crosses one of them and never two, and an even count ends the
          answer in the first texture, as solveDonor's does.
        */
        let airTiles = null, give = null, airWas = null, airNow = null, inflow = null, donor = null, donorOdd = null;
        if (kind.air) {
          const air = new Float32Array(N * N);
          // C: lone cells almost all air (its liquid 0.01, holding the colour of 0.01 of a cell), each with a full cell west.
          if (made === 'C') for (let j = 2; j < N - 2; j += 4) for (let i = 2; i < N - 2; i += 4) air[i + j * N] = 0.99;
          airWas = tex('r32float', air); airNow = tex('r32float', air);
          give = tex('r32float', new Float32Array(N * N).fill(1));
          inflow = tex('rgba32float', new Float32Array(N * N * 4));
          donor = tex('rgba32float', new Float32Array(N * N * 4));
          donorOdd = tex('rgba32float', new Float32Array(N * N * 4));
          /*
            The step's mark of which 8 by 8 tiles hold air (PLAN 52-13a-9), which
            every kernel of the air binds last since it skips the rest. The mark's
            own pass does not run here, so every tile is on: these kernels
            then work every cell they worked before there was a mark. The first
            word is the solver's `airAllTiles`, off here as it is in a show.
          */
          const marks = new Uint32Array(1 + Math.ceil(N / 8) ** 2).fill(1);
          marks[0] = 0;
          airTiles = device.createBuffer({ size: marks.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
          device.queue.writeBuffer(airTiles, 0, marks);
          entries.push(airWas, airNow, donor, airTiles);
        }
        let givePipe = null, donorStart = null, donorStep = null;
        if (made === 'C') {
          for (let k = 0; k < 400 && !givePipe; k++) {
            givePipe = s.airGivePipe(kind.plate === 'plan');
            if (!givePipe) await new Promise((res) => setTimeout(res, 50));
          }
          if (!givePipe) return { error: `airGive${kind.plate === 'plan' ? 'Sub' : 'Thin'} never built` };
          const stepName = kind.plate === 'plan' ? 'airDonorSub' : 'airDonorThin';
          for (let k = 0; k < 400 && !(donorStart && donorStep); k++) {
            donorStart = s.donorPipe('airDonorStart');
            donorStep = s.donorPipe(stepName);
            if (!donorStart || !donorStep) await new Promise((res) => setTimeout(res, 50));
          }
          if (!donorStart || !donorStep) return { error: `airDonorStart or ${stepName} never built` };
        }
        let group;
        try {
          group = device.createBindGroup({
            layout: pipe.getBindGroupLayout(0),
            entries: entries.map((res, binding) => ({ binding, resource: res instanceof GPUBuffer ? { buffer: res } : res.createView() })),
          });
        } catch (e) { return { error: `${kind.label ?? kind.name}: ${String(e).slice(0, 200)}` }; }
        const enc = device.createCommandEncoder();
        const pass = enc.beginComputePass();
        if (clampPipe) {
          pass.setPipeline(clampPipe);
          pass.setBindGroup(0, device.createBindGroup({
            layout: clampPipe.getBindGroupLayout(0),
            entries: [s.sim, argBuf, facesBuf, subBuf].map((res, binding) => ({ binding, resource: { buffer: res } })),
          }));
          pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
        }
        if (keptPipe) {
          pass.setPipeline(keptPipe);
          pass.setBindGroup(0, device.createBindGroup({
            layout: keptPipe.getBindGroupLayout(0),
            entries: [s.sim, argBuf, vel, prBuf, kept].map((res, binding) => ({ binding, resource: res instanceof GPUBuffer ? { buffer: res } : res.createView() })),
          }));
          pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
        }
        if (givePipe) {
          const g = device.createBindGroup({
            layout: givePipe.getBindGroupLayout(0),
            entries: [s.sim, argBuf, vel, give, facesBuf, ...(kind.plate === 'plan' ? [subBuf] : []), s.squeeze.read, s.hsMob, airWas, airNow, inflow, airTiles]
              .map((res, binding) => ({ binding, resource: res instanceof GPUBuffer ? { buffer: res } : res.createView() })),
          });
          pass.setPipeline(givePipe);
          pass.setBindGroup(0, g);
          pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
          const solve = (p, list) => {
            pass.setPipeline(p);
            pass.setBindGroup(0, device.createBindGroup({
              layout: p.getBindGroupLayout(0),
              entries: list.map((res, binding) => ({ binding, resource: res instanceof GPUBuffer ? { buffer: res } : res.createView() })),
            }));
            pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
          };
          solve(donorStart, [s.sim, argBuf, a, give, donor, donorOdd, airTiles]);
          for (const [from, to] of [[donor, donorOdd], [donorOdd, donor]]) {
            solve(donorStep, [s.sim, argBuf, a, airWas, airNow, give, inflow, from, to, ...(kind.plate === 'plan' ? [subBuf] : []), airTiles]);
          }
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
        const before = kind.split && (kind.whole || kind.first) ? src : kind.split ? src.map((v, i) => v + src2[i]) : src;
        const after = kind.split && !kind.whole ? got[0].map((v, i) => v + got[1][i]) : got[0];
        const sum = (d) => d.reduce((t, v) => t + v, 0);
        let least = Infinity, srcMax = 0, srcMin = Infinity, sinkMax = 0, sinkMin = Infinity;
        for (const d of got) for (const v of d) least = Math.min(least, v);
        // Two cells in from the wall: a source on the wall has three faces (1.35, so a third each), and its sinks take that.
        // Three on the old plate: the packed pressure is level past the wall, so the faces beside it are three quarters of the rest.
        const m = kind.plate === 'old' ? 3 : 2;
        for (let j = m; j < N - m; j++) for (let i = m; i < N - m; i++) {
          const v = after[(i + j * N) * 4];
          if ((i + j) % 2 === 0) { srcMax = Math.max(srcMax, v); srcMin = Math.min(srcMin, v); } else { sinkMax = Math.max(sinkMax, v); sinkMin = Math.min(sinkMin, v); }
        }
        const pairBefore = kind.fields === 2 && !kind.split ? sum(src2) : null;
        const pairAfter = kind.fields === 2 && !kind.split ? sum(got[1]) : null;
        return { t0: sum(before), t1: sum(after), want: 2 * before[(1 + 2 * N) * 4], least, srcMax, srcMin, sinkMax, sinkMin, pairBefore, pairAfter, moved: after.some((v, i) => Math.abs(v - before[i]) > 1e-6) };
      }, { N, kind, made });
      if (r.error) { check(`${kind.label ?? kind.name} ${made}: the carry ran`, false, r.error); continue; }
      const gain = (r.t1 - r.t0) / r.t0;
      console.log(`${kind.label ?? kind.name} ${made}: total ${r.t0.toFixed(3)} -> ${r.t1.toFixed(3)} (${(100 * gain).toFixed(4)}%), least ${r.least.toExponential(2)}${made === 'A' || made === 'D' ? `, sources ${r.srcMin.toFixed(4)}..${r.srcMax.toFixed(4)}, sinks ${r.sinkMin.toFixed(4)}..${r.sinkMax.toFixed(4)}` : ''}`);
      check(`${kind.label ?? kind.name} ${made}: the carry moved the colour`, r.moved);
      check(`${kind.label ?? kind.name} ${made}: no colour made, the total kept to ${KEPT}`, Math.abs(gain) < KEPT, `${(100 * gain).toFixed(4)}%`);
      check(`${kind.label ?? kind.name} ${made}: no cell under nothing`, r.least > -1e-6, r.least.toExponential(2));
      if (r.pairBefore !== null) {
        const g2 = (r.pairAfter - r.pairBefore) / r.pairBefore;
        check(`${kind.label ?? kind.name} ${made}: the species beside it kept too`, Math.abs(g2) < KEPT, `${(100 * g2).toFixed(4)}%`);
      }
      if (made === 'A' || made === 'D') {
        check(`${kind.label ?? kind.name} ${made}: every source cell gave all it held and no more`, Math.abs(r.srcMax) < 1e-5 && Math.abs(r.srcMin) < 1e-5, `${r.srcMin.toFixed(5)}..${r.srcMax.toFixed(5)}`);
        // Twice what each cell held: the split's later substeps carry the water's share and the oil's, 1 and ½.
        check(`${kind.label ?? kind.name} ${made}: every sink took its own and its four quarters, ${r.want}`, Math.abs(r.sinkMax - r.want) < 1e-4 && Math.abs(r.sinkMin - r.want) < 1e-4, `${r.sinkMin.toFixed(5)}..${r.sinkMax.toFixed(5)}`);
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
