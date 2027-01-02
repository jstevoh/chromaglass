/*
  The oil's rim is a line and not a stair (13-native-1h-2i).

  Reported from a projector at the wall's true 3840x2160: square steps
  about eight pixels wide along every edge of oil. A cell of the 512² grid is
  7.5 px there, so the steps stood on the grid, and nothing drawn after the
  solver has a cell that size: the display pass reads the plate bicubic, and
  a crop of the lab at 7.5 px a cell drew a perfectly round drop round. The
  stair was in the oil itself, and it was not there when the look was laid.
  It grew in the first three steps.

  What grew it was the capillary pull changing law from cell to cell. An edge
  of oil can be pulled by its whole tension, spread as wide as the step can
  carry, or by a thread's slowed tension, spread narrow, and each cell picked
  for itself. Where two neighbours on one rim pick differently the pull jumps
  between them, and a jump in a pressure drives a flow: one cell is pushed
  out, the next is not, and the rim has a tooth the size of a cell. The oil's
  own tension cannot take it back, because the tooth is what its two laws
  disagree about. A film's edge, water held thin between two bodies, was a
  third law, laid along the edge only, with Film Hold's push on the cells
  beside it. One edge has one tension, so one law is asked for along it now
  (capFace.ts: the edge vote, and Film Hold's push on the edge's own pull).

  So this lays Classic as the app lays it, steps the real solver three times
  at the two finest grids the wall runs at, and reads how far the oil's half
  contour strays from its own smooth line, in cells:

    1. the reading's known answers: round drops, drawn with the soft rim the
       solver holds, stray by less than ROUND_MOST. They have no steps, so
       this is what the reading itself adds. And a drop with teeth four cells
       apart, as tall as the reported stair's, reads as that stair does.
       The smooth line follows any wave of SMOOTH cells or longer, so this
       reads teeth up to about 8 cells apart and is blind to a slower ripple
       (10 to 16 cells apart reads as a round drop).
    2. at 512² the rims stray by at most RIM_MOST after three steps.
    3. so do they at 384², where the wall steps down to under load.
    4. the control: at both grids, with every cell picking its own law again,
       they must stray by more than STAIR_LEAST. Without it a solver that
       never moved the oil would pass 2 and 3, and a control at one grid says
       nothing of the other: the surface number the vote turns on is 30 at
       512² and 13 at 384².

  Three steps and not thirty, because it is the first steps that make the
  teeth, and later ones carry the rims into each other's way, where a contour
  has corners of its own.
*/
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const GRID = 192, STEPS = 3;
/*
  In cells, rms over every rim at least LEAST_LENGTH long. The drops below
  read 0.0147. Before: 0.1365 at 512² (p95 0.311) and, with the
  cells picking, 0.155 at 512² (p95 0.383) and 0.130 at 384². One law an edge: 0.027 at 512², 0.029 at 384². 0.05 is a
  twentieth of a cell, a third of a pixel on a 4K wall, and leaves both room
  for other rounding on another machine; the stair is well over twice it.
*/
const ROUND_MOST = 0.02, RIM_MOST = 0.05, STAIR_LEAST = 0.08;
/*
  A stair on a tenth of the rim, where one law met another, hides in an rms:
  teeth on 8% of a made drop's rim read 0.047, inside RIM_MOST, and 0.124 at
  the 95th percentile. The good runs read 0.057 and 0.062 there, the stair
  0.295 to 0.311.
*/
const TOOTH_MOST = 0.10;
/*
  The lay itself strays 0.042, inside RIM_MOST, so a plate that never stepped
  would pass on the bars alone. Three steps of tension smooth it to 0.64 of
  that, and a stepped plate is asked to be at least a tenth smoother.
*/
const SMOOTHED = 0.9;
/*
  Classic's rims come to 10950 cells at 512² and 6783 at 384². A run that lost
  a fifth of them has lost its oil and not its steps.
*/
const RIM_LEAST = { 512: 8700, 384: 5400 };
const LEAST_LENGTH = 25;   // cells round: a drop smaller than this has no straight rim to stray from
const SMOOTH = 9;          // cells: the shortest wave of a rim's smooth line, over a tooth and its gap, under the drops' own shape
const FINE = 4;            // samples a cell, across the field and along the rim

let failed = 0;
const line = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

/** The field at FINE samples a cell, by the bicubic (Catmull-Rom) the display pass reads it with. */
function finer(f, n) {
  const m = n * FINE, w = new Float32Array(m * 4), at = new Int32Array(m * 4);
  const cr = (d) => d < 1 ? 1.5 * d ** 3 - 2.5 * d * d + 1 : d < 2 ? -0.5 * d ** 3 + 2.5 * d * d - 4 * d + 2 : 0;
  for (let i = 0; i < m; i++) {
    const p = (i + 0.5) / FINE - 0.5, c = Math.floor(p);
    for (let k = 0; k < 4; k++) { w[i * 4 + k] = cr(Math.abs(p - (c + k - 1))); at[i * 4 + k] = Math.min(n - 1, Math.max(0, c + k - 1)); }
  }
  const across = new Float32Array(m * n), out = new Float32Array(m * m);
  for (let y = 0; y < n; y++) for (let x = 0; x < m; x++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += w[x * 4 + k] * Math.min(1, Math.max(0, f[y * n + at[x * 4 + k]]));
    across[y * m + x] = v;
  }
  for (let y = 0; y < m; y++) for (let k = 0; k < 4; k++) {
    const row = at[y * 4 + k] * m, by = w[y * 4 + k];
    for (let x = 0; x < m; x++) out[y * m + x] += by * across[row + x];
  }
  return out;
}

/** Every closed half contour of a field of m² samples, as points in cells (marching squares, joined by the edges they cross). */
function rims(g, m) {
  // Corners from the top left, clockwise: 1, 2, 4, 8. Sides: 0 top, 1 right, 2 bottom, 3 left. Oil stays on one side all the way round.
  const TURNS = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 2], [1, 0]], [[0, 2]], [[3, 2]], [[2, 3]], [[2, 0]], [[0, 3], [2, 1]], [[2, 1]], [[1, 3]], [[1, 0]], [[0, 3]], []];
  const across = m * m;   // an edge's name: a top edge is its left corner's index, a left edge its top corner's plus m²
  const name = (i, side) => side === 0 ? i : side === 1 ? i + 1 + across : side === 2 ? i + m : i + across;
  const next = new Map();
  for (let y = 0; y < m - 1; y++) for (let x = 0; x < m - 1; x++) {
    const i = y * m + x;
    const kind = (g[i] > 0.5 ? 1 : 0) + (g[i + 1] > 0.5 ? 2 : 0) + (g[i + m + 1] > 0.5 ? 4 : 0) + (g[i + m] > 0.5 ? 8 : 0);
    for (const [a, b] of TURNS[kind]) next.set(name(i, a), name(i, b));
  }
  const point = (e) => {
    const down = e >= across, i = down ? e - across : e, x = i % m, y = (i - x) / m, a = g[i], b = down ? g[i + m] : g[i + 1];
    const u = (0.5 - a) / (b - a);
    return down ? [x / FINE, (y + u) / FINE] : [(x + u) / FINE, y / FINE];
  };
  const out = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const loop = [];
    let e = start;
    while (next.has(e)) { loop.push(point(e)); const to = next.get(e); next.delete(e); e = to; }
    if (e === start) out.push(loop);
  }
  return out;
}

/** How far the rims stray from their own smooth line, across it, in cells: { rms, p95, length }. */
function stray(f, n) {
  const off = [];
  for (const loop of rims(finer(f, n), n * FINE)) {
    // Even samples along the loop, FINE a cell.
    const long = [0];
    for (let i = 1; i <= loop.length; i++) { const a = loop[i - 1], b = loop[i % loop.length]; long.push(long[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = long[loop.length];
    if (L < LEAST_LENGTH) continue;
    const S = Math.floor(L * FINE), px = new Float64Array(S), py = new Float64Array(S);
    for (let s = 0, i = 0; s < S; s++) {
      const d = s * L / S;
      while (long[i + 1] < d) i++;
      const a = loop[i], b = loop[(i + 1) % loop.length], u = (d - long[i]) / Math.max(1e-9, long[i + 1] - long[i]);
      px[s] = a[0] + (b[0] - a[0]) * u; py[s] = a[1] + (b[1] - a[1]) * u;
    }
    /*
      The smooth line: the loop's own waves, those SMOOTH cells long and
      over, and always its three longest, so a small drop's circle is not
      read as straying. What is shorter is what a tooth is made of, and is
      what is read.
    */
    const sx = new Float64Array(S), sy = new Float64Array(S), tx = new Float64Array(S), ty = new Float64Array(S);
    const most = Math.max(3, Math.floor(L / SMOOTH));
    for (let k = 0; k <= most; k++) {
      let ax = 0, bx = 0, ay = 0, by = 0;
      for (let s = 0; s < S; s++) { const a = 2 * Math.PI * k * s / S, c = Math.cos(a), d = Math.sin(a); ax += px[s] * c; bx += px[s] * d; ay += py[s] * c; by += py[s] * d; }
      const by2 = (k ? 2 : 1) / S;
      for (let s = 0; s < S; s++) {
        const a = 2 * Math.PI * k * s / S, c = Math.cos(a), d = Math.sin(a);
        sx[s] += by2 * (ax * c + bx * d); sy[s] += by2 * (ay * c + by * d);
        tx[s] += by2 * k * (bx * c - ax * d); ty[s] += by2 * k * (by * c - ay * d);
      }
    }
    for (let s = 0; s < S; s++) {
      const t = Math.hypot(tx[s], ty[s]) + 1e-9;
      off.push(Math.abs((px[s] - sx[s]) * ty[s] - (py[s] - sy[s]) * tx[s]) / t);
    }
  }
  if (!off.length) return { rms: NaN, p95: NaN, length: 0 };
  let sum = 0;
  for (const v of off) sum += v * v;
  off.sort((a, b) => a - b);
  return { rms: Math.sqrt(sum / off.length), p95: off[Math.floor(0.95 * off.length)], length: off.length / FINE };
}
const say = (r) => `${r.rms.toFixed(4)} cells rms, ${r.p95.toFixed(4)} at the 95th percentile, over ${r.length.toFixed(0)} cells of rim`;

// 1. The known answer: round drops, off the grid's centres, their rim the tanh a held interface has.
{
  const n = 256, f = new Float32Array(n * n);
  for (const [x0, y0, r] of [[60.3, 70.7, 12], [170.1, 150.4, 30], [70.6, 190.2, 21]]) {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f[y * n + x] += 0.5 - 0.5 * Math.tanh(Math.hypot(x - x0, y - y0) - r);
  }
  const round = stray(f, n), around = 2 * Math.PI * (12 + 30 + 21);
  line(round.rms <= ROUND_MOST && Math.abs(round.length - around) < 0.05 * around, `1. round drops stray ${say(round)} (at most ${ROUND_MOST}, and ${around.toFixed(0)} cells round by their radii)`);

  // And one drop with the reported stair on it: 47 teeth round a radius of 30, four cells apart, 0.19 of a cell high (0.134 rms).
  f.fill(0);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - 128.4, dy = y - 127.7;
    f[y * n + x] = 0.5 - 0.5 * Math.tanh(Math.hypot(dx, dy) - 30 - 0.19 * Math.cos(47 * Math.atan2(dy, dx)));
  }
  const toothed = stray(f, n);
  line(toothed.rms >= 0.10 && toothed.rms <= 0.14 && toothed.p95 > TOOTH_MOST, `   a drop with teeth of 0.134 rms strays ${say(toothed)} (0.10 to 0.14, and past ${TOOTH_MOST} at the 95th percentile)`);
}
if (process.argv.includes('--reading')) process.exit(failed ? 1 : 0);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'edgesteps', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { setShowSeed } from './src/lib/rng.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);

/** Classic's lay as the app hands it to a solver of n² (filmrate's layLook). */
function layLook(n) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const lay = { mixes: [], water: null, oil: null };
  sim.gpu = new Proxy({ N: n, addMix: (x, y, r, o) => { lay.mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => { lay.oil = Array.from(o); lay.water = Array.from(dye, (v, i) => v - lay.oil[i]); return true; },
    layShare: () => {} }, { get: (t, k) => t[k] });
  sim.seedPreset('classic', () => 0);
  if (!lay.mixes.length || !lay.oil) throw new Error('edgesteps: Classic laid no oil');
  return lay;
}

// The control: the edge vote's answer thrown away, each cell's own read of its body deciding its law. Fails loudly if the line moved.
const VOTED = 'let slowed = vote > 1.4;', OWN_READ = 'let slowed = !wide;';
let controlTook = false;
const cellsPick = {
  name: 'cells-pick-their-law',
  setup(b) {
    b.onLoad({ filter: /wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      if (!src.includes(VOTED)) throw new Error("edgesteps: the edge vote's line in capFace.ts moved; update the control");
      controlTook = true;
      return { contents: src.replace(VOTED, OWN_READ), loader: 'ts' };
    });
  },
};

/** Classic laid at n² and stepped STEPS times; the oil's rims read. */
async function run(n, plugins, tag) {
  const { page, close } = await openLab({ plugins, tag });
  try {
    const { laid, stepped } = await page.evaluate(async ({ n, lay, steps }) => {
      await lab.create(n, n);
      const sv = lab.solver(), s = lab.look('classic').settings;
      for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
      lab.addDye(lay.water); lab.addOilDye(lay.oil); lab.flush();
      // The domed dish the bars were measured on (Plate Shape 0.5), not Lava Pop's own: the owner flattened that one on
      // 2026-12-26 (0.05), and with no thin rim to squeeze in, the old step this control puts back leaves fewer stairs.
      const over = { thinGap: 1, advection: s.advection, plateCurve: 0.5, depthDrag: s.depthDrag, platePressure: s.platePressure,
        oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
      if (!(over.oilTension > 0 && over.oilBodies > 0)) throw new Error('edgesteps: Classic holds no oil in tension');
      const oil = async () => {
        const mix = await lab.chemistry('mix'), each = mix.data.length / (mix.n * mix.n);
        return Array.from({ length: mix.n * mix.n }, (_, i) => mix.data[i * each]);
      };
      const laid = await oil();
      await lab.step(steps, over, true);
      return { laid, stepped: await oil() };
    }, { n, lay: layLook(n), steps: STEPS });
    if (laid.length !== n * n || stepped.length !== n * n) throw new Error(`edgesteps: the oil came back as ${stepped.length} cells, not ${n}²`);
    return { ...stray(stepped, n), laid: stray(laid, n).rms };
  } finally { await close(); }
}

const t0 = Date.now();
// Two labs at a time: four opened at once on four busy cores ran past the lab's own wait for its first page.
const [wall, less] = await Promise.all([run(512, [], 'edgesteps-512'), run(384, [], 'edgesteps-384')]);
const [ctlWall, ctlLess] = await Promise.all([run(512, [cellsPick], 'edgesteps-control-512'), run(384, [cellsPick], 'edgesteps-control-384')]);
const smooth = (r, n) => r.rms <= RIM_MOST && r.p95 <= TOOTH_MOST && r.rms <= SMOOTHED * r.laid && r.length >= RIM_LEAST[n];
const bars = (r, n) => `at most ${RIM_MOST} and ${TOOTH_MOST}, under ${SMOOTHED} of the lay's own ${r.laid.toFixed(4)}, over at least ${RIM_LEAST[n]} cells`;
line(smooth(wall, 512), `2. Classic at 512² after ${STEPS} steps: the oil's rims stray ${say(wall)} (${bars(wall, 512)})`);
line(smooth(less, 384), `3. Classic at 384²: ${say(less)} (${bars(less, 384)})`);
if (!controlTook) throw new Error('edgesteps: the control lab was not built on the vote\'s line');
for (const [n, ctl] of [[512, ctlWall], [384, ctlLess]]) {
  line(ctl.rms >= STAIR_LEAST && ctl.length >= RIM_LEAST[n], `4. control, each cell picking its own law at ${n}²: ${say(ctl)} (must be at least ${STAIR_LEAST}, over at least ${RIM_LEAST[n]} cells)`);
}
console.log(`(${((Date.now() - t0) / 60000).toFixed(1)} min)`);
if (failed) { console.log(`${failed} FAIL`); process.exit(1); }
