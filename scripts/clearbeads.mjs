#!/usr/bin/env node
/**
 * Whether Clear and Drain take the oil beads with the liquid (PLAN 37x-12o).
 *
 *   npm run clearbeads
 *   npm run clearbeads -- --owed=clear,drain,wired      (while they are not built)
 *
 * What was reported. In Acid Trip, a press of Clear empties the dish of dye and leaves its oil
 * beads standing on bare glass: the old drops, grown and merged and dyed by the show so far, over
 * a plate that is meant to be clean for the next pour (the logo, at a client's show).
 *
 * Why. The stage that answers Drain and Clear (`makeDrain`, src/engine/frame/drain.ts) clears each
 * layer's solver, the pour map and the bubbles, and was never handed the bead field. The beads are
 * drops of oil lying on the plate's liquid. When the liquid is wiped off the glass or run down
 * the drain, the drops go with it, as the bubbles already do. If the look's Beads dial is up, the
 * bead step then lays a new carpet of small clear drops within half a second, which is the look's
 * own oil going back on, and is right: what must not outlast the press is the old carpet.
 *
 * What is held, on the app's own stage and the app's own bead field, with solvers that only count
 * what they are asked:
 *
 *   `clear`  A press of Clear on the plate's own layer leaves no bead.
 *   `drain`  On the frame a Drain finishes, no bead is left. Through the drain the harness tops the
 *            carpet up every frame, as the Beads dial does, so beads wiped only at the press are
 *            back by the end and the line still fails: they have to go when the liquid goes.
 *
 *   `wired`  The app hands its bead field to the stage where it makes it (`makeDrain({…})` in
 *            src/engine/mount.ts names `beadsRef`). The two lines above hand the stage a bead field
 *            themselves, so without this one a stage that clears it could pass here and throw in
 *            the app.
 *
 * The fix belongs in `makeDrain`: this file drives that stage and nothing round it, so beads wiped
 * somewhere else in the frame are not seen here.
 *
 * Round them, true today and to stay true: the stage does nothing until a button is pressed; Clear
 * on the plate's layer clears that layer and the bubbles (which shows the press reached the stage
 * this file drives); Clear on an upper layer clears only that layer and keeps bubbles and beads,
 * which belong to the plate; a Drain clears every layer once, fifty frames after the press.
 *
 * The controls are this file's own stages. The app's with the beads wiped where the liquid is must
 * pass `clear` and `drain`; the app's with the beads wiped only at the press of Drain must fail
 * `drain`; and the app's, today, must fail both, or the lines read nothing.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix. A line is owed only for today's miss: not one bead gone, and no `beadsRef` at the call.
 */
import { makeDrain } from '../src/engine/frame/drain.ts';
import { readFileSync } from 'node:fs';
import { BeadField } from '../src/lib/beads.ts';
import { makeRng } from '../src/lib/rng.ts';

const IDS = ['clear', 'drain', 'wired'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for (not one bead gone)`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const GRID = 128, CARPET = 60;
const topUp = (beads) => beads.populate(CARPET, 1, undefined, true); // the plate's own call, by oil

/** A dish: two layers, three bubbles, a carpet of beads, and the stage's triggers. */
function dish() {
  // `bare` is where a layer is to remember that it was wiped by hand and not poured on since
  // (PLAN 37x-12p, `npm run clearoil`). The stage will tell it at a Clear, and a dish without it
  // would throw there and print nothing, as this one did when `dropMoveRef` arrived (below).
  const layer = () => ({ cleared: 0, drained: 0, clearAll() { this.cleared++; }, bare: { hold() {} }, gpu: { drainStep: () => { l.drained++; } } });
  const l = { drained: 0 };
  const beads = new BeadField(GRID, makeRng(20270102, 'clearbeads')); // the same carpet every run
  topUp(beads);
  const refs = {
    fluidsRef: { current: [layer(), layer()] },
    drainFrameRef: { current: 0 },
    harmonyRef: { current: 'before' },
    harmonyLockRef: { current: 'locked' }, // a locked harmony, so no palette is drawn at random
    presetContractRef: { current: null },
    harmonyFromContract: () => 'contract',
    bubblesRef: { current: { bubbles: [1, 2, 3], clear() { this.bubbles.length = 0; } } },
    beadsRef: { current: beads },
    macroCamRef: { current: { resets: 0, reset() { this.resets++; } } },
    activeLayerRef: { current: 0 },
    // The stage also puts back each plate's At the Drop move at a Clear and at a drain's end (57-70,
    // `dropMoveRef`, engine/frame/drain.ts), a ref this dish was written without because the two
    // changes crossed on their way to main: the check then died on a TypeError at the first Clear
    // and printed no line at all, which turned `Measure` red on main and on every pull request. The
    // list is empty, as the app's own is before a drop has moved a plate (engine/state.ts), so the
    // stage finds no move to put back and the beads are read exactly as before.
    dropMoveRef: { current: [] },
    drainTriggerRef: { current: 0 }, lastDrainTrigger: { current: 0 },
    clearTriggerRef: { current: 0 }, lastClearTrigger: { current: 0 },
  };
  return { refs, beads, steps: l };
}
/** A stage that wipes the beads at the press of Drain and not when the liquid has gone. */
const AT_THE_PRESS = (refs) => {
  // The stage inside is handed a bead field of its own to clear, so this control stays a stage that
  // wipes the real one only at the press once the app's stage has learned to wipe it at the end.
  const stage = makeDrain({ ...refs, beadsRef: { current: { clear() {} } } });
  return (settings, sixtieths) => {
    const pressed = refs.drainTriggerRef.current > refs.lastDrainTrigger.current;
    stage(settings, sixtieths);
    if (pressed) refs.beadsRef.current.clear();
  };
};
/** The app's stage. */
const APP = (refs) => makeDrain(refs);
/** This file's: the app's, with the beads wiped wherever it has just wiped the plate's liquid. */
const MINE = (refs) => {
  const stage = makeDrain(refs);
  return (settings, sixtieths) => {
    const before = refs.fluidsRef.current[0].cleared;
    stage(settings, sixtieths);
    if (refs.fluidsRef.current[0].cleared > before) refs.beadsRef.current.clear();
  };
};
const SETTINGS = { hueJourney: 0 };

function pressClear(make, layer) {
  const d = dish(), stage = make(d.refs), had = d.beads.beads.length;
  stage(SETTINGS, 1); // a frame with no press
  const idle = { beads: d.beads.beads.length, bubbles: d.refs.bubblesRef.current.bubbles.length, cleared: d.refs.fluidsRef.current.map((f) => f.cleared).join(',') };
  d.refs.activeLayerRef.current = layer;
  d.refs.clearTriggerRef.current++;
  stage(SETTINGS, 1);
  return { had, idle, beads: d.beads.beads.length, bubbles: d.refs.bubblesRef.current.bubbles.length, cleared: d.refs.fluidsRef.current.map((f) => f.cleared).join(',') };
}
function pressDrain(make) {
  const d = dish(), stage = make(d.refs), had = d.beads.beads.length;
  d.refs.drainTriggerRef.current++;
  let frames = 0;
  let beforeLast = had;
  do { topUp(d.beads); beforeLast = d.beads.beads.length; stage(SETTINGS, 1); frames++; } while (d.refs.drainFrameRef.current > 0 && frames < 500);
  return { had, beforeLast, frames, beads: d.beads.beads.length, bubbles: d.refs.bubblesRef.current.bubbles.length, steps: d.steps.drained, cleared: d.refs.fluidsRef.current.map((f) => f.cleared).join(','), cam: d.refs.macroCamRef.current.resets, harmony: d.refs.harmonyRef.current };
}

// ── Held today ──
{
  const r = pressClear(APP, 0);
  check('the dish starts with a carpet of beads, and a frame with no press leaves it alone', r.had > 10 && r.idle.beads === r.had && r.idle.bubbles === 3 && r.idle.cleared === '0,0', `${r.had} beads laid; after an idle frame ${r.idle.beads} beads, ${r.idle.bubbles} bubbles, layers cleared ${r.idle.cleared}`);
  check('Clear on the plate\'s layer clears that layer and the bubbles', r.cleared === '1,0' && r.bubbles === 0, `layers cleared ${r.cleared}, ${r.bubbles} bubbles left`);
  const up = pressClear(APP, 1);
  check('Clear on an upper layer clears only that layer and keeps the plate\'s bubbles and beads', up.cleared === '0,1' && up.bubbles === 3 && up.beads === up.had, `layers cleared ${up.cleared}, ${up.bubbles} bubbles, ${up.beads} of ${up.had} beads`);
  const dr = pressDrain(APP);
  check('a Drain clears every layer once, fifty frames after the press', dr.cleared === '1,1' && dr.frames === 50 && dr.steps === 100 && dr.bubbles === 0 && dr.cam === 1 && dr.harmony === 'locked', `layers cleared ${dr.cleared} after ${dr.frames} frames, ${dr.steps} drain steps, ${dr.bubbles} bubbles, camera reset ${dr.cam}, harmony ${dr.harmony}`);
}

// ── The control, then the app ──
{
  const c = pressClear(MINE, 0), d = pressDrain(MINE), up = pressClear(MINE, 1);
  check('control: a stage that wipes the beads with the liquid passes both lines, and keeps them on an upper layer\'s Clear', c.beads === 0 && d.beads === 0 && up.beads === up.had && up.had > 0, `Clear leaves ${c.beads} of ${c.had}, Drain ${d.beads} of ${d.had}, an upper layer's Clear ${up.beads} of ${up.had}`);
}
{
  const d = pressDrain(AT_THE_PRESS);
  check('control: a stage that wipes the beads only at the press of Drain fails the drain line', d.beads > 0, `${d.beads} beads back on the glass as the drain finished`);
}
{
  const c = pressClear(APP, 0);
  owing('clear', 'a press of Clear on the plate\'s layer leaves no bead', c.beads === 0, `${c.beads} of ${c.had} beads left`, c.beads === c.had);
  const d = pressDrain(APP);
  // The two lines above hand the stage a bead field. The app has to as well, where it makes the stage.
  const mount = readFileSync(new URL('../../src/engine/mount.ts', import.meta.url), 'utf8');
  const call = /makeDrain\(\{([^}]*)\}\)/.exec(mount)?.[1] ?? null;
  owing('wired', 'the app hands its bead field to the stage where it makes it (src/engine/mount.ts)', call !== null && /\bbeadsRef\b/.test(call),
    call === null ? 'no makeDrain({…}) call found in src/engine/mount.ts' : `makeDrain is handed ${call.split(',').map((t) => t.trim()).filter(Boolean).length} things, ${/\bbeadsRef\b/.test(call) ? 'the bead field among them' : 'and not the bead field'}`,
    call !== null && !/\bbeadsRef\b/.test(call));
  owing('drain', 'on the frame a Drain finishes, no bead is left', d.beads === 0, `${d.beads} beads left of the ${d.beforeLast} on the glass as it finished`, d.beads === d.beforeLast);
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
