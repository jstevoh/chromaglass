#!/usr/bin/env node
/**
 * The nematic lens is the plate's own liquid crystal between crossed
 * polarisers, and costs nothing when it is off (PLAN 34a-22-nematics).
 *
 *   npm run lensnematics     (the solver, the plate and the lens pass, in the lab: any adapter that computes and renders)
 *
 * `npm run lensreal` asks of every rebuilt lens that it paints nothing. This
 * asks whether this one is the physics it says it is, each part against an
 * answer worked out here from the law, not read from the shader:
 *
 *   1. The optics. Rods laid all one way, at angles, orders, dials, dyes and
 *      plate turns of the check's own: each texel is
 *      sin^2(2 (t - p)) sin^2(pi R / w), band by band, through the dye.
 *   2. Defects. Two dark brushes to a half-charge defect of either sign, and
 *      four to a whole-charge one (the control: the look's text used to
 *      promise four, and this liquid has no such defect).
 *   3. The rods in a flow. A turning liquid turns them at its own rate; in a
 *      steady shear they tumble with Jeffery's period.
 *   4. The flow the rods make: the divergence of their stress, screened by
 *      the glass (Brinkman), and it reaches the plate's velocity.
 *   5. The instability that makes the texture. A slight bend in straight rods
 *      grows at the rate the linear theory gives above the threshold and dies
 *      below it, a splay dies at either; and a close pair of opposite defects
 *      with no activity meets and vanishes.
 *   6. Straight rods with a slight bend, left to themselves with activity up,
 *      tear into half-charge defects, as many plus as minus; with none up they
 *      straighten and no defect is made.
 *   7. Off. A look without it makes no texture, pipeline or pass for it; the
 *      lens on alone changes no bit of the plate; and only Living Silk asks.
 *
 * `--only=<n,n>` runs some groups.
 */
import { openLab } from './lab.mjs';

const only = new Set((process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean));
const want = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [n, !only.size || only.has(String(n))]));
let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const n3 = (v) => v.map((x) => x.toFixed(4)).join(' ');
const deg = (r) => (r * 180) / Math.PI;

const SIZE = 256;
const { page, close } = await openLab({ entry: 'scripts/lab-nematics.ts' });
let r;
try {
  r = await page.evaluate(async ({ SIZE, want }) => {
    const out = { facts: nemLab.facts(), took: {} };
    const N = out.facts.n, P = 2 * Math.PI, ON = { thinGap: 1, nematicSeen: true, dt: 0.004, advection: 1, magnetSeconds: 1 / 60 };
    const still = { faraday: 0 };
    const timed = async (k, run) => { const t = performance.now(); await run(); out.took[k] = Math.round((performance.now() - t) / 100) / 10; };
    const fuvOf = (x, y) => [((x + 0.5) / SIZE - 0.5) / 1.5 + 0.5, ((y + 0.5) / SIZE - 0.5) / 1.5 + 0.5];

    if (want[1]) await timed(1, async () => {
      await lab.create(N, 128);
      await lab.step(1, ON);
      const at = [[128, 128], [70, 90], [190, 60]];
      const shoot = async (name, angle, order, draw = {}) => {
        nemLab.layRods(String(angle), String(order));
        const d = await lensLab.draw(SIZE, { kind: 4, settings: still, as: 's', ...draw });
        const s = await lensLab.surface([[64, 64]]), dye = await lab.field('dye'), L = Math.sqrt(dye.length / 4);
        return { name, angle, order, draw: d, dials: draw, cell: s?.cells[0] ?? null, lens: lensLab.at('s.lens', at), plate: lensLab.at('s.plate', at), dye: at.map(([x, y]) => { const [u, v] = fuvOf(x, y), k = (Math.floor(v * L) * L + Math.floor(u * L)) * 4; return dye.slice(k, k + 4); }) };
      };
      out.optics = [];
      for (const a of [0, 15, 45, 70, 90, 120]) out.optics.push(await shoot(`rods at ${a} degrees`, (a * Math.PI) / 180, 1));
      out.optics.push(await shoot('order 0.6', Math.PI / 4, 0.6));
      out.optics.push(await shoot('the dial at 0.45', Math.PI / 4, 1, { params: [0.45] }));
      out.optics.push(await shoot('the dial at 1.55', Math.PI / 4, 1, { params: [1.55] }));
      out.optics.push(await shoot('mixed 0.5', Math.PI / 4, 1, { mix: 0.5 }));
      out.optics.push(await shoot('on Physical', Math.PI / 4, 1, { physical: true, settings: { ...still, lightModel: 1 } }));
      out.isotropic = await shoot('no order', Math.PI / 4, 0);
      // The plate turned: how far is measured on the plate's own picture, by a dye mark, and not taken from the shader's sign.
      lab.dyeDisc(0.5, 0.5, 2, [0.9, 0.2, 0.5], 0.05); lab.flush();
      out.optics.push(await shoot('dyed', Math.PI / 4, 1));
      lab.dyeDisc(0.62, 0.5, 0.03, [0.2, 0.9, 0.4], 2); lab.flush();
      const ground = [[40, 128], [128, 40]];
      for (const rotation of [0, 0.5]) {
        nemLab.layRods(String(Math.PI / 9), '1');
        const d = await lensLab.draw(SIZE, { kind: 4, settings: still, rotation, as: `t${rotation}` });
        const spot = lensLab.spot(`t${rotation}.plate`);
        const s = await lensLab.surface([[64, 64]]);
        (out.turned ??= []).push({ draw: d, angle: Math.PI / 9, bearing: Math.atan2(spot.y - SIZE / 2, spot.x - SIZE / 2), cell: s.cells[0], lens: lensLab.at(`t${rotation}.lens`, ground) });
      }
      const dye = await lab.field('dye'), L = Math.sqrt(dye.length / 4), k = (Math.floor(L * 0.2) * L + Math.floor(L * 0.5)) * 4;
      out.turnedDye = dye.slice(k, k + 4);
    });

    if (want[2]) await timed(2, async () => {
      await lab.create(N, 128);
      await lab.step(1, ON);
      const ring = [];
      for (let i = 0; i < 360; i++) ring.push([Math.round(127.5 + 60 * Math.cos((i * P) / 360)), Math.round(127.5 + 60 * Math.sin((i * P) / 360))]);
      out.defects = {};
      for (const [name, m] of [['plus', 0.5], ['minus', -0.5], ['whole', 1]]) {
        nemLab.layRods(`${m} * Math.atan2(y - 0.5, x - 0.5) + 0.3`);
        const d = await lensLab.draw(SIZE, { kind: 4, settings: still, as: name });
        out.defects[name] = { draw: d, ring: lensLab.at(`${name}.lens`, ring).map((c) => (c[0] + c[1] + c[2]) / 3) };
      }
    });

    if (want[3]) await timed(3, async () => {
      await lab.create(N, 128);
      const w = 1.2, g = 4;
      out.spin = { w, trail: (await nemLab.alone({ angle: '0.2', u: `${-w * N} * (y - 0.5)`, v: `${w * N} * (x - 0.5)`, steps: 60, every: 10 })).trail };
      out.shear = { g, trail: (await nemLab.alone({ angle: '0.2', u: `${g * N} * (y - 0.5)`, steps: 200, every: 1 })).trail };
    });

    if (want[4]) await timed(4, async () => {
      await lab.create(N, 128);
      const M = 8, bend = `0.1 * Math.sin(${M * P} * x)`;
      const held = await nemLab.alone({ angle: bend, steps: 60, dial: 1, hold: true });
      const row = []; for (let x = 0; x < N; x++) row.push(held.flow[(64 * N + x) * 4 + 1]);
      const along = []; for (let x = 0; x < N; x++) along.push(held.flow[(64 * N + x) * 4]);
      out.flow = { M, row, along };
      out.reach = {};
      for (const [name, dial] of [['on', 1], ['off', 0]]) {
        await lab.create(N, 128);
        const over = { ...ON, activeNematic: dial };
        await lab.step(1, { ...ON, activeNematic: 0 });
        nemLab.layRods(bend);
        await lab.step(30, over);
        const s = await nemLab.speed(ON), f = await nemLab.flow();
        const S = Math.sqrt(s.vel.length / 4), pairs = [];
        for (let x = 24; x < 104; x++) { const i = Math.floor(((x + 0.5) / N) * S); pairs.push([f[(64 * N + x) * 4 + 1], s.vel[(Math.floor(S / 2) * S + i) * 4 + 1] * s.per]); }
        let most = 0; for (let i = 0; i < s.vel.length; i += 4) most = Math.max(most, Math.hypot(s.vel[i], s.vel[i + 1]));
        out.reach[name] = { pairs, most, S, per: s.per };
      }
    });

    if (want[5]) await timed(5, async () => {
      const M = 8;
      out.grow = { M, runs: {} };
      const amp = (q, across) => { let s = 0, c = 0; for (let k = 32; k < 96; k++) for (let j = 48; j < 80; j++) { const i = (across ? k * N + j : j * N + k) * 4, t = 0.5 * Math.atan2(q[i + 1], q[i]), ph = (M * P * (k + 0.5)) / N; s += t * Math.sin(ph); c += t * Math.cos(ph); } return Math.hypot(s, c) / (32 * 32); };
      for (const [name, dial, axis] of [['bend', 0.92, 'x'], ['bendLow', 0.05, 'x'], ['splay', 0.92, 'y']]) {
        await lab.create(N, 128);
        await lab.step(1, { ...ON, activeNematic: 0 });
        nemLab.layRods(`0.02 * Math.sin(${M * P} * ${axis})`);
        const trail = [];
        for (let k = 0; k < 4; k++) { await lab.step(15, { ...ON, activeNematic: dial }); trail.push([(k + 1) / 4, amp(await nemLab.rods(), axis === 'y')]); }
        out.grow.runs[name] = { dial, trail };
      }
      const count = (q) => { let p = 0, m = 0; for (let i = 3; i < q.length; i += 4) { if (q[i] > 0.25) p++; if (q[i] < -0.25) m++; } return [p, m]; };
      const pair = '0.5 * Math.atan2(y - 0.5, x - 0.46) - 0.5 * Math.atan2(y - 0.5, x - 0.54)';
      out.pair = {};
      for (const steps of [6, 360]) out.pair[steps] = count((await nemLab.alone({ angle: pair, steps })).rods);
    });

    if (want[6]) await timed(6, async () => {
      // No term in the solver asks for a defect, so none here is laid: the rods start within half a radian of straight.
      // At 30 steps a second, as a slow screen runs it: ten seconds of the dish in half the steps.
      const count = (q) => { let p = 0, m = 0; for (let i = 3; i < q.length; i += 4) { if (q[i] > 0.25) p++; if (q[i] < -0.25) m++; } return [p, m]; };
      out.tear = {};
      for (const [name, dial, parts] of [['active', 1, 5], ['still', 0, 1]]) {
        await lab.create(N, 128);
        await lab.step(1, { ...ON, activeNematic: 0 });
        nemLab.layRods(`0.3 * Math.sin(${5 * P} * x + 1.5 * Math.sin(${1.7 * P} * y)) + 0.15 * Math.sin(${2.3 * P} * y + 3 * x)`);
        out.tear[name] = [count(await nemLab.rods())];
        for (let k = 0; k < parts; k++) { await lab.step(50, { ...ON, activeNematic: dial, magnetSeconds: 1 / 30 }); out.tear[name].push(count(await nemLab.rods())); }
      }
    });

    if (want[7]) await timed(7, async () => {
      const run = async (over) => {
        await lab.create(N, 128);
        lab.dyeDisc(0.4, 0.5, 0.1, [0.9, 0.3, 0.1], 0.5); lab.flush();
        nemLab.watch();
        await lab.step(8, { thinGap: 1, magnetSeconds: 1 / 60, buoyancy: 0.5, tiltX: 0.5, gravity: 1, ...over });
        const first = nemLab.seen();
        nemLab.watch();
        await lab.step(4, { thinGap: 1, magnetSeconds: 1 / 60, buoyancy: 0.5, tiltX: 0.5, gravity: 1, ...over });
        const later = nemLab.seen();
        return { first, later, dye: await lab.field('dye'), vel: await lab.field('vel') };
      };
      const off = await run({}), seen = await run({ nematicSeen: true }), full = await run({ nematicSeen: true, activeNematic: 0.92 });
      const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) n++; return n; };
      const brief = (x) => ({ textures: x.textures.filter((t) => /nematic/i.test(t)), passes: x.passes.filter((t) => /nematic/i.test(t)), all: x.passes.length, pipelines: x.pipelines, groups: x.groups, dispatches: x.dispatches, crystal: x.crystal });
      out.off = { off: [brief(off.first), brief(off.later)], seen: [brief(seen.first), brief(seen.later)], full: [brief(full.first), brief(full.later)], seenBits: [differ(off.dye, seen.dye), differ(off.vel, seen.vel)], fullBits: [differ(off.dye, full.dye), differ(off.vel, full.vel)], moving: off.vel.filter((v) => v !== 0).length, size: off.dye.length };
      // Let go again: the step after the crystal is switched off is the step that never had it.
      nemLab.watch();
      await lab.step(4, { thinGap: 1, magnetSeconds: 1 / 60, buoyancy: 0.5, tiltX: 0.5, gravity: 1 });
      out.off.after = brief(nemLab.seen());
      out.looks = nemLab.looksWithIt();
      out.back = nemLab.backPlateAsks('living-silk');
    });
    return out;
  }, { SIZE, want });
} finally { await close(); }
if (process.argv.includes('--raw')) console.log(JSON.stringify(r));

const F = r.facts;
const drew = (d) => (d.own && d.drawn && !d.error ? '' : `own ${d.own}, drawn ${d.drawn}, ${d.error ?? 'no device error'}`);

/** The lens by hand: rods at `t` (radians, from the first polariser), order, depth of rods and of liquid (metres), dial, dye density. */
function byHand(t, order, cell, dial, dye) {
  const R = F.dn * order * Math.max(cell.liquid - cell.oil, 0) * 1e9 * dial, open = Math.sin(2 * t) ** 2;
  return [0, 1, 2].map((c) => {
    let sum = 0;
    F.nm.forEach((w, i) => { sum += F.rgb[i][c] * Math.sin((Math.PI * R) / w) ** 2; });
    return Math.max(sum, 0) * open * Math.exp(-(dye[c] * F.dyeDepth / F.dyeGap) * cell.liquid);
  });
}

if (want[1]) {
  console.log('\n1. Rods all one way, by hand');
  const TOL = 0.003;
  for (const s of r.optics) {
    if (!s.cell) { check(s.name, false, 'the plate handed the lens no surface'); continue; }
    const o = s.dials, mix = o.mix ?? 1;
    let worst = -1, say = '';
    s.lens.forEach((got, i) => {
      const light = byHand(s.angle, s.order, s.cell, o.params?.[0] ?? 1, s.dye[i]);
      const hand = light.map((v, c) => (o.physical ? s.plate[i][c] * (1 - mix) + v * mix : (Math.max(0, s.plate[i][c]) ** 2.2 * (1 - mix) + v * mix) ** (1 / 2.2)));
      // Compared as light: near black the screen's encoding stretches a rounding of 1e-7 to 1e-3.
      const d = Math.max(...hand.map((v, c) => Math.abs(o.physical ? v - got[c] : v ** 2.2 - Math.max(0, got[c]) ** 2.2)));
      if (!(d <= worst)) { worst = d; say = `drawn ${n3(got)}, by hand ${n3(hand)}`; }
    });
    check(s.name, !drew(s.draw) && worst <= TOL, `${drew(s.draw) || `${worst.toExponential(1)} apart as light (bar ${TOL})`}; ${say}`);
  }
  const sum = (v) => v[0] + v[1] + v[2], by = (n) => r.optics.find((s) => s.name === n).lens[0];
  check('dark along either polariser and bright between them', sum(by('rods at 0 degrees')) < 0.03 && sum(by('rods at 90 degrees')) < 0.03 && sum(by('rods at 45 degrees')) > 1, `0: ${n3(by('rods at 0 degrees'))}; 45: ${n3(by('rods at 45 degrees'))}; 90: ${n3(by('rods at 90 degrees'))}`);
  check('rods with no common direction pass no light', sum(r.isotropic.lens[0]) < 0.03, n3(r.isotropic.lens[0]));
  const turn = r.turned[1].bearing - r.turned[0].bearing;
  r.turned.forEach((s, k) => {
    const t = s.angle + (k ? turn : 0), other = s.angle - (k ? turn : 0);
    const far = (a) => Math.max(...byHand(a, 1, s.cell, 1, r.turnedDye).map((v, c) => Math.abs(v - s.lens[0][c] ** 2.2)));
    check(k ? 'the polarisers stay with the room: a turned plate turns its rods past them' : 'the same dyed dish, not turned', !drew(s.draw) && far(t) <= TOL, `${drew(s.draw) || `plate's own dye mark at ${deg(s.bearing).toFixed(1)} degrees; ${far(t).toExponential(1)} apart`}${k ? `; turned the other way it would be ${far(other).toFixed(3)} apart, not turned ${far(s.angle).toFixed(3)}` : ''}`);
  });
}

if (want[2]) {
  console.log('\n2. Dark brushes round a defect');
  for (const [name, n] of [['plus', 2], ['minus', 2], ['whole', 4]]) {
    const d = r.defects[name], top = Math.max(...d.ring), dark = d.ring.map((v) => v < top * 0.35);
    const brushes = dark.filter((v, i) => v && !dark[(i + 359) % 360]).length;
    check(name === 'whole' ? 'control: a whole-charge defect, laid by hand, shows four' : `a ${name} half defect shows two`, !drew(d.draw) && brushes === n, `${drew(d.draw) || `${brushes} brushes round the ring`}, brightest ${top.toFixed(3)}, darkest ${Math.min(...d.ring).toFixed(3)}`);
  }
}

/** The rods' angle along a trail, unwrapped (a rod's angle is known to half a turn). */
const angles = (trail) => { let last = null, off = 0; return trail.map(([t, x, y]) => { const a = 0.5 * Math.atan2(y, x); if (last !== null) { if (a - last > Math.PI / 2) off -= Math.PI; if (last - a > Math.PI / 2) off += Math.PI; } last = a; return [t, a + off]; }); };
if (want[3]) {
  console.log('\n3. The rods in a flow');
  const sp = angles(r.spin.trail), [t, a] = sp[sp.length - 1], rate = (a - 0.2) / t;
  check('a liquid turning as a whole turns its rods at its own rate', Math.abs(rate / r.spin.w - 1) < 0.02, `liquid ${r.spin.w} rad/s, rods ${rate.toFixed(4)}`);
  const sh = angles(r.shear.trail), g = r.shear.g, want = (2 * Math.PI) / (g * Math.sqrt(1 - F.lambda ** 2)), start = sh[0][1];
  const hit = sh.findIndex(([, v]) => start - v >= Math.PI), [t1, a1] = sh[hit] ?? [NaN, NaN], [t0, a0] = sh[hit - 1] ?? [NaN, NaN];
  const period = t0 + ((t1 - t0) * (start - Math.PI - a0)) / (a1 - a0) - sh[0][0];
  check('in a steady shear they tumble with Jeffery\'s period', Math.abs(period / want - 1) < 0.03, `shear ${g}/s: half a turn in ${period.toFixed(3)} s, Jeffery ${want.toFixed(3)} s; were they turned by the spin alone, ${((2 * Math.PI) / g).toFixed(3)} s`);
}

const fit = (pairs) => { let xx = 0, xy = 0, yy = 0; for (const [x, y] of pairs) { xx += x * x; xy += x * y; yy += y * y; } return { gain: xy / xx, r: xy / Math.sqrt(xx * yy) }; };
if (want[4]) {
  console.log('\n4. The flow the rods make');
  const k = (2 * Math.PI * r.flow.M) / F.n, l2 = F.screen ** 2, q = (x) => 0.5 * Math.sin(0.2 * Math.sin(k * (x + 0.5)));
  const pairs = [];
  for (let x = 32; x < 96; x++) pairs.push([(-F.z * 0.5 * (q(x + 1) - q(x - 1))) / (1 + 2 * l2 * (1 - Math.cos(k))), r.flow.row[x]]);
  const f = fit(pairs), top = Math.max(...pairs.map((p) => Math.abs(p[0])));
  check('a bend in the rods drives the liquid at minus the divergence of their stress, screened by the glass', Math.abs(f.gain - 1) < 0.02 && f.r > 0.999, `${f.gain.toFixed(4)} of the law, correlation ${f.r.toFixed(5)}, peak ${top.toFixed(3)} cells/s; with no screening it would be ${(1 / (1 + 2 * l2 * (1 - Math.cos(k)))).toFixed(3)} of it`);
  const on = fit(r.reach.on.pairs), off = r.reach.off;
  check('and it reaches the plate\'s own liquid', on.r > 0.95 && on.gain > 0.5 && on.gain < 1.5, `velocity ${on.gain.toFixed(3)} of the drive, correlation ${on.r.toFixed(4)}, fastest ${(r.reach.on.most * r.reach.on.per).toFixed(3)} cells/s`);
  check('control: with Active Nematic at 0 the liquid lies still', off.most === 0, `fastest ${off.most}`);
}

if (want[5]) {
  console.log('\n5. The instability that makes the texture');
  const k = (2 * Math.PI * r.grow.M) / F.n, k2 = k * k;
  const law = (dial, way) => k2 * ((way * (way > 0 ? 1 + F.lambda : 1 - F.lambda) * 0.5 * dial * F.z) / (1 + F.screen ** 2 * k2) - F.k);
  const rate = (run) => { const [a, b] = [run.trail[1], run.trail[run.trail.length - 1]]; return Math.log(b[1] / a[1]) / (b[0] - a[0]); };
  const R = r.grow.runs, rows = [['bend', 1, 'a bend grows at Active Nematic 0.92'], ['bendLow', 1, 'the same bend dies at 0.05, below the threshold'], ['splay', -1, 'a splay dies at 0.92: rods that push outward along themselves only buckle']];
  for (const [name, way, say] of rows) {
    const got = rate(R[name]), exp = law(R[name].dial, way);
    check(say, Math.sign(got) === Math.sign(exp) && Math.abs(got - exp) < 0.25 * Math.abs(exp), `${got.toFixed(3)} a second, linear theory ${exp.toFixed(3)}; bend ${R[name].trail.map((t) => t[1].toFixed(4)).join(' ')}`);
  }
  check('a close pair of opposite defects at rest meets and vanishes', String(r.pair[6]) === '1,1' && String(r.pair[360]) === '0,0', `plus, minus: ${r.pair[6]} after 0.1 s, ${r.pair[360]} after 6 s`);
}

if (want[6]) {
  console.log('\n6. The texture makes itself');
  const A = r.tear.active, S = r.tear.still, [p, m] = A[A.length - 1], say = (t) => t.map((c) => c.join('/')).join(' ');
  check('nearly straight rods tear into half-charge defects of both signs', String(A[0]) === '0,0' && p >= 2 && m >= 2 && Math.abs(p - m) <= 3, `plus/minus every 1.7 s: ${say(A)}`);
  check('control: with no activity none is made', S.every((c) => String(c) === '0,0'), say(S));
}

if (want[7]) {
  console.log('\n7. Off, it is not there');
  const O = r.off, none = (b) => !b.textures.length && !b.passes.length && !b.crystal;
  check('a plate without it makes no texture and runs no pass for it', O.off.every(none), `the first eight steps and the next four: textures ${O.off.map((b) => b.textures.length)}, passes ${O.off.map((b) => b.passes.length)}; ${O.off[1].dispatches} dispatches, ${O.off[1].all} passes`);
  check('control: with the lens on they are seen', O.seen[0].textures.length > 0 && O.seen[1].passes.length === 4 && O.seen[0].crystal, `textures ${O.seen[0].textures.length}, passes in four steps ${O.seen[1].passes.length}`);
  check('the lens on, with no activity, adds one dispatch a step and changes no bit of the dye or the velocity', O.seen[1].dispatches - O.off[1].dispatches === 4 && O.seenBits[0] === 0 && O.seenBits[1] === 0 && O.moving > 0, `${O.seen[1].dispatches - O.off[1].dispatches} dispatches in four steps; values that differ: dye ${O.seenBits[0]}, velocity ${O.seenBits[1]} (${O.moving} velocities are not 0)`);
  check('control: with activity the velocity does change', O.fullBits[1] > 0, `${O.fullBits[1]} of ${O.size} values; ${(O.full[1].dispatches - O.off[1].dispatches) / 4} dispatches more a step`);
  check('once under way it makes no bind group of its own (34a-rev-15)', O.full[1].groups === O.off[1].groups && O.full[0].groups > O.off[0].groups, `steps 9 to 12: ${O.full[1].groups} made with it, ${O.off[1].groups} without; the first eight ${O.full[0].groups} and ${O.off[0].groups}`);
  check('switched off again it is let go, and a step is the step it was', none({ ...O.after, textures: [] }) && O.after.dispatches === O.off[1].dispatches && O.after.all === O.off[1].all, `${O.after.dispatches} dispatches and ${O.after.all} passes, as ${O.off[1].dispatches} and ${O.off[1].all}`);
  check('of every shipped look only Living Silk asks for it', r.looks.length === 1 && r.looks[0].id === 'living-silk' && r.looks[0].seen === true, r.looks.map((l) => `${l.id} ${l.dial} ${l.seen}`).join('; '));
  check('and never on the back plate', r.back.dial === undefined && r.back.seen === undefined, JSON.stringify(r.back));
}

console.log(`\n${Object.entries(r.took).map(([k, s]) => `part ${k} ${s} s`).join(', ')}`);
console.log(failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`);
process.exit(failed ? 1 : 0);
