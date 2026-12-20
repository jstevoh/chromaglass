#!/usr/bin/env node
/**
 * A ferrofluid drop in a crossed field grows gear teeth and turns (PLAN 53-22).
 *
 *   npm run geardrop                         (every line; red on main until 53-22 is built)
 *   npm run geardrop -- --owed=teeth,spin    (as checks.json runs it until then)
 *
 * What was asked. 53-22's row put "the gear drop first (a rotating field)",
 * with its spin rate held against Yu and Christov. Antigravity's notes PR
 * (#1670, 2026-12-17) found the field named there wrong, and this check is
 * written against the field the paper actually uses (53-22a, the log entry
 * of 2026-12-17 holds the full spec).
 *
 * The phenomenon. A ferrofluid drop squeezed flat between two plates, in a
 * magnetic field that lies in the plane of the plates. Two field pieces, both
 * steady (nothing rotates):
 *
 *   - a RADIAL field that grows with the distance from the middle, H_r =
 *     (H0/L) r, as a pair of coils wired against each other (anti-Helmholtz)
 *     makes. The fluid is magnetised along it, M = χH, and the magnetic
 *     pressure on the rim, −(μ0/2)(M·n)², pulls every outward bump further
 *     out: this is what grows the teeth. Its strength is the radial magnetic
 *     Bond number N_Br = μ0 χ H0² L / (2τ), the magnetic pull against the
 *     rim's surface tension τ.
 *   - an AZIMUTHAL field round the middle, H_θ = I/(2πr), as a long wire
 *     through the middle carrying a current I makes. Alone it steadies the
 *     rim (N_Ba = μ0 χ I² / (8π² τ L)). With the radial field, the cross term
 *     of (M·n)² — 2 H_r H_θ (e_r·n)(e_θ·n) — pushes every tooth sideways, the
 *     same way round on every tooth: the teeth turn. Reverse the wire's
 *     current and they turn the other way; take the wire away (N_Ba = 0) and
 *     they stand still.
 *
 * Yu and Christov, Phys. Rev. E 103, 013103 (2021), their Eq. (9) to (12),
 * the drop's radius R = 1 and χ = 1 as in all their runs: the fastest-growing
 * number of teeth is k_m = √((1 − 2N_Ba/R + 2(1+χ)N_Br R³)/3) (their Fig. 2:
 * N_Ba 1, N_Br 37 gives k_m = 7), and the teeth turn at an angular speed
 * 2χ√(N_Ba N_Br)|k|/R², positive with the wire's field (counterclockwise in
 * the field's own sense). Their time scale is 12ηL³/(τb²); the app's
 * Cahn–Hilliard rim is two-sided where theirs is a one-sided Darcy flow, so
 * the app's absolute speeds differ from theirs by one factor for every arm.
 * Every known answer here is therefore a count or a RATIO between arms on the
 * same plate, which that factor cancels: the teeth count, the sign of the
 * turn, the turn vanishing without the wire, and the turn going as √N_Ba.
 * (A uniform rotating field, the row's first guess, has |H|² the same
 * everywhere and a rim pull that goes as cos²(θ − ωt): it stretches the drop
 * into a turning ellipse, two "teeth" and never seven. That is why the row's
 * field is not the one asked for here.)
 *
 * What is laid. 192², the plain ferrofluid phase (labyrinth off, the hand
 * magnet off, Displace on), the phase's sharpness and tension as `npm run
 * fingers` lays them. One drop at the middle, its half-full rim at about 0.08
 * (L, so R = 1), with 48 tiny bumps laid on its rim from a fixed seed, the
 * same in every arm, so every number of teeth has something to grow from and
 * the arms differ only in their field. The seed was chosen (from sixty) for a
 * flat start that favours none of the counted numbers: every mode from 2 to 11
 * laid at 0.0004 to 0.0049 of the radius and the largest at 12 teeth (0.0103),
 * a number the strong field barely grows and the weak one damps. So teeth
 * counted at TEETH (0.05) grew ten times or more from the laid bumps, and a
 * field that merely makes the rim unstable, at no tooth number in particular,
 * keeps 12 in the lead and reads red (an earlier seed laid its bumps ten times
 * larger and led at 4 teeth, 0.0196, inside B's band; a review caught it). A
 * plain round drop reads 0.0000 at every mode: the square grid lays no 4 or 8
 * of its own. The field reaches the step through
 * three step settings the build adds: gearBr (N_Br, ≥ 0), gearBa (N_Ba, its
 * sign the wire current's: + makes the field point along +θ, θ measured as
 * atan2(v − 0.5, u − 0.5) in the solver's own uv, the sense the turn is read
 * in) and gearChi (χ, 1 here). Main has none of them: they are ignored.
 *
 * The rim is read every READ_EVERY steps on 128 rays from the drop's centre of
 * mass, each ray's outermost 0.5 crossing found between samples; its Fourier
 * amplitudes for 2 to 12 teeth (each as a share of the mean radius) and the
 * angle of the leading one. An arm stops once its leading amplitude passes
 * STOP (0.2: past it the teeth are no longer small, and the linear answers no
 * longer hold). Arms:
 *
 *   A  N_Br 37, N_Ba +1      (their Fig. 2: 7 teeth, turning +)
 *   B  N_Br 12.25, N_Ba +1   (k_m 4: fewer teeth)
 *   C  N_Br 37, N_Ba 0       (teeth, standing still)
 *   D  N_Br 37, N_Ba −1      (the wire reversed: the same teeth, turning −)
 *   E  N_Br 37, N_Ba +0.25   (√ of a quarter: half A's turn)
 *   F  no field              (the control: stays round)
 *
 * Asked:
 *
 *   0. the drop is laid as meant: its leading amplitude under SEED (0.015)
 *      and at a number of teeth outside 3 to 8, every mode from 3 to 8 under
 *      half of it, its mean rim 0.07 to 0.09, no GPU errors (held: so teeth
 *      counted below grew, and grew to a number the seed did not pick)
 *   1. the rim read sees teeth and their angle: a laid 7-lobed flower reads
 *      7 as its leading number of teeth, and the same flower laid 10° round
 *      reads 10° ± 1.5° round (held: so a drop that reads round below is
 *      round, and a turn read below is the plate's)
 *   2. the control stays round: with no field, no amplitude past 0.03 at any
 *      read (held: so teeth below are the field's)
 *   3. [teeth] the crossed field grows gear teeth: in A, C and D the leading
 *      amplitude passes TEETH (0.05) within STEPS and the leading number of
 *      teeth there is 6 to 8 (Λ(k) is flat near its top: k(147 − k²) reads
 *      666, 686, 664 at 6, 7, 8); in B it passes too, with 3 to 5 (k(48 − k²):
 *      117, 128, 115), fewer than A's
 *   4. [spin] the teeth turn as the cross term says: the leading teeth's angle
 *      fitted against steps from the read where they pass 0.02 to the last
 *      (at least four reads): A turns +, D turns − at 0.75 to 1.33 of A's
 *      speed, C at under 0.15 of A's, E at 0.35 to 0.65 of A's (√0.25 = 0.5);
 *      and A turns at least 3° over its window, so the sign is the plate's
 *      and not the read's noise
 *   5. every arm keeps its ferrofluid: Σφ within 0.5% (held)
 *
 * Owed lines print as owed while what they ask for is measured absent in
 * main's own way: every field arm as round as the control (no amplitude past
 * 0.03 at any read, so no teeth to count or turn). Any other way of failing is
 * red, not owed. The PR that builds 53-22 takes its ids out of --owed in
 * scripts/checks.json and never edits a line or a bar. Absent means round,
 * which is also how a build with N_Br's sign wrong or a key misspelt would
 * read: the two ids share it and ship together, and the build's own run
 * without --owed is what shows its keys are read.
 */
import { openLab } from './lab.mjs';

const IDS = ['teeth', 'spin'];
const N = 192;
const STEPS = Number(process.env.GEAR_STEPS) || 240, READ_EVERY = 10;
const STOP = 0.2, TEETH = 0.05, ROUND = 0.03, SPIN_FROM = 0.02, SEED = 0.015;
const RAYS = 128, MODES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
// The plain ferrofluid phase, as `npm run fingers` lays its plate, the labyrinth and the hand magnet off.
const PLATE = { phaseDisplace: 1, ferroLabyrinth: 0, phaseSharp: 0.75, phaseTension: 0.3 * 0.45, magnetStrength: 0 };
const ARMS = [
  { id: 'A', br: 37, ba: 1 },
  { id: 'B', br: 12.25, ba: 1 },
  { id: 'C', br: 37, ba: 0 },
  { id: 'D', br: 37, ba: -1 },
  { id: 'E', br: 37, ba: 0.25 },
  { id: 'F', br: 0, ba: 0 },
];

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = { teeth: false, spin: false };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

/*
  The rim, read on the CPU from the phase field. Bilinear samples along each
  ray from the centre of mass, the outermost crossing of 0.5 placed between
  the two samples either side of it (a read snapped to cells would round a
  tooth of a cell or two to nothing at 192²). Then the rim's Fourier series:
  c_k = Σ r_i e^{−ikθ_i}; for r = r0 + a cos(k(θ − θp)) that is
  (M/2) a e^{−ikθp}, so the amplitude is 2|c_k|/M over the mean radius and
  the teeth's angle is −arg(c_k)/k.
*/
const readRim = (data, n) => {
  let m = 0, mx = 0, my = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = data[i + j * n];
    m += p; mx += p * (i + 0.5) / n; my += p * (j + 0.5) / n;
  }
  const cx = mx / m, cy = my / m;
  const at = (x, y) => {
    const u = x * n - 0.5, v = y * n - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const g = (p, q) => data[Math.min(n - 1, Math.max(0, p)) + Math.min(n - 1, Math.max(0, q)) * n];
    return (1 - a) * (1 - b) * g(i, j) + a * (1 - b) * g(i + 1, j) + (1 - a) * b * g(i, j + 1) + a * b * g(i + 1, j + 1);
  };
  const ds = 0.25 / n, rim = [];
  for (let q = 0; q < RAYS; q++) {
    const t = q / RAYS * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    let r = 0, prev = at(cx, cy);
    for (let d = ds; d < 0.3; d += ds) {
      const v = at(cx + d * c, cy + d * s);
      if (prev >= 0.5 && v < 0.5) r = d - ds + ds * (prev - 0.5) / (prev - v);
      prev = v;
    }
    rim.push(r);
  }
  const mean = rim.reduce((a, b) => a + b, 0) / RAYS;
  const modes = MODES.map((k) => {
    let re = 0, im = 0;
    rim.forEach((r, q) => { const t = k * q / RAYS * 2 * Math.PI; re += r * Math.cos(t); im -= r * Math.sin(t); });
    return { k, amp: 2 * Math.hypot(re, im) / RAYS / mean, angle: -Math.atan2(im, re) / k };
  });
  const lead = modes.reduce((a, b) => (b.amp > a.amp ? b : a));
  return { cx, cy, mean, modes, lead, mass: m };
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
const results = {};
try {
  // 1. The read control: a flower of seven lobes, laid square and laid 10° round.
  const flower = (turn) => page.evaluate(async ({ N, turn }) => {
    await lab.create(N, N);
    lab.addPhase(0.5, 0.5, 0.07, 1.6);
    for (let j = 0; j < 7; j++) {
      const t = j / 7 * 2 * Math.PI + turn;
      lab.addPhase(0.5 + 0.07 * Math.cos(t), 0.5 + 0.07 * Math.sin(t), 0.03, 1.6);
    }
    const f = await lab.phase();
    return { n: f.n, data: f.data };
  }, { N, turn });
  const f0 = readRim(...(({ data, n }) => [data, n])(await flower(0)));
  const f10 = readRim(...(({ data, n }) => [data, n])(await flower(10 * Math.PI / 180)));
  const seven = (r) => r.modes.find((m) => m.k === 7);
  let dTurn = (seven(f10).angle - seven(f0).angle) * 180 / Math.PI;
  dTurn = ((dTurn + 180 / 7) % (360 / 7) + 360 / 7) % (360 / 7) - 180 / 7;
  console.log(`  read control: the flower's leading teeth ${f0.lead.k} (amplitude ${f0.lead.amp.toFixed(3)}), laid 10° round it reads ${dTurn.toFixed(2)}°`);

  /*
    The arms: one drop, the same seeded bumps, a different field. Laid in the
    page, then stepped READ_EVERY at a time from here, each read's rim read
    here, so an arm stops at the read its teeth pass STOP.
  */
  const lay = () => page.evaluate(async ({ N }) => {
    await lab.create(N, N);
    lab.addPhase(0.5, 0.5, 0.12, 0.9);
    // A fixed seed (mulberry32): the same 48 bumps in every arm.
    let s = 0x5c5581d4;
    const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let q = 0; q < 48; q++) {
      const t = rnd() * 2 * Math.PI;
      lab.addPhase(0.5 + 0.081 * Math.cos(t), 0.5 + 0.081 * Math.sin(t), 0.012, 0.005 + 0.01 * rnd());
    }
    const f = await lab.phase();
    return { n: f.n, data: f.data };
  }, { N });
  const advance = (over) => page.evaluate(async ({ over, READ_EVERY }) => {
    await lab.step(READ_EVERY, over);
    const f = await lab.phase();
    return { n: f.n, data: f.data };
  }, { over, READ_EVERY });
  for (const a of ARMS) {
    const t0 = Date.now();
    const over = { ...PLATE, gearBr: a.br, gearBa: a.ba, gearChi: 1 };
    const laid = await lay();
    const rims = [{ step: 0, ...readRim(laid.data, laid.n) }];
    for (let step = READ_EVERY; step <= STEPS; step += READ_EVERY) {
      const f = await advance(over);
      rims.push({ step, ...readRim(f.data, f.n) });
      if (rims.at(-1).lead.amp > STOP) break;
    }
    results[a.id] = { ...a, rims };
    const lead = rims.at(-1).lead;
    console.log(`  ${a.id} (N_Br ${a.br}, N_Ba ${a.ba}) in ${((Date.now() - t0) / 1000).toFixed(0)} s: leading teeth/amplitude by step ${rims.filter((_, i) => i % 4 === 0 || i === rims.length - 1).map((r) => `${r.step}:${r.lead.k}/${r.lead.amp.toFixed(3)}`).join(' ')}; last ${lead.k} teeth at ${(lead.angle * 180 / Math.PI).toFixed(1)}°, mean rim ${rims.at(-1).mean.toFixed(4)}`);
  }

  const R = results;
  const firstRim = R.A.rims[0];
  const counted = Math.max(...firstRim.modes.filter((m) => m.k >= 3 && m.k <= 8).map((m) => m.amp));
  check(`0. the drop is laid as meant: leading amplitude under ${SEED} at a number of teeth outside 3 to 8, every mode from 3 to 8 under half of it, mean rim 0.07 to 0.09, the same in every arm, nothing wrong on the GPU`,
    !gpuErrors.length && ARMS.every((a) => R[a.id].rims[0].lead.amp === firstRim.lead.amp) && firstRim.lead.amp < SEED && (firstRim.lead.k < 3 || firstRim.lead.k > 8)
      && counted < firstRim.lead.amp / 2 && firstRim.mean > 0.07 && firstRim.mean < 0.09,
    gpuErrors[0] ?? `laid: leading ${firstRim.lead.k} teeth at ${firstRim.lead.amp.toFixed(4)}, 3 to 8 at most ${counted.toFixed(4)}, mean rim ${firstRim.mean.toFixed(4)}`);
  check('1. the rim read sees teeth and their angle: a laid 7-lobed flower reads 7 teeth, and laid 10° round reads 10° ± 1.5° round',
    f0.lead.k === 7 && f10.lead.k === 7 && Math.abs(dTurn - 10) <= 1.5,
    `leading ${f0.lead.k} and ${f10.lead.k} teeth (amplitudes ${f0.lead.amp.toFixed(3)}, ${f10.lead.amp.toFixed(3)}); turned ${dTurn.toFixed(2)}°`);
  const most = (id) => Math.max(...R[id].rims.map((r) => r.lead.amp));
  check(`2. the control stays round: with no field no amplitude past ${ROUND} at any read`,
    most('F') < ROUND, `the most ${most('F').toFixed(4)} over ${R.F.rims.at(-1).step} steps`);

  // The teeth when they first stand clear (past TEETH).
  const clear = (id) => R[id].rims.find((r) => r.lead.amp > TEETH) ?? null;
  const said = (id) => { const c = clear(id); return c ? `${id} ${c.lead.k} teeth at step ${c.step}` : `${id} round (most ${most(id).toFixed(3)})`; };
  const inRange = (id, lo, hi) => { const c = clear(id); return !!c && c.lead.k >= lo && c.lead.k <= hi; };
  absent.teeth = absent.spin = ['A', 'B', 'C', 'D', 'E'].every((id) => most(id) < ROUND);
  owedCheck('teeth', `3. the crossed field grows gear teeth: in A, C and D (N_Br 37) the leading amplitude passes ${TEETH} within ${STEPS} steps with 6 to 8 teeth; in B (N_Br 12.25) with 3 to 5, fewer than A's`,
    inRange('A', 6, 8) && inRange('C', 6, 8) && inRange('D', 6, 8) && inRange('B', 3, 5) && clear('B').lead.k < clear('A').lead.k,
    ['A', 'B', 'C', 'D'].map(said).join('; '));

  /*
    The turn: the angle of the teeth A first stood clear with (one number of
    teeth for every arm at N_Br 37, so the four are read alike), unwrapped
    read to read within half a tooth, fitted against steps by least squares
    over the reads from where that mode passes SPIN_FROM. Degrees per hundred
    steps. The unwrap assumes the teeth turn less than half a tooth (180/k
    degrees, 25.7 at seven teeth) between reads, READ_EVERY steps apart: a
    build that turns faster than that would read as slower or backwards, so
    if 'spin' fails on a build whose film plainly turns, read more often
    before doubting the physics.
  */
  const kA = clear('A')?.lead.k ?? 7;
  const turn = (id) => {
    const pts = [];
    let last = null, off = 0;
    for (const r of R[id].rims) {
      const m = r.modes.find((x) => x.k === kA);
      if (m.amp < SPIN_FROM && !pts.length) continue;
      let ang = m.angle * 180 / Math.PI;
      if (last !== null) { const per = 360 / kA; while (ang + off - last > per / 2) off -= per; while (ang + off - last < -per / 2) off += per; }
      last = ang + off;
      pts.push([r.step, last]);
    }
    if (pts.length < 4) return null;
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0), sxy = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0);
    return { rate: 100 * sxy / sxx, reads: pts.length, swept: pts.at(-1)[1] - pts[0][1] };
  };
  const T = Object.fromEntries(['A', 'C', 'D', 'E'].map((id) => [id, turn(id)]));
  const rel = (id) => (T[id] && T.A && T.A.rate ? T[id].rate / T.A.rate : NaN);
  owedCheck('spin', `4. the teeth turn as the cross term says: A turns + (at least 3° over its window), D (the wire reversed) − at 0.75 to 1.33 of A's speed, C (no wire) under 0.15 of it, E (a quarter of A's N_Ba) 0.35 to 0.65 of it`,
    !!(T.A && T.C && T.D && T.E) && T.A.rate > 0 && T.A.swept >= 3 && -rel('D') >= 0.75 && -rel('D') <= 1.33 && Math.abs(rel('C')) < 0.15 && rel('E') >= 0.35 && rel('E') <= 0.65,
    ['A', 'C', 'D', 'E'].map((id) => (T[id] ? `${id} ${T[id].rate.toFixed(2)}°/100 steps over ${T[id].reads} reads (swept ${T[id].swept.toFixed(1)}°)${id === 'A' ? '' : `, ${rel(id).toFixed(2)} of A's`}` : `${id} no teeth to read (${kA} teeth never past ${SPIN_FROM})`)).join('; '));

  const drift = Math.max(...ARMS.map((a) => { const r = R[a.id].rims; return Math.abs(r.at(-1).mass / r[0].mass - 1); }));
  check('5. every arm keeps its ferrofluid: Σφ within 0.5%', drift < 5e-3, `largest drift ${(drift * 100).toFixed(3)}%`);
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
