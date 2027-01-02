#!/usr/bin/env node
/**
 * What air blown on the film presses into it (PLAN.md 57-20b, src/lib/airDent.ts).
 *
 *   npm run airdent                (both halves; the lab's wants an adapter
 *                                   that computes, PW_WEBGPU=1 off a Mac)
 *   npm run airdent -- --node      (the numbers and the app's side only)
 *
 * What was filmed (2026-12-26, a real GPU, the snare's puff on three looks):
 * a dark ringed spot where the air lands, which reads as a hole punched in the
 * plate and not as air. The dent did it: every step of a breath pressed a round
 * bowl into the film with the whole of ½ρU², as if the straw stood upright on
 * the liquid, and pressed it again the next step, on top of the last, so a
 * breath of a third of a second reached the glass whatever its strength, and
 * the film then took its own time to come back. Air that crosses a dish comes
 * in at a slant, pushes into the liquid with the part of its speed that points
 * down, and holds one dent, no deeper for blowing longer.
 *
 * In node:
 *   - the push and the depth against numbers worked by hand;
 *   - a dent is the same after two seconds of air as after one, the same
 *     at 30, 60 and 120 steps a second, never reaches the glass, lies along the
 *     way the air goes, and is given back once the air stops;
 *   - the real FluidSimulation, stepped, on a solver that keeps what it is
 *     handed: the mouse's Blow, a phone's and a cord's puff each lay their dent
 *     as a held dent (`layGlass`) and none as a bowl that adds up (`pressBowl`),
 *     and held still, when it is a straw in the liquid, they lay none.
 * In the lab, the real solver and the plate's picture: the same snare's puff
 * with its dent, without it, and with the old bowl, which has to be seen.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { AirDents, BREATH_FLAT, BREATH_SLANT, airDentShape, airPressure, airDentDepth, airDentSeconds, breathSlant } from '../src/lib/airDent.ts';
import { AIR_DROP } from '../src/lib/airSong.ts';
import { PRESETS as LOOKS } from '../src/presets.ts';
import { play as playCord } from './puffplay.mjs';
import { GAP_FLOOR, plateRest } from '../src/lib/sheet.ts';
import { DISH_GAP_FIELD_METRES, thicknessViscosity } from '../src/lib/turntable.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};
const f = (x, d = 2) => Number(x).toFixed(d);

// Comet River's puff as the look blows it, one hit's steps, from its own cord and Sound Drive.
const comet = LOOKS.find(p => p.id === 'comet');
const PUFF = playCord(comet.settings.sceneMappings.find(m => m.setting === 'areaBlow'), comet).hits[0].map(a => a?.share ?? 0);
const PEAK = Math.max(...PUFF);
/*
  How much more of a breath's drag a drop's breath is than that puff at its
  hardest: a quarter faster (airSong.ts `AIR_DROP`), which is what the show
  blows at a drop. This was written as 35 m/s over the puff, when the puff was
  28 and 35 was its drop. 57-32g made the puff 45 m/s, and 35 over it was then
  0.61: the lines below that say "a drop's breath" were blowing softer than
  the puff they are read against, and Comet River's drop is 56.
*/
const HARD = AIR_DROP ** 2;
/*
  The puff the fault was reported under, as a share of the look's puff now: 28
  m/s, four firm breaths' drag. The bowl that was here is laid in the lab as a
  control, to show that what is read would see it: "a dark round spot under
  the straw". Laid under today's 45 m/s puff it is 2.56 times as deep, cuts
  through the film (100% darker) and is a gouge 2.8 times as long as wide,
  which is not the spot the owner was shown and is not round, so the control
  read red the day the puff was made harder. The fault is gone from the app at
  any speed; the control is what it was at the speed it was seen at.
*/
const WAS = Math.min(1, BREATH_FLAT / PEAK);

// ── The numbers ───────────────────────────────────────────────────────
{
  // By hand: ½ · 1.2 kg/m³ · (14 m/s)² = 117.6 Pa upright, and sin²9° = 0.0245 of it across a dish.
  check('a firm breath held upright pushes 117.6 Pa into the liquid, and one across the dish a fortieth of it',
    Math.abs(airPressure(1, Math.PI / 2) - 117.6) < 0.1 && Math.abs(airPressure(1, BREATH_SLANT) - 2.88) < 0.02, `${f(airPressure(1, Math.PI / 2), 1)} and ${f(airPressure(1, BREATH_SLANT))} Pa`);
  // A pool too wide for its skin to matter holds the push as a depth of itself: 2.88 Pa / (1000 · 9.81) = 0.293 mm; the skin of a 6 mm straw's dent holds some of it.
  const wide = 1000 * airDentDepth(1, BREATH_SLANT, 1), straw = 1000 * airDentDepth(1, BREATH_SLANT, 0.006);
  check('that dents a wide pool 0.29 mm, and under a straw less, its skin holding part', Math.abs(wide - 0.293) < 0.003 && straw < wide && straw > 0.4 * wide, `${f(wide, 3)} mm, ${f(straw, 3)} under a 6 mm straw`);
  // A drop's breath (PLAN 57-31): 35 m/s is 6.25 firm breaths' drag to a puff's 4, so at one angle it would push half as much again.
  const SHARES = [4, 6.25, 16, 25], push = SHARES.map(s => airPressure(s, breathSlant(s))), fixed = airPressure(6.25, BREATH_SLANT) / push[0];
  check('air harder than a look\'s hardest puff comes in flatter and pushes no harder: 28, 35, 56 and the 70 m/s a cord can be turned up to', BREATH_FLAT === 4 && breathSlant(1) === BREATH_SLANT && breathSlant(4) === BREATH_SLANT && push.every(p => Math.abs(p - push[0]) < 1e-9), `${push.map(p => f(p, 1)).join(', ')} Pa at ${SHARES.map(s => f(breathSlant(s) * 180 / Math.PI, 1)).join(', ')}°; at 9° throughout 35 m/s would push ${f(fixed)} times as hard`);
}

// ── One dent, stepped ─────────────────────────────────────────────────
const L = 192, NU = thicknessViscosity(0.45), R = 6, X = 96, Y = 96;
/** Air at `share` for `on` seconds and then none until `until`, at `rate` steps a second: the held gap, summed from what each step laid. */
function blow({ share = PEAK, on, until = on, rate = 60, dx = -1, dy = 0, slant }) {
  const d = new AirDents(), gap = new Float32Array(L * L).fill(0), step = new Float32Array(L * L);
  let deepest = 0, back = 0, first = 0;
  for (let k = 0, n = Math.round(until * rate); k < n; k++) {
    if (k < Math.round(on * rate)) d.blow(L, X, Y, R, dx, dy, share, slant);
    step.fill(0);
    const cells = d.step(L, 1 / rate, NU, 0, step);
    if (!k) first = cells;
    for (let i = 0; i < gap.length; i++) { gap[i] += step[i]; if (-gap[i] > deepest) deepest = -gap[i]; }
    back = k + 1;
    if (k > on * rate && !d.live) break;
  }
  return { gap, first, deepest, live: d.live, seconds: back / rate };
}
const MM = 1000 * DISH_GAP_FIELD_METRES, REST = plateRest(0.5, 0.5, 0);
const deep = (gap) => -Math.min(...gap);
{
  /*
    At the slant the air lands at, which is the puff's own 9 degrees up to a
    share of BREATH_FLAT and flatter past it (breathSlant). Comet River's puff
    was exactly that share until 57-32g made it 45 m/s, a share of 10: this
    line had the 9 degrees written in, asked 1.596 mm of a dent that was held
    at 0.394, and 0.394 is what the push at 5.6 degrees holds. For a puff at
    or under BREATH_FLAT the two are the same number. The angle is worked
    out here by hand, 9 degrees and a share of 4 written in, and not asked of
    `breathSlant`: asked of it, a slant that fell as one over the share and
    not as its root passed this line at 0.084 mm.
  */
  const lands = Math.asin(Math.sin(9 * Math.PI / 180) * Math.sqrt(Math.min(1, 4 / PEAK)));
  const half = blow({ on: 1 }), one = blow({ on: 2 }), full = 1000 * airDentDepth(PEAK, lands, R / L * 0.2);
  let peak = 0;
  for (let s = -1; s < 12; s += 0.02) peak = Math.max(peak, airDentShape(s, 0, lands));
  const held = full * peak;
  check('blowing longer digs no deeper: two seconds of air hold the dent one did', deep(one.gap) < 1.02 * deep(half.gap) && deep(one.gap) > 0.98 * deep(half.gap), `${f(deep(half.gap) * MM, 3)} and ${f(deep(one.gap) * MM, 3)} mm`);
  check('and it is the depth the push can hold', Math.abs(deep(one.gap) * MM - held) < 0.05 * held, `${f(held, 3)} mm`);
  check('the first step of air on a new plate is laid too', half.first > 100, `${half.first} cells`);
  // Through the class as the app calls it, no angle given: a drop's breath is a longer, flatter furrow and no deeper one.
  const four = deep(blow({ on: 2, share: BREATH_FLAT }).gap) * MM, drops = deep(blow({ on: 2, share: 6.25 }).gap) * MM, steep = deep(blow({ on: 2, share: 6.25, slant: BREATH_SLANT }).gap) * MM;
  check('a drop\'s breath at 35 m/s dents the film no deeper than a puff at 28', drops > 0.5 * four && drops < 1.02 * four && steep > 1.3 * four, `${f(drops, 3)} mm to ${f(four, 3)}; ${f(steep, 3)} held at the puff's 9°`);
  // 57-32g's speeds: Comet River's drop is 56 m/s, and a cord turned right up blows 70.
  const harder = [16, 25].map(share => deep(blow({ on: 2, share }).gap) * MM), steeper = deep(blow({ on: 2, share: 25, slant: BREATH_SLANT }).gap) * MM;
  check('nor does air at 56 or 70 m/s: each is a shallower furrow than the one before', harder[0] < drops && harder[1] < harder[0] && harder[1] > 0.2 * four && steeper > 2 * four, `${harder.map(v => f(v, 3)).join(' and ')} mm to ${f(four, 3)}; ${f(steeper, 3)} at 70 m/s held at the puff's 9°`);
  const slow = blow({ on: 0.1, rate: 30 }), fast = blow({ on: 0.1, rate: 120 }), mid = blow({ on: 0.1 });
  const a = [slow, mid, fast].map(r => deep(r.gap) * MM);
  check('a tenth of a second of air presses the same at 30, 60 and 120 steps a second', Math.max(...a) < 1.15 * Math.min(...a), `${a.map(v => f(v, 3)).join(', ')} mm`);
  const hard = blow({ on: 2, share: 16, slant: Math.PI / 2 });
  check('an air line held upright for two seconds still leaves the film on the glass', REST - deep(hard.gap) >= GAP_FLOOR - 1e-6 && deep(hard.gap) > 0.5 * REST, `${f((REST - deep(hard.gap)) * MM, 3)} mm left of ${f(REST * MM)}`);
  // A jet 9° down has gone 5.4 of its radii along the surface where its middle meets it: 1/(1 + (5.4/5)²) = 0.46 of the push left, 1 + 0.15 · 5.4 / 0.54 = 2.5 times as wide.
  const on = 1 / Math.sin(BREATH_SLANT) - 1;
  check('where the middle of the jet meets the liquid it has slowed to half its push and spread to two and a half straws', Math.abs(airDentShape(on, 0, BREATH_SLANT) - 0.462) < 0.005 && airDentShape(on, 2.4, BREATH_SLANT) > 0 && airDentShape(on, 2.6, BREATH_SLANT) === 0 && airDentShape(-1, 0, BREATH_SLANT) < 1e-9 && airDentShape(0, 1.01, Math.PI / 2) === 0, `${f(airDentShape(on, 0, BREATH_SLANT), 3)} of it ${f(on, 1)} radii on`);
  // Where it lies: its middle downwind of the landing, and how far it runs each way.
  let sum = 0, mx = 0, my = 0, sx = 0, sy = 0;
  const g = one.gap;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const v = -g[x + y * L]; sum += v; mx += v * x; my += v * y; }
  mx /= sum; my /= sum;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const v = -g[x + y * L]; sx += v * (x - mx) ** 2; sy += v * (y - my) ** 2; }
  const long = Math.sqrt(sx / sy);
  check('it is a furrow along the way the air goes, downwind of where it lands', long > 2 && X - mx > R && Math.abs(my - Y) < 0.6, `${f(long, 1)} times as long as wide, its middle ${f(X - mx, 1)} cells downwind`);
  const gone = blow({ on: 0.5, until: 6 });
  let left = 0;
  for (const v of gone.gap) left = Math.max(left, Math.abs(v));
  check('and once the air stops it fills and is gone', !gone.live && left < 1e-7 && gone.seconds - 0.5 < 3, `${f(gone.seconds - 0.5)} s, ${left.toExponential(1)} left of ${f(REST, 3)}; a film this deep takes ${f(airDentSeconds(2.5 * R / L * 0.2, 0.002, NU), 3)} s for two thirds of the way`);
}

// ── The app's side: the real FluidSimulation on a solver that keeps what it is handed ──
globalThis.GPUTextureUsage = { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage = { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode = { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage = { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
{
  const out = 'node_modules/.cache/airdent-sim.mjs';
  await build({
    stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation';\nexport { GRID_SIZE } from './src/sim/constants';\nexport { PRESETS } from './src/presets';\nexport { BLOW_STRENGTH } from './src/lib/handCarry';", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
  });
  const { FluidSimulation, GRID_SIZE: G, PRESETS, BLOW_STRENGTH } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
  const settings = PRESETS.find(p => p.id === 'comet').settings;
  const plate = () => {
    const held = new Float32Array(G * G), dye = new Float32Array(G * G * 4).fill(0.4), vel = new Float32Array(G * G * 4);
    const seen = { bowls: 0, held, air: 0 };
    const gpu = {
      N: 256, L: G, thinGapLive: true, phaseIsLive: false, rbDyeView: dye, rbVelView: vel, rbDyeIssued: 1, rbDyeLanded: 1,
      clear() {}, readback: () => ({ dye, vel }), step() {}, dentsAtRest() {}, setSlosh() {},
      applyDeltas(_d, _v, _m, _dt, _h, breath) { if (breath && breath.some(v => v !== 0)) seen.air++; },
      layGlass(add) { return add(held); },
      pressBowl() { seen.bowls++; },
    };
    const sim = new FluidSimulation(G, 0, 0.0001, 0.01);
    sim.gpu = gpu;
    const step = (t) => { sim.dtSeconds = 1 / 60; sim.step(settings, t, () => 0); };
    for (let k = 0; k < 3; k++) step(k / 60);
    return { sim, seen, step };
  };
  /** `act` called each frame for half a second, and then two seconds of none. */
  const play = (act) => {
    const { sim, seen, step } = plate();
    let during = 0;
    for (let k = 0; k < 150; k++) {
      if (k < 30) act(sim, k);
      step(k / 60);
      if (k === 20) during = -Math.min(...seen.held);
    }
    let left = 0;
    for (const v of seen.held) left = Math.max(left, Math.abs(v));
    return { ...seen, during, left };
  };
  // Radii and places in the 128-cell units the tools are given in.
  const hands = [
    ['the mouse\'s Blow, dragged', (s, k) => s.blowWind(80 - k, 64, 4, BLOW_STRENGTH, -1, 0)],
    ['a phone\'s, a message every fourth frame', (s, k) => { if (k % 4 === 0) s.blowWind(80 - k, 64, 4, BLOW_STRENGTH, -1, 0, true); }],
    ['a cord\'s puff', (s) => s.blowWind(80, 64, 4, PEAK * BLOW_STRENGTH, -1, 0.3)],
  ];
  for (const [name, act] of hands) {
    const r = play(act), mm = r.during * MM;
    check(`${name}: one held dent, no bowls that add up, all of it given back`, r.bowls === 0 && mm > 0.02 && r.left < 1e-6 && mm < 0.6 * REST * MM && r.air > 0,
      `${f(mm, 3)} mm of ${f(REST * MM)}, ${r.bowls} bowls, ${r.left.toExponential(1)} left`);
  }
  // Held still the straw is in the liquid and its bubble is what shows (stepHands): a dent for one step of each message would be a flicker.
  const still = play((s, k) => { if (k % 4 === 0) s.blowWind(80, 64, 4, BLOW_STRENGTH, 0, 0); });
  check('held still it is the straw, whose bubble does the pushing: no dent, no bowls', still.during === 0 && still.bowls === 0, `${still.bowls} bowls`);
  const none = play(() => {});
  check('with no air blown nothing is laid', none.during === 0 && none.bowls === 0 && none.air === 0);
}

// ── The lab's side: the picture ───────────────────────────────────────
if (!process.argv.includes('--node')) {
  const { openLab } = await import('./lab.mjs');
  // One plate to a page, side by side: six runs of a puff take as long as one.
  const RUNS = [[null, 1], ['held', 1], ['bowl', WAS], [null, HARD], ['held', HARD], [null, WAS]];
  const labs = await Promise.all(RUNS.map(() => openLab()));
  try {
    /*
      Comet River's puff as it ships (its own cord's, step by step) on an
      evenly coloured plate, so that anything seen where the air lands is the
      dent's. Three runs: the drag alone, the drag and its dent, and the drag
      and the bowl that was here (0.004 a step at six films' weight of push).
      What is read is each picture less the drag's: how much darker it goes
      under the straw, and the shape of what differs, along the air and across.
      Two runs more, drag and dent, with the air a quarter faster than the puff (56 m/s on Comet River): a drop's breath
      (PLAN 57-31), which is held flatter so that it digs no spot either.
    */
    const S = 384, L = 128, r = 4, at = [0.62 * L, 0.5 * L], q = S / L;
    const BLOWN = PUFF.findLastIndex(share => share > 0.01) + 1, DURING = 10, AFTER = BLOWN + 20;
    const [drag, held, bowl, dragHard, heldHard, dragWas] = await Promise.all(RUNS.map(([dent, more], n) => labs[n].page.evaluate(async ({ dent, PUFF, S, L, r, at, DURING, AFTER }) => {
      const look = lab.look('comet').settings, DT = look.globalSpeed * 0.2, [x, y] = at, film = 1000 * 9.81 * 0.002;
      const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection, plateCurve: look.plateCurve ?? 0 };
      await lab.create(2 * L, L);
      lab.dye(0.5, 0.5, 0.7, lab.dyeOf([1, 0.5, 0.1]), 1.2);
      lab.flush(DT);
      await lab.step(3, over);
      const pics = [];
      for (let k = 0; k <= AFTER; k++) {
        const share = PUFF[k] ?? 0;
        if (share) {
          lab.breath(x, y, r, -1, 0, share);
          if (dent === 'held') lab.airDent(x, y, r, -1, 0, share);
          if (dent === 'bowl') lab.gridLay('press', x, y, r, 0.004 * (0.5 * 1.2 * 196 * share / (6 * film)), true);
        }
        lab.glassStep(1 / 60, undefined, over.plateCurve);
        lab.flush(DT);
        await lab.step(1, over, true);
        if (k !== DURING && k !== AFTER) continue;
        const px = await lab.render(S, look, { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 }), lum = [];
        for (let i = 0; i < S * S; i++) lum.push(0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]);
        pics.push(lum);
      }
      return pics;
    }, { dent, PUFF: PUFF.map(share => share * more), S, L, r, at, DURING, AFTER })));
    // The picture's y may run either way; the air blows along x, so only |y| matters, and the straw stands on the middle line.
    const cx = at[0] * q, cy = at[1] * q;
    const read = (a, b) => {
      let dark = 0, darkest = 0, most = 0, sum = 0, mx = 0, my = 0;
      const w = (i) => Math.max(0, Math.abs(a[i] - b[i]) - 1);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const k = i + j * S, d = (a[k] - b[k]) / Math.max(1, b[k]);
        if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) < 1.5 * r * q) dark = Math.min(dark, d);
        darkest = Math.min(darkest, d);
        most = Math.max(most, Math.abs(d));
        sum += w(k); mx += w(k) * i; my += w(k) * j;
      }
      if (!sum) return { dark, darkest, most, long: 0, down: 0 };
      mx /= sum; my /= sum;
      let sx = 0, sy = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const v = w(i + j * S); sx += v * (i - mx) ** 2; sy += v * (j - my) ** 2; }
      return { dark, darkest, most, long: Math.sqrt(sx / sy), down: (cx - mx) / q };
    };
    const m = { held: read(held[0], drag[0]), bowl: read(bowl[0], dragWas[0]), after: read(held[1], drag[1]), hard: read(heldHard[0], dragHard[0]) };
    console.log(`     Comet River's puff: ${f(14 * Math.sqrt(PEAK), 1)} m/s at its hardest, ${f(BLOWN / 60)} s of air`);
    const pc = (v) => `${f(100 * v, 1)}%`;
    check('in the picture, the bowl that was here is a dark round spot under the straw (the fault, seen)', m.bowl.dark < -0.3 && m.bowl.long < 1.6, `${pc(-m.bowl.dark)} darker, ${f(m.bowl.long, 1)} times as long as wide`);
    check('the dent there now is no such spot', m.held.dark > -0.18 && m.held.dark > 0.5 * m.bowl.dark, `${pc(-m.held.dark)} darker under the straw`);
    check('nor is it a hard dark line anywhere along the air', m.held.darkest > -0.25, `${pc(-m.held.darkest)} darker at its darkest`);
    check('nor does a drop\'s breath, a quarter faster than the puff, dig one', m.hard.dark > -0.18 && m.hard.dark > 0.5 * m.bowl.dark && m.hard.darkest > -0.25 && m.hard.most > 0.05, `${pc(-m.hard.dark)} darker under the straw at ${f(14 * Math.sqrt(PEAK * HARD), 1)} m/s, ${pc(-m.hard.darkest)} at its darkest, ${pc(m.hard.most)} different at its most`);
    check('but a streak along the air, downwind of where it lands', m.held.long > 2 && m.held.down > 4 && m.held.most > 0.05, `${f(m.held.long, 1)} times as long as wide, its middle ${f(m.held.down, 1)} cells downwind, ${pc(m.held.most)} at its most`);
    check('and a third of a second after the air stops the plate is the one the drag alone leaves', m.after.most < 0.05 && m.after.most < 0.25 * m.held.most, `${pc(m.after.most)} at the most anywhere`);
  } finally { await Promise.all(labs.map(l => l.close())); }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
