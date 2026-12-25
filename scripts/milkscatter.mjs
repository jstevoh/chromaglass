#!/usr/bin/env node
/**
 * Milk forward scatter energy conservation and gap-scaled cone radius (PLAN 38i).
 *
 *   npm run milkscatter
 *
 * What was wrong on main (PLAN 18j):
 *   1. `milkTransmission` extinguished the direct beam by
 *      exp(-(0.85, 0.95, 1.20) * 0.90 * sc * gap), then *added* a forward halo
 *      `0.08 * halo * exp(-0.6 * sc) * (1.05, 1.0, 0.92)`. Just outside a milk
 *      pool (sc = 0, halo > 0), transmission exceeded 1.0 (a bright rim ringing
 *      every pool). On Classic with a full white lamp that rim clipped to 255,
 *      hiding it from `milk.mjs`; under a dimmer lamp it jumps right out.
 *   2. `milkScatterHalo` sampled a 4-tap blur at a fixed 0.020 plate units
 *      whatever the gap or zoom, instead of `gap * tan(theta_w)` inside the
 *      projector head lens's acceptance cone (PROJECTOR_NA in water).
 *   3. `milkDiffuseReflectance` treated milk as flat Mie white while
 *      `milkTransmission` used Rayleigh-Gans (0.85, 0.95, 1.20), two models of
 *      one liquid.
 *
 * What this harness proves:
 *   1. Plate render (unclipped dimmer lamp): no pixel of a milk pool's surround
 *      is brighter than clear liquid.
 *   2. Direct + forward scatter from the actual WGSL functions: never exceeds
 *      what entered (1.0) at any pixel across scatter and gap values; prints
 *      both direct and scattered.
 *   3. Halo width doubles with the gap (1 mm -> 2 mm -> 4 mm) and matches
 *      `gap * (DISH_GAP_METRES / DISH_METRES) * tan(asin(PROJECTOR_NA / N_WATER))`
 *      in plate units.
 *   4. Reflectance and extinction share one scattering spectrum (B/R ratio of
 *      Kubelka-Munk odds `R / (1 - R)` matches `-ln(T_direct)`).
 *   5. Zero-scatter control: clear water matches bare lamp byte-for-byte.
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modOut = join(root, 'node_modules', '.cache', 'milkscatter', 'wgsl.mjs');
mkdirSync(dirname(modOut), { recursive: true });
await build({
  stdin: {
    contents: [
      "export { PLATE_PARTS } from './src/gpu/wgsl/plate.ts';",
      "export { PROJECTOR_NA } from './src/gpu/wgsl/caustic.ts';",
      "export { DISH_GAP_METRES, DISH_METRES } from './src/lib/turntable.ts';",
    ].join('\n'),
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: modOut,
  logLevel: 'warning',
});
const { PLATE_PARTS, PROJECTOR_NA, DISH_GAP_METRES, DISH_METRES } = await import(pathToFileURL(modOut).href);

const N_WATER = 1.333;
const TAN_W = PROJECTOR_NA / Math.sqrt(N_WATER * N_WATER - PROJECTOR_NA * PROJECTOR_NA);
const EXPECTED_R_AT_REST = (DISH_GAP_METRES / DISH_METRES) * TAN_W;

const S = 192;
const POOL_R = 0.22;
const NEUTRAL = {
  saturationBoost: 1, granulation: 0, boundaryContrast: 0, edgeRelief: 0,
  beads: 0, lacing: 0, cells: 0, glossiness: 0, microDroplets: 0, thinFilm: 0,
};

// Build a WGSL compute probe from the repo's exact PLATE_PARTS includes.
// On main `milkDirect` does not exist yet, so detect it cleanly and fall back
// to main's own direct-beam expression so we can still separate direct vs fwd
// and print both numbers before and after the fix.
const hasMilkDirect = PLATE_PARTS.SAMPLING.includes('fn milkDirect(') || PLATE_PARTS.LIGHTING.includes('fn milkDirect(');
const directExpr = hasMilkDirect
  ? 'milkDirect(sc, gap)'
  : 'exp(-vec3f(0.85, 0.95, 1.20) * (sc * 0.90) * gap)';

const flowAnchor = PLATE_PARTS.LIGHTING.indexOf('fn fluidFlow(');
if (flowAnchor < 0) throw new Error('milkscatter: missing fn fluidFlow in PLATE_PARTS.LIGHTING');
const afterFlow = PLATE_PARTS.LIGHTING.indexOf('}\n', flowAnchor);
if (afterFlow < 0) throw new Error('milkscatter: missing end of fn fluidFlow');
const milkWgsl = PLATE_PARTS.LIGHTING.slice(afterFlow + 2);

const probeWgsl = `
${PLATE_PARTS.HEAD}
@group(0) @binding(2) var vtex: texture_2d<f32>;
struct ProbeOut {
  total: vec4f,
  direct: vec4f,
  refl: vec4f,
};
struct ProbeParams {
  gap: f32,
  xLo: f32,
  xHi: f32,
  count: u32,
};
@group(0) @binding(3) var<uniform> P: ProbeParams;
@group(0) @binding(4) var<storage, read_write> outBuf: array<ProbeOut>;
${PLATE_PARTS.SAMPLING}
${PLATE_PARTS.DECODE}
${milkWgsl}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= P.count) { return; }
  let t = (f32(id.x) + 0.5) / f32(P.count);
  let x = mix(P.xLo, P.xHi, t);
  let fuv = vec2f(x, 0.5);
  let sc = max(0.0, tex2(vtex, fuv).a);
  let gap = P.gap;
  let total = milkTransmission(vec3f(1.0), vtex, fuv, gap);
  let direct = ${directExpr};
  let rkm = milkDiffuseReflectance(sc, gap);
  let refl = vec3f(rkm);
  outBuf[id.x] = ProbeOut(vec4f(total, sc), vec4f(direct, 0.0), vec4f(refl, 0.0));
}
`;

const lab = await openLab({ tag: 'milkscatter' });
let data;
try {
  data = await lab.page.evaluate(async ({ S, POOL_R, NEUTRAL, probeWgsl }) => {
    const r = (over = {}) => lab.render(S, { ...NEUTRAL, ...over });
    // Dimmer uniform-ish lamp (ledPlatform single grey) so > 1.0 transmission does not clip at 255 in Classic 8-bit.
    const DIM_LAMP = { lampGround: 1, ledPlatform: true, ledMode: 'single', ledColor: '#b3b3b3' };

    await lab.create(128, 128);
    lab.flush();
    await lab.step(1);
    const bareDim = await r(DIM_LAMP);

    await lab.create(128, 128);
    lab.addSpecies(0.5, 0.5, POOL_R, 1.0, 'water', false);
    lab.flush();
    await lab.step(1);
    const waterDim = await r(DIM_LAMP);

    await lab.create(128, 128);
    lab.addSpecies(0.5, 0.5, POOL_R, 1.0, 'milk', false);
    lab.flush();
    await lab.step(1);
    const milkDim = await r(DIM_LAMP);

    // Run the compute probe directly on the repo's assembled WGSL functions.
    const device = lab.solver().device;
    const texW = 4096;
    const texH = 16;
    const mkVel = (fillFn) => {
      const tex = device.createTexture({
        size: [texW, texH],
        format: 'rgba16float',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
      const half = new Uint16Array(texW * texH * 4);
      const f = new Float32Array(1);
      const u = new Uint32Array(f.buffer);
      const toF16 = (val) => {
        f[0] = val;
        const x = u[0];
        const sign = (x >>> 16) & 0x8000;
        const e = ((x >>> 23) & 0xff) - 127 + 15;
        const m = x & 0x7fffff;
        return e <= 0 ? sign : e >= 31 ? sign | 0x7c00 : sign | (e << 10) | (m >>> 13);
      };
      for (let y = 0; y < texH; y++) {
        for (let x = 0; x < texW; x++) {
          const sc = fillFn((x + 0.5) / texW);
          half[(y * texW + x) * 4 + 3] = toF16(sc);
        }
      }
      device.queue.writeTexture({ texture: tex }, half, { bytesPerRow: texW * 8 }, [texW, texH]);
      return tex;
    };

    const samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    const paramBuf = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const COUNT = 1024;
    const outBytes = COUNT * 48;
    const outBuf = device.createBuffer({ size: outBytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const readBuf = device.createBuffer({ size: outBytes, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });

    const mod = device.createShaderModule({ code: probeWgsl });
    const info = await mod.getCompilationInfo();
    const errs = info.messages.filter((m) => m.type === 'error');
    if (errs.length) throw new Error(`milkscatter probe WGSL error: ${errs.map((e) => `${e.lineNum}:${e.message}`).join('; ')}`);

    const bgl = device.createBindGroupLayout({
      entries: [
        { binding: 1, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });
    const pipe = device.createComputePipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [bgl] }),
      compute: { module: mod, entryPoint: 'main' },
    });

    const runProbe = async (tex, gap, xLo, xHi) => {
      device.pushErrorScope('validation');
      const pArr = new ArrayBuffer(16);
      new Float32Array(pArr, 0, 3).set([gap, xLo, xHi]);
      new Uint32Array(pArr, 12, 1).set([COUNT]);
      device.queue.writeBuffer(paramBuf, 0, pArr);
      const bg = device.createBindGroup({
        layout: bgl,
        entries: [
          { binding: 1, resource: samp },
          { binding: 2, resource: tex.createView() },
          { binding: 3, resource: { buffer: paramBuf } },
          { binding: 4, resource: { buffer: outBuf } },
        ],
      });
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bg);
      pass.dispatchWorkgroups(Math.ceil(COUNT / 64));
      pass.end();
      enc.copyBufferToBuffer(outBuf, 0, readBuf, 0, outBytes);
      device.queue.submit([enc.finish()]);
      const err = await device.popErrorScope();
      if (err) throw new Error(`milkscatter probe validation error: ${err.message}`);
      await readBuf.mapAsync(GPUMapMode.READ);
      const arr = new Float32Array(readBuf.getMappedRange().slice(0));
      readBuf.unmap();
      const rows = [];
      for (let i = 0; i < COUNT; i++) {
        const o = i * 12;
        rows.push({
          x: xLo + (xHi - xLo) * ((i + 0.5) / COUNT),
          sc: arr[o + 3],
          total: [arr[o], arr[o + 1], arr[o + 2]],
          direct: [arr[o + 4], arr[o + 5], arr[o + 6]],
          refl: [arr[o + 8], arr[o + 9], arr[o + 10]],
        });
      }
      return rows;
    };

    // 0.002 + ... -> at texW = 4096, step = 1/4096 = 0.000244, half-texel bleed = 0.000122.
    // Sharp step edge at x = 0.5: milk (sc = 2.0) for x < 0.5, clear water (sc = 0.0) for x >= 0.5.
    const edgeTex = mkVel((u) => (u < 0.5 ? 2.0 : 0.0));
    const edgeG05 = await runProbe(edgeTex, 0.5, 0.46, 0.54);
    const edgeG1 = await runProbe(edgeTex, 1.0, 0.46, 0.54);
    const edgeG2 = await runProbe(edgeTex, 2.0, 0.46, 0.54);

    // Uniform sweeps for energy conservation and spectrum consistency.
    const sweepTex = mkVel((u) => {
      if (u < 1 / 6) return 0.0;
      if (u < 2 / 6) return 0.2;
      if (u < 3 / 6) return 0.5;
      if (u < 4 / 6) return 1.0;
      if (u < 5 / 6) return 2.0;
      return 4.0;
    });
    const sweepG1 = await runProbe(sweepTex, 1.0, 0.0, 1.0);
    const specRows = await runProbe(mkVel(() => 0.5), 1.0, 0.4, 0.6);

    edgeTex.destroy();
    sweepTex.destroy();
    paramBuf.destroy();
    outBuf.destroy();
    readBuf.destroy();

    return {
      bareDim: Array.from(bareDim),
      waterDim: Array.from(waterDim),
      milkDim: Array.from(milkDim),
      edgeG05,
      edgeG1,
      edgeG2,
      sweepG1,
      specSample: specRows[Math.floor(specRows.length / 2)],
    };
  }, { S, POOL_R, NEUTRAL, probeWgsl });
} finally {
  await lab.close();
}

// ── Check 1: Plate render surround never above clear liquid ───────────
// uvToFluid spans 1 / 1.5 = 0.6667 plate units across S, so pool radius 0.22 is 0.33 screen units.
let maxSurroundDiff = -Infinity;
let surroundOver = 0;
let surroundCount = 0;
let maxClearVal = 0;
let maxMilkSurround = 0;
for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const rScreen = Math.hypot((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5);
    const rPlate = rScreen / 1.5;
    if (rPlate <= POOL_R + 0.004 || rPlate >= 0.32) continue;
    const k = (y * S + x) * 4;
    surroundCount++;
    let overHere = false;
    for (let c = 0; c < 3; c++) {
      const m = data.milkDim[k + c];
      const w = data.waterDim[k + c];
      const d = m - w;
      if (d > maxSurroundDiff) maxSurroundDiff = d;
      if (w > maxClearVal) maxClearVal = w;
      if (m > maxMilkSurround) maxMilkSurround = m;
      if (m > w) overHere = true;
    }
    if (overHere) surroundOver++;
  }
}
check(
  'plate render: no pixel of a milk pool surround exceeds clear liquid (unclipped lamp)',
  maxClearVal < 230 && surroundCount > 100 && surroundOver === 0,
  `surround max diff ${maxSurroundDiff >= 0 ? '+' : ''}${maxSurroundDiff} lvl, ${surroundOver}/${surroundCount} pixels above clear (clear peak ${maxClearVal}/255, milk surround peak ${maxMilkSurround}/255)`,
);

// ── Check 2: Direct + scattered never exceeds 1.0 (prints both) ───────
const allRows = [...data.edgeG05, ...data.edgeG1, ...data.edgeG2, ...data.sweepG1];
let maxTotal = -Infinity;
let maxDirect = -Infinity;
let maxFwd = -Infinity;
let worst = null;
let minFwd = Infinity;
let maxPoolFwd = 0;
for (const row of allRows) {
  for (let c = 0; c < 3; c++) {
    const direct = row.direct[c];
    const total = row.total[c];
    const fwd = total - direct;
    if (direct > maxDirect) maxDirect = direct;
    if (fwd > maxFwd) maxFwd = fwd;
    if (fwd < minFwd) minFwd = fwd;
    if (total > maxTotal) {
      maxTotal = total;
      worst = { x: row.x, sc: row.sc, c, direct, fwd, total };
    }
    if (row.sc > 0.1 && fwd > maxPoolFwd) maxPoolFwd = fwd;
  }
}
check(
  'direct + forward scatter never exceeds entering beam (1.0) at any pixel',
  maxTotal <= 1.0 + 1e-5 && maxDirect <= 1.0 + 1e-5 && maxPoolFwd > 0,
  `worst total ${maxTotal.toFixed(4)} (direct ${worst.direct.toFixed(4)} + scattered ${worst.fwd.toFixed(4)} at sc=${worst.sc.toFixed(2)}, ch=${worst.c}); overall max direct ${maxDirect.toFixed(4)}, max scattered ${maxFwd.toFixed(4)}, pool max scattered ${maxPoolFwd.toFixed(4)}`,
);

// ── Check 3: Halo width doubles with gap and matches gap * tan(theta_w) ─
// Measure outer extent on the clear side (x >= 0.5) where transmission departs from clear (|T - 1| > 0.001).
const outerReach = (rows) => {
  let reach = 0;
  for (const row of rows) {
    if (row.x < 0.5) continue;
    const dev = Math.max(Math.abs(row.total[0] - 1), Math.abs(row.total[1] - 1), Math.abs(row.total[2] - 1));
    if (dev > 0.001) reach = Math.max(reach, row.x - 0.5);
  }
  return reach;
};
const r05 = outerReach(data.edgeG05);
const r1 = outerReach(data.edgeG1);
const r2 = outerReach(data.edgeG2);
const ratio12 = r1 > 0 ? r2 / r1 : NaN;
const ratio051 = r05 > 0 ? r1 / r05 : NaN;
const expectedOk = Math.abs(r1 - EXPECTED_R_AT_REST) <= Math.max(0.0004, EXPECTED_R_AT_REST * 0.25);
check(
  'halo width in plate units doubles with gap and matches gap * tan(theta_w)',
  r1 > 0 && ratio12 >= 1.8 && ratio12 <= 2.2 && ratio051 >= 1.8 && ratio051 <= 2.2 && expectedOk,
  `outer reach: gap 0.5 -> ${r05.toFixed(5)}, gap 1.0 -> ${r1.toFixed(5)}, gap 2.0 -> ${r2.toFixed(5)} plate units (ratios ${ratio051.toFixed(2)}x, ${ratio12.toFixed(2)}x; expected gap 1.0 = ${EXPECTED_R_AT_REST.toFixed(5)})`,
);

// ── Check 4: One scattering model for reflectance and extinction ───────
// Kubelka-Munk odds ratio R / (1 - R) equals optical depth sd, so its B/R ratio
// must equal (-ln T_direct).b / (-ln T_direct).r when both use the same spectrum.
const sp = data.specSample;
const oddsR = sp.refl[0] / Math.max(1e-6, 1 - sp.refl[0]);
const oddsB = sp.refl[2] / Math.max(1e-6, 1 - sp.refl[2]);
const reflBR = oddsB / Math.max(1e-6, oddsR);
const extR = -Math.log(Math.max(1e-6, sp.direct[0]));
const extB = -Math.log(Math.max(1e-6, sp.direct[2]));
const extBR = extB / Math.max(1e-6, extR);
check(
  'reflectance and extinction share one scattering spectrum (B/R ratio agrees)',
  Math.abs(reflBR - extBR) <= 0.01,
  `reflectance odds B/R ${reflBR.toFixed(3)} (${sp.refl.map((v) => v.toFixed(3)).join(',')}) vs extinction B/R ${extBR.toFixed(3)} (direct ${sp.direct.map((v) => v.toFixed(3)).join(',')})`,
);

// ── Check 5: Zero-scatter control matches bare lamp byte-for-byte ──────
let waterDiffs = 0;
for (let i = 0; i < data.bareDim.length; i++) {
  if (data.waterDim[i] !== data.bareDim[i]) waterDiffs++;
}
check(
  'zero-scatter clear water matches bare lamp byte-for-byte',
  waterDiffs === 0,
  `${waterDiffs} byte diffs across ${data.bareDim.length / 4} pixels`,
);

console.log(`\n${checks.filter((c) => c.ok).length}/${checks.length} milkscatter checks passed\n`);
if (checks.some((c) => !c.ok)) process.exit(1);
