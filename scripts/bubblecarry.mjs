#!/usr/bin/env node
/**
 * Off the thin gap, everything the liquid holds keeps its plate total while
 * a bubble is put down, drifts, grows and pops (PLAN 38h-16z, 38h-16ab,
 * 38h-16ag).
 *
 *   npm run bubblecarry    (the lab: any adapter that computes)
 *
 * What this reads. A bubble is air: it has no dye in it, no poured liquid
 * and no chemistry, and it makes none and destroys none. It only pushes the
 * liquid out of the column it stands in, and a 2 mm layer levels in well
 * under a frame, so what it pushed out goes into the level of the whole
 * plate. So whatever a bubble does, the plate's total of each thing the
 * liquid carries is a number that must not move. `npm run bubbleair` and
 * `npm run bubblelevel` read that for the dye, for a bubble that drifts and
 * one that stands. Nothing read it for the two other families the old
 * plate's step carries beside the dye (a poured liquid's share in
 * `liquids0` and `liquids1`, and the chemistry's species), and nothing read
 * a bubble that grows. PLAN 38h-16z asks for the first: "read their totals
 * with Thin Gap off". This file is that reading, for every field and every
 * thing a bubble does, so the PR that gives them a carry that conserves has
 * a number to move and one bar to meet.
 *
 * The rig. A plate of 128 cells with Thin Gap off and Bubble Clearing at 1,
 * the Classic look's own time step and advection. One pool of radius 0.3
 * at the middle holds all three: dye, a poured liquid (body 0.5) with a
 * light one over it (weight -0.5, so both of the liquids' fields hold
 * something) and the chemistry's reagent. Five runs, each on a fresh plate:
 *   none    sixty steps with no bubble at all (the control);
 *   drift   a bubble of radius 0.04 crosses from x 0.4 to 0.6 in sixty steps
 *           (bubbleair's own drift, about 0.43 of a cell a step);
 *   slow    the same bubble from 0.48 to 0.52 (a twelfth of a cell a step);
 *   stand   a bubble of radius 0.05 stands sixty steps at the middle, and
 *           then pops and the plate runs thirty more;
 *   grow    a bubble at the middle grows from radius 0.005 to 0.05.
 * Each reading is the change in one field's plate total as a percentage of
 * that total, worst channel of the ones that hold anything. "Put-down" is
 * the first step a bubble is there (before to after); "since" is from after
 * that step to the sixtieth, so a drift's line is the drift and not the
 * put-down it began with; "the pop alone" is from the sixtieth step to
 * thirty steps after the pop. The bar is bubbleair's: a tenth of a per cent.
 *
 * What it reads now that nothing is owed (2026-12-25, later the same day,
 * the old plate's carry crossing cell faces: src/gpu/fluid/airCarry.ts,
 * PLAN 38h-16ag). Worst channel, per cent of the plate's total:
 *                      dye       poured liquid   chemistry
 *   none               -0.003     0.000           0.000
 *   put-down            0.000    +0.001           0.000
 *   standing            0.000    -0.001           0.000
 *   popped              0.000    -0.001           0.000
 *   the pop alone       0.000     0.000           0.000
 *   put-down, r 0.04    0.000    -0.001           0.000
 *   drift, since        0.000    +0.003           0.000
 *   slow drift, since   0.000    +0.007           0.000
 *   growth              0.000    +0.001           0.000
 *
 * What main read before that, and why three ids were owed (software WebGPU,
 * the day this was written; the run prints every channel, so trust its lines
 * over either table). Worst channel, per cent of the plate's total:
 *                      dye       poured liquid   chemistry
 *   none               -0.003     0.000           0.000
 *   put-down           +0.055    +0.006          +0.038
 *   standing           -0.001     0.000           0.000
 *   popped             +0.053    +0.006          +0.038
 *   the pop alone       0.000     0.000           0.000
 *   put-down, r 0.04   +0.033    +0.010          -0.012
 *   drift, since       -0.019    -0.601          -4.283
 *   slow drift, since  -0.017    -0.785          -4.534
 *   growth             +0.573    -0.402          -0.339
 * The story those first numbers told, in the words of that day (docs/plan/log/2026-12/25-bubble-carry-totals.md
 * has the full account):
 *   liquids, chem (38h-16z). The dye under a bubble has its own carry
 *     (`macCormackAir`, PR 2258: per unit of liquid, the flow's divergence
 *     held to nothing near where the air moved) and the exclusion that puts
 *     what the air displaced into the level. A poured liquid and the
 *     chemistry have neither: they go through the plain conserving kernel
 *     along a flow whose divergence at a bubble's edge is the air's and not
 *     the liquid's, and lose a few tenths of a per cent to a drifting
 *     bubble. Giving them the dye's carry and exclusion (the fix 38h-16z
 *     names) was built and measured: the drift loss went, and put-down and
 *     growth went from inside the bar to far outside it, because of the
 *     next line. It was not shipped.
 *   grow (38h-16ag). A bubble that grows adds half a per cent to the dye on
 *     main. The projection gives the flow a source where air arrives and a
 *     sink over the whole plate (the level rising): both are the air's
 *     displacement. The exclusion then does that same displacement exactly.
 *     The carry runs between the two along the spreading flow and copies
 *     the cells beside the bubble outwards, so the dye is displaced twice.
 *     A drift's source and sink nearly cancel, which is why the dye's drift
 *     holds and its growth does not. The same double count is what made the
 *     poured liquid and the chemistry worse under the dye's carry. Taking it
 *     out needs a carry that moves amounts across cell faces at the faces'
 *     own velocities, which the old plate's cell-centred projection does not
 *     have (38h-16ab's second reading: move the projection to faces).
 * Each line under an id is printed as owed while what it is owed for is
 * absent (the convention of bubbleair.mjs, timers.mjs and liveshow.mjs): the
 * PR that builds an item takes its id out of `--owed` in scripts/checks.json
 * and never edits a line or a bar. An owed line that passes is red ("no
 * longer owed"), and a build that is there and misses is red, owed or not.
 * "Absent" is read from the source with its comments taken out: `liquids`
 * and `chem` while `carryOpen` still sends them through the plain kernel,
 * `grow` while the dye's carry still has its hold (`airMovedNear`). Owed
 * is an excuse for missing the bar and not for getting worse: each owed
 * line is also held to one and a half times what main left on it (`LEFT`).
 *
 * How it cannot pass while measuring nothing (42 lines; the seven owed at first are held now).
 * The pool is read before any bubble: every channel the lines name must
 * hold something and no other channel may (a rig whose pour or reagent call
 * quietly did nothing would read 0% for ever, and a channel that thinned
 * would drop out of the worst-channel lines without a word). A total that
 * does not come back as a number throws; it is never read as 0%. The plate
 * must be the old one (the run throws if the thin gap is live). The run
 * with no bubble must hold every total to 0.02%, so a loss the bubble lines
 * print is the bubble's. Each bubble must be on the plate: the dye in the
 * cell at its middle is under a fifth of what stood there after sixty
 * steps, and on the standing bubble's first step too, where the put-down is
 * read (a bubble the solver never drew would hold every total perfectly);
 * after the pop that cell is back above half. And a field that is never
 * carried keeps its total perfectly, so the drifting bubble must move each
 * channel, cell by cell, by a measured share of its total and by more than
 * the plate with no bubble moves it.
 */
import { openLab } from './lab.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The bar for a plate total, in per cent of that total: bubbleair's bar for the dye's drift. */
const KEPT = 0.1;
/** With no bubble the carry is the plain conserving one: what it loses is the half floats' rounding (0.003% measured). */
const QUIET = 0.02;
/** A channel is read when its total over the plate, before any bubble, is at least this (128² cells; the pool's cells hold tenths). */
const HOLDS = 50;
/** A bubble is on the plate when the dye at its middle is under this share of what stood there, and gone when it is back over BACK. */
const EMPTY = 0.2;
const BACK = 0.5;
/**
 * What main leaves on each owed line, in per cent, as this check read it the day it was written (the
 * table above). An owed line is excused for missing the bar, not for getting worse: past WORSE times
 * its figure here it is red. WORSE is wide because the figures were read on software WebGPU and
 * another adapter rounds its half floats differently; the faults it is there for are several times, not half again
 * (the dye's carry given to the chemistry took a growing bubble's line from 0.34% to 20.6%).
 */
const LEFT = {
  'poured liquid/drift': 0.601, 'poured liquid/slow': 0.785, 'poured liquid/grow': 0.402,
  'chemistry/drift': 4.283, 'chemistry/slow': 4.534, 'chemistry/grow': 0.339,
  'dye/grow': 0.573,
};
const WORSE = 1.5;
/**
 * The dye's drift is held, at 0.019% and 0.017%. KEPT is the bar a plate is judged by, and the faults
 * the carry's own comments record sit under it (the divergence not held: -0.083%; held at the cell
 * alone: -0.050%), so a second, tighter line says the drift is no worse than twice what it reads today.
 */
const DYE_DRIFT_LEFT = 0.04;
/**
 * The channels that hold something on this pool, by name. Each must total HOLDS before any bubble
 * and no other may: a seed that thinned (the chemistry's second channel totals 94.6 and carries the
 * worst reading on the page) or a field that stopped being poured would otherwise drop out of every
 * line without a word.
 */
const EXPECT = {
  dye: ['dye.0', 'dye.1', 'dye.2', 'dye.3'],
  'poured liquid': ['liquids0.1', 'liquids1.1'],
  chemistry: ['chem.0', 'chem.1', 'chem.2'],
};
/**
 * A field that is never carried keeps its total perfectly, so a total kept proves nothing about a
 * field until it is shown to move. Under the drifting bubble each of these channels must change, cell
 * by cell, by at least STIRRED of its total (summed |after - before| over the sixty steps, over the
 * total at put-down), and by more than it changes with no bubble on the plate. Measured the day this
 * was written: the dye 0.039, the poured liquids 0.007 and 0.010, the chemistry 0.007, 0.063 and
 * 0.008, and 0.0000 for every one of them with no bubble. The floor is under half the smallest.
 */
const STIRRED = 0.003;

const IDS = ['liquids', 'chem', 'grow'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  ok ? passed++ : failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** `mainState`: what the line is owed for is absent, which is the only state an owed line is excused in. */
const line = (id, name, ok, detail, mainState, worst, left) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  if (!(left > 0)) return check(name, false, `${detail}; owed, but LEFT has no figure for it`);
  if (!(Math.abs(worst) <= left * WORSE)) return check(name, false, `${detail}; owed, but worse than main left it (${left}%, and ${WORSE} times that is the ceiling)`);
  console.log(` owed  ${name} — ${detail} (main left ${left}%)`);
};

// ── What is built, read from the source with its comments taken out ──
const uncomment = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const source = (p) => uncomment(readFileSync(join(ROOT, p), 'utf8'));
const carrySrc = source('src/gpu/fluid/airCarry.ts');
const open = carrySrc.slice(carrySrc.indexOf('carryOpen('));
const openBody = open.slice(0, open.indexOf('\n  }'));
/*
  Each of the three is the whole of main's state, not a line that happens to be there. A build of
  38h-16z that kept the plain call in an `else`, or beside an air carry, or changed what
  `carryLiquid` does with 'mac', must read as built, so that a miss is red and not owed:
  the plain call has to be a statement of `carryOpen` itself (four spaces in), the air carry has to
  be called once in it and on the dye, and `carryLiquid`'s 'mac' line has to be the plain kernel.
*/
const airCalls = openBody.match(/carryAir\(/g)?.length ?? 0;
const dyeOnAir = /this\.carryAir\(pass, this\.dye, disp\);/.test(openBody) && airCalls === 1;
const macIsPlain = /if \(how === 'mac'\) \{ this\.macCormack\(pass, f, this\.velForced, disp, 'dye'\); return; \}/.test(source('src/gpu/fluid/passes.ts'));
/** The poured liquids still go through the plain kernel whether or not there is air (38h-16z not built). */
const plainLiquids = dyeOnAir && macIsPlain && /^ {4}this\.carryLiquids\(pass, 'mac', null, disp\);$/m.test(openBody);
/** So does the chemistry. */
const plainChem = dyeOnAir && /^ {4}if \(this\.chemLive\) this\.macCormack\(pass, this\.ensureChem\(\), this\.velForced, disp, 'dye'\);$/m.test(openBody);
/**
 * The dye is on the air carry and that carry still holds the divergence near where the air moved
 * (38h-16ab, 38h-16ag not built): the kernel's divergence line uses `airMovedNear`, which is more
 * than the function still standing in the file.
 */
const hold = dyeOnAir && /let div = select\([^;]*, airMovedNear\(q\)\);/.test(source('src/gpu/wgsl/fluid/macCormackAir.ts'));

/**
 * One run on a fresh plate, in the page. Returns each field's four channel
 * totals before any bubble (`t0`), after the first step (`put`), after the
 * sixtieth (`held`) and, for the run that pops, thirty steps after the pop
 * (`popped`), with the dye in the cell at the bubble's last middle at each
 * of those moments.
 */
const runIn = (page, cfg) => page.evaluate(async (cfg) => {
  const N = 128, L = 128, STEPS = 60;
  const look = lab.look('classic').settings;
  const DT = look.globalSpeed * 0.2;
  const over = { thinGap: 0, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection, bubbleClear: 1 };
  await lab.create(N, L);
  const s = lab.solver();
  lab.dyeDisc(0.5, 0.5, 0.3, [0.2, 0.5, 0.9], 1);
  s.addLiquidDrop(0.5, 0.5, 0.3, { body: 0.5 }, 1);
  // A light liquid over the same pool, so the second of the two fields holds something too
  // (its lightness goes in liquids1; a heavy one's weight would go in liquids0).
  s.addLiquidDrop(0.5, 0.5, 0.3, { weight: -0.5 }, 1);
  s.addReagent(0.5, 0.5, 0.3, 1, 0);
  lab.flush(DT);
  await lab.step(5, over);
  const where = (k) => {
    const u = k / (STEPS - 1);
    if (cfg.kind === 'drift') return { x: 0.4 + 0.2 * (k / STEPS), y: 0.5, r: 0.04 };
    if (cfg.kind === 'slow') return { x: 0.48 + 0.04 * u, y: 0.5, r: 0.04 };
    if (cfg.kind === 'grow') return { x: 0.5, y: 0.5, r: 0.005 + 0.045 * u };
    return { x: 0.5, y: 0.5, r: 0.05 };
  };
  const last = where(STEPS - 1);
  const cell = (Math.min(L - 1, Math.floor(last.y * L)) * L + Math.min(L - 1, Math.floor(last.x * L))) * 4;
  let cells = null;
  const sums = async () => {
    const out = {};
    cells = {};
    const tot = (name, d, n) => {
      const t = [0, 0, 0, 0];
      for (let k = 0; k < n * n; k++) for (let c = 0; c < 4; c++) t[c] += d[k * 4 + c];
      out[name] = t;
      cells[name] = { d: Float32Array.from(d), n };
    };
    const dye = await s.readField('dye');
    tot('dye', dye, L);
    out.middle = dye[cell] + dye[cell + 1] + dye[cell + 2];
    tot('liquids0', await s.readField('liquids0'), L);
    tot('liquids1', await s.readField('liquids1'), L);
    const c = await s.readChemistry('chem');
    // A plate with no chemistry would otherwise total nothing and be read as a channel that holds nothing.
    if (!c) throw new Error('the solver has no chemistry field to read after addReagent');
    tot('chem', c.data, c.n);
    return out;
  };
  const t0 = await sums();
  let put = null, putCells = null;
  for (let k = 0; k < STEPS; k++) {
    const at = where(k);
    if (cfg.kind !== 'none') s.setBubbles(new Float32Array([at.x, at.y, at.r, 1]), 1, 0.25, new Float32Array(4));
    await lab.step(1, over);
    if (k === 0) { put = await sums(); putCells = cells; }
  }
  const held = await sums();
  // How far each channel moved, cell by cell, between the first step and the sixtieth, as a share of
  // what it held at the first: the proof that a field whose total kept was carried at all.
  const stir = {};
  for (const name of Object.keys(cells)) {
    const a = putCells[name].d, b = cells[name].d, t = [0, 0, 0, 0];
    for (let k = 0; k < a.length; k++) t[k % 4] += Math.abs(b[k] - a[k]);
    stir[name] = t.map((v, c) => (put[name][c] > 0 ? v / put[name][c] : 0));
  }
  // The whole check is about the plate with Thin Gap off; a plate that came up thin would empty the
  // bubble's middle just as well and every line would be read off the other carry.
  if (lab.thinLive()) throw new Error('the plate is on the thin gap: this check reads the old plate');
  let popped = null;
  if (cfg.pop) {
    s.setBubbles(new Float32Array(4), 0, 0.25, new Float32Array(4));
    await lab.step(30, over);
    popped = await sums();
  }
  return { t0, put, held, popped, stir };
}, cfg);

/** The families the old plate's step carries, each a list of [field, channel]: the channels EXPECT names. */
const FAMILIES = Object.fromEntries(Object.entries(EXPECT).map(([family, names]) => [family, names.map((n) => [n.split('.')[0], Number(n.split('.')[1])])]));
/** Every channel of every field a run reads, to find one that holds something and is in no family. */
const FIELDS = { dye: 'dye', liquids0: 'poured liquid', liquids1: 'poured liquid', chem: 'chemistry' };
const f3 = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(3)}%`;
/**
 * The change from `a` to `b` in one family, as per cent of what stood there
 * before any bubble (`t0`): the worst channel of the ones that hold
 * anything, and every such channel written out.
 */
const moved = (r, family, a, b) => {
  const each = FAMILIES[family].map(([f, c]) => {
    // Every run pours the same pool, so a channel that held something in one holds it in all; and a
    // total that is not a number compares false with every bar, which would read as nothing lost.
    if (!(r.t0[f][c] >= HOLDS)) throw new Error(`${f}.${c} totals ${r.t0[f][c]} before any bubble, under ${HOLDS}`);
    const pct = (100 * (b[f][c] - a[f][c])) / r.t0[f][c];
    if (!Number.isFinite(pct)) throw new Error(`${f}.${c} went from ${a[f][c]} to ${b[f][c]}: not a number to judge`);
    return { name: `${f}.${c}`, pct };
  });
  const worst = each.reduce((w, e) => (Math.abs(e.pct) > Math.abs(w) ? e.pct : w), 0);
  return { worst, n: each.length, text: each.map((e) => `${e.name} ${f3(e.pct)}`).join(', ') };
};

let opened = null;
try {
  opened = await openLab();
  const page = opened.page;
  const run = {};
  for (const [name, cfg] of [['none', { kind: 'none' }], ['drift', { kind: 'drift' }], ['slow', { kind: 'slow' }], ['stand', { kind: 'stand', pop: true }], ['grow', { kind: 'grow' }]]) run[name] = await runIn(page, cfg);

  // ── The controls: the pool is there, the plate is quiet without a bubble, each bubble is on the plate ──
  const pool = run.none.t0;
  for (const family of Object.keys(FAMILIES)) {
    const thin = FAMILIES[family].filter(([f, c]) => !(pool[f][c] >= HOLDS));
    check(`the pool holds ${family} in every channel the lines read`, thin.length === 0, FAMILIES[family].map(([f, c]) => `${f}.${c} ${pool[f][c].toFixed(1)}`).join(', '));
  }
  {
    const named = new Set(Object.values(EXPECT).flat());
    const stray = Object.keys(FIELDS).flatMap((f) => [0, 1, 2, 3].filter((c) => !named.has(`${f}.${c}`) && !(Math.abs(pool[f][c]) < HOLDS)).map((c) => `${f}.${c} ${pool[f][c].toFixed(1)}`));
    check('and no channel that holds something is left out of them', stray.length === 0, stray.join(', ') || 'none');
  }
  for (const family of Object.keys(FAMILIES)) {
    const m = moved(run.none, family, run.none.t0, run.none.held);
    check(`with no bubble, sixty steps keep the ${family} to ${QUIET}%`, m.n > 0 && Math.abs(m.worst) < QUIET, m.text);
  }
  for (const name of ['drift', 'slow', 'stand', 'grow']) {
    const r = run[name];
    const left = r.held.middle / r.t0.middle;
    check(`${name}: the bubble is on the plate (the dye at its middle is under ${EMPTY} of what stood there)`, r.t0.middle > 0 && left < EMPTY, left.toFixed(3));
  }
  {
    // The put-down lines read the first step, so the bubble has to be on the plate by the end of it.
    const r = run.stand;
    const left = r.put.middle / r.t0.middle;
    check(`stand: and it is there on its first step, where the put-down is read`, r.t0.middle > 0 && left < EMPTY, left.toFixed(3));
  }
  {
    const r = run.stand;
    const back = r.popped.middle / r.t0.middle;
    check(`stand: thirty steps after the pop the dye at its middle is back over ${BACK}`, back > BACK, back.toFixed(3));
  }

  // ── The fields are carried: a total that keeps because nothing moved it is not a total kept ──
  for (const family of Object.keys(FAMILIES)) {
    const each = FAMILIES[family].map(([f, c]) => ({ name: `${f}.${c}`, drift: run.drift.stir[f][c], none: run.none.stir[f][c] }));
    const ok = each.every((e) => Number.isFinite(e.drift) && Number.isFinite(e.none) && e.drift >= STIRRED && e.drift > e.none);
    check(`the drifting bubble moves the ${family}, cell by cell, by ${STIRRED} of its total and by more than a plate with no bubble moves`, ok, each.map((e) => `${e.name} ${e.drift.toFixed(4)} (no bubble ${e.none.toFixed(4)})`).join(', '));
  }

  // ── The readings: each family's plate total through everything a bubble does ──
  const reads = [
    ['a bubble put down (radius 0.05, its first step)', 'stand', 't0', 'put', 'put'],
    ['a bubble standing sixty steps', 'stand', 'put', 'held', 'stand'],
    ['a bubble popped, thirty steps on (from before it was put down)', 'stand', 't0', 'popped', 'pop'],
    ['the pop alone (from the sixtieth step to thirty steps on)', 'stand', 'held', 'popped', 'pop'],
    ['a smaller bubble put down off the middle (radius 0.04, the drift\'s first step)', 'drift', 't0', 'put', 'put'],
    ['a bubble drifting 0.43 of a cell a step, sixty steps since put-down', 'drift', 'put', 'held', 'drift'],
    ['a bubble drifting a twelfth of a cell a step, sixty steps since put-down', 'slow', 'put', 'held', 'drift'],
    ['a bubble growing from radius 0.005 to 0.05', 'grow', 't0', 'held', 'grow'],
  ];
  for (const family of Object.keys(FAMILIES)) {
    for (const [what, name, a, b, kind] of reads) {
      const r = run[name];
      const m = moved(r, family, r[a], r[b]);
      const ok = m.n > 0 && Math.abs(m.worst) < KEPT;
      const title = `${family}: ${what}, the plate's total kept to ${KEPT}%`;
      const left = LEFT[`${family}/${name}`];
      // A growing bubble's line is owed for the hold (38h-16ag), and a poured liquid's or the
      // chemistry's for the plain kernel as well: either state standing is main's.
      if (kind === 'grow') line('grow', `38h-16ag: ${title}`, ok, m.text, family === 'dye' ? hold : hold || (family === 'chemistry' ? plainChem : plainLiquids), m.worst, left);
      else if (kind === 'drift' && family === 'poured liquid') line('liquids', `38h-16z: ${title}`, ok, m.text, plainLiquids, m.worst, left);
      else if (kind === 'drift' && family === 'chemistry') line('chem', `38h-16z: ${title}`, ok, m.text, plainChem, m.worst, left);
      else check(title, ok, m.text);
      if (kind === 'drift' && family === 'dye') check(`dye: the same drift, no worse than twice what it read when this was written (${DYE_DRIFT_LEFT}%)`, Math.abs(m.worst) < DYE_DRIFT_LEFT, f3(m.worst));
    }
  }
} catch (e) {
  check('the lab ran', false, e.message.slice(0, 300));
} finally {
  await opened?.close();
}
console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed (owed lines printed as owed)`);
process.exit(failed ? 1 : 0);
