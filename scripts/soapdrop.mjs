#!/usr/bin/env node
/**
 * A drop of soap on the snare (PLAN 57-21; `npm run soapdrop`, and
 * `npm run soapdrop -- --node` for the half with no GPU; `--owed=soap` on both
 * until the looks have it).
 *
 * The phenomenon. A drop of dish soap on a dish of colored water: where the
 * soap lands the surface tension falls, the clean surface around it pulls, and
 * the color runs away from the drop on that surface (Marangoni flow). It is
 * quick at first and slows as the soap spreads thin; when the tension has gone
 * level nothing pulls, and the color creeps back into the hole. The solver has
 * all of it (gpu/fluid/soap.ts, 38c) and the Pour hand can hold the Soap bottle
 * (a cord's `liquid`), but Soapy Mess, Mushy Mushy, Louche and Foam Light have no
 * hand that lets a drop go on the snare. That is what is owed: a cord on each.
 *
 * The node half plays each look's soap hand on the real `AreaHands`: one drop of
 * soap a snare and no other time, on the dish, and none with Sound Drive at
 * nothing. The other half lays that same drop on the real solver, as the app's
 * pour does (sim/tools.ts pourLiquid, then fluidSimulation's onDeposit: its
 * volume, and its soap into the mix), on clear liquid with a ring of color 8 to
 * 12 mm round it and another across the dish:
 *
 *   - the ring round the drop goes outward by `RING_MM` more than the same drop
 *     of plain water sends it. The water is what makes it soap: on a thin gap
 *     any drop shoulders the liquid aside once, by its own volume, and stops.
 *   - the ring across the dish stays where it is.
 *   - on an even color the drop opens a hole, and the hole is filling again. The
 *     hole is its volume's, as water's is, so this line is the drop's and not
 *     the soap's: color that could not come back would leave the plate pocked
 *     after a few bars of snares.
 *
 * Measured 2026-12-27 for a drop of the size Soap Film's kick lays (depth 0.45, a
 * dose of 0.32), 0.4 s after it lands: the ring 2.5 mm out on Soapy Mess, 2.2 on
 * Mushy Mushy, 1.7 on Louche and Foam Light (Soap Bursts 1, 0.54, 0 and 0), where
 * water sends it 0.2 at once and no farther; and a hole of 26% of the color, down
 * to 19% at 1.00 s.
 *
 * The rings lie on clear liquid because that is where the solver's soap shows:
 * what it moves is a column's density (fluid/soap.ts, SOAP_EXCHANGE_METRES), so a
 * red ring in an equally dense blue does not stir at all. Found here, in the plan.
 *
 * Where the drop lands. A gated pour is scattered out to half its hand's radius
 * before any `wander`, so a cord that reaches the whole plate and wanders drops
 * soap off a wide picture. A smaller `size` (0.5) and no wander keep it where the
 * snare is, which `npm run drumplaces` (57-24) asks of every drum's hands too.
 *
 * How much. Under a dose of about 0.2 the ring goes less than `RING_MM` farther
 * than water's in that time, which nobody will see from a chair. The dose is the
 * cord's depth times the look's Sound Drive, so Foam Light, whose drive is the
 * lowest, needs a depth of about 0.4.
 *
 * Until a look has its cord the solver half lays that drop of Soap Film's, so
 * what the soap does is held today, and a red here is the solver's and not the
 * look's.
 */
import { AreaHands, plateArea, routeHandCords } from '../src/lib/areaCords.ts';
import { SOUND_SOURCES } from '../src/lib/audioFeatures.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';
import { AUTO_DOSE } from '../src/presetPlate.ts';
import { GRID_SCALE, GRID_SIZE } from '../src/sim/constants.ts';
import { DEFAULT_LIQUID_TYPES } from '../src/bottles.ts';

const LOOKS = ['soapy-mess', 'mushy-mushy', 'louche', 'foam-light'];
const owed = (process.argv.find(a => a.startsWith('--owed=')) ?? '').slice(7).split(',').includes('soap');
const nodeOnly = process.argv.includes('--node');
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};
const f = (x, d = 2) => x.toFixed(d);

const HZ = 60, L = 128, EVERY = 60, HITS = 24;
/* The app's levels run to 100, energy and the bands' own readings to 1. */
const LOUD = { bass: 90, mid: 90, treble: 90, volume: 90, energy: 0.9, timbre: 50, complexity: 50, features: { ...Object.fromEntries(SOUND_SOURCES.map(n => [n, 0.9])), bands: new Array(8).fill(0.9) } };
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/**
 * `cords` alone on their look for `HITS` strikes of `drum`, a second apart, every
 * other one soft: each drop they let go, with its step. `drum` null is silence,
 * and 'loud' loud passages with no strike in them, half a second on and half off
 * (one that only stayed loud would open a gate once at most). The app's own routing says
 * which plate a cord is on, and only the front one is looked at.
 */
function play(cords, look, drum, drive) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5), areas = PRESET_AREAS[look.id] ?? null, drops = [];
  const masters = setMasters({}, { audioImpact: drive, kickBloom: 1 }, { passage: 1 });
  const routed = [];
  routeHandCords(cords, 0, false, look.settings.layerCount ?? 1, routed);
  // The show scatters a pour by dice: these are seeded.
  let onset = null, step = 0, seed = 7;
  const dice = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sink = { heat() {}, dye() {}, drop() {}, paddle() {}, blow() {}, liquid: (x, y, id, k) => drops.push({ step, x: x / L, y: y / L, id, k }) };
  for (; step < EVERY * (HITS + 1); step++) {
    const time = 10 + step / HZ, none = { at: null };
    const sound = drum === 'loud' && step % EVERY >= EVERY / 2 ? LOUD : QUIET, hard = (step / EVERY) % 2 ? 1 : 0.5;
    // The hits read `last`, the strength the newest hit had (lib/hitSource.ts).
    if (drum && drum !== 'loud' && step % EVERY === 0 && step > 0) onset = { at: time, last: hard, strength: hard };
    ear.update({ ...sound, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: (drum === 'hats' && onset) || none } }, time);
    const ctx = { sound, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step(routed[0], areas, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, plate, dice });
  }
  return drops;
}
const soaps = (look) => (look.settings.sceneMappings ?? []).filter(m => m.enabled !== false && m.depth && m.setting === 'areaPour' && m.liquid === 'soap');
const soapCords = (look) => soaps(look).filter(m => m.feature === 'snareHit');
const looks = LOOKS.map(id => PRESETS.find(p => p.id === id));
check('the four looks are in the list', looks.every(Boolean), LOOKS.filter((id, i) => !looks[i]).join(', ') || LOOKS.join(', '));

// ── The hands ───────────────────────────────────────────────────────
const have = looks.filter(p => p && soapCords(p).length > 0), first = new Map();
if (owed) {
  /* Owed means none of the four has it, as today. One that has it is a build under way, and is red. */
  if (have.length === 0) console.log(` owed  a drop of soap on the snare: none of ${LOOKS.join(', ')} has a hand with the Soap bottle on the snare`);
  else check('the soap drop on the snare is owed', false, have.length === looks.length ? 'every look has it: take --owed=soap off both its lines in scripts/checks.json' : `begun and not finished: only ${have.map(p => p.id).join(', ')} of ${LOOKS.join(', ')}`);
} else {
  check('each of the four has one hand with the Soap bottle on the snare', looks.every(p => p && soapCords(p).length === 1), looks.filter(Boolean).map(p => `${p.id} ${soapCords(p).length}`).join(', '));
  for (const p of have) {
    const cord = soapCords(p)[0], drive = p.settings.audioImpact ?? 0.45, got = play([cord], p, 'snare', drive);
    first.set(p.id, got[0]);
    const each = got.length === HITS && got.every((d, i) => d.id === 'soap' && Math.abs(d.step - EVERY * (i + 1)) <= 3);
    check(`${p.id}: one drop of soap a snare, soft or hard, within a twentieth of a second`, each, `${got.length} drops in ${HITS} snares, ${got.length ? `${f(Math.min(...got.map(d => d.k)))} to ${f(Math.max(...got.map(d => d.k)))} of the automation's dose, ${Math.max(...got.map(d => d.step % EVERY))} steps late at most` : 'none'}`);
    const others = [null, 'loud', 'kick', 'hats'].map(d => play(soaps(p), p, d, drive).length), off = play(soaps(p), p, 'snare', 0).length;
    check(`${p.id}: none in silence, in a loud passage, on the kick or on the hats, and none with Sound Drive at nothing`, others.every(n => n === 0) && off === 0, `${others.join(', ')} and ${off}`);
    const past = got.filter(d => Math.hypot(d.x - 0.5, d.y - 0.5) / 0.5 > 9 / 16).length;
    check(`${p.id}: the drops land on the dish, in the picture`, got.length > 0 && past <= HITS / 12, `${past} of ${got.length} past 9/16 of the radius, ${HITS / 12} allowed`);
  }
}

// ── The liquid ──────────────────────────────────────────────────────
if (!nodeOnly) {
  /** Bars: how far soap must send the ring past water's, the share of that the far ring may move, and the share of the hole that must be back. */
  const RING_MM = 1, FAR = 0.1, FILLS = 0.1, STEPS = 24, HOLE_STEPS = 60;
  const bottle = DEFAULT_LIQUID_TYPES.find(l => l.id === 'soap');
  const r = Math.max(2, Math.round((bottle.injectRadius ?? 3) * GRID_SCALE)) / GRID_SIZE;
  const { openLab } = await import('./lab.mjs');
  /* Three plates at once: on a cloud session's software GPU a step is most of a second, and one after another they took four minutes. */
  const labs = await Promise.all([0, 1, 2].map(() => openLab()));
  try {
    /** A drop on `id`'s glass: the rings' middles (mm from the drop, and from its mirror across the dish) and the color gone from its middle, before it, as it lands and at the end. */
    const lay = (id, drop, water, even, steps) => (page) => page.evaluate(async ({ id, drop, water, even, steps, r, L, dose }) => {
      const look = lab.look(id).settings, DT = look.globalSpeed * 0.2, { x, y } = drop, amount = Math.min(1, dose * drop.k);
      const over = { thinGap: look.thinGap, gapThickness: look.gapThickness, dt: DT, advection: look.advection, surfactantFlow: look.surfactantFlow, soapBreakdown: look.soapBreakdown, magnetSeconds: 1 / 60 };
      // Across the dish: 0.3 of the plate past the middle, away from the drop.
      const h = Math.hypot(x - 0.5, y - 0.5), ux = h > 1e-3 ? (x - 0.5) / h : 1, uy = h > 1e-3 ? (y - 0.5) / h : 0, X = 0.5 - 0.3 * ux, Y = 0.5 - 0.3 * uy;
      const mm = (i, j, a, b) => 200 * Math.hypot((i + 0.5) / L - a, (j + 0.5) / L - b);
      const on = (m) => m >= 8 && m < 12;
      await lab.create(L, L);
      const d = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (even || on(mm(i, j, x, y)) || on(mm(i, j, X, Y))) { const k = (i + j * L) * 4; d[k] = 1; d[k + 3] = 1; }
      lab.addDye(d); lab.flush(DT);
      await lab.step(1, over);
      const read = async () => {
        const q = await lab.field('dye');
        const ring = (a, b) => { let w = 0, s = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const m = mm(i, j, a, b), c = q[(i + j * L) * 4 + 3]; if (m < 26) { w += c; s += c * m; } } return s / w; };
        let n = 0, s = 0;
        for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (mm(i, j, x, y) < 3) { s += q[(i + j * L) * 4 + 3]; n++; }
        return { near: ring(x, y), far: ring(X, Y), hole: 1 - s / n };
      };
      const before = await read();
      lab.pourBottle(x, y, r, amount, water ? 'water' : 'soap', look.layerDepth, undefined, look.thinGap > 0.5);
      if (!water) lab.solver().addMix(x, y, r, { soap: amount });
      await lab.step(1, over);
      const landed = await read();
      await lab.step(steps - 1, over);
      return { before, landed, end: await read() };
    }, { id, drop, water, even, steps, r, L, dose: AUTO_DOSE });

    const jobs = LOOKS.flatMap((id) => {
      const drop = first.get(id) ?? (owed ? { x: 0.4, y: 0.4, k: 2 * 0.45 } : null);
      if (!drop) { check(`${id}: its drop on the solver`, false, 'it has none to lay'); return []; }
      const runs = [['soap', lay(id, drop, false, false, STEPS)], ['water', lay(id, drop, true, false, 3)]];
      if (id === LOOKS[0]) runs.unshift(['even', lay(id, drop, false, true, HOLE_STEPS)]);
      return runs.map(([what, run]) => ({ id, drop, what, run }));
    });
    const got = {}, queue = [...jobs];
    await Promise.all(labs.map(async ({ page }) => { for (let j; (j = queue.shift());) (got[j.id] ??= { drop: j.drop })[j.what] = await j.run(page); }));

    for (const [id, { drop, soap: s, water: w, even: e }] of Object.entries(got)) {
      const own = first.has(id) ? 'its own drop' : 'a drop of the size Soap Film\'s kick lays, its own being owed';
      const out = s.end.near - s.before.near, wet = w.end.near - w.before.near, far = s.end.far - s.before.far;
      check(`${id}: the ring round the drop runs outward, farther than water sends it`, out - wet >= RING_MM, `${f(out)} mm in ${f(STEPS / HZ)} s, water ${f(wet)}; ${own}, a dose of ${f(AUTO_DOSE * drop.k)}`);
      check(`${id}: across the dish the ring stays`, Math.abs(far) <= FAR * out, `${f(far)} mm`);
      if (e) check(`${id}: the drop opens a hole in an even color, and it is filling again`, e.before.hole < 0.01 && e.landed.hole >= 0.05 && e.end.hole <= (1 - FILLS) * e.landed.hole, `${f(100 * e.landed.hole, 0)}% of the color gone from its middle as it lands, ${f(100 * e.end.hole, 0)}% at ${f(HOLE_STEPS / HZ)} s`);
    }
  } finally { await Promise.all(labs.map((l) => l.close())); }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
