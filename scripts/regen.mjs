#!/usr/bin/env node
/**
 * Marginal regeneration replaces the border diffusivity shortcut (PLAN 53-20a-b).
 *
 *   npm run regen                     (checks src/lib/soapFilm.ts and src/gpu/wgsl/soapFilm.ts)
 *   node scripts/regen.mjs --ref=main (runs the same assertions against origin/main to show the fault)
 *
 * On main, drainToBorder coupled the Plateau border into the film's interior
 * with a bulk Fickian diffusivity (BORDER_DIFFUSIVITY = 5e-7 m^2/s) and a
 * suction coefficient (BORDER_SUCTION_COEF = 2.8e-6). That diffusivity smeared
 * interior thickness jumps horizontally and vertically even with zero gravity
 * and zero flow (g = 0), and thinned interior cells far from the border with
 * no fluid motion at all.
 *
 * With marginal regeneration (Lalli and Giusti 2024; Mysels, Shinoda and
 * Frankel 1959), the meniscus pinch beside the side borders sheds thin film
 * inward (drawing thicker interior film outward to feed the border, strictly
 * horizontal and volume-conserving, zero interior diffusivity), and the
 * incompressible Darcy buoyancy flow carries those thin patches upward as
 * plumes through the film.
 *
 * Checks:
 *   R1  No artificial horizontal interior diffusivity: at g = 0 with a 1 mm
 *       border, an 800/400 nm vertical jump at i = 15|16 (far from the border)
 *       moves less than 1e-9 nm over 5 s.
 *   R2  No artificial vertical interior diffusivity: at g = 0 with a 1 mm
 *       border, an 800/400 nm horizontal jump at j = 31|32 (middle columns)
 *       moves less than 1e-9 nm over 5 s.
 *   R3  With g = 0 and a uniform 800 nm film, the interior (2+ cells clear of
 *       every draining border) loses less than 1e-9 nm over 5 s: all interior
 *       thinning under gravity comes from flow, never from a border diffusivity.
 *   R4  With g = 9.81 and a uniform 800 nm film (no noise, no evaporation),
 *       thin patches born at the border enter the interior and rise: the
 *       centroid of interior thinning (800 - h) rises at least 15 mm between
 *       t = 5 s and t = 60 s, the top quarter interior is at least 50 nm thinner
 *       than the middle interior at t = 60 s, upward buoyant flow exceeds
 *       1e-4 m/s, and total thickness plus drained holds to 1e-9.
 *   R5  Reversing gravity (g = -9.81) mirrors the rising plumes downward so
 *       the bottom quarter interior becomes at least 50 nm thinner than the
 *       middle interior by t = 60 s.
 *   R6  Neither BORDER_DIFFUSIVITY nor BORDER_SUCTION_COEF remains in code in
 *       src/lib/soapFilm.ts or src/gpu/wgsl/soapFilm.ts (comments stripped).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const refFlag = process.argv.find((a) => a.startsWith('--ref='));
const ref = refFlag ? refFlag.slice('--ref='.length) : null;

const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const readSrc = (path) =>
  ref ? execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' }) : readFileSync(path, 'utf8');

const libSrc = readSrc('src/lib/soapFilm.ts');
const wgslSrc = readSrc('src/gpu/wgsl/soapFilm.ts');

const out = `node_modules/.cache/regen-${process.pid}.mjs`;
await build({
  stdin: { contents: libSrc, resolveDir: './src/lib', loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'warning',
});
const M = await import(`${process.cwd()}/${out}`);

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const NX = 32, NY = 64, DX = 1e-3, DT = 0.05, R0 = 1e-3;
const sum = (h) => { let s = 0; for (let i = 0; i < h.length; i++) s += h[i]; return s; };

// R1: vertical jump far from the border, g = 0, border = 1 mm, 5 s.
{
  const f = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: 800, noise: 0 });
  for (let j = 0; j < NY; j++) for (let i = NX / 2; i < NX; i++) f.h[j * NX + i] = 400;
  for (let k = 0; k < 100; k++) M.stepSoapFilm(f, DT, { g: 0, border: R0 });
  let maxMove = 0;
  for (let j = 16; j < 48; j++) {
    maxMove = Math.max(maxMove, Math.abs(f.h[j * NX + 15] - 800), Math.abs(f.h[j * NX + 16] - 400));
  }
  check('R1. no horizontal interior diffusivity (g = 0, vertical 800/400 jump over 5 s)', maxMove < 1e-9, `max jump change ${maxMove.toExponential(2)} nm`);
}

// R2: horizontal jump far from the border, g = 0, border = 1 mm, 5 s.
{
  const f = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: 800, noise: 0 });
  for (let j = NY / 2; j < NY; j++) for (let i = 0; i < NX; i++) f.h[j * NX + i] = 400;
  for (let k = 0; k < 100; k++) M.stepSoapFilm(f, DT, { g: 0, border: R0 });
  let maxMove = 0;
  for (let i = 8; i < 24; i++) {
    maxMove = Math.max(maxMove, Math.abs(f.h[31 * NX + i] - 800), Math.abs(f.h[32 * NX + i] - 400));
  }
  check('R2. no vertical interior diffusivity (g = 0, horizontal 800/400 jump over 5 s)', maxMove < 1e-9, `max jump change ${maxMove.toExponential(2)} nm`);
}

// R3: uniform 800 nm film, g = 0, border = 1 mm, 5 s — interior untouched.
{
  const f = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: 800, noise: 0 });
  for (let k = 0; k < 100; k++) M.stepSoapFilm(f, DT, { g: 0, border: R0 });
  let maxDrop = 0;
  for (let j = 2; j < NY - 2; j++) {
    for (let i = 2; i < NX - 2; i++) maxDrop = Math.max(maxDrop, 800 - f.h[j * NX + i]);
  }
  check('R3. with g = 0 the interior does not thin (no border diffusivity)', maxDrop < 1e-9 && f.drained > 0, `max interior drop ${maxDrop.toExponential(2)} nm, border drained ${f.drained.toFixed(1)} nm·cells`);
}

// R4 & R5: uniform 800 nm film, g = ±9.81, border = 1 mm, 60 s — thin patches born at border and rising.
const interiorStats = (f) => {
  let wSum = 0, ySum = 0;
  const band = (j0, j1) => {
    let s = 0, c = 0;
    for (let j = j0; j < j1; j++) for (let i = 2; i < NX - 2; i++) { s += f.h[j * NX + i]; c++; }
    return s / c;
  };
  for (let j = 0; j < NY; j++) {
    for (let i = 2; i < NX - 2; i++) {
      const thin = Math.max(0, 800 - f.h[j * NX + i]);
      wSum += thin;
      ySum += thin * j;
    }
  }
  let vUp = 0, vDown = 0;
  for (let i = 0; i < f.v.length; i++) {
    if (f.v[i] < vUp) vUp = f.v[i];
    if (f.v[i] > vDown) vDown = f.v[i];
  }
  return {
    centroidRow: wSum > 0 ? ySum / wSum : NaN,
    topQ: band(0, 16),
    mid: band(24, 40),
    botQ: band(48, 64),
    vUp,
    vDown,
  };
};

{
  const f = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: 800, noise: 0 });
  const total0 = sum(f.h) + f.drained;
  let at5 = null, maxUp = 0;
  for (let k = 1; k <= 1200; k++) {
    M.stepSoapFilm(f, DT, { g: 9.81, border: R0 });
    for (let i = 0; i < f.v.length; i++) if (f.v[i] < maxUp) maxUp = f.v[i];
    if (k === 100) at5 = interiorStats(f);
  }
  const at60 = interiorStats(f);
  const riseMm = (at5.centroidRow - at60.centroidRow) * DX * 1e3;
  const topDiff = at60.mid - at60.topQ;
  const drift = Math.abs(sum(f.h) + f.drained - total0) / total0;
  check('R4. thin patches born at the border rise through the interior (60 s, g = +9.81, no noise)',
    riseMm >= 15 && topDiff >= 50 && maxUp <= -1e-4 && drift < 1e-9,
    `thinning centroid rose ${riseMm.toFixed(1)} mm (row ${at5.centroidRow.toFixed(1)} → ${at60.centroidRow.toFixed(1)}); top ${at60.topQ.toFixed(1)} vs mid ${at60.mid.toFixed(1)} nm (${topDiff.toFixed(1)} nm thinner); peak upward v ${maxUp.toExponential(2)} m/s; drift ${drift.toExponential(1)}`);
}

{
  const f = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: 800, noise: 0 });
  for (let k = 1; k <= 1200; k++) M.stepSoapFilm(f, DT, { g: -9.81, border: R0 });
  const at60 = interiorStats(f);
  const botDiff = at60.mid - at60.botQ;
  check('R5. reversed gravity (g = -9.81) sends border-born thin patches downward instead',
    botDiff >= 50,
    `bottom ${at60.botQ.toFixed(1)} vs mid ${at60.mid.toFixed(1)} nm (${botDiff.toFixed(1)} nm thinner)`);
}

// R6: both named shortcuts removed from code.
{
  const hits = [];
  for (const [label, src] of [['src/lib/soapFilm.ts', libSrc], ['src/gpu/wgsl/soapFilm.ts', wgslSrc]]) {
    const code = stripComments(src);
    for (const sym of ['BORDER_DIFFUSIVITY', 'BORDER_SUCTION_COEF']) {
      if (new RegExp(`\\b${sym}\\b`).test(code)) hits.push(`${label}:${sym}`);
    }
  }
  check('R6. BORDER_DIFFUSIVITY and BORDER_SUCTION_COEF are gone from CPU and WGSL code', hits.length === 0, hits.length ? `found: ${hits.join(', ')}` : 'none found');
}

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${ref ? ` (ref ${ref})` : ''}`);
process.exit(failed ? 1 : 0);
