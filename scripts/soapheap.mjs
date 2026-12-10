#!/usr/bin/env node
/**
 * The soap's surface flow never heaps a dissolved dye, so a tipped plate
 * grows no comb off it (PLAN 34a-9e; `npm run soapheap`, the lab at 256²,
 * about four minutes on SwiftShader).
 *
 * What was reported (reelreader on the 2026-12-09 site films): Acid Trip's
 * Cut and Run film at 768² showed comb teeth across long, thin, stretched
 * dye bands, 16 px apart at 1920 wide (6.4 cells), 20 px on a 512² film
 * (5.3 cells). On the owner's Mac (scripts/floodprobe.mjs) pulling the
 * look's Surfactant Flow cord took the teeth away and left the flow as it
 * was.
 *
 * What was measured here, on the real solver: a wide band of dye with a
 * stripe of soap down its middle, the plate tipped as Acid Trip's is
 * (Plate Upright 0.25, so the dye's weight pulls down the glass). The
 * soap's surface flow (marangoniFlux) swept the dye off the stripe and
 * heaped it at the stripe's edges into lines a cell or two thick, six
 * times as dense as the dye that was poured; the lower line, heavy over
 * clear water, dripped a row of Rayleigh–Taylor fingers 5.5 cells apart.
 * The plate flat: the same heap, no teeth. No soap: no heap, no teeth. So
 * the teeth are the heap's weight, and their spacing is the heap's width,
 * which nothing physical set: only the carry's own numerical diffusion
 * (which is why the spacing went with the grid on the films).
 *
 * The physics that was missing: the dye is dissolved through the liquid's
 * depth. Where a surface flow converges, the liquid it brings goes down and
 * back underneath; the column there can fill toward the liquid that arrives,
 * never past it (oil.ts, marangoniFlux, says it at length). So:
 *  1. Tipped and soaped, the densest dye anywhere is at most a few
 *     per cent over the densest that was laid (HEAP_MOST); it was 6×.
 *  2. No teeth: along the stripe's edges, no row's ripple across the plate
 *     (the dye off its own running mean, as a share of the row's mean) is
 *     more than TEETH times the same plate's with no soap.
 *  3. The soap still carries colour onto poorer liquid: a stripe laid
 *     twice as dense as the band loses at least LEAVES of its excess over
 *     the same plate's with no soap (the band slides down the tipped glass
 *     either way).
 *  4. Control: the same plate built with the old flux (the dye carried at
 *     the surface speed whatever the column it lands in already holds)
 *     heaps past 2× and grows teeth past line 2's bar, so 1 and 2 see the fault.
 *  5. No GPU pass failed validation.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const N = 256, STEPS = 240;
/** Line 1: the densest dye over the densest laid (1.03 on 2026-12-10; the old flux 6.0). */
const HEAP_MOST = 1.08;
/**
 * Line 2: the teeth, as the worst row's rms off its running mean over the row's mean, at most
 * TEETH times the same plate's with no soap (whose band edge reads 9.4% on its own; with the
 * soap 8.6% on 2026-12-10, the old flux 206%). Line 4 holds the old flux above it.
 */
const TEETH = 1.5;
/** Line 3: the share of the stripe's excess (over the no-soap plate's stripe) the soap takes in the run: 0.22 on 2026-12-10. */
const LEAVES = 0.15;

const OLD_FLUX = {
  name: 'old-flux',
  setup(b) {
    let hit = false;
    b.onEnd(() => { if (!hit) throw new Error('soapheap: the old-flux edit matched no file the build loads'); });
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]oil\.ts$/ }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      const at = 'f *= select(1.0, clamp(1.0 - taker / giver, 0.0, 1.0), giver > 1e-6);';
      const found = s.split(at).length - 1;
      if (found !== 1) throw new Error(`soapheap: the old-flux edit found ${found} of 1 in oil.ts`);
      hit = true;
      return { contents: s.replace(at, 'f *= 1.0;'), loader: 'ts' };
    });
  },
};

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const gpuErrors = [];

/*
  The band: dye across the dish's middle, |y| < 0.12 inside r < 0.36, at
  density 1, and the stripe |y| < 0.03 at density 2 (a pour's colour lands
  with its soap); the soap a row of discs down the stripe. Tipped as Acid
  Trip is. Returns the dye's density field (.a).
*/
const run = (page, soap) => page.evaluate(async ({ N, STEPS, soap }) => {
  await lab.create(N, N);
  const base = { thinGap: 1, dt: 0.05, advection: 0.8, surfactantFlow: soap, plateUpright: 0.25, damping: 0.95 };
  await lab.step(2, base);
  const dye = new Array(N * N * 4).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5;
    if (Math.hypot(x, y) > 0.36 || Math.abs(y) > 0.12) continue;
    const d = Math.abs(y) < 0.03 ? 2 : 1, o = (i + j * N) * 4;
    dye[o] = 0.2 * d; dye[o + 1] = 0.9 * d; dye[o + 2] = 0.3 * d; dye[o + 3] = d;
  }
  lab.addDye(dye);
  for (let i = 0; i < 40; i++) lab.solver().addMix(0.17 + 0.66 * i / 39, 0.5, 0.025, { soap: 1 });
  lab.flush();
  await lab.step(STEPS, base);
  const f = await lab.solver().readField('dye');
  const a = new Array(N * N);
  for (let k = 0; k < N * N; k++) a[k] = f[k * 4 + 3];
  return a;
}, { N, STEPS, soap });

/*
  The teeth hang off the stripe's lower line (downhill is −y) into the clear
  water the soap left, and stand on the band's side of the upper one: every
  row from the band's lower edge to its upper one, over the middle half of
  the plate's width (the ends round off). A row's teeth are what is left of
  it after its own running mean over TOOTH_SPAN cells (two teeth and more),
  so a band's edge that bows or slopes across the plate is not counted as
  teeth: their rms over the row's mean, where the mean is dye enough to read.
*/
const TOOTH_SPAN = 13;
const teeth = (a) => {
  let worst = 0;
  const i0 = Math.floor(N * 0.25), i1 = Math.ceil(N * 0.75), h = (TOOTH_SPAN - 1) / 2;
  for (let j = Math.floor(N * 0.37); j < Math.ceil(N * 0.63); j++) {
    let s = 0, s2 = 0, n = 0;
    for (let i = i0; i < i1; i++) {
      let m = 0;
      for (let k = -h; k <= h; k++) m += a[i + k + j * N];
      const r = a[i + j * N] - m / TOOTH_SPAN;
      s += a[i + j * N]; s2 += r * r; n++;
    }
    const m = s / n;
    if (m > 0.1) worst = Math.max(worst, Math.sqrt(s2 / n) / m);
  }
  return worst;
};
const stripe = (a) => {
  let s = 0, n = 0;
  for (let j = 0; j < N; j++) for (let i = Math.floor(N * 0.3); i < Math.ceil(N * 0.7); i++) {
    if (Math.abs((j + 0.5) / N - 0.5) < 0.02) { s += a[i + j * N]; n++; }
  }
  return s / n;
};

const res = {};
for (const [tag, plugins, soap] of [['now', [], 0.3], ['dry', [], 0], ['old', [OLD_FLUX], 0.3]]) {
  const { page, close } = await openLab({ plugins, tag: `soapheap-${tag === 'dry' ? 'now' : tag}` });
  page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
  try { res[tag] = await run(page, soap); } finally { await close(); }
  if (process.env.SOAPHEAP_DUMP) (await import('node:fs')).writeFileSync(`${process.env.SOAPHEAP_DUMP}-${tag}.json`, JSON.stringify(res[tag]));
}
const peak = (a) => a.reduce((m, v) => Math.max(m, v), 0) / 2;
const now = { peak: peak(res.now), teeth: teeth(res.now), stripe: stripe(res.now) };
const old = { peak: peak(res.old), teeth: teeth(res.old), stripe: stripe(res.old) };
const dry = { stripe: stripe(res.dry), teeth: teeth(res.dry) };
check('1. tipped and soaped, the dye is never heaped past what was laid', now.peak <= HEAP_MOST,
  `densest ${now.peak.toFixed(3)} of the densest laid (bar ${HEAP_MOST}; the old flux ${old.peak.toFixed(2)})`);
check('2. and no teeth grow off the stripe\'s edges', now.teeth <= TEETH * dry.teeth,
  `worst row's ripple ${(100 * now.teeth).toFixed(1)}% of its mean, ${(100 * dry.teeth).toFixed(1)}% with no soap (bar ${TEETH}×; the old flux ${(100 * old.teeth).toFixed(1)}%)`);
check('3. the soap still carries the stripe\'s colour onto the poorer band', (dry.stripe - now.stripe) >= LEAVES * (dry.stripe - 1),
  `the stripe 2 → ${now.stripe.toFixed(2)} soaped, ${dry.stripe.toFixed(2)} with no soap (at least ${LEAVES} of the dry plate's excess gone; the old flux ${old.stripe.toFixed(2)}; the dry plate's teeth ${(100 * dry.teeth).toFixed(1)}%)`);
check('4. control: the old flux heaps past 2× and grows teeth', old.peak >= 2 && old.teeth > TEETH * dry.teeth,
  `densest ${old.peak.toFixed(2)}×, teeth ${(100 * old.teeth).toFixed(1)}%`);
check('5. no GPU pass failed validation', gpuErrors.length === 0, gpuErrors.join(', '));
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed\n`);
if (failed.length) process.exit(1);
