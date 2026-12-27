/*
  An undo that brings a standing crowd of bubbles back does not shove the
  liquid under it (PLAN 38h-22c).

    npm run bubbleundo
    npm run bubbleundo -- --owed=stands   (the red line that waits for its fix)

  A bubble that arrives pushes liquid aside, and the solver knows an arrival by
  the difference between this step's air and the last one's. Moving to a finer
  grid lost the last step's air, so a crowd that had stood there for a minute
  read as 125 bubbles all put down at once (38h-22, `npm run bubblemove`). The
  eight-second Undo has the same fault and no check read it: it brings back the
  plate and the number that says how much of it was under air, and not the air
  itself, so what the first step after it calls "the step before" is the plate
  the owner has just undone.

  One crowd of 125 on the thin gap over dye, in still liquid. It stands for ten
  steps, the plate is kept, something happens for ten more, the plate is undone,
  and on the next step the liquid between 0.2 and 0.4 of the dish from the middle
  is read, and how far out the dye is on the mean:

    1. Nothing happens between: the liquid is still and the dye where it was.
    2. (stands, owed) The crowd leaves and the undo brings it back; and again with
       another crowd standing in its place meanwhile. Still, both times, the dye
       within a tenth of a percent of where it was kept and as much of it. Today
       the first throws the dye 5.4% outward, more than laying the crowd on a bare
       plate does (2.2%).
    3. A crowd put down after an undo onto a plate that had none still pushes: a
       fix that calls every crowd after an undo a standing one, or skips the air
       for a step, would hold the lines above.
    4. And as hard when the undo took that same crowd away a step before: what
       stood on the plate that is gone is forgotten.
    5. Another crowd put down on the step after an undo that brought ours back
       pushes too: what stands is this crowd, not any crowd.
    6. The crowd an undo brought back, taken off and put down again, pushes: so
       would it not for a solver that, once told a crowd stood, never forgot it.

  Software WebGPU, about a minute.
*/
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
let waiting = 0;
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; owed, but this is not the miss it is owed for`);
  else { waiting++; console.log(`  owed ${name} — ${detail}`); }
};
const read = (page, how) => page.evaluate(async (how) => {
  // One plate for every run, wiped between them: a new one builds its kernels again, twelve seconds of the software GPU each.
  if (!window.bubbleundoPlate) { await lab.create(128, 128); window.bubbleundoPlate = true; }
  lab.solver().clear();
  lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
  lab.flush();
  const s = lab.look('classic').settings;
  const over = {
    thinGap: 1, dt: s.globalSpeed * 0.2, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
    platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold,
  };
  const crowdOf = (q) => {
    const random = () => ((q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const crowd = [];
    for (let tries = 0; crowd.length < 125 && tries < 20000; tries++) {
      const turn = 2 * Math.PI * random(), out = 0.42 * Math.sqrt(random()), r = 0.005 + 0.015 * random();
      const x = 0.5 + out * Math.cos(turn), y = 0.5 + out * Math.sin(turn);
      if (crowd.every((b) => Math.hypot(b[0] - x, b[1] - y) > b[2] + r + 0.002)) crowd.push([x, y, r]);
    }
    return crowd;
  };
  const ours = crowdOf(7), other = crowdOf(77);
  const put = (c) => lab.solver().setBubbles(new Float32Array(c.flatMap((b) => [...b, 1])), c.length, new Float32Array(c.length * 4));
  const steps = async (k, c) => { for (; k > 0; k--) { put(c); await lab.step(1, over, true, false); } };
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
    return { out: out / cells, speed: speed / cells, dye, far: far / dye, cover: lab.solver().airCover };
  };
  await steps(2, []);
  await steps(10, how.kept ? ours : []);
  const before = await plate();
  const snap = lab.solver().takeSnapshot();
  if (!snap) throw new Error('the solver kept nothing');
  if (how.meanwhile === 'gone') await steps(10, []);
  if (how.meanwhile === 'other') await steps(10, other);
  if (how.meanwhile === 'ours') await steps(10, ours);
  const undone = await plate();
  if (!lab.solver().restoreSnapshot(snap)) throw new Error('the undo was refused');
  const back = await plate();
  if (how.then === 'later') await steps(1, []);
  if (how.then === 'again') { await steps(1, ours); await steps(10, []); }
  put(how.then === 'other' ? other : ours);
  await lab.step(1, over, true);
  return { bubbles: ours.length, before, undone, back, after: await plate() };
}, how);
const thrown = (r) => r.after.far / r.before.far - 1;
const said = (r) => `outward ${r.after.out.toExponential(1)}, speed ${r.after.speed.toExponential(1)}, dye ${(100 * thrown(r)).toFixed(3)}% further out, total ${(100 * (r.after.dye / r.before.dye - 1)).toFixed(3)}%`;
const still = (r) => Math.abs(r.after.out) < 0.01 && r.after.speed < 0.01 && Math.abs(thrown(r)) < 1e-3 && Math.abs(r.after.dye / r.before.dye - 1) < 1e-3;
/** The scene is the one the line says: the crowd kept or not, what the undo took away, and the plate the undo brought back the one that was kept. */
const staged = (r, kept, meanwhile) => r.bubbles === 125 && r.before.speed < 0.01 && r.before.dye > 1
  && (r.before.cover > 0.05) === kept && (r.undone.cover > 0.05) === meanwhile && Math.abs(r.back.far - r.before.far) < 1e-9;

for (const id of owed) if (!['stands'].includes(id)) check(`--owed=${id} is a line of this check`, false, 'known: stands');
let opened = null;
try {
  opened = await openLab({});
  const run = (kept, meanwhile, then = 'ours') => read(opened.page, { kept, meanwhile, then });
  const none = await run(true, '');
  check('a standing crowd kept and undone with nothing between leaves the liquid still', staged(none, true, true) && still(none), said(none));
  const gone = await run(true, 'gone'), other = await run(true, 'other');
  owedCheck('stands', 'and so it does when the crowd had left, or another stood in its place (38h-22c)',
    staged(gone, true, false) && staged(other, true, true) && still(gone) && still(other),
    staged(gone, true, false) && staged(other, true, true) && gone.after.out > 4 && thrown(gone) > 0.01 && other.after.speed > 1,
    `left: ${said(gone)}; another: ${said(other)}`);
  const lands = await run(false, '');
  check('a crowd put down after an undo onto a bare plate still pushes', staged(lands, false, false) && lands.after.out > 4, said(lands));
  const later = await run(false, 'ours', 'later');
  check('and as hard when the undo took that same crowd away a step before',
    staged(later, false, true) && Math.abs(later.after.out / lands.after.out - 1) < 0.05 && Math.abs(later.after.far / lands.after.far - 1) < 1e-3,
    `outward ${later.after.out.toFixed(2)}, against ${lands.after.out.toFixed(2)}`);
  const swapped = await run(true, 'gone', 'other');
  check('another crowd put down where an undo brought ours back pushes', staged(swapped, true, false) && swapped.after.speed > 1, said(swapped));
  const again = await run(true, 'gone', 'again');
  check('the crowd an undo brought back, taken off and put down again, pushes', staged(again, true, false) && again.after.out > 4, said(again));
} catch (e) {
  check('the lab ran', false, String(e?.message ?? e).slice(0, 300));
} finally {
  if (opened) await opened.close();
}
/** How many lines a whole run prints. A run that stops half way is not a pass. */
const ALL = 6;
const failed = checks.some((c) => !c.ok) || checks.length + waiting !== ALL;
if (checks.length + waiting !== ALL) console.log(`  FAIL ${checks.length + waiting} lines of ${ALL}`);
console.log(failed ? '\nbubbleundo: FAILED' : `\nbubbleundo: all ${ALL - waiting} hold${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
