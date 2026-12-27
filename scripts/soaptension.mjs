#!/usr/bin/env node
// What holds a soap film up, and the check for the step that models it (PLAN 53-20c, the 32j half:
// "the Marangoni flow stepped semi-implicitly"; docs/plan/32-soap-film.md 32j).
//
// What a real film does. A vertical soap film a micron thick weighs something, and nothing under it
// carries that weight: the liquid between its two faces is too thin to hold a pressure difference
// over its height. What carries it is the soap. The film sags a little, which stretches its top and
// crowds its bottom, so the surfactant on its faces ends up sparser at the top than at the bottom,
// and a face with less surfactant pulls harder. That difference in pull between the top and the
// bottom of any piece of film is exactly the weight of the film between them (Mysels, Shinoda and
// Frankel 1959; Couder, Chomaz and Rabaud 1989 write the same balance for the film as a 2D fluid).
// It sets up at the speed of an elastic wave, a small fraction of a second, and from then on the
// film can only move in ways that leave its area alone: thick patches sink, thin ones rise, and
// that slow sorting is the drainage `npm run soapdrain` reads.
//
// What main does today. `stepSoapFilm` (src/lib/soapFilm.ts) skips the surfactant (its shortcut
// (e)): it takes the answer of that balance for granted, says the flow has no divergence at all,
// and finds the one pressure-like field that makes it so with a Poisson solve. That is the limit of
// an infinitely stiff film. It is a good limit, and it is why the film cannot yet stretch, cannot
// be poked (a drop of something that lowers the tension has nothing to lower), and has no tension
// field for the film's light or the plate's surfactant to read. The plan left it out for one
// reason: carried the obvious way it is stiff. The surfactant evens out with a diffusivity
// E / zeta (0.027 m^2/s for a real film here), so a step that takes it explicitly must stay under
// dx^2 / (4 D), about 9 microseconds on this grid, against the 50 ms the film is stepped at.
//
// The contract this check holds a build to. Only two names, so a build is free in everything else:
//
//   film.gamma: Float64Array, nx * ny   the surfactant on the film's faces per cell, as a share of
//                                       its resting amount: 1 everywhere on a new film.
//   stepSoapFilm(film, dt, { elasticity: E, ... })
//                                       E is the film's Gibbs elasticity in N/m, both faces
//                                       together: the tension is T = T0 - E * (gamma - 1). Absent
//                                       or 0 is today's path, to the bit.
//
// With an elasticity the film moves by the force on it, zeta * u = -E * grad(gamma) + rho * g * h
// (down), the full weight and no mean taken off, since the tension now carries it; and the same
// face velocities carry both the surfactant and the liquid, d(gamma)/dt + div(gamma u) = 0 and
// dh/dt + div(h u) = 0. That last part is the physics and not a detail: a piece of film keeps its
// liquid and its soap, so where it is stretched it is thinner by the same share (h / gamma rides
// with the film).
//
// The lines, on the grid `npm run soapdrain` uses (32 x 64 cells of 1 mm, 800 nm, zeta 1.5):
//
//   [hang]  A quiet, even film with a real elasticity (0.04 N/m), 2 s. The pull across it,
//           E * (gamma of the bottom row - gamma of the top row), is the film's weight per width,
//           rho * g * sum over the rows of h * dx (4.94e-4 N/m), within 3%; and it hangs: no face
//           moves faster than 1% of the speed the bare weight would give it (5.2 mm/s). Then a soft
//           film (0.005 N/m), where the stretch is big enough to see: the balance has a closed
//           form, gamma grows down the film as exp(rho g h0 y / E), so the top row ends 0.906 as
//           thick as the bottom row (within 1%), and h / (h0 * gamma) stays 1 in every cell
//           (within 1%).
//   [stiff] The real film with soapdrain's uneven start, 30 s at the film's own 50 ms step, 5000
//           times past the explicit limit. Every cell stays finite, gamma stays between 0.9 and
//           1.1, the liquid and the surfactant are both kept to 1e-9, and the rows end where a run
//           at a quarter of the step puts them, within 0.001 of h0 (the rows move 0.015 of h0 in
//           that time, so this is a fifteenth of what the run does).
//   [limit] Today's path is the stiff end of this one. With the stretch taken out (h / gamma) the
//           real film's rows end within 0.002 of h0 of today's; and the plain distance between the
//           two, which is the stretch itself, falls at least 5 times when the film is made 10
//           times stiffer (in proportion it falls 10).
//   [poke]  The three lines above all read the film at rest in its balance, and a balance can be
//           painted: the check's one skeptic pass kept today's Poisson solve, wrote the
//           hydrostatic gamma beside it every step and passed all three. So this line reads the
//           surfactant moving. A quiet film is poked: its gamma is laid 2% high down one side and
//           2% low down the other (one half cosine across the film, the slowest mode the side
//           walls allow). The pull runs from the sparse side to the crowded one, the film is
//           dragged that way, and the unevenness dies as exp(-(E / zeta) k^2 t), k = pi / width:
//           after 30 ms (60 steps of 0.5 ms) 0.381 of it is left at 0.005 N/m and 0.145 at
//           0.01 N/m, each within 0.03, with the weight on and with it off (a pull moves a film
//           that has no weight too). And the liquid goes with it: the thickness, even at the
//           start, gains the same pattern the gamma lost (its share of the poke reads the gamma's
//           less 1, within 0.03). A painted gamma reads 0 left and a gamma that never moves reads
//           1; a film whose liquid stays put reads 0 for the thickness.
//   [plate] The plate does not step a film at 50 ms: a slow frame hands it up to 0.25 s at once
//           (PLAN 53-20e). At 0.4 N/m that is a solve whose one mode with no gradient, the film's
//           mean, the sweeps cannot find: it ran out of sweeps, the leftover went into the next
//           step's start, and the stretch of a 48 cell film grew from 9e-4 to 2e-2 in six steps
//           and kept doubling. The film's weight stretches it by rho g h0 H / (2 E) at most, 6e-4
//           here, so ten such steps on an uneven film must leave every gamma within 5e-3 of 1 and
//           the surfactant kept. This is not one of the owed lines: it holds a fault that was
//           found and mended while the plate's copy was being written.
//
// The controls, which run on main and stay:
//
//   C1. Today's path is the film that cannot stretch: its face velocities have no divergence
//       (1e-3 of the fastest face, as its own comment promises), and it does sort the uneven film
//       (the rows move at least 0.005 of h0 in 30 s), so `limit` compares two films that went
//       somewhere.
//   C2. Today's path holds a quiet film dead still, and an elasticity of 0 is today's path to the
//       bit: the build must leave the film every look draws today alone.
//   C3. The readers on made answers: a made gamma that carries the weight exactly passes `hang`'s
//       reader, half of it fails, the right gamma on a film still moving fails; a made film
//       stretched by its gamma passes the stretch reader and an even one fails.
//   C4. Today's path gives the same rows at a quarter of the step, to the same 0.001 of h0 `stiff`
//       asks of the new one, so that bar is one a sound step meets.
//   C5. The poke's reader on made answers: a film relaxed by the law passes, and it fails a gamma
//       painted flat, a gamma that never moved, and a gamma that relaxed while the liquid stayed.
//
// Absent today: the film has no `gamma` at all, neither when it is made nor after a step taken
// with an elasticity, which is what all four owed lines print. The moment a film has that name the
// feature counts as begun: a gamma of the wrong type or length (a Float32Array, one made only on
// the first elastic step) fails every line by name, owed or not, and a line that misses is a FAIL.
// The skeptic's half-built film printed `owed` for ever before this was read that way.
//
// What this does not hold, and who does: the black film and the border (`npm run soapdrain`, `npm
// run regen`: both must stay green, with no elasticity they run today's path), the GPU copy of the
// step (`npm run soapplate` pins it to this model; the port and its dial are their own item, see
// docs/plan/needs/53-20c-soaptension-plate.md), and how fast the step is. The explicit step fails
// `stiff` by going to NaN; a build that hides 5000 small steps inside one would pass here and
// could never run on the plate, so the brief asks for an implicit solve in words.
//
//   npm run soaptension -- --owed=hang,stiff,limit,poke
//
// Check changes: none of an existing check; this file is new. The PR that builds the step takes
// its ids out of --owed in scripts/checks.json and edits no line, bar or control here.
import { build } from 'esbuild';

const IDS = ['hang', 'stiff', 'limit', 'poke'];
// The film: `npm run soapdrain`'s grid and uneven start, so the two checks read the same film.
const NX = 32, NY = 64, DX = 1e-3, H0 = 800, NOISE = 0.05, SEED = 3, DT = 0.05;
const N = NX * NY;
// Passed to every step in so many words, so the weight this check works out is the one the step
// used whatever its defaults become. They are today's defaults: g 9.81, zeta 1.5.
const G = 9.81, RHO = 1000, ZETA = 1.5;
// Gibbs elasticities, N/m. A real soap film's is some tens of mN/m; the soft one is there to make
// the stretch 10% so it can be read; the stiff one is ten times the real.
const E_REAL = 0.04, E_SOFT = 0.005, E_STIFF = 0.4;
const PLATE_DT = 0.25, PLATE_GAMMA = 5e-3;
const HANG_S = 2, RUN_S = 30, DT_FINE = DT / 4;
// Bars. HANG: pull against weight. REST: the fastest face against the bare weight's speed.
// STRETCH: the soft film's two readings against 1 and against the closed form.
const HANG = 0.03, REST = 0.01, STRETCH = 0.01;
// ROWS: two step sizes' rows, share of h0. KEPT: liquid and surfactant. GAMMA_*: the range a real
// film's surfactant stays in (it reads 0.994 to 1.006).
const ROWS = 1e-3, KEPT = 1e-9, GAMMA_LO = 0.9, GAMMA_HI = 1.1;
// NEAR: unstretched rows against today's. SHRINK: how much the stretch falls at ten times the
// elasticity. MOVED: the least the rows must have moved for any of that to mean something.
const NEAR = 2e-3, SHRINK = 5, MOVED = 5e-3, DIV = 1e-3;
// The poke: its size as a share of the resting gamma, how long it is left and at what step, the
// second elasticity it is read at (twice the soft one, so the rate is seen to go as E), and the
// bar on what is left of it. The references read 0.385 and 0.150 against the law's 0.381 and
// 0.145 (a first order step in time, 60 of them), so 0.03 is six times their miss and a tenth of
// the gap to the nearest wrong build.
const POKE_A = 0.02, POKE_S = 0.03, POKE_DT = 5e-4, E_POKE = 0.01, POKE = 0.03;

const out = 'node_modules/.cache/soaptension.mjs';
await build({ stdin: { contents: `export * from './src/lib/soapFilm.ts';`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
const M = await import(process.cwd() + '/' + out);

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);

const newFilm = (noise) => M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: H0, noise, seed: SEED });
// Absent is read off the film itself, not off the source's words: a new film either carries the
// surfactant field of the contract or it does not. "Does not" means the name is not there at all,
// on a new film and on one that has taken a step with an elasticity: anything else under that name
// is a build that has begun, and is held to the contract.
const probe = newFilm(0);
const probeStepped = newFilm(0);
M.stepSoapFilm(probeStepped, DT, { g: G, zeta: ZETA, elasticity: E_REAL });
const absent = !('gamma' in probe) && !('gamma' in probeStepped);
const hasGamma = probe.gamma instanceof Float64Array && probe.gamma.length === N;
const NONE = 'the film carries no gamma (src/lib/soapFilm.ts shortcut (e)): nothing to read';
const BAD = `the film has a gamma that is not the contract's (a Float64Array of ${N} on a new film): ${Object.prototype.toString.call(probe.gamma)}${probe.gamma?.length !== undefined ? ` of ${probe.gamma.length}` : ''}`;
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

// ---- readers ----
const e = (x) => x.toExponential(2);
const rowMean = (a, j) => { let s = 0; for (let i = 0; i < NX; i++) s += a[j * NX + i]; return s / NX; };
const rows = (a) => Float64Array.from({ length: NY }, (_, j) => rowMean(a, j));
const sum = (a) => { let s = 0; for (const x of a) s += x; return s; };
const fastest = (f) => { let m = 0; for (const x of f.uf) m = Math.max(m, Math.abs(x)); for (const x of f.vf) m = Math.max(m, Math.abs(x)); return m; };
// The largest gap between two films' row means, as a share of h0. NaN anywhere reads as Infinity,
// so a film that blew up is never "close".
const rowGap = (a, b) => {
  const ra = rows(a.h), rb = rows(b.h);
  let m = 0;
  for (let j = 0; j < NY; j++) { const d = Math.abs(ra[j] - rb[j]) / H0; m = Number.isFinite(d) ? Math.max(m, d) : Infinity; }
  return m;
};
// The film's weight per metre of width between the middle of its top row and the middle of its
// bottom row, N/m: rho g h over the 63 faces between rows, h in nm. It is read from the film as it
// stands, so a film that has moved is weighed as it is.
const weightOf = (h) => {
  let w = 0;
  for (let j = 1; j < NY; j++) w += 0.5 * (rowMean(h, j - 1) + rowMean(h, j)) * 1e-9 * DX;
  return RHO * G * w;
};
// The speed the bare weight would give the film with nothing holding it: rho g h0 / zeta.
const FALL = (RHO * G * H0 * 1e-9) / ZETA;
function readHang(f, E) {
  const pull = E * (rowMean(f.gamma, NY - 1) - rowMean(f.gamma, 0));
  const weight = weightOf(f.h);
  const off = Math.abs(pull / weight - 1);
  const rest = fastest(f) / FALL;
  return { ok: off <= HANG && rest <= REST, pull, weight, off, rest };
}
// The soft film's balance in closed form. With h = h0 * gamma the balance E * d(gamma)/dy =
// rho g h0 gamma has gamma growing as exp(a y / H), a = rho g h0 H / E, so between the middles of
// the top and bottom rows the thickness changes by exp(-a (NY - 1) / NY).
const softRatio = (E) => Math.exp((-(RHO * G * H0 * 1e-9 * NY * DX) / E) * ((NY - 1) / NY));
function readStretch(f, E) {
  let worst = 0;
  for (let c = 0; c < N; c++) { const d = Math.abs(f.h[c] / (H0 * f.gamma[c]) - 1); worst = Number.isFinite(d) ? Math.max(worst, d) : Infinity; }
  const ratio = rowMean(f.h, 0) / rowMean(f.h, NY - 1);
  const want = softRatio(E);
  return { ok: worst <= STRETCH && Math.abs(ratio / want - 1) <= STRETCH, worst, ratio, want };
}
const divergence = (f) => {
  let d = 0;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const c = j * NX + i, u = j * (NX + 1) + i;
    d = Math.max(d, Math.abs(f.uf[u + 1] - f.uf[u] + f.vf[c + NX] - f.vf[c]));
  }
  return d / fastest(f);
};
// The poke's pattern, one half cosine across the film, and how much of it a field holds: the
// field's share of that pattern, over the poke's size, so 1 is "all of the poke" and 0 is none.
const across = (i) => Math.cos((Math.PI * (i + 0.5)) / NX);
const share = (a, scale) => { let t = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) t += a[j * NX + i] * across(i); return (2 * t) / (N * scale * POKE_A); };
// What is left of the poke after POKE_S: it evens out as a diffusion at E / zeta.
const pokeLaw = (E) => Math.exp(-(E / ZETA) * (Math.PI / (NX * DX)) ** 2 * POKE_S);
// left: the gamma's share of the poke against the law. went: the thickness's share against the
// gamma's less 1, which is what a film that carries its liquid with its soap gives it.
const readPoke = (left, thick, E) => {
  const want = pokeLaw(E);
  const off = Math.abs(left - want), went = Math.abs(thick - (left - 1));
  return { ok: off <= POKE && went <= POKE, left, thick, want };
};
const poke = (g, E) => {
  const f = newFilm(0);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) f.gamma[j * NX + i] = 1 + POKE_A * across(i);
  const steps = Math.round(POKE_S / POKE_DT);
  for (let k = 0; k < steps; k++) M.stepSoapFilm(f, POKE_DT, { g, zeta: ZETA, elasticity: E });
  return readPoke(share(f.gamma, 1), share(f.h, H0), E);
};
const run = (noise, seconds, dt, more = {}) => {
  const f = newFilm(noise);
  const steps = Math.round(seconds / dt);
  for (let k = 0; k < steps; k++) M.stepSoapFilm(f, dt, { g: G, zeta: ZETA, ...more });
  return f;
};

// ---- today's path: the controls ----
const start = newFilm(NOISE);
const today = run(NOISE, RUN_S, DT);
const moved = rowGap(today, start);
const div = divergence(today);
check(`C1. today's film cannot stretch (no divergence past ${DIV} of its fastest face) and does sort itself (rows move ${MOVED} of h0 in ${RUN_S} s)`,
  div <= DIV && Number.isFinite(moved) && moved >= MOVED, `divergence ${e(div)} of the fastest face, rows moved ${moved.toFixed(4)} of h0`);

const quiet = run(0, HANG_S, DT);
const quietMoved = Math.max(...quiet.h.map((x) => Math.abs(x - H0)));
const zero = run(NOISE, RUN_S, DT, { elasticity: 0 });
let same = zero.h.length === today.h.length;
for (let c = 0; same && c < N; c++) same = Object.is(zero.h[c], today.h[c]);
for (let c = 0; same && c < today.uf.length; c++) same = Object.is(zero.uf[c], today.uf[c]);
for (let c = 0; same && c < today.vf.length; c++) same = Object.is(zero.vf[c], today.vf[c]);
check(`C2. today's path holds a quiet film still, and an elasticity of 0 is today's path to the bit`,
  fastest(quiet) === 0 && quietMoved === 0 && same,
  `quiet film: fastest face ${fastest(quiet)}, thickness off by ${quietMoved} nm; elasticity 0 ${same ? 'ends on the same bits' : 'ends on different bits'}`);

{
  // Made answers, so each reader is seen to pass the right film and fail the wrong ones before it
  // is trusted with a build's.
  const made = (share, soft) => {
    const E = soft ? E_SOFT : E_REAL;
    const f = { h: new Float64Array(N).fill(H0), gamma: new Float64Array(N), uf: new Float64Array((NX + 1) * NY), vf: new Float64Array(NX * (NY + 1)) };
    if (soft) {
      const a = (RHO * G * H0 * 1e-9 * NY * DX) / E;
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const gam = (a * Math.exp((a * (j + 0.5)) / NY)) / (Math.exp(a) - 1);
        f.gamma[j * NX + i] = gam;
        f.h[j * NX + i] = share ? H0 * gam : H0;
      }
      return f;
    }
    let gam = 1 - (share * RHO * G * H0 * 1e-9 * DX * (NY - 1)) / (2 * E);
    for (let j = 0; j < NY; j++) { for (let i = 0; i < NX; i++) f.gamma[j * NX + i] = gam; gam += (share * RHO * G * H0 * 1e-9 * DX) / E; }
    return f;
  };
  const right = readHang(made(1, false), E_REAL), half = readHang(made(0.5, false), E_REAL);
  const falling = made(1, false); falling.vf.fill(0.05 * FALL);
  const moving = readHang(falling, E_REAL);
  const stretched = readStretch(made(1, true), E_SOFT), even = readStretch(made(0, true), E_SOFT);
  check('C3. the readers pass a made film that hangs and stretches, and fail half the pull, a film still falling and a film that did not stretch',
    right.ok && !half.ok && !moving.ok && stretched.ok && !even.ok,
    `right pull off by ${e(right.off)}; half reads ${half.off.toFixed(2)} off; falling at ${moving.rest.toFixed(2)} of the bare weight's speed; stretched top/bottom ${stretched.ratio.toFixed(4)} vs ${stretched.want.toFixed(4)}; even ${even.ratio.toFixed(4)}`);
}

const todayFine = run(NOISE, RUN_S, DT_FINE);
const todayGap = rowGap(today, todayFine);
check(`C4. today's path ends on the same rows at a quarter of the step (within ${ROWS} of h0)`, todayGap <= ROWS, `rows ${e(todayGap)} of h0 apart`);

{
  const law = pokeLaw(E_SOFT);
  const right = readPoke(law, law - 1, E_SOFT), painted = readPoke(0, -1, E_SOFT), stuck = readPoke(1, 0, E_SOFT), dry = readPoke(law, 0, E_SOFT);
  check('C5. the poke reader passes a film relaxed by the law, and fails a gamma painted flat, one that never moved and one whose liquid stayed behind',
    right.ok && !painted.ok && !stuck.ok && !dry.ok, `the law leaves ${law.toFixed(3)} at ${E_SOFT} N/m and ${pokeLaw(E_POKE).toFixed(3)} at ${E_POKE} N/m`);
}

// ---- the owed lines ----
const NAMES = {
  hang: `[hang] the surfactant's pull across a quiet film is the film's weight, and the film hangs and stretches by it`,
  stiff: `[stiff] ${RUN_S} s at the film's own ${DT * 1000} ms step stays finite, keeps its liquid and surfactant and agrees with a quarter of the step`,
  limit: `[limit] the real film ends near today's with its stretch taken out, and ten times the elasticity brings it at least ${SHRINK} times nearer`,
  poke: `[poke] a poked film's surfactant evens out as exp(-(E / zeta) k^2 t) and takes the liquid with it`,
};
if (absent) {
  for (const id of IDS) owedCheck(id, NAMES[id], false, NONE);
} else if (!hasGamma) {
  // Begun and not the contract's: every line fails by name, owed or not, so a half-built film can
  // never sit behind --owed.
  for (const id of IDS) check(NAMES[id], false, BAD);
} else {
  const real = run(0, HANG_S, DT, { elasticity: E_REAL });
  const hang = readHang(real, E_REAL);
  const soft = run(0, HANG_S, DT, { elasticity: E_SOFT });
  const softHang = readHang(soft, E_SOFT);
  const stretch = readStretch(soft, E_SOFT);
  // Less at the top, more at the bottom: the sign is part of the answer (a pull the wrong way
  // round with the film pinned would otherwise read as a balance of the right size).
  const sign = rowMean(real.gamma, 0) < 1 && rowMean(real.gamma, NY - 1) > 1;
  owedCheck('hang', `[hang] the surfactant's pull across a quiet film is the film's weight (within ${HANG * 100}%), it hangs (under ${REST * 100}% of the bare weight's speed), and a soft film stretches by it (within ${STRETCH * 100}%)`,
    hang.ok && sign && softHang.ok && stretch.ok,
    `real film: pull ${e(hang.pull)} N/m against weight ${e(hang.weight)} (${(hang.off * 100).toFixed(2)}% off), fastest face ${e(hang.rest)} of the bare weight's speed, gamma ${rowMean(real.gamma, 0).toFixed(5)} at the top and ${rowMean(real.gamma, NY - 1).toFixed(5)} at the bottom; soft film: pull ${(softHang.off * 100).toFixed(2)}% off, top row ${stretch.ratio.toFixed(4)} of the bottom row against ${stretch.want.toFixed(4)}, h / (h0 gamma) off by at most ${e(stretch.worst)}`);

  const a = run(NOISE, RUN_S, DT, { elasticity: E_REAL });
  const fine = run(NOISE, RUN_S, DT_FINE, { elasticity: E_REAL });
  let finite = true, lo = Infinity, hi = -Infinity;
  for (let c = 0; c < N; c++) {
    if (!Number.isFinite(a.h[c]) || !Number.isFinite(a.gamma[c]) || a.h[c] < 0) finite = false;
    lo = Math.min(lo, a.gamma[c]); hi = Math.max(hi, a.gamma[c]);
  }
  const liquid = Math.abs(sum(a.h) + a.drained - sum(start.h)) / sum(start.h);
  const soap = Math.abs(sum(a.gamma) - N) / N;
  const gap = rowGap(a, fine);
  owedCheck('stiff', `[stiff] ${RUN_S} s at the film's own ${DT * 1000} ms step stays finite with gamma in ${GAMMA_LO} to ${GAMMA_HI}, keeps its liquid and surfactant to ${KEPT} and ends within ${ROWS} of h0 of a quarter of the step`,
    finite && lo >= GAMMA_LO && hi <= GAMMA_HI && liquid <= KEPT && soap <= KEPT && gap <= ROWS,
    `${finite ? 'finite' : 'not finite'}, gamma ${lo.toFixed(5)} to ${hi.toFixed(5)}, liquid off by ${e(liquid)}, surfactant off by ${e(soap)}, rows ${e(gap)} of h0 from the quarter step`);

  const stiff = run(NOISE, RUN_S, DT, { elasticity: E_STIFF });
  const flat = { h: a.h.map((x, c) => x / a.gamma[c]) };
  const near = rowGap(flat, today);
  const d1 = rowGap(a, today), d10 = rowGap(stiff, today);
  const shrink = d1 / d10;
  owedCheck('limit', `[limit] the real film's rows end within ${NEAR} of h0 of today's with the stretch taken out, and ten times the elasticity brings the film at least ${SHRINK} times nearer`,
    near <= NEAR && Number.isFinite(shrink) && shrink >= SHRINK,
    `unstretched rows ${e(near)} of h0 from today's; plain rows ${e(d1)} at ${E_REAL} N/m and ${e(d10)} at ${E_STIFF} N/m, ${Number.isFinite(shrink) ? shrink.toFixed(1) : 'no'} times nearer`);

  const still = poke(0, E_SOFT), hung = poke(G, E_SOFT), twice = poke(G, E_POKE);
  const said = (r) => `${r.left.toFixed(3)} left against ${r.want.toFixed(3)}, thickness ${r.thick.toFixed(3)}`;
  owedCheck('poke', `[poke] a film poked ${POKE_A * 100}% across evens out as exp(-(E / zeta) k^2 t) (what is left after ${POKE_S * 1000} ms within ${POKE}) with and without its weight, and the thickness gains what the gamma lost (within ${POKE})`,
    still.ok && hung.ok && twice.ok,
    `no weight, ${E_SOFT} N/m: ${said(still)}; weight on, ${E_SOFT} N/m: ${said(hung)}; weight on, ${E_POKE} N/m: ${said(twice)}`);

  const big = M.createSoapFilm({ nx: 48, ny: 48, noise: 0.3, seed: 9 });
  let widest = 0;
  for (let k = 0; k < 10; k++) {
    M.stepSoapFilm(big, PLATE_DT, { elasticity: E_STIFF });
    for (const x of big.gamma) widest = Math.max(widest, Number.isFinite(x) ? Math.abs(x - 1) : Infinity);
  }
  const bigSoap = Math.abs(sum(big.gamma) - big.gamma.length) / big.gamma.length;
  check(`[plate] ten ${PLATE_DT} s steps of the stiff film, the longest the plate takes, keep every gamma within ${PLATE_GAMMA} of 1 and the surfactant to ${KEPT}`,
    widest <= PLATE_GAMMA && bigSoap <= KEPT,
    `gamma strays by at most ${e(widest)}, surfactant off by ${e(bigSoap)}`);
}

const failed = checks.filter((ok) => !ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
