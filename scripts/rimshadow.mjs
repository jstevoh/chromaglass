#!/usr/bin/env node
/**
 * The dark band round a drop's rim is whole: no water cell in its reach skips it.
 *
 *   npm run rimshadow     (the plate's derive pass, in the lab: any adapter that renders)
 *
 * A drop of oil in the gap is a lens with a curved wall, and its wall bends
 * the lamp's light past the projector's head lens, so on the wall every drop
 * is ringed by a dark band (the pupil loss, oplPupilLoss in
 * wgsl/plateTransmit.ts, from |∇OPL| the derive pass writes in .z). The
 * derive pass reads the optical path at taps up to three cells round each
 * cell. Until PLAN 18e-13 it read each tap's own oil only where the middle
 * cell held more than 0.001 of it, and gave every tap the middle's view
 * otherwise. The solver's oil tail runs to zero and under it one to three
 * cells out from a rim (Splodascope, 192², five seconds: one water cell in
 * eight within the stencil's reach of a drop at 0.001 or less), so the cells
 * past the cut saw no rim, drew no band, and the band was punched with
 * cell-sized pale holes; between two drops, where both bands meet, they ran
 * down the water's middle as a beaded pale line. The owner saw it on a
 * Retina screen (2026-12-07): "some pixelation that kinda sucks", "the
 * white-ish section between the red/orange blobs".
 *
 * So this lays one drop of oil as the solver leaves one: a tanh rim
 * (half-width EPS cells), its tail a little under zero past about three cells
 * and packed as 0 there (packView clamps), in clear water with no dye, and
 * reads .z the derive pass writes, against its twin: the same drop with its
 * water floored at 0.0011, just over the old tap test, which every derive
 * pass reads tap by tap and whose OPL differs by a flat 0.0011 of oil's
 * index step, nothing a gradient sees:
 *
 *   a. every water cell past the tail's cut whose twin still reads the rim
 *      (over 2% of the peak: the stencil's reach) reads at least 90% of it;
 *   b. anywhere on the plate the two bands differ by under 5% of the peak;
 *   c. the control: water well past the stencil's reach reads under 1% of
 *      the peak, so the band did not just spread everywhere;
 *   d. the control: the band's peak sits on the rim (within a cell of s = 1/2).
 *
 * On the derive pass before 18e-13 (its tap test put back) a and b fail,
 * c and d pass: the PR that wrote this printed both.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 192;
const R = 24;       // the drop's radius, cells
const EPS = 1.0;    // its rim's tanh half-width, cells: the solver's is about one (plateInterface.ts)
const UNDER = 0.002; // how far under zero the tail runs before it is packed (the lab's Splodascope: down to -0.005)

const { page, close } = await openLab();
try {
  const r = await page.evaluate(async ({ N, R, EPS, UNDER }) => {
    await lab.create(N);
    lab.flush();
    await lab.step(1);
    const solver = lab.solver();
    const device = solver.device;
    const plate = new lab.WebGPUPlate(device, 'rgba8unorm');
    plate.pack.set('logicalGrid', N).set('gridSize', N);
    const target = device.createTexture({ size: [256, 256], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const half = (v) => {
      const e = (v >> 10) & 31, f = v & 1023, s = v & 0x8000 ? -1 : 1;
      return e === 0 ? s * f * 2 ** -24 : e === 31 ? 0 : s * (1 + f / 1024) * 2 ** (e - 15);
    };
    // The drop, off the grid's axes so its rim crosses cells at every phase.
    const cx = N * 0.5 + 0.37, cy = N * 0.5 - 0.21;
    const oilAt = (x, y) => {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      return Math.max(0, 0.5 * (1 + Math.tanh((R - d) / EPS)) - UNDER);
    };
    // Where the packed tail reads 0: the cut, in cells from the middle.
    const cut = R + EPS * Math.atanh(1 - 2 * UNDER);
    // The drop as the solver leaves it (floor 0), and the same drop with its water floored at 0.0011, over the old tap test's 0.001.
    const draw = async (floor) => {
      const view = device.createTexture({ size: [N, N], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      const words = new Uint32Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = (y * N + x) * 4;
        words[k] = Math.round(65535 * Math.max(floor, oilAt(x, y))) << 16 >>> 0;
        words[k + 3] = Math.round(65535 * 0.03 / 0.06); // the rest gap
      }
      device.queue.writeTexture({ texture: view }, words, { bytesPerRow: N * 16 }, [N, N]);
      const enc = device.createCommandEncoder();
      plate.draw(enc, target.createView(), { width: 256, height: 256 }, [{ dye: solver.dye.read, velForced: solver.velForced, grain: null, particles: null, air: null, view }]);
      device.queue.submit([enc.finish()]);
      const tex = plate.layers[0].derived;
      const w = tex.width, h = tex.height;
      const row = Math.ceil((w * 8) / 256) * 256;
      const buf = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const e2 = device.createCommandEncoder();
      e2.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [w, h]);
      device.queue.submit([e2.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const halves = new Uint16Array(buf.getMappedRange().slice(0));
      buf.unmap();
      return { w, h, z: (x, y) => half(halves[y * (row / 2) + x * 4 + 2]) };
    };
    const solverLike = await draw(0);
    const floored = await draw(0.0011);
    const { w, h } = solverLike;
    // .z by distance from the drop's middle, in cells of the logical grid.
    const scale = N / w;
    const cells = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot((x + 0.5) * scale - cx, (y + 0.5) * scale - cy);
      cells.push({ d, z: solverLike.z(x, y), ref: floored.z(x, y) });
    }
    return { w, h, cut, cells };
  }, { N, R, EPS, UNDER });

  const { cut, cells } = r;
  let peak = 0, peakD = 0;
  for (const c of cells) if (c.ref > peak) { peak = c.ref; peakD = c.d; }
  const band = (lo, hi) => cells.filter((c) => c.d >= lo && c.d < hi);
  // Past the cut, the cells whose floored twin still reads the rim (over 2% of the peak): the stencil's reach.
  const past = band(cut, cut + 3).filter((c) => c.ref > 0.02 * peak);
  const worst = past.reduce((m, c) => Math.min(m, c.z / c.ref), Infinity);
  let off = 0;
  for (const c of cells) off = Math.max(off, Math.abs(c.z - c.ref));
  const far = band(R + 7, R + 12);
  const farMost = far.reduce((m, c) => Math.max(m, Math.abs(c.z)), 0);

  console.log(`  the rim at ${R} cells, the tail packed as 0 past ${cut.toFixed(2)}; .z peak ${peak.toExponential(3)} at ${peakD.toFixed(2)} cells`);
  check('a. every water cell past the tail\'s cut and in the stencil\'s reach reads the rim', past.length > 50 && worst > 0.9,
    `least ${(worst * 100).toFixed(1)}% of its floored twin's over ${past.length} cells (at least 90%)`);
  check('b. the band is the same whether the tail is packed as 0 or not', off < 0.05 * peak,
    `most ${(off / peak * 100).toFixed(2)}% of the peak apart anywhere (under 5%)`);
  check('c. control: water past the stencil\'s reach reads no rim', far.length > 50 && farMost < 0.01 * peak,
    `most ${(farMost / peak * 100).toFixed(3)}% of the peak over ${far.length} cells 7 to 12 cells past the rim (under 1%)`);
  check('d. control: the band peaks on the rim', Math.abs(peakD - R) < 1,
    `peak ${(peakD - R).toFixed(2)} cells from s = 1/2 (within 1)`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
