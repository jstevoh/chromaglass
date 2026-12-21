#!/usr/bin/env node
/**
 * A soap film drains the way a real one does: one profile that only shrinks,
 * a bottom border that fills with what it takes, and a black film that holds
 * its thickness while it rises (PLAN 53-20 row 20, 32f-2, 32g-2b).
 *
 *   npm run soapdrain                                (every line; red on main until they are built)
 *   npm run soapdrain -- --owed=collapse,border,black (as checks.json runs it until then)
 *
 * Node only: src/lib/soapFilm.ts, the CPU reference the GPU film is held to
 * (`npm run soapgpu`), so what is asked here is asked of the model first and
 * of the shaders after, as `npm run soapfilm` does for 32a.
 *
 * What a real film does. A vertical film in a frame drains into the frame's
 * Plateau border, the curved meniscus round its edge, whose low pressure
 * sucks the film in; the thick film leaves and thin film is pulled out of
 * the border in its place (marginal regeneration). Monier et al., Phys. Rev.
 * Fluids 9, 124001 (2024), measured what that does to the whole film: after
 * a start, the thickness at every height falls by one clock, h(z,t) =
 * h(z*,t) S(z/H), the shape S fixed and h(z*,t) ∝ (t − t0)^−m with m about
 * 1.4 (1 to 2 over their films), the profiles collapsing onto one curve
 * everywhere but the top fifth. The film thins everywhere at once, thinnest
 * at the top, and keeps one shape.
 *
 * What the reference does today (measured 2026-12-21, the film below): it
 * drains as a FRONT coming down from the top. The upper film empties to a
 * few nanometres while the lower film still holds almost all it had, so the
 * shape is not kept: the profile h/h(0.3H) read at z/H 0.1, 0.2, 0.3, 0.5,
 * 0.7, 0.9 (up from the bottom) is 2.09 1.40 1 .56 .36 .01 at 320 s and 2.13
 * 1.44 1 .55 .01 .01 at 600 s, and h(0.3H) itself reads 798 at 10 s, 802 at
 * 80 s, 737 at 160 s, 335 at 320 s, 200 at 600 s: a step, not a power law.
 * And where the film has drained the black film is not held at a common
 * black film's 4 to 10 nm: the first cell falls under 4 nm at 18 s and reaches 0.00,
 * and by 600 s 980 cells are under 4 nm. A black spot laid in a film that
 * does not drain at all (a closed frame, `border` 0: its thinnest cell holds
 * at 775 to 786 nm for 600 s) grows from 36 cells to 1108 of the film's
 * 2048 in 60 s and reaches 0 nm, which only an exchange that makes black
 * film out of nothing can do.
 *
 * The film. 32 × 64 cells of 1 mm (a 32 × 64 mm film), 800 nm with 5% noise
 * from seed 3, g 9.81, stepped at 0.05 s, the reference's defaults otherwise.
 *
 * The lines. Owed lines print as owed while what they ask for is measured
 * absent in main's own way (below); any other way of failing is red. The PR
 * that builds one takes its id out of --owed in scripts/checks.json and
 * never edits a line, a bar or a control.
 *
 *   C1  The reader knows a collapse when it sees one (control). A made film
 *       h = 600 ((t − 100)/100)^−1.4 e^(−2(z/H − 0.3)), read every 20 s from
 *       300 to 600 s, passes: m read within 0.05 of 1.4 and the shape's spread
 *       under 0.02. A made front (800 nm below a line that comes down from
 *       the top at 0.1 mm/s, 8 nm above it) fails, so the collapse line
 *       cannot pass a film that drains like main's.
 *   C2  Nothing is made or lost: sum(h) + drained holds within 1e-6 of its
 *       start over the 600 s drain (held).
 *   C3  The film drains: its mean thickness at 600 s is under 0.7 of the
 *       start (held), so the lines below read a film that has drained.
 *   C4  Without gravity a laid black spot stays where it is: g 0, closed
 *       frame, its centre moves under 1 mm and its count holds over 60 s
 *       (held; it holds today).
 *   C5  [collapse] The drain keeps one shape (53-20a): from 300 to 600 s,
 *       read every 20 s, h(0.3H) falls by at least half; the shape S =
 *       h/h(0.3H), row by row from z/H 0.3 to 0.9, varies by at most 0.15
 *       of its mean at every height ((max − min)/mean over the reads); the
 *       film is thinnest at the top (S(0.9) at 0.2 to 0.8 of S(0.3)); and
 *       h(0.3H) fits (t − t0)^−m with m in [1, 2] and R² ≥ 0.95 for some t0
 *       in [0, 280] s. Absent today: the shape's spread is over 0.5.
 *   C6  [border] The bottom border fills with what it takes (32f-2): the
 *       film exports `borderRadius` (metres), it starts at the `border`
 *       option and grows with the liquid taken, (2 − π/2)(r² − r0²) × the
 *       frame's width equals what `drained` holds (drained × 1e-9 × dx², m³)
 *       within 10% at 200, 400 and 600 s, all the border's liquid counted as
 *       running down to the bottom border, and it never shrinks; and the
 *       border sucks as σ/r: the same film into a 3 mm border has drained
 *       0.2 to 0.9 of what the 1 mm one has by 600 s (main reads 0.97, so a
 *       radius worked out from drained alone does not pass). Absent today:
 *       the film has no borderRadius.
 *   C7  [black] The black film holds its thickness and rises (32g-2b): no
 *       cell under 4 nm at any step of the 600 s drain or the laid spot's
 *       60 s; the laid spot's black film (cells under 30 nm) has a mean
 *       thickness of 4 to 10 nm and moves by at most 1 nm between 30 s and
 *       60 s; and in a closed frame with gravity the spot's centre and its
 *       lowest black row both rise at least 5 mm (a spot that only grows
 *       upward moves its centre, not its bottom) while its area stays
 *       between half and twice what was laid (36 cells). Absent today: some cell reads under 1 nm.
 */
import { build } from 'esbuild';

const IDS = ['collapse', 'border', 'black'];
const NX = 32, NY = 64, DX = 1e-3, H0 = 800, NOISE = 0.05, SEED = 3, DT = 0.05;
const R0 = 1e-3, DRAIN_S = 600, READ_EVERY = 20, FROM = 300, Z_REF = 0.3, Z_LO = 0.3, Z_HI = 0.9;
const SPREAD = 0.15, FALL = 2, TOP_LO = 0.2, TOP_HI = 0.8, M_LO = 1, M_HI = 2, R2 = 0.95;
const BLACK = 30, FLOOR = 4, BLACK_LO = 4, BLACK_HI = 10, HOLD_NM = 1, RISE_MM = 5;
const SPOT = { j0: 38, j1: 44, i0: 13, i1: 19 }, SPOT_S = 60;
const R_FAT = 3e-3, PULL_LO = 0.2, PULL_HI = 0.9, AREA_HI = 2;

const out = 'node_modules/.cache/soapdrain.mjs';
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
const absent = { collapse: false, border: false, black: false };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : String(x));

/*
  The reader. A film's row means, the two cells at each side left out (the
  side borders suck the edge cells thin, and a profile is the film's, not
  its frame's), and the row at a height z/H measured up from the bottom
  (row ny − 1, +y being down). The collapse is read from reads at READ_EVERY
  seconds from FROM on: the shape S(z) = h(z)/h(Z_REF) at every row from
  Z_LO to Z_HI, its spread at a row (max − min)/mean over the reads, the
  largest spread of any row; then log h(Z_REF) against log(t − t0) fitted by
  least squares for t0 on a 5 s grid in [0, 280], the t0 with the best R².
  Monier's own collapse holds for z/H > 0.2; the band here starts at 0.3, so
  the bottom border's own suction (its first rows) is not read as the film.
*/
const rowOf = (zH) => Math.max(0, Math.min(NY - 1, Math.round(NY - 1 - zH * NY + 0.5)));
const rowMeans = (h) => {
  const r = new Float64Array(NY);
  for (let j = 0; j < NY; j++) { let s = 0; for (let i = 2; i < NX - 2; i++) s += h[j * NX + i]; r[j] = s / (NX - 4); }
  return r;
};
function readCollapse(reads) {
  const use = reads.filter((r) => r.t >= FROM - 1e-9);
  const ref = rowOf(Z_REF), lo = rowOf(Z_HI), hi = rowOf(Z_LO);
  let spread = 0, at = Z_REF;
  for (let j = lo; j <= hi; j++) {
    const s = use.map((r) => r.rows[j] / r.rows[ref]);
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    let sp = (Math.max(...s) - Math.min(...s)) / Math.max(mean, 1e-12);
    if (!Number.isFinite(sp)) sp = Infinity; // a NaN row (h(0.3H) gone to 0) must read as no shape, not as a perfect one
    if (sp > spread) { spread = sp; at = (NY - 0.5 - j) / NY; }
  }
  const last = use.at(-1);
  const top = last.rows[rowOf(Z_HI)] / last.rows[ref];
  const fall = use[0].rows[ref] / last.rows[ref];
  let fit = { m: NaN, r2: -Infinity, t0: NaN };
  for (let t0 = 0; t0 <= 280; t0 += 5) {
    const xs = use.map((r) => Math.log(r.t - t0)), ys = use.map((r) => Math.log(Math.max(r.rows[ref], 1e-9)));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let sxx = 0, sxy = 0, syy = 0;
    for (let k = 0; k < xs.length; k++) { sxx += (xs[k] - mx) ** 2; sxy += (xs[k] - mx) * (ys[k] - my); syy += (ys[k] - my) ** 2; }
    const r2 = syy > 0 ? (sxy * sxy) / (sxx * syy) : 0;
    if (r2 > fit.r2) fit = { m: -sxy / sxx, r2, t0 };
  }
  const ok = fall >= FALL && spread <= SPREAD && top >= TOP_LO && top <= TOP_HI && fit.m >= M_LO && fit.m <= M_HI && fit.r2 >= R2;
  return { ok, spread, at, top, fall, fit, reads: use.length };
}
const collapseText = (c) => `${c.reads} reads: h(0.3H) fell ×${f2(c.fall)}, shape spread ${f2(c.spread)} (worst at z/H ${f2(c.at)}), S(0.9)/S(0.3) ${f2(c.top)}, m ${f2(c.fit.m)} (R² ${f2(c.fit.r2)}, t0 ${c.fit.t0} s)`;

// C1: the reader's known answers, made films with no solver behind them.
{
  const shape = (zH) => Math.exp(-2 * (zH - Z_REF));
  const made = (fn) => { const reads = []; for (let t = READ_EVERY; t <= DRAIN_S + 1e-9; t += READ_EVERY) { const rows = new Float64Array(NY); for (let j = 0; j < NY; j++) rows[j] = fn((NY - 0.5 - j) / NY, t); reads.push({ t, rows }); } return reads; };
  const good = readCollapse(made((zH, t) => 600 * Math.pow((t - 100) / 100, -1.4) * shape(zH)));
  const front = readCollapse(made((zH, t) => (zH < 1 - (1e-4 * t) / (NY * DX) ? 800 : 8)));
  check('C1. the reader passes a made Monier collapse (m 1.4, shape fixed) and fails a made draining front',
    good.ok && Math.abs(good.fit.m - 1.4) < 0.05 && good.spread < 0.02 && !front.ok,
    `collapse: ${collapseText(good)}; front: ${front.ok ? 'PASSED (it must not)' : `fails, spread ${f2(front.spread)}`}`);
}

// The drain: 600 s into a 1 mm bottom border, read every 20 s.
const film = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: H0, noise: NOISE, seed: SEED });
const sum = (h) => { let s = 0; for (let i = 0; i < h.length; i++) s += h[i]; return s; };
const start = sum(film.h) + film.drained, mean0 = sum(film.h) / film.h.length;
const reads = [];
let t = 0, minH = Infinity, minAt = -1;
const radii = [];
for (let T = READ_EVERY; T <= DRAIN_S + 1e-9; T += READ_EVERY) {
  while (t < T - 1e-9) {
    M.stepSoapFilm(film, DT, { border: R0 });
    t += DT;
    for (let c = 0; c < film.h.length; c++) { if (film.h[c] < minH) minH = film.h[c]; if (film.h[c] < FLOOR && minAt < 0) minAt = t; }
  }
  reads.push({ t: T, rows: rowMeans(film.h) });
  radii.push({ t: T, r: film.borderRadius, drained: film.drained });
}
// Read after the drain, not before: a film that only sets borderRadius once it has drained must still count.
const hasRadius = radii.length > 0 && radii.every((x) => Number.isFinite(x.r));
// The same film into a 3 mm border: the border's suction is σ/r, so a border three times fatter pulls a
// third as hard and should take markedly less by 600 s. Without this, a borderRadius worked out from
// drained alone (bookkeeping with no suction behind it) would pass C6.
const fat = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: H0, noise: NOISE, seed: SEED });
for (let tf = 0; tf < DRAIN_S - 1e-9; tf += DT) M.stepSoapFilm(fat, DT, { border: R_FAT });
const drift = Math.abs(sum(film.h) + film.drained - start) / start;
check('C2. nothing is made or lost: sum(h) + drained within 1e-6 over 600 s', drift < 1e-6, `relative drift ${drift.toExponential(2)}`);
const meanEnd = sum(film.h) / film.h.length;
check('C3. the film drains: mean thickness at 600 s under 0.7 of the start', meanEnd < 0.7 * mean0, `${mean0.toFixed(0)} → ${meanEnd.toFixed(0)} nm (${f2(meanEnd / mean0)})`);

// C5 collapse.
const col = readCollapse(reads);
absent.collapse = col.spread > 0.5;
owedCheck('collapse', `C5. the drain keeps one shape (Monier 2024): from ${FROM} to ${DRAIN_S} s h(0.3H) falls ×${FALL} or more, the shape S = h/h(0.3H) over z/H ${Z_LO}–${Z_HI} spreads at most ${SPREAD} at any height, S(0.9)/S(0.3) in [${TOP_LO}, ${TOP_HI}], h(0.3H) ∝ (t − t0)^−m with m in [${M_LO}, ${M_HI}] and R² ≥ ${R2}`,
  col.ok, collapseText(col));

// C6 border.
absent.border = !hasRadius;
{
  const A = 2 - Math.PI / 2, width = NX * DX;
  const at = [200, 400, 600].map((T) => radii.find((x) => Math.abs(x.t - T) < 1e-6));
  const rel = at.map((x) => (hasRadius ? (A * (x.r * x.r - R0 * R0) * width) / (x.drained * 1e-9 * DX * DX) : NaN));
  const grows = hasRadius && radii.every((x, k) => x.r >= R0 && (k === 0 || x.r >= radii[k - 1].r - 1e-15)) && radii.at(-1).r > R0;
  const pull = fat.drained / film.drained;
  const ok = hasRadius && grows && rel.every((x) => Math.abs(x - 1) <= 0.1) && pull >= PULL_LO && pull <= PULL_HI;
  owedCheck('border', `C6. the bottom border fills with what it takes and sucks as σ/r (32f-2): borderRadius starts at the border option, never shrinks, (2 − π/2)(r² − r0²) × the width holds what drained holds within 10% at 200, 400, 600 s, and a ${R_FAT * 1e3} mm border drains ${PULL_LO}–${PULL_HI} of what the ${R0 * 1e3} mm one does by ${DRAIN_S} s`,
    ok, (hasRadius ? `r ${at.map((x) => `${(x.r * 1e3).toFixed(4)} mm`).join(', ')}; border volume over drained ${rel.map(f2).join(', ')}` : `the film has no borderRadius`) + `; ${R_FAT * 1e3} mm over ${R0 * 1e3} mm drained ${f2(pull)}` + (hasRadius ? '' : ` (drained ${radii.at(-1).drained.toExponential(3)} nm·cells at 600 s would make r ${(Math.sqrt(R0 * R0 + (radii.at(-1).drained * 1e-9 * DX * DX) / (A * width)) * 1e3).toFixed(4)} mm)`));
}

// The laid black spot: 6 × 6 cells at 8 nm, marked black, 60 s in a closed frame.
function spot(g) {
  const f = M.createSoapFilm({ nx: NX, ny: NY, dx: DX, h0: H0, noise: NOISE, seed: SEED });
  for (let j = SPOT.j0; j < SPOT.j1; j++) for (let i = SPOT.i0; i < SPOT.i1; i++) { const c = j * NX + i; f.h[c] = 8; f.ruptured[c] = 1; }
  const read = () => {
    let n = 0, y = 0, s = 0, bot = -1;
    for (let j = 2; j < NY - 2; j++) for (let i = 2; i < NX - 2; i++) { const c = j * NX + i; if (f.h[c] < BLACK) { n++; y += j; s += f.h[c]; if (j > bot) bot = j; } }
    return { n, y: n ? y / n : NaN, mean: n ? s / n : NaN, bot };
  };
  const r = { 0: read() };
  let tt = 0, min = Infinity;
  for (const T of [30, SPOT_S]) {
    while (tt < T - 1e-9) { M.stepSoapFilm(f, DT, { g, border: 0 }); tt += DT; for (let c = 0; c < f.h.length; c++) if (f.h[c] < min) min = f.h[c]; }
    r[T] = read();
  }
  return { r, min };
}
const still = spot(0), rise = spot(9.81);
check('C4. without gravity a laid black spot stays put: its centre moves under 1 mm and its count holds over 60 s',
  Math.abs(still.r[SPOT_S].y - still.r[0].y) < 1 && still.r[SPOT_S].n === still.r[0].n,
  `count ${still.r[0].n} → ${still.r[SPOT_S].n}, centre row ${f2(still.r[0].y)} → ${f2(still.r[SPOT_S].y)}`);

// C7 black.
{
  const min = Math.min(minH, rise.min);
  absent.black = min < 1;
  const up = rise.r[0].y - rise.r[SPOT_S].y; // rows of 1 mm; +y is down
  // The centre alone rises when the spot only grows upward; its lowest black row must leave too.
  const upBot = rise.r[0].bot - rise.r[SPOT_S].bot;
  const n0 = rise.r[0].n, n1 = rise.r[SPOT_S].n;
  const m30 = rise.r[30].mean, m60 = rise.r[SPOT_S].mean;
  const ok = min >= FLOOR && m60 >= BLACK_LO && m60 <= BLACK_HI && Math.abs(m60 - m30) <= HOLD_NM && up >= RISE_MM && upBot >= RISE_MM && n1 >= 0.5 * n0 && n1 <= AREA_HI * n0;
  owedCheck('black', `C7. the black film holds and rises (32g-2b): no cell under ${FLOOR} nm in the drain or the spot's ${SPOT_S} s, the spot's black film ${BLACK_LO}–${BLACK_HI} nm and within ${HOLD_NM} nm from 30 s to ${SPOT_S} s, its centre and its lowest black row both risen ≥ ${RISE_MM} mm with its area ½× to ${AREA_HI}× the ${n0} cells laid`,
    ok, `thinnest ${f2(minH)} nm in the drain (first under ${FLOOR} nm at ${minAt < 0 ? 'never' : minAt.toFixed(0) + ' s'}), ${f2(rise.min)} nm in the spot's run; black film ${f2(m30)} → ${f2(m60)} nm; centre risen ${f2(up)} mm, lowest row ${upBot} mm; ${n0} → ${n1} cells`);
}

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
