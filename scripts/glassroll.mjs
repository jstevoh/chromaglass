#!/usr/bin/env node
/**
 * `npm run glassroll`: a hand that rolls the clock glass moves the liquid for
 * good, and one that presses it straight down does not (PLAN 38w-36,
 * lib/glassRoll.ts).
 *
 * What was reported: Lava Pop with the band moved at 0.66 % of the picture's
 * width a second once the whole picture's movement was taken out, against
 * 1.96 to 8.02 at real shows, and two thirds of what moved was the whole
 * picture. Six other hands on the look changed that by a twentieth.
 *
 * What it is: the kick pressed the whole glass straight down and let it
 * straight up. In a film with no inertia that undoes itself (Purcell's scallop
 * theorem) and what is left of it is a zoom. This holds both halves of that on
 * the app's own GlassPress, with a flow model of its own: the gap the glass
 * lays each step goes into the thin film's equation, ∇·(h³∇p) = 12μ ∂h/∂t with
 * nothing holding the liquid at the rim, and tracers ride the flow that comes
 * out. The liquid's thickness cancels (it sets the pressure and not where the
 * liquid goes), so there is no constant here to tune.
 *
 * The tracers are read as `npm run watch` reads a film (reelreader's
 * watchphysics): where each has gone after a second, less the best affine fit
 * of all of them, is the liquid's own motion, and the fit's share is the whole
 * picture's. The model says 0.4 %/s and 0.6 to 0.7 whole for the straight
 * press; the film of the app read 0.66 and 0.66.
 *
 * Asked:
 *   1. straight down, the glass is the old one: with Glass Roll at 0 every
 *      cell laid equals what a press without the argument lays, bit for bit
 *   2. straight down, one kick puts the liquid back: a tracer ends within
 *      BACK of the furthest it went, and rolled it does not
 *   3. the straight press zooms: own motion under OWN_STRAIGHT and at least
 *      half of what moves the whole picture (the control: the read can see it)
 *   4. rolled, the liquid's own motion is OWN_TIMES that or more, and under
 *      WHOLE of what moves is the whole picture
 *   5. the dial runs smoothly: more roll, more own motion, at every quarter
 *   6. the glass comes up when the kicks stop, all of it, and what it laid
 *      down it laid back (the sum of the gap it changed is nothing)
 *   7. it never closes the film past what one kick does alone
 *   8. it goes home: after two turns there and back a drop is within HOME of
 *      the picture's width of where it was. A hand that only ever went one way
 *      round read 10% by twelve seconds and 25% by thirty-six
 *   9. a forgotten hand is a new hand: a glass that took five rolled kicks and
 *      was then forgotten lays, over the next eight, what a new glass lays, bit
 *      for bit. A song render forgets the glass when it begins, and the hand
 *      kept its place round the dish and its count towards the turn, so the
 *      second render of one song and one seed pressed somewhere else from its
 *      first kick on: 232 of 240 frames differed on the Mac (PLAN 19ak-30j)
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'glassroll', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { GlassPress, glassDepth } from './src/lib/glassPress.ts'; export { kickDepth, KICK_RADII } from './src/lib/squish.ts'; export { plateRest } from './src/lib/sheet.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const { GlassPress, glassDepth, kickDepth, KICK_RADII, plateRest } = await import(pathToFileURL(out).href);

const BACK = 0.1, OWN_STRAIGHT = 0.8, OWN_TIMES = 3, WHOLE = 0.4, HOME = 8;
/** The dish's grid, a step, the band's beat (122 bpm), Lava Pop's Plate Shape, and the half of the picture a 16:9 screen shows of the dish. */
const N = 80, DT = 1 / 60, BEAT = 60 / 122, CURVE = 0.2, HW = 0.3333, HH = 0.1735;
const RADII = KICK_RADII.map((r) => r * N / 128);
const DEPTH = glassDepth(kickDepth(1, 0.8, 1), 3);
const inDish = new Uint8Array(N * N);
const rest = new Float64Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  inDish[i + j * N] = Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) < 0.49 ? 1 : 0;
  rest[i + j * N] = plateRest((i + 0.5) / N, (j + 0.5) / N, CURVE);
}

/** The film's flow for a gap `h` changing at `hd`: conjugate gradients on ∇·(h³∇p) = ∂h/∂t, p nothing at the rim; the film's mean velocity at each cell. */
const p = new Float64Array(N * N);
function flow(h, hd) {
  const n = N * N, m = h.map((x) => x ** 3), fx = new Float64Array(n), fy = new Float64Array(n), dg = new Float64Array(n);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = i + j * N;
    if (i < N - 1) { const f = 2 / (1 / m[k] + 1 / m[k + 1]); fx[k] = f; dg[k] += f; dg[k + 1] += f; }
    if (j < N - 1) { const f = 2 / (1 / m[k] + 1 / m[k + N]); fy[k] = f; dg[k] += f; dg[k + N] += f; }
  }
  const apply = (a, o) => { for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = i + j * N; o[k] = inDish[k] ? dg[k] * a[k] - fx[k] * a[k + 1] - fx[k - 1] * a[k - 1] - fy[k] * a[k + N] - fy[k - N] * a[k - N] : 0; } };
  const r = new Float64Array(n), d = new Float64Array(n), q = new Float64Array(n);
  apply(p, q);
  let b2 = 0, rz = 0;
  for (let k = 0; k < n; k++) if (inDish[k]) { const b = -hd[k] / (N * N); b2 += b * b; r[k] = b - q[k]; d[k] = r[k] / dg[k]; rz += r[k] * d[k]; }
  if (!(b2 > 0)) { p.fill(0); return [new Float64Array(n), new Float64Array(n)]; }
  for (let it = 0; it < 500; it++) {
    apply(d, q);
    let dq = 0; for (let k = 0; k < n; k++) dq += d[k] * q[k];
    if (!(dq > 0)) break;
    const a = rz / dq; let rr = 0, next = 0;
    for (let k = 0; k < n; k++) { p[k] += a * d[k]; r[k] -= a * q[k]; rr += r[k] * r[k]; next += dg[k] ? r[k] * r[k] / dg[k] : 0; }
    if (rr < 1e-8 * b2) break;
    const be = next / rz; rz = next;
    for (let k = 0; k < n; k++) d[k] = (dg[k] ? r[k] / dg[k] : 0) + be * d[k];
  }
  const u = new Float64Array(n), v = new Float64Array(n);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = i + j * N;
    if (!inDish[k]) continue;
    u[k] = -(fx[k] * (p[k + 1] - p[k]) + fx[k - 1] * (p[k] - p[k - 1])) * N / 2 / h[k];
    v[k] = -(fy[k] * (p[k + N] - p[k]) + fy[k - N] * (p[k] - p[k - N])) * N / 2 / h[k];
  }
  return [u, v];
}
const at = (a, x, y) => { const X = x * N - 0.5, Y = y * N - 0.5, i = Math.max(0, Math.min(N - 2, Math.floor(X))), j = Math.max(0, Math.min(N - 2, Math.floor(Y))), s = X - i, t = Y - j, k = i + j * N; return (1 - t) * ((1 - s) * a[k] + s * a[k + 1]) + t * ((1 - s) * a[k + N] + s * a[k + N + 1]); };

/** Where the kicks land: the app's own spread about the middle, from a fixed seed. */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const SPOTS = Array.from({ length: 60 }, () => [0.5 + (rnd() - 0.5) * 30 / 128, 0.5 + (rnd() - 0.5) * 30 / 128]);
/** The flow of every step under `kicks` kicks at Glass Roll `roll`, for `secs` seconds. */
function played(roll, secs, kicks = Infinity) {
  const g = new GlassPress(), U = [], lay = new Float32Array(N * N), flows = secs > 0;
  let h = Float64Array.from(rest), next = 0, thin = 1;
  p.fill(0);
  for (let s = 0; s < Math.round(secs / DT); s++) {
    if (next < kicks && s * DT >= next * BEAT) { const [x, y] = SPOTS[next % SPOTS.length]; g.press(N, Math.round(x * N), Math.round(y * N), RADII, DEPTH, undefined, roll); next++; }
    lay.fill(0); g.step(N, DT, 0, lay, CURVE);
    const h2 = h.map((v, k) => v + lay[k]);
    if (flows) U.push(flow(h.map((v, k) => (v + h2[k]) / 2), h2.map((v, k) => (v - h[k]) / DT)));
    h = h2;
    for (let k = 0; k < N * N; k++) if (h[k] / rest[k] < thin) thin = h[k] / rest[k];
  }
  return { U, h, g, thin };
}
function ride(U, from, to, x, y, each) {
  for (let k = from; k < to; k++) { const [u, v] = U[k], xm = x + at(u, x, y) * DT / 2, ym = y + at(v, x, y) * DT / 2; x += at(u, xm, ym) * DT; y += at(v, xm, ym) * DT; each?.(x, y); }
  return [x, y];
}
/** What is left of `t` over the places (x, y) once the best plane is taken out. */
function lessPlane(x, y, t) {
  const n = x.length, mean = (a) => a.reduce((s, v) => s + v, 0) / n, mx = mean(x), my = mean(y), mt = mean(t);
  let xx = 0, yy = 0, xy = 0, xt = 0, yt = 0;
  for (let i = 0; i < n; i++) { const X = x[i] - mx, Y = y[i] - my, T = t[i] - mt; xx += X * X; yy += Y * Y; xy += X * Y; xt += X * T; yt += Y * T; }
  const D = xx * yy - xy * xy, b = (xt * yy - yt * xy) / D, c = (yt * xx - xt * xy) / D;
  return t.map((v, i) => v - mt - b * (x[i] - mx) - c * (y[i] - my));
}
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** Own motion (% of the picture's width a second) and the whole picture's share, over one-second pairs in the picture. */
function read(U) {
  const own = [], whole = [], SEC = Math.round(1 / DT);
  for (let s = SEC; s + SEC < U.length; s += 12) {
    const x = [], y = [], dx = [], dy = [];
    for (let b = 0; b < 9; b++) for (let a = 0; a < 16; a++) {
      const X = 0.5 + HW * 0.95 * (2 * a / 15 - 1), Y = 0.5 + HH * 0.95 * (2 * b / 8 - 1), [ex, ey] = ride(U, s, s + SEC, X, Y);
      x.push(X); y.push(Y); dx.push((ex - X) / (2 * HW) * 100); dy.push((ey - Y) / (2 * HW) * 100);
    }
    const rx = lessPlane(x, y, dx), ry = lessPlane(x, y, dy);
    let left = 0, all = 0; for (let i = 0; i < x.length; i++) { left += rx[i] ** 2 + ry[i] ** 2; all += dx[i] ** 2 + dy[i] ** 2; }
    own.push(Math.sqrt(left / x.length)); whole.push(1 - left / all);
  }
  return { own: median(own), whole: median(whole) };
}

let bad = 0;
const check = (name, ok, detail) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); };

{ // 1
  const a = new GlassPress(), b = new GlassPress(), A = new Float32Array(N * N), B = new Float32Array(N * N); let differ = 0, laid = 0;
  for (let s = 0; s < 240; s++) {
    if (s % 29 === 0) { const [x, y] = SPOTS[s / 29]; a.press(N, Math.round(x * N), Math.round(y * N), RADII, DEPTH); b.press(N, Math.round(x * N), Math.round(y * N), RADII, DEPTH, undefined, 0); }
    a.step(N, DT, 0, A, CURVE); b.step(N, DT, 0, B, CURVE);
    for (let k = 0; k < N * N; k++) { if (A[k] !== B[k]) differ++; if (A[k] !== 0) laid++; }
  }
  check('1. at 0 the press is the old one, bit for bit', differ === 0 && laid > 1000, `${differ} cells differ over 240 steps (${laid} laid)`);
}
{ // 2: one kick, down and up; a second and a half after it, where are they against how far they went?
  const back = (roll, secs) => {
    const { U } = played(roll, secs, 2); let ratio = [];
    for (let a = 0; a < 12; a++) { const x = 0.5 + 0.2 * Math.cos(a * 0.5236 + 0.2), y = 0.5 + 0.12 * Math.sin(a * 0.5236 + 0.2); let far = 0; const [ex, ey] = ride(U, 0, U.length, x, y, (X, Y) => { far = Math.max(far, Math.hypot(X - x, Y - y)); }); ratio.push(Math.hypot(ex - x, ey - y) / far); }
    return median(ratio);
  };
  const one = (() => { const { U } = played(0, 1, 1); const q = []; for (let a = 0; a < 12; a++) { const x = 0.5 + 0.2 * Math.cos(a * 0.5236 + 0.2), y = 0.5 + 0.12 * Math.sin(a * 0.5236 + 0.2); let far = 0; const [ex, ey] = ride(U, 0, U.length, x, y, (X, Y) => { far = Math.max(far, Math.hypot(X - x, Y - y)); }); q.push(Math.hypot(ex - x, ey - y) / far); } return median(q); })();
  const rolled = back(1, 3.5);
  check('2. pressed straight, the liquid goes back where it was; rolled, it does not', one < BACK && rolled > 2 * BACK, `${(100 * one).toFixed(1)}% of its furthest away after a straight kick (under ${100 * BACK}%), ${(100 * rolled).toFixed(1)}% after two rolled ones (over ${200 * BACK}%)`);
}
const dial = [0, 0.25, 0.5, 0.75, 1].map((roll) => { const run = played(roll, 6), r = read(run.U); console.log(`     Glass Roll ${roll}: own ${r.own.toFixed(2)} %/s, whole ${r.whole.toFixed(2)}, the film at its thinnest ${run.thin.toFixed(2)} of rest`); return { roll, ...r, thin: run.thin }; });
const [straight] = dial, full = dial.at(-1);
check('3. the straight press zooms the picture (the control)', straight.own < OWN_STRAIGHT && straight.whole >= 0.5, `own ${straight.own.toFixed(2)} %/s (under ${OWN_STRAIGHT}), whole ${straight.whole.toFixed(2)} (at least 0.5)`);
check('4. rolled, the liquid moves past itself', full.own >= OWN_TIMES * straight.own && full.whole <= WHOLE, `own ${full.own.toFixed(2)} %/s, ${(full.own / straight.own).toFixed(1)} times the straight press's (at least ${OWN_TIMES}), whole ${full.whole.toFixed(2)} (at most ${WHOLE})`);
check('5. the dial runs smoothly up', dial.every((d, i) => i === 0 || d.own > dial[i - 1].own), dial.map((d) => d.own.toFixed(2)).join(' < '));
{ // 6
  const { h, g } = played(1, 5.5, 4); let off = 0; for (let k = 0; k < N * N; k++) off = Math.max(off, Math.abs(h[k] - rest[k]) / rest[k]);
  check('6. the glass comes up when the kicks stop', !g.live && off < 1e-3 && g.closed > 0 && Math.abs(g.laid) < 1e-4 * g.closed, `${g.live ? 'still down' : 'up'} four seconds after the last of 4 kicks, the gap within ${(100 * off).toFixed(3)}% of rest, ${g.closed.toFixed(3)} closed and ${g.opened.toFixed(3)} opened`);
}
{ // 7
  const alone = 1 - DEPTH / plateRest(0.5, 0.5, 0) * 1.02;
  check('7. no thinner than one kick closes it', full.thin >= Math.min(alone, straight.thin) - 0.05, `${full.thin.toFixed(2)} of rest against ${straight.thin.toFixed(2)} for the straight press`);
}
{ // 8: thirty-two kicks, eight each way twice; where the drops are at the end, and how far they had gone by a turn
  const { U } = played(1, 32 * BEAT), gone = (T) => { let q = 0, c = 0; for (let b = 0; b < 8; b++) for (let a = 0; a < 14; a++) { const x = 0.5 + HW * (2 * a / 13 - 1), y = 0.5 + HH * (2 * b / 7 - 1), [ex, ey] = ride(U, 0, T, x, y); q += Math.hypot(ex - x, ey - y) ** 2; c++; } return 100 * Math.sqrt(q / c) / (2 * HW); };
  const home = gone(U.length), out = Math.max(...[2, 4, 6, 8].map((k) => gone(Math.round(k * BEAT / DT))));
  check('8. it rolls there and back, and the drops come home', home < HOME && out > 0.5, `${home.toFixed(1)}% of the picture's width from where they were after 32 kicks (under ${HOME}%), ${out.toFixed(1)}% on the way out`);
}
{ // 9: a hand that has played and been forgotten against a new one, over the same eight kicks
  const used = new GlassPress(), fresh = new GlassPress(), A = new Float32Array(N * N), B = new Float32Array(N * N);
  const kick = (g, k) => { const [x, y] = SPOTS[k % SPOTS.length]; g.press(N, Math.round(x * N), Math.round(y * N), RADII, DEPTH, undefined, 1); };
  for (let s = 0, next = 0; s < Math.round(5 * BEAT / DT); s++) { if (s * DT >= next * BEAT) kick(used, next++); used.step(N, DT, 0, A, CURVE); }
  used.forget(); A.fill(0);
  let differ = 0, laid = 0, first = -1, far = 0;
  for (let s = 0, next = 0; s < Math.round(8 * BEAT / DT); s++) {
    if (s * DT >= next * BEAT) { kick(used, next); kick(fresh, next); next++; }
    used.step(N, DT, 0, A, CURVE); fresh.step(N, DT, 0, B, CURVE);
    far = Math.max(far, Math.hypot(used.roll.x - fresh.roll.x, used.roll.y - fresh.roll.y));
    for (let k = 0; k < N * N; k++) { if (A[k] !== B[k]) { differ++; if (first < 0) first = s; } if (B[k] !== 0) laid++; }
  }
  check('9. a forgotten hand is a new hand', differ === 0 && laid > 1000, `${differ} cells differ over 8 kicks after 5 kicks and a forget (${laid} laid)${first < 0 ? '' : `, the first at step ${first}`}; the two hands at most ${(100 * far).toFixed(2)}% of the dish apart`);
}
console.log(bad ? `\n${bad} failed` : '\nall 9 ok');
process.exit(bad ? 1 : 0);
