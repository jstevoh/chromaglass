#!/usr/bin/env node
/**
 * Whether a pour on a shallow pool brings its own liquid with it (PLAN 47g-17).
 *
 *   PW_WEBGPU=1 npm run pourheap
 *   PW_WEBGPU=1 npm run pourheap -- --owed=volume,heap     (while it is not built)
 *
 * With Pool Depth up, a pour of milk on an open dish lays the milk's surface film and its colour and
 * no milk: the pool under it is exactly as deep as before, and the film then digs a hole in it from
 * the middle out. A real drop stands on the pool. Half a millilitre has to be somewhere, and on a pool
 * a fraction of a millimetre deep it is a heap many times the pool's own depth, with the milk's film
 * running out ahead of it over the thin water. That shape, thick behind and thin in front, is what
 * fingers grow from (Troian and others, 1989; `npm run layerpull`), and the app never made it.
 *
 * What is measured, through the app's own pour (`pourToGpu`, src/sim/pourLay.ts) and not a check's.
 *
 * `volume`: the pool holds more water after a pour, by what was poured. A held bottle lets go half a
 * millilitre a second (HELD_POUR), so what the pool's mean depth should gain is that volume over the
 * dish's area, worked out here; a single drop of Amount a is a heap `a` pools deep in the middle, half
 * that on average over its circle. And it stands where it was poured, not spread over the dish. Syrup
 * is asked as well as milk and glycerine: its own tension is above water's, so it lays no film, and a
 * build that added the volume where it lays the film would add none of it. And a narrow stream at the
 * Pour tool's four times the dropper on a tenth of a millimetre, two pools deep a step: the share the
 * film is laid by stops at one pool (pourShare), and the liquid may not.
 *
 * `heap`: one drop as deep as twenty five of the film it lands on, two seconds on. The drop still
 * stands, the film just ahead of it has thinned and a rim stands ahead of that. Two controls lay the
 * same heap by hand today and pour the milk's film over it: with the film reaching 15% past the heap
 * the shape comes, so the bars can be met; with the film stopping at the heap's own edge it does not
 * (47g-19), so a build that lays both at one radius fails.
 *
 * Held today as well: at Pool Depth 0 a pour makes no layer. Not asked: oil and ferrofluid, which do
 * not mix with the pool and keep a layer of their own.
 */
import { openLab } from './lab.mjs';

const IDS = ['volume', 'heap'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, no liquid laid at all. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const N = 128, STEP = 1 / 60, DISH = 0.2, HELD = 0.5e-6;
/** Each pour, and the share of the pool's own water it should add. `held` is steps of a held bottle; without it, one drop of `amount`. */
const POURS = [
  { name: 'milk held for half a second on 1 mm', bottle: 'milk', r: 0.1, depth: 1, held: 30, amount: 1, want: (HELD * 0.5) / (1e-3 * DISH * DISH) },
  { name: 'milk held for half a second on 0.4 mm', bottle: 'milk', r: 0.15, depth: 0.4, held: 30, amount: 1, want: (HELD * 0.5) / (0.4e-3 * DISH * DISH) },
  { name: 'syrup held for half a second on 1 mm', bottle: 'syrup', r: 0.1, depth: 1, held: 30, amount: 1, want: (HELD * 0.5) / (1e-3 * DISH * DISH) },
  { name: 'a narrow stream of milk, four times as fast, on 0.1 mm', bottle: 'milk', r: 0.05, depth: 0.1, held: 5, amount: 4, want: (4 * HELD * 5 * STEP) / (0.1e-3 * DISH * DISH) },
  { name: 'one drop of glycerine, half the pool deep', bottle: 'glycerine', r: 0.1, depth: 0.5, amount: 0.5, want: (0.5 * Math.PI * 0.1 * 0.1) / 2 },
];
/*
  layerpull's heaped drop (its line 3): a 50 mm dish, a drop 0.05 mm deep and 8 mm in radius on a film
  a twenty fifth of that. Laid as a pool of 0.05 mm drained to its last twenty fifth, so that a drop of
  Amount 1 is the heap. Its steps are a twentieth of a second. The controls' film has milk's own push
  (27 mN/m) and coverage, but goes down through `pourOilSpread`, a call the pour does not use: laid
  through the pour's own `layPourSurface` it would move with whatever a build does to that, and a
  build that reaches the film out past the drop in there would push both controls out with it.
*/
const HEAP = { DISH: 0.05, MM: 0.05, FILM: 0.04, R: 0.16, COVER: 12, OVER: 1.15, STEP: 0.05, STEPS: 40 };

const { page, close } = await openLab();
try {
  console.log('What a pour adds to the pool');
  for (const p of POURS) {
    const got = await page.evaluate(async ([N, STEP, p]) => {
      await lab.create(N, N);
      for (let i = 0; i < (p.held ?? 1); i++) lab.pourBottle(0.5, 0.5, p.r, p.amount, p.bottle, p.depth, p.held ? STEP : undefined);
      await lab.step(1, { magnetSeconds: STEP, layerDepth: p.depth });
      const layer = await lab.solver().readLayer();
      if (!layer) return { all: 0, near: 0, none: true };
      let all = 0, near = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const more = layer.data[j * N + i] - 1;
        all += more;
        if (Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) < 1.25 * p.r * N) near += more;
      }
      return { all: all / (N * N), near: near / (N * N) };
    }, [N, STEP, { ...p, want: 0 }]);
    owing('volume', `${p.name}: the pool gains what was poured, where it was poured`,
      Math.abs(got.all / p.want - 1) <= 0.03 && got.near >= 0.6 * p.want,
      `${(100 * got.all).toFixed(3)}% more water, for ${(100 * p.want).toFixed(3)}%; within a quarter of its radius past its edge, ${(100 * got.near).toFixed(3)}%${got.none ? ' (no pool was made)' : ''}`,
      Math.abs(got.all) <= 0.01 * p.want);
  }
  const dry = await page.evaluate(async ([N, STEP]) => {
    await lab.create(N, N);
    for (let i = 0; i < 6; i++) lab.pourBottle(0.5, 0.5, 0.1, 1, 'milk', 0, STEP);
    await lab.step(1, { magnetSeconds: STEP, layerDepth: 0 });
    return !(await lab.solver().readLayer());
  }, [N, STEP]);
  check('Pool Depth 0: a pour makes no pool', dry, dry ? 'nothing to read' : 'there is a layer');

  console.log('\nA drop standing on a film a twenty fifth of its depth, two seconds on');
  /** `how`: 'pour' is the app's pour alone; a number lays the heap by hand and the milk's film to that many of its radii. */
  const heap = (how) => page.evaluate(async ([N, H, how]) => {
    await lab.create(N, N, true, H.DISH);
    if (how === 'pour') {
      lab.setLayer(H.FILM, H.MM);
      lab.pourBottle(0.5, 0.5, H.R, 1, 'milk', H.MM);
    } else {
      const laid = new Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const d = Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) / H.R;
        laid[j * N + i] = H.FILM + Math.max(0, 1 - d * d);
      }
      lab.setLayer(laid, H.MM);
      lab.solver().pourOilSpread(0.5, 0.5, H.R * how, { tension: 45, interfacial: 0.8 }, H.COVER);
    }
    await lab.step(H.STEPS, { magnetSeconds: H.STEP, layerDepth: H.MM });
    const { data } = await lab.solver().readLayer();
    const sum = new Float64Array(N), count = new Float64Array(N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const r = Math.floor(Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2));
      sum[r] += data[j * N + i]; count[r]++;
    }
    return Array.from(sum.slice(0, N / 2), (s, r) => s / count[r] / H.FILM);
  }, [N, HEAP, how]);
  const edge = HEAP.R * N;
  /** In film depths: the drop's middle, the thinnest ring within half a radius past the drop's edge, and the highest ring past that within a radius. */
  const shape = (rings) => {
    let thin = Math.ceil(edge), rim;
    for (let r = thin; r <= edge * 1.5; r++) if (rings[r] < rings[thin]) thin = r;
    rim = thin;
    for (let r = thin; r <= edge * 2; r++) if (rings[r] > rings[rim]) rim = r;
    const s = { middle: rings[0], thin: rings[thin], rim: rings[rim] };
    s.ok = s.middle >= 15 && s.thin <= 0.8 && s.rim >= 1.2;
    s.text = `the drop ${s.middle.toFixed(1)} films deep, the film ahead ${s.thin.toFixed(2)}, the rim ${s.rim.toFixed(2)} (≥ 15, ≤ 0.8, ≥ 1.2)`;
    return s;
  };
  const past = shape(await heap(HEAP.OVER)), level = shape(await heap(1)), poured = shape(await heap('pour'));
  check('laid by hand, the film 15% past the drop: the film ahead thins and a rim stands', past.ok, past.text);
  check('laid by hand, the film no wider than the drop: it does not', !level.ok && level.middle >= 15, level.text);
  owing('heap', 'poured: the drop stands, the film ahead thins and a rim stands ahead of it', poured.ok, poured.text, poured.middle <= 1.05);
} finally {
  await close();
}
console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
