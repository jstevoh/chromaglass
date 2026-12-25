/**
 * What the shutter takes for motion (PLAN 52-9b): `npm run shutterclock`, in node.
 *
 * The blur reads its speeds off the frames themselves (`ShutterClock`,
 * src/lib/shutter.ts): how far the turn, the framing, the mirrors and the
 * liquid went since the frame before. `npm run shutter` draws steady motion and
 * holds the picture to the sum of its instants; it cannot say what the clock
 * makes of motion that starts, stops or jumps, and a clock with no memory limit
 * and no pan or zoom cut passed every line of it. So those are here, as made-up
 * frames with speeds known to the last digit:
 *  - steady motion is its own speed, by the second frame, at 24, 60 and 120
 *    frames a second, also across the turn's wrap at a whole circle and the
 *    cell clock's own (CELL_CLOCK_WRAP, lib/detailFlow.ts);
 *  - a move that has ended leaves nothing behind;
 *  - a cut (of the turn, the pan, the zoom or the mirrors) out of a move is no
 *    speed at all, not the jump and not the move before it, and the move after
 *    it is read afresh;
 *  - the solver steps 60 times a second whatever the screen does, so at 120
 *    every other frame carries no liquid and the speed must not flicker;
 *  - a pause, a clock that ran back and a long gap are a still picture.
 */
import { build } from 'esbuild';
import { rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const out = `node_modules/.cache/shutterclock-${process.pid}.mjs`;
await build({
  stdin: { contents: "export * from './src/lib/shutter'; export { CELL_CLOCK_WRAP, CELL_TRAVEL } from './src/lib/detailFlow';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { ShutterClock, shutterMoves, CELL_CLOCK_WRAP, CELL_TRAVEL } = await import(pathToFileURL(out).href);
rmSync(out, { force: true });

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const STILL = { turn: 0, cx: 0.5, cy: 0.5, span: 0.5, cells: 0, folds: 0, mirrorTurn: 0, mirrorZoom: 1 };
/** Run `at(seconds, frame)` for n frames at a rate, and keep every frame's motion. */
function run(at, n, fps = 60, clock = new ShutterClock(), from = 1) {
  const seen = [];
  for (let k = 0; k < n; k++) {
    const t = k / fps, p = { ...STILL, ...at(t, k) };
    seen.push({ ...clock.step({ turn: p.turn, cx: p.cx, cy: p.cy, span: p.span }, p.cells, { folds: p.folds, turn: p.mirrorTurn, zoom: p.mirrorZoom }, p.seconds ?? from + t) });
  }
  return { seen, last: seen.at(-1), clock };
}
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const say = (m) => Object.entries(m).filter(([, v]) => v !== 0).map(([k, v]) => `${k} ${v.toFixed(4)}`).join(', ') || 'nothing moves';

const SPEED = { turn: 1.6, cx: 0.25, cy: -0.15, zoom: -0.8, mirrorTurn: 1.2, mirrorZoom: 0.6 };
/** Everything at once, each at its own speed; the liquid's clock at 120 a second, which is
 * past anything a dial asks for and still a small part of its wrap in one frame at 24. */
const CELLS = 120;
const moving = (t) => ({
  turn: SPEED.turn * t, cx: 0.4 + SPEED.cx * t, cy: 0.6 + SPEED.cy * t, span: 0.5 * Math.exp(SPEED.zoom * t),
  cells: (CELLS * t) % CELL_CLOCK_WRAP, folds: 6, mirrorTurn: SPEED.mirrorTurn * t, mirrorZoom: 0.7 + SPEED.mirrorZoom * t,
});
const FLOW = CELLS * CELL_TRAVEL;
const right = (m) => Object.entries(SPEED).every(([k, v]) => near(m[k], v)) && near(m.flow, FLOW, 1e-6 * FLOW);

for (const fps of [24, 60, 120]) {
  const { seen } = run(moving, 20, fps);
  check(`steady motion at ${fps} frames a second is its own speed from the second frame on`, !shutterMoves(seen[0]) && seen.slice(1).every(right), say(seen[1]));
}
{
  const { seen } = run((t) => ({ turn: (6.2 + 1.6 * t) % (2 * Math.PI), folds: 6, mirrorTurn: (6.2 + 1.2 * t) % (2 * Math.PI) }), 20);
  check('a turn past a whole circle keeps its speed', seen.slice(1).every((m) => near(m.turn, 1.6) && near(m.mirrorTurn, 1.2)), say(seen.at(-1)));
  const cells = run((t) => ({ cells: (CELL_CLOCK_WRAP - 7 + CELLS * t) % CELL_CLOCK_WRAP }), 20);
  check('the cell clock starting over keeps the liquid its speed', cells.seen.slice(1).every((m) => near(m.flow, FLOW, 1e-6 * FLOW)), say(cells.last));
  const fresh = run((t, k) => ({ cells: k < 10 ? 15 + CELLS * t : 0 }), 11);
  check('a new solver, whose cell clock starts from nothing, is not a leap of the liquid', fresh.last.flow > 0 && fresh.last.flow <= FLOW, say(fresh.last));
}
{
  // A whip of the camera and a spin of the platter, a tenth of a second long, then rest.
  const { last } = run((t) => moving(Math.min(t, 0.1)), 25);
  const kept = Object.entries(SPEED).map(([k, v]) => Math.abs(last[k] / v));
  check('0.3 s after a move has ended under a hundredth of it is left', Math.max(...kept) < 0.01, `${(100 * Math.max(...kept)).toFixed(3)}% of the fastest`);
  check('and of the liquid under a sixth', last.flow / FLOW < 1 / 6, `${(100 * last.flow / FLOW).toFixed(1)}%`);
}
for (const [name, jump, gone] of [
  ['turn of 1 rad', (p) => ({ turn: p.turn + 1 }), ['turn', 'cx', 'cy', 'zoom']],
  ['pan of half the frame', (p) => ({ cx: p.cx + 0.25 }), ['turn', 'cx', 'cy', 'zoom']],
  ['push in by a third', (p) => ({ span: p.span / 1.5 }), ['turn', 'cx', 'cy', 'zoom']],
  ['jump of the mirrors', (p) => ({ mirrorTurn: p.mirrorTurn + 1 }), ['mirrorTurn', 'mirrorZoom']],
  ['change of the number of mirrors', () => ({ folds: 8 }), ['mirrorTurn', 'mirrorZoom']],
]) {
  const { seen } = run((t, k) => { const p = moving(t); return k < 10 ? p : { ...p, ...jump(p) }; }, 14);
  const others = Object.keys(SPEED).filter((k) => !gone.includes(k));
  check(`a cut: a ${name} in the middle of a move is no speed, and the rest keeps its own`,
    right(seen[9]) && gone.every((k) => seen[10][k] === 0) && others.every((k) => near(seen[10][k], SPEED[k])), say(seen[10]));
  check('and the move after it is read afresh', right(seen[11]) && right(seen[13]));
}
{
  // The solver's own 60 steps a second on a screen at 120.
  const { seen } = run((t, k) => ({ cells: (CELLS * Math.floor(k / 2) / 60) % CELL_CLOCK_WRAP }), 120, 120);
  const tail = seen.slice(60).map((m) => m.flow / FLOW), low = Math.min(...tail), high = Math.max(...tail);
  check('liquid that steps on every other frame has one steady speed', low > 0.9 && high < 1.1, `×${low.toFixed(3)} to ×${high.toFixed(3)} of it`);
}
for (const [name, seconds] of [['a paused show', 1 + 9 / 60], ['a clock that ran back', 0], ['half a second without a frame', 1.65]]) {
  const { clock } = run(moving, 10);
  const { last } = run(() => ({ ...moving(0.2), seconds }), 1, 60, clock);
  check(`${name} is a still picture`, !shutterMoves(last), say(last));
}
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall ok');
