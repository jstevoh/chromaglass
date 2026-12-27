/**
 * Windblown: paint in strokes, with wind over it (Wind, Wind Flutter, Brushwork).
 *
 * WHAT WAS ASKED. The owner sent three oil paintings and wanted a look from
 * them, and said what it should keep: "wind and water flow", things that are
 * "rooted in place and can't move as much as the water", "low and high
 * frequency movement", and that it need not be a literal picture of a place.
 *
 * WHAT IS BUILT. The wind is air dragging on the plate's open liquid
 * (src/sim/windField.ts), as the hand's Blow is, in two patterns that go by at
 * two speeds. What is rooted (src/sim/tufts.ts) is a solid in the liquid, held
 * at its foot and bending on its own spring. And the wind smooths a brush's
 * ridges away, so fresh strokes go over the top (src/sim/brushwork.ts).
 *
 * WHAT THIS MEASURES.
 *
 *  1. Every other look is as it was. All three dials are 0 by default and the
 *     side lamp's own colour full (`sideLightGel` 1), and Windblown is the only
 *     look that sets any of them.
 *  2. Rooted things stay put. Forty seconds of the hardest wind and flutter:
 *     the furthest any stem leans is a small part of the plate, and when the
 *     wind drops it comes back to where it grows.
 *  3. Two frequencies, apart. One stem and one patch of open liquid are
 *     followed for forty seconds, once in gusts alone and once in flutter
 *     alone. Most of the first's movement is slower than 1.2 turns a second and
 *     most of the second's is faster, on both.
 *  4. A stroke drawn in pieces is the stroke. The brush crosses the plate over
 *     a third of a second, a piece a step: the pieces laid one after another
 *     must come to the cell-for-cell sum of the stroke laid at once.
 *  5. The plate can be painted for ever. A minute at the full rate on a stand-in
 *     solver that does what layOver says it does: the dye on the plate stays
 *     near what the look laid, its colours stay apart, and no two boxes in one
 *     lay overlap (the solver takes them as separate writes, and the second
 *     would wipe the first).
 *
 * And on the real solver, the look laid and stepped as the app does it:
 *
 *  6. The brush's way in (layOver) leaves each cell the share it was told to
 *     and adds the paint it was given, and touches nothing else.
 *  7. The wind moves the open paint and the rooted paint holds. After three
 *     seconds the open paint has changed several times as much as the clumps
 *     have. The control pulls the clumps up by the roots (the same paint, the
 *     same wind, nothing planted) and they must then change much more, or it
 *     is not the roots that hold them. And with every dial at 0 the open paint
 *     hardly changes at all, so it is the wind that moves it.
 *  8. The brush puts back what the wind takes. The wind alone loses much of the
 *     plate's fine detail in those seconds; with the brush at full it keeps
 *     more of it, and the dye on the plate stays what it was.
 *
 * WHAT IT CANNOT SEE. Whether it looks like paint. That is a film for the
 * owner's eyes (docs/plan/needs/), and the frame's cost on a real GPU is there
 * too. The CPU's own share of a step is printed, not held.
 *
 * No canvas, so it runs on any adapter that computes (PW_WEBGPU=1 for Linux's
 * software one). `-- --cpu` stops after line 5, in a few seconds.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const f = (x, d = 2) => Number(x).toFixed(d);
const pct = (x) => `${f(100 * x, 1)}%`;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'windblown', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: `
    export { WindField } from './src/sim/windField.ts';
    export { standing, TUFTS } from './src/sim/tufts.ts';
    export { Brushwork } from './src/sim/brushwork.ts';
    export { paintWind, windStroke } from './src/sim/paintLay.ts';
    export { PRESETS } from './src/presets.ts';
    export { DEFAULT_SETTINGS } from './src/types.ts';
    export { seedDyes } from './src/lib/pinnedDyes.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const app = await import(pathToFileURL(out).href);
const { WindField, standing, TUFTS, Brushwork, paintWind, windStroke, PRESETS, DEFAULT_SETTINGS, seedDyes } = app;
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 1: today's looks.
{
  const dials = { wind: 0, windFlutter: 0, brushwork: 0, sideLightGel: 1 };
  const off = Object.entries(dials).filter(([k, v]) => DEFAULT_SETTINGS[k] !== v).map(([k]) => k);
  const users = PRESETS.filter(p => Object.entries(dials).some(([k, v]) => (p.settings[k] ?? v) !== v)).map(p => p.id);
  check('Every look but Windblown is as it was', !off.length && users.join() === 'windblown',
    `defaults that are not off: ${off.join() || 'none'}; looks that set a wind, brush or side gel dial: ${users.join() || 'none'} of ${PRESETS.length}`);
}

// 2 and 3: the wind, on the hand tools' own grid.
const L = 192, DT = 1 / 60;
/** The share of a track's movement faster than `hz`: its spectrum by hand, since a thousand samples are few enough. */
const faster = (x, hz) => {
  const n = x.length, mean = x.reduce((a, b) => a + b, 0) / n;
  let all = 0, high = 0;
  for (let k = 1; k < n / 2; k++) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const v = (x[i] - mean) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)), a = -2 * Math.PI * k * i / n; re += v * Math.cos(a); im += v * Math.sin(a); }
    const p = re * re + im * im;
    all += p; if (k / (n * DT) > hz) high += p;
  }
  return high / all;
};
const blow = (wind, flutter, seconds, calm = 0) => {
  const w = new WindField(L), breath = new Float32Array(L * L * 4), hands = new Float32Array(L * L * 4);
  // A dark clump's tip, and a patch of open liquid beside the middle.
  const t = TUFTS[0], tip = (() => { for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const s = standing((x + 0.5) / L, 1 - (y + 0.5) / L); if (s && s.tuft === t && s.up > 0.75 && s.deep * L > 2.5) return x + y * L; } return -1; })();
  const open = (() => { for (let x = L >> 1; x < L; x++) if (!standing((x + 0.5) / L, 0.5)) return x + (L >> 1) * L; return -1; })();
  const stem = [], air = [];
  let lean = 0, most = 0, ms = 0;
  for (let k = 0; k < seconds * 60; k++) {
    breath.fill(0); hands.fill(0);
    const a = performance.now();
    w.step('windblown', wind, flutter, DT, breath, hands);
    ms += performance.now() - a;
    lean += hands[tip * 4]; stem.push(lean); air.push(breath[open * 4]);
    most = Math.max(most, w.swung());
  }
  for (let k = 0; k < calm * 60; k++) { breath.fill(0); hands.fill(0); w.step('windblown', 0, 0, DT, breath, hands); }
  return { stem, air, most, rest: w.swung(), ms: ms / (seconds * 60) };
};
{
  const hard = blow(1, 1, 40, 12);
  check('Rooted things lean and come back', hard.most > 0.005 && hard.most < 0.06 && hard.rest < hard.most * 0.02,
    `the furthest stem leans ${f(100 * hard.most)}% of the plate in the hardest wind (between 0.5% and 6%), and ${f(100 * hard.rest, 3)}% twelve seconds after it drops`);
  const gust = blow(0.6, 0, 40), quick = blow(0, 0.6, 40), HZ = 1.2;
  const g = [faster(gust.stem, HZ), faster(gust.air, HZ)], q = [faster(quick.stem, HZ), faster(quick.air, HZ)];
  check('Gusts are slow and flutter is quick', g[0] < 0.2 && g[1] < 0.2 && q[0] > 0.6 && q[1] > 0.6,
    `movement faster than ${HZ} a second: gusts alone ${pct(g[0])} of a stem's and ${pct(g[1])} of the open liquid's (under 20%), flutter alone ${pct(q[0])} and ${pct(q[1])} (over 60%)`);
  console.log(`      the wind takes ${f(hard.ms)} ms of the CPU a step here`);
}

// 4 and 5: the brush, on a stand-in solver.
const { col, harmony } = seedDyes('windblown', null);
{
  let worst = 0;
  const N = 256;
  for (let s = 0; s < 12; s++) {
    const brush = windStroke(dice(40 + s), col, 0.2 + 0.05 * s, 0.35 + 0.025 * s), whole = new Float64Array(N * N * 5), parts = new Float64Array(N * N * 5);
    const into = (a) => (x, y, ...v) => v.forEach((n, c) => { a[(x + y * N) * 5 + c] += n; });
    brush(N, 0, 1, into(whole));
    for (let k = 0; k < 17; k++) brush(N, k / 17, (k + 1) / 17, into(parts));
    for (let i = 0; i < whole.length; i++) worst = Math.max(worst, Math.abs(whole[i] - parts[i]));
  }
  check('A stroke drawn in pieces is the stroke', worst < 1e-9, `the worst cell of twelve strokes is ${worst.toExponential(1)} away`);
}
{
  const N = 256, rand = dice(3), px = Float32Array.from(paintWind(N, dice(1), col).px);
  const read = () => {
    let sum = 0, n = 0;
    const m = [0, 0, 0], v = [0, 0, 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if ((x / N - 0.5) ** 2 + (y / N - 0.5) ** 2 > 0.16) continue;
      n++; sum += px[(x + y * N) * 4 + 3];
      for (let c = 0; c < 3; c++) { const t = Math.exp(-px[(x + y * N) * 4 + c]); m[c] += t; v[c] += t * t; }
    }
    return { dye: sum / n, light: (m[0] + m[1] + m[2]) / 3 / n, apart: v.reduce((a, s, c) => a + Math.sqrt(Math.max(0, s / n - (m[c] / n) ** 2)), 0) / 3 };
  };
  let clash = 0;
  const solver = { N, layOver(ps) {
    ps.forEach((p, i) => { for (const q of ps.slice(i + 1)) if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) clash++; });
    for (const p of ps) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) for (let c = 0; c < 4; c++) {
      const i = (p.x + x + (p.y + y) * N) * 4 + c, j = x + y * p.w;
      px[i] = px[i] * p.keep[j] + p.add[j * 4 + c];
    }
  } };
  const from = read(), hand = new Brushwork(rand);
  let ms = 0, worst = 0;
  for (let k = 0; k < 3600; k++) { const a = performance.now(); hand.step('windblown', 1, DT, col, harmony.length, solver); const t = performance.now() - a; ms += t; if (k > 60) worst = Math.max(worst, t); }
  const to = read(), dye = to.dye / from.dye, light = to.light / from.light, apart = to.apart / from.apart;
  check('The plate can be painted for ever', hand.laid > 1200 && !clash && dye > 0.75 && dye < 1.3 && light > 0.8 && light < 1.25 && apart > 0.75,
    `${hand.laid} strokes in a minute, ${clash} overlapping writes; dye ×${f(dye)}, light through it ×${f(light)}, colours ×${f(apart)} as far apart`);
  console.log(`      the brush at its full rate takes ${f(ms / 3600)} ms of the CPU a step here, ${f(worst)} at worst`);
}

if (process.argv.includes('--cpu')) { console.log(failed ? `${failed} failed` : 'all ok'); process.exit(failed ? 1 : 0); }

// 6 to 8: the look on the real solver. Four plates, each its own page, side by side.
const N = 256, STEPS = 180;
const arms = {
  still: { set: {}, steps: 60 },
  wind: { set: { wind: 0.7, windFlutter: 0.5 }, steps: STEPS, at: [60] },
  bare: { set: { wind: 0.7, windFlutter: 0.5 }, steps: 60, bare: true },
  brush: { set: { wind: 0.7, windFlutter: 0.5, brushwork: 1 }, steps: STEPS },
};
const { page, close } = await openLab({ entry: 'scripts/windblown-entry.ts' });
const got = {};
try {
  for (const [name, arm] of Object.entries(arms)) got[name] = await page.evaluate(([n, a]) => window.windblownLab.run(n, a), [N, arm]);
} finally { await close(); }

/** Where the clumps are well inside their edges, and where the paint is open and away from the rim. */
const rooted = [], free = [];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const u = (x + 0.5) / N, v = 1 - (y + 0.5) / N, s = standing(u, v);
  if (s ? s.deep < 0.012 : Math.hypot(u - 0.5, v - 0.5) > 0.36) continue;
  (s ? rooted : free).push(x + y * N);
}
/** How far the light through these cells has changed, as a share of how much it varies from cell to cell: 1.4 is another picture. */
const light = (d, i, c) => Math.exp(-d[i * 4 + c]);
const moved = (a, b, cells) => {
  let diff = 0, m = [0, 0, 0], v = [0, 0, 0];
  for (const i of cells) for (let c = 0; c < 3; c++) { const s = light(a, i, c), t = light(b, i, c); diff += (s - t) ** 2; m[c] += s; v[c] += s * s; }
  return Math.sqrt(diff / v.reduce((a, s, c) => a + s - m[c] ** 2 / cells.length, 0));
};
/** Fine detail: how far each cell is from the mean of the eight round it. */
const fine = (d) => {
  let sum = 0;
  for (const i of free) for (let c = 0; c < 3; c++) {
    let near = 0;
    for (const j of [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1]) near += light(d, i + j, c);
    sum += Math.abs(light(d, i, c) - near / 8);
  }
  return sum / free.length / 3;
};
const dye = (d) => { let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; };

check('A stroke goes over what is there and touches nothing else', Object.values(got).every(g => g.over), `each cell of two boxes holds its share and the paint it was given, every other cell what it had, on ${Object.keys(got).length} plates`);
{
  const one = (g, cells) => moved(g.dye[0], g.dye[1], cells);
  const open = one(got.wind, free), held = one(got.wind, rooted), pulled = one(got.bare, rooted), idle = one(got.still, free);
  check('The wind moves the open paint and the rooted paint holds', open > 2 * held && pulled > 2 * held && idle < 0.3 * open,
    `changed after a second: open ${f(open)}, rooted ${f(held)} (under half of it), the same clumps with no roots ${f(pulled)} (over twice), open with no wind ${f(idle)} (under a third)`);
}
{
  const end = (g) => g.dye[g.dye.length - 1], from = fine(got.wind.dye[0]);
  const alone = fine(end(got.wind)) / from, kept = fine(end(got.brush)) / from, mass = dye(end(got.brush)) / dye(got.brush.dye[0]);
  check('The brush puts back the detail the wind takes', kept > alone * 1.2 && mass > 0.93 && mass < 1.07,
    `fine detail left after ${STEPS / 60} s of wind: ${pct(alone)} alone, ${pct(kept)} with ${got.brush.laid} strokes laid (at least a fifth more); the dye on the plate ×${f(mass, 3)}`);
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
