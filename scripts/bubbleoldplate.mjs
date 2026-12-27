/*
  Off the thin gap, nothing the liquid carries is left standing under a bubble
  (PLAN 38h-16aq), with Oil Bodies on as well (38h-16aj), and the liquid goes
  round a bubble that drifts (38h-16ad).

    npm run bubbleoldplate
    npm run bubbleoldplate -- --owed=under,bodies   (the red lines that wait for their fix)

  A bubble is air: no dye in it, no poured liquid, no reagent. Off the thin gap
  the flow pushes some of the liquid out as the air arrives and `airExclude`
  moves the rest into the plate's level, but it moves the dye alone. The two
  poured liquids and the chemistry stay where the flow left them.
  `npm run bubblecarry` reads the plate's totals, and those hold: what is wrong
  is where the stuff is. No shipped look opens with Thin Gap off (since
  2026-10-03), so this shows only on a plate somebody turned it off on.

  One pool of radius 0.3 that holds dye, a poured liquid with body, a light one
  and a reagent, all evenly. Each number is a share of what stood there before
  the bubble; "beside" is the ring from a cell and a half to eight cells off the rim.

    1. The pool holds all four, and each run's bubble is on the plate.
    2. A bubble of 0.05 drifts to the right: the liquid ahead of it and behind it runs
       with it, the liquid at its sides runs back, and the dye beside it stays
       within a tenth of the pool. A push lost from the flow, or a thin wake
       hidden in the total by the level elsewhere, would miss here.
    3. (under, owed) Put down whole, it has under a tenth of each of the three
       beneath it. Today 0.95 of each.
    4. (under, owed) And no cell beside it, once it has drifted, holds over 1.2 of
       the pool or under 0.8 (a wake left behind it). Today 9: what it stood on is swept
       up against its rim.
    5. (under, owed) A bubble that grew, then popped: each of the three is back over
       0.9, as the dye is. Today 0.13: the hole stays.
    6. (bodies, owed) The same two readings with Oil Bodies on, whose carry is
       another one: under a tenth beneath it and over 0.9 after. Today 0.85 both times.
       One stage serves both plates, so a fix for `under` may turn this green as well: then
       both ids come out together.
    7. With Oil Bodies on the plate's totals of all of them, and of the oil, hold to 0.1%.

  Not caught here: a build that skips Oil Bodies' own carry whenever there is a bubble
  holds every line. It is not the fix, since that carry is what keeps the oil's dye in the oil;
  a dye of the drop's own was tried and reads the same either way.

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
  const N = 128, R = 0.05, look = lab.look('classic').settings, dt = look.globalSpeed * 0.2;
  // One plate for every run, wiped between them: a new one builds its kernels again, twelve seconds of the software GPU each.
  if (!window.bubbleoldplate) { await lab.create(N, N); window.bubbleoldplate = true; }
  const s = lab.solver();
  const over = {
    thinGap: 0, gapThickness: look.gapThickness ?? 0.45, dt, advection: look.advection, bubbleClear: 1,
    oilBodies: how.oil ? 0.8 : 0, oilTension: how.oil ? look.oilTension : 0,
  };
  const put = (x, r) => s.setBubbles(new Float32Array([x, 0.5, r, 1]), r > 0 ? 1 : 0, new Float32Array(4));
  // The run before is taken off an empty plate first; the chemistry has a wipe of its own.
  s.clear(); s.clearChemistry(); put(0.5, 0);
  await lab.step(1, over, true, false);
  s.clear(); s.clearChemistry();
  lab.dyeDisc(0.5, 0.5, 0.3, [0.2, 0.5, 0.9], 1);
  s.addLiquidDrop(0.5, 0.5, 0.3, { body: 0.5 }, 1);
  s.addLiquidDrop(0.5, 0.5, 0.3, { weight: -0.5 }, 1);
  s.addReagent(0.5, 0.5, 0.3, 1, 0);
  if (how.oil) s.addMix(0.33, 0.5, 0.06, { oil: 1 });
  lab.flush(dt);
  await lab.step(4, over, true, false);
  if (lab.thinLive()) throw new Error('the plate is on the thin gap: this check reads the old plate');
  const at = async (x) => {
    const chem = await s.readChemistry('chem'), mix = how.oil ? await s.readChemistry('mix') : null;
    const fields = { dye: [await s.readField('dye'), 1], body: [await s.readField('liquids0'), 1], light: [await s.readField('liquids1'), 1], reagent: [chem.data, 0] };
    if (mix) fields.oil = [mix.data, 0];
    const out = {};
    for (const [name, [d, ch]] of Object.entries(fields)) {
      const o = { total: 0, under: 0, low: Infinity, high: 0 };
      let n = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const v = d[(i + j * N) * 4 + ch], q = Math.hypot((i + 0.5) / N - x, (j + 0.5) / N - 0.5);
        o.total += v;
        if (q < R * 0.6) { o.under += v; n++; } else if (q > R + 1.5 / N && q < R + 8 / N) { o.low = Math.min(o.low, v); o.high = Math.max(o.high, v); }
      }
      o.under /= n;
      out[name] = o;
    }
    return out;
  };
  const from = how.drift ? 0.47 : 0.5, laid = await at(from), shot = {};
  let x = from;
  for (let k = 0; k < how.steps; k++) {
    if (how.drift) x = from + how.drift * k;
    put(x, how.drift ? R : R * (k + 1) / how.steps);
    await lab.step(1, over, false, false);
    if (how.drift && k === 0) shot.first = await at(x);
  }
  shot.on = await at(x);
  if (how.drift) {
    const v = await s.readField('vel');
    // Two radii from the middle, along the drift and across it: the mean of the four cells round each place.
    const along = (dx, dy) => { let t = 0; for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) t += v[(Math.floor((x + dx) * N + a) + Math.floor((0.5 + dy) * N + b) * N) * 4] / 4; return t; };
    shot.flow = { ahead: along(2 * R, 0), behind: along(-2 * R, 0), left: along(0, 2 * R), right: along(0, -2 * R) };
  } else {
    put(0.5, 0);
    await lab.step(4, over, false, false);
    shot.off = await at(x);
  }
  return { laid, ...shot };
}, how);

const POOLED = ['body', 'light', 'reagent'];
const share = (r, when, what, names = POOLED) => names.map((n) => r[when][n][what] / r.laid[n].under);
const say = (v, names = POOLED) => names.map((n, i) => `${n} ${v[i].toFixed(3)}`).join(', ');
const under = (v, most) => v.every((x) => x >= -0.02 && x < most);
const back = (v) => v.every((x) => x > 0.9 && x < 1.1);

for (const id of owed) if (id !== 'under' && id !== 'bodies') check(`--owed=${id} is a line of this check`, false, 'known: under, bodies');
let opened = null;
try {
  opened = await openLab({});
  const drift = await read(opened.page, { drift: 0.2 / 60, steps: 16 });
  const grow = await read(opened.page, { steps: 16 });
  const oily = await read(opened.page, { steps: 16, oil: true });

  const runs = [drift, grow, oily];
  const dyeUnder = runs.map((r) => share(r, 'on', 'under', ['dye'])[0]);
  const holds = runs.flatMap((r) => ['dye', ...POOLED].map((n) => r.laid[n].under));
  check('the pool holds all four, and each run\'s bubble is on the plate', Math.min(...holds) > 0.1 && oily.laid.oil.total > 100 && dyeUnder.every((v) => v < 0.05),
    `the least of them ${Math.min(...holds).toFixed(3)}; oil in ${oily.laid.oil.total.toFixed(0)} cells; dye under the bubble ${dyeUnder.map((v) => v.toFixed(3)).join(', ')}`);

  const f = drift.flow, dye = [drift.on.dye.low / drift.laid.dye.under, drift.on.dye.high / drift.laid.dye.under];
  check('38h-16ad: the liquid goes round a drifting bubble, and leaves the dye beside it as it was',
    f.ahead > 0.02 && f.behind > 0.02 && f.left < -0.02 && f.right < -0.02 && dye[0] > 0.9 && dye[1] < 1.1,
    `ahead ${f.ahead.toFixed(3)}, behind ${f.behind.toFixed(3)}, at its sides ${f.left.toFixed(3)} and ${f.right.toFixed(3)}; dye ${dye.map((v) => v.toFixed(3)).join(' to ')}`);

  const first = share(drift, 'first', 'under');
  owedCheck('under', '38h-16aq: a bubble put down whole has none of the poured liquids or the reagent under it', under(first, 0.1), first.every((v) => v > 0.8 && v < 1.02), say(first));
  const swept = share(drift, 'on', 'high'), wake = share(drift, 'on', 'low');
  owedCheck('under', '38h-16aq: and sweeps none of them up against its rim as it drifts', swept.every((v) => v < 1.2) && wake.every((v) => v > 0.8), swept.every((v) => v > 2 && v < 12), `${say(swept)}; the least of them beside it ${Math.min(...wake).toFixed(3)}`);
  const hole = share(grow, 'off', 'under');
  owedCheck('under', '38h-16aq: a bubble that grew leaves no hole in them when it pops', back(hole), under(hole, 0.3), say(hole));

  const on = share(oily, 'on', 'under'), off = share(oily, 'off', 'under');
  owedCheck('bodies', '38h-16aj: with Oil Bodies on, none of them under the bubble and all of them back after it', under(on, 0.1) && back(off),
    [...on, ...off].some((v) => v > 0.6 && v < 0.95), `under it ${say(on)}; after ${say(off)}`);
  const all = ['dye', ...POOLED, 'oil'];
  const lost = all.map((n) => 100 * Math.max(...['on', 'off'].map((w) => Math.abs(oily[w][n].total / oily.laid[n].total - 1))));
  check('38h-16aj: and the plate\'s totals of all of them, and of the oil, hold to 0.1%', lost.every((v) => v < 0.1), all.map((n, i) => `${n} ${lost[i].toFixed(3)}%`).join(', '));
} catch (e) {
  check('the lab ran', false, String(e?.message ?? e).slice(0, 300));
} finally {
  if (opened) await opened.close();
}
/** How many lines a whole run prints. A run that stops half way is not a pass. */
const ALL = 7;
const failed = checks.some((c) => !c.ok) || checks.length + waiting !== ALL;
if (checks.length + waiting !== ALL) console.log(`  FAIL ${checks.length + waiting} lines of ${ALL}`);
console.log(failed ? '\nbubbleoldplate: FAILED' : `\nbubbleoldplate: all ${ALL - waiting} hold${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
