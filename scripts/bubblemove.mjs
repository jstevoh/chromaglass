/*
  A standing crowd of bubbles does not shove the plate when the solver moves to
  another grid (PLAN 38h-22).

    npm run bubblemove

  Reported off a film of 128 bubbles with every new dial at 0: 35.5 seconds in,
  with nothing touched, all of them jumped about two cells outward inside a
  tenth of a second, the dye one frame ahead of them, and white gaps opened that
  never closed.

  A bubble takes the liquid's place, so one that arrives pushes liquid aside:
  the solver keeps last step's air beside this step's and the difference is a
  source in the pressure solve. The quality governor changes the grid by making
  a new solver and handing the plate over, and the new one had no last step. Its
  crowd read as 125 bubbles all put down at once, and it pushed the liquid out
  from under every one of them. That is right for a crowd that arrives, and
  wrong for one that was standing there.

  So, on the thin gap as every look has it, one crowd of 125 covering 6.6% of the
  dish, over dye, in still liquid:

    1. It stood on the first grid for thirty steps and the plate is still: the
       liquid the next lines read moving was not moving already.
    2. The plate moves from 128 cells to 192. On the first step there the liquid
       between 0.2 and 0.4 of the dish from the middle does not go outward (it
       went at 8.35), nor any way at all.
    3. The dye stays where it was: its mean distance from the middle is within a
       tenth of a percent of what it was before the move (it was thrown 2.8%
       outward), and there is as much of it.
    4. The bubbles are on the new grid: its own air field, read back, is full at
       every bubble's middle and empty between them. A move that lost them would
       be still as well. (This line first compared the solver's count of the
       crowd's cover before and after, which comes from the list the check itself
       hands in, so it would have held with no air drawn at all.)

  The controls, since every line above says that nothing happened. A bubble that
  arrives must still push, and there are three ways to have lost that:

    5. The same crowd put down on a dish that never had one.
    6. Put down on the new grid after a move with no bubbles: a fix that took
       every crowd for a standing one after a move would hold lines 1 to 4.
    7. Taken off after the move and put back: so would one that, once told a
       crowd was standing, never forgot it.

  And the fault itself:

    8. The line of `takeOver` that says the crowd was standing is taken back, and
       the shove and the thrown dye are both read again.

  Software WebGPU; one to three minutes, by how busy the machine is.
*/
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
/** How many lines a whole run prints. A run that stops half way is not a pass. */
const ALL = 10;

/** One line of the solver put back as it was. It throws if the line is not there exactly once: a control that changes nothing is a control that proves nothing. */
const WAS_STANDING = 'this.airStands = carry.airStood;';
const forgets = {
  name: 'the-new-grid-forgets-the-crowd',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]fluid[\\/]inputs\.ts$/ }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      if (s.split(WAS_STANDING).length !== 2) throw new Error(`the line this control takes back has moved (${WAS_STANDING})`);
      return { contents: s.replace(WAS_STANDING, 'this.airStands = false;'), loader: 'ts' };
    });
  },
};

/**
 * One step with the crowd on the plate, and the plate before and after it. The
 * crowd stood there and the grid changed under it (`move`), or it arrives: on a
 * dish that had none (`arrive`), on a new grid after a move with none (`late`),
 * or back on the new grid after a second away (`again`).
 */
const read = (page, how) => page.evaluate(async (how) => {
  await lab.create(128, 192);
  lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
  lab.flush();
  const s = lab.look('classic').settings;
  const over = {
    thinGap: 1, dt: s.globalSpeed * 0.2, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
    platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold,
  };
  // The crowd: the same one every run, none touching another.
  let q = 7;
  const random = () => ((q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const crowd = [];
  for (let tries = 0; crowd.length < 125 && tries < 20000; tries++) {
    const turn = 2 * Math.PI * random(), out = 0.42 * Math.sqrt(random()), r = 0.005 + 0.015 * random();
    const x = 0.5 + out * Math.cos(turn), y = 0.5 + out * Math.sin(turn);
    if (crowd.every((b) => Math.hypot(b[0] - x, b[1] - y) > b[2] + r + 0.002)) crowd.push([x, y, r]);
  }
  const put = (count = crowd.length) => lab.solver().setBubbles(new Float32Array(crowd.flatMap((b) => [...b, 1])), count, 0.25, new Float32Array(crowd.length * 4));
  /** The solver's own air field: the least of it at a bubble's middle, and the most of it at any cell 3 cells or more clear of every rim. */
  const airSeen = async () => {
    const air = await lab.solver().readAir();
    if (!air) throw new Error('there is no air field to read');
    const { n, data } = air;
    const least = Math.min(...crowd.map(([x, y]) => data[Math.floor(y * n) * n + Math.floor(x * n)]));
    let most = 0, clear = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n, y = (j + 0.5) / n;
      if (crowd.some((b) => Math.hypot(b[0] - x, b[1] - y) < b[2] + 3 / n)) continue;
      clear++; most = Math.max(most, data[j * n + i]);
    }
    return { n, least, most, clear: clear / n / n };
  };
  const over4 = async (name, each) => {
    const v = await lab.field(name), n = Math.round(Math.sqrt(v.length / 4));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) each(v, 4 * (j * n + i), (i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5, n);
  };
  const plate = async () => {
    let out = 0, speed = 0, cells = 0, dye = 0, far = 0;
    await over4('vel', (v, k, x, y) => {
      const h = Math.hypot(x, y);
      if (h < 0.2 || h > 0.4) return;
      out += (v[k] * x + v[k + 1] * y) / h; speed += Math.hypot(v[k], v[k + 1]); cells++;
    });
    await over4('dye', (v, k, x, y, m) => {
      const c = (v[k] + v[k + 1] + v[k + 2]) / m / m;
      dye += c; far += c * Math.hypot(x, y);
    });
    // The solver's own grid. readField answers on the logical grid (192), whatever the solver runs on.
    return { n: lab.solver().N, out: out / cells, speed: speed / cells, dye, far: far / dye, cover: lab.solver().airCover };
  };
  const steps = async (k, count) => { for (; k > 0; k--) { put(count); await lab.step(1, over, true, false); } };
  if (how !== 'arrive') await steps(30, how === 'late' ? 0 : crowd.length);
  if (how === 'again') { await lab.regrid(192); await steps(1, crowd.length); await steps(30, 0); }
  const before = await plate();
  if (how === 'move' || how === 'late') await lab.regrid(192);
  put();
  await lab.step(1, over, true);
  return { bubbles: crowd.length, before, after: await plate(), air: await airSeen() };
}, how);

const thrown = (r) => r.after.far / r.before.far - 1;
const said = (r) => `outward ${r.after.out.toExponential(1)}, speed ${r.after.speed.toExponential(1)}, dye ${(100 * thrown(r)).toFixed(3)}% further out`;

let failed = false, opened = null;
const lab = async (plugins, tag) => { opened = await openLab({ plugins, tag }); return opened.page; };
const shut = async () => { if (opened) { const o = opened; opened = null; await o.close(); } };
try {
  let page = await lab([], '');
  const move = await read(page, 'move');
  check('a standing crowd on the first grid leaves the plate still', move.bubbles === 125 && move.before.n === 128 && move.before.speed < 0.01,
    `${move.bubbles} bubbles over ${(100 * move.before.cover).toFixed(1)}% of the plate, speed ${move.before.speed.toExponential(1)}, on a grid of ${move.before.n}`);
  check('the plate moves to a finer grid and the liquid is not shoved outward', move.after.n === 192 && Math.abs(move.after.out) < 0.01 && move.after.speed < 0.01, said(move));
  check('  the dye stays where it was (within 0.1%)', Math.abs(thrown(move)) < 1e-3, `mean ${move.before.far.toFixed(5)} from the middle, then ${move.after.far.toFixed(5)}`);
  check('  and there is as much of it (within 0.1%)', move.before.dye > 1 && Math.abs(move.after.dye / move.before.dye - 1) < 1e-3, `${move.before.dye.toFixed(5)}, then ${move.after.dye.toFixed(5)}`);
  check('  the bubbles are on the new grid: air at every middle, none between them', move.air.n === 192 && move.air.least > 0.2 && move.air.most < 1e-3 && move.air.clear > 0.5,
    `least at a middle ${move.air.least.toFixed(3)}, most between ${move.air.most.toExponential(1)} over the ${(100 * move.air.clear).toFixed(0)}% of the plate clear of them`);
  for (const [how, line] of [
    ['arrive', 'a crowd put down on a dish that had none still pushes'],
    ['late', 'and so does one put down after a move with no bubbles'],
    ['again', 'and one taken off after the move and put back'],
  ]) {
    const r = await read(page, how);
    check(`  ${line}`, (how === 'again' || r.before.cover === 0) && r.before.n === (how === 'again' ? 192 : 128) && r.before.speed < 0.01 && r.after.out > 4, said(r));
  }
  await shut();

  page = await lab([forgets], 'forgets');
  const old = await read(page, 'move');
  check('  taken back: a new grid that forgets the crowd stood there shoves it', old.after.out > 4, said(old));
  check('  and throws the dye outward', thrown(old) > 0.01, `${(100 * thrown(old)).toFixed(2)}%`);
} catch (e) {
  check('the lab ran', false, String(e?.message ?? e).slice(0, 300));
} finally {
  await shut();
}
failed = checks.some((c) => !c.ok) || checks.length !== ALL;
if (checks.length !== ALL) console.log(`  FAIL ${checks.length} lines of ${ALL}`);
console.log(failed ? '\nbubblemove: FAILED' : `\nbubblemove: all ${ALL} hold`);
process.exit(failed ? 1 : 0);
