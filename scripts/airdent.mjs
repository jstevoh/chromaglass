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
 *   - a dent is the same after a second of air as after half of one, the same
 *     at 30, 60 and 120 steps a second, never reaches the glass, lies along the
 *     way the air goes, and is given back to the last bit once the air stops;
 *   - the real FluidSimulation, stepped, on a solver that keeps what it is
 *     handed: the mouse's Blow, a phone's and a cord's puff each lay their dent
 *     as a held dent (`layGlass`) and none as a bowl that adds up (`pressBowl`),
 *     and held still, when it is a straw in the liquid, they lay none.
 * In the lab, the real solver and the plate's picture: the same snare's puff
 * with its dent, without it, and with the old bowl, which has to be seen.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { AirDents, BREATH_SLANT, airPressure, airDentDepth, airDentSeconds } from '../src/lib/airDent.ts';
import { GAP_FLOOR, plateRest } from '../src/lib/sheet.ts';
import { DISH_GAP_FIELD_METRES, thicknessViscosity } from '../src/lib/turntable.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};
const f = (x, d = 2) => Number(x).toFixed(d);

// ── The numbers ───────────────────────────────────────────────────────
{
  // By hand: ½ · 1.2 kg/m³ · (14 m/s)² = 117.6 Pa upright, and sin²12° = 0.0432 of it across a dish.
  check('a firm breath held upright pushes 117.6 Pa into the liquid, and one across the dish a twenty-third of it',
    Math.abs(airPressure(1, Math.PI / 2) - 117.6) < 0.1 && Math.abs(airPressure(1, BREATH_SLANT) - 5.08) < 0.03, `${f(airPressure(1, Math.PI / 2), 1)} and ${f(airPressure(1, BREATH_SLANT))} Pa`);
  // A pool too wide for its skin to matter holds the push as a depth of itself: 5.08 Pa / (1000 · 9.81) = 0.52 mm; the skin of a 6 mm straw's dent holds some of it.
  const wide = 1000 * airDentDepth(1, BREATH_SLANT, 1), straw = 1000 * airDentDepth(1, BREATH_SLANT, 0.006);
  check('that dents a wide pool 0.52 mm, and under a straw less, its skin holding part', Math.abs(wide - 0.518) < 0.005 && straw < wide && straw > 0.4 * wide, `${f(wide, 3)} mm, ${f(straw, 3)} under a 6 mm straw`);
}

// ── One dent, stepped ─────────────────────────────────────────────────
const L = 192, NU = thicknessViscosity(0.45), R = 6, X = 96, Y = 96;
/** Air at `share` for `on` seconds and then none until `until`, at `rate` steps a second: the held gap, summed from what each step laid. */
function blow({ share = 2.25, on, until = on, rate = 60, dx = -1, dy = 0, slant }) {
  const d = new AirDents(), gap = new Float32Array(L * L).fill(0), step = new Float32Array(L * L);
  let deepest = 0, back = 0;
  for (let k = 0, n = Math.round(until * rate); k < n; k++) {
    if (k < Math.round(on * rate)) d.blow(L, X, Y, R, dx, dy, share, slant);
    step.fill(0);
    d.step(L, 1 / rate, NU, 0, step);
    for (let i = 0; i < gap.length; i++) { gap[i] += step[i]; if (-gap[i] > deepest) deepest = -gap[i]; }
    back = k + 1;
    if (k > on * rate && !d.live) break;
  }
  return { gap, deepest, live: d.live, seconds: back / rate };
}
const MM = 1000 * DISH_GAP_FIELD_METRES, REST = plateRest(0.5, 0.5, 0);
const deep = (gap) => -Math.min(...gap);
{
  const half = blow({ on: 0.5 }), one = blow({ on: 1 }), held = 1000 * airDentDepth(2.25, BREATH_SLANT, R / L * 0.2);
  check('blowing longer digs no deeper: a second of air holds the dent half a second did', deep(one.gap) < 1.02 * deep(half.gap) && deep(one.gap) > 0.98 * deep(half.gap), `${f(deep(half.gap) * MM, 3)} and ${f(deep(one.gap) * MM, 3)} mm`);
  check('and it is the depth the push can hold', Math.abs(deep(one.gap) * MM - held) < 0.05 * held, `${f(held, 3)} mm`);
  const slow = blow({ on: 0.1, rate: 30 }), fast = blow({ on: 0.1, rate: 120 }), mid = blow({ on: 0.1 });
  const a = [slow, mid, fast].map(r => deep(r.gap) * MM);
  check('a tenth of a second of air presses the same at 30, 60 and 120 steps a second', Math.max(...a) < 1.15 * Math.min(...a), `${a.map(v => f(v, 3)).join(', ')} mm`);
  const hard = blow({ on: 2, share: 16, slant: Math.PI / 2 });
  check('an air line held upright for two seconds still leaves the film on the glass', REST - deep(hard.gap) >= GAP_FLOOR - 1e-6 && deep(hard.gap) > 0.5 * REST, `${f((REST - deep(hard.gap)) * MM, 3)} mm left of ${f(REST * MM)}`);
  // Where it lies: its middle downwind of the landing, and how far it runs each way.
  let sum = 0, mx = 0, my = 0, sx = 0, sy = 0;
  const g = one.gap;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const v = -g[x + y * L]; sum += v; mx += v * x; my += v * y; }
  mx /= sum; my /= sum;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const v = -g[x + y * L]; sx += v * (x - mx) ** 2; sy += v * (y - my) ** 2; }
  const long = Math.sqrt(sx / sy);
  check('it is a furrow along the way the air goes, downwind of where it lands', long > 3 && X - mx > R && Math.abs(my - Y) < 0.6, `${f(long, 1)} times as long as wide, its middle ${f(X - mx, 1)} cells downwind`);
  const gone = blow({ on: 0.5, until: 6 });
  let left = 0;
  for (const v of gone.gap) left = Math.max(left, Math.abs(v));
  check('and once the air stops it fills and is gone', !gone.live && left < 1e-7 && gone.seconds - 0.5 < 3, `${f(gone.seconds - 0.5)} s, ${left.toExponential(1)} left of ${f(REST, 3)}; a film this deep takes ${f(airDentSeconds(R / L * 0.2, 0.002, NU), 3)} s a step of the way`);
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
    ['a cord\'s puff', (s) => s.blowWind(80, 64, 4, 2.25 * BLOW_STRENGTH, -1, 0.3)],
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
  const { page, close } = await openLab();
  try {
    /*
      Comet River's puff as it ships (21 m/s falling away over 0.45 s) on an
      evenly coloured plate, so that anything seen where the air lands is the
      dent's. Three runs: the drag alone, the drag and its dent, and the drag
      and the bowl that was here (0.004 a step at six films' weight of push).
      What is read is each picture less the drag's: how much darker it goes
      under the straw, and the shape of what differs, along the air and across.
    */
    const m = await page.evaluate(async () => {
      const L = 128, N = 256, S = 384, look = lab.look('comet').settings, DT = look.globalSpeed * 0.2;
      const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection, plateCurve: look.plateCurve ?? 0 };
      const x = 0.62 * L, y = 0.5 * L, r = 4, PEAK = 2.25, TAU = 0.225 * 60, DURING = 10, BLOWN = 24, AFTER = 42, film = 1000 * 9.81 * 0.002;
      const run = async (dent, steps) => {
        await lab.create(N, L);
        lab.dye(0.5, 0.5, 0.7, lab.dyeOf([1, 0.5, 0.1]), 1.2);
        lab.flush(DT);
        await lab.step(3, over);
        const pics = [];
        for (let k = 0; k <= steps; k++) {
          const share = k < BLOWN ? PEAK * Math.exp(-k / TAU) : 0;
          if (share) {
            lab.breath(x, y, r, -1, 0, share);
            if (dent === 'held') lab.airDent(x, y, r, -1, 0, share);
            if (dent === 'bowl') lab.gridLay('press', x, y, r, 0.004 * (0.5 * 1.2 * 196 * share / (6 * film)), true);
          }
          lab.glassStep(1 / 60);
          lab.flush(DT);
          await lab.step(1, over, true);
          if (k === DURING || k === AFTER) {
            const px = await lab.render(S, look, { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 }), lum = new Float32Array(S * S);
            for (let i = 0; i < S * S; i++) lum[i] = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2];
            pics.push(lum);
          }
        }
        return pics;
      };
      const drag = await run(null, AFTER), held = await run('held', AFTER), bowl = await run('bowl', DURING);
      // The picture's y may run either way; the air blows along x, so only |y| matters, and the straw stands on the middle line.
      const q = S / L, cx = x * q, cy = y * q;
      const read = (a, b) => {
        let dark = 0, most = 0, sum = 0, mx = 0, my = 0;
        const w = (i) => Math.max(0, Math.abs(a[i] - b[i]) - 1);
        for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
          const k = i + j * S, d = (a[k] - b[k]) / Math.max(1, b[k]);
          if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) < 1.5 * r * q) dark = Math.min(dark, d);
          most = Math.max(most, Math.abs(d));
          sum += w(k); mx += w(k) * i; my += w(k) * j;
        }
        if (!sum) return { dark, most, long: 0, down: 0 };
        mx /= sum; my /= sum;
        let sx = 0, sy = 0;
        for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const v = w(i + j * S); sx += v * (i - mx) ** 2; sy += v * (j - my) ** 2; }
        return { dark, most, long: Math.sqrt(sx / sy), down: (cx - mx) / q };
      };
      return { held: read(held[0], drag[0]), bowl: read(bowl[0], drag[0]), after: read(held[1], drag[1]) };
    });
    const pc = (v) => `${f(100 * v, 1)}%`;
    check('in the picture, the bowl that was here is a dark round spot under the straw (the fault, seen)', m.bowl.dark < -0.3 && m.bowl.long < 1.6, `${pc(-m.bowl.dark)} darker, ${f(m.bowl.long, 1)} times as long as wide`);
    check('the dent there now is no such spot', m.held.dark > -0.18 && m.held.dark > 0.5 * m.bowl.dark, `${pc(-m.held.dark)} darker under the straw`);
    check('but a streak along the air, downwind of where it lands', m.held.long > 2 && m.held.down > 4 && m.held.most > 0.05, `${f(m.held.long, 1)} times as long as wide, its middle ${f(m.held.down, 1)} cells downwind, ${pc(m.held.most)} at its most`);
    check('and a third of a second after the air stops the plate is the one the drag alone leaves', m.after.most < 0.05, `${pc(m.after.most)} at the most anywhere`);
  } finally { await close(); }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
