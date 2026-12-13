#!/usr/bin/env node
/**
 * `npm run glassfilm`: kicks that overlap on the clock glass meet in the film
 * the way Stefan's squeeze-film law says they do (PLAN 47p-7c-2w-d-3c,
 * lib/glassPress.ts filmPress / filmDepth).
 *
 * What was found (thread "Find the oil face moving too fast to carry", PR
 * #1531): where two kicks' bowls bore on a cell at once, the glass laid the
 * sum of their depths, held only by the floor. In the lab, Classic kicked
 * every step pinched its film to 0.14 of rest and the carry's fastest face
 * sat there (Courant 36.8). Each kick's depth is what it closes the rest gap
 * to by Stefan's law, so a sum says a second press closes an already thin
 * film as easily as an open one.
 *
 * The phenomenon: a glass pushed onto a film by a force F squeezes the
 * liquid out sideways, F = 3πμR⁴(−dh/dt)/2h³ (Stefan), so the film resists
 * as one over the gap cubed and a push raises 1/h² by its impulse, from any
 * gap. Asked here, in node, against that law and not against the code's own
 * formula:
 *
 *   1. One kick lays what it laid: at every cell of its bowl, at full share,
 *      the depth × bowl it laid before, bit for bit (a lone kick's path is
 *      untouched).
 *   2. Two kicks pressed together at one place, equal and unequal, match the
 *      squeeze film integrated in time: dh/dt = −c F(t) h³ stepped by RK4
 *      through each hand's push (each push sized so that hand alone closes
 *      the film to its kick's depth), the pushes at once and one after the
 *      other. Within 1e-6 of rest. The old sum is printed beside it. On the
 *      flat plate and on a bowed and a domed one (the cell's own rest), and
 *      with a kick that alone presses past the floor (the glasses touch:
 *      nothing closes further).
 *   3. The overlap closes deeper than either kick alone and shallower than
 *      their summed depths, everywhere the two bowls meet (no cell past the
 *      sum, none above the deeper one), and wherever both press 0.03 of rest
 *      or more, short of the sum by more than rounding (1e-5).
 *   4. The pinch the lab saw: Classic's own kick (kickDepth at Beat Squeeze
 *      1, bass 0.8, over KICK_RADII) landed every step for two seconds at 30
 *      steps a second. The old sum must reach the floor's neighbourhood here
 *      (or this case asks nothing). The film's own answer is the summed
 *      pushes' Stefan gap, integrated, which the glass's middle must match
 *      every step (within 1e-6); and it must stay clear of the floor, at least
 *      1.5 times it (measured 0.249 of rest, the floor being 0.133: fifteen
 *      kicks bear at once, each closing the film to 0.48 of rest alone).
 *   5. And it lets go: once every kick has come back up, nothing is held.
 */
import { GlassPress, filmDepth, filmPress, glassDepth } from '../src/lib/glassPress.ts';
import { GAP_FLOOR, plateRest } from '../src/lib/sheet.ts';
import { KICK_HOLD, KICK_RADII, KICK_RELEASE, kickDepth } from '../src/lib/squish.ts';

let fails = 0;
const ok = (good, line) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${line}`); if (!good) fails++; };

const L = 192, REST = 0.03, MID = 96;
const DOWN = 0.01; // the hand down at once, so a step past it every kick bears at full share until KICK_HOLD
const radii = KICK_RADII.map((r) => Math.round(r * L / 128));
const bowlAt = (i, j) => {
  const d2 = (i - MID) ** 2 + (j - MID) ** 2;
  let s = 0;
  for (const r of radii) { const q = 1 - d2 / (r * r); if (q > 0) s += q * q; }
  return s / radii.length;
};

/** The glass's laid depth at every cell after one step of 1/30 s with these kicks (depths) landed together, spring off, flat plate. */
function laid(depths, curve = 0) {
  const g = new GlassPress(), out = new Float32Array(L * L);
  for (const d of depths) g.press(L, MID, MID, KICK_RADII.map((r) => r * L / 128), d, DOWN);
  g.step(L, 1 / 30, 0, out, curve);
  return out.map((v) => -v);
}

// 1. One kick, bit for bit as depth × bowl.
{
  const d = glassDepth(kickDepth(1, 0.8, 1), KICK_RADII.length);
  const t = laid([d]);
  let bad = 0, n = 0;
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const want = Math.min(d * bowlAt(i, j), REST - GAP_FLOOR);
    if (want > 0) n++;
    if (Math.fround(want) !== t[i + j * L]) bad++;
  }
  ok(bad === 0 && n > 1000, `one kick (depth ${d.toFixed(5)}, ${(d / REST).toFixed(3)} of rest): ${n} cells of its bowl laid depth × bowl bit for bit (${bad} differ)`);
}

/*
  2. The squeeze film integrated. With F in units where c = 1, dh/dt = −F h³
  (d(1/h²)/dt = 2F); a hand pushing F for τ alone takes rest to h_k when
  2Fτ = 1/h_k² − 1/rest². Integrated by RK4 at 20 000 steps a push, which is
  not the closed form the code uses but the law it comes from.
*/
function squeeze(h, F, tau, steps = 20000) {
  const f = (x) => -F * x * x * x, dt = tau / steps;
  for (let s = 0; s < steps; s++) {
    const k1 = f(h), k2 = f(h + dt * k1 / 2), k3 = f(h + dt * k2 / 2), k4 = f(h + dt * k3);
    h += dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
  }
  return h;
}
/*
  Each push sized against the cell's own rest (Plate Shape bows it), and a kick
  that alone would press past the floor presses to the floor: there the
  glasses touch, and a second push closes nothing more. So the film's answer
  is the integrated gap, no thinner than the floor.
*/
const pushFor = (depth, rest = REST) => (1 / Math.max(GAP_FLOOR, rest - depth) ** 2 - 1 / rest ** 2) / 2; // F for τ = 1
const filmOf = (h) => Math.max(GAP_FLOOR, h);
for (const [a, b, curve] of [[0.012, 0.012, 0], [0.006, 0.015, 0], [0.018, 0.02, 0], [0.012, 0.012, 0.4], [0.006, 0.01, -0.2], [0.028, 0.01, 0], [0.05, 0.002, 0]]) {
  const rest = plateRest((MID + 0.5) / L, (MID + 0.5) / L, curve);
  const together = rest - filmOf(squeeze(rest, pushFor(a, rest) + pushFor(b, rest), 1));
  const after = rest - filmOf(squeeze(squeeze(rest, pushFor(a, rest), 1), pushFor(b, rest), 1));
  const t = laid([a, b], curve)[MID + MID * L];
  const err = Math.max(Math.abs(t - together), Math.abs(t - after));
  ok(err < 1e-6 * rest && Math.abs(together - after) < 1e-9,
    `kicks ${a} + ${b} at one place, rest ${rest.toFixed(4)} (Plate Shape ${curve}): glass ${t.toFixed(6)}, film integrated ${together.toFixed(6)} together / ${after.toFixed(6)} one after the other (off ${err.toExponential(1)}); the old sum ${Math.min(a + b, rest - GAP_FLOOR).toFixed(6)}`);
}

// 3. Between the deeper kick and the sum, everywhere the bowls meet; and short of the sum wherever both press 0.03 of rest or more.
{
  const a = 0.012, b = 0.009;
  const both = laid([a, b]), one = laid([a]), two = laid([b]);
  let met = 0, past = 0, above = 0, firm = 0, short = 0;
  for (let q = 0; q < L * L; q++) {
    if (!(one[q] > 0 && two[q] > 0)) continue;
    met++;
    if (both[q] > one[q] + two[q] + 1e-9) past++;
    if (both[q] < Math.max(one[q], two[q]) - 1e-9) above++;
    // Where both press firmly the film is stiffer under the second: the sum is out of reach by more than rounding.
    if (one[q] > 0.03 * REST && two[q] > 0.03 * REST) { firm++; if (both[q] < one[q] + two[q] - 1e-5) short++; }
  }
  ok(met > 1000 && past === 0 && above === 0 && firm > 1000 && short === firm,
    `two kicks over ${met} shared cells: none closed past the summed depths (${past}), none shallower than the deeper kick (${above}), and all ${firm} where both press firmly closed short of the sum (${short})`);
}

// 4. Classic kicked every step, the lab's pinch.
{
  const d = glassDepth(kickDepth(1, 0.8, 1), KICK_RADII.length), DT = 1 / 30, STEPS = 60;
  const g = new GlassPress(), out = new Float32Array(L * L);
  let oldDeepest = 0, nowDeepest = 0, worst = 0;
  const ages = [];
  for (let s = 0; s < STEPS; s++) {
    g.press(L, MID, MID, KICK_RADII.map((r) => r * L / 128), d);
    g.step(L, DT, 0, out, 0);
    // The kicks' shares, as the glass ages them: every live kick's own depth at the middle.
    ages.push(0); for (let k = 0; k < ages.length; k++) ages[k] += DT;
    while (ages.length && ages[0] >= KICK_HOLD + KICK_RELEASE) ages.shift();
    const share = (age) => age < KICK_HOLD ? 0.5 * (1 - Math.cos(Math.PI * age / KICK_HOLD)) : 0.5 * (1 + Math.cos(Math.PI * (age - KICK_HOLD) / KICK_RELEASE));
    const each = ages.map((age) => d * share(age)).filter((t) => t > 0);
    const sum = Math.min(each.reduce((x, y) => x + y, 0), REST - GAP_FLOOR);
    // Stefan's gap for these pushes, integrated as in 2: each kick's push for τ = 1.
    const film = REST - squeeze(REST, each.reduce((x, t) => x + pushFor(Math.min(t, REST - GAP_FLOOR)), 0), 1, 4000);
    oldDeepest = Math.max(oldDeepest, sum);
    nowDeepest = Math.max(nowDeepest, g.deepest);
    // The glass's middle: with the spring off, what it has laid there in all (out is never cleared) is its depth now.
    worst = Math.max(worst, Math.abs(film - -out[MID + MID * L]));
  }
  const oldGap = (REST - oldDeepest) / REST, nowGap = (REST - nowDeepest) / REST;
  ok(oldGap < 0.2, `the case asks something: the old sum closed Classic's every-step kicks to ${oldGap.toFixed(3)} of rest (floor ${(GAP_FLOOR / REST).toFixed(3)})`);
  ok(nowGap > 1.5 * GAP_FLOOR / REST && worst < 1e-6, `Classic kicked every step for 2 s: the film thins to ${nowGap.toFixed(3)} of rest (was ${oldGap.toFixed(3)}; bar 1.5 × the floor, ${(1.5 * GAP_FLOOR / REST).toFixed(3)}), the middle within ${worst.toExponential(1)} of the integrated squeeze film every step`);
}

// 5. It lets go.
{
  const g = new GlassPress(), out = new Float32Array(L * L);
  for (let s = 0; s < 40; s++) {
    if (s < 10) g.press(L, MID + 3 * s, MID, KICK_RADII.map((r) => r * L / 128), 0.01);
    g.step(L, 1 / 30, 0.02, out, 0);
  }
  for (let s = 0; s < 30; s++) g.step(L, 1 / 30, 0.02, out, 0);
  // Nothing held: the glass has no live kick and no cell it still holds down (GlassPress.live), and a further step lays nothing.
  const more = new Float32Array(L * L);
  const cells = g.step(L, 1 / 30, 0.02, more, 0);
  ok(g.pressing === 0 && !g.live && cells === 0 && g.releaseSteps > 0, `ten kicks overlapping, then let go: ${g.pressing} still pressing, glass ${g.live ? 'still down' : 'up'}, a step after lays ${cells} cells`);
}

if (fails) { console.log(`\nglassfilm: ${fails} FAIL`); process.exit(1); }
console.log('\nglassfilm: all ok');
