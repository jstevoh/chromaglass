#!/usr/bin/env node
/**
 * The momentum carry, closed on the dish past LIFT_MOST, keeps the shear a
 * thin band carries (PLAN 34a-9e; `npm run combcarry`, the lab at 512², about
 * 10 minutes on SwiftShader, seconds on Metal).
 *
 * What was reported (reelreader on the 2026-12-09 site films): Acid Trip's
 * Cut and Run film at 768² showed comb teeth across every long, thin,
 * stretched dye band, 15-16 px apart at 1920 wide, the same spacing at every
 * place and time; the swirls had none. On the owner's Mac (scripts/
 * floodprobe.mjs): Turbulence 0 took the comb away and Vibration 0 did not.
 * With Turbulence up, gpu/fluid/cover.ts carryMomentum closes each step's
 * momentum carry on the stir's lift grid, which stops at LIFT_MOST (256) a
 * side: 2 lift cells are 15 px at 1920 wide on a 768² plate. The lift cell's
 * curl was four bilinear samples a lift cell apart, so a band a few plate
 * cells thick put its shear between them, folded onto the lift grid's own
 * scales, and everything finer than a lift cell was dropped from the carry
 * every step. wgsl/fluid/stir.ts says what replaced it: the lift cell's mean
 * curl (its circulation, Stokes), and the part finer than a lift cell laid
 * in open, inside the rim, as it was carried.
 *
 * This holds, on the real solver at 512² (two plate cells a lift cell), a
 * field of thin sheared bands drifting across themselves, two steps:
 *  1. The closed carry's flow in the middle of the dish (r < 0.3) is the
 *     open carry's (the control build rimstir's 1b uses, the stir the same):
 *     the rms of their difference at most CLOSE of the carry's own change
 *     (the open build against itself with Advection 0) over the two steps.
 *     What is left (15.8%) is the lift grid's own round trip, curl then Φ
 *     then ∇⊥Φ by centred differences, which keeps (kh/2)·cot(kh/2) of a
 *     wave: 0.89 of these bands' 5.5 lift cells; more sweeps do not move it
 *     (sixty: 15.9%). PLAN 34a-9e-2 owns it.
 *  2. Control: with the fine part not laid (the lift cell's mean only),
 *     the difference is at least 1.3 times line 1's (24.5% on 2026-12-10),
 *     so 1 sees the fine part.
 *  3. No GPU pass failed validation.
 * rimstir's lines hold the closing at the rim (it runs at 128², where the
 * lift grid is the plate's and the fine part is nought).
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const edit = (name, file, at, to) => ({
  name,
  setup(b) {
    let hit = false;
    b.onEnd(() => { if (!hit) throw new Error(`combcarry: the ${name} edit matched no file the build loads`); });
    b.onLoad({ filter: new RegExp(`src[\\\\/]gpu[\\\\/]${file.split('/').map((p) => p.replace('.', '\\.')).join('[\\\\/]')}$`) }, (a) => {
      hit = true;
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(at).length - 1;
      if (found !== 1) throw new Error(`combcarry: the ${name} edit found ${found} of 1 "${at}" in ${file}`);
      return { contents: s.replace(at, to), loader: 'ts' };
    });
  },
});
/** rimstir's 1b control: the momentum carry laid in open whatever Turbulence is, the stir closed as now. */
const OPEN_CARRY = edit('open-carry', 'fluid/cover.ts', '    if (!this.stirWanted(p)) {\n      this.run(pass, \'phaseMomentum\'', '    if (true) {\n      this.run(pass, \'phaseMomentum\'');
/** Line 2's control: the fine part not laid. */
const NO_FINE = edit('no-fine', 'wgsl/fluid/stir.ts', 'if (r > 1.0001 && length(uv', 'if (false && length(uv');

/** Line 1's bar, of the carry: 15.8% with the fine part (2026-12-10), 24.5% without it, 30.9% on main (four samples a lift cell). */
const CLOSE = 0.2;
const TURB = 0.01;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const gpuErrors = [];

const run = (page, N, adv = 0.7) => page.evaluate(async ({ N, TURB, adv }) => {
  await lab.create(N, N);
  const base = { thinGap: 1, dt: 0.05, advection: adv, turbScale: TURB, turbDetail: 4 };
  // The stir's kernels built and its Φ warm on a still plate, then the plate set to the bands exactly.
  await lab.step(3, base);
  const now = await lab.field('vel');
  const set = new Array(N * N * 4).fill(0);
  const nx = Math.SQRT1_2, ny = Math.SQRT1_2, U0 = 0.15, SH = 0.3, W = 1.25, GAP = 11;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5, r = Math.hypot(x, y), o = (i + j * N) * 4;
    const env = r < 0.32 ? 1 : r < 0.4 ? 0.5 + 0.5 * Math.cos(Math.PI * (r - 0.32) / 0.08) : 0;
    // Bands across n̂, each W cells thick and GAP apart, each sheared along t̂, the whole field drifting along n̂.
    const eta = (i * nx + j * ny) % GAP - GAP / 2;
    const s = SH * Math.exp(-0.5 * (eta / W) ** 2);
    const u = env * (U0 * nx + s * ny), v = env * (U0 * ny - s * nx);
    set[o] = u - now[o]; set[o + 1] = v - now[o + 1]; set[o + 2] = -now[o + 2]; set[o + 3] = 0;
  }
  lab.addVel(set);
  lab.flush();
  const v0 = await lab.field('vel');
  await lab.step(2, base, true);
  const v1 = await lab.field('vel');
  return { v0: Array.from(v0), v1: Array.from(v1) };
}, { N, TURB, adv });

const mid = (N, rLo, rHi) => { const k = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5); if (r >= rLo && r < rHi) k.push(i + j * N); } return k; };
const rms = (a, b, cells) => { let s = 0; for (const c of cells) s += (a[c * 4] - b[c * 4]) ** 2 + (a[c * 4 + 1] - b[c * 4 + 1]) ** 2; return Math.sqrt(s / cells.length); };

const runs = {};
for (const [tag, plugins] of [['closed', []], ['open', [OPEN_CARRY]], ['nofine', [NO_FINE]]]) {
  const { page, close } = await openLab({ plugins, tag: `combcarry-${tag}` });
  page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
  try {
    runs[tag] = { big: await run(page, 512), still: tag === 'open' ? await run(page, 512, 0) : null };
  } finally { await close(); }
}
{
  const c = mid(512, 0, 0.3);
  // The carry itself: the open build's flow against the same build's with Advection 0 (nothing carried).
  const carry = rms(runs.open.big.v1, runs.open.still.v1, c);
  const eA = rms(runs.closed.big.v1, runs.open.big.v1, c) / carry;
  const eC = rms(runs.nofine.big.v1, runs.open.big.v1, c) / carry;
  check('1. the closed carry keeps a thin band\'s shear (512², r < 0.3)', eA <= CLOSE,
    `closed against open ${(100 * eA).toFixed(1)}% of the carry ${carry.toExponential(2)} (bar ${(100 * CLOSE).toFixed(0)}%; main 30.9% on 2026-12-10)`);
  check('2. control: without the fine part it is at least 1.3 times as far', eC >= 1.3 * eA,
    `${(100 * eC).toFixed(1)}% without it, ${(100 * eA).toFixed(1)}% with`);
}
check('3. no GPU pass failed validation', gpuErrors.length === 0, gpuErrors.join(', '));
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed\n`);
if (failed.length) process.exit(1);
