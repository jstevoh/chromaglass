/**
 * The rim of a small bubble shows the dye round it, not confetti (PLAN 38h-16db).
 *
 *   npm run bubblewindow
 *
 * What was reported (the owner, 2026-12-27, watching two films of bubbles): "I saw
 * some pixelation a bit". Filmed again on a real GPU, every bubble narrower than the gap in
 * Oil & Water wore a ring about four pixels wide in which each pixel had a color
 * of its own, unrelated to the one beside it. Changing one input at a time on the same frame
 * found where: the ball's view of the liquid beneath it (ballSeen, lib/bubbleOptics.ts) sent the
 * outer quarter of the ball to dye 7 to hundreds of radii away, so two pixels
 * side by side read the dish cells apart.
 *
 * The dye here is perfectly smooth, wide stripes of two dyes, so any
 * jump round a ball's rim is the ball's own doing. Four balls sit in water and
 * four in oil, whose index took the old formula through infinity.
 *
 *   1. By number: no line lands further out than the last one that gets out of the dish, and
 *      that one is found here from Snell's law alone, by halving, not from the closed form
 *      the shader uses.
 *   2. By picture: round a circle at 0.75 and at 0.85 of each ball's radius the color
 *      changes from one pixel to the next by no more than smooth dye can. How much that is comes from
 *      the same plate with no bubble on it: at that landing, one pixel along the rim is so many
 *      pixels along the dye (the ball squeezes its view), and the bare plate says how much
 *      that many pixels change. TIMES is the margin over it: the ball's own shading adds
 *      to the dye's (measured 0.96 to 1.2 of the bare change; 3.5 to 10 before the fix).
 *   3. The drawing before this fix is drawn again here and has to fail 2 on every ball.
 *   4. Inside the last free line nothing changed: the window's bytes are the same in both.
 */
import { openLab } from './lab.mjs';
import * as esbuild from 'esbuild';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const bundle = await esbuild.build({ entryPoints: ['src/lib/bubbleOptics.ts'], bundle: true, write: false, format: 'esm', platform: 'neutral' });
const B = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

/** The most a rim may jump, in the bare dye's own change over the same stretch. */
const TIMES = 1.7;
/** The balls' radii in mm, all narrower than the gap, and where round each the rim is read, in radii. */
const BALLS = [0.45, 0.6, 0.75, 0.95], RINGS = [0.75, 0.85];
const LIQUIDS = [{ name: 'water', oil: 0, n: B.N_WATER_RGB[1] }, { name: 'oil', oil: 1, n: B.N_OIL_RGB[1] }];
/** The half gap where the balls sit, mm: the dish is 2 mm deep and its middle, curved, 3 (38h-16c). */
const HALF = 1.5;

/** The last line that leaves the dish, by halving on Snell's law, and where it lands in radii. */
const lastFree = (n, ball) => {
  const turn = (s) => 2 * (Math.asin(n * s) - Math.asin(s));
  let lo = 0, hi = 1 / n;
  for (let i = 0; i < 60; i++) { const s = (lo + hi) / 2; if (n * Math.sin(Math.min(turn(s), Math.PI / 2)) < 1) lo = s; else hi = s; }
  const e = Math.min(2 * Math.asin(n * lo) - Math.asin(lo), Math.PI / 2), d = turn(lo);
  // Out of the ball at e, then half way down what lies under it at the bend's slope.
  return { s: lo, lands: Math.sin(e) + (0.5 * (2 / ball - 1 - Math.cos(e)) * Math.sin(d)) / Math.cos(d) };
};
{
  let worst = 0, off = 0;
  for (let oil = 0; oil <= 1.0001; oil += 0.05) for (const ball of [0.3, 0.5, 0.7, 0.95]) {
    const n = B.N_WATER_RGB[1] + oil * (B.N_OIL_RGB[1] - B.N_WATER_RGB[1]), last = lastFree(n, ball);
    for (let i = 0; i <= 200; i++) worst = Math.max(worst, B.ballSeen(i / 200, n, ball) / last.lands);
    off = Math.max(off, Math.abs(B.ballSeen(1, n, ball) / last.lands - 1));
  }
  check('no line lands past the last one that leaves the dish, from water to oil', worst < 1.001 && off < 1e-3,
    `the furthest is ${worst.toFixed(4)} of it, and the rim is held there to ${off.toExponential(1)}`);
}

const draw = async (how) => {
  const { page, close } = await openLab();
  const got = await page.evaluate(async ({ how, BALLS, RINGS, LIQUIDS, LANDS }) => {
    const N = 384, SIZE = 384, DISH = 200, PX = 14.4; // Pixels to a mm, what the film of 2026-12-27 had.
    const NOW = 'let ss = clamp(s, 0.0, sin(flat) / sqrt(n * n - 2.0 * n * cos(flat) + 1.0));';
    let cut = 0;
    const compile = GPUDevice.prototype.createShaderModule;
    GPUDevice.prototype.createShaderModule = function (d) {
      if (how === 'now' || !d.code.includes(NOW)) return compile.call(this, d);
      cut += 1;
      return compile.call(this, { ...d, code: d.code.replace(NOW, 'let ss = clamp(s, 0.0, (1.0 - 1e-4) / n);') });
    };
    const look = lab.look('oil-and-water'), s = { ...look.settings, rotationSpeed: 0, bubbleGlow: 0.5, bubbleTint: 0.7 };
    const DT = s.globalSpeed * 0.2, over = { thinGap: 1, dt: DT, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
      platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
    const [A, Z] = look.dyes.map((c) => [c.r, c.g, c.b].map((v) => -Math.log(Math.max(0.02, v))));
    const at = [[-3, -3], [3, -3], [-3, 3], [3, 3]];
    const out = [];
    for (const { oil } of LIQUIDS) {
      await lab.create(N, N);
      const dye = new Array(N * N * 4).fill(0);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = (i + 0.5) / N, y = (j + 0.5) / N, k = 4 * (i + j * N);
        if (Math.hypot(x - 0.5, y - 0.5) > 0.45) continue;
        const w = 0.5 + 0.5 * Math.sin(((x + 0.4 * y) * DISH * 2 * Math.PI) / 4.7);
        for (let c = 0; c < 3; c++) dye[k + c] = 0.6 * (A[c] * w + Z[c] * (1 - w));
        dye[k + 3] = 0.6;
      }
      if (oil) { lab.solver().addMix(0.5, 0.5, 0.9, { oil }); lab.addOilDye(dye); } else lab.addDye(dye);
      lab.flush(DT); await lab.step(4, over, true);
      const shot = async () => new Uint8ClampedArray(await lab.render(SIZE, s,
        { zoom: (PX * DISH) / SIZE / 1.5, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8, keepPlate: true }));
      const bare = await shot();
      for (let k = 1; k <= 4; k++) {
        lab.solver().setBubbles(new Float32Array(at.flatMap(([x, y], i) => [0.5 + x / DISH, 0.5 + y / DISH, ((BALLS[i] / DISH) * k) / 4, 1])), 4, new Float32Array(at.flatMap(() => [0, 0, 1.3, 0.5])));
        await lab.step(1, { ...over, bubbleClear: 1 });
      }
      const p = await shot();
      const rgb = (q, x, y) => { const k = 4 * (Math.floor(x) + SIZE * Math.floor(y)); return [q[k], q[k + 1], q[k + 2]]; };
      const apart = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3;
      /** The mean change from one pixel to the next round a circle of `r` px, of picture `q` read at `R` px on the same bearing. */
      const round = (q, cx, cy, r, R) => {
        const n = Math.round(2 * Math.PI * r); let sum = 0, prev = null;
        for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * Math.PI, v = rgb(q, cx + R * Math.cos(t), cy + R * Math.sin(t)); if (prev) sum += apart(v, prev); prev = v; }
        return sum / n;
      };
      const balls = BALLS.map((mm, i) => {
        const cx = SIZE / 2 + at[i][0] * PX, cy = SIZE / 2 - at[i][1] * PX, r = mm * PX, lands = LANDS[oil][i];
        // The window, inside the last free line (0.5 of the radius is inside it in either liquid).
        let hash = 2166136261, seen = 0, dark = 0;
        for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
          if (d < 0.5) { for (const v of rgb(p, x, y)) hash = Math.imul(hash ^ v, 16777619) >>> 0; seen += 1; dark += apart(rgb(p, x, y), rgb(bare, x, y)); }
        }
        return { hash, seen, drawn: dark / seen, rim: RINGS.map((f) => round(p, cx, cy, r * f, r * f)), dye: RINGS.map((f) => round(bare, cx, cy, r * f, r * lands)) };
      });
      out.push(balls);
    }
    return { out, cut };
  }, { how, BALLS, RINGS, LIQUIDS, LANDS: LIQUIDS.map((l) => BALLS.map((mm) => lastFree(l.n, mm / HALF).lands)) });
  await close();
  return got;
};

const [now, was] = await Promise.all([draw('now'), draw('before')]);
const f = (v) => v.toFixed(1);
for (const [k, l] of LIQUIDS.entries()) for (const [i, mm] of BALLS.entries()) {
  const g = now.out[k][i], o = was.out[k][i], most = g.dye.map((d) => TIMES * d);
  check(`a ball ${mm} mm in radius in ${l.name} has a smooth rim`, g.drawn > 10 && g.rim.every((v, j) => v <= most[j]),
    `${g.rim.map((v, j) => `${f(v)} levels a pixel at ${RINGS[j]} of the radius (at most ${f(most[j])})`).join(', ')}`);
  check('  and the drawing before did not', was.cut > 0 && o.rim.some((v, j) => v > most[j]), o.rim.map(f).join(' and '));
  check('  and its window is the same to the byte', was.cut > 0 && g.seen > 20 && g.hash === o.hash, `${g.seen} pixels`);
}
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
