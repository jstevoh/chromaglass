/**
 * The cornstarch in the shaken dish (PLAN 34a-22d): `npm run cornstarch`. In
 * the lab, on the real kernels.
 *
 * Merkt et al. (PRL 92, 184501, 2004) shook a flat layer of cornstarch and
 * water and poked it. Shaken gently the dent closes; harder, it stays open
 * down to the glass for as long as it is shaken; and a layer nobody poked
 * stays flat either way. Nothing in the code names a hole, so this asks
 * whether one law gives all three, and whether the law is the one it says:
 *
 *   law     the height a known wave gains in a millionth of a second, gently
 *           shaken and hard, against the thin-film sum worked out here another
 *           way (Wyart and Cates's curve integrated afresh, six hundred
 *           moments of the shake where the kernel takes six)
 *   gentle  a dent four fifths deep closes at 2 g, and at 12 g in a mix too
 *           thin to lock
 *   hard    the same dent at 12 g opens to the glass in a mix that locks; a
 *           layer with a faint ripple and no dent lies flatter than it did
 *   push    a push takes the share of the depth it says, leaves the dish as
 *           full as it was, and the plate's flow carries the dent at its speed
 *   app     in the app's own step the kick (sim/kickLay.ts) opens a hole where
 *           it lands that is open half a second later, a press dents it, the
 *           lens draws it, and the water is not in the dish as well
 *   move    the grid moves under it, as the governor moves it in a show: every
 *           hole is where it was; and the plate's wipe levels it
 *   off     with no cornstarch in the dish (Shear Thickening without the
 *           Shaker, the Shaker without Shear Thickening) the app's step asks
 *           the device for exactly what a build with the feature cut out asks
 *           for, and its liquid and dye are equal to the bit, before and after
 *
 * and each has a build with the fault it is there to find, which must fail
 * it. `--part=law,off` runs some of them, `--keep` skips the faults.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const parts = arg('part').split(',').filter(Boolean);
const want = (p) => parts.length === 0 || parts.includes(p);
const faults = !process.argv.includes('--keep');
const n = (v, d = 3) => (v === undefined || v === null ? 'none' : Number(v).toPrecision(d));

/** A build of the lab with lines of the source changed, file by file. A line that has moved throws: a control cannot pass by changing nothing. */
const patched = (name, files) => ({
  name,
  setup(b) {
    for (const [file, pairs] of Object.entries(files)) b.onLoad({ filter: new RegExp(`src/${file.replace(/[/.]/g, (c) => (c === '/' ? '[\\\\/]' : '\\.'))}$`) }, (a) => {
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

/** What share of a plain liquid's flow the mix carries at a stress on the floor: 3/T^3 times the integral of s^2 fluidity(s), by two thousand even steps. */
function carries(T, phi) {
  const fluid = (s) => {
    const touch = Math.exp(-5 / s), jam = 0.56 * touch + 0.64 * (1 - touch);
    return (Math.max(0, 1 - phi / jam) / (1 - phi / 0.64)) ** 2;
  };
  let sum = 0;
  for (let i = 0; i < 2000; i++) { const s = T * (i + 0.5) / 2000; sum += s * s * fluid(s) * T / 2000; }
  return T > 1e-6 ? 3 * sum / T ** 3 : 1;
}

/** How a wave a cos(kx) on the layer changes, m/s, at each of `xs`: the thin-film law averaged over the shake. */
function waveRate(xs, { h0, a, k }, g, hz, phi, K) {
  const P = 600;
  const flow = (x) => {
    const h = h0 + a * Math.cos(k * x), slope = -a * k * Math.sin(k * x), third = a * k ** 3 * Math.sin(k * x);
    const q = h * Math.sqrt(Math.PI * hz * K.rho / K.eta), c = Math.cosh(2 * q), o = Math.cos(2 * q);
    const reach = Math.sqrt((c - o) / (c + o)) / (q * Math.SQRT2);
    let sum = 0;
    for (let j = 0; j < P; j++) {
      const push = -K.rho * 9.81 * (1 + g * reach * Math.cos(Math.PI * (j + 0.5) / P)) * slope + K.sigma * third;
      sum += push * h * h * h / (3 * K.eta) * carries(Math.abs(push) * h, phi);
    }
    return sum / P;
  };
  const d = K.dish / K.N / 2;
  return xs.map((x) => -(flow(x + d) - flow(x - d)) / (2 * d));
}

// ------------------------------------------------------------------ the parts

/** A dent four fifths of the depth deep and 9 mm across at half that. */
const DENT = '1 - 0.8 * Math.exp(-(x * x + y * y) / (0.0054 * 0.0054))';

const READ = {
  law: (page) => page.evaluate(async () => {
    await window.lab.create(64, 64, false);
    const C = window.cornLab, K = C.numbers, out = [];
    for (const dial of [0.2, 1.2]) {
      const errs = [await C.alone(), await C.run(1, 0, 24, 0.8, 1e-5)];
      C.lay(`1 + 0.4 * Math.cos(${6 * Math.PI} / ${K.dish} * x)`);
      const row = async () => (await C.raw()).slice(128 * K.N, 129 * K.N), was = await row();
      errs.push(await C.run(1, dial, 24, 0.8, 1e-6));
      const now = await row();
      out.push({ dial, errs, was, rate: now.map((v, i) => (v - was[i]) / 1e-6) });
    }
    return { K, out, phi: C.law.phi(0.8), g: out.map((o) => C.law.shake(o.dial)) };
  }),

  gentle: (page) => page.evaluate(async (DENT) => {
    await window.lab.create(64, 64, false);
    const C = window.cornLab, go = async (dial, thick, steps) => {
      const errs = [await C.alone(), await C.run(1, 0, 24, thick, 1e-5)];
      C.lay(DENT);
      const was = await C.shape();
      errs.push(await C.run(steps, dial, 24, thick));
      return { errs, was, now: await C.shape() };
    };
    return { soft: await go(0.2, 0.8, 90), thin: await go(1.2, 0.3, 30) };
  }, DENT),

  hard: (page) => page.evaluate(async (DENT) => {
    await window.lab.create(64, 64, false);
    const C = window.cornLab, go = async (lay) => {
      const errs = [await C.alone(), await C.run(1, 0, 24, 0.8, 1e-5)];
      C.lay(lay);
      const was = await C.shape();
      errs.push(await C.run(45, 1.2, 24, 0.8));
      return { errs, was, now: await C.shape() };
    };
    const D = C.numbers.dish;
    return { dent: await go(DENT), flat: await go(`1 + 0.002 * (Math.sin(x * ${50 * Math.PI} / ${D}) + Math.sin((x + y) * ${24 * Math.PI} / ${D}))`) };
  }, DENT),

  push: (page) => page.evaluate(async () => {
    await window.lab.create(64, 64, false);
    const C = window.cornLab, K = C.numbers, errs = [await C.alone(), await C.run(1, 0, 24, 0.8, 1e-5)];
    const where = (h) => { let m = 0, x = 0; h.forEach((v, i) => { const d = Math.max(0, 0.0045 - v); m += d; x += d * ((i % K.N) + 0.5) / K.N; }); return x / m; };
    C.poke(0.4, 0.55, 0.05, 0.5);
    errs.push(await C.run(1, 1.2, 24, 0.8, 1e-5));
    const at = [(0.4 - 0.5) * K.dish, (0.55 - 0.5) * K.dish], dent = (await C.at([at]))[0], full = (await C.shape()).mean;
    C.poke(0.4, 0.55, 0.05, 0.6);
    errs.push(await C.run(1, 1.2, 24, 0.8, 1e-5));
    const from = where(await C.raw());
    errs.push(await C.run(30, 1.2, 24, 0.8, 1 / 60, 0.12));
    return { errs, dent, full, depth: K.depth * 1e3, from, to: where(await C.raw()), after: (await C.shape()).mean };
  }),

  app: (page) => page.evaluate(async () => {
    const C = window.cornLab, lab = window.lab, E = window.lensLab, K = C.numbers;
    await lab.create(64, 64, false);
    lab.dyeDisc(0.5, 0.5, 0.45, [0.9, 0.4, 0.2], 0.6);
    lab.flush();
    const o = { thinGap: 1, shearThickening: 0.8, faradayHz: 24, faraday: 1.2 }, at = [[-0.03, 0.01]];
    await lab.step(1, o);
    const see = { kind: 3, settings: { shearThickening: 0.8, faradayHz: 24, faraday: 1.2 } }, S = 128;
    // Where the hole's place is in the picture is asked of a spot of dye laid there first.
    const pts = [];
    for (let y = 2; y < S; y += 4) for (let x = 2; x < S; x += 4) pts.push([x, y]);
    const change = (from, to) => {
      const a = E.at(from, pts), b = E.at(to, pts), d = a.map((p, i) => Math.abs(p[0] - b[i][0]) + Math.abs(p[1] - b[i][1]) + Math.abs(p[2] - b[i][2]));
      const sum = d.reduce((p, q) => p + q, 0), where = [0, 1].map((k) => d.reduce((p, q, i) => p + q * (pts[i][k] + 0.5) / S, 0) / sum);
      d.sort((p, q) => q - p);
      return { where, most: d[0], mid: d[d.length >> 1] };
    };
    await E.draw(S, { ...see, as: 'bare' });
    lab.dyeDisc(0.5 + at[0][0] / K.dish, 0.5 + at[0][1] / K.dish, 0.04, [0.1, 0.3, 0.9], 0.8);
    lab.flush();
    const mark = (await E.draw(S, { ...see, as: 'level' })).error ?? null;
    C.kick(0.5 + at[0][0] / K.dish, 0.5 + at[0][1] / K.dish, 0.001);
    await lab.step(1, o);
    const hit = (await C.at(at, true))[0];
    await lab.step(30, o);
    const later = (await C.at(at, true))[0], shape = await C.shape(true);
    await E.draw(S, { ...see, as: 'hole' });
    const spot = change('bare.plate', 'level.plate'), hole = change('level.lens', 'hole.lens');
    C.bowl(0.7, 0.5, 0.06, 0.004); lab.flush(0.004);
    const beside = (await C.at([[0.2 * K.dish, 0]], true))[0];
    await lab.step(1, o);
    const press = (await C.at([[0.2 * K.dish, 0]], true))[0], held = C.held();
    return { mark, hit, later, shape, spot, hole, beside, press, held, depth: K.depth * 1e3 };
  }),

  move: (page) => page.evaluate(async () => {
    const C = window.cornLab, lab = window.lab, pts = [[0, 0], [0.03, 0.02], [-0.041, 0.033]];
    const o = { thinGap: 1, shearThickening: 0.8, faradayHz: 24, faraday: 1.2 }, hole = '1 - 0.7 * Math.exp(-((x - 0.03) ** 2 + (y - 0.02) ** 2) / 0.00003)';
    await lab.create(96, 64, false);
    await lab.step(1, o);
    C.lay(hole, true);
    const before = await C.at(pts, true), { taken } = await lab.regrid(128), after = await C.at(pts, true);
    await lab.step(1, o);
    C.lay(hole, true);
    lab.solver().clear();
    await lab.step(1, o);
    return { taken, before, after, wiped: await C.shape(true) };
  }),

  off: (page) => page.evaluate(async () => {
    const C = window.cornLab, lab = window.lab, L = 64, out = {};
    const hash = async () => { let h = 2166136261; for (const f of ['vel', 'dye']) { const a = new Uint32Array(new Float32Array(await lab.field(f)).buffer); for (const v of a) h = Math.imul(h ^ v, 16777619) >>> 0; } return h; };
    for (const [name, o] of [['shaken', { thinGap: 1, faradayHz: 24, faraday: 0.6 }], ['thick', { thinGap: 1, shearThickening: 0.8, faraday: 0.6 }]]) {
      await lab.create(96, L, false); lab.dyeDisc(0.4, 0.5, 0.15, [1, 0.4, 0.2], 1); lab.flush();
      for (let k = 0; k < 6; k++) { C.kick(0.5, 0.5, 0.001); C.bowl(0.6, 0.5, 0.1, 0.001); lab.finger(20 + k, 32, 4, 1, 0.4); lab.flush(0.004); await lab.step(1, o, true, false); }
      await C.cost(1, o); // whatever a step makes once
      const before = { hash: await hash(), cost: await C.cost(3, o), held: C.held() };
      await lab.step(2, { ...o, shearThickening: 0.8, faradayHz: 24 });
      const on = C.held();
      await lab.step(2, o);
      out[name] = { before, on, after: { held: C.held(), cost: await C.cost(3, o) } };
    }
    return out;
  }),
};

const clean = (errs) => errs.every((e) => e === null);

/** What each part is held to: lines as [ok, name, numbers]. */
const JUDGE = {
  law({ K, out, phi, g }) {
    const xs = Array.from({ length: 16 }, (_, i) => 128 + i * 6), t = [];
    out.forEach((o, i) => {
      const k = 6 * Math.PI / K.dish, x = (c) => ((c + 0.5) / K.N - 0.5) * K.dish;
      const should = waveRate(xs.map(x), { h0: K.depth, a: 0.4 * K.depth, k }, g[i], 24, phi, K), got = xs.map((c) => o.rate[c]);
      // An eighth of the rate itself, and 2.5 mm/s for the six moments of the shake the kernel takes: they shift where a slope locks a little.
      const most = Math.max(...should.map(Math.abs)), worst = Math.max(...should.map((v, j) => Math.abs(v - got[j]) / (0.125 * Math.abs(v) + 2.5e-3)));
      t.push([clean(o.errs) && most > 1e-5 && worst < 1, `at ${n(g[i])} g a slope moves as the thin-film law says`, `the worst of ${xs.length} places is ${n(worst)} of what is allowed, the fastest moves ${n(most * 1e3)} mm/s`]);
      // The hollow's fill is what crosses the steepest places either side of it, a quarter of a wave from its lowest.
      const c = Math.round(K.N * 2 / 3), w = Math.round(K.N / 12), fill = o.rate.slice(c - w, c + w + 1).reduce((p, q) => p + q, 0) / (2 * w + 1);
      t.push([i ? fill < -1e-4 : fill > 1e-3, i ? 'and liquid runs up it, out of the hollow' : 'and liquid runs down it, into the hollow', `the hollow fills at ${n(fill * 1e3)} mm/s on the whole`]);
    });
    return t;
  },
  gentle(r) {
    const ok = (q, to) => clean(q.errs) && q.was.low < 1.2 && q.now.low > to && q.now.bad === 0;
    return [
      // Its steep walls lock under their own weight too, so it oozes shut where a plain liquid would fall in.
      [ok(r.soft, 3), 'at 2 g a dent closes', `its lowest place goes from ${n(r.soft.was.low)} to ${n(r.soft.now.low)} mm in a second and a half, of 5`],
      [ok(r.thin, 4.9), 'at 12 g it closes at once in a mix with too little starch to lock', `${n(r.thin.was.low)} to ${n(r.thin.now.low)} mm`],
      [Math.abs(r.soft.now.mean - 5) < 0.01 && Math.abs(r.thin.now.mean - 5) < 0.01, 'and the dish is as full as it was', `${n(r.soft.now.mean, 4)} and ${n(r.thin.now.mean, 4)} mm deep on the whole`],
    ];
  },
  hard({ dent, flat }) {
    return [
      [clean(dent.errs) && dent.now.low < 0.9 * dent.was.low && dent.now.bare >= dent.was.bare && dent.now.bad === 0, 'at 12 g the same dent opens to the glass and stays', `lowest ${n(dent.was.low)} to ${n(dent.now.low)} mm, bare ${n(dent.was.bare * 100)} to ${n(dent.now.bare * 100)}% of the dish`],
      [clean(flat.errs) && flat.now.rms < 0.9 * flat.was.rms && flat.now.high < 5.05, 'a layer nobody poked lies flat at the same shake', `its ripple goes from ${n(flat.was.rms * 1e3)} to ${n(flat.now.rms * 1e3)} thousandths of a mm`],
      [Math.abs(dent.now.mean - 5) < 0.01, 'and the dish is as full as it was', `${n(dent.now.mean, 4)} mm`],
    ];
  },
  push(r) {
    const went = r.to - r.from;
    return [
      [clean(r.errs) && Math.abs(r.dent - r.depth / 2) < 0.06, 'a push of half the depth leaves half', `${n(r.dent)} mm of ${n(r.depth)}`],
      [Math.abs(r.full - r.depth) < 0.005 && Math.abs(r.after - r.depth) < 0.01, 'what it pushes out stands round it', `${n(r.full, 5)} mm deep on the whole, ${n(r.after, 5)} half a second on`],
      [Math.abs(went - 0.06) < 0.006, 'the plate\'s flow carries the dent at its own speed', `${n(went)} of the dish in half a second (0.06)`],
    ];
  },
  app(r) {
    return [
      [r.mark === null && r.hit < 1.5, 'a kick opens a hole where it lands', `${n(r.hit)} mm left of ${n(r.depth)}`],
      [r.later < 1.5 && r.shape.bad === 0, 'it is open half a second later', `${n(r.later)} mm, the dish ${n(r.shape.mean, 4)} on the whole`],
      [r.hole.most > 0.1 && r.hole.mid < 0.1 * r.hole.most && Math.hypot(r.hole.where[0] - r.spot.where[0], r.hole.where[1] - r.spot.where[1]) < 0.06, 'the lens draws it, and there alone', `the picture changes by ${n(r.hole.most)} about ${r.hole.where.map((v) => n(v)).join(', ')} (a spot of dye there is at ${r.spot.where.map((v) => n(v)).join(', ')}), and by ${n(r.hole.mid)} over half of it`],
      [r.press < r.beside - 0.5, 'a press dents it', `${n(r.beside)} to ${n(r.press)} mm under it`],
      [r.held.corn && !r.held.water, 'the water is not in the dish as well', JSON.stringify(r.held)],
    ];
  },
  move(r) {
    const off = Math.max(...r.before.map((v, i) => Math.abs(v - (r.after?.[i] ?? 0))));
    return [[r.taken && r.before[1] < 2 && off < 1e-6, 'the grid moves and every hole stays', `taken ${r.taken}, worst ${n(off)} mm off, ${n(r.before[1])} mm left in the hole`],
      [r.wiped.rms < 0.01, 'the wipe levels it', `${n(r.wiped.rms)} mm of relief left`]];
  },
  off(r, cut) {
    const t = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (const [k, said] of [['shaken', 'a dish of water on the shaker'], ['thick', 'a thickening liquid with the Shaker off']]) {
      const q = r[k], c = cut[k];
      t.push([same(q.before.cost, c.before.cost) && q.before.cost.dispatches > 0 && !q.before.held.corn, `${said} asks for what it asked for without the feature`, `${q.before.cost.dispatches} dispatches, ${q.before.cost.buffers} buffers (${c.before.cost.dispatches}, ${c.before.cost.buffers})`]);
      t.push([q.before.hash === c.before.hash, 'its liquid and dye are equal to the bit', `${q.before.hash} (${c.before.hash})`]);
      t.push([q.on.corn && !q.on.water && !q.after.held.corn && q.after.cost.corn === 0 && q.after.cost.dispatches === q.before.cost.dispatches, 'and once the cornstarch has been and gone, again', `held ${q.after.held.corn}, ${q.after.cost.dispatches} dispatches, ${q.after.cost.corn} of its own`]);
    }
    return t;
  },
};

// ------------------------------------------------------------------- the runs

const KERNELS = 'gpu/wgsl/cornstarch.ts', COVER = 'gpu/fluid/cover.ts';
/** The feature cut out of the step: what `off` is compared with. */
const CUT = patched('cut', { [COVER]: [['    this.stepCorn(enc, p);\n', '']] });
const LAW = ['let m = easeAt(length(vec2f(gn, gt)) * depth);', 'let m = 1.0;'];
/** Each part's planted fault: what it is, the build, and which of the part's lines, counted from 0, it has to turn red. */
const FAULT = {
  law: ["a plain liquid in the mix's place", patched('plain', { [KERNELS]: [LAW] }), [0, 2, 3]],
  gentle: ['a slope that runs up whatever the shake', patched('up', { [KERNELS]: [['let gn = -w * slopeN + pullN;', 'let gn = w * slopeN + pullN;']] }), [0, 1]],
  hard: ["a plain liquid in the mix's place", patched('plain', { [KERNELS]: [LAW] }), [0]],
  push: ['a push that throws away what it moves, and a flow that leaves the dent behind', patched('lost', { [KERNELS]: [['p.w * (1.0 - s) *', 'p.w *'], ['+ brought[i]', '']] }), [1, 2]],
  app: ['a kick and a press it never hears', patched('deaf', { [COVER]: [['amount / CORN_PUFF_FULL', '0'], ['(3 * amount) / REST_GAP', '0']] }), [0, 1, 2, 3]],
  move: ['the holes left behind by the grid, and left by the wipe', patched('behind', { [COVER]: [['this.cornPlate.take(enc, carry.corn);', 'this.cornPlate.reset();']], 'gpu/fluid/core.ts': [['    this.shaken?.reset();\n', '']] }), [0, 1]],
  off: ['cornstarch in every dish', patched('always', { [COVER]: [['    if (!cornOn(p.shearThickening, p.faradayHz)) {', '    if (false) {']],
    // and the shaken dish's push on the plate, which the Shaker's own gate would keep out of a dish at 0 Hz
    'gpu/fluid/inputs.ts': [['if (!this.shaken || !((p.faradayHz ?? 0) > 0)) return false;', 'if (!this.shaken) return false;'], ["if (!this.shaken || !((p.faradayHz ?? 0) > 0) || !this.pipeline('addFaraday', VEL)) return;", "if (!this.shaken || !this.pipeline('addFaraday', VEL)) return;"]] }), [0, 1, 2, 3, 4, 5]],
};

async function read(part, plugin) {
  const { page, close } = await openLab({ entry: 'scripts/lab-corn.ts', plugins: plugin ? [plugin] : [], tag: plugin ? `${part}-${plugin.name}` : '' });
  try { return await READ[part](page); } finally { await close(); }
}

const t0 = Date.now();
const names = Object.keys(READ).filter(want);
if (names.length === 0) { console.log(`no such part: ${parts}`); process.exit(1); }
const jobs = [];
for (const p of names) {
  jobs.push({ p, plugin: null });
  if (p === 'off') jobs.push({ p, plugin: CUT, cut: true });
  if (faults) jobs.push({ p, plugin: FAULT[p][1], fault: true });
}
// Three labs at a time: each is a browser drawing on the processor.
const queue = [...jobs];
await Promise.all([0, 1, 2].map(async () => { for (let j = queue.shift(); j; j = queue.shift()) j.got = await read(j.p, j.plugin); }));

let bad = 0, count = 0;
const say = (ok, name, got) => { count++; if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: ${got}`); };
for (const p of names) {
  const of = (f) => jobs.find((j) => j.p === p && f(j))?.got;
  const cut = of((j) => j.cut);
  console.log(`\n${p}`);
  for (const [ok, name, got] of JUDGE[p](of((j) => !j.plugin), cut)) say(ok, name, got);
  if (faults) {
    const red = JUDGE[p](of((j) => j.fault), cut), passed = FAULT[p][2].filter((i) => red[i][0]), first = red[FAULT[p][2][0]];
    say(passed.length === 0, `fault put back: ${FAULT[p][0]}`, passed.length ? `still green: ${passed.map((i) => red[i][1]).join('; ')}` : `${FAULT[p][2].length} red, first: ${first[1]} (${first[2]})`);
  }
}
console.log(`\n${bad ? `${bad} FAILED of ${count}` : `all ${count} passed`} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(bad ? 1 : 0);
