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
 *     look that sets any of them, but for Stardust Collapse's side gel (0.90).
 *  2. Rooted things stay put. Forty seconds of the hardest wind and flutter:
 *     the furthest any stem leans is a small part of the plate, and when the
 *     wind drops it comes back to where it grows.
 *  3. Two frequencies, apart. One stem and one patch of open liquid are
 *     followed for forty seconds, once in gusts alone and once in flutter
 *     alone. Most of the first's movement is slower than 1.2 turns a second and
 *     most of the second's is faster, on both.
 *  4. A stroke drawn in pieces is the stroke. The brush crosses the plate over
 *     seconds, a piece at a time, and each cell fills over several of them: the
 *     pieces laid one after another on a canvas must leave it cell for cell as
 *     the stroke laid at once does.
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
 *  7. The wind moves the open paint and the rooted paint comes back. A second
 *     and a half of hard wind and a second of calm: the open paint is somewhere else, and
 *     the clumps are back where they grow. It is read after the calm because
 *     a stem in a gust really does lean, by about its own width, and a picture
 *     of leaning strokes laid over a picture of standing ones agrees nowhere.
 *     The control pulls the clumps up by the roots (the same paint, the same
 *     wind, nothing planted), and they must then stay moved, or it is not the
 *     roots that hold them. And with every dial at 0 the open paint hardly
 *     changes at all, so it is the wind that moves it.
 *  8. A fresh stroke reaches the real plate and costs it nothing. In still air
 *     with the brush at full, part of the open plate is new paint, and the dye
 *     on the whole of it is what it was.
 *  9. No stroke darts. The owner, on the first film: "Some of the quick streaks
 *     are distracting." The strokes crossed in a third of a second, and their
 *     heads were the brightest thing in the film's frame-to-frame difference.
 *     A head's speed is measured from where its paint lands, step by step, and
 *     held under what the wind itself moves paint at. The control is the first
 *     version's pace.
 * 10. Nothing is poured on the paint. The app's own music hands drip dye on every
 *     look, and on this one the drip fell as a dark blue ball the size of a
 *     clump, twice in four minutes. They ride Sound Drive, so the look has it
 *     at 0, and Listen on the phone, which used to put it at 0.5 on any look,
 *     leaves a painted look alone. The control is every other look at 0, which
 *     Listen must still wake.
 * 11. A stroke still being drawn has no cut end. Slow strokes are on show half
 *     drawn, and sliced straight across they read as bars laid on a painting.
 *     The control is the slice.
 * 12 to 14. The look as the app plays it, through FluidSimulation's own step on
 *     a solver that only counts: opened before the GPU is up it is still painted,
 *     the clumps come back when the wind drops, and a look change takes the
 *     strokes with it. A review found all three broken with every line above green.
 *
 * WHAT IT CANNOT SEE. Whether it looks like paint. That is a film for the
 * owner's eyes, and whether the look holds for a whole song is a film on a real
 * GPU too (docs/plan/log/2026-12/27-21q-windblown.md has both). The CPU's own share of a step is printed, not held.
 *
 * No canvas, so it runs on any adapter that computes (PW_WEBGPU=1 for Linux's
 * software one). `-- --cpu` stops before the solver, in a few seconds.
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
    export { loadBrush, paintWind, windStroke } from './src/sim/paintLay.ts';
    export { PRESETS } from './src/presets.ts';
    export { DEFAULT_SETTINGS } from './src/types.ts';
    export { FluidSimulation } from './src/sim/fluidSimulation.ts';
    export { GRID_SIZE } from './src/sim/constants.ts';
    export { driveOnListen } from './src/lib/musicCords.ts';
    export { seedDyes } from './src/lib/pinnedDyes.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
// The app's solver module reads the browser's flag names as it loads; nothing here makes a buffer with them.
for (const k of ['GPUTextureUsage', 'GPUBufferUsage', 'GPUShaderStage', 'GPUMapMode']) globalThis[k] ??= new Proxy({}, { get: () => 1 });
const app = await import(pathToFileURL(out).href);
const { WindField, standing, TUFTS, Brushwork, loadBrush, paintWind, windStroke, PRESETS, DEFAULT_SETTINGS, seedDyes } = app;
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 1: today's looks.
{
  // Stardust Collapse has worn a gel of its own since its blue side light was tuned (0.90, presetsRetune.ts); it still sets no wind and no brush.
  const dials = { wind: 0, windFlutter: 0, brushwork: 0, sideLightGel: 1 }, GELS = { 'stardust-collapse': 0.90 };
  const off = Object.entries(dials).filter(([k, v]) => DEFAULT_SETTINGS[k] !== v).map(([k]) => k);
  const users = PRESETS.filter(p => Object.entries(dials).some(([k, v]) => (p.settings[k] ?? v) !== (k === 'sideLightGel' ? GELS[p.id] ?? v : v))).map(p => p.id);
  check('Every look but Windblown is as it was, and Stardust Collapse wears its one gel', !off.length && users.join() === 'windblown',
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
    // A canvas that was already painted: what a cell gives up, and what it takes in its place.
    const into = (a) => (x, y, k, ...v) => [1, ...v].forEach((n, c) => { const i = (x + y * N) * 5 + c; a[i] += k * (n - a[i]); });
    whole.fill(0.3); parts.fill(0.3);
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

// 11: the end of a stroke that is still being drawn.
{
  const N = 512, mid = N / 2, load = [1, 1, 1, 1];
  let jump = 0, cut = 0, trail = 1;
  for (let s = 0; s < 20; s++) {
    const brush = loadBrush(load, load, dice(70 + s), { u: 0.5, v: (mid + 0.5) / N, angle: 0, length: 0.16, width: 0.02, amount: 1 }), part = new Float64Array(N * N), whole = new Float64Array(N * N);
    const into = (a) => (x, y, k) => { a[x + y * N] += k * (1 - a[x + y * N]); };
    for (let k = 0; k < 20; k++) brush(N, k / 50, (k + 1) / 50, into(part));
    brush(N, 0, 1, into(whole));
    const row = (a, y) => Array.from({ length: N }, (_, x) => a[x + y * N]), line = row(part, mid), reach = (y) => row(part, y).findLastIndex(k => k > 0.05);
    // From where it first is full: the start is another end.
    const full = line.findIndex(k => k > 0.9);
    for (let x = full; x < N - 1; x++) jump = Math.max(jump, Math.abs(line[x + 1] - line[x]));
    cut = Math.max(cut, whole[reach(mid) + mid * N]);
    trail = Math.min(trail, reach(mid) - reach(mid + 4));
  }
  check('A stroke still being drawn has no cut end', jump < 0.15 && cut > 0.8 && trail >= 1,
    `two fifths of the way along, neighbouring cells at the head differ by at most ${f(jump)} of full cover (under 0.15; sliced across it would be ${f(cut)}), and the brush's middle leads its edge by ${trail} cells or more`);
}

// 9: how fast a stroke's head goes, from where its paint lands.
{
  const N = 512, pace = (stretch) => {
    const hand = new Brushwork(dice(9)), all = [];
    let top = 0;
    // One brush at a time, so every write is one head's: the next goes down when the last is up.
    for (let s = 0; s < 40; s++) {
      const heads = [];
      let k = 0, fastest = 0;
      const solver = { N, layOver: ([p]) => { heads.push([k, (p.x + p.w / 2) / N, (p.y + p.h / 2) / N]); } };
      while (!hand.busy) hand.step('windblown', 1, DT, col, harmony.length, solver);
      for (; hand.busy && k < 600; k++) hand.step('windblown', 0, DT * stretch, col, harmony.length, solver);
      // Over a tenth of a second, since at this pace a head stands on one row of cells for a few steps.
      for (const [t, x, y] of heads) {
        const far = heads.find(([q]) => q >= t + 6);
        if (far) fastest = Math.max(fastest, Math.hypot(far[1] - x, far[2] - y) / ((far[0] - t) * DT));
      }
      all.push(fastest); top = Math.max(top, fastest);
    }
    return { top, mid: all.sort((a, b) => a - b)[20] };
  };
  const now = pace(1), first = pace(7.8);
  check('No stroke darts across the picture', now.top < 0.25 && first.mid > 2 * now.mid && first.top > 0.25,
    `the head of the fastest of forty strokes crosses ${f(now.top)} of the plate a second (under 0.25), the middle one ${f(now.mid)}; at the first version's pace ${f(first.top)} and ${f(first.mid)}`);
}

// 10: the pours stay off it.
{
  const look = PRESETS.find(p => p.id === 'windblown').settings, bare = { ...DEFAULT_SETTINGS, audioImpact: 0, brushwork: 0 };
  const pours = look.sceneMappings.filter(m => m.setting === 'areaPour'), loose = pours.filter(m => !m.masters?.includes('audioImpact'));
  const kept = app.driveOnListen(look), woken = app.driveOnListen(bare), on = app.driveOnListen({ ...look, audioImpact: 0.3 });
  // Every other look at 0 is raised as it always was.
  const off = PRESETS.filter(p => p.id !== 'windblown' && (p.settings.audioImpact ?? 0) < 0.05), others = off.filter(p => app.driveOnListen(p.settings) !== 0.5).map(p => p.id);
  check('Nothing is poured on the paint', look.audioImpact === 0 && pours.length > 0 && !loose.length && kept === undefined && woken === 0.5 && on === undefined && off.length > 0 && others.length === 0,
    `Sound Drive ${look.audioImpact}, and all but ${loose.length} of its ${pours.length} pours ride it; Listen leaves it (${kept}), still raises the ${off.length} other looks that have it off (not raised: ${others.join() || 'none'}) and leaves one already on (${on})`);
}

/*
  12 to 14: the look as the app plays it, through FluidSimulation's own step, on a
  solver that only counts what it is handed. The parts above call the wind and the
  brush by hand, and three faults lived in the space between: each part was right
  and the app never called it.
*/
{
  const make = () => {
    const sum = { layDye: 0, over: 0, last: 0 };
    const own = { N: 256, layDye: (dye) => { sum.layDye++; sum.last = dye.reduce((a, d, i) => a + (i % 4 === 3 ? d : 0), 0); return true; }, layShare: () => true, layOver: (ps) => { sum.over += ps.length; }, thinGapLive: true };
    return { sum, solver: new Proxy(own, { get: (o, k) => k in o ? o[k] : k === 'then' ? undefined : () => undefined, has: () => true }) };
  };
  const settingsOf = (id, over) => ({ ...DEFAULT_SETTINGS, ...PRESETS.find(p => p.id === id).settings, layerCount: 1, ...over });
  const open = (first) => {
    const { sum, solver } = make(), fluid = new app.FluidSimulation(app.GRID_SIZE, 0, 0.0001, 0.01);
    if (first) fluid.attachGpu(solver);
    fluid.seedPreset('windblown', () => 0);
    if (!first) fluid.attachGpu(solver);
    return { sum, fluid };
  };
  // 12: the app opens its first look before the GPU is up.
  const late = open(false), early = open(true);
  check('Opened on, it is painted', early.sum.last > 0 && Math.abs(late.sum.last / early.sum.last - 1) < 0.05,
    `dye laid ${f(early.sum.last, 0)} with the solver there first, ${f(late.sum.last, 0)} when the look is opened before it (within 5%)`);

  // 13: the wind drops, in the app.
  const { fluid, sum } = early, go = (id, over, steps, from = 0) => { for (let k = 0; k < steps; k++) fluid.step(settingsOf(id, over), (from + k) / 60, () => 0); };
  go('windblown', { wind: 1, windFlutter: 1, brushwork: 0 }, 300);
  const leant = fluid.windy?.swung() ?? 0;
  go('windblown', { wind: 0, windFlutter: 0, brushwork: 0 }, 1200, 300);
  const back = fluid.windy?.swung() ?? 1;
  check('In the app too, the clumps come back', leant > 0.005 && back < 0.001 && !fluid.windy.swinging,
    `leaning ${f(100 * leant)}% of the plate when the wind stops, ${f(100 * back, 3)}% twenty seconds later (under 0.1%), and nothing left to step`);

  // 14: a look change takes the brush with it.
  go('windblown', { brushwork: 1 }, 240, 1020);
  const painting = sum.over, down = fluid.painter.down.length;
  fluid.seedPreset('spark-field', () => 0);
  for (let k = 0; k < 300; k++) fluid.step(settingsOf('spark-field', { brushwork: 1 - k / 299 }), (1260 + k) / 60, () => 0);
  const after = sum.over - painting;
  go('spark-field', { brushwork: 1 }, 120, 1560);
  check('The next look is not painted with this one\'s brush', down > 20 && after === 0 && sum.over > painting,
    `${down} strokes were down at the change; ${after} writes in the five seconds Brushwork took to go, and ${sum.over - painting} in two once it is turned up there by hand`);
}

if (process.argv.includes('--cpu')) { console.log(failed ? `${failed} failed` : 'all ok'); process.exit(failed ? 1 : 0); }

// 6 to 8: the look on the real solver. Four plates, each its own page, side by side.
const N = 256, STEPS = 150;
const HARD = { wind: 0.7, windFlutter: 0.5 };
const arms = {
  still: { set: {}, steps: STEPS },
  wind: { set: HARD, steps: STEPS, calm: 90 },
  bare: { set: HARD, steps: STEPS, calm: 90, bare: true },
  brush: { set: { brushwork: 1 }, steps: STEPS },
};
const got = {};
// Two at a time: a plate leaves half a software GPU idle while it waits on its own reads.
const queue = Object.entries(arms).reverse();
await Promise.all([0, 1].map(async () => {
  const { page, close } = await openLab({ entry: 'scripts/windblown-entry.ts' });
  try {
    for (let next; (next = queue.pop());) got[next[0]] = await page.evaluate(([n, a]) => window.windblownLab.run(n, a), [N, next[1]]);
  } finally { await close(); }
}));

/** Open paint, away from the clumps and the rim. */
const free = [];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const u = (x + 0.5) / N, v = 1 - (y + 0.5) / N;
  if (!standing(u, v) && Math.hypot(u - 0.5, v - 0.5) < 0.36) free.push(x + y * N);
}
const light = (d, i, c) => Math.exp(-d[i * 4 + c]);
/**
 * How far the paint at a place has gone, in cells: the shift that lays the
 * piece of picture round it, 17 cells across, best over the later picture. It
 * is read as a shift and not as a difference, because the strokes are three
 * cells wide and a clump that comes back a cell from where it stood is another
 * picture cell for cell, and the same clump to anyone looking.
 */
const HALF = 8, FAR = 20;
const gone = (a, b, [x, y]) => {
  let best = Infinity, by = 0;
  for (let sy = -FAR; sy <= FAR; sy++) for (let sx = -FAR; sx <= FAR; sx++) {
    let sum = 0;
    for (let q = -HALF; q <= HALF && sum < best; q++) for (let p = -HALF; p <= HALF; p++) {
      const i = x + p + (y + q) * N, j = x + p + sx + (y + q + sy) * N;
      for (let c = 0; c < 3; c++) sum += (light(a, i, c) - light(b, j, c)) ** 2;
    }
    if (sum < best) { best = sum; by = Math.hypot(sx, sy); }
  }
  return by;
};
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const cell = (u, v) => [Math.round(u * N), Math.round((1 - v) * N)];
/** A place on each clump, a third of the way up it, and as many places in the open with no clump within reach. */
const clumps = TUFTS.filter(t => Math.hypot(t.u - 0.5, t.v - 0.5) < 0.38).map(t => cell(t.u + 0.04 * t.high, t.v - 0.35 * t.high));
const places = [];
for (let v = 0.2; v < 0.8; v += 0.06) for (let u = 0.2; u < 0.8; u += 0.06) {
  let near = Math.hypot(u - 0.5, v - 0.5) > 0.36;
  for (const du of [-0.04, 0, 0.04]) for (const dv of [-0.04, 0, 0.04]) near ||= !!standing(u + du, v + dv);
  if (!near) places.push(cell(u, v));
}
const dye = (d) => { let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; };

check('A stroke goes over what is there and touches nothing else', Object.values(got).every(g => g.over), `each cell of two boxes holds its share and the paint it was given, every other cell what it had, on ${Object.keys(got).length} plates`);
{
  const one = (g, at) => 100 * middle(at.map(p => gone(g.dye[0], g.dye[1], p))) / N;
  const open = one(got.wind, places), held = one(got.wind, clumps), pulled = one(got.bare, clumps), idle = one(got.still, places);
  check('The wind moves the open paint and the rooted paint comes back', open > 3 * held && pulled > 3 * held && open > 3 * idle && open > 100 / N,
    `gone after a second and a half of hard wind and a second of calm, the middle of ${places.length} places and ${clumps.length} clumps: open paint ${f(open)}% of the plate (over a cell, ${f(100 / N)}%), rooted ${f(held)}% (under a third of it), the same clumps with no roots ${f(pulled)}% (over three times), open paint with no wind ${f(idle)}%`);
}
{
  const end = (g) => g.dye[g.dye.length - 1], a = end(got.still), b = end(got.brush), mass = dye(b) / dye(a);
  const fresh = free.filter(i => Math.abs(light(a, i, 0) - light(b, i, 0)) + Math.abs(light(a, i, 1) - light(b, i, 1)) + Math.abs(light(a, i, 2) - light(b, i, 2)) > 0.15).length / free.length;
  check('A fresh stroke reaches the plate and costs it nothing', fresh > 0.02 && mass > 0.97 && mass < 1.03,
    `${got.brush.laid} strokes in ${STEPS / 60} s changed ${pct(fresh)} of the open plate (over 2%), and the dye on all of it is ×${f(mass, 3)} (within 3%)`);
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
