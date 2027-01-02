/**
 * The elastic liquid behind Physics Lens 2 (PLAN 34a-22-polymer):
 * `npm run polymerstress`. In the lab, on the real kernels.
 *
 * The lens draws one thing, the stress the solver carries, so this asks
 * whether that stress is right, whether it does to the liquid what a stress
 * does, whether the picture is the light it would pass, and whether any look
 * without the lens pays for it or moves by one bit because of it. Each answer
 * it is held to is worked out here another way than the kernel works it out:
 *
 *   flow    a steady shear at four speeds against Giesekus's closed form (no
 *           time step in it), and letting go against his equation integrated
 *           finely here
 *   carry   a stretched patch goes where the liquid goes, at its speed
 *   apart   ferrofluid and oil hold no threads, and the soapy water between
 *           and beside them holds what it would hold alone; in the app's own
 *           step, a stirred drop of ferrofluid is at rest inside
 *   edge    a slanted drop's edge as the lens draws it: the water beside it is
 *           its own colour up to the line and the drop is dark behind it, with
 *           no seam in the steps of the field's cells
 *   push    the speed the stress asks for, against the same balance solved
 *           exactly (a tridiagonal system) from the field as it stands; and in
 *           the app's own step, a patch stretched along x draws in along x and
 *           goes out along y, on the closed dish only
 *   stir    a hard stir: no stretch real threads could not have, and the
 *           liquid left slower than it was, never faster
 *   light   the lens on known stretches, turned and mixed with dye, against
 *           sin^2(pi lag / wavelength) summed over the lamp's spectrum
 *   move    the grid moves under it, as the governor moves it in a show: every
 *           thread is as taut after as before
 *   share   the lens's field stands where the nematic's does in a cartridge's
 *           group (a shader may read sixteen textures, and a cartridge's own
 *           passes and pictures need the rest), so with both live each lens is
 *           handed its own: by the one drawn, not the one picked
 *   off     with the lens off, the app's step asks the device for exactly what
 *           a build with the feature cut out asks for, and its liquid and its
 *           dye are equal to the bit, before the lens is ever on and after
 *
 * and each has a build with the fault it is there to find, which must fail
 * it: an unsplit step, liquid that leaves its stress behind, threads in every
 * liquid alike, a seam where a
 * drop's rest is read into the water, a push that is never laid, a spring
 * answered forward, plane sheets for round ones, a stretch left behind by the
 * grid, the nematic's field handed to every lens, and a stress carried whatever the lens. `--part=flow,light` runs some of them,
 * `--keep` skips the faults.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const parts = arg('part').split(',').filter(Boolean);
const want = (p) => parts.length === 0 || parts.includes(p);
const faults = !process.argv.includes('--keep');

const lines = [];
const say = (part, ok, name, got) => lines.push({ part, ok, name, got });
const n = (v, d = 4) => (v === undefined || v === null ? 'none' : Number(v).toPrecision(d));
const near = (a, b, rel, abs = 0) => Math.abs(a - b) <= Math.abs(b) * rel + abs;

/** A build of the lab with lines of the source changed. A line that has moved throws: a control cannot pass by changing nothing. */
const patched = (name, file, pairs) => ({
  name,
  setup(b) {
    b.onLoad({ filter: new RegExp(`src/${file.replace(/[/.]/g, (c) => (c === '/' ? '[\\\\/]' : '\\.'))}$`) }, (a) => {
      let s = readFileSync(a.path, 'utf8');
      for (const [from, to] of pairs) {
        if (s.split(from).length !== 2) throw new Error(`${name}: the line this fault changes has moved (${from})`);
        s = s.replace(from, () => to);
      }
      return { contents: s, loader: 'ts' };
    });
  },
});

// ---------------------------------------------------------------- the answers

/** Giesekus's relaxation, dS/dt = -(S + alpha S^2) / lambda for a stretch along one axis, by fourth-order steps of a tenth of a millisecond. */
function letGo(s, seconds, K) {
  const f = (v) => -(v + K.alpha * v * v) / K.lambda, h = 1e-4;
  for (let t = 0; t < seconds - h / 2; t += h) {
    const a = f(s), b = f(s + h * a / 2), c = f(s + h * b / 2), d = f(s + h * c);
    s += h * (a + 2 * b + 2 * c + d) / 6;
  }
  return s;
}

/** A tridiagonal system a[i] x[i-1] + b[i] x[i] + c[i] x[i+1] = d[i]. */
function thomas(a, b, c, d) {
  const N = d.length, cp = [], dp = [];
  for (let i = 0; i < N; i++) {
    const m = b[i] - (i ? a[i] * cp[i - 1] : 0);
    cp.push(c[i] / m); dp.push((d[i] - (i ? a[i] * dp[i - 1] : 0)) / m);
  }
  const x = new Array(N);
  for (let i = N - 1; i >= 0; i--) x[i] = dp[i] - (i < N - 1 ? cp[i] * x[i + 1] : 0);
  return x;
}

// ------------------------------------------------------------------ the parts

const SPEEDS = [1, 10, 60, 200];

/** What each part reads in the page. */
const READ = {
  flow: (page) => page.evaluate(async (SPEEDS) => {
    await window.lab.create(64, 64, false);
    const P = window.polymerLab, K = P.numbers, h = K.gapM;
    // Four bands across the plate, each at one speed along x: inside a band nothing changes along the flow or across it.
    const u = SPEEDS.map((w) => w / K.lambda * h / K.rms);
    const errs = [await P.alone(`[[${u}][Math.min(3, Math.floor(y * 4))], 0]`, h)];
    // Forty steps a second for 12.5 s, six relaxation times: what is left of the start is a four-hundredth of it, and less where the shear thins it.
    errs.push(await P.run(500, 1 / 40));
    const mid = SPEEDS.map((_, i) => [0.5, [0.17, 0.375, 0.625, 0.83][i]]);
    const held = await P.at(mid);
    errs.push(await P.alone('[0, 0]', h));
    P.lay('[21, 0, 1, 1]');
    errs.push(await P.run(1, 0)); // the rest state is written by the first step, so lay after one
    P.lay('[21, 0, 1, 1]');
    errs.push(await P.run(63));
    const gone = (await P.at([[0.5, 0.5]]))[0];
    return { K, errs, held, want: SPEEDS.map((w) => P.steady(w)), gone };
  }, SPEEDS),

  carry: (page) => page.evaluate(async () => {
    await window.lab.create(64, 64, false);
    const P = window.polymerLab;
    // A dish a metre deep, so the shear from glass to glass is next to nothing and only the carrying is left.
    const errs = [await P.alone('[0.06, 0.03]', 1), await P.run(1, 0)];
    P.lay('[1 + 8 * Math.exp(-((x - 0.35) ** 2 + (y - 0.4) ** 2) / 0.002), 0, 1, 1]');
    errs.push(await P.run(30));
    const pts = [];
    for (let j = 40; j < 150; j++) for (let i = 40; i < 150; i++) pts.push([(i + 0.5) / P.numbers.N, (j + 0.5) / P.numbers.N]);
    const got = await P.at(pts);
    let m = 0, x = 0, y = 0;
    got.forEach((g, k) => { const s = Math.max(0, g.c[0] - 1.02); m += s; x += s * pts[k][0]; y += s * pts[k][1]; });
    return { errs, x: x / m, y: y / m, dish: P.numbers.dish };
  }),

  apart: (page) => page.evaluate(async () => {
    await window.lab.create(64, 64, false);
    const P = window.polymerLab, lab = window.lab, K = P.numbers;
    // One steady shear along y at ten turns of the relaxation time, over five bands: ferrofluid, water, oil, water with a third of ferrofluid in it, and a third of each.
    const u = 10 / K.lambda * K.gapM / K.rms;
    const errs = [await P.alone(`[0, ${u}]`, K.gapM, '[[1, 0], [0, 0], [0, 1], [0.35, 0], [0.35, 0.35]][Math.min(4, Math.floor(x * 5))]')];
    errs.push(await P.run(500, 1 / 40));
    const held = await P.at([0.1, 0.3, 0.5, 0.7, 0.9].map((x) => [x, 0.5]));
    // The app's own step: a drop of ferrofluid in the middle, or none, and a hand going round across its edge.
    const app = async (drop) => {
      await lab.create(64, 64, false);
      if (drop) { lab.addPhase(0.5, 0.5, 0.22, 1); lab.solver().settlePhase(0.5); }
      lab.flush();
      for (let k = 0; k < 24; k++) {
        const a = k / 24 * Math.PI * 2;
        lab.finger(64 * (0.5 + 0.17 * Math.cos(a)), 64 * (0.5 + 0.17 * Math.sin(a)), 6, -Math.sin(a) * 1.5, Math.cos(a) * 1.5);
        lab.flush(0.004);
        await lab.step(1, { thinGap: 1, polymer: true }, true, false);
      }
      const ring = (r) => Array.from({ length: 16 }, (_, i) => [0.5 + r * Math.cos(i * Math.PI / 8), 0.5 + r * Math.sin(i * Math.PI / 8)]);
      const apart = async (r) => { const g = await P.at(ring(r), true); return g.reduce((s, q) => s + Math.hypot(q.c[0] - q.c[2], 2 * q.c[1]), 0) / 16; };
      return { inside: await apart(0.12), beside: await apart(0.26) };
    };
    return { errs, held, want: P.steady(10), drop: await app(true), none: await app(false) };
  }),

  push: (page) => page.evaluate(async () => {
    const P = window.polymerLab, lab = window.lab, K = P.numbers;
    await lab.create(64, 64, false);
    // A stretch that changes along x only, in liquid at rest: the push is a line of it, warm after thirty steps of the sweeps.
    const errs = [await P.alone('[0, 0]', K.gapM), await P.run(1, 0)];
    P.lay('[6 + 2 * Math.sin(x * 25.132741), 0, 1, 1]');
    errs.push(await P.run(30));
    const row = await P.at(Array.from({ length: K.N }, (_, i) => [(i + 0.5) / K.N, 0.5]));
    // The app's own step: the same solver with the same patch laid in its field, on the closed dish and on the open one.
    const own = async (thinGap, polymer = true) => {
      await lab.create(64, 64, false);
      lab.flush();
      const o = { thinGap, polymer, advection: 1 };
      await lab.step(1, o);
      if (polymer) P.lay('[1 + 30 * Math.exp(-((x - 0.5) ** 2 + (y - 0.5) ** 2) / 0.008), 0, 1, 1]', true);
      await lab.step(6, o);
      const v = await lab.field('vel'), at = (x, y) => { const i = (Math.floor(y * 64) * 64 + Math.floor(x * 64)) * 4; return [v[i], v[i + 1]]; };
      return { left: at(0.43, 0.5), right: at(0.57, 0.5), top: at(0.5, 0.43), bottom: at(0.5, 0.57) };
    };
    return { K, errs, row, closed: await own(1), open: await own(0), none: await own(1, false) };
  }),

  stir: (page, fault) => page.evaluate(async (fault) => {
    const P = window.polymerLab, lab = window.lab, L = 64;
    const go = async (polymer) => {
      await lab.create(96, L, false);
      lab.flush();
      const o = { thinGap: 1, polymer }, worst = { bad: 0 };
      const speed = async () => { const v = await lab.field('vel'); let s = 0, hi = 0; for (let i = 0; i < v.length; i += 4) { const e = v[i] ** 2 + v[i + 1] ** 2; s += e; if (!(e <= hi)) hi = e; } return { mean: Math.sqrt(s / (v.length / 4)), most: Math.sqrt(hi) }; };
      let w = null;
      // Once round the dish in half a second, a fifth of its width from the middle: 30 cm/s, faster than a hand is likely to go.
      for (let k = 0; k < 30; k++) {
        const a = k / 30 * Math.PI * 2;
        lab.finger(L * (0.5 + 0.2 * Math.cos(a)), L * (0.5 + 0.2 * Math.sin(a)), 4, -Math.sin(a) * 2.7, Math.cos(a) * 2.7);
        lab.flush(0.004);
        await lab.step(1, o, true, k % 10 === 9);
        if (polymer && k % 10 === 9) { w = await P.whole(); worst.bad += w.bad; }
      }
      const during = await speed();
      await lab.step(45, o);
      const end = polymer ? await P.whole() : null;
      return { during, after: await speed(), stretch: w, end, bad: worst.bad + (end?.bad ?? 0) };
    };
    // The fault is in the elastic half alone, so its build is not asked for the other.
    return fault ? { elastic: await go(true) } : { elastic: await go(true), plain: await go(false) };
  }, fault),

  // A drop's edge laid slantwise over the cells, its share rising over three of them, in water of one even stretch.
  edge: (page) => page.evaluate(async () => {
    const P = window.polymerLab, lab = window.lab, E = window.lensLab, N = P.numbers.N, S = 512;
    await lab.create(64, 64, false);
    await lab.step(1, { thinGap: 1, polymer: true });
    const d = '(((x - 0.5) * 0.8 + (y - 0.5) * 0.6) * ' + N + ')';
    P.lay(`${d} > 0 ? [1, 0, 1, 1, Math.min(1, 0.5 + ${d} / 3)] : [5, 0, 1, 1, Math.max(0, 0.5 + ${d} / 3)]`, true);
    const shot = await E.draw(S, { kind: 2, params: [1], as: 'edge' }), at = [];
    for (let y = 196; y < 316; y += 3) for (let x = 196; x < 316; x += 2) at.push([x, y]);
    const pts = at.map(([x, y]) => { const [u, v] = P.place(S, x, y); return [u, v, ((u - 0.5) * 0.8 + (v - 0.5) * 0.6) * N]; });
    return { pts, px: E.at('edge.lens', at), err: shot.error ?? (shot.own && shot.drawn ? null : 'not drawn') };
  }),

  light: (page) => page.evaluate(async () => {
    const P = window.polymerLab, lab = window.lab, E = window.lensLab;
    await lab.create(64, 64, false);
    // Dye on the right half only.
    lab.dyeDisc(0.72, 0.5, 0.16, [0.9, 0.35, 0.15], 0.6);
    lab.flush();
    const o = { thinGap: 1, polymer: true };
    await lab.step(1, o);
    const pts = [[38, 64], [90, 64]];
    // The density the solver reads out, where the lens reads the dye: the texture holds its root, and a texture is read straight between its texels.
    const dens = await lab.field('dye'), L = Math.round(Math.sqrt(dens.length / 4));
    const dye = pts.map(([x, y]) => {
      const [u, v] = P.place(128, x, y), px = u * L - 0.5, py = v * L - 0.5, i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j;
      const at = (a, b, c) => Math.sqrt(Math.max(0, dens[(b * L + a) * 4 + c]));
      return [0, 1, 2].map((c) => ((at(i, j, c) * (1 - fx) + at(i + 1, j, c) * fx) * (1 - fy) + (at(i, j + 1, c) * (1 - fx) + at(i + 1, j + 1, c) * fx) * fy) ** 2);
    });
    const out = [];
    const shot = async (name, c, over = {}) => {
      if (c) P.lay(c, true);
      const d = await E.draw(128, { kind: 2, params: [1], as: name, ...over });
      const px = E.at(`${name}.lens`, pts), cells = (await E.surface(pts.map(([x, y]) => [Math.floor(x / 2), Math.floor(y / 2)]))).cells;
      out.push({ name, d, px, plate: E.at(`${name}.plate`, pts), depth: cells.map((q) => q.liquid), dye });
    };
    await shot('rest', '[1, 0, 1, 1]');
    const turned = (apart, deg) => { const a = deg * Math.PI / 90; return `[${20 + apart / 2 * Math.cos(a)}, ${apart / 2 * Math.sin(a)}, ${20 - apart / 2 * Math.cos(a)}, 1]`; };
    for (const [apart, deg] of [[4, 0], [8, 0], [8, 22.5], [8, 45], [15, 70], [30, 110]]) await shot(`${apart} at ${deg}`, turned(apart, deg));
    await shot('dial 1.5', turned(8, 0), { params: [1.5] });
    await shot('dial 0', null, { params: [0] });
    await shot('physical', null, { physical: true });
    await shot('half', null, { mix: 0.5 });
    return { out };
  }),

  move: (page) => page.evaluate(async () => {
    const P = window.polymerLab, lab = window.lab, pts = [[0.3, 0.3], [0.5, 0.62], [0.71, 0.44]];
    await lab.create(96, 64, false);
    await lab.step(2, { thinGap: 1, polymer: true });
    P.lay('[9 + 6 * x, 4 * y, 3 + 2 * y, 1 + x]', true);
    const before = await P.at(pts, true), { taken } = await lab.regrid(128), after = await P.at(pts, true);
    await lab.step(1, { thinGap: 1, polymer: true });
    return { taken, before, after, next: await P.at(pts, true) };
  }),

  // Both fields live at once, as a look with Active Nematic up and this lens on has them. Each lens is drawn with both and then with the other's taken away.
  share: (page) => page.evaluate(async () => {
    const P = window.polymerLab, lab = window.lab, E = window.lensLab, errs = [];
    await lab.create(64, 64, false);
    await lab.step(8, { thinGap: 1, polymer: true, nematicSeen: true, activeNematic: 0.9 });
    P.lay('[3 + 6 * x, 2 * y, 2 + y, 1]', true);
    const shot = async (as, kind, fields, over = {}) => { const d = await E.draw(128, { kind, again: true, as, fields, ...over }); if (d.error || (!over.hurry && !(d.own && d.drawn))) errs.push(`${as}: ${d.error ?? 'not drawn'}`); return d; };
    // First, while the threads' lens has never been built: it is picked over the rods', and until its shader is there the frame is the rods' lens still, which must be handed the rods still.
    await shot('rods both', 4);
    const late = await shot('picked', 2, undefined, { hurry: true });
    await shot('threads both', 2); await shot('threads alone', 2, { nematicQ: null }); await shot('threads none', 2, { polymerC: null });
    await shot('rods alone', 4, { polymerC: null }); await shot('rods none', 4, { nematicQ: null });
    const f = lab.keptPlate().leadFields;
    return { errs, live: [!!f.polymerC, !!f.nematicQ], late: late.own, threads: E.diff('threads both.lens', 'threads alone.lens'), threadsNone: E.diff('threads both.lens', 'threads none.lens'), rods: E.diff('rods both.lens', 'rods alone.lens'), rodsNone: E.diff('rods both.lens', 'rods none.lens'), picked: E.diff('picked.lens', 'rods both.lens') };
  }),

  off: (page) => page.evaluate(async () => {
    const P = window.polymerLab, lab = window.lab, L = 64;
    const over = (polymer) => ({ thinGap: 1, polymer });
    const hash = async () => { let h = 2166136261; for (const f of ['vel', 'dye']) { const a = new Uint32Array(new Float32Array(await lab.field(f)).buffer); for (const v of a) h = Math.imul(h ^ v, 16777619) >>> 0; } return h; };
    const night = async (o) => {
      for (let k = 0; k < 10; k++) { lab.finger(20 + k, 32, 4, 1, 0.4); lab.flush(0.004); await lab.step(1, o, true, false); }
    };
    const fresh = async () => { await lab.create(96, L, false); lab.dyeDisc(0.4, 0.5, 0.15, [1, 0.4, 0.2], 1); lab.flush(); };
    await fresh(); await night(over(undefined));
    await P.cost(1, over(undefined)); // whatever a step makes once
    const before = { hash: await hash(), cost: await P.cost(4, over(undefined)), held: P.held() };
    await lab.step(3, over(true));
    const on = { held: P.held(), cost: await P.cost(4, over(true)) };
    await lab.step(1, over(undefined));
    const after = { held: P.held(), cost: await P.cost(4, over(undefined)) };
    const s = { physicsLens: 0.9, physicsLensType: 2 };
    const has = (v, layer) => { const a = P.beside(v, layer), b = P.beside(v, layer, { polymer: true }); return [a.polymer === true, b.polymer === true, 'polymer' in a]; };
    return { before, on, after, beside: { on: has(s, 0), back: has(s, 1), other: has({ ...s, physicsLensType: 3 }, 0), zero: has({ ...s, physicsLens: 0 }, 0) } };
  }),
};

/** What each part is held to: pushes lines as [ok, name, numbers]. */
const JUDGE = {
  flow(r) {
    const t = [], clean = r.errs.every((e) => e === null);
    SPEEDS.forEach((wi, i) => {
      const g = r.held[i], w = r.want[i], got = { n1: g.c[0] - g.c[2], shear: g.lean[0], czz: g.c[3] };
      t.push([clean && near(got.n1, w.n1, 0.004) && near(got.shear, w.shear, 0.006) && near(got.czz, w.czz, 0.004),
        `sheared at ${wi} turns of the relaxation time it holds Giesekus's steady stress`,
        `stretch difference ${n(got.n1)} (${n(w.n1)}), shear ${n(got.shear)} (${n(w.shear)}), through the depth ${n(got.czz)} (${n(w.czz)})${clean ? '' : `; refused: ${r.errs.find(Boolean)}`}`]);
    });
    const left = r.gone.c[0] - 1, should = letGo(20, 63 / 60, r.K);
    t.push([near(left, should, 0.003), 'let go, it forgets as his equation does', `20 falls to ${n(left)} in 1.05 s (${n(should)})`]);
    return t;
  },
  carry(r) {
    const x = 0.35 + 0.06 * 0.5 / r.dish, y = 0.4 + 0.03 * 0.5 / r.dish;
    return [[r.errs.every((e) => e === null) && Math.hypot(r.x - x, r.y - y) < 0.002, 'a stretched patch goes where the liquid goes', `its middle is at ${n(r.x)}, ${n(r.y)} after half a second (${n(x)}, ${n(y)}), from 0.35, 0.4`]];
  },
  apart(r) {
    const n1 = r.held.map((g) => g.c[2] - g.c[0]), t = [], alone = (v) => near(v, r.want.n1, 0.004), none = (v) => Math.abs(v) < 1e-5;
    t.push([r.errs.every((e) => e === null) && none(n1[0]) && none(n1[2]) && none(n1[4]), 'ferrofluid, oil, and a place mostly the two of them hold no threads', `stretch difference ${n(n1[0])}, ${n(n1[2])}, ${n(n1[4])}`]);
    t.push([alone(n1[1]) && alone(n1[3]), 'the water beside them, and water with a third of ferrofluid in it, hold the steady stress', `${n(n1[1])}, ${n(n1[3])} (${n(r.want.n1)})`]);
    t.push([r.drop.inside < 1e-5 && r.drop.beside > 0.1, 'in the app, a stirred drop of ferrofluid is at rest inside and the water beside it is not', `inside ${n(r.drop.inside, 3)}, beside ${n(r.drop.beside, 3)}`]);
    t.push([r.none.inside > 1, 'control: with no drop there the same stir stretches that liquid', `${n(r.none.inside, 3)}`]);
    return t;
  },
  push(r) {
    const { K } = r, N = K.N, cell = K.dish / N, c = r.row.map((q) => q.c), t = [];
    // The same balance by a direct solve, in metres and pascals, from the field as read back.
    const a = [], b = [], d = [];
    for (let i = 0; i < N; i++) {
      const force = K.modulus * (c[Math.min(N - 1, i + 1)][0] - c[Math.max(0, i - 1)][0]) / (2 * cell);
      const eta = K.solvent + K.modulus * K.lambda * c[i][3] / (1 + K.alpha * (c[i][0] + c[i][2] + c[i][3] - 3));
      const ease = K.gapM ** 2 / (12 * eta), stiff = ease * K.modulus * c[i][0] / 60 / cell ** 2;
      const ends = (i === 0 || i === N - 1) ? 1 : 2;
      a.push(-stiff); b.push(1 + ends * stiff); d.push(ease * force);
    }
    const v = thomas(a, b, a, d);
    let worst = 0, most = 0;
    for (let i = 20; i < N - 20; i++) { worst = Math.max(worst, Math.abs(v[i] - r.row[i].push[0])); most = Math.max(most, Math.abs(v[i])); }
    t.push([r.errs.every((e) => e === null) && most > 1e-5 && worst < most * 0.01, 'the speed a stress asks for is the balance against the glass', `worst ${n(worst, 3)} m/s from a direct solve, of ${n(most, 3)}`]);
    const inx = (q) => q.left[0] - q.right[0], outy = (q) => q.bottom[1] - q.top[1];
    t.push([inx(r.closed) > 0 && outy(r.closed) > 0 && Math.min(inx(r.closed), outy(r.closed)) > 1e-3, 'liquid stretched along x draws in along x and goes out along y', `in ${n(inx(r.closed), 3)}, out ${n(outy(r.closed), 3)} (solver units)`]);
    t.push([Math.abs(inx(r.none)) + Math.abs(outy(r.none)) < 1e-3 * (inx(r.closed) + outy(r.closed)), 'control: the same dish without the lens does not stir', `in ${n(inx(r.none), 3)}, out ${n(outy(r.none), 3)}`]);
    t.push([Math.abs(inx(r.open)) + Math.abs(outy(r.open)) < 1e-3 * (inx(r.closed) + outy(r.closed)), 'on the open dish it is carried and does not push', `in ${n(inx(r.open), 3)}, out ${n(outy(r.open), 3)}`]);
    return t;
  },
  stir(r) {
    const e = r.elastic, p = r.plain;
    return [
      [e.bad === 0 && Number.isFinite(e.during.most), 'a hard stir makes no stretch real threads could not have', `${e.bad} cells; most ${n(e.stretch?.max, 3)}, one in a hundred past ${n(e.stretch?.p99, 3)}`],
      [e.stretch?.p90 > 5, 'control: the stir does stretch the liquid', `one cell in ten past ${n(e.stretch?.p90, 3)}`],
      [e.during.most < p.during.most * 1.25 && e.after.mean < e.during.mean * 0.5 && e.after.most < p.during.most, 'the spring never throws the liquid faster than the hand did', `most ${n(e.during.most, 3)} in the stir (${n(p.during.most, 3)} without), mean ${n(e.during.mean, 3)} falling to ${n(e.after.mean, 3)}`],
      [e.end.p90 < e.stretch.p90 * 0.5 && e.end.p90 > 0.2, 'let go, the stress fades and is not gone at once', `one in ten past ${n(e.end.p90, 3)} after 0.75 s`],
    ];
  },
  light(r, K) {
    const t = [];
    for (const s of r.out) {
      const m = /^([\d.]+) at/.exec(s.name), apart = s.name === 'rest' ? 0 : m ? +m[1] : s.name.startsWith('dial') ? 8 : 8;
      const dial = s.name === 'dial 1.5' ? 1.5 : s.name === 'dial 0' ? 0 : 1, mix = s.name === 'half' ? 0.5 : 1, physical = s.name === 'physical';
      // As light, not as the screen's code for it. The lens reads a table of 20 nm of lag straight between its rows, which on a wave of 450 nm is out by up to 0.005.
      let worst = 0, at = '';
      s.px.forEach((px, i) => {
        // Nanometres: the stress-optical coefficient (3.5e-7 per Pa), the modulus, the depth, and the light down and back.
        const lag = 2 * 3.5e-7 * K.modulus * apart * s.depth[i] * dial * 1e9;
        const colour = spectrum(lag, K), dye = s.dye[i];
        px.forEach((v, c) => {
          const lit = Math.max(0, colour[c]) * Math.exp(-2 * 0.2 * dye[c]), under = physical ? s.plate[i][c] : Math.max(0, s.plate[i][c]) ** 2.2;
          const sum = under * (1 - mix) + lit * mix, drew = physical ? v : Math.max(0, v) ** 2.2;
          const off = Math.abs(sum - drew);
          if (!(off <= worst)) { worst = off; at = `light ${n(drew, 3)}, by hand ${n(sum, 3)}, at a lag of ${n(lag, 3)} nm`; }
        });
      });
      t.push([s.d.own && s.d.drawn && !s.d.error && worst < 0.008, `the light by hand: ${s.name}`, `worst ${n(worst, 2)}; ${at}${s.d.error ? `; ${s.d.error}` : ''}`]);
    }
    const dyes = r.out[1].dye;
    t.push([dyes[1][1] > 0.15 && dyes[0][1] < 0.01 && r.out[0].px.flat().every((v) => v < 0.03), 'control: one place is dyed and one is not, and at rest both are dark', `dye ${n(dyes[1][1], 2)} and ${n(dyes[0][1], 2)}; brightest at rest ${n(Math.max(...r.out[0].px.flat()), 2)}`]);
    return t;
  },
  edge(r) {
    const { pts, px, err } = r, t = [], far = pts.findIndex((p) => p[2] < -12), lit = px[far], dark = (v) => Math.max(...v) < 0.02;
    // Distance from the line in the plate's cells: under 0 is the water. A picture's pixel is a quarter of a cell, and the line is one of them wide.
    const water = pts.map((p, i) => [p[2], px[i]]).filter(([d]) => d < -0.35), drop = pts.map((p, i) => [p[2], px[i]]).filter(([d]) => d > 0.35);
    const off = Math.max(...water.map(([, v]) => Math.max(...v.map((c, k) => Math.abs(c - lit[k]))))), leak = Math.max(...drop.map(([, v]) => Math.max(...v)));
    t.push([!err && !dark(lit) && off < 0.02, 'the water is one colour right up to the edge of a drop', `worst ${n(off, 2)} from the colour far from it, over ${water.length} places${err ? `; ${err}` : ''}`]);
    t.push([!err && leak < 0.02 && drop.length > 100, 'and the drop is black right up to it, along a line and not the cells', `brightest ${n(leak, 2)}, over ${drop.length} places`]);
    return t;
  },
  move(r) {
    const all = (q) => (q ?? []).flatMap((c) => [...c.c, ...c.lean]), was = all(r.before), is = all(r.after), t = [];
    const worst = was.length === is.length ? Math.max(...was.map((v, i) => Math.abs(v - is[i]))) : Infinity;
    t.push([r.taken && worst < 1e-5, 'the grid moves and every thread is as taut as it was', `worst ${n(worst, 2)} of a stretch of ${n(was[0], 3)}${r.after ? '' : '; the new solver has no stress field'}`]);
    // One sixtieth of a second of a still liquid that remembers for two: a little less, and not much.
    const kept = (r.next ?? []).map((c, i) => (c.c[0] - c.c[2]) / (r.before[i].c[0] - r.before[i].c[2]));
    t.push([kept.length === 3 && kept.every((v) => v < 1 && v > 0.9), 'and the next step goes on from there', `${kept.map((v) => n(v, 3)).join(', ') || 'nothing'} of it left a step later`]);
    return t;
  },
  share(r) {
    const t = [], told = (d) => `${d.count} of ${d.texels} pixels differ, by ${n(d.max, 2)} at most`, same = (d) => d.count === 0 && d.bad === 0;
    t.push([r.errs.length === 0 && r.live.every(Boolean) && r.threadsNone.max > 0.1 && r.rodsNone.max > 0.1, 'control: both fields are live, and without its own each lens is another picture', `${told(r.threadsNone)}; ${told(r.rodsNone)}${r.errs.length ? `; ${r.errs.join('; ')}` : ''}`]);
    t.push([same(r.threads), 'this lens is handed the threads, with the rods live or not', told(r.threads)]);
    t.push([same(r.rods), 'the nematic lens is handed the rods, with the threads live or not', told(r.rods)]);
    t.push([!r.late && same(r.picked), 'and goes on being handed them while this one, just picked, is still built', told(r.picked)]);
    return t;
  },
  off(r, K, cut) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), t = [];
    const c = (q) => `${q.textures} textures, ${q.buffers} buffers, ${q.passes} passes, ${q.dispatches} dispatches`;
    t.push([!r.before.held.plate && r.before.cost.polymer === 0 && same(r.before.cost, cut.before.cost), 'the lens off, a step asks for what it asks for with the feature cut out', `${c(r.before.cost)}; cut out: ${c(cut.before.cost)}`]);
    t.push([r.before.hash === cut.before.hash, 'the lens off, the liquid and the dye are equal to the bit', `${r.before.hash.toString(16)}, cut out ${cut.before.hash.toString(16)}`]);
    t.push([r.on.held.plate && r.on.cost.polymer > 0 && r.on.cost.passes > r.before.cost.passes, 'control: the lens on, the same counter sees the field', `${c(r.on.cost)}`]);
    t.push([!r.after.held.plate && r.after.held.groups === 0 && same(r.after.cost, r.before.cost), 'switched off again, it holds nothing and costs nothing', `${c(r.after.cost)}; ${r.after.held.groups} groups kept`]);
    const b = r.beside;
    t.push([b.on[0] && b.on[1] && ![b.back, b.other, b.zero].flat().some(Boolean), 'the step asks for it with this lens up, on the front plate, and never else', `on ${b.on.slice(0, 2)}; back plate ${b.back}; another lens ${b.other}; lens at 0 ${b.zero}`]);
    return t;
  },
};

/** sin^2(pi lag / wavelength) over the lamp and the eye, as linear screen light: the app's own sum (lib/polar.ts, held by `npm run polar`), asked for at every nanometre of lag, where the lens reads a table of 20. */
function spectrum(lag, K) { return K.colourOf(lag); }

// ------------------------------------------------------------------- the runs

const KERNELS = 'gpu/wgsl/polymer.ts', COVER = 'gpu/fluid/cover.ts', LENS = 'gpu/wgsl/lenses/polymer.ts', PASS = 'gpu/cartridgePass.ts';
/** The feature cut out of the step: what `off` is compared with. */
const CUT = patched('cut', COVER, [['    this.stepPolymer(enc, p);\n', ''], ['    if (this.polymerPlate && this.thinLive) {', '    if (false) {']]);
/** Each part's fault, and how many of its lines must go red. */
const FAULT = {
  flow: ['the stretch taken whole, before the forgetting', patched('unsplit', KERNELS, [
    ['1.0 + 0.5 * gx.x, 0.5 * gx.y, 0.0,', '1.0 + gx.x, gx.y, 0.0,'], ['0.5 * gy.x, 1.0 + 0.5 * gy.y, 0.0,', 'gy.x, 1.0 + gy.y, 0.0,'],
    ['0.5 * lean.x, 0.5 * lean.y, 1.0 - 0.5 *', 'lean.x, lean.y, 1.0 -'], ['  C = F * C * Ft;\n\n  // A number', '\n  // A number']])],
  carry: ['a liquid that leaves its stress behind', patched('left', KERNELS, [['carried(uv - moved(uv - 0.5 * here))', 'carried(uv)']])],
  apart: ['threads in every liquid alike', patched('alike', KERNELS, [['  if (other > 0.5) { C = one; }\n', '']])],
  push: ['a push that is never laid', patched('nopush', COVER, [['    if (this.polymerPlate && this.thinLive) {', '    if (false) {']])],
  stir: ['the spring answered forward, in one step', patched('forward', KERNELS, [['* (held / max(stiff, 1e-9)), held, 0.0)', ', 0.0, 0.0)']])],
  light: ['plane sheets for round ones', patched('plane', LENS, [['apart = length(vec2f(c.x - c.z, 2.0 * c.y));', 'apart = abs(2.0 * c.y);']])],
  edge: ['the rest inside a drop spread over the water beside it', patched('seam', LENS, [['if (c.w <= 0.5) {', 'if (true) {']])],
  move: ['a stretch left behind by the grid', patched('behind', COVER, [['this.polymerPlate.take(enc, carry.polymer);', 'this.polymerPlate.reset();']])],
  share: ['the nematic\'s field handed to every lens', patched('handed', PASS, [['    const lensField = ownField === \'polymerC\' ? fields?.polymerC ?? null : nematicQ;', '    const lensField = fields?.nematicQ ?? null;']])],
  off: ['a stress carried whatever the lens', patched('always', COVER, [['    if (!p.polymer) {', '    if (false) {']])],
};

async function read(part, plugin, fault = false) {
  const { page, close } = await openLab({ entry: 'scripts/lab-polymer.ts', plugins: plugin ? [plugin] : [], tag: plugin?.name ?? '' });
  try { return await READ[part](page, fault); } finally { await close(); }
}

const t0 = Date.now();
const names = Object.keys(READ).filter(want);
if (names.length === 0) { console.log(`no such part: ${parts}`); process.exit(1); }
const K = await (async () => {
  const { page, close } = await openLab({ entry: 'scripts/lab-polymer.ts', tag: 'numbers' });
  try {
    const k = await page.evaluate(() => ({ ...window.polymerLab.numbers, lags: Array.from({ length: 6001 }, (_, g) => window.polymerLab.colour(g)) }));
    return { ...k, colourOf: (g) => { const i = Math.min(5999, Math.floor(g)), f = g - i; return k.lags[i].map((v, c) => v + (k.lags[i + 1][c] - v) * f); } };
  } finally { await close(); }
})();

const jobs = [];
for (const p of names) {
  jobs.push({ p, plugin: null });
  if (p === 'off') jobs.push({ p, plugin: CUT, cut: true });
  if (faults) jobs.push({ p, plugin: FAULT[p][1], fault: true });
}
// Three labs at a time: each is a browser drawing on the processor.
const queue = [...jobs];
await Promise.all([0, 1, 2].map(async () => { for (let j = queue.shift(); j; j = queue.shift()) j.got = await read(j.p, j.plugin, !!j.fault); }));

for (const p of names) {
  const of = (f) => jobs.find((j) => j.p === p && f(j))?.got;
  const cut = of((j) => j.cut);
  const plain = JUDGE[p](of((j) => !j.plugin), K, cut);
  for (const [ok, name, got] of plain) say(p, ok, name, got);
  if (faults) {
    const red = JUDGE[p]({ ...of((j) => !j.plugin), ...of((j) => j.fault) }, K, cut).filter(([ok]) => !ok);
    say(p, red.length > 0, `fault put back: ${FAULT[p][0]}`, red.length ? `${red.length} red, first: ${red[0][1]} (${red[0][2]})` : 'nothing went red');
  }
}
let part = '';
for (const l of lines) {
  if (l.part !== part) { part = l.part; console.log(`\n${part}`); }
  console.log(`  ${l.ok ? 'ok  ' : 'FAIL'} ${l.name}: ${l.got}`);
}
const bad = lines.filter((l) => !l.ok).length;
console.log(`\n${bad ? `${bad} FAILED of ${lines.length}` : `all ${lines.length} passed`} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(bad ? 1 : 0);
