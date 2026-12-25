#!/usr/bin/env node
/**
 * A directed hand carry of the ferrofluid skips the gather search (PLAN.md 9r).
 *
 *   npm run carryskip
 *   npm run carryskip -- --software   (run on SwiftShader even on a Mac)
 *
 * `phaseCarry` (src/gpu/wgsl/fluid/phase.ts) used to search every cell in the
 * (2R + 1)^2 box around `p` to find which senders land on `p`. Only a radial
 * puff (`outward = true`, A.b.w > 0.5) needs that search, because its map
 * bends outward from the hand's centre. Along a directed stroke (the Finger or
 * a directed Blow), every cell shifts by the same integer vector `step`, so
 * only `p` itself (when `p + step` would leave the plate, or `step == 0`) and
 * `p - step` (when it is on the plate and `step != 0`) can land on `p`. On a
 * 512^2 plate with the remote's widest directed Blow (r = 64, hop = 29, R = 30),
 * the gather loop checked 3721 candidates per cell over ~28 000 cells.
 *
 * This harness compares the current tree's `phaseCarry` against the original
 * gather-loop kernel pinned verbatim below (`GATHER_PHASE_CARRY`), injected via
 * an esbuild plugin so the comparison never depends on git history. It checks:
 *
 *   1. The reference lab really runs the gather search (> 1000 candidate checks
 *      and > 1000 loop steps per rim cell on the 512^2 widest directed Blow).
 *   2. Exact bit-for-bit byte equality (`Uint32Array` over every `r32float` cell)
 *      across 512^2 widest directed Blow, both diagonal signs (testing the
 *      floating-point addition order where `p` and `p - step` both land on `p`),
 *      64^2 boundary pools touching the plate edge for both step signs, a
 *      zero-cell rounded hop (`hop * N < 0.5`), and a 64^2 radial puff.
 *   3. Exact GPU-executed candidate checks and loop iterations inside `main`
 *      on the 512^2 widest directed Blow: the current tree checks at most 2
 *      source cells per cell and runs 0 loop iterations (vs ~3723 and ~3782 on
 *      the gather loop).
 *   4. A radial puff still executes the gather loop and matches byte for byte.
 *   5. Uninstrumented GPU time per 512^2 widest directed Blow dispatch is lower
 *      than the gather reference.
 */
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const software = process.argv.includes('--software');

// Load the app's own remote blow constants from src/lib/handCarry.ts via esbuild
// so this harness always measures the real remoteBlowRadius and BLOW_STRENGTH.
async function loadHandCarry() {
  const out = await build({
    entryPoints: ['src/lib/handCarry.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'warning',
  });
  const src = out.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
  return { BLOW_STRENGTH: mod.BLOW_STRENGTH, remoteBlowRadius: mod.remoteBlowRadius };
}

// Verbatim phaseCarry from origin/main (before 9r), used as the reference and control.
const GATHER_PHASE_CARRY = `  phaseCarry: \`\${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
fn took(q: vec2i) -> f32 { return A.a.w * max(0.0, 1.0 - length((vec2f(q) + 0.5) / S.n - A.a.xy) / A.a.z); }
fn inPlate(q: vec2i) -> bool { return q.x >= 0 && q.y >= 0 && q.x < i32(S.n) && q.y < i32(S.n); }
// Where cell q's share lands, in whole cells, so each sender has one.
fn dest(q: vec2i) -> vec2i {
  var d = A.b.xy;
  if (A.b.w > 0.5) {
    let o = (vec2f(q) + 0.5) / S.n - A.a.xy;
    d = select(vec2f(0.0), o / max(length(o), 1e-6), length(o) > 0.5 / S.n);
  }
  let to = q + vec2i(round(d * A.b.z * S.n));
  return select(q, to, inPlate(to));
}
\${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let c = textureLoad(src, p, 0).r;
  // Nothing reaches a cell further than a hop past the hand's rim.
  if (length(uvOf(id) - A.a.xy) > A.a.z + A.b.z + 2.0 / S.n) {
    textureStore(dst, p, vec4f(c, 0.0, 0.0, 0.0));
    return;
  }
  var v = c * (1.0 - took(p));
  let R = i32(ceil(A.b.z * S.n)) + 1;
  for (var j = -R; j <= R; j++) { for (var i = -R; i <= R; i++) {
    let q = p + vec2i(i, j);
    if (inPlate(q) && all(dest(q) == p)) { v += textureLoad(src, q, 0).r * took(q); }
  } }
  textureStore(dst, p, vec4f(v, 0.0, 0.0, 0.0));
}\`,`;

const PHASE_CARRY_RE = /  phaseCarry: `\$\{HEAD\}[\s\S]*?textureStore\(dst, p, vec4f\(v, 0\.0, 0\.0, 0\.0\)\);\n\}`,/;

function phasePlugin({ replaceWithGather = false } = {}) {
  return {
    name: 'carryskip-phase',
    setup(b) {
      b.onLoad({ filter: /src\/gpu\/wgsl\/fluid\/phase\.ts$/ }, (args) => {
        let src = readFileSync(args.path, 'utf8');
        if (!PHASE_CARRY_RE.test(src)) {
          throw new Error(`carryskip: could not locate phaseCarry in ${args.path}`);
        }
        if (replaceWithGather) {
          src = src.replace(PHASE_CARRY_RE, GATHER_PHASE_CARRY);
        }
        const tail = '\nglobalThis.__cgPhaseCarry = PHASE_KERNELS.phaseCarry;\n';
        return { contents: src + tail, loader: 'ts' };
      });
    },
  };
}

// Instrument `fn main` in a compiled phaseCarry WGSL string to count per-cell
// candidate checks (src loads + dest() calls) and loop body iterations.
function instrumentPhaseCarry(wgsl) {
  const mainMatch = /@compute\s+@workgroup_size\([^)]+\)\s*fn main\s*\(/.exec(wgsl);
  if (!mainMatch) throw new Error('carryskip: @compute fn main not found in phaseCarry');
  const before = wgsl.slice(0, mainMatch.index);
  let main = wgsl.slice(mainMatch.index);
  const injected = `@group(0) @binding(4) var<storage, read_write> probeStats: array<u32>;
var<private> probeChecks: u32 = 0u;
var<private> probeLoops: u32 = 0u;
fn probeLoad(tex: texture_2d<f32>, pos: vec2i, level: i32) -> vec4f { probeChecks += 1u; return textureLoad(tex, pos, level); }
fn probeDest(q: vec2i) -> vec2i { probeChecks += 1u; return dest(q); }
`;
  main = main.replace(/textureLoad\(src,/g, 'probeLoad(src,');
  main = main.replace(/\bdest\(/g, 'probeDest(');
  main = main.replace(/\b(for|while)\s*\([^{]*\{/g, (m) => `${m} probeLoops += 1u;`);
  main = main.replace(/\bloop\s*\{/g, (m) => `${m} probeLoops += 1u;`);
  main = main.replace(/textureStore\(dst,\s*p,\s*vec4f\([^;]+;\s*/g, (m) =>
    `let probeIdx = (p.x + p.y * i32(S.n)) * 2; probeStats[probeIdx] = probeChecks; probeStats[probeIdx + 1] = probeLoops; ${m}`,
  );
  return before + injected + main;
}

const { BLOW_STRENGTH, remoteBlowRadius } = await loadHandCarry();
// kTool = 3 (inside TOOL_AMOUNT.max = 5) with hard press g.amount = 1 gives amt = 6:
// remoteBlowRadius(6, true) = 16 -> r = 64, hop = 29, R = 30 on 512^2 (~28 353 cells, 3721/cell).
const WIDE_AMT = 6;
const WIDE_RADIUS = remoteBlowRadius(WIDE_AMT, true);
const WIDE_STRENGTH = BLOW_STRENGTH * WIDE_AMT;

const SCENES = [
  {
    name: '512² widest directed blow (+x)',
    n: 512,
    pools: [[0.46, 0.5, 0.14, 0.9], [0.58, 0.45, 0.08, 0.6]],
    carry: { kind: 'blow', x: 0.5, y: 0.5, radius: WIDE_RADIUS, strength: WIDE_STRENGTH, dx: 1, dy: 0 },
    measure: true,
  },
  {
    name: '512² diagonal directed blow (+x, +y)',
    n: 512,
    pools: [[0.5, 0.5, 0.15, 0.85]],
    carry: { kind: 'blow', x: 0.5, y: 0.5, radius: WIDE_RADIUS, strength: WIDE_STRENGTH, dx: 0.6, dy: 0.8 },
  },
  {
    name: '512² diagonal directed blow (-x, -y)',
    n: 512,
    pools: [[0.5, 0.5, 0.15, 0.85]],
    carry: { kind: 'blow', x: 0.5, y: 0.5, radius: WIDE_RADIUS, strength: WIDE_STRENGTH, dx: -0.6, dy: -0.8 },
  },
  {
    name: '64² edge-overlap directed (+3, +2)',
    n: 64,
    pools: [[0.96, 0.96, 0.18, 0.9], [0.05, 0.05, 0.14, 0.7]],
    carry: { kind: 'raw', x: 0.96, y: 0.96, r: 12 / 64, ux: 3, uy: 2, take: 0.6, hop: Math.hypot(3, 2) / 64, outward: false },
  },
  {
    name: '64² edge-overlap directed (-3, -2)',
    n: 64,
    pools: [[0.04, 0.04, 0.18, 0.9], [0.95, 0.95, 0.14, 0.7]],
    carry: { kind: 'raw', x: 0.04, y: 0.04, r: 12 / 64, ux: -3, uy: -2, take: 0.6, hop: Math.hypot(3, 2) / 64, outward: false },
  },
  {
    name: '64² zero-cell rounded hop',
    n: 64,
    pools: [[0.5, 0.5, 0.25, 0.8]],
    carry: { kind: 'raw', x: 0.5, y: 0.5, r: 10 / 64, ux: 1, uy: 0, take: 0.5, hop: 0.3 / 64, outward: false },
  },
  {
    name: '64² radial puff (outward = true)',
    n: 64,
    pools: [[0.5, 0.5, 0.25, 0.9]],
    carry: { kind: 'raw', x: 0.5, y: 0.5, r: 16 / 64, ux: 0, uy: 0, take: 0.5, hop: 7 / 64, outward: true },
    puffProbe: true,
  },
];

async function runSuite(labHandle, instrumentedFnSource) {
  return labHandle.page.evaluate(async ({ scenes, instrSrc }) => {
    const rawWgsl = globalThis.__cgPhaseCarry;
    if (typeof rawWgsl !== 'string') throw new Error('missing __cgPhaseCarry');
    const instrument = new Function(`return (${instrSrc})`)();
    const instrWgsl = instrument(rawWgsl);

    const resolveCarry = (c, L) => {
      if (c.kind === 'blow') return lab.blowCarry(c.x * L, c.y * L, c.radius, c.strength, c.dx, c.dy, L);
      return { x: c.x, y: c.y, r: c.r, ux: c.ux, uy: c.uy, take: c.take, hop: c.hop, outward: c.outward };
    };

    const probeCounts = async (n, g) => {
      const device = lab.solver().device;
      const module = device.createShaderModule({ label: 'carryskip probe', code: instrWgsl });
      const info = await module.getCompilationInfo();
      const errs = info.messages.filter((m) => m.type === 'error');
      if (errs.length) throw new Error(`probe WGSL error: ${errs.map((e) => e.message).join('; ')}`);
      const pipe = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
      const simBuf = device.createBuffer({ size: 256, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const simF = new Float32Array(64);
      simF[0] = n; simF[1] = n;
      device.queue.writeBuffer(simBuf, 0, simF);
      const len = Math.hypot(g.ux, g.uy);
      const argsBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const ux = g.outward ? 0 : g.ux / len;
      const uy = g.outward ? 0 : g.uy / len;
      device.queue.writeBuffer(argsBuf, 0, new Float32Array([g.x, g.y, g.r, Math.min(1, g.take), ux, uy, g.hop, g.outward ? 1 : 0]));
      const srcTex = device.createTexture({ size: [n, n], format: 'r32float', usage: GPUTextureUsage.TEXTURE_BINDING });
      const dstTex = device.createTexture({ size: [n, n], format: 'r32float', usage: GPUTextureUsage.STORAGE_BINDING });
      const statsSize = n * n * 2 * 4;
      const statsBuf = device.createBuffer({ size: statsSize, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      const readBuf = device.createBuffer({ size: statsSize, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const bg = device.createBindGroup({
        layout: pipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: simBuf } },
          { binding: 1, resource: { buffer: argsBuf } },
          { binding: 2, resource: srcTex.createView() },
          { binding: 3, resource: dstTex.createView() },
          { binding: 4, resource: { buffer: statsBuf } },
        ],
      });
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bg);
      pass.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(n / 8));
      pass.end();
      enc.copyBufferToBuffer(statsBuf, 0, readBuf, 0, statsSize);
      device.queue.submit([enc.finish()]);
      await readBuf.mapAsync(GPUMapMode.READ);
      const u32 = new Uint32Array(readBuf.getMappedRange().slice(0));
      readBuf.unmap();
      simBuf.destroy(); argsBuf.destroy(); srcTex.destroy(); dstTex.destroy(); statsBuf.destroy(); readBuf.destroy();
      let maxChecks = 0, maxLoops = 0, totalChecks = 0, totalLoops = 0, rimCells = 0, rimChecks = 0;
      const lim = g.r + g.hop + 2 / n;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const idx = (x + y * n) * 2;
          const ch = u32[idx], lp = u32[idx + 1];
          if (ch > maxChecks) maxChecks = ch;
          if (lp > maxLoops) maxLoops = lp;
          totalChecks += ch;
          totalLoops += lp;
          const d = Math.hypot((x + 0.5) / n - g.x, (y + 0.5) / n - g.y);
          if (d <= lim) { rimCells++; rimChecks += ch; }
        }
      }
      return { maxChecks, maxLoops, totalChecks, totalLoops, rimCells, meanRimChecks: rimCells ? rimChecks / rimCells : 0 };
    };

    const results = [];
    let timing = null;
    let wideProbe = null;
    let puffProbe = null;

    for (const sc of scenes) {
      const { L } = await lab.create(sc.n);
      const solver = lab.solver();
      const device = solver.device;
      for (const p of sc.pools) lab.addPhase(p[0], p[1], p[2], p[3]);
      await lab.step(0);
      const g = resolveCarry(sc.carry, L);
      solver.carryPhase(g.x, g.y, g.r, g.ux, g.uy, g.take, g.hop, g.outward);
      await device.queue.onSubmittedWorkDone();
      const field = await lab.phase();
      const bits = new Uint32Array(field.data.buffer, field.data.byteOffset, field.data.length);
      // Copy as base64-friendly array of u32 ints? Keep Uint32Array via Array.from for small, hash+diff index or full copy.
      results.push({ name: sc.name, n: sc.n, r: g.r, hop: g.hop, data: Array.from(bits) });

      if (sc.measure) {
        wideProbe = await probeCounts(sc.n, g);
        const isSw = lab.adapter()?.architecture === 'swiftshader';
        const iters = isSw ? 3 : 10;
        for (let w = 0; w < 2; w++) solver.carryPhase(g.x, g.y, g.r, g.ux, g.uy, g.take, g.hop, g.outward);
        await device.queue.onSubmittedWorkDone();
        const t0 = performance.now();
        for (let i = 0; i < iters; i++) solver.carryPhase(g.x, g.y, g.r, g.ux, g.uy, g.take, g.hop, g.outward);
        await device.queue.onSubmittedWorkDone();
        const ms = (performance.now() - t0) / iters;
        timing = { iters, ms, rCells: g.r * sc.n, hopCells: g.hop * sc.n };
      }
      if (sc.puffProbe) {
        puffProbe = await probeCounts(sc.n, g);
      }
    }
    return { adapter: lab.adapter(), results, timing, wideProbe, puffProbe };
  }, { scenes: SCENES, instrSrc: instrumentPhaseCarry.toString() });
}

function diffBits(a, b) {
  let diff = 0, first = -1, aHex = '', bHex = '';
  if (a.length !== b.length) return { diff: -1, first: 0, aHex: `len ${a.length}`, bHex: `len ${b.length}` };
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (first < 0) {
        first = i;
        aHex = `0x${(a[i] >>> 0).toString(16).padStart(8, '0')}`;
        bHex = `0x${(b[i] >>> 0).toString(16).padStart(8, '0')}`;
      }
      diff++;
    }
  }
  return { diff, first, aHex, bHex };
}

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const nowErrors = [];
const refErrors = [];
const nowLab = await openLab({ software, plugins: [phasePlugin({ replaceWithGather: false })], tag: 'carryskip-now' });
let now;
try {
  nowLab.page.on('console', (m) => { if (/validation error|gpu error/i.test(m.text())) nowErrors.push(m.text()); });
  now = await runSuite(nowLab, instrumentPhaseCarry.toString());
} finally {
  await nowLab.close();
}

const refLab = await openLab({ software, plugins: [phasePlugin({ replaceWithGather: true })], tag: 'carryskip-ref' });
let ref;
try {
  refLab.page.on('console', (m) => { if (/validation error|gpu error/i.test(m.text())) refErrors.push(m.text()); });
  ref = await runSuite(refLab, instrumentPhaseCarry.toString());
} finally {
  await refLab.close();
}

const who = (d) => d ? `${d.vendor} ${d.architecture}`.trim() : 'no adapter';
console.log(`adapter: ${who(now.adapter)} (ref: ${who(ref.adapter)})`);
console.log(`512² widest directed blow (amt=${WIDE_AMT}, radius=${WIDE_RADIUS}, r=${now.timing.rCells.toFixed(0)} px, hop=${now.timing.hopCells.toFixed(0)} px, rim=${now.wideProbe.rimCells} cells):`);
console.log(`  gather ref: max ${ref.wideProbe.maxChecks} checks/cell (${ref.wideProbe.meanRimChecks.toFixed(1)} mean rim), ${ref.wideProbe.maxLoops} loop steps/cell, total ${ref.wideProbe.totalChecks} checks, ${ref.timing.ms.toFixed(3)} ms/call (${ref.timing.iters} calls)`);
console.log(`  this tree : max ${now.wideProbe.maxChecks} checks/cell (${now.wideProbe.meanRimChecks.toFixed(1)} mean rim), ${now.wideProbe.maxLoops} loop steps/cell, total ${now.wideProbe.totalChecks} checks, ${now.timing.ms.toFixed(3)} ms/call (${now.timing.iters} calls)`);
console.log(`  64² radial puff: gather max ${ref.puffProbe.maxLoops} loop steps/cell; this tree max ${now.puffProbe.maxLoops} loop steps/cell`);

check('gather reference runs the search on the 512² widest directed blow',
  ref.wideProbe.maxChecks > 1000 && ref.wideProbe.maxLoops > 1000,
  `ref max ${ref.wideProbe.maxChecks} checks/cell, ${ref.wideProbe.maxLoops} loop steps/cell`);

let worstDiff = 0;
const diffLines = [];
for (let i = 0; i < now.results.length; i++) {
  const a = now.results[i], b = ref.results[i];
  const d = diffBits(a.data, b.data);
  if (d.diff !== 0) {
    worstDiff = Math.max(worstDiff, d.diff < 0 ? 1 : d.diff);
    diffLines.push(`${a.name}: ${d.diff} cells differ (first at ${d.first}: ${d.aHex} vs ${d.bHex})`);
  }
}
check('all 7 carry scenes are byte-equal to the gather reference',
  diffLines.length === 0,
  diffLines.length ? diffLines.join('; ') : `${now.results.length}/${now.results.length} scenes 0 differing bits`);

check('directed blow skips the search loop and reads directly',
  now.wideProbe.maxChecks <= 2 && now.wideProbe.maxLoops === 0 && now.wideProbe.totalChecks < ref.wideProbe.totalChecks * 0.01,
  `max ${now.wideProbe.maxChecks} checks/cell (vs ${ref.wideProbe.maxChecks}), ${now.wideProbe.maxLoops} loop steps/cell (vs ${ref.wideProbe.maxLoops}), total ${now.wideProbe.totalChecks} vs ${ref.wideProbe.totalChecks}`);

check('radial puff keeps the gather search',
  now.puffProbe.maxLoops > 100,
  `max ${now.puffProbe.maxLoops} loop steps/cell, ${now.puffProbe.maxChecks} checks/cell`);

check('512² directed blow runs faster than the gather reference',
  now.timing.ms < ref.timing.ms,
  `${now.timing.ms.toFixed(3)} ms/call vs ${ref.timing.ms.toFixed(3)} ms/call (${(ref.timing.ms / Math.max(now.timing.ms, 1e-6)).toFixed(2)}×)`);

check('no GPU errors',
  nowErrors.length === 0 && refErrors.length === 0,
  nowErrors.concat(refErrors).join(' | ') || 'none');

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
