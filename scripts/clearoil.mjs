#!/usr/bin/env node
/**
 * Whether Clear leaves bare glass until the next pour (PLAN 37x-12p).
 *
 *   npm run clearoil
 *   npm run clearoil -- --owed=off,stale,bare      (while they are not built)
 *
 * What was decided. A press of Clear takes the oil beads with the liquid (37x-12o, `npm run
 * clearbeads`), and in a look whose Beads dial is up the bead step lays a new carpet within half a
 * second, on a dish with nothing in it. At a client's show the next thing on that dish is the
 * logo, and it is meant to land on clean glass. The owner was asked whether the look's own oil
 * should stay off until the next pour and said yes (2027-01-02). It is also what the glass does:
 * wiped clean it stays clean, and oil is on it again when somebody pours again.
 *
 * A second hand does the same thing and was found while this was written. The housekeeping stage
 * (`makeHouse`, src/engine/frame/house.ts) drops a dose of dye in the middle of the lead plate
 * about every five seconds while that plate is empty. It is there so a show never opens on a black
 * screen, and after a Clear it pours on the glass somebody has just wiped. It would also end the
 * hold on the beads by itself, as it reads like a pour. So the two go together.
 *
 * What is held. Three of the app's own stages run here in the frame's own order (loop.ts): the
 * drain and clear (`makeDrain`), the bead step (`stepPlateBeads`), the housekeeping (`makeHouse`),
 * on the app's own bead field and its own solver class with no GPU under it, sixty frames a
 * second. Nothing round them runs, so nothing here pours but what a line says pours.
 *
 *   `off`    Ten seconds after a Clear with no pour, no bead has been on the glass. Pressed at four
 *            places in the bead step's half-second count, or a hold could pass by luck.
 *   `stale`  The same when the last reading of the old liquid lands after the press. With a GPU the
 *            plate's dye is read back a few frames late, so for up to a dozen frames after a Clear
 *            the dish can read full. That is the old plate and not a pour.
 *   `bare`   In those ten seconds the housekeeping pours nothing.
 *
 * Round them, true today and to stay true: a pour brings the beads back within a second and a
 * half, also when it comes two frames after the press, where the dish is never read dry; a look
 * laid after a Clear gets its beads and its safety dose, though it is laid with no dye (every lay
 * goes through the solver's own `clearAll`, src/engine/lay.ts, so that is what ends the hold); an
 * empty dish nobody has cleared still gets its safety dose; Clear on an upper layer takes nothing
 * off the plate. A build that holds the beads for good fails these.
 *
 * The controls are this file's own frames, which answer the press themselves. One holds both hands off until the dish has read wet for
 * half a second running, and must pass every line. One never lets go and must fail the pour; one
 * lets go at the first wet frame and must fail `stale`.
 *
 * What it does not see: whether the hold survives a solver being remade (a grid change, a lost
 * device), and pours that lay no dye (ferrofluid). No look with beads carries ferrofluid today.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix. A line is owed only for today's miss.
 */
import { makeRng, setShowSeed } from '../src/lib/rng.ts';

// The solver's class reads the browser's GPU flags as it loads, and node has none. No GPU is made
// here, so the numbers only have to be there; loaded after them, which a plain import would not be.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, COPY_SRC: 4, COPY_DST: 8, UNIFORM: 64, STORAGE: 128 };
const { makeDrain } = await import('../src/engine/frame/drain.ts');
const { makeHouse } = await import('../src/engine/frame/house.ts');
const { stepPlateBeads } = await import('../src/sim/beadStep.ts');
const { FluidSimulation } = await import('../src/sim/fluidSimulation.ts');
const { GRID_SIZE } = await import('../src/sim/constants.ts');
const { BeadField } = await import('../src/lib/beads.ts');

// Where a carpet's patches lie comes from the show's seed and not from the field's own dice.
setShowSeed(20270102);

const IDS = ['off', 'stale', 'bare'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const FPS = 60, TEN = 10 * FPS, STALE = 12, BACK = 1.5 * FPS;
/** Acid Trip's dial. The rest at what a plate with no look says. */
const SETTINGS = { hueJourney: 0, beads: 0.18, beadDrops: 0, viscosity: 'thin', gapThickness: 0.45, thinGap: 1, blendMode: 'screen' };
const PALETTE = [{ r: 255, g: 80, b: 20 }];
const wet = (sim) => sim.readDensity.some((d) => d > 0.001); // the housekeeping's own test of empty
const mass = (sim) => sim.readDensity.reduce((a, d) => a + d, 0);
/** A pour: a pool of dye wide enough to be seen, through the solver's own door. */
const pour = (sim) => { for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y <= 144) sim.addDensity(GRID_SIZE / 2 + x, GRID_SIZE / 2 + y, 0.5, 1, 0.3, 0.1); };

/** The plate with two layers, full of liquid, and the three stages. `phase`: the bead step's count at the start. */
function plate(hold, phase = 0) {
  const sims = [0, 1].map(() => new FluidSimulation(GRID_SIZE, 0, 0, 0.1));
  const beads = new BeadField(GRID_SIZE, makeRng(20270102, 'clearoil')); // the same carpet every run
  const box = (current) => ({ current });
  const refs = {
    fluidsRef: box(sims), drainFrameRef: box(0), harmonyRef: box([0]), harmonyLockRef: box([0]), presetContractRef: box(null),
    harmonyFromContract: () => [0], bubblesRef: box({ clear() {} }), beadsRef: box(beads), macroCamRef: box({ reset() {} }),
    activeLayerRef: box(0), dropMoveRef: box([]), drainTriggerRef: box(0), lastDrainTrigger: box(0), clearTriggerRef: box(0), lastClearTrigger: box(0),
    // The plates are not turning, so the housekeeping reads none of the turning's refs.
    isActiveRef: box(false),
  };
  const drain = makeDrain(refs), house = makeHouse(refs);
  const p = { sims, lead: sims[0], beads, refs, t: 0, n: phase, held: null, doses: 0 };
  const add = p.lead.addDensity.bind(p.lead), wipe = p.lead.clearAll.bind(p.lead);
  let inHouse = false;
  p.lead.addDensity = (...a) => { if (inHouse) p.doses++; return add(...a); };
  p.lead.clearAll = () => { p.held = null; wipe(); }; // for the controls: a lay ends their hold
  /** One frame. `late`: an old reading of the plate that lands in it. */
  p.frame = (late) => {
    p.t += 1 / FPS;
    const pressed = refs.clearTriggerRef.current > refs.lastClearTrigger.current && refs.activeLayerRef.current === 0;
    if (hold && pressed) {
      // A control wipes the plate itself, so the app's own hold, once there is one, never starts
      // and a wrong control goes on being wrong.
      refs.lastClearTrigger.current = refs.clearTriggerRef.current;
      p.lead.clearAll(); beads.clear(); p.held = 0;
    }
    drain(SETTINGS, 1);
    if (late) p.lead.density.set(late);
    if (p.held !== null) { p.held = wet(p.lead) ? p.held + 1 : 0; if (p.held >= hold) p.held = null; }
    // A frame off the half-second count is a bead step that lays nothing.
    if (stepPlateBeads(beads, p.lead, SETTINGS, [0], PALETTE, 0, p.held !== null ? 1 : p.n, true, 1 / FPS, 0, 0)) p.n++;
    inHouse = true;
    if (p.held === null) house(null, SETTINGS, {}, null, 1 / FPS, p.t);
    inHouse = false;
  };
  p.clear = (layer = 0) => { refs.activeLayerRef.current = layer; refs.clearTriggerRef.current++; };
  return p;
}
/** A full plate that has run long enough to have its carpet. */
function full(hold, phase) {
  const p = plate(hold, phase);
  pour(p.lead); pour(p.sims[1]);
  for (let i = 0; i < 40; i++) p.frame();
  p.had = p.beads.beads.length; p.doses = 0;
  return p;
}
/** Frames until the beads are back, or null after ten seconds. */
const untilBack = (p, n = TEN) => { for (let i = 1; i <= n; i++) { p.frame(); if (p.beads.beads.length) return i; } return null; };

/** A Clear and ten seconds with no pour, at four places in the bead step's count. */
function afterClear(hold, late) {
  const runs = [0, 9, 19, 29].map((phase) => {
    const p = full(hold, phase), old = p.lead.density.slice(), r = { had: p.had, most: 0, first: null, dye: 0, doses: 0, dry: null };
    p.clear();
    for (let i = 1; i <= TEN; i++) {
      const showing = late && i <= STALE;
      p.frame(showing ? old : undefined);
      if (late && i === STALE) p.lead.density.fill(0); // the next reading is of the cleared plate
      if (p.beads.beads.length > r.most) { r.most = p.beads.beads.length; r.first ??= i; }
      if (!showing) r.dye = Math.max(r.dye, mass(p.lead));
    }
    r.doses = p.doses;
    return r;
  });
  const each = (k) => runs.map((r) => r[k]).join(', ');
  return { runs, none: runs.every((r) => r.had > 0 && r.most === 0), today: runs.every((r) => r.most > 0 && r.first <= 31),
    says: `of ${each('had')} beads before the press, at most ${each('most')} in the ten seconds after${runs.some((r) => r.first) ? `, the first at frame ${each('first')}` : ''}` };
}
/** A pour `wait` frames after a Clear: the frames until beads are back. With `late`, the old reading lands until the pour. */
function thenPour(hold, wait, late) {
  const p = full(hold, 7), old = p.lead.density.slice();
  p.clear();
  for (let i = 0; i < wait; i++) p.frame(late ? old : undefined);
  pour(p.lead); p.beads.clear(); // count from the pour, whatever was there
  return untilBack(p);
}
/** A look laid with no dye three seconds after a Clear: the frames until beads, and the doses in the next ten seconds. */
function thenLook(hold) {
  const p = full(hold, 7);
  p.clear();
  for (let i = 0; i < 3 * FPS; i++) p.frame();
  p.lead.clearAll(); p.beads.clear(); p.doses = 0;
  const back = untilBack(p);
  for (let i = 0; i < TEN; i++) p.frame();
  return { back, doses: p.doses };
}
const soon = (n) => n !== null && n <= BACK;
const at = (n) => n === null ? 'never in ten seconds' : `after ${n} frames`;

// ── The controls: this file's hold, and two wrong ones ──
{
  const a = afterClear(30, false), s = afterClear(30, true), dye = Math.max(...a.runs.map((r) => r.dye)), b = thenPour(30, 3 * FPS), q = thenPour(30, 2, true), l = thenLook(30);
  check('control: a hold that lets go once the dish has read wet for half a second passes every line', a.none && s.none && dye === 0 && soon(b) && soon(q) && soon(l.back) && l.doses > 0,
    `${a.says}; late reading, at most ${Math.max(...s.runs.map((r) => r.most))}; dye ${dye}; pour ${at(b)}, pour at once ${at(q)}; new look ${at(l.back)}, safety doses ${l.doses}`);
  const n = thenPour(Infinity, 3 * FPS);
  check('control: a hold that never lets go fails the pour', !soon(n), `beads back ${at(n)}`);
  const f = afterClear(1, true);
  check('control: a hold that lets go at the first wet frame fails the late reading', !f.none, f.says);
}

// ── Held today ──
{
  const e = plate(0); for (let i = 0; i < 6 * FPS; i++) e.frame();
  check('an empty dish nobody has cleared gets its safety dose and its beads', e.doses > 0 && wet(e.lead) && e.beads.beads.length > 0, `${e.doses} in six seconds, ${e.beads.beads.length} beads`);
  const b = thenPour(0, 3 * FPS), q = thenPour(0, 2, true);
  check('a pour after a Clear brings the beads back within a second and a half', soon(b), at(b));
  check('so does a pour two frames after the press, with the old reading still landing', soon(q), at(q));
  const l = thenLook(0);
  check('a look laid after a Clear gets its beads and its safety dose', soon(l.back) && l.doses > 0, `beads ${at(l.back)}, safety doses ${l.doses}`);
  const u = full(0, 7); u.clear(1); u.frame();
  const upper = { dye: mass(u.sims[1]), plate: mass(u.lead), beads: u.beads.beads.length };
  for (let i = 0; i < 2 * FPS; i++) u.frame();
  check('Clear on an upper layer takes nothing off the plate', upper.dye === 0 && upper.plate > 0 && upper.beads === u.had && u.beads.beads.length > 0, `upper layer ${upper.dye} dye, plate ${upper.plate.toFixed(0)}, ${upper.beads} of ${u.had} beads, ${u.beads.beads.length} two seconds on`);
}

// ── The app ──
{
  const a = afterClear(0, false), s = afterClear(0, true);
  owing('off', 'after a Clear no bead is on the glass until something is poured', a.none, a.says, a.today);
  owing('stale', 'nor when a late reading of the old liquid lands after the press', s.none, s.says, s.today);
  const dye = Math.max(...a.runs.map((r) => r.dye)), doses = a.runs.map((r) => r.doses);
  owing('bare', 'and the app pours no dye of its own on the cleared dish', dye === 0 && doses.every((n) => n === 0), `${doses.join(', ')} doses in ten seconds, ${dye.toFixed(1)} dye on the plate`, doses.every((n) => n > 0));
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
