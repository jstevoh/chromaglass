#!/usr/bin/env node
/**
 * Drops that touch wait for the water film between them to drain, then join (PLAN 47z-3, 28k-2).
 *
 *   npm run filmwait                    (every line; red on main until 47z-3's join is built)
 *   npm run filmwait -- --owed=join     (as checks.json runs it until then)
 *
 * The phenomenon. Two drops of oil pressed together in water do not merge
 * when they touch: the water between them has to drain out of the film
 * first, and the film ruptures only once it is thin enough (tens of
 * nanometres) for the van der Waals pull to win. The drainage is a
 * lubrication flow (Reynolds' squeeze film, the Stefan problem): for a film
 * between two faces of radius R pressed by the capillary pressure σ/R, the
 * time to thin it scales as μ·R²/(h·σ), so a drop twice the size waits four
 * times as long (Chesters 1991 and the emulsion literature since; it is why
 * a crowd of big drops in a light show stays a crowd for seconds while a
 * spray of fine ones coalesces at once). Once the film has ruptured, the
 * neck between the two drops opens under their own Laplace pressure in a
 * fraction of a second: the wait is the film's, the join is not.
 *
 * Where it is. #1377 (2026-12-09) built a drainage clock per film cell
 * (src/gpu/fluid/filmDrain.ts, src/gpu/wgsl/fluid/filmDrain.ts), advanced by
 * t_drain = FILM_DRAIN_FACTOR · filmHold · μ·R_eff²/(gap·σ), which lets go
 * of Film Hold's barrier (the mix's μ term, mixFilm's push, capFaces' pull)
 * as it runs out. No check asked what the plate does with it. Measured
 * 2026-12-13 on SwiftShader, a pair three cells apart under the
 * Splodascope's own oil and Film Hold: on the look's Thickness (0.45, ν 22
 * mm²/s) the clock of a drop 0.03 of the plate runs 0.0074 a second, so its
 * film lasts about 135 s (the first draft's 8 s never saw it end, which is
 * why it read "never merges"); on a water-thin gap (Thickness 0, ν 1
 * mm²/s) it runs out in 6 s, as the law says (22 times faster). But the
 * pair does not join when it runs out: the clock reads 1 across the film
 * from 6 s, the neck stays shut until 15.25 s, and the pair twice the size
 * (whose clock runs out near 24 s) has not joined at 30 s, where Film Hold
 * 0 joins either pair in under half a second. At lower Film Holds the
 * barrier gives way before or after its clock (Film Hold 0.25: the large
 * pair joins at 2.75 s, its clock out at 6; 0.5: the small 1.75 s late), so
 * the wait comes out anywhere from 2.5 to 4 times for twice the radius: the
 * clock is built, the join it should let go is not, and that is what this
 * check holds owed, at the look's own Film Hold. As this check lays it
 * (drops 0.025 and 0.05 of the plate, clocks out near 4 s and 17 s), main
 * joins the control's pairs at 0.53 and 0.27 s, the small pair with Film
 * Hold at 12.0 s and the large not by 22 s (192², 2026-12-13, 8m47s).
 *
 * What is held. Two pairs of drops on one thin gap, a small pair (R_SMALL of
 * the plate) and a large (R_BIG = 2·R_SMALL), their faces GAP_CELLS of the
 * grid apart along x (laid tangent, the pour's 1.5-cell soft edge already
 * joins them), under the Splodascope's oil, Oil Bodies, plate and Film
 * Hold, with Thickness 0 (water: the film's liquid is water, and its wait
 * is the shortest the law gives: about 4 s and 17 s here, where the
 * look's Thickness would take 95 s and 6 minutes). No bowed glass, no stirring,
 * so nothing else brings the
 * drops together. A pair has joined when the oil across the middle of its
 * contact is over a half. Read every STEP_S of the app's clock, to T_MAX.
 *
 *   0. the plate is the one measured: a thin gap with the mix live, both
 *      pairs apart at the neck when laid, the GPU without errors (held)
 *   1. the control joins at once: with Film Hold 0 both pairs join within
 *      AT_ONCE seconds, so a wait below is the film's, not a plate on which
 *      touching drops never merge (held)
 *   2. not at once: with Film Hold the small pair waits past 2·AT_ONCE
 *      (held: Film Hold does this on main)
 *   3. [join] not never: both pairs join inside T_MAX (22 s, past the large
 *      pair's 17)
 *   4. [join] the wait goes as R²: the large pair's wait over the small's,
 *      each less its own control's join time, is (R_BIG/R_SMALL)² = 4 within
 *      LAW_TOL (30%, the plan's bar). A hold blind to the drop's size gives
 *      about 1; a clock in R, 2.
 *   5. every arm keeps its oil: Σc within 0.5% (held)
 *
 * The owed lines print as owed while, on this plate, the large pair does not
 * join inside T_MAX (decided from the measurement, not the source: a build
 * may close the gap anywhere in the capillary chain). The PR that builds
 * 47z-3's join takes "join" out of --owed in scripts/checks.json and never
 * edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['join'];
const N = Number(process.env.FILMWAIT_N) || 192;
const R_SMALL = 0.025, R_BIG = 0.05;
/*
  Film Hold 1, the Splodascope's, pinned here and the look's own value held
  to it in line 0 (found in review: the wait's ratio moves with the hold,
  2.5 at 0.25 and 2.9 at 0.5 on main, so a look whose hold was lowered could
  turn the owed lines green with no join built). FILMWAIT_HOLD is for
  finding things out; checks.json never sets it.
*/
const HOLD = process.env.FILMWAIT_HOLD ? Number(process.env.FILMWAIT_HOLD) : 1, THICKNESS = 0;
// AT_ONCE: two reads (0.53 s at eight steps a read).
const STEP_S = 0.25, AT_ONCE = 0.6, T_MAX = Number(process.env.FILMWAIT_TMAX) || 22, LAW_TOL = 0.3;
// Thirty steps a second, the app's own slow rate, as 46e-7 paces it; a read every STEP_S is eight steps, 0.267 s, counted as that.
const RATE = 30;
const GAP_CELLS = 3;
// The two pairs' rows: far enough apart that one pair's chords (dropRadius reads up to 0.14 of the grid across) never reach the other.
const ROWS = [0.27, 0.7];

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = { join: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
const arms = [];
try {
  const arm = (hold, tMax) => page.evaluate(async ({ N, R_SMALL, R_BIG, hold, THICKNESS, tMax, STEP_S, RATE, GAP_CELLS, ROWS, TRACE }) => {
    await lab.create(N, N);
    const { settings: s } = lab.look('splodascope');
    const over = { thinGap: 1, advection: s.advection, plateCurve: 0, depthDrag: s.depthDrag, turbScale: 0,
      platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate,
      gapThickness: THICKNESS, filmHold: hold, dt: 0.004 * 60 / RATE, magnetSeconds: 1 / RATE };
    const sv = lab.solver();
    const g = GAP_CELLS / N, radii = [R_SMALL, R_BIG];
    ROWS.forEach((y, k) => { const r = radii[k]; sv.addMix(0.5 - r - g / 2, y, r, { oil: 1 }); sv.addMix(0.5 + r + g / 2, y, r, { oil: 1 }); });
    await lab.step(1, over, true);
    /*
      The oil across the contact: along the axis, the least over the five
      cells about x = 0.5 of the most over the three rows nearest it (found
      in review: the larger of the two middle cells alone read a film two
      cells wide, or drifted a cell, as joined).
    */
    const neck = (f, y) => {
      const i = Math.floor(0.5 * N - 0.5), j = Math.floor(y * N);
      let c = Infinity;
      for (let di = -2; di <= 2; di++) {
        let m = -Infinity;
        for (let dj = -1; dj <= 1; dj++) m = Math.max(m, f[(i + di + (j + dj) * N) * 4]);
        c = Math.min(c, m);
      }
      return c;
    };
    // Each drop's oil at its laid centre: the pairs are on the plate, not a neck read off an empty field.
    const body = (f, y, r) => Math.min(...[-1, 1].map((sx) => f[(Math.floor((0.5 + sx * (r + g / 2)) * N) + Math.floor(y * N) * N) * 4]));
    const total = (f) => { let t = 0; for (let q = 0; q < N * N; q++) t += f[q * 4]; return t; };
    const first = await sv.readField('mix', 'gpu');
    const start = ROWS.map((y) => neck(first, y)), bodies = ROWS.map((y, k) => body(first, y, radii[k])), oil0 = total(first);
    const joined = ROWS.map(() => null);
    let t = 0, last = first;
    while (t < tMax - 1e-9 && joined.some((m) => m === null)) {
      const n = Math.round(STEP_S * RATE);
      await lab.step(n, over);
      t += n / RATE;
      last = await sv.readField('mix', 'gpu');
      ROWS.forEach((y, k) => { if (joined[k] === null && neck(last, y) > 0.5) joined[k] = t; });
      if (TRACE) console.log(`filmwait hold ${hold} t ${t}: necks ${ROWS.map((y) => neck(last, y).toFixed(2)).join(' ')}`);
    }
    return { hold: over.filmHold, lookHold: s.filmHold, joined, start, bodies, t, kept: total(last) / oil0, thin: sv.thinGapLive, mix: sv.mixLive };
  }, { N, R_SMALL, R_BIG, hold, THICKNESS, tMax, STEP_S, RATE, GAP_CELLS, ROWS, TRACE: !!process.env.LAB_ALL });
  const fmt = (a) => a.joined.map((m, k) => `R ${[R_SMALL, R_BIG][k]} ${m === null ? `not by ${a.t.toFixed(2)}` : `${m.toFixed(2)}`} s`).join(', ');
  // Each arm printed as it lands: a long run that is stopped still says what it saw.
  const run = async (label, hold, tMax) => { const a = await arm(hold, tMax); console.log(`  ${label} (Film Hold ${a.hold}): joined at ${fmt(a)}`); arms.push(a); return a; };
  const control = await run('control', 0, 4 * AT_ONCE);
  const held = await run('with Film Hold', HOLD, T_MAX);

  check(`the plate is the one measured: the Splodascope's Film Hold is the ${HOLD} held here, a thin gap with the mix live, every drop's centre oil (over 0.9) and both pairs apart at the neck when laid, nothing wrong on the GPU`,
    held.lookHold === HOLD && arms.every((a) => a.thin && a.mix && a.start.every((c) => c < 0.5) && a.bodies.every((c) => c > 0.9)) && !gpuErrors.length,
    gpuErrors[0] ?? `the look's Film Hold ${held.lookHold}; centres ${held.bodies.map((c) => c.toFixed(2)).join(', ')}; necks when laid ${held.start.map((c) => c.toFixed(2)).join(', ')}`);
  check(`the control: with Film Hold 0 both pairs join at once, within ${AT_ONCE} s`,
    control.joined.every((m) => m !== null && m <= AT_ONCE), fmt(control));
  const [ts, tb] = held.joined;
  check(`with Film Hold the drops wait: the small pair (R ${R_SMALL} of the plate) has not joined by ${2 * AT_ONCE} s`,
    ts === null || ts > 2 * AT_ONCE, ts === null ? `not by ${held.t.toFixed(2)} s` : `${ts.toFixed(2)} s`);
  // Main's signature: the small pair joins (late), the large never does. A change that stops the small pair joining too is red, not owed.
  absent.join = ts !== null && tb === null;
  owedCheck('join', `and not never: both pairs join inside ${T_MAX} s, once their films have drained`,
    ts !== null && tb !== null, fmt(held));
  /*
    The drainage alone: each size's join less its own control's, which is
    the time the neck takes to bridge the gap once the film has gone (found
    in review: (4T + δ)/(T + δ) reads 3.25 for T 1.5 s and δ 0.5 s, most of
    the bar gone before any noise).
  */
  const ws = (ts ?? NaN) - control.joined[0], wb = (tb ?? NaN) - control.joined[1];
  const ratio = wb / ws, law = (R_BIG / R_SMALL) ** 2;
  owedCheck('join', `the wait goes as R²: twice the radius waits ${law} times as long, within ${LAW_TOL * 100}% (Reynolds' film drainage; each size less its own control)`,
    Number.isFinite(ratio) && ws > 0 && Math.abs(ratio / law - 1) <= LAW_TOL,
    Number.isFinite(ratio) ? `${wb.toFixed(2)} s over ${ws.toFixed(2)} s = ${ratio.toFixed(2)} (a hold blind to size gives about 1)` : 'no wait to compare: a pair never joined');
  const drift = Math.max(...arms.map((a) => Math.abs(a.kept - 1)));
  check('every arm keeps its oil: Σc within 0.5%', drift < 5e-3, `largest drift ${(drift * 100).toFixed(3)}%`);
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
