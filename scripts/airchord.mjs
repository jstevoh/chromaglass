#!/usr/bin/env node
/**
 * The air a pocket lays in the solver's field is the pocket's own volume,
 * laid as deep across its disc as the pocket is (PLAN 38h-16g).
 *
 *   npm run airchord      (the lab: any adapter that computes; in Measure's lab48 part)
 *
 * What was wrong: a bubble is packed with its share of the liquid column
 * (voidShare, the mean of its depth over its disc), and the splat laid that
 * one number everywhere on the disc and then took a soft rim off it. That
 * is a short cylinder with a bevel, which no pocket is, and it does not
 * even hold the cylinder's volume: on main the field under a pocket summed
 * to 0.77 of share·πr² at four cells and up, 0.58 at one and a half cells,
 * 0.41 at the half-gap and 0.34 at half a cell (this script's first line,
 * run on main, two texels to a cell). The solve pushes liquid out by this
 * field and the plate reads its relief from it, so every pocket moved a
 * quarter to two thirds less liquid than the air it is, and the small ones,
 * which are most of what music blows, least of all.
 *
 * What it asks, on a bare plate at two solver texels to a logical cell and
 * the rest gap (the app's 384 rung against its 192 cells), and in 1b at the
 * lowest rung and the shallow rim as well:
 *
 *   1. volume: sixty-four pockets of one size (four passes of sixteen),
 *      each at its own eighth-texel offset from the lattice, sum in the
 *      field to the solid's volume, on average within VOLUME of it. The solid is counted here, not taken
 *      from the code: a ball's sphere, a pancake's flat core and half-round
 *      meniscus, as slices. The average over offsets is the claim, because
 *      a pocket a texel across is sampled at one or two texel centres and
 *      any one position reads high or low; the spread is printed.
 *   1b. the same volume where the half-gap is under a texel and a half
 *      (PLAN 38h-16v), which the app does run: its lowest rung is 256 texels
 *      for 192 cells, 1.33 to a cell, and the curved dish's rim has a
 *      half-gap of 0.58 cells. Two texels at the rim's gap, the lowest rung
 *      at the rest gap, and the lowest rung at the rim's gap.
 *   2. shape: a ball's middle texel holds the ball's own depth averaged over
 *      that texel (its deepest point is 1.5 times its share, R/ρ of the
 *      column; the flat law held the share itself), counted here on a fine
 *      grid of points, and a pancake's middle is the whole column.
 *   3. a pocket handed in as the whole column (a share of 1, which is what
 *      the labs' own rigs lay, and no packed bubble has) is laid as the
 *      pocket its radius makes in the layer's gap: the same volumes, at every
 *      size (PLAN 38h-16ae). It was a flat hole with a soft rim until then.
 *      The gap is this plate's own, since the packed share is not there to
 *      say another: 0.64 of its 128 cells across, the 0.96 of the app's 192.
 *   4. the control: a build with that soft rim put back reads 0.769 of its
 *      πr² at a quarter soft, middle full. A measure that could not tell the
 *      two laws apart would read the solid's 0.97 here.
 *   5. the control: with no pockets the field is empty.
 *
 * VOLUME is 3%, three times the worst read. The pockets three texels in
 * radius and up read within 0.1% of the solid (R 1.5 to 9.6 cells); the
 * one a texel in radius (half a cell) is the worst at 1.0%, because a
 * chord falls to nothing with a vertical tangent at its edge and sixty-four
 * positions are an eighth-texel lattice across it (sixteen read 2.9%). On
 * main the same line reads 23% to 66% off.
 *
 * 1b is there because the meniscus was once never laid narrower than a texel
 * and a half, the cure then for the staircase wgsl/air.ts describes. That
 * widened it inward and a pancake read low wherever the half-gap was under
 * that: 4.4% at 1.5 cells on the lowest rung at the rest gap, 4.8% at two
 * texels and the rim's gap, 14% on the lowest rung at the rim's gap, each
 * falling to 1 or 2% at 9.6 cells. The splat now averages the chord over the
 * texel, which holds the volume and has no staircase to cure. Each place on
 * the grid is held to 5% as well as their mean: a chord read once at the
 * texel's middle has the same mean, and places 17% off it.
 *
 * What it cannot see: the gap is a number here, not a dish; a pocket's share
 * on a curved one is `npm run bubblephysics`, 15.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const RHO = 0.96;
// The half-gap under the curved dish's shallow rim, in the same cells.
const RIM_RHO = 0.58;
const VOLUME = 0.03;
const SOFT_DISC = 0.7688;

// The solid's share of the column, by slices: depth at s from the axis over the gap 2ρ.
const depthAt = (s, R, rho) => {
  if (s >= R) return 0;
  if (R <= rho) return Math.sqrt(R * R - s * s) / rho;
  const core = R - rho;
  return s <= core ? 1 : Math.sqrt(Math.max(0, rho * rho - (s - core) * (s - core))) / rho;
};
const solid = (R, rho, n = 200000) => {
  let v = 0;
  for (let k = 0; k < n; k++) { const s = ((k + 0.5) / n) * R; v += 2 * Math.PI * s * depthAt(s, R, rho) * (R / n); }
  return v;
};

// A ball's depth over the texel its middle sits in, by a fine grid of points: what one texel of the field can hold.
const midTexel = (R, rho, texel, n = 200) => {
  let v = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    v += depthAt(texel * Math.sqrt(((i + 0.5) / n - 0.5) ** 2 + ((j + 0.5) / n - 0.5) ** 2), R, rho);
  }
  return v / (n * n);
};

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const SIZES = [0.5, 0.8, 0.96, 1.5, 2.5, 4, 9.6];
// A pancake at three sizes is enough on the coarse plates: a ball's volume never depended on the floor.
const COARSE_SIZES = [0.96, 1.5, 4];
const at = (rho, radii = SIZES) => radii.map((r) => ({ r, vol: solid(r, rho), share: solid(r, rho) / (Math.PI * r * r) }));
const sizes = at(RHO);
// The half-gap this plate's own layer has at rest, in its cells: the dish is one size whatever the cells across it, so on 128 it is two thirds of what it is on the app's 192.
const DISH = await (async () => {
  const b = await build({
    stdin: { contents: "export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';", resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'neutral',
  });
  return import(`data:text/javascript;base64,${Buffer.from(b.outputFiles[0].text).toString('base64')}`);
})();
const LAYER_RHO = 0.5 * DISH.DISH_GAP_FIELD_UV * DISH.DISH_REST_GAP * 128;
// The shader's gap comes from the same dish, so a dish changed by mistake would move both sides at once.
if (Math.abs(LAYER_RHO - 0.64) > 1e-3) throw new Error(`the dish's half-gap is ${LAYER_RHO} cells at 128 and this harness is written for 0.64: read the header's sizes again`);
const bareSizes = at(LAYER_RHO);
const COARSE = [
  { name: "two texels to a cell, the rim's gap", L: 128, sizes: at(RIM_RHO, COARSE_SIZES) },
  { name: 'the lowest rung, the rest gap', L: 192, sizes: at(RHO, COARSE_SIZES) },
  { name: "the lowest rung, the rim's gap", L: 192, sizes: at(RIM_RHO, COARSE_SIZES) },
];
// How far one place on a coarse grid may leave a pocket's volume. The splat's sixteen points leave 2.8%.
const PLACE = 0.05;
// Sub-texel volume spread bar for 38h-16x: half a percent across all 64 eighth-texel offsets.
const SPREAD = 0.005;
// A stretched pocket's half-axes are 1.5 and 1/1.5 of its round radius, so its air spreads (1.5)^4 = 5.06 times as far along as across, squared.
const LONG = 1.5 ** 4;
const EXPECTED = 11 + COARSE.length;

// The old law, put back for the control: a flat disc whose last quarter fades. A build where the line has moved throws, so it cannot pass by patching nothing.
const CHORD_MEAN = 'a /= 16.0;';
const SOFT_RIM = {
  name: 'softrim',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]air\.ts$/ }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      if (s.split(CHORD_MEAN).length !== 2) throw new Error(`the line this control takes back has moved (${CHORD_MEAN})`);
      return { contents: s.replace(CHORD_MEAN, 'a = 1.0 - smoothstep(edge * (1.0 - clamp(max(0.25, 1.5 * px / max(edge, 1e-3)), 0.01, 0.9)), edge, r);'), loader: 'ts' };
    });
  },
};

// The pockets of one build. The control's needs only the whole-column pocket of 9.6 cells.
const readIn = (page, controlOnly) => page.evaluate(async ({ sizes, bareSizes, COARSE, controlOnly }) => {
    const N = 256, SIDE = 4;
    const look = lab.look('classic').settings;
    const DT = look.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection, bubbleClear: 1 };
    // The plate's cells across, and what follows from it; bench() changes them.
    let L = 0, PITCH = 0, texel = 0, s = null;
    const bench = async (cells) => {
      L = cells; PITCH = L / SIDE; texel = L / N;
      await lab.create(N, L);
      s = lab.solver();
      lab.flush(DT);
      await lab.step(2, over);
    };
    await bench(128);
    // Sixteen pockets a pass, one to a window of the plate, each a quarter texel on from the last in x and in y.
    const pass = async (r, share, sx, sy, rim = [0, 0, 0, 0], shape = [0, 0]) => {
      const packed = new Float32Array(SIDE * SIDE * 4);
      const at = [];
      for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
        const k = j * SIDE + i;
        // The first sits on a texel's centre, so the shape line has a middle texel to read.
        const x = (i + 0.5) * PITCH + (0.5 + i / SIDE + sx) * texel, y = (j + 0.5) * PITCH + (0.5 + j / SIDE + sy) * texel;
        packed.set([x / L, y / L, r / L, share], k * 4);
        at.push({ x, y });
      }
      const rims = new Float32Array(SIDE * SIDE * 4), shapes = new Float32Array(SIDE * SIDE * 4);
      for (let k = 0; k < SIDE * SIDE; k++) { rims.set(rim, k * 4); shapes.set(shape, k * 4); }
      s.setBubbles(packed, SIDE * SIDE, rims, shapes);
      await lab.step(2, over);
      const f = await s.readAir();
      if (!f || f.n !== N) throw new Error(`the air field came back ${f ? f.n : 'missing'}, not ${N}`);
      const sums = new Array(SIDE * SIDE).fill(0);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const w = Math.floor(((y + 0.5) * texel) / PITCH) * SIDE + Math.floor(((x + 0.5) * texel) / PITCH);
        sums[w] += f.data[y * N + x] * texel * texel;
      }
      const mid = f.data[Math.floor(at[0].y / texel) * N + Math.floor(at[0].x / texel)];
      // How far the first pocket's air spreads along each diagonal of the plate, cells squared: its second moments about its own centre.
      let along = 0, across = 0, all = 0;
      for (let y = 0; y < PITCH / texel; y++) for (let x = 0; x < PITCH / texel; x++) {
        const v = f.data[y * N + x], dx = (x + 0.5) * texel - at[0].x, dy = (y + 0.5) * texel - at[0].y;
        all += v; along += v * (dx + dy) ** 2 / 2; across += v * (dx - dy) ** 2 / 2;
      }
      return { sums, mid, along: along / all, across: across / all };
    };
    // Four passes an eighth of a texel apart: sixty-four positions on an eighth-texel lattice.
    const lay = async (r, share) => {
      const first = await pass(r, share, 0, 0);
      const sums = [...first.sums];
      for (const [sx, sy] of [[0.125, 0], [0, 0.125], [0.125, 0.125]]) sums.push(...(await pass(r, share, sx, sy)).sums);
      return { sums, mid: first.mid };
    };
    if (controlOnly) return { whole: await lay(9.6, 1) };
    const res = [], bare = [];
    for (const c of sizes) res.push({ ...c, ...(await lay(c.r, c.share)) });
    for (const c of bareSizes) bare.push({ ...c, ...(await lay(c.r, 1)) });
    s.setBubbles(new Float32Array(4), 0, new Float32Array(4));
    await lab.step(3, over);
    const f = await s.readAir();
    let empty = 0;
    for (const v of f.data) empty += Math.abs(v);
    const coarse = [];
    for (const c of COARSE) {
      await bench(c.L);
      const rows = [];
      for (const z of c.sizes) rows.push({ ...z, ...(await lay(z.r, z.share)) });
      coarse.push({ name: c.name, rows });
    }
    // 38h-16x: sub-texel spread at 1 texel (R 0.5 cells) and 2 texels (R 1.0 cell) at N=256, L=128,
    // plus a live pressed plate read back through readGapAsync() (38h-16w).
    await bench(128);
    const subTexel = [];
    for (const r of [0.5, 1.0]) {
      const share = sizes.find((z) => z.r === r)?.share ?? (r <= 0.96 ? (2 / 3) * (r / 0.96) : 1 - (2 - Math.PI / 2) * (0.96 / r) + (5 / 3 - Math.PI / 2) * (0.96 / r) ** 2);
      const vol = Math.PI * r * r * share;
      subTexel.push({ r, share, vol, ...(await lay(r, share)) });
    }
    // A pocket that is not round: stretched by half along the diagonal (y down), and one broken into fingers.
    const LEAN = 0.5 / Math.SQRT2;
    const odd = [];
    for (const [name, r, rim, shape] of [['stretched', 1, [0, 0, 0, 0], [LEAN, LEAN]], ['stretched', 4, [0, 0, 0, 0], [LEAN, LEAN]], ['fingered', 4, [0.5, 7, 0.7, 0], [0, 0]]]) {
      const share = sizes.find((z) => z.r === r)?.share ?? subTexel.find((z) => z.r === r).share;
      odd.push({ name, r, vol: Math.PI * r * r * share, ...(await pass(r, share, 0, 0, rim, shape)) });
    }
    // 38h-16w: press the middle of a flat plate, read rbGapView back asynchronously, and compare with readSqueeze().
    const pressOver = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, gapMemory: 0, plateCurve: 0, dt: DT, advection: look.advection, gapSpring: 0, bubbleClear: 1 };
    lab.flush(DT);
    await lab.step(2, pressOver);
    for (let k = 0; k < 20; k++) {
      lab.squish(L / 2, L / 2, 22, 0.004, 0, 'press', 0, true);
      lab.flush(DT);
      await lab.step(1, pressOver, true);
    }
    const exactSq = await s.readSqueeze();
    let gapLanded = false;
    for (let i = 0; i < 40 && !gapLanded; i++) {
      if (s.readGapAsync()) gapLanded = true;
      await s.device.queue.onSubmittedWorkDone();
      if (!gapLanded) await new Promise((res) => setTimeout(res, 8));
    }
    const cIdx = (L / 2) * L + (L / 2);
    const sqMid = exactSq ? exactSq.gap[(N / 2) * N + (N / 2)] : NaN;
    const rbMid = gapLanded && s.rbGapView ? s.rbGapView[cIdx] : NaN;
    return { res, bare, empty, coarse, subTexel, odd, pressGap: { sqMid, rbMid, gapLanded } };
  }, { sizes, bareSizes, COARSE, controlOnly });

let failed = false;
let opened = null;
const shut = async () => { if (opened) { const o = opened; opened = null; await o.close(); } };
try {
  opened = await openLab();
  const out = await readIn(opened.page, false);

  const readVolumes = (rows) => {
    let worst = 0;
    const lines = [];
    for (const c of rows) {
      const mean = c.sums.reduce((a, b) => a + b, 0) / c.sums.length;
      worst = Math.max(worst, Math.abs(mean / c.vol - 1));
      lines.push(`R ${c.r}: ${(mean / c.vol).toFixed(3)} of the solid (one position ${(Math.min(...c.sums) / c.vol).toFixed(2)} to ${(Math.max(...c.sums) / c.vol).toFixed(2)})`);
    }
    return { worst, lines };
  };
  const { worst, lines } = readVolumes(out.res);
  for (const l of lines) console.log(`  ${l}`);
  check(`volume: a pocket's air in the field is the solid's volume to ${100 * VOLUME}%, from half a cell to 9.6`,
    out.res.length === sizes.length && worst < VOLUME, `off by ${(100 * worst).toFixed(2)}% at worst`);

  // 38h-16x: sub-texel conservation at 1 texel (R 0.5) and 2 texels (R 1.0) radius.
  const spreads = out.subTexel.map((row) => {
    const mn = Math.min(...row.sums) / row.vol, mx = Math.max(...row.sums) / row.vol;
    return { r: row.r, mn, mx, spread: mx - mn };
  });
  const worstSpread = Math.max(...spreads.map((x) => x.spread));
  check(`sub-texel: deposited air varies by under ${(100 * SPREAD).toFixed(1)}% over 64 positions at 1 and 2 texels (38h-16x)`,
    spreads.length === 2 && worstSpread < SPREAD,
    spreads.map((x) => `R ${x.r} (${x.r * 2} tex): ${x.mn.toFixed(4)} to ${x.mx.toFixed(4)} (spread ${(100 * x.spread).toFixed(2)}%)`).join(', '));

  /*
    The plate draws a stretched pocket oval (stretchAt, 38h-16ax), and the
    air under it has to be that oval too. The first exact-edge splat read the
    fingers' rim and not the stretch, and left a round hole with the right
    volume under an oval bubble, which every other line here passed.
  */
  const lean = out.odd.filter((o) => o.name === 'stretched' && o.r === 4)[0];
  const ratio = lean ? lean.along / lean.across : NaN;
  check("a stretched pocket's air is stretched with it, along the axis it was given (38h-16x)",
    Math.abs(ratio / LONG - 1) < 0.05, `its air spreads ${ratio.toFixed(2)} times as far along as across (squared), against ${LONG.toFixed(2)}`);
  const oddOff = out.odd.map((o) => ({ ...o, off: Math.max(...o.sums.map((v) => Math.abs(v / o.vol - 1))) }));
  check(`volume: a stretched pocket holds its round one's air to ${100 * SPREAD}%, and a fingered one to ${100 * VOLUME}%`,
    oddOff.length === 3 && oddOff.every((o) => o.off < (o.name === 'fingered' ? VOLUME : SPREAD)),
    oddOff.map((o) => `${o.name} R ${o.r} off by ${(100 * o.off).toFixed(2)}%`).join(', '));

  // 38h-16w: live pressed gap returned by readGapAsync() matches squeeze.read.r at the press middle.
  const { sqMid, rbMid, gapLanded } = out.pressGap;
  check('gap readback: readGapAsync() matches the pressed solver gap at the middle (38h-16w)',
    gapLanded && Number.isFinite(sqMid) && Number.isFinite(rbMid) && sqMid < 0.025 && Math.abs(rbMid - sqMid) < 5e-4,
    `rbGapView ${rbMid.toFixed(5)} vs squeeze ${sqMid.toFixed(5)} (rest 0.03000)`);

  for (const c of out.coarse) {
    const v = readVolumes(c.rows);
    // The mean over places alone would pass a splat that reads the chord once, at the texel's middle:
    // where that lands swings a small pocket's sum by up to 17% and the swings cancel. So each place is
    // held too.
    const swing = Math.max(...c.rows.flatMap((row) => row.sums.map((s) => Math.abs(s / row.vol - 1))));
    console.log(`  ${c.name}: ${v.lines.map((l) => l.replace(' of the solid', '')).join(', ')}`);
    check(`volume, coarse: ${c.name}, the same ${100 * VOLUME}%, and ${100 * PLACE}% wherever it stands on the grid`,
      c.rows.length === COARSE_SIZES.length && v.worst < VOLUME && swing < PLACE,
      `off by ${(100 * v.worst).toFixed(2)}% at worst, ${(100 * swing).toFixed(2)}% at one place`);
  }

  const ball = out.res.find((c) => c.r === 0.8), cake = out.res.find((c) => c.r === 9.6);
  const deep = midTexel(0.8, RHO, 0.5);
  check("shape: a ball's middle is its own depth there, averaged over the texel", Math.abs(ball.mid - deep) < 0.01,
    `${ball.mid.toFixed(4)} against ${deep.toFixed(4)} (its share ${ball.share.toFixed(4)}, its deepest point ${(1.5 * ball.share).toFixed(4)})`);
  check('shape: a pancake fills the column in its middle', Math.abs(cake.mid - 1) < 0.005, cake.mid.toFixed(4));

  const bare = readVolumes(out.bare);
  console.log(`  packed as the whole column, in this layer's half-gap of ${LAYER_RHO.toFixed(3)} cells: ${bare.lines.map((l) => l.replace(/ of the solid.*/, '')).join(', ')}`);
  check(`a pocket packed as the whole column is laid as the one its radius makes in the gap, the same ${100 * VOLUME}%`,
    out.bare.length === bareSizes.length && bare.worst < VOLUME, `off by ${(100 * bare.worst).toFixed(2)}% at worst`);
  // A flat disc of the right share would pass the volume at most sizes, so its middles are read too.
  const [bareBall, bareCake] = [out.bare[0], out.bare[out.bare.length - 1]];
  const bareDeep = midTexel(bareBall.r, LAYER_RHO, 0.5);
  check('and its shape: a small one deep in its middle as a ball, a wide one the whole column',
    Math.abs(bareBall.mid - bareDeep) < 0.01 && Math.abs(bareCake.mid - 1) < 0.005,
    `${bareBall.mid.toFixed(4)} against ${bareDeep.toFixed(4)} (its share ${bareBall.share.toFixed(4)}), ${bareCake.mid.toFixed(4)}`);

  await shut();
  opened = await openLab({ plugins: [SOFT_RIM], tag: 'softrim' });
  const { whole } = await readIn(opened.page, true);
  const wholeMean = whole.sums.reduce((a, b) => a + b, 0) / whole.sums.length / (Math.PI * 9.6 * 9.6);
  check(`the control: with the old soft rim put back it reads that rim, ${SOFT_DISC} of its area`,
    Math.abs(wholeMean - SOFT_DISC) < 0.01 && Math.abs(whole.mid - 1) < 0.005, `${wholeMean.toFixed(4)}, middle ${whole.mid.toFixed(4)}`);
  check('the control: no pockets, no air', out.empty < 1e-6, `the field sums to ${out.empty.toExponential(1)}`);
} catch (e) {
  console.log(` FAIL the lab ran — ${e.message.slice(0, 300)}`);
  failed = true;
} finally {
  await shut();
}
failed ||= checks.some((c) => !c.ok) || checks.length !== EXPECTED;
console.log(failed ? `\n${checks.filter((c) => !c.ok).length} of ${checks.length} failed${checks.length < EXPECTED ? ', and the lab stopped before the rest' : ''}` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);
