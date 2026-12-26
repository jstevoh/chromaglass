#!/usr/bin/env node
/**
 * A press held in one place moves the liquid around it, not the whole plate.
 *
 *   npm run heldpress                  (the solver, in the lab: any adapter that computes)
 *
 * What was reported: the mirror check's "and nowhere else" (`scripts/mirror.mjs`)
 * went red on four PRs that touched nothing near it. The plate it asks about is Classic, calm
 * (no turbulence, no sound, nothing turning it), and on the Mac the drop's own
 * change was fine; what failed was the rest of the plate, which had started
 * moving on its own before the fourth drop. Six rounds of measurement on the
 * Mac runner found the motion was a single plate-wide flow straight out from
 * the middle (0.63 to 0.88 of it outward, mean speed up to 0.34), that it
 * began with the first bubble a drop trapped, and that with Bubbles at 0 it
 * never began at all (mean speed stayed near 0.005 and nothing was outward).
 *
 * The cause is the press source's balance. Every bubble presses the glass a
 * little over its footprint on every frame (LiquidVisualizer's standing
 * squeeze), and a press is a source: liquid pushed out of a closing gap. The
 * pressure solve has walls all round, and on a closed plate a source that does
 * not sum to zero has no solution — the liquid has nowhere to go. The press
 * was balanced with its plate mean worked out on the CPU from the gap deltas
 * just handed across, divided by a resting gap of 0.03. But what reaches the
 * solve is the squeeze film's rate over the gap it really has, and a held
 * press has squeezed its gap to the floor (0.004): there the next delta is
 * clamped away, the gap's spring and memory go on moving it, and the true
 * source is nothing like the estimate. The difference was a net source over
 * the whole plate, every frame, and the solve's best answer to an impossible
 * problem is a flow out from the middle that grows each step.
 *
 * And on the app's glass a second leak with the same shape: the press's
 * memory (gapMemory, a 0.22 s half-life of remembered squeeze that never
 * moves the gap) was summed into the rate of a press that was still on, so a
 * held press pushed out some three hundred times what its gap lost, and kept
 * pushing from a gap already on the floor. The squeeze film now reports what
 * the gap really does while a press is on (squeezeUpdate).
 *
 * So this holds a press the size of a bubble's in one place, each step, as
 * the app does, at Classic's timestep, until its gap has gone down to the
 * floor and stays there; and then asks what the plate far from it is doing.
 * A press that has stopped closing pushes nothing out, so the far plate
 * should come nearly to rest, and in particular not be flowing in or out
 * from the middle. While the gap is still closing it does push liquid
 * everywhere (the glass rises a little all over to take what the palm put
 * out), so that is measured too, and is the yardstick: the check is that the
 * far flow dies to a small part of what the closing press made, not that a
 * press moves nothing ever. A plate with no press at all is run beside it
 * and printed, to show the far plate has nothing else moving it.
 */
import { build, transform } from 'esbuild';
import { openLab } from './lab.mjs';
import { frameLoopSource } from './frameloop-source.mjs';
import { thinDomeLines, palmStands } from './heldpresslaw.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// Classic's own step, as the Mac measured it (0.0005 to 0.0012): the press's
// rate is a delta over dt, so the small step is the one that shows it.
const DT = 0.001;
// A bubble's press, as LiquidVisualizer lays one: 0.0035 before every step
// (it is inside the loop that steps the solver), over 0.85 of the bubble's
// radius; a trapped bubble is a few cells across. Each step follows the press
// it was flushed with, as the app's loop says (`step(p, applied)`): stepped
// without it, the lab springs the gap a second time each step, an opening
// under the press the app never has, and measures that instead.
const AMOUNT = 0.0035, RADIUS = 5;
// Off the middle in both axes. The far plate is mostly across the middle
// from the press, where a flow out from either points much the same way, so
// the direction is read about both and neither may lead.
const AT = [56, 64];
const SETTLE = 240, WATCH = 120;
// The Thin Gap's 0.6 dome is held on to here: its film's drain ends at step
// 752 by Stefan's law (scripts/heldpresslaw.mjs, PLAN 38w-19d).
const DRAIN = 900;
/*
  And the bubbles a drop's music traps: the four the Mac found near the middle
  of a calm Classic plate (scripts/mirror.mjs, PR #238's measuring run), at
  their plate fractions, with radii in cells of the app's 384 grid. A bubble
  sitting still between two glasses pushes no liquid anywhere. The air's
  "standing" source in the projection made each one pour liquid out for as
  long as it lasted, the rest of the plate the sink: in this lab, held still
  with their presses on, the far plate went on at 4.57e-3 once steady, 0.79 of
  it out from them, about as fast as when they arrived (5.07e-3); without that
  source, 1.83e-5.
*/
const BUBBLES = [[0.47, 0.56, 2.0], [0.49, 0.55, 2.0], [0.55, 0.65, 3.7], [0.53, 0.61, 6.5]];
/*
  On Classic's glass, as the app works it out from the look and the step
  (LiquidVisualizer, "The two glasses"): its spring, its plate pressure and
  its dome, and the press's memory, whose half-life is 0.22 s of the plate's
  time. The lab's own glass (a spring forty times the app's and no memory)
  is a plate the app never has: on it this check first passed on a fix that
  left the app's plate flowing exactly as before (3.35e-2 once steady, 0.56
  of it outward, check-skeptic), because there the memory went on pushing
  out of a gap already sitting on the floor.
*/
const glass = (settings) => ({
  dt: DT,
  gapSpring: 1 - Math.pow(0.5, DT / Math.max(0.02, 2.2 * (1 - (settings.plateSpring ?? 0.35)) + 0.12)),
  gapMemory: Math.pow(0.5, DT / 0.22),
  platePressure: Math.max(0, Math.min(1, settings.platePressure ?? 0.4)),
  plateCurve: Math.max(-1, Math.min(1, settings.plateCurve ?? 0)),
});

/*
  The press's twist (PLAN 15g-18), owed, in node and first: the convention of
  `gap.mjs`. `--owed=<ids>` names the lines whose fault is still in the build;
  such a line prints " owed" while main's fault is there and turns red both
  when it starts to pass (take its id out) and when what it is owed for has
  been built and still misses. An id it does not know is a FAIL, so a typo
  cannot quietly owe nothing.
*/
const IDS = ['presstwist', 'rim'];
const owedFlag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(owedFlag ? owedFlag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknownOwed = [...owed].filter((id) => !IDS.includes(id));
if (unknownOwed.length) check('every id in --owed is a line of this check', false, `unknown: ${unknownOwed.join(', ')} (known: ${IDS.join(', ')})`);
const line = (id, name, ok, detail, mainState) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

/*
  A press squeezes; it does not twist (PLAN 15g-18).

  What is there: the hand's press (LiquidVisualizer, `tool === 'press'`)
  squeezes the film under the palm, as it should, and then writes a vortex
  over the palm's whole disc, w = (1 − d/R)² · 40 · amount · √k, round the
  middle (a comment calls it the Photoscope's twisting of one slide against
  another). Nothing in a press turns the glass: the remote's press (the
  phone's and a cord's, `case 'press'`) has no such twist, so the same
  gesture stirs the plate from the desk and not from the phone, and the
  plate shows a swirl no hand made.

  The law. Two glasses a gap b apart pressed together at ḃ (< 0) squeeze a
  Hele-Shaw film: depth-averaged, ∇·(b u) = −ḃ under a palm pressing evenly,
  with u = −(b²/12μ)∇p a gradient, so the flow is u = −(r/2)(ḃ/b) r̂, straight
  out from the middle and irrotational. Its circulation round any circle
  about the palm, Γ = ∮ u · dl, is zero, and the flux out through radius R,
  2πR · b · u_r = −πR²ḃ, is the volume the palm displaces. That outflow is the
  solver's to make from the squeeze (the gap's source in the projection), and
  `npm run thingap` holds on the solver that a press pushes out what it
  displaces; what this line holds is that the press hands the solver its
  squeeze and writes no turning of its own on top.

  Measured on the app's own code: the two press paths are read out of
  LiquidVisualizer's source and run as written (types stripped), with the
  names they use given as stand-ins, on a recording `af` that adds every
  velocity write into a 192² grid (GRID_SIZE). Then the circulation round
  circles at 0.3, 0.5, 0.7 and 0.9 of the palm, sampled bilinearly, against
  ∮|u| dl round the same circles: |Γ| must be under 1% of it (a purely
  radial write, which the law allows, gives only the grid's sampling error;
  main's twist gives all of it, 1.0). And the squeeze must still reach the
  solver: at least one applySquish with a positive amount and one squeezeOut
  over the palm, so deleting the press passes nothing. A call on `af` this
  stand-in does not know (another way to write velocity) is a FAIL that
  names it, so moving the twist to a new method cannot hide it. A build that
  only fades the swirl, or draws the plate as though pressed, keeps a
  circulation equal to its whole speed and cannot pass: the ratio does not
  care how strong the twist is. If the press moves into a helper, the helper
  goes in src/lib/pressRing.ts (whose exports are in scope here); a name the
  paths use that is not in scope fails the line by name.

  `viewerShare` is in scope too since PLAN 59-57b: both paths now lay the
  palm at the room's share of its width (Closest Viewers), and the stand-in
  settings below name no room, which is Far, a share of exactly 1, so the
  palm these lines press is the 30 and the 20 + 12 × amount cells it was.
  What the share does to the palm is `npm run viewers`' to hold, not this
  check's.
*/
let nodeTwist = null;
{
  const fs = await import('node:fs');
  const out = 'node_modules/.cache/heldpress-press.mjs';
  await build({ stdin: { contents: "export * from './src/lib/pressRing.ts'; export { handPress } from './src/sim/pressLay.ts'; export { viewerShare } from './src/lib/viewers.ts';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
  const M = await import(`../${out}`);
  const lv = frameLoopSource();   // the hand's press is in src/engine/frame/step.ts since PLAN 50c-7b
  const between = (from, to) => {
    const a = lv.indexOf(from), b = a < 0 ? -1 : lv.indexOf(to, a + from.length);
    return a < 0 || b < 0 || lv.indexOf(from, a + 1) >= 0 ? null : lv.slice(a + from.length, b);
  };
  const localBody = between("} else if (tool === 'press') {", "} else if (tool === 'blow') {");
  const remoteBody = between("case 'press': {", "case 'finger': {");
  const N = 192, GS = N / 128, X0 = 96, Y0 = 96;
  const KNOWN = new Set(['applySquish', 'squeezeOut', 'addVelocity']);
  const press = async (body, wrap, palmCells, vars) => {
    const u = new Float64Array(N * N), v = new Float64Array(N * N), squish = [], squeeze = [], unknown = new Set();
    let writes = 0;
    const rec = {
      applySquish: (x, y, r, a) => squish.push([r, a]),
      squeezeOut: (x, y, R, a) => squeeze.push([R, a]),
      addVelocity: (i, j, du, dv) => { writes++; const c = Math.floor(j) * N + Math.floor(i); if (c >= 0 && c < N * N) { u[c] += du; v[c] += dv; } },
    };
    const af = new Proxy(rec, { get: (t, key) => (KNOWN.has(key) ? t[key] : (unknown.add(String(key)), () => {})) });
    const scope = {
      // simStepS: the hand's press (handPress) is a rate laid as the step's share (PLAN 18a-5), at sixty a second as before.
      ...M, af, x: X0, y: Y0, GRID_SCALE: GS, GRID_SIZE: N, S: N, layer: 0, simStepS: 1 / 60,
      beadsRef: { current: { disturb() {} } }, activeLayerRef: { current: 0 },
      currentSettings: { fingering: 0 }, settingsRef: { current: { fingering: 0 } }, ...vars,
    };
    let error = null;
    try {
      const names = Object.keys(scope);
      const { code } = await transform(`(function (${names.join(', ')}) { ${wrap(body)} })`, { loader: 'ts' });
      new Function(`return ${code.trim().replace(/;$/, '')}`)()(...names.map((n) => scope[n]));
    } catch (e) { error = String(e.message ?? e).slice(0, 120); }
    const at = (f, X, Y) => {
      const i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, c = j * N + i;
      return (1 - fy) * ((1 - fx) * f[c] + fx * f[c + 1]) + fy * ((1 - fx) * f[c + N] + fx * f[c + N + 1]);
    };
    let G = 0, flow = 0;
    for (const frac of [0.3, 0.5, 0.7, 0.9]) {
      const rho = frac * palmCells, n = 720, dl = 2 * Math.PI * rho / n;
      let g = 0;
      for (let s = 0; s < n; s++) {
        const th = 2 * Math.PI * s / n, X = X0 + rho * Math.cos(th), Y = Y0 + rho * Math.sin(th);
        const uu = at(u, X, Y), vv = at(v, X, Y);
        g += (-uu * Math.sin(th) + vv * Math.cos(th)) * dl;
        flow += Math.hypot(uu, vv) * dl;
      }
      G += Math.abs(g);
    }
    const ratio = flow > 0 ? G / flow : 0;
    const squeezed = squish.length > 0 && squish.every(([, a]) => a > 0) && squeeze.length === 1 && squeeze[0][1] > 0 && Math.abs(squeeze[0][0] - palmCells) < 1e-9;
    return { ok: !error && unknown.size === 0 && squeezed && ratio < 0.01, ratio, writes, squeezed, error, unknown: [...unknown], squish: squish.length };
  };
  const plain = (b) => b;
  // The remote's path is a switch case ending in `break; }`: run inside one.
  const asCase = (b) => `switch (0) { case 0: {${b}} `;
  const found = localBody !== null && remoteBody !== null;
  const AMTS = [0.3, 1];
  const local = found ? await press(localBody, plain, 30 * GS, { k: 1, kSoft: 1 }) : null;
  const remotes = found ? await Promise.all(AMTS.map((amt) => press(remoteBody, asCase, (20 + 12 * amt) * GS, { amt }))) : [];
  const say = (name, r) => `${name}: |Γ| ${r.ratio.toFixed(3)} of ∮|u|dl over ${r.writes} velocity writes, ${r.squish} squeezes${r.squeezed ? '' : ' (the squeeze does not reach the solver)'}${r.error ? `, threw ${r.error}` : ''}${r.unknown.length ? `, unknown calls ${r.unknown.join(', ')}` : ''}`;
  // Printed with the solver's twin, in the lab below: one line, both halves.
  nodeTwist = {
    ok: found && local.ok && remotes.every((r) => r.ok),
    detail: found ? [say('the hand', local), ...remotes.map((r, i) => say(`the remote at ${AMTS[i]}`, r))].join('; ') : 'the press paths were not found in LiquidVisualizer (renamed?)',
    // Main's: the hand's press writes a vortex, so its circulation is (nearly) all of its flow.
    mainState: found && !local.error && local.ratio > 0.5,
  };
}

const { page, close } = await openLab();
try {
  const over = glass(await page.evaluate(() => lab.look('classic').settings));
  console.log(`  Classic's glass at dt ${DT}: spring ${over.gapSpring.toExponential(2)}, memory ${over.gapMemory.toFixed(5)}, pressure ${over.platePressure}, dome ${over.plateCurve}`);

  /*
    The press's twist, on the solver (the lab twin of the node half above,
    the same id, PLAN 15g-18). The node half runs the app's press paths with
    stand-ins and holds what they write; it cannot see what the solver makes
    of a press. Here the press's two real halves, squishDisc (the very
    function FluidSimulation.applySquish runs, lab.squish) at the hand's
    three radii 30, 18 and 8 times GRID_SCALE (45, 27, 12 cells of the 192
    plate) and amount 0.004 a frame, and squeezeOut's oil half (pressOil,
    pressTake's share; its dye half writes no velocity), are laid at a palm
    for six steps and flushed as the app flushes them, on Classic's thick
    gap and on a thin gap (where the disc lays only the glass, as a bowl,
    and the flow is the gap's source in the projection). Then the solver's
    own velocity field is read and held to the law's: the circulation round
    circles at 0.3, 0.5, 0.7 and 0.9 of the palm, sampled bilinearly at the
    cells' middles, is under 1% of ∮|u| dl round the same circles, on both
    gaps. What the twin adds over the node half: a twist written anywhere
    else (in squishDisc's own velocity, in the projection's source, in the
    gap's spring) shows here and not there. On main the twist is written by
    LiquidVisualizer and not by either half, so the twin may well pass on
    main; the line is owed for the node half.

    Two controls, so a ratio of nothing cannot pass: the press must move
    the liquid (∮|u| over a hundred times a still plate's, stepped the same),
    and the instrument must see a turning when there is one. A vortex laid
    alone through the solver (addVel, the same palm, (1 − r/R)² r̂⊥) reads a
    ratio near 1; and the press's own field with that vortex added at 2% of
    the press's flow on each circle reads over the 1% bar at every circle.
  */
  {
    const tw = await page.evaluate(async ({ over }) => {
      const L = 192, X0 = 96, Y0 = 96, PALM = 45, AMT = 0.004, STEPS = 6;
      const at = (f, X, Y, c) => {
        // Cells' values at their middles: cell i spans i to i + 1.
        const x = X - 0.5, y = Y - 0.5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
        const g = (a, b) => f[(a + b * L) * 4 + c];
        return (1 - fy) * ((1 - fx) * g(i, j) + fx * g(i + 1, j)) + fy * ((1 - fx) * g(i, j + 1) + fx * g(i + 1, j + 1));
      };
      // Per circle: |Γ| and ∮|u| dl, about the palm's middle (cell 96's middle, where squishDisc centres the disc).
      // `add` (optional) is a second field and its weight on each circle: the controls' press with a vortex laid over it.
      const rings = (f, add = null) => [0.3, 0.5, 0.7, 0.9].map((frac, k) => {
        const rho = frac * PALM, n = 720, dl = 2 * Math.PI * rho / n;
        let g = 0, flow = 0;
        for (let s = 0; s < n; s++) {
          const th = 2 * Math.PI * s / n, X = X0 + 0.5 + rho * Math.cos(th), Y = Y0 + 0.5 + rho * Math.sin(th);
          let u = at(f, X, Y, 0), v = at(f, X, Y, 1);
          if (add) { u += add.w[k] * at(add.f, X, Y, 0); v += add.w[k] * at(add.f, X, Y, 1); }
          g += (-u * Math.sin(th) + v * Math.cos(th)) * dl;
          flow += Math.hypot(u, v) * dl;
        }
        return { g, flow };
      });
      const worst = (rs) => Math.max(...rs.map((r) => (r.flow > 0 ? Math.abs(r.g) / r.flow : 0)));
      const total = (rs) => rs.reduce((a, r) => a + r.flow, 0);
      const plate = async (o, lay) => {
        await lab.create(256, L);
        for (let k = 0; k < STEPS; k++) { lay(o); lab.flush(o.dt); await lab.step(1, o, true); }
        return await lab.field('vel');
      };
      const press = (o) => {
        const thin = (o.thinGap ?? 0) > 0.5;
        lab.squish(X0, Y0, 30 * 1.5, AMT, 0, 'press', 0, thin);
        lab.squish(X0, Y0, 18 * 1.5, AMT, 0, 'press', 0, thin);
        lab.squish(X0, Y0, 8 * 1.5, AMT, 0, 'press', 0, thin);
        if (!thin) lab.pressOil(X0, Y0, PALM, L, Math.min(0.6, AMT * 48));
      };
      const vortex = (o, w) => {
        const d = new Array(L * L * 4).fill(0);
        for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
          const dx = i + 0.5 - (X0 + 0.5), dy = j + 0.5 - (Y0 + 0.5), r = Math.hypot(dx, dy);
          if (r >= PALM || r === 0) continue;
          const a = w * (1 - r / PALM) ** 2;
          d[(i + j * L) * 4] = -a * dy / r; d[(i + j * L) * 4 + 1] = a * dx / r;
        }
        return d;
      };
      const out = {};
      for (const [name, o] of [['thick', over], ['thin', { ...over, thinGap: 1, gapThickness: 0.45 }]]) {
        const f = await plate(o, press);
        const still = await plate(o, () => {});
        const rs = rings(f);
        // The press's own field with a vortex added at 2% of its flow on each circle, so every circle has a turning twice the bar to find.
        const vf = vortex(o, 1), vr = rings(vf);
        const w = rs.map((r, k) => 0.02 * r.flow / Math.max(1e-30, vr[k].flow));
        const mixed = rings(f, { f: vf, w }).map((r) => (r.flow > 0 ? Math.abs(r.g) / r.flow : 0));
        out[name] = { ratio: worst(rs), flow: total(rs), stillFlow: total(rings(still)), mixed: Math.min(...mixed) };
      }
      // The vortex alone, through the solver, on the thick gap: its speed at the circles about the press's.
      const vAlone = await plate(over, () => lab.addVel(vortex(over, 1e-3)));
      out.vortex = worst(rings(vAlone));
      out.vortexMin = Math.min(...rings(vAlone).map((r) => (r.flow > 0 ? Math.abs(r.g) / r.flow : 0)));
      return out;
    }, { over });
    const e = (x) => x.toExponential(2);
    const moved = ['thick', 'thin'].every((k) => tw[k].flow > 100 * tw[k].stillFlow && tw[k].flow > 0);
    check('control: the twin\'s press moves the liquid round the palm (∮|u| over a hundred times a still plate\'s, both gaps)', moved,
      ['thick', 'thin'].map((k) => `${k} ${e(tw[k].flow)} against still ${e(tw[k].stillFlow)}`).join('; '));
    check('control: a turning is seen when there is one (a vortex alone through the solver reads over 0.9 at every circle; the press with 2% of its flow on each circle added as a vortex reads over the 1% bar at every circle, both gaps)',
      tw.vortexMin > 0.9 && tw.thick.mixed > 0.01 && tw.thin.mixed > 0.01,
      `vortex alone ${tw.vortexMin.toFixed(3)} to ${tw.vortex.toFixed(3)}; press + 2% vortex, its least circle: thick ${tw.thick.mixed.toFixed(4)}, thin ${tw.thin.mixed.toFixed(4)}`);
    const twinOk = moved && tw.thick.ratio < 0.01 && tw.thin.ratio < 0.01;
    const twinSay = `the solver's twin: |Γ|/∮|u| at most ${e(tw.thick.ratio)} on the thick gap, ${e(tw.thin.ratio)} on the thin`;
    line('presstwist', 'a press squeezes the film and writes no turning: the circulation round its palm is under 1% of its flow, the hand\'s and the remote\'s alike, its squeeze reaches the solver, and the solver\'s own flow under the real squish and squeeze turns no more than that',
      nodeTwist.ok && twinOk, `${nodeTwist.detail}; ${twinSay}`, nodeTwist.mainState);
  }
  const run = (press, trapped = false, glassOf = over, drainTo = 0) => page.evaluate(async ({ press, trapped, AMOUNT, RADIUS, AT, BUBBLES, SETTLE, WATCH, over, drainTo }) => {
    const thin = (over.thinGap ?? 0) > 0.5;
    await lab.create(256, 192);
    const L = 192;
    // The trapped bubbles: their air on the plate, held still, each with the
    // press LiquidVisualizer lays on its footprint. Measured about where they are.
    if (trapped) {
      const packed = new Float32Array(BUBBLES.length * 4);
      BUBBLES.forEach(([x, y, r], i) => packed.set([x, y, r / 384, 1], i * 4));
      lab.solver().setBubbles(packed, BUBBLES.length, 0.25, new Float32Array(BUBBLES.length * 4));
      AT = [BUBBLES.reduce((a, b) => a + b[0], 0) / BUBBLES.length * L, BUBBLES.reduce((a, b) => a + b[1], 0) / BUBBLES.length * L];
    }
    // The far plate: every cell more than a third of the plate from the press.
    const far = (v) => {
      let mag = 0, out = 0, fromPress = 0, n = 0;
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        if (Math.hypot(x + 0.5 - AT[0], y + 0.5 - AT[1]) < L / 3) continue;
        const u = v[(x + y * L) * 4], w = v[(x + y * L) * 4 + 1];
        // A plate gone to NaN is not a still one: read as speed it is
        // infinite, and as a direction it would read as none at all.
        if (!Number.isFinite(u) || !Number.isFinite(w)) throw new Error(`the velocity is not finite at ${x},${y}`);
        const cx = (x + 0.5) / L - 0.5, cy = (y + 0.5) / L - 0.5, r = Math.hypot(cx, cy) || 1e-6;
        const px = x + 0.5 - AT[0], py = y + 0.5 - AT[1], pr = Math.hypot(px, py);
        mag += Math.hypot(u, w); out += (cx * u + cy * w) / r; fromPress += (px * u + py * w) / pr; n++;
      }
      return { speed: mag / n, outward: mag > 0 ? out / mag : 0, fromPress: mag > 0 ? fromPress / mag : 0 };
    };
    const hold = async (steps) => {
      for (let k = 0; k < steps; k++) {
        if (press) lab.squish(AT[0], AT[1], RADIUS, AMOUNT, 0, 'press', 0, thin);
        if (trapped) for (const [x, y, r] of BUBBLES) if (r >= 1.2) lab.squish(Math.round(x * L), Math.round(y * L), Math.max(1, r * 0.85 / 2), AMOUNT, 0, 'press', 0);
        lab.flush(over.dt);
        await lab.step(1, over, true);
      }
    };
    // For the drain's law (drainTo): the rest gap of every cell the press
    // can reach, read after one step with no hand on the plate, and the
    // film's whole closing rate over those cells at each later read.
    const law = drainTo ? { rest: [] } : null;
    if (law) {
      await lab.step(1, over, true);
      const q = await lab.squeeze();
      law.n = q.n;
      for (let j = 0; j < q.n; j++) for (let i = 0; i < q.n; i++) if (Math.hypot((i + 0.5) * L / q.n - (AT[0] + 0.5), (j + 0.5) * L / q.n - (AT[1] + 0.5)) < RADIUS + 1.5) law.rest.push([i, j, q.gap[i + j * q.n]]);
    }
    const whole = (q) => law.rest.reduce((s, [i, j]) => s + q.rate[i + j * q.n], 0);
    // The press's own push, read at step 8 while the glass is still coming
    // down: it lands whole by about step 12 (38w-19e, 38w-19h). `closing`
    // stays at step 20, where the draining Thin Gap film's law is read.
    await hold(8);
    const early = far(await lab.field('vel'));
    await hold(12);
    const closing = far(await lab.field('vel'));
    if (law) law.all20 = whole(await lab.squeeze());
    await hold(SETTLE - 20);
    /*
      The squeeze film's own closing, read twice (PLAN 38w-19e): summed over
      every cell still closing (dh/dt under -0.005 a second) once the hold
      has settled, and again a watch later. A film squeezed by a held palm
      thins by Stefan's law, dh/dt ∝ h³, so a cell that is still closing
      slows as it closes; one that closes at a steady rate is a film being
      driven, not drained. The second read is of the same cells as the
      first (idx), whatever their rate by then: re-picking the cells under
      -0.005 at each read would let one of two rim cells crossing that bar
      halve the sum while the other went on closing as fast. top is the
      thickest gap among them, so a film that reads near zero counts as
      stopped only where it reached the floor.
    */
    const drain = (q, idx) => {
      if (!q) return null;
      const pick = idx ?? [];
      if (!idx) for (let i = 0; i < q.n * q.n; i++) if (q.rate[i] < -0.005) pick.push(i);
      let sum = 0, cells = 0, least = Infinity, top = 0;
      for (const i of pick) { sum += q.rate[i]; if (q.rate[i] < -0.005) cells++; least = Math.min(least, q.gap[i]); top = Math.max(top, q.gap[i]); }
      return { sum, cells, least: pick.length ? least : null, top, idx: pick };
    };
    const film0 = drain(await lab.squeeze());
    let speed = 0, outward = 0, fromPress = 0, peak = 0;
    const SAMPLES = 4;
    for (let s = 0; s < SAMPLES; s++) {
      await hold(WATCH / SAMPLES);
      const f = far(await lab.field('vel'));
      speed += f.speed / SAMPLES; outward += f.outward / SAMPLES; fromPress += f.fromPress / SAMPLES; peak = Math.max(peak, f.speed);
      if (law) law.speed1 = f.speed;
    }
    // Did the press reach the floor? The squeeze film's gap under it.
    const sq = await lab.squeeze();
    let gap = null, rate = null;
    if (sq) {
      const n = sq.n, gx = Math.floor((AT[0] + 0.5) / L * n), gy = Math.floor((AT[1] + 0.5) / L * n);
      gap = sq.gap[gx + gy * n];
      rate = sq.rate[gx + gy * n];
    }
    // How much of the plate the solver reads as air it is pushing on: a
    // bubble that never reached the field (too small for the grid, a
    // setBubbles that stopped landing) would leave the stillness below green
    // with nothing on the plate to be still about.
    const air = trapped ? lab.solver().airDisplacing : 0;
    // The gap of every cell about the palm, for the rim line's law of where a
    // press comes to rest: the same list from the no-press run is the rest gaps.
    const under = sq ? [] : null;
    if (sq) for (let j = 0; j < sq.n; j++) for (let i = 0; i < sq.n; i++) if (Math.hypot((i + 0.5) * L / sq.n - (AT[0] + 0.5), (j + 0.5) * L / sq.n - (AT[1] + 0.5)) < RADIUS + 1.5) under.push([i, j, sq.gap[i + j * sq.n]]);
    const out = { n: sq?.n, under, early, closing, speed, outward, fromPress, peak, gap, rate, air, film0, film1: drain(sq, film0?.idx), plate1: drain(sq), law };
    if (law) {
      law.all1 = whole(sq);
      await hold(drainTo - SETTLE - WATCH);
      const q = await lab.squeeze(), d = drain(q);
      law.late = { speed: far(await lab.field('vel')).speed, cells: d.cells, sum: d.sum, all: whole(q), floor: law.rest.filter(([i, j]) => q.gap[i + j * q.n] <= 0.004001).length };
    }
    return out;
  }, { press, trapped, AMOUNT, RADIUS, AT, BUBBLES, SETTLE, WATCH, over: glassOf, drainTo });

  const still = await run(false);
  const held = await run(true);
  const bubbles = await run(false, true);
  const e = (x) => x.toExponential(2);
  console.log(`  no press:   far speed ${e(still.speed)} (peak ${e(still.peak)}), outward ${still.outward.toFixed(2)}`);
  console.log(`  held press: far speed ${e(held.speed)} (peak ${e(held.peak)}), outward ${held.outward.toFixed(2)} (from the press ${held.fromPress.toFixed(2)}); while closing ${e(held.early.speed)}; gap under it ${held.gap?.toFixed(4)}, its rate ${held.rate?.toFixed(3)} a second`);

  check('the press reached the floor and is holding there', held.gap !== null && held.gap < 0.006 && still.gap > 0.02,
    `gap ${held.gap?.toFixed(4)} under the press (floor 0.004), ${still.gap?.toFixed(4)} there with no press`);
  /*
    The source itself: a film sitting on the floor is not closing, so the
    rate the press source reads under it should be next to nothing. Before
    the bound on the memory it read -8.5 a second here (the closing it
    remembered); the spring's own nudge at the floor is about 0.01.
  */
  check('and the film under it has stopped closing', held.rate !== null && Math.abs(held.rate) < 0.1,
    `dh/dt ${held.rate?.toFixed(3)} a second under the press`);
  // That the press did push liquid out while it closed, so "still once steady"
  // below is a press that stopped, not a press that never reached the flow.
  check('while it closes, the press moves the far plate', held.early.speed > 4 * Math.max(still.speed, 1e-7),
    `${e(held.early.speed)} against ${e(still.speed)} with no press`);
  /*
    Held to the press's own flow while it closed, and to a fixed ceiling,
    not to the control's: the plate with no press reads exactly nothing,
    and a solve converged to its last digit is not what this asks. On
    Classic's glass, main went on at 3.28e-2 once the press was steady, as
    fast as while it closed, half of it straight out from the middle; with
    the source balanced and the press's memory stopped while the press is
    on, 4.6e-5 (peak 6.3e-5). On the lab's glass, where only the balance
    was wrong, 3.99e-3 and 0.95 of it radial before, 3.1e-5 after.

    The direction is asked at half: what is left is the press's own push
    on the liquid round it, a little of which still points away from it
    (0.31 about the press, -0.02 about the middle, at a fiftieth of the
    closing flow's speed); the leak was a flow nine-tenths radial at the
    closing flow's own speed.
  */
  check('once steady, the far plate is nearly still', held.speed < held.early.speed / 20 && held.peak < 3e-4,
    `${e(held.speed)} (peak ${e(held.peak)}, under 3e-4 to pass), against ${e(held.early.speed)} while the press closed (under a twentieth)`);
  check('and not flowing in or out, from the middle of the plate or from the press',
    Math.abs(held.outward) < 0.5 && Math.abs(held.fromPress) < 0.5,
    `${held.outward.toFixed(2)} of the far flow is radial about the middle, ${held.fromPress.toFixed(2)} about the press (under 0.5 to pass)`);
  console.log(`  trapped bubbles: far speed ${e(bubbles.speed)} (peak ${e(bubbles.peak)}), outward ${bubbles.outward.toFixed(2)} (from the bubbles ${bubbles.fromPress.toFixed(2)}); as they arrived ${e(bubbles.early.speed)}`);
  check('the trapped bubbles are on the plate as air the solver pushes on', bubbles.air > 0.0005,
    `${(100 * bubbles.air).toFixed(3)}% of the plate is air`);
  // Their arrival and their presses closing are the physical push (a bubble
  // appearing displaces liquid, a closing gap pushes it out), so that is the
  // yardstick, as the closing press is above.
  check('a trapped bubble arriving moves the far plate', bubbles.early.speed > 4 * Math.max(still.speed, 1e-7),
    `${e(bubbles.early.speed)} against ${e(still.speed)} with nothing on the plate`);
  check('and once the bubbles sit still, the far plate is nearly still', bubbles.speed < bubbles.early.speed / 20 && bubbles.peak < 3e-4,
    `${e(bubbles.speed)} (peak ${e(bubbles.peak)}, under 3e-4 to pass), against ${e(bubbles.early.speed)} as they arrived (under a twentieth)`);
  /*
    The direction asked as a flow, not as a fraction. What is left once the
    bubbles sit still is their presses' own push on the liquid round them,
    and at a six-hundredth of the leak's speed its direction is whatever that
    push happens to be: on the Mac 0.59 of it pointed away from the bubbles,
    at 7.7e-6 (4.6e-6 of outward flow), where the lab read 0.26. The leak was
    a flow straight out at the arrival's own speed: 4.57e-3, 0.79 of it out
    from them, 3.6e-3 of outward flow, 0.71 of what the arrival made. So the
    outward part of the far flow is held to a fiftieth of the arrival's.
  */
  const outFlow = Math.max(Math.abs(bubbles.outward), Math.abs(bubbles.fromPress)) * bubbles.speed;
  check('and not flowing out from them or from the middle', outFlow < bubbles.early.speed / 50,
    `${e(outFlow)} of it flows straight out (${bubbles.outward.toFixed(2)} of the far flow about the middle, ${bubbles.fromPress.toFixed(2)} about the bubbles), against ${e(bubbles.early.speed)} as they arrived (under a fiftieth)`);

  /*
    On a dome (PLAN 38w-19). Clock glasses are curved, so the gap a press
    sits in changes across the plate, and a held press there must come to
    rest as it does flat. It did not: with Classic at Plate Shape 0.2 the
    far plate sped up the longer the hand stayed (2.7e-4 to 5.3e-4 over the
    hold, lab), and Classic went flat to keep this check green. The fault
    was the squeeze film's push: Darcy's flow, −(h²/12ν)∇p, laid on the
    liquid every step on a plate that has no wall friction to take it back.
    On a dome h and p vary about different centres, so that push has a
    curl the projection cannot remove, and it piled up while the press's rim
    went on closing slowly (squeezeVelBuf, gap.ts). Run at 0.2,
    the dome Classic had, and 0.6, Comet River's, at Classic's pressure,
    against the same bars as flat. Flat at a pressure of 0.4 as well, the
    one Classic was turned down from (0.51 of the flow left then pointed
    out from the press). The Thin Gap at 0.6 has its own lines below, held
    for the 900 steps its film takes to drain (38w-19d, heldpresslaw.mjs).
  */
  const plates = [
    { name: 'on a 0.2 dome (Classic\'s, before it went flat)', glass: { ...over, plateCurve: 0.2 } },
    { name: 'on a 0.6 dome (Comet River\'s)', glass: { ...over, plateCurve: 0.6 } },
    { name: 'flat at a pressure of 0.4', glass: { ...over, platePressure: 0.4 } },
  ];
  const film = {};
  const say = (f) => f ? `${f.sum.toFixed(3)} a second over ${f.cells} cells${f.cells ? ` (thinnest ${f.least.toFixed(4)})` : ''}` : 'no squeeze film';
  for (const { name, glass: g } of plates) {
    // Against this glass's own still plate, not the flat one: a dome that
    // drifted with no hand on it would otherwise read as the press's motion.
    const calm = await run(false, false, g);
    const r = await run(true, false, g);
    film[name] = { ...r, stands: palmStands(calm.under, r.under, r.n, { L: 192, at: AT, radius: RADIUS }) };
    console.log(`  its squeeze film still closing: ${say(r.film0)} at ${SETTLE} held steps, ${say(r.film1)} at ${SETTLE + WATCH}`);
    console.log(`  held press ${name}: far speed ${e(r.speed)} (peak ${e(r.peak)}), outward ${r.outward.toFixed(2)} (from the press ${r.fromPress.toFixed(2)}); while closing ${e(r.early.speed)}; gap under it ${r.gap?.toFixed(4)}, its rate ${r.rate?.toFixed(3)} a second`);
    check(`${name}, the press moves the far plate while it closes and is nearly still once steady`,
      r.early.speed > 4 * Math.max(calm.speed, 1e-7) && r.speed < r.early.speed / 20 && r.peak < 3e-4,
      `${e(r.speed)} (peak ${e(r.peak)}, under 3e-4 to pass), against ${e(r.early.speed)} while the press closed (under a twentieth) and ${e(calm.speed)} on the same glass with no press`);
    check(`${name}, the press is on the floor, its film has stopped closing and the far plate is not flowing in or out`,
      r.gap !== null && r.gap < 0.006 && r.rate !== null && Math.abs(r.rate) < 0.1 && Math.abs(r.outward) < 0.5 && Math.abs(r.fromPress) < 0.5,
      `dh/dt ${r.rate?.toFixed(3)} a second under the press (gap ${r.gap?.toFixed(4)}, under 0.006 to pass); ${r.outward.toFixed(2)} of the far flow radial about the middle, ${r.fromPress.toFixed(2)} about the press (under 0.5 to pass)`);
  }

  /*
    The press's rim (PLAN 38w-19e). On the old plate's 0.6 dome two cells at
    the edge of the palm went on closing at a steady rate long after the
    press reached the floor (sum -0.093 a second after 360 held steps, lab,
    review of #1459). A film squeezed out from under a palm thins by
    Stefan's law: its closing rate goes as the cube of its thickness, so
    under a steady push it slows (h ∝ t^-1/2 for a held force, dh/dt ∝
    t^-3/2: from 240 held steps to 360 a still-closing film closes at 0.54
    of its earlier rate), and a film the palm has pressed to the floor stops.
    A cell closing as fast at 360 steps as at 240 is being driven by
    something that is not the palm's squeeze.

    Measured 2026-12-19 when this line was written: it is not the dome's.
    The same two rim cells close at -0.098 a second at 240 held steps and
    -0.093 at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat
    plate at a pressure of 0.4 alike, though their gaps differ (thinnest
    0.0176 to 0.0234 at 240). A film draining would close at a rate set by
    its own thickness; one rate on three plates is a rate the press writes.
    So the line holds every plate, not the dome alone.

    What it was (2026-12-26, `npm run pressrim`): two cells a sixty-fourth
    under the palm, driven to the same floor as the cells wholly under it at
    a sixty-fourth of the rate, so they crept for as long as the hand held.
    A cell under the palm by a share c can go no lower than c of the floor
    and 1 − c of its own rest gap (palmRest, heldpresslaw.mjs), and with
    that in the solver every cell lands within a dozen steps.

    So it reads, on each plate, one of two things. A film still draining:
    the cells closing at 240 held steps (faster than 0.005 a second) close
    at under 0.6 of their summed rate at 360, or have stopped (under 0.01 a
    second) with every one of them on the floor (gap under 0.006). Or a
    press that has landed: the middle on the floor by the bar the lines
    above use, no cell anywhere still closing at 360, and every cell the
    palm touches within 1% of the rest its cover gives it. The second is the
    owner's answer of 2026-12-26: a rim that has completely stopped passes,
    which the first cannot say (it needs a cell still closing at 240 to
    compare). It asks where the cells stand as well as that they are still,
    so a rim clamped at some other height does not pass as landed; the old
    build fails both ways, with those two cells still closing and up to 80%
    off. A rate that stopped being written would read as still: what catches
    that is the control below, whose film must be seen closing.

    The control: the same read sees a film that drains as Stefan's law has
    it. The Thin Gap's film under the same press on the 0.6 dome is still
    draining at this hold's end (38w-19d), and by this line's own bar it
    must read as slowing: it closed at -1.683 a second over 120 cells at 240
    and those same cells at -0.857 at 360, 0.51 of it, against Stefan's
    0.54. That also proves the rate channel is written and read, so the
    owed line is the rim and not a read that calls every film steady.
  */
  const slows = (f0, f1) => !!f0 && !!f1 && f0.cells > 0 &&
    (Math.abs(f1.sum) < 0.6 * Math.abs(f0.sum) || (Math.abs(f1.sum) < 0.01 && f1.top < 0.006));
  const steadyOf = (r) => !!r.film0 && r.film0.cells > 0 && !!r.film1 && Math.abs(r.film1.sum) >= 0.01 && Math.abs(r.film1.sum) > 0.8 * Math.abs(r.film0.sum);
  const ratio = (f0, f1) => f0 && f1 && f0.sum ? (f1.sum / f0.sum).toFixed(2) : 'n/a';
  const thin = await run(true, false, { ...over, plateCurve: 0.6, thinGap: 1, gapThickness: 0.45 }, DRAIN);
  console.log(`  held press on the Thin Gap's 0.6 dome: its squeeze film still closing ${say(thin.film0)} at ${SETTLE} held steps, the same cells ${say(thin.film1)} at ${SETTLE + WATCH}`);
  check('control: the read sees a film draining as a film drains (the Thin Gap\'s under the same press on the 0.6 dome, still closing at 240 held steps, the same cells close at under 0.6 of that rate at 360; Stefan\'s law says 0.54)',
    !!thin.film0 && thin.film0.cells > 0 && slows(thin.film0, thin.film1),
    `${say(thin.film0)} then the same cells ${say(thin.film1)} (${ratio(thin.film0, thin.film1)} of it)`);
  thinDomeLines({ r: thin, check, press: { L: 192, at: AT, radius: RADIUS, amount: AMOUNT }, curve: 0.6, spring: over.gapSpring, dt: DT, settle: SETTLE, watch: WATCH, drain: DRAIN });
  const rims = plates.map(({ name }) => [name, film[name]]);
  const steadyRim = rims.some(([, r]) => steadyOf(r));
  const landed = (r) => r.gap !== null && r.gap < 0.006 && !!r.plate1 && r.plate1.cells === 0 && r.stands.whole >= 80 && r.stands.part >= 40 && r.stands.off < 0.01;
  line('rim', 'on every plate (the 0.2 dome, the 0.6 dome, flat), the press\'s squeeze film slows as it thins (Stefan: the cells still closing at 240 held steps close at under 0.6 of their summed rate at 360, or have stopped on the floor) or the press has landed: nothing is still closing at 360 and every cell stands where the palm\'s cover of it puts it (1%)',
    rims.every(([, r]) => slows(r.film0, r.film1) || landed(r)),
    rims.map(([name, r]) => `${name}: ${say(r.film0)} at ${SETTLE}, the same cells ${say(r.film1)} at ${SETTLE + WATCH} (${ratio(r.film0, r.film1)} of it), the whole plate ${say(r.plate1)}; ${r.stands.whole} whole cells and ${r.stands.part} part-covered, the worst ${(100 * r.stands.off).toFixed(2)}% from its rest`).join('; '),
    steadyRim);
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
