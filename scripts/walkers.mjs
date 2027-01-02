/**
 * The walking drops behind Physics Lens 6 (PLAN 34a-22-pilotwave):
 * `npm run walkers`. In the lab, on the real kernels.
 *
 * The lens draws two things, the shaken surface and the drops on it, so this
 * asks whether the drops walk as real ones do, whether the surface is the one
 * they make, whether the picture is the light it would send back, and whether
 * a shaken dish without them pays for it or moves by one bit because of it.
 * What each answer is held to is worked out another way than the app does:
 * scripts/walkersref.mjs sums the standing waves one by one with no grid, and
 * the light is traced here by angles where the lens works by vectors.
 *
 *   book    every landing worked out one by one with the app's constants, at
 *           the shaking an experiment was done at (80 a second, a drop of
 *           0.4 mm): where a drop starts to walk and how fast it goes, against
 *           what was measured; and the app's quick law against the same
 *   walk    three drops at 0.90 of the threshold, one alone and two beside each
 *           other: each one's way and speed against the reference, and the
 *           surface along a line through them
 *   rest    the same three at 0.55 of it: nobody walks
 *   touch   the dish not shaken: a drop sliding to a stop, two that
 *           their own dents pull together held apart, and one sent at the rim turned back
 *   light   the lens on a surface laid by hand, turned, dyed, curved and with
 *           the dial up: the open surface and a drop, pixel by pixel
 *   share   the drops are handed to their lens where the shaken dish's waves
 *           are handed to every other one, so with both live each gets its own:
 *           by the lens that is drawn, not the one picked
 *   move    the grid moves under it, as the governor moves it in a show: the
 *           drops and the wave are where they were
 *   off     without the lens, a shaken dish asks the device for exactly what a
 *           build with the drops cut out asks for, and its surface, liquid and
 *           dye are equal to the bit before the drops come; once they have gone
 *           it holds nothing of theirs and asks for no more than it did
 *
 * and each has a build with the fault it is there to find, which must fail
 * it: a landing that drags three times as hard, a dent laid at the end of a
 * drop's step and not its middle, the wave tuned to first order only, a dent
 * three times too deep, one laid fresh, a landing that knows no third harmonic,
 * no air film and no rim, a drop over a flat mirror, the waves handed to the drops' lens and the drops
 * to every lens, drops left behind by the grid, and drops in every shaken dish. `--part=walk,light` runs some of them, `--keep`
 * skips the faults.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { plateUv } from './lensbyhand.mjs';
import { bounce, dish, edge, walk } from './walkersref.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const parts = arg('part').split(',').filter(Boolean);
const want = (p) => parts.length === 0 || parts.includes(p);
const faults = !process.argv.includes('--keep');
const mm = (v, d = 2) => (v * 1e3).toFixed(d);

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

/* The oil and the drop, from the papers and the maker's sheet, not from the app (20 cSt silicone oil; sin 2a and C: lib/walkers.ts says who measured them). */
const OIL = { nu: 20.9e-6, sigma: 0.0206, rho: 949 }, LAW = { sin2: 0.5, skid: 0.17 }, INDEX = 1.4;
const HZ = 32, SIDE = 0.2, CELLS = 256;
/** A drop whose own ringing keeps time with the shaking: 2 pi f / sqrt(sigma / rho R³) = 0.8. */
const sized = (hz) => (OIL.sigma / OIL.rho * (0.8 / (2 * Math.PI * hz)) ** 2) ** (1 / 3);
const REF = { hz: HZ, ...OIL, ...LAW, h: 3e-3, R: sized(HZ), side: SIDE, cells: CELLS, dt: 1 / 120 }; // stepped as the app steps it; what that step costs is a line of "book"
/** One drop alone, nudged, and two at rest nine millimetres apart. Eight is near a distance two drops rest at in each other's waves, where they move 0.07 mm in the second and say nothing; from nine they are drawn in by 0.8. Metres, metres a second. */
const THREE = [[0.06, 0.07, 0.002, 0.001], [0.13, 0.13, 0, 0], [0.1383, 0.1334, 0, 0]];
const LINE = [[0.05, 0.072], [0.08, 0.072]];
const SHAKE = { walk: [0.9, 1], rest: [0.55, 0.5], touch: [0, 0.5] };
const TOUCH = [[0.06, 0.06, 0.06, 0], [0.13, 0.06, 0, 0], [0.13 + 2e-3, 0.06, 0, 0], [0.1, 0.1 + 0.46 * SIDE - 1e-3, 0, 0.06]];

// ------------------------------------------------------------------ the parts

const LIT = [
  { name: 'level, no dye', lay: { depth: 0.003 } },
  { name: 'tipped to the amber lamp', lay: { depth: 0.003, slope: [0.002, 0.03] } },
  { name: 'tipped, on a turned plate', lay: { depth: 0.003, slope: [0.02, -0.018] }, over: { rotation: 0.7 } },
  { name: 'dyed', lay: { depth: 0.003, slope: [0.004, 0.006], dye: [0.1, 0.5, 0.9, 0.6] } },
  { name: 'on a slope that changes under it', lay: { depth: 0.003, cap: { x: 0.002, y: 0.0015, R: 0.1, rim: 0.009 } } },
  { name: 'the dial at 2.5', lay: { depth: 0.003, slope: [-0.01, -0.006] }, params: [2.5] },
];
const SIZE = 256, ZOOM = 24, MIDDLE = [0.1003, 0.0996];
const view = (c) => ({ rotation: 0, zoom: ZOOM, cx: 0.5, cy: 0.5, ...c.over });
/** The texels read: a fan over the drop from its middle to just inside its edge, and round it. */
const TEXELS = (() => {
  const px = sized(HZ) / SIDE * 1.5 * ZOOM * SIZE, out = [];
  for (const [i, b] of [0, 0.3, 0.55, 0.72, 0.84, 0.92, 1.15, 1.6, 2.4].entries()) for (let a = 0; a < 7; a++) {
    const t = a * 2 * Math.PI / 7 + i * 0.4, at = MIDDLE.map((v) => (v / SIDE - 0.5) * 1.5 * ZOOM * SIZE + SIZE / 2);
    out.push([Math.round(at[0] + b * px * Math.cos(t) - 0.5), Math.round(at[1] + b * px * Math.sin(t) - 0.5)]);
  }
  return out;
})();

/** What each part reads in the page. */
const RUN = (part, drops) => (page) => page.evaluate(async ({ HZ, drops, share, seconds, LINE }) => {
  await window.lab.create(64, 64, false);
  const P = window.walkerLab, oil = P.at(HZ), made = await P.alone(HZ, drops), r = await P.run(seconds, share * oil.oil, HZ, 0.25);
  return { err: made ?? r.err, oil, drops: r.out.map((d) => drops.map((_, i) => d.slice(4 * i + 4, 4 * i + 8))), line: await P.line(LINE[0], LINE[1], 61) };
}, { HZ, drops, share: SHAKE[part][0], seconds: SHAKE[part][1], LINE });
const READ = {
  book: async (page) => page.evaluate(async () => { await window.lab.create(64, 64, false); return window.walkerLab.numbers; }),
  walk: RUN('walk', THREE), rest: RUN('rest', THREE), touch: RUN('touch', TOUCH),
  light: (page) => page.evaluate(async ({ LIT, SIZE, MIDDLE, TEXELS, HZ, views }) => {
    await window.lab.create(64, 64, false);
    const P = window.walkerLab, E = window.lensLab, out = [];
    // The app's own dish with the lens up, for one step of a microsecond: the drops are there and have gone nowhere.
    await window.lab.step(1, { faraday: 0.01, faradayHz: HZ, walkers: true, magnetSeconds: 1e-6 });
    P.lay([[...MIDDLE, 0, 0], ...Array.from({ length: 47 }, () => [0.01, 0.01, 0, 0])], true);
    for (const [i, c] of LIT.entries()) {
      E.lay(c.lay);
      const d = await E.draw(SIZE, { kind: 6, params: c.params ?? [1], as: 'a', physical: true, ...views[i], again: i > 0 });
      out.push({ d, px: E.at('a.lens', TEXELS) });
    }
    return { out, lens: P.numbers.lens, K: E.lenses().five };
  }, { LIT, SIZE, MIDDLE, TEXELS, HZ, views: LIT.map(view) }),
  share: (page) => page.evaluate(async () => {
    const P = window.walkerLab, lab = window.lab, E = window.lensLab, errs = [];
    await lab.create(64, 64, false);
    await lab.step(4, { faraday: 0.9, faradayHz: 32, walkers: true, magnetSeconds: 1 / 40 });
    P.lay([[0.1, 0.1, 0, 0], [0.08, 0.11, 0, 0]], true);
    await lab.step(1, { faraday: 0.9, faradayHz: 32, walkers: true, magnetSeconds: 1 / 40 });
    // A surface tipped to the amber lamp, bright beside a drop: over the lab's own black dish a drop is a dark thing on a dark one.
    E.lay({ depth: 0.003, slope: [0.002, 0.03] });
    const WAVES = { kind: 0, waves: true }, DROPS = { kind: 6 };
    const shot = async (as, which, fields, hurry) => { const d = await E.draw(256, { ...which, as, fields, hurry, physical: true, zoom: 4, again: true }); if (d.error || (!hurry && !(d.own && d.drawn))) errs.push(`${as}: ${d.error ?? 'not drawn'}`); return d; };
    // First, while the drops' lens has never been built: it is picked over the waves', and until its shader is there the frame is the waves' lens still.
    await shot('waves both', WAVES);
    const late = await shot('picked', DROPS, undefined, true);
    await shot('drops both', DROPS); await shot('drops alone', DROPS, { faradayEta: null }); await shot('drops none', DROPS, { walkers: null });
    await shot('waves alone', WAVES, { walkers: null }); await shot('waves none', WAVES, { faradayEta: null });
    const f = lab.keptPlate().leadFields, diff = (a, b) => E.diff(`${a}.lens`, `${b}.lens`);
    return { errs, live: [!!f.walkers, !!f.faradayEta], late: late.own, drops: diff('drops both', 'drops alone'), dropsNone: diff('drops both', 'drops none'), waves: diff('waves both', 'waves alone'), wavesNone: diff('waves both', 'waves none'), picked: diff('picked', 'waves both') };
  }),
  move: (page) => page.evaluate(async () => {
    const P = window.walkerLab, lab = window.lab, out = [];
    for (const walkers of [true, undefined]) {
      await lab.create(96, 64, false);
      const over = { faraday: walkers ? 0.9 : 0.3, faradayHz: 32, walkers, magnetSeconds: 1 / 40 };
      await lab.step(4, over);
      if (walkers) { P.lay([[0.06, 0.07, 0.01, 0.005], [0.12, 0.13, -0.004, 0.01]], true); await lab.step(4, over); }
      const read = async () => ({ drops: (await P.drops(true)).slice(0, 12), hash: await P.hash(true), most: await P.most(true) });
      const before = await read(), { taken } = await lab.regrid(128), held = P.held(), after = held.dish ? await read() : null;
      await lab.step(1, over);
      out.push({ taken, held, before, after, next: await read() });
    }
    return out;
  }),
  off: (page) => page.evaluate(async () => {
    const P = window.walkerLab, lab = window.lab;
    const over = (walkers) => ({ faraday: 0.3, faradayHz: 24, magnetSeconds: 1 / 40, walkers });
    const hash = async () => { let h = await P.hash(true); for (const f of ['vel', 'dye']) for (const v of new Uint32Array(new Float32Array(await lab.field(f)).buffer)) h = Math.imul(h ^ v, 16777619) >>> 0; return h; };
    await lab.create(96, 64, false); lab.dyeDisc(0.4, 0.5, 0.15, [1, 0.4, 0.2], 1); lab.flush();
    for (let k = 0; k < 8; k++) { lab.finger(20 + k, 32, 4, 1, 0.4); lab.flush(0.004); await lab.step(1, over(undefined), true, false); }
    await P.cost(1, over(undefined)); // whatever a step makes once
    const before = { hash: await hash(), cost: await P.cost(3, over(undefined)), held: P.held(), most: await P.most(true) };
    await lab.step(1, over(true));
    const on = { held: P.held(), cost: await P.cost(3, over(true)) };
    await lab.step(1, over(undefined));
    const after = { held: P.held(), cost: await P.cost(3, over(undefined)) };
    const s = { physicsLens: 0.9, physicsLensType: 6, faraday: 0.9, faradayHz: 32 }, has = (v, layer) => P.beside(v, layer).walkers === true;
    return { before, on, after, beside: { on: has(s, 0), back: has(s, 1), other: has({ ...s, physicsLensType: 2 }, 0), zero: has({ ...s, physicsLens: 0 }, 0), still: has({ ...s, faradayHz: 0 }, 0) } };
  }),
};

// ------------------------------------------------------------------ the light, by hand

const add = (a, b, s = 1) => a.map((v, i) => v + s * b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const unit = (a) => { const l = Math.hypot(...a); return l > 1e-12 ? a.map((v) => v / l) : a.map(() => 0); };
/** Fresnel's share turned back at an angle of arrival, from air, by his sines and tangents. */
const turnedBack = (i) => {
  const t = Math.asin(Math.sin(i) / INDEX);
  if (i < 1e-6) return ((INDEX - 1) / (INDEX + 1)) ** 2;
  return ((Math.sin(i - t) / Math.sin(i + t)) ** 2 + (Math.tan(i - t) / Math.tan(i + t)) ** 2) / 2;
};

/** The colour one texel should have, as light. */
function lightAt(c, L, K, texel) {
  const v = view(c), lay = c.lay, lift = (c.params ?? [1])[0], R = sized(HZ), pixel = SIDE / (SIZE * 1.5 * v.zoom);
  const spot = plateUv(v, SIZE, texel).map((q) => q * SIDE), room = ([x, y]) => [Math.cos(v.rotation) * x - Math.sin(v.rotation) * y, Math.sin(v.rotation) * x + Math.cos(v.rotation) * y];
  // The laid surface's slope and depth at a place on the dish, metres from its corner.
  const top = (at) => {
    const p = at.map((q) => q - SIDE / 2), s = lay.slope ?? [0, 0], q = lay.cap;
    const d = q ? [p[0] - q.x, p[1] - q.y] : null, on = q && Math.hypot(...d) < q.rim;
    return { slope: on ? add(s, d, -1 / q.R) : s, liquid: lay.depth + dot(s, p) + (on ? (q.rim ** 2 - dot(d, d)) / (2 * q.R) : 0), kappa: on ? 1 / q.R : 0 };
  };
  // What a ray going up in direction d finds: three lamps, each seen over the swing of one pixel.
  const lamps = (d, swing) => {
    if (d[2] <= 0) return [0, 0, 0];
    const t = room(d), out = [0, 0, 0], w = swing ** 2 / 12, F0 = turnedBack(0);
    for (const l of L.lamps) {
      const off = Math.hypot(t[0] - L.tilt * Math.cos(l.bearing), t[1] - L.tilt * Math.sin(l.bearing)) ** 2, core = L.soft ** 2, skirt = L.skirt.soft ** 2;
      const lit = core / (core + w) * Math.exp(-off / 2 / (core + w)) + L.skirt.share * Math.exp(-off / 2 / (skirt + w));
      for (let i = 0; i < 3; i++) out[i] += l.gel[i] * lit * L.glint / F0;
    }
    return out;
  };
  // The dye's light, slice by slice down the layer: what each slice scatters, dimmed on the way down and on the way up.
  const body = (liquid) => [0, 1, 2].map((i) => {
    const deep = K.dyeNat * liquid / K.restM, s = L.scatter * (lay.dye?.[3] ?? 0) * deep, k = L.absorb * (lay.dye?.[i] ?? 0) * deep;
    let sum = 0;
    for (let j = 0; j < 400; j++) sum += 2 * s * Math.exp(-2 * (k + s) * (j + 0.5) / 400) / 400;
    return L.body * sum;
  });
  const mirrored = (d, slope) => { const nrm = unit([-slope[0] * lift, -slope[1] * lift, 1]), a = Math.acos(Math.min(1, -dot(d, nrm))); return { back: turnedBack(a), up: add(d, nrm, 2 * Math.cos(a)) }; };
  const o = spot.map((q, i) => (q - MIDDLE[i]) / R), b = Math.hypot(...o);
  if (b > 1) {
    const s = top(spot), m = mirrored([0, 0, -1], s.slope), l = lamps(m.up, 2 * lift * s.kappa * pixel), w = body(s.liquid);
    return { b, rgb: l.map((q, i) => m.back * q + (1 - m.back) * w[i]) };
  }
  // The ball, in the upright plane through its middle and the ray. In at the angle i, bent to t; out again a half turn less 2t further round, bent by i - t once more.
  const i = Math.asin(b), t = Math.asin(b / INDEX), side = unit(o), bent = 2 * (i - t), round = i + Math.PI - 2 * t;
  const gloss = lamps([Math.sin(2 * i) * side[0], Math.sin(2 * i) * side[1], Math.cos(2 * i)], 2 * pixel / R / Math.cos(i)).map((q) => q * turnedBack(i));
  if (Math.cos(bent) < 1e-3) return { b, rgb: gloss };
  const far = Math.sin(round) - (Math.cos(round) + 1) * Math.tan(bent), foot = side.map((q) => q * far), d = [-Math.sin(bent) * side[0], -Math.sin(bent) * side[1], -Math.cos(bent)];
  const s = top(MIDDLE.map((q, j) => q + foot[j] * R)), m = mirrored(d, s.slope), w = body(s.liquid);
  let up = m.up, left = 1, again = false;
  // Back up, and by the ball a second time if it passes within a radius of the middle.
  const from = [...foot, -1], p = Math.sqrt(Math.max(0, dot(from, from) - dot(from, up) ** 2));
  if (p < 1 && dot(from, up) < 0) {
    const a = Math.asin(p), turn = 2 * (a - Math.asin(p / INDEX)), toward = unit(add(from.map((q) => -q), up, dot(from, up)));
    up = up.map((q, j) => q * Math.cos(turn) + toward[j] * Math.sin(turn)); left = (1 - turnedBack(a)) ** 2; again = true;
  }
  const l = lamps(up, 4 * pixel / R), thru = (1 - turnedBack(i)) ** 2;
  return { b, again, rgb: gloss.map((q, j) => q + thru * (m.back * left * l[j] + (1 - m.back) * w[j])) };
}

// ------------------------------------------------------------------ the judging

const known = {};
/** The reference's answer to a part, worked out once. */
const ref = (part, drops) => (known[part] ??= (() => {
  const d = drops.map(([x, y, vx, vy]) => ({ x, y, vx, vy })), r = walk({ ...REF, share: SHAKE[part][0], seconds: SHAKE[part][1], every: 0.25, drops: d });
  return { ...r, line: Array.from({ length: 61 }, (_, i) => r.at(...LINE[0].map((v, j) => v + (LINE[1][j] - v) * i / 60))) };
})());
const speeds = (all, i) => all.map((d) => mm(Array.isArray(d[i]) ? Math.hypot(d[i][2], d[i][3]) : d[i].speed)).join(' ');

/** What each part is held to: a list of [ok, name, numbers]. */
const JUDGE = {
  book(K) {
    /*
      The experiment: Moláček and Bush 2013, figure 5a, 20 cSt oil at 80 a second and a drop of 0.40 mm, read off the
      graph. It first walks at 0.81 of the threshold, and goes 11.5 mm/s at 0.845, about 13.8 at 0.90 and 14.2 at 0.94.
      Their dish is 4 mm deep; here a periodic patch thirteen waves across, and the app's own law constants. "5 to 20
      mm/s", what this part first asked for, passed a drop 1.6 times too fast (9 to 18 where they have 0 to 14).
    */
    const law = { nu: K.nu, sigma: K.sigma, rho: K.rho, sin2: K.sin2, skid: K.skid };
    const theirs = { ...law, hz: 80, h: 4e-3, R: 0.4e-3, side: 0.064, cells: 200 }, top = edge(theirs), nudged = (side, v) => [{ x: side / 2, y: side / 2, vx: v, vy: 0 }];
    const at = (share) => bounce({ ...theirs, accel: share * top, seconds: 2.5, every: 0.5, drops: nudged(0.064, 5e-3) }).out.map((d) => d[0].speed);
    const [rests, walks, mid, fast] = [0.8, 0.84, 0.9, 0.94].map(at), end = (v) => v.at(-1), list = (v) => `${v.map((q) => mm(q, 1)).join(' ')} mm/s each half second`;
    // The app's pitch: the quick law against every landing worked out. A walker's speed swings as it meets its own wave round the patch, so the mean of the last second.
    const ours = { ...law, hz: HZ, h: K.depth, R: sized(HZ), side: 0.1, cells: 128, every: 0.125 }, set = dish(ours).threshold, mean = (o) => o.slice(-8).reduce((a, d) => a + d[0].speed / 8, 0);
    const exact = mean(bounce({ ...ours, accel: 0.82 * set, seconds: 3, drops: nudged(0.1, 5e-3) }).out), run = (dt, seconds) => walk({ ...ours, share: 0.82, seconds, dt, drops: nudged(0.1, 5e-3) }).out, quick = run(1 / 120, 3), fine = run(1 / 480, 1);
    const step = Math.max(...fine.map((d, i) => Math.abs(quick[i][0].speed / d[0].speed - 1)));
    return [
      [end(rests) < 0.5e-3 && end(walks) > 3e-3, 'a drop starts to walk between 0.80 and 0.84 of the threshold (measured: 0.81)', `at 0.80 ${list(rests)}; at 0.84 ${list(walks)}`],
      [Math.abs(end(fast) / 14.2e-3 - 1) < 0.1, 'at 0.94 it walks as fast as the real one', `${mm(end(fast), 1)} mm/s, measured 14.2`],
      [Math.abs(end(mid) / 13.8e-3 - 1) < 0.25, 'at 0.90 it is within a quarter of the real one', `${mm(end(mid), 1)} mm/s, measured about 13.8`],
      [Math.abs(quick.length && mean(quick) / exact - 1) < 0.16, 'the app\'s averaged law against every landing worked out, at 32 a second and 0.82', `${mm(mean(quick), 1)} mm/s against ${mm(exact, 1)}, ${(100 * (mean(quick) / exact - 1)).toFixed(0)}%`],
      [step < 0.06, 'the app\'s step of 1/120 s against 1/480, while it speeds up', `${(100 * step).toFixed(1)}% at the worst in a second, ending at ${mm(end(fine)[0].speed, 1)} mm/s`],
      [K.nu === OIL.nu && K.sigma === OIL.sigma && K.rho === OIL.rho && K.index === INDEX && K.sin2 === LAW.sin2 && K.skid === LAW.skid && K.depth === REF.h && K.dish === SIDE, 'the app\'s oil is the oil these were measured in', `${K.nu * 1e6} cSt, ${K.sigma} N/m, ${K.rho} kg/m³, index ${K.index}, ${mm(K.depth, 0)} mm deep, a dish of ${mm(K.dish, 0)} mm`],
    ];
  },
  walk(r, real) {
    const q = ref('walk', THREE), got = r.drops.at(-1), t = [], d = dish({ hz: HZ, ...OIL, h: REF.h });
    t.push([!r.err && Math.abs(r.oil.oil / q.threshold - 1) < 1e-3 && Math.abs(r.oil.R / REF.R - 1) < 1e-3 && Math.abs(r.oil.wave * d.k / 2 / Math.PI - 1) < 1e-3, 'the oil\'s threshold, its wave and the drop\'s size', `${r.oil.oil.toFixed(4)} g (${q.threshold.toFixed(4)}), ${mm(r.oil.wave)} mm (${mm(q.wave)}), ${mm(r.oil.R, 3)} mm (${mm(REF.R, 3)})${r.err ? `; ${r.err}` : ''}`]);
    const end = q.out.at(-1), gone = (p, i) => Math.hypot(p[0] - THREE[i][0], p[1] - THREE[i][1]), way = (p, i) => Math.atan2(p[1] - THREE[i][1], p[0] - THREE[i][0]);
    const e0 = [end[0].x, end[0].y];
    const on = r.drops.map((d, i) => Math.hypot(d[0][2], d[0][3]) / q.out[i][0].speed - 1), grew = real.drops.map((d) => Math.hypot(d[0][2], d[0][3])), worst = Math.max(...on.map(Math.abs));
    t.push([worst < 0.05 && end[0].speed > 4e-3, 'a drop alone walks as the reference does', `${speeds(r.drops, 0)} mm/s each quarter second (${speeds(q.out, 0)}), ${(100 * worst).toFixed(1)}% off at the worst`]);
    t.push([!real.err && grew.every((v, i) => v < 1.02 * Math.hypot(r.drops[i][0][2], r.drops[i][0][3])) && grew.at(-1) > 0.75 * end[0].speed, 'as shipped, with the wave\'s own cubic, a little slower and never faster', `${speeds(real.drops, 0)} mm/s${real.err ? `; ${real.err}` : ''}`]);
    // Three degrees: nearly still it takes an eighth of a cell a quarter second, and feels the cells by a seven-thousandth of its own dent.
    t.push([Math.abs(way(got[0], 0) - way(e0, 0)) < 0.05, 'the way it was nudged, not along the grid', `${(way(got[0], 0) * 180 / Math.PI).toFixed(1)} degrees (${(way(e0, 0) * 180 / Math.PI).toFixed(1)})`]);
    const off = [1, 2].map((i) => Math.hypot(got[i][0] - end[i].x, got[i][1] - end[i].y)), moved = [1, 2].map((i) => Math.hypot(end[i].x - THREE[i][0], end[i].y - THREE[i][1]));
    t.push([off.every((v, i) => v < 0.15 * moved[i]) && moved.every((v) => v > 0.2e-3), 'two beside each other are moved by each other\'s waves as the reference moves them', `${moved.map((v) => mm(v, 3)).join(' and ')} mm, ${off.map((v) => mm(v, 3)).join(' and ')} mm from where it puts them`]);
    return t;
  },
  rest(r) {
    const q = ref('rest', THREE), got = r.drops.at(-1);
    let worst = 0, most = 0;
    r.line.forEach((g, i) => { for (const c of [0, 1]) { worst = Math.max(worst, Math.abs(g[c] - q.line[i][c])); most = Math.max(most, Math.abs(q.line[i][c])); } });
    return [
      [!r.err && most > 3e-6 && worst < 0.04 * most, 'the surface beside a drop is the sum of its landings\' waves', `worst ${(worst * 1e6).toFixed(2)} µm off along 30 mm, of ${(most * 1e6).toFixed(2)}${r.err ? `; ${r.err}` : ''}`],
      [Math.hypot(got[0][2], got[0][3]) < 0.25e-3, 'at 0.55 of the threshold a nudged drop comes to rest', `${speeds(r.drops, 0)} mm/s (${speeds(q.out, 0)})`],
    ];
  },
  touch(r) {
    const got = r.drops.at(-1), [q, a, b] = ref('touch', TOUCH.slice(0, 3)).out.at(-1), pulled = Math.hypot(a.x - b.x, a.y - b.y), R = REF.R, apart = Math.hypot(got[1][0] - got[2][0], got[1][1] - got[2][1]), middle = (got[1][0] + got[2][0]) / 2;
    const rim = Math.hypot(got[3][0] - 0.1, got[3][1] - 0.1), turned = 0.46 * SIDE - rim - (got[0][0] - 0.06 - 1e-3); // it slides as the first does, a millimetre out and the rest back
    return [
      [!r.err && Math.abs((got[0][0] - 0.06) / (q.x - 0.06) - 1) < 0.02 && Math.abs(Math.hypot(got[0][2], got[0][3]) / q.speed - 1) < 0.1, 'not shaken, a sliding drop is slowed as the landings slow it', `${mm(got[0][0] - 0.06)} mm from 60 mm/s (${mm(q.x - 0.06)}), ${speeds(r.drops, 0)} mm/s left (${mm(q.speed)})${r.err ? `; ${r.err}` : ''}`],
      [pulled < R && apart > 2 * R && apart < 4 * R && Math.abs(middle - 0.131) < 0.05e-3, 'two that their own dents pull together are held apart by the air between them', `${mm(apart)} mm apart from ${mm(2e-3)}, touching at ${mm(2 * R)} (the reference, with no air: ${mm(pulled)}); their middle moved ${mm(Math.abs(middle - 0.131), 3)} mm`],
      [Math.abs(turned) < 0.3e-3 && got[3][3] < 0, 'a drop sent at the rim comes back', `${mm(rim)} mm from the middle, the rim at ${mm(0.46 * SIDE)}, going ${mm(got[3][3])} mm/s, ${mm(turned)} mm from as far as the first one slid`],
    ];
  },
  light(r) {
    const t = [], K = r.K;
    LIT.forEach((c, i) => {
      const hand = TEXELS.map((p) => lightAt(c, r.lens, K, p)), px = r.out[i].px, d = r.out[i].d, lines = { ball: [0, ''], open: [0, ''] };
      let brightest = 0, dimmest = 9, again = 0;
      hand.forEach((h, j) => {
        // A pixel half over the edge is a mix of the two: neither law's.
        if (Math.abs(h.b - 1) < 0.06) return;
        const on = h.b < 1 ? lines.ball : lines.open, off = Math.max(...h.rgb.map((v, k) => Math.abs(v - px[j][k])));
        if (!(off <= on[0]) && !Number.isNaN(on[0])) { on[0] = off; on[1] = `${px[j].slice(0, 3).map((v) => v.toFixed(3))}, by hand ${h.rgb.map((v) => v.toFixed(3))}, ${h.b.toFixed(2)} radii out`; }
        if (h.b < 1) { brightest = Math.max(brightest, ...h.rgb); dimmest = Math.min(dimmest, Math.max(...h.rgb)); again += h.again ? 1 : 0; }
      });
      const drew = d.own && d.drawn && !d.error;
      t.push([drew && lines.ball[0] < 0.01 && brightest - dimmest > 0.03 && again > 5, `a drop's light by hand: ${c.name}`, `worst ${lines.ball[0].toFixed(4)} of ${brightest.toFixed(2)} at ${lines.ball[1]}${d.error ? `; ${d.error}` : ''}`]);
      t.push([drew && lines.open[0] < 0.002, `the open surface's: ${c.name}`, `worst ${lines.open[0].toFixed(4)} at ${lines.open[1]}`]);
    });
    return t;
  },
  share(r) {
    const t = [], told = (d) => `${d.count} of ${d.texels} pixels differ, by ${d.max.toFixed(3)} at most`, same = (d) => d.count === 0 && d.bad === 0;
    t.push([r.errs.length === 0 && r.live.every(Boolean) && r.dropsNone.max > 0.05 && r.wavesNone.max > 0.05, 'the drops and the waves are both live, and a lens without its own draws another picture', `${told(r.dropsNone)}; ${told(r.wavesNone)}${r.errs.length ? `; ${r.errs.join('; ')}` : ''}`]);
    t.push([same(r.drops), 'the drops\' lens is handed the drops, with the waves live or not', told(r.drops)]);
    t.push([same(r.waves), 'a cartridge that reads the waves is handed them, with the drops live or not', told(r.waves)]);
    t.push([!r.late && same(r.picked), 'and goes on being handed them while the drops\' lens, just picked, is still built', told(r.picked)]);
    return t;
  },
  move([on, water]) {
    const t = [];
    const same = on.after && on.before.drops.every((v, i) => v === on.after.drops[i]) && on.before.hash === on.after.hash;
    t.push([on.taken && on.held.drops && same && on.before.most > 1e-6, 'the grid moves, and every drop and the wave are where they were, to the bit', `first drop at ${on.before.drops.slice(4, 6).map((v) => mm(v)).join(', ')} mm, after ${on.after ? on.after.drops.slice(4, 6).map((v) => mm(v)).join(', ') : 'nothing'}; surface ${(on.before.most * 1e6).toFixed(1)} µm, after ${on.after ? (on.after.most * 1e6).toFixed(1) : 'none'}`]);
    const step = Math.hypot(on.next.drops[4] - on.before.drops[4], on.next.drops[5] - on.before.drops[5]);
    t.push([step > 0 && step < 1e-3, 'and they walk on from there', `${mm(step, 3)} mm in the next step`]);
    t.push([water.taken && !water.held.drops && water.after?.hash === water.before.hash && water.before.most > 0, 'a shaken dish with no drops keeps its wave too', `surface ${(water.before.most * 1e6).toExponential(2)} µm, ${water.before.hash.toString(16)} then ${water.after?.hash.toString(16)}`]);
    return t;
  },
  off(r, cut) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), c = (q) => Object.entries(q).map(([k, v]) => `${v} ${k}`).join(', '), b = r.beside;
    return [
      [!r.before.held.drops && r.before.held.dish && same(r.before.cost, cut.before.cost), 'no lens, a shaken dish asks for what it asks for with the drops cut out', `${c(r.before.cost)}; cut out: ${c(cut.before.cost)}`],
      [r.before.hash === cut.before.hash && r.before.most > 0, 'no lens, the surface, the liquid and the dye are equal to the bit', `${r.before.hash.toString(16)}, cut out ${cut.before.hash.toString(16)}`],
      [r.on.held.drops && r.on.cost.dispatches > r.before.cost.dispatches, 'control: the lens on, the same counter sees the drops', c(r.on.cost)],
      [!r.after.held.drops && Object.keys(r.before.cost).every((k) => r.after.cost[k] <= r.before.cost[k]), 'switched off again, it holds nothing and asks for no more than before', `${c(r.after.cost)}; before ${c(r.before.cost)}`],
      [b.on && !b.back && !b.other && !b.zero && !b.still, 'the step asks for drops with this lens up over a shaken front plate, and never else', `on ${b.on}; back plate ${b.back}; another lens ${b.other}; lens at 0 ${b.zero}; the shaker off ${b.still}`],
    ];
  },
};

// ------------------------------------------------------------------- the runs

const KERNELS = 'gpu/wgsl/walkers.ts', DISH = 'gpu/faraday.ts';
/** The drops cut out of the dish: what `off` is compared with. */
const CUT = patched('cut', DISH, [['    this.hold(walking);\n', ''], ['        if (i === ADVANCE_PASS) this.walkers?.run(pass, s);\n', '']]);
/**
 * The bare sum the reference makes: no cubic in the wave, none of the grain it
 * grows from, and no drift of the surface under the drops. `walk` is held
 * tightly to the reference on it, and the build as shipped is read beside it.
 */
const SMALL = patched('small', 'gpu/wgsl/faraday.ts', [['let nonlin = -gEff * (localZ - curvZ) - triad + detuneNL;', 'let nonlin = vec2f(0.0);'], ['nonlin + carry + vec2f((F.more.y * xi) / sqrt(dt), 0.0)', 'nonlin + carry + vec2f(0.0 * xi, 0.0)']]);
const BARE = patched('bare-drops', KERNELS, [['if (F.more.w < 0.5) {', 'if (false) {']]);
/** What a part is read on beside its own build, and the change its own build carries. */
const BESIDE = { off: [CUT], walk: [] }, BASE = { walk: [SMALL, BARE] };
const PASS = 'gpu/cartridgePass.ts', HANDED = "    const lensStore = ownField === 'walkers' ? fields?.walkers ?? null : faradayEta;";
/** Each part's faults: what each is, the build that has it, and how many of the part's lines must go red. */
const FAULT = {
  book: [['a landing that drags three times as hard', patched('drag', 'lib/walkers.ts', [['WALKER_SKID = 0.17', 'WALKER_SKID = 0.51']]), 3]],
  walk: [
    ['a dent laid at the end of a drop\'s step', patched('late', KERNELS, [['if (F.more.w < 0.5) {', 'if (false) {'], ['(0.5 * F.grid.z + aged) * d.zw', 'aged * d.zw']]), 1],
    ['the wave tuned to first order only', patched('first', DISH, [['a[27] = this.walkers && !dualOn ? 1 : 0;', 'a[27] = 0;']]), 1],
  ],
  rest: [
    ['a dent three times too deep', patched('deep', KERNELS, [['h *= W.air.z *', 'h *= 3.0 * W.air.z *']]), 1],
    ['a landing with no third harmonic and no pump in it', patched('plain', 'lib/walkers.ts', [['  out[to] = g * rv; out[to + 1] = g * ru; out[to + 2] = ru; out[to + 3] = rv;', '  out[to] = s; out[to + 1] = q; out[to + 2] = q; out[to + 3] = s; if (g > 9e9) out[to] = 0;']]), 1],
    ['a dent laid fresh, not half a bounce old', patched('fresh', KERNELS, [['let aged = 1.0 / F.drive.y;', 'let aged = 1e-6;']]), 1],
  ],
  touch: [['no film of air and no rim', patched('bare', KERNELS, [['far < 2.2 * W.drop.y && far > 1e-9', 'far < 0.0'], ['if (r > W.air.w) {', 'if (false) {']]), 2]],
  light: [['a drop over a flat mirror', patched('flat', 'gpu/wgsl/lenses/pilotWave.ts', [['var dir = reflect(through.dir, n);', 'var dir = reflect(through.dir, vec3f(0.0, 0.0, 1.0));']]), 4]],
  share: [
    ['the waves handed to the drops\' lens', patched('handed', PASS, [[HANDED, '    const lensStore = fields?.faradayEta ?? null;']]), 1],
    ['the drops handed to every lens', patched('everyone', PASS, [[HANDED, '    const lensStore = fields?.walkers ?? faradayEta;']]), 1],
  ],
  move: [['a dish left behind by the grid', patched('behind', 'gpu/fluid/cover.ts', [['      this.faradayPlate.take(enc, carry.faraday);\n', '']]), 2]],
  off: [['drops in every shaken dish', patched('always', DISH, [['    this.hold(walking);\n', '    this.hold(true);\n']]), 3]],
};

async function read(part, plugins) {
  const { page, close } = await openLab({ entry: 'scripts/lab-walkers.ts', plugins, tag: `walkers-${part}-${plugins.map((p) => p.name).join('-')}` });
  try {
    return await READ[part](page);
  } finally { await close(); }
}

const t0 = Date.now();
const names = Object.keys(READ).filter(want);
if (names.length === 0) { console.log(`no such part: ${parts}`); process.exit(1); }
const jobs = [];
for (const p of names) {
  const base = BASE[p] ?? [];
  jobs.push({ p, plugins: base, main: true });
  if (BESIDE[p]) jobs.push({ p, plugins: BESIDE[p], cut: true });
  if (faults) for (const f of FAULT[p]) jobs.push({ p, plugins: p === 'walk' ? [SMALL, f[1]] : [f[1]], fault: f });
}
// The long ones first, three labs at a time: each is a browser drawing on the processor.
const queue = [...jobs].sort((a, b) => (b.p === 'walk') - (a.p === 'walk'));
await Promise.all([0, 1, 2].map(async () => { for (let j = queue.shift(); j; j = queue.shift()) j.got = await read(j.p, j.plugins); }));

let bad = 0, count = 0;
const say = (ok, name, got) => { count++; if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: ${got}`); };
for (const p of names) {
  const of = (f) => jobs.find((j) => j.p === p && f(j))?.got, cut = of((j) => j.cut);
  console.log(`\n${p}`);
  for (const l of JUDGE[p](of((j) => j.main), cut)) say(...l);
  for (const j of jobs.filter((q) => q.p === p && q.fault)) {
    const red = JUDGE[p](j.got, cut).filter(([ok]) => !ok), [name, , need] = j.fault;
    say(red.length >= need, `fault put back: ${name}`, red.length ? `${red.length} red of the ${need} it must turn, first: ${red[0][1]} (${red[0][2]})` : 'nothing went red');
  }
}
console.log(`\n${bad ? `${bad} FAILED of ${count}` : `all ${count} passed`} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(bad ? 1 : 0);
