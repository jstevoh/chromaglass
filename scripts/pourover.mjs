#!/usr/bin/env node
/**
 * A pour onto a surface that is not clean water (PLAN 38w-3d).
 *
 * What a real dish does. A liquid dropped on a liquid surface spreads only if
 * the surface it lands on pulls harder than the drop's own surface holds it
 * together: the spreading pressure is S = σ_surface − σ_drop (Harkins'
 * spreading coefficient, the drop's interface with the bulk set aside as the
 * film model already sets it aside for a soluble film). On clean water
 * σ_surface is water's 72.8 mN/m, which is the only surface 38w-3's pour film
 * knows: `layPourFilm` (src/gpu/fluid/wet.ts) lays S₀ = WATER_SIGMA − σ_drop
 * wherever the pour lands. But a surface that already carries a film is not
 * at 72.8. A milk film at full coverage holds the surface at milk's own 46
 * mN/m; glycerine poured there (63.4 mN/m) meets a surface weaker than its
 * own and cannot spread at all (S < 0: it beads and sinks), the way a second
 * drop of soap in an already soapy dish does nothing. Milk poured onto a
 * glycerine film still spreads, but only by the difference that is left:
 * σ_surface = 72.8 − 9.4 = 63.4, so S = 63.4 − 46 = 17.4 mN/m against 26.8
 * on clean water, two-thirds of the push.
 *
 * What the solver has today, and what each line reads on it (2026-12-20, main
 * a33c74c, SwiftShader): the field (`oilSpread`, rgba32float) keeps `.r`
 * coverage Γ and `.g` Γ·S₀, and its flux pushes by Π = wet · (g/r) · (1 −
 * (1 − min(Γ, 1))²). A pour adds its own Γ and Γ·S₀ with S₀ from clean water
 * whatever is under it, so the second pour's added `.g` at the pour's centre
 * is the same over a film as over clean water (a ratio of 1.00 in both arms).
 *
 *   c1. clean    glycerine and milk poured onto clean water lay Γ·S₀ at the
 *                pour's centre with S₀ = 72.8 − σ_drop within 2% (9.4 and
 *                26.8 mN/m): the read sees the field and the law it is held to.
 *   c2. where    glycerine poured a quarter of the plate from a milk film
 *                spreads as on clean water (within 3%): the surface under
 *                the pour sets S, not whether the plate holds a film anywhere.
 *   1.  film     glycerine poured onto a full milk film adds at most a tenth
 *                of the spreading pressure × coverage (the field's `.g`) it
 *                adds on clean water, and the cell's mean S₀ (g/Γ, what the
 *                flux pushes by) stays within 3%: S = σ_surface − σ_drop is
 *                below zero there, so the drop lays nothing to spread by.
 *   2.  partial  milk poured onto a full glycerine film lays half to
 *                four-fifths of the S₀ it lays on clean water (17.4 / 26.8 =
 *                0.65), at half its clean coverage or more: weaker, not
 *                nothing, so a fix that simply drops every second pour fails.
 *
 * What they ask is that the surface it landed on sets the push. They are
 * excused only while the second pour still adds within 3% of what it adds on
 * clean water, which is today's carrier-is-always-water law; any other value
 * means something was built and must meet the bar.
 *
 *   npm run pourover
 *   npm run pourover -- --owed=film,partial    (on a main where the film reads water underneath)
 *
 * Guards for a fix (they read the same field and must stay green):
 * `npm run pourstreaks -- --owed=streaks` (a pour on clean water: reach,
 * release, which bottles lay a film) and `npm run physics` (RM-D's oil
 * spread on the same field, which this item must not touch: a drop with an
 * oil–water interface is RM-D's and never reaches `layPourFilm`).
 *
 * The lab alone (scripts/lab.mjs): the pour's splat is one dispatch and the
 * read is the field straight after it, so no step is taken between the two
 * pours and the plate's flow cannot move the film before it is read.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

const IDS = ['film', 'partial'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** `mainState`: what the line is owed for is absent, which is the only state an owed line is excused in. */
const line = (id, name, ok, detail, mainState) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const { DEFAULT_LIQUID_TYPES } = await bundle('src/bottles.ts');
const { speciesOf, WATER_SIGMA } = await bundle('src/lib/liquidProps.ts');
const MILK = DEFAULT_LIQUID_TYPES.find((b) => b.id === 'milk')?.behaviour;
if (!MILK || !(MILK.tension > 0)) throw new Error('pourover: no milk bottle with a tension in DEFAULT_LIQUID_TYPES');
// Glycerine's tension on milk's bottle otherwise, as pourstreaks' middle dose: only σ differs.
const GLY = { ...MILK, tension: 63.4 };
const S = (what) => WATER_SIGMA - what.tension * 1e-3;

const N = 128;
const thin = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45 };
// A full take, so the first film is past Γ = 1 at its centre and holds the surface at the drop's own tension.
const R = 0.06, TAKE = 1;
const PX = 0.5 + 0.37 / N, PY = 0.5 + 0.19 / N;
const CX = Math.floor(PX * N), CY = Math.floor(PY * N);

const { page, close } = await openLab();
// A second spot a quarter of the plate away (about four pour radii, the same
// part of a cell off the grid), where the first pour laid nothing.
const QX = PX + 0.25, QY = PY;
const P = [PX, PY, CX, CY], Q = [QX, QY, Math.floor(QX * N), CY];
try {
  /* A fresh plate; pour each of `whats` ([liquid, spot]) in turn and read the
     field (r = Γ, g = Γ·S₀) at every spot's centre cell before the first
     pour and after each: reads[i][j] is spot j after pour i. */
  const pours = (whats) => page.evaluate(async ([N, thin, R, TAKE, spots, whats]) => {
    await lab.create(N, N); await lab.step(1, { ...thin, magnetSeconds: 1e-4 });
    const at = async () => {
      const { n, data } = await lab.solver().readOilSpread();
      return spots.map(([, , cx, cy]) => { const k = (cy * n + cx) * 4; return [data[k], data[k + 1]]; });
    };
    const reads = [await at()];
    for (const [what, sp, j] of whats) { lab.solver().pour(spots[j][0], spots[j][1], R, TAKE, sp, true, what); reads.push(await at()); }
    return reads;
  }, [N, thin, R, TAKE, [P, Q], whats.map(([w, j = 0]) => [w, speciesOf(w), j])]);
  const added = (reads, i, j = 0) => [reads[i + 1][j][0] - reads[i][j][0], reads[i + 1][j][1] - reads[i][j][1]];

  const [, gClean] = added(await pours([[GLY]]), 0);
  const [rMilk, gMilk] = added(await pours([[MILK]]), 0);
  const glyOnly = await pours([[GLY]]);
  const [rG, gG] = added(glyOnly, 0);
  const s0Gly = gG / rG, s0Milk = gMilk / rMilk;
  check('c1. glycerine and milk on clean water lay Γ·S₀ with S₀ = 72.8 − σ_drop',
    rG > 1 && rMilk > 1 && Math.abs(s0Gly / S(GLY) - 1) <= 0.02 && Math.abs(s0Milk / S(MILK) - 1) <= 0.02 && Math.abs(gClean / gG - 1) <= 0.01,
    `Γ ${rG.toFixed(2)} and ${rMilk.toFixed(2)} at the centre; S₀ ${(s0Gly * 1e3).toFixed(2)} and ${(s0Milk * 1e3).toFixed(2)} mN/m against ${(S(GLY) * 1e3).toFixed(2)} and ${(S(MILK) * 1e3).toFixed(2)} (bar Γ > 1, within 2%; two plates agree within 1%)`);

  /*
    c2. Where, not whether. The two owed lines pour twice on one spot, so a
    fix that asked a plate-wide question (has any film been laid?) instead of
    reading the surface under the pour would pass both. Here milk lands at P
    and glycerine at Q, a quarter of the plate away where the milk laid
    nothing: the glycerine must spread as on clean water. True on main and
    after a right fix alike, which is why it is a line and never owed.
  */
  const [, gCleanQ] = added(await pours([[GLY, 1]]), 0, 1);
  const apart = await pours([[MILK, 0], [GLY, 1]]);
  const milkAtQ = apart[1][1][0];
  const [, gApart] = added(apart, 1, 1);
  check('c2. glycerine poured a quarter of the plate from a milk film spreads as on clean water (the surface under the pour sets it, not the plate)',
    milkAtQ < 0.01 && Math.abs(gApart / gCleanQ - 1) <= 0.03,
    `milk's Γ at the second spot ${milkAtQ.toFixed(4)} (bar < 0.01); added Γ·S₀ there ×${(gApart / gCleanQ).toFixed(3)} of clean water's (bar 1 ± 0.03)`);

  /*
    1. glycerine onto a milk film: σ_surface = σ_milk < σ_gly, nothing to
    spread by. Two reads, because the flux pushes by the cell's mean S₀ =
    g/Γ (wgsl/fluid/wet.ts, filmAt): a fix that laid glycerine's coverage
    with S₀ = 0 would add no Γ·S₀ and still halve the milk film's push by
    diluting its mean. A drop that cannot spread lays nothing on the
    surface, so the cell's mean S₀ must hold too.
  */
  const onMilk = await pours([[MILK], [GLY]]);
  const [, gOnMilk] = added(onMilk, 1);
  const film = gOnMilk / gClean;
  const s0Before = onMilk[1][0][1] / onMilk[1][0][0], s0After = onMilk[2][0][1] / onMilk[2][0][0];
  const held = s0After / s0Before;
  line('film', '1. glycerine poured onto a full milk film adds at most a tenth of the spreading push it adds on clean water, and leaves the milk film\'s own S₀ as it was',
    film <= 0.1 && Math.abs(held - 1) <= 0.03,
    `added Γ·S₀ ${(gOnMilk * 1e3).toFixed(1)} over milk, ${(gClean * 1e3).toFixed(1)} over clean water: ×${film.toFixed(3)} (mark ≤ 0.1: σ_surface ${(MILK.tension).toFixed(1)} − σ_drop 63.4 < 0); the cell's mean S₀ ${(s0Before * 1e3).toFixed(2)} → ${(s0After * 1e3).toFixed(2)} mN/m, ×${held.toFixed(3)} (mark 1 ± 0.03)`,
    Math.abs(film - 1) <= 0.03);

  /*
    2. milk onto a glycerine film: σ_surface = 63.4, S = 63.4 − σ_milk, about
    two-thirds of clean water's. Read as the S₀ the milk laid (its added
    Γ·S₀ over its added Γ), so a fix may lay it with a smaller S₀ at the
    same coverage; but the same pour carries the same surfactant whatever it
    lands on, so its coverage must still arrive (half or more of clean
    water's): a fix that lays nothing on a covered surface fails here, as
    one that simply drops every second pour does.
  */
  const onGly = await pours([[GLY], [MILK]]);
  const [rOnGly, gOnGly] = added(onGly, 1);
  const laid = rOnGly > 0 ? gOnGly / rOnGly / s0Milk : 0;
  const cover = rOnGly / rMilk;
  const expect = (GLY.tension - MILK.tension) / (WATER_SIGMA * 1e3 - MILK.tension);
  line('partial', '2. milk poured onto a full glycerine film spreads by half to four-fifths of the S₀ it has on clean water, at half its coverage or more',
    cover >= 0.5 && laid >= 0.5 && laid <= 0.8,
    `S₀ laid ${(laid * s0Milk * 1e3).toFixed(1)} mN/m over glycerine, ${(s0Milk * 1e3).toFixed(1)} over clean water: ×${laid.toFixed(3)} (mark 0.5–0.8; S over S₀ is ${expect.toFixed(2)}); coverage ×${cover.toFixed(2)} of clean water's (mark ≥ 0.5)`,
    Math.abs(gOnGly / gMilk - 1) <= 0.03);
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
