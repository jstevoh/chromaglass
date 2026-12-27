/**
 * Does the next launch believe what a show at thirty steps a second measured? (PLAN 53-2b-4)
 *
 *   npm run ratememo [-- --owed=kept,climb]     (node, no GPU and no browser; under a second)
 *
 * What goes wrong. The governor keeps what a solver step cost on each grid,
 * which grids it left for costing too much, and the rung it held, per GPU and
 * look, and the next launch opens on them (47p-7c-2s). A step at thirty steps
 * a second costs more than one at sixty (53-2b), and what is kept does not say
 * which it was. A launch whose first seconds are busy, which is what loading a
 * show is, drops to thirty and saves thirty's costs. The next launch steps at
 * sixty, reads its cheaper step as a different plate, and after five seconds
 * lets go of all of it: the rung held, and the record that 768² was tried and
 * was too dear. So it climbs to 768² again and spends four seconds over the
 * budget, at the top of the show, on a grid this machine had already refused.
 *
 * Two launches are played through the engine's own feed (`makeGovernor`,
 * engine/governor.ts) on one store, as `rungs-held.mjs` does, and not on a
 * governor handed a memo: the feed copies the fields it knows into the store
 * and out again, so a rate kept in `StepMemo` alone would be lost on the way.
 * The machine is `rungs-rates.mjs`'s: a step at thirty costs 1.6 of one at
 * sixty, on every grid, and 768² costs seven and a half times 512² where its
 * cells say two and a quarter, so it is climbed to and left.
 *
 *   `kept`   the second launch keeps the rung held and the grid left in every
 *            second of its first forty, with the step at sixty's cost;
 *   `climb`  and never draws on 768².
 *
 * Controls: a first launch that was never busy stays at sixty, and its memory
 * is kept by the next one with no climb, so the machine is one the memory
 * serves; and the busy one did save thirty's step. Round them, true today:
 *   a plate that is really dearer at sixty than thirty's step ever was still
 *   has its memory let go, so "stop looking for a different plate" is no fix;
 *   and an entry written before the rate was kept is still read, as sixty's.
 *
 * And the show that goes to thirty and comes back, found in review with all of
 * the above green. The rung a move leaves is kept after the rate has changed,
 * so its cost was labelled with the rate moved to: back at sixty, the store
 * said thirty's 1.6 ms was sixty's, for good, and the next launch lost its
 * memory just as before the rate was kept. And the ratio between the rates,
 * without which sixty is priced with thirty's step and never returns, has to
 * outlive a change of look and a wall coming and going while at thirty.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { madeGpu } from './madegpu.mjs';
madeGpu();
// stepping.ts reads the address for a pinned rung the moment a window exists; empty, nothing is pinned. Two pixels a point, as a Retina laptop.
globalThis.window ??= { location: { search: '' } };
globalThis.window.devicePixelRatio = 2;
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } },
  configurable: true, writable: true,
});
let clock = 0;
performance.now = () => clock * 1000;
const { makeGovernor } = await import('../src/engine/governor.ts');

const IDS = ['kept', 'climb'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the memory let go once, seconds into the launch. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const KEY = 'chromaglass-governor-steps';
const REFRESH = 1 / 60;
const entry = () => Object.values(JSON.parse(store.get(KEY) ?? '{"entries":{}}').entries)[0];
/** The machine: `step` ms for a step on 512² at sixty, and 1.5 ms to draw at one pixel a point. */
const plate = (step) => (rung, rate) => ({
  draw: 1.5 * rung.dpr ** 2,
  step: step * (rung.grid === 768 ? 7.5 : (rung.grid / 512) ** 2) * (rate === 30 ? 1.6 : 1),
});
/**
 * One launch of the app on the store as it stands, `seconds` long, `busy` seconds of it (from the second on, or `from`)
 * with every frame taking two refreshes. `during(at, refs, regovern)` is what happens in the show: a look, a wall.
 */
function launch(machine, seconds, busy = 0, { from = 2, during = null } = {}) {
  clock = 0;
  const refs = { governorRef: { current: null }, stageRef: { current: null }, gridCapRef: { current: Infinity }, tier: 'local', livePresetRef: { current: 'a look' } };
  const feed = makeGovernor(refs);
  const gpu = { info: { renderer: 'gpu A', gpuClass: 'strong' } };
  feed.govern(gpu, true);
  let g = refs.governorRef.current;
  const run = { opened: { ...g.rung }, moves: [], trail: [], g };
  let owedS = 0;
  while (clock < seconds) {
    if (during) { during(clock, refs, () => feed.govern(gpu, false)); feed.syncLook(); g = run.g = refs.governorRef.current; }
    const cost = machine(g.rung, g.stepRate);
    const dt = clock >= from && clock < from + busy ? 2 * REFRESH : REFRESH;
    clock += dt;
    // The frame's own count of the steps owed, with the catch-up cap it reads from the governor's average (rungs-rates.mjs).
    const stepS = 1 / g.stepRate;
    owedS = Math.min(owedS + dt, stepS * (g.frameMs > 40 ? 1 : g.frameMs > 24 ? 2 : 4) + 1e-9);
    const steps = Math.floor(owedS / stepS + 1e-9);
    owedS -= steps * stepS;
    if (g.sample(dt, 1, clock, false, cost.draw + cost.step * steps, cost.step, steps)) run.moves.push({ at: clock, why: g.moveLog.at(-1).why, grid: g.rung.grid, dpr: g.rung.dpr, rate: g.stepRate });
    if (clock >= run.trail.length + 1) { const m = g.memo(); run.trail.push({ at: run.trail.length + 1, held: m.held, left: m.leftAt[768], step: m.stepAt[512] }); }
  }
  return run;
}
const say = (r) => `opens ${r.opened.grid}²@${r.opened.dpr}; ${r.moves.map((m) => `${m.at.toFixed(1)}s ${m.why} ${m.grid}²@${m.dpr}/${m.rate}`).join(', ') || 'no move'}`;
const gone = (r) => r.trail.filter((s) => !s.held || !s.left).map((s) => s.at);
const lost = (r) => (gone(r).length ? `memory missing from ${gone(r)[0]} s for ${gone(r).length} s` : 'memory kept throughout');
const onHeld = (r) => r.opened.grid === 512 && r.opened.dpr === 2;   // the ladder's own start is 512² at one pixel
const near = (a, b) => Math.abs(a / b - 1) <= 0.1;
const climbs = (r) => r.moves.filter((m) => m.grid === 768).length;
const FIRST = 80, SECOND = 40;

// ── Controls ──
const calm = launch(plate(1), FIRST);
const calmStore = store.get(KEY), calmEntry = entry();
const calmNext = launch(plate(1), SECOND);
check('control: a first launch that stays at sixty tries 768², leaves it, and the next one keeps that and does not try it again',
  climbs(calm) === 1 && calm.moves.every((m) => m.rate === 60) && near(calmEntry.stepAt[512], 1) && onHeld(calmNext) && !gone(calmNext).length && !climbs(calmNext) && near(calmNext.trail.at(-1).step, 1),
  `first: ${say(calm)}; next: ${say(calmNext)}, ${lost(calmNext)}`);
store.clear();
const busy = launch(plate(1), FIRST, 5);
const busyStore = store.get(KEY), busyEntry = entry();
// Saved as it was measured, or as sixty's: which of the two is the fix's to choose.
check('control: a first launch busy for five seconds goes to thirty, tries 768² there, leaves it, and saves the step with the rung held',
  busy.g.stepRate === 30 && climbs(busy) === 1 && (near(busyEntry.stepAt[512], 1.6) || near(busyEntry.stepAt[512], 1)) && busyEntry.held?.grid === 512 && busyEntry.leftAt[768] > 1,
  `${say(busy)}; stored ${busyEntry.stepAt[512].toFixed(2)} ms at 512², 768² left at ${busyEntry.leftAt[768]?.toFixed(2)} of the budget`);

// ── The next launch ──
const next = launch(plate(1), SECOND);
const last = next.trail.at(-1);
const wiped = onHeld(next) && gone(next)[0] > 5 && gone(next)[0] < 15;
owing('kept', 'the next launch, at sixty, keeps what the show at thirty learnt, with the step at sixty\'s cost (53-2b-4)',
  onHeld(next) && !gone(next).length && near(last.step, 1) && next.g.stepRate === 60, `${say(next)}; ${lost(next)}; step kept ${last.step.toFixed(2)} ms of 1.00`, wiped);
owing('climb', 'and does not climb again to the 768² that show had left as too dear (53-2b-4)', climbs(next) === 0, say(next), wiped && climbs(next) === 1);

// ── What a fix could break ──
store.set(KEY, busyStore);
const heavy = launch(plate(3), SECOND);
check('a plate whose step at sixty is dearer than thirty\'s ever was is still a different plate, and the memory goes', onHeld(heavy) && gone(heavy).length > 0 && gone(heavy)[0] < 15 && near(heavy.trail.at(-1).step, 3), `${say(heavy)}; ${lost(heavy)}; step kept ${heavy.trail.at(-1).step.toFixed(2)} ms of 3.00`);
const old = JSON.parse(calmStore);
for (const k of Object.keys(old.entries)) { const { stepAt, leftAt, held, at } = old.entries[k]; old.entries[k] = { stepAt, leftAt, held, at }; }
store.set(KEY, JSON.stringify(old));
const before = launch(plate(1), SECOND);
check('an entry saved before the rate was kept is still read, and kept, as sixty\'s', onHeld(before) && !gone(before).length && !climbs(before), `${say(before)}; ${lost(before)}`);

// ── A show that goes to thirty and comes back ──
store.clear();
const back = launch(plate(1), 240, 5);
const backEntry = entry();
const rates = back.moves.map((m) => m.rate);
const afterBack = launch(plate(1), SECOND);
check('a show that went to thirty and came back to sixty stores sixty\'s cost as sixty\'s, and the next launch keeps it all and does not try 768² again',
  rates.includes(30) && back.g.stepRate === 60 && near(backEntry.stepAt[512], 1) && (backEntry.rate ?? 60) === 60 && onHeld(afterBack) && !gone(afterBack).length && !climbs(afterBack) && near(afterBack.trail.at(-1).step, 1),
  `${say(back)}; stored ${backEntry.stepAt[512].toFixed(2)} ms as ${backEntry.rate ?? 'no rate'}; next: ${say(afterBack)}, ${lost(afterBack)}`);

// A step of 3.2 ms under 6 ms of drawing fits at sixty (9.2 of 11 ms) and not at thirty (11.1), so sixty returns only on the
// ratio learnt on the way down (rungs-rates.mjs, line 3). Settled for a minute first, so the drop is made on two pixels a point.
const heavyShow = (during) => { store.clear(); return launch(plate(3.2), 300, 5, { from: 60, during }); };
const WALL = { width: 3840, height: 2160 };
const plain = heavyShow((at) => at);
const looked = heavyShow((at, refs) => { if (at >= 80) refs.livePresetRef.current = 'another look'; });
const walled = heavyShow((at, refs, regovern) => {
  const want = at >= 80 && at < 81 ? WALL : null;
  if (want !== refs.stageRef.current) { refs.stageRef.current = want; regovern(); }
});
const returns = (r) => r.moves.some((m) => m.rate === 30) && r.g.stepRate === 60;
check('control: the heavier plate drops to thirty when it is busy, and sixty comes back', returns(plain), say(plain));
check('and comes back when the look is changed while it is at thirty, to one this machine has never played', returns(looked), say(looked));
check('and comes back when a wall comes and goes while it is at thirty', returns(walled), say(walled));

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
