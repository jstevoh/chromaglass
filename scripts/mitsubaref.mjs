#!/usr/bin/env node
/**
 * Mitsuba 3 physical reference comparison for one ChromaGlass lab frame (PLAN 53-24).
 *
 * Python dependency (Mitsuba 3, variant scalar_spectral, CPU; no CUDA, no cloud service):
 *   pip install mitsuba
 * (Also requires numpy; MITSUBA_PYTHON can point to a venv python3 with mitsuba installed.)
 *
 * Usage:
 *   npm run mitsubaref
 *   npm run mitsubaref -- --no-dye     (zero-dye control run)
 *
 * Opens the lab on one fixed frame (Classic look, seed 1, 256x256, Light = Physical),
 * reads surfaceHeight h in metres, the dye absorbance per channel, and our linear-light
 * lab.scene() target, writes the same geometry, real indices, absorbing dye medium,
 * 5500 K Planck area lamp, and 50 mm f/4 thin-lens camera into Mitsuba 3, renders at
 * 256x256 with 256 samples (capped at 10 minutes), saves both EXRs under
 * scratch/mitsubaref/, and prints the comparison table. This is a measurement tool,
 * not a check (it prints numbers only, never pass/fail verdicts).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const args = process.argv.slice(2);
const noDye = args.includes('--no-dye');
const numArg = (name, def) => {
  const hit = args.find((a) => a.startsWith(`${name}=`));
  if (!hit) return def;
  const v = Number(hit.slice(name.length + 1));
  return Number.isFinite(v) && v > 0 ? v : def;
};
const SEED = numArg('--seed', 1);
const STEPS = numArg('--steps', 60);
const N = numArg('--size', 256);
const SPP = numArg('--spp', 256);
const TIMEOUT_MS = numArg('--timeout', 600) * 1000;
const OUT_DIR = resolve('scratch/mitsubaref');

function findMitsubaPython() {
  const candidates = [
    process.env.MITSUBA_PYTHON,
    resolve('scratch/mitsuba-venv/bin/python3'),
    'python3',
    '/opt/homebrew/bin/python3',
    '/usr/bin/python3',
  ].filter(Boolean);
  for (const py of candidates) {
    if (py.includes('/') && !existsSync(py)) continue;
    const probe = spawnSync(py, ['-c', 'import mitsuba as mi, numpy; mi.set_variant("scalar_spectral")'], {
      encoding: 'utf8',
    });
    if (probe.status === 0) return py;
  }
  console.error('mitsubaref: could not find python3 with mitsuba (scalar_spectral) and numpy.');
  console.error('Install with: pip install mitsuba numpy (or set MITSUBA_PYTHON=/path/to/python3)');
  process.exit(1);
}

const pythonBin = findMitsubaPython();

// Bundle the app seeding + optical constants in Node once so the lay and lamp spectrum
// come from src/ directly rather than copied tables.
const cacheDir = resolve('node_modules/.cache/mitsubaref');
mkdirSync(cacheDir, { recursive: true });
const bundlePath = join(cacheDir, 'app.mjs');
await build({
  stdin: {
    contents: `
      export { FluidSimulation } from './src/sim/fluidSimulation.ts';
      export { setShowSeed } from './src/lib/rng.ts';
      export { DISH_METRES, DISH_GAP_METRES } from './src/lib/turntable.ts';
      export { CAUCHY_GLASS, CAUCHY_OIL, CAUCHY_WATER, LAMP_KELVIN, SPECTRUM_LO, SPECTRUM_HI, cauchy } from './src/lib/optics.ts';
      export { planck } from './src/lib/filmTable.ts';
      export { LENS_SPECS, AUX_HEIGHT_MAX_MM } from './src/lib/lens.ts';
      export { DYE_PATH } from './src/gpu/wgsl/pack.ts';
    `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundlePath,
  logLevel: 'warning',
});

globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(bundlePath).href);

// Lay Classic on the CPU solver stand-in at GRID=192 so layDye lays at N=256 (N > S).
app.setShowSeed(SEED);
const GRID = 192;
const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
const mixes = [];
let waterLay = null;
let oilLay = null;
sim.gpu = new Proxy({
  N,
  addMix: (x, y, r, o) => mixes.push({ x, y, r, oil: o.oil }),
  layDye: (dye, o) => {
    if (dye.length !== N * N * 4 || o.length !== N * N * 4) return false;
    oilLay = Array.from(o);
    waterLay = Array.from(dye, (v, i) => v - oilLay[i]);
    return true;
  },
  layShare: () => {},
}, { get: (t, k) => t[k] });
sim.addDensity = () => {};
sim.addOilDensity = () => {};
sim.seedPreset('classic', () => 0);
if (!waterLay || !oilLay) throw new Error('Classic lay did not populate solver dye grids');

// Open the WebGPU lab and capture h, dye, oilDye, mix, and linear-light lab.scene().
const { page, close } = await openLab();
let frame;
try {
  frame = await page.evaluate(async ({ N, STEPS, mixes, waterLay, oilLay }) => {
    await lab.create(N, N);
    const s = lab.look('classic').settings;
    const sv = lab.solver();
    for (const m of mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
    lab.addDye(waterLay);
    lab.addOilDye(oilLay);
    lab.flush();
    await lab.step(STEPS, {
      thinGap: 1,
      advection: s.advection,
      plateCurve: s.plateCurve,
      depthDrag: s.depthDrag,
      platePressure: s.platePressure,
      oilTension: s.oilTension,
      oilBodies: s.oilBodies,
      filmHold: s.filmHold,
      diff: s.diffusionRate,
      turbScale: 0,
    }, true);

    const sh = await lab.surfaceHeight();
    if (!sh) throw new Error('lab.surfaceHeight() returned null');
    const dye = await lab.field('dye');
    const oilDye = await lab.field('oilDye');
    const mix = await lab.chemistry('mix');
    await lab.render(N, { ...s, lightModel: 1, camera: 1 }, { chain: true, readScene: true });
    const sc = lab.scene();
    return {
      adapter: lab.adapter(),
      focusSetting: s.focus ?? 0.55,
      h: sh.data,
      dye,
      oilDye,
      mix: mix ? mix.data : null,
      sceneRgba: sc.rgba,
    };
  }, { N, STEPS, mixes, waterLay, oilLay });
} finally {
  await close();
}

// Convert solver dye absorbances into linear-light per-channel absorption coefficients sigma (1/m)
// matching decodeFluid / decodeBodyLiquid + sceneOf (2.2 * DYE_PATH / gapMetres).
const K_LIN = 2.2 * app.DYE_PATH;
const INV_GAP = 1.0 / app.DISH_GAP_METRES;
const sigma = new Float32Array(N * N * 3);
for (let q = 0; q < N * N; q++) {
  if (noDye) continue;
  const c = frame.mix ? Math.max(0, Math.min(1, frame.mix[q * 4])) : 0;
  for (let ch = 0; ch < 3; ch++) {
    const t = Math.max(0, frame.dye[q * 4 + ch]);
    const o = Math.max(0, Math.min(t, frame.oilDye[q * 4 + ch]));
    const w = t - o;
    // Area-averaged Beer-Lambert transmission across oil/water interface cells (packDyeBodies).
    const T = c * Math.exp((-K_LIN * o) / Math.max(c, 1e-3))
      + (1 - c) * Math.exp((-K_LIN * w) / Math.max(1 - c, 1e-3));
    const a = Math.min(t, -Math.log(Math.max(1e-6, Math.min(1, T))) / K_LIN);
    sigma[q * 3 + ch] = a * K_LIN * INV_GAP;
  }
}

const hBuf = Float32Array.from(frame.h);
const oursBuf = Float32Array.from(frame.sceneRgba);

// Sample the 5500 K Planck lamp spectrum from our optics module.
const lampNm = [];
const lampPower = [];
for (let nm = app.SPECTRUM_LO; nm <= app.SPECTRUM_HI; nm += 5) {
  lampNm.push(nm);
  lampPower.push(app.planck(nm, app.LAMP_KELVIN));
}

const classicSpec = app.LENS_SPECS.classic;
const meta = {
  solverN: N,
  renderSize: N,
  dishMetres: app.DISH_METRES,
  gapMetres: app.DISH_GAP_METRES,
  glassMetres: 0.002,
  iorGlass: app.cauchy(app.CAUCHY_GLASS.a, app.CAUCHY_GLASS.b, 587.56),
  iorWater: app.cauchy(app.CAUCHY_WATER.a, app.CAUCHY_WATER.b, 589.0),
  iorOil: 1.47,
  focalLengthM: classicSpec.focalLengthMm * 1e-3,
  sensorWidthM: classicSpec.sensorWidthMm * 1e-3,
  fNumber: classicSpec.fNumber,
  focusMm: frame.focusSetting * app.AUX_HEIGHT_MAX_MM,
  viewScale: 1.5,
  lampNm,
  lampPower,
};

mkdirSync(OUT_DIR, { recursive: true });
const workDir = mkdtempSync(join(tmpdir(), 'mitsubaref-'));
try {
  const metaPath = join(workDir, 'meta.json');
  const hPath = join(workDir, 'h.bin');
  const sigmaPath = join(workDir, 'sigma.bin');
  const oursPath = join(workDir, 'ours.bin');
  writeFileSync(metaPath, JSON.stringify(meta));
  writeFileSync(hPath, Buffer.from(hBuf.buffer));
  writeFileSync(sigmaPath, Buffer.from(sigma.buffer));
  writeFileSync(oursPath, Buffer.from(oursBuf.buffer));

  const scenePy = resolve(dirname(new URL(import.meta.url).pathname), 'mitsubaref', 'scene.py');
  const pyArgs = [
    scenePy,
    '--meta', metaPath,
    '--h-bin', hPath,
    '--sigma-bin', sigmaPath,
    '--ours-bin', oursPath,
    '--out-dir', OUT_DIR,
    '--spp', String(SPP),
    '--seed', String(SEED),
    ...(noDye ? ['--no-dye'] : []),
  ];

  const stdout = execFileSync(pythonBin, pyArgs, {
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
    maxBuffer: 10 * 1024 * 1024,
  });
  const lines = stdout.trim().split('\n');
  const res = JSON.parse(lines[lines.length - 1]);

  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(6) : 'NaN');
  console.log(`mitsubaref: classic seed=${SEED} steps=${STEPS} grid=${N}x${N} spp=${SPP} noDye=${noDye} render=${res.renderSeconds.toFixed(2)}s`);
  console.log(`adapter: ${frame.adapter?.vendor ?? 'unknown'} (${frame.adapter?.architecture ?? 'unknown'})`);
  console.log(`saved: ${res.oursExr}, ${res.mitsubaExr}`);
  console.log('');
  console.log('metric                       | ours       | mitsuba');
  console.log('-----------------------------+------------+-----------');
  console.log(`mean exposure                | ${fmt(res.ours.meanExposure).padStart(10)} | ${fmt(res.mitsuba.meanExposure).padStart(10)}`);
  console.log(`99.9th percentile highlight  | ${fmt(res.ours.p999Highlight).padStart(10)} | ${fmt(res.mitsuba.p999Highlight).padStart(10)}`);
  console.log(`caustic contrast (std/mean)  | ${fmt(res.ours.causticContrast).padStart(10)} | ${fmt(res.mitsuba.causticContrast).padStart(10)}`);
  console.log(`per-pixel rel diff median    | ${fmt(res.relDiffMedian).padStart(10)} |          -`);
  console.log(`per-pixel rel diff p95       | ${fmt(res.relDiffP95).padStart(10)} |          -`);
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
