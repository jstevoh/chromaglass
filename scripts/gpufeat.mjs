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
 *       subgroup (the probe's one pass and the stats' two; the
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
      const tiles = await gpufeat.probeTiles(W, H, [80, 112, 40, 23]);
      const light = {
        hdr: await gpufeat.probeLight(64, 64, [1.5, 1.5, 1.5], 0, 4),
        overTop: await gpufeat.probeLight(64, 64, [2, 2, 2], 0, 4),
        clipped: await gpufeat.probeLight(64, 64, [1.5, 1.5, 1.5], 0, 1),
        red709: await gpufeat.probeLight(64, 64, [1, 0, 0], 0, 1),
        redP3: await gpufeat.probeLight(64, 64, [1, 0, 0], 1, 1),
        greenP3: await gpufeat.probeLight(64, 64, [0, 1, 0], 1, 1),
        blueP3: await gpufeat.probeLight(64, 64, [0, 0, 1], 1, 1),
        greyP3: await gpufeat.probeLight(64, 64, [0.5, 0.5, 0.5], 1, 1),
      };
      const live = await gpufeat.probeLive([[0, 0, 160, 180]], [[0, 0, 40, 90]]);
      return { caps, cut: gpufeat.cut(), stats: st, flat, px: Array.from(px), mean, tiles, light, live };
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
    /*
      (d) by tiles (14r): one white rectangle exactly over tile (2, 5) of the
      8×8 grid on a 320×180 frame (x 80 to 120, y 112 to 135, edges by
      integer division, so the rows are 22 and 23 pixels tall and this one
      is 23). Its light lands in that tile and no other, and the pixel
      counts add to the frame: a tile mapping that was transposed, off by a
      row, or that counted a pixel twice is a wrong number here.
      (d) in light (14i-guard, 52-3), on the half-float canvas an HDR screen
      gets: an encoded 1.5 is linear ((1.5 + 0.055) / 1.055)^2.4 = 2.53
      under a top of 4, and SDR white (1) when the screen tops out at 1; a
      decode clamped to [0, 1] reads both as 1. Encoded 1.0 red is Rec.
      709's red weight, 0.2126, on an sRGB canvas, and P3's, 0.2290, on a
      P3 one; a grey reads the same (0.2140) on either.
    */
    const hdrWant = ((1.5 + 0.055) / 1.055) ** 2.4, grey = ((0.5 + 0.055) / 1.055) ** 2.4;
    for (const [side, r] of [['withheld', off], ['granted', on]]) {
      const t = r.tiles, at = 5 * 8 + 2;
      const stray = t.r.reduce((a, v, i) => (i === at ? a : a + Math.abs(v)), 0);
      const total = t.pixels.reduce((a, v) => a + v, 0);
      check(Math.abs(t.r[at] - 40 * 23) < 1e-3 && stray === 0 && t.pixels[at] === 40 * 23 && total === W * H,
        `(d) probe tiles, ${side}: the light lands in its own tile, and every pixel is counted once`,
        `tile (2, 5) ${t.r[at]} of ${40 * 23} pixels lit (count ${t.pixels[at]}); elsewhere ${stray}; counted ${total} of ${W * H}`);
      const l = r.light;
      check(Math.abs(l.hdr.mean - hdrWant) < 2e-3 && Math.abs(l.overTop.mean - 4) < 2e-3 && Math.abs(l.clipped.mean - 1) < 1e-3,
        `(d) probe in light, ${side}: past SDR white on an HDR screen, clipped in light where the screen clips`,
        `encoded 1.5 reads ${l.hdr.mean.toFixed(4)} under a top of 4 (wants ${hdrWant.toFixed(4)}); encoded 2 (light 4.95) ${l.overTop.mean.toFixed(4)} under 4 (wants 4); 1.5 ${l.clipped.mean.toFixed(4)} under 1 (wants 1)`);
      /*
        Each P3 primary's light in Rec. 709's primaries is a column of the
        matrix, and its luminance P3's own weight: so the three primaries
        hold all nine numbers, which a grey (white is kept by any matrix
        that keeps luminance) and a red's luminance alone do not.
      */
      const COLS = [[1.2249402, -0.042057, -0.0196376], [-0.2249402, 1.042057, -0.078636], [0, 0, 1.0982736]];
      const P3W = [0.2289746, 0.6917385, 0.0792869];
      const prims = [l.redP3, l.greenP3, l.blueP3];
      const off = Math.max(...prims.flatMap((p, k) => [Math.abs(p.mean - P3W[k]), ...p.rgb.map((v, c) => Math.abs(v - COLS[k][c]))]));
      check(Math.abs(l.red709.mean - 0.2126) < 1e-3 && off < 1e-3 && Math.abs(l.greyP3.mean - grey) < 1e-3,
        `(d) probe in light, ${side}: each P3 primary lands where the matrix puts it in Rec. 709, at P3's own weight; an sRGB red at 709's`,
        `red on sRGB ${l.red709.mean.toFixed(4)} (wants 0.2126); P3 red ${l.redP3.rgb.map((v) => v.toFixed(4)).join(' ')}, green ${l.greenP3.rgb.map((v) => v.toFixed(4)).join(' ')}, blue ${l.blueP3.rgb.map((v) => v.toFixed(4)).join(' ')}; worst ${off.toExponential(2)}; grey on P3 ${l.greyP3.mean.toFixed(4)} (wants ${grey.toFixed(4)})`);
      /*
        The live path through the readback ring (14r's rung, PLAN 14r-4): a
        320×180 frame half lit (mean 0.5), then a 160×90 one a quarter lit
        (0.25). A reading that lands late and is divided by the newer frame's
        size reads 0.5 × 4 = 2: every reading must be one frame's own mean,
        and both must be seen. The first reading after the resize is the
        big frame's, landed late (the ring hands back what has landed, and
        the small frame's map has not yet), so the late case is in the run
        and not left to timing.
      */
      const got = r.live.filter((x) => x.lum !== null).map((x) => x.lum);
      const own = got.every((v) => Math.abs(v - 0.5) < 1e-6 || Math.abs(v - 0.25) < 1e-6);
      check(own && got.some((v) => Math.abs(v - 0.5) < 1e-6) && got.some((v) => Math.abs(v - 0.25) < 1e-6),
        `(d) probe live, ${side}: across a resize, through the ring, every reading is its own frame's mean`,
        `${got.length} readings: ${got.map((v) => v.toFixed(3)).join(' ')}`);
    }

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
