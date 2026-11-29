#!/usr/bin/env node
/**
 * Half precision and subgroups (PLAN 52-11): asked for, cut in, and the
 * picture the same.
 *
 *   npm run gpufeat                    the lab, any WebGPU (SwiftShader too)
 *   npm run build && node scripts/gpufeat.mjs --timing [--grid 768] [--seconds 12] [--pairs 2] [--set k=v;k2=v2]
 *                                      the app, on a real GPU (the Mac): ms per pass, off and on
 *
 * What it holds, in the lab (`scripts/gpufeat-entry.ts`, the real solver,
 * plate shader and flash-guard probe), drawing one seeded plate twice in one
 * page: on a device made with the features withheld (`create(…, false)`,
 * as `?gpufeat=off` does in the app) and on one made the way the app makes
 * its own.
 *
 *   (a) The cut, in node: `specialise` hands a shader with no marks back as
 *       the same string, keeps the right side of each mark, adds the
 *       `enable` lines, and refuses a nested or unclosed mark.
 *   (b) Withheld, nothing is granted; asked, the device gets what the
 *       adapter offers (SwiftShader offers subgroups and not f16).
 *   (c) Where subgroups were granted, every reduction this PR folds by
 *       subgroup (the probe's two passes and the stats' two; the
 *       projection's plate mean stays on the tree, `wgsl/fold.ts` says
 *       why) is compiled with `subgroupAdd`: otherwise (d) to (f)
 *       would compare the old tree with itself and pass on nothing.
 *   (d) The probe, both ways, reads the known mean of white rectangles on
 *       black to 1e-6 (the answer is known by construction, so a fold that
 *       drops a subgroup's total, or counts one twice, is a wrong number).
 *   (e) The plate's stats (`measureNow`): a flat plate's known mean and peak
 *       both ways to 1e-5 (every lane of every group holds dye there, so a
 *       fold that drops the last subgroup is a wrong number: the seeded
 *       plate's top lanes read only the rim's empty columns), and the seeded
 *       plate's both ways within 1e-5 of each other: the same sums added in
 *       another order (1e-7 on SwiftShader).
 *   (f) The plate drawn after 24 steps, both ways, within one level of 255
 *       in every channel of every pixel, and not a blank picture. Today no
 *       shader the plate draws carries a mark (the stats do not feed the
 *       step, and the projection's mean keeps its tree), so this holds that
 *       asking for the features changes nothing the plate draws; it starts
 *       to measure a cut the day a plate shader carries one.
 *
 * `--timing` is the Air's before and after: the built app at a pinned grid
 * on the classic look, `?gpufeat=off` and as shipped alternated in pairs
 * (a chaotic plate's cost moves run to run: see `scripts/stages.mjs`), the
 * stage's passes and the solver's stages read from the GPU's timestamps,
 * and a table of each pass's mean off and on. It prints; it does not gate,
 * because a timing bar on a machine that is also doing other work is a
 * coin toss. The numbers go in the PR.
 */

import { openLab } from './lab.mjs';
import { specialise } from '../src/gpu/shaderCaps.ts';

const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
let failed = 0;
const check = (ok, what, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed++;
};

if (process.argv.includes('--timing')) {
  await timing();
} else {
  cutChecks();
  await labChecks();
  console.log(failed ? `\n${failed} failed` : '\nall held');
  process.exit(failed ? 1 : 0);
}

function cutChecks() {
  const plain = 'fn main() { let x = 1.0; }';
  check(specialise(plain, { f16: true, subgroups: true }) === plain, '(a) a shader with no marks comes back as it was');
  const marked = 'struct S { a: f32, };\n/*#if subgroups*/fn f() -> f32 { return subgroupAdd(1.0); }/*#else*/fn f() -> f32 { return 1.0; }/*#endif*/\n/*#if f16*/alias h = f16;/*#else*/alias h = f32;/*#endif*/';
  const none = specialise(marked, { f16: false, subgroups: false });
  const both = specialise(marked, { f16: true, subgroups: true });
  const sub = specialise(marked, { f16: false, subgroups: true });
  check(!none.includes('enable') && !none.includes('subgroupAdd') && none.includes('alias h = f32;') && !none.includes('/*#'),
    '(a) withheld: the else sides, no enable line');
  check(both.startsWith('enable f16;\nenable subgroups;\n') && both.includes('subgroupAdd') && both.includes('alias h = f16;')
    && !both.includes('return 1.0') && !both.includes('alias h = f32'),
    '(a) granted: the if sides and both enable lines');
  check(sub.startsWith('enable subgroups;\n') && !sub.includes('enable f16') && sub.includes('alias h = f32;')
    && !sub.includes('alias h = f16') && !sub.includes('return 1.0'),
    '(a) subgroups alone: only its enable line');
  const throws = (code) => { try { specialise(code, { f16: true, subgroups: true }); return false; } catch { return true; } };
  check(throws('/*#if f16*/ /*#if subgroups*/ x /*#endif*/ /*#endif*/'), '(a) a nested mark is refused');
  check(throws('/*#if f16*/ x'), '(a) an unclosed mark is refused');
  check(throws('/*#if f16*/ a /*#else*/ b /*#else*/ c /*#endif*/'), '(a) a second else is refused');
}

async function labChecks() {
  const { page, close } = await openLab({ entry: 'scripts/gpufeat-entry.ts', tag: 'gpufeat' });
  try {
    await page.waitForFunction(() => window.labReady && window.gpufeat, null, { timeout: 120_000 });
    const W = 320, H = 180;
    const rects = [[10, 10, 50, 40], [200, 100, 90, 60], [0, 170, 320, 10]];
    const lit = rects.reduce((a, [, , w, h]) => a + w * h, 0) / (W * H);
    const run = (features) => page.evaluate(async ({ features, W, H, rects }) => {
      await lab.create(256, 192, features);
      const caps = lab.caps();
      // A flat plate first, whose stats are known by construction and where every lane of every group holds dye.
      const L = 192;
      const flatDye = new Array(L * L * 4);
      for (let k = 0; k < L * L; k++) flatDye.splice(k * 4, 4, 0.3, 0.2, 0.1, 0.5);
      lab.addDye(flatDye);
      lab.flush();
      const flat = await lab.solver().measureNow();
      lab.solver().clear();
      let s = 4242;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 6; k++) lab.dye(0.2 + 0.6 * r(), 0.2 + 0.6 * r(), 0.05 + 0.07 * r(), [1.5 * r(), 1.5 * r(), 1.5 * r()], 1.3);
      for (let k = 0; k < 4; k++) lab.vel(0.2 + 0.6 * r(), 0.2 + 0.6 * r(), 0.12, [(r() - 0.5) * 0.8, (r() - 0.5) * 0.8, 0, 0]);
      lab.flush();
      await lab.step(24);
      const st = await lab.solver().measureNow();
      const px = await lab.render(256, {}, { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 });
      const mean = await gpufeat.probe(W, H, rects);
      return { caps, cut: gpufeat.cut(), stats: st, flat, px: Array.from(px), mean };
    }, { features, W, H, rects });

    const off = await run(false);
    const on = await run(true);
    const offered = await page.evaluate(async () => {
      const a = await navigator.gpu.requestAdapter();
      return { f16: a.features.has('shader-f16'), subgroups: a.features.has('subgroups') && !!navigator.gpu.wgslLanguageFeatures?.has('subgroup_id') };
    });
    console.log(`  adapter offers: f16 ${offered.f16}, subgroups ${offered.subgroups}`);

    check(!off.caps.f16 && !off.caps.subgroups, '(b) withheld: neither granted', JSON.stringify(off.caps));
    check(on.caps.f16 === offered.f16 && on.caps.subgroups === offered.subgroups, '(b) asked: what the adapter offers is granted', JSON.stringify(on.caps));
    check(Object.values(off.cut).every((v) => v === false), '(c) withheld: every reduction was compiled as the tree', JSON.stringify(off.cut));
    /*
      Both places this runs (SwiftShader, Metal) offer subgroups. An adapter
      that does not would make (d) to (f) the old tree against itself, so it
      is a FAIL unless asked for by name (the check-skeptic's second control).
    */
    if (on.caps.subgroups || !process.argv.includes('--no-subgroups-ok')) {
      check(on.caps.subgroups, '(c) the adapter offers subgroups, so the folds are compared at all');
      check(Object.values(on.cut).every((v) => v === true), '(c) granted: every reduction was compiled folding by subgroup', JSON.stringify(on.cut));
    } else {
      console.log('  (c) --no-subgroups-ok: this adapter has no subgroups, (d) to (f) compare the tree with itself');
    }
    check(Math.abs(off.mean - lit) < 1e-6, '(d) probe, withheld: the known mean', `${off.mean} vs ${lit}`);
    check(Math.abs(on.mean - lit) < 1e-6, '(d) probe, granted: the known mean', `${on.mean} vs ${lit}`);

    for (const [side, r] of [['withheld', off], ['granted', on]]) {
      const f = r.flat;
      const err = Math.max(Math.abs(f.meanDensity - 0.5) / 0.5, ...[0.3, 0.2, 0.1].map((v, c) => Math.abs(f.meanColor[c] - v) / v), Math.abs(f.maxDensity - 0.5) / 0.5);
      check(err < 1e-5, `(e) stats of a flat plate, ${side}: its known mean and peak`, `density ${f.meanDensity}, colour ${f.meanColor.map((v) => v.toFixed(6)).join(' ')}, peak ${f.maxDensity}; worst ${err.toExponential(2)}`);
    }
    const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-12);
    const keys = ['meanDensity', 'maxDensity', 'maxVx', 'maxVy', 'maxSpeed'];
    const worst = Math.max(...keys.map((k) => rel(off.stats[k], on.stats[k])), ...[0, 1, 2].map((c) => rel(off.stats.meanColor[c], on.stats.meanColor[c])));
    check(off.stats.meanDensity > 0 && off.stats.maxSpeed > 0, '(e) the plate has dye and flow to measure', `density ${off.stats.meanDensity.toExponential(3)}, speed ${off.stats.maxSpeed.toExponential(3)}`);
    check(worst < 1e-5, '(e) stats within 1e-5, granted vs withheld', `worst ${worst.toExponential(2)}`);

    let most = 0, differ = 0, lo = 255, hi = 0;
    for (let i = 0; i < off.px.length; i++) {
      const d = Math.abs(off.px[i] - on.px[i]);
      if (d > most) most = d;
      if (d) differ++;
      if (i % 4 !== 3) { lo = Math.min(lo, off.px[i]); hi = Math.max(hi, off.px[i]); }
    }
    check(hi - lo > 40, '(f) the picture is not blank', `channels span ${lo}..${hi}`);
    check(most <= 1, '(f) asking for the features changes nothing the plate draws: every pixel within one level', `most ${most}, ${differ} of ${off.px.length} channels differ`);
  } finally {
    await close();
  }
}

async function timing() {
  const { chromium } = await import('playwright');
  const { launchChromium, port } = await import('./chromium.mjs');
  const { spawn } = await import('node:child_process');
  const PORT = port(4337);
  const GRID = Number(argOf('grid', 768)) || 768;
  const SECONDS = Number(argOf('seconds', 12)) || 12;
  const PAIRS = Number(argOf('pairs', 2)) || 2;
  /** `--set projFocusA=0.3` — the same comparison with a setting moved (a soft projector runs the blur). */
  const SET = argOf('set', null);
  const patch = SET ? Object.fromEntries(SET.split(';').map((kv) => {
    const [k, v] = kv.split('=');
    return [k, v === 'true' ? true : v === 'false' ? false : Number(v)];
  })) : null;
  const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
  const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
  process.on('exit', stop);
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await launchChromium(chromium);
  const runs = { off: [], on: [] };
  for (let p = 0; p < PAIRS; p++) {
    for (const mode of p % 2 ? ['on', 'off'] : ['off', 'on']) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => { try { sessionStorage['chromaglass-audio-source'] = 'simulated'; } catch { /* first run */ } });
      await page.goto(`http://localhost:${PORT}/?debug&stages&look=classic&tier=local&sim=${GRID}${mode === 'off' ? '&gpufeat=off' : ''}`, { waitUntil: 'load' });
      await page.waitForFunction((g) => window.chromaglassDebug?.().status?.grid === g, GRID, { timeout: 90_000 });
      if (patch) await page.evaluate((x) => window.chromaglassSettings(x), patch);
      await page.waitForTimeout(SECONDS * 1000);
      const got = await page.evaluate(() => {
        const d = window.chromaglassDebug();
        return { engine: d.webgpu?.label ?? '', stage: d.webgpu?.timings ?? {}, solver: d.webgpu?.solver?.[0] ?? {}, frameMs: d.status?.frameMs ?? 0 };
      });
      console.log(`  ${mode} ${p + 1}: ${got.engine}, frame ${got.frameMs.toFixed(2)} ms`);
      runs[mode].push(got);
      await page.close();
    }
  }
  await browser.close();
  stop();
  const mean = (list, pick) => {
    const all = new Map();
    for (const r of list) for (const [k, v] of Object.entries(pick(r))) all.set(k, [...(all.get(k) ?? []), v]);
    return new Map([...all].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
  };
  for (const [title, pick] of [['the drawing, ms a frame', (r) => r.stage], ['the solver, ms a step', (r) => r.solver]]) {
    const a = mean(runs.off, pick), b = mean(runs.on, pick);
    const keys = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => (a.get(y) ?? 0) - (a.get(x) ?? 0));
    console.log(`\n${title} (grid ${GRID}², ${PAIRS} pair(s) of ${SECONDS} s)\n  ${'pass'.padEnd(26)}${'off'.padStart(9)}${'on'.padStart(9)}${'change'.padStart(9)}`);
    let ta = 0, tb = 0;
    for (const k of keys) {
      const x = a.get(k) ?? 0, y = b.get(k) ?? 0;
      ta += x; tb += y;
      console.log(`  ${k.padEnd(26)}${x.toFixed(3).padStart(9)}${y.toFixed(3).padStart(9)}${(x ? `${(((y - x) / x) * 100).toFixed(1)}%` : '').padStart(9)}`);
    }
    console.log(`  ${'total'.padEnd(26)}${ta.toFixed(3).padStart(9)}${tb.toFixed(3).padStart(9)}${(ta ? `${(((tb - ta) / ta) * 100).toFixed(1)}%` : '').padStart(9)}`);
  }
}
