/**
 * Closest Viewers, in the lab and in node (`npm run viewers`, lib/viewers.ts).
 *
 * The owner asked whether a big press of the plate is more jarring the bigger
 * the projected picture is, and whether the wall's size should change
 * anything. What the eye is given is not the wall's size but the angle the
 * picture fills at the nearest seat: 28° from two picture widths back, 53°
 * from one, 90° from half a width. Motion that crosses the whole picture at
 * once (a press of the whole glass, the frame's sway, the dish turning as
 * one) covers that much more of the eye and crosses it that much faster the
 * nearer the seat. Closest Viewers is the room's answer: at Middle and Close
 * the press of the whole glass is half and a quarter as wide, and Frame Sway
 * and the dish's motor half and a quarter as fast, so the nearest seat is
 * given the motion a seat two widths back is given at Far. The flow inside
 * the liquid is not touched, and nothing is painted over the result: a
 * narrower press is still a press of the glass, laid in the gap, and the film
 * under it moves the colour.
 *
 * What this holds:
 *
 *   1. Far, the default, is the plate as it was: the kick's press is handed
 *      back as the same object, Frame Sway as the same number, and the key
 *      defaults to it, is the room's (a Go to a look does not move it), is
 *      not the sound's or Evolve's to move, and a MIDI fader learns it over
 *      its three steps.
 *   2. The rule itself: the share is 1, 1/2 and 1/4, the readouts the three
 *      angles, the whole glass's three discs scale with the share, and a
 *      rhythm sheet's dent (one disc, already local) is only pressed less
 *      where it is wider than the whole glass would be at that step.
 *   3. The engine asks: the frame loop presses through softenPress, sways
 *      through roomSway and turns the dish's motor by the share. Read from
 *      the source with its comments taken out, receiver by receiver, as
 *      `npm run turntable` reads its motor line, because the lab below
 *      presses the plate itself and would stay green on a frame loop that
 *      never asked. Auto Spin's two lines are also run, with the real
 *      AutoSpin and flywheel: locked to the tempo the dish turns at the
 *      share of its speed, which it does only if the lock is shown the
 *      angle with the share divided out.
 *   4. In the lab, on the real solver: forty pools on a 192 plate, the
 *      whole glass kicked once at the middle through the clock glass the
 *      app presses on a thin gap (lib/glassPress.ts: one rigid shape, down
 *      over nine steps and up over twenty along one cosine), at each step
 *      and at the default and the full Squeeze, against the same plate left
 *      alone. How much of the picture changed is the sum of every cell's
 *      change over the sum of the still picture, read when the glass is
 *      down. Each step nearer changes under half as much of it.
 *   5. And the claim the rule rests on, that the nearest seat sees the
 *      far seat's motion: a ring of colour at the same place in the press
 *      (three eighths of the way out, 36 cells at Far, 18 at Middle, 9 at
 *      Close) is pushed out by the press. Seen from the seat the step is
 *      for, the ring's travel is the same angle when the travel in cells is
 *      the share of Far's. Let go, the ring comes back.
 *
 * And any GPU validation error fails the run: a pass that never ran would
 * read as a picture that did not change.
 */
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const out = 'node_modules/.cache/viewers-lib.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/viewers.ts'; export { kickPress, kickDepth, KICK_RADII, KICK_HOLD, KICK_RELEASE } from './src/lib/squish.ts'; export { frameSway, roomSway } from './src/lib/plateRock.ts'; export { thicknessViscosity, AutoSpin, dishFollow, SPIN_RATE, SPIN_TEMPO } from './src/lib/turntable.ts'; export { RIG_KEYS, targetLook } from './src/lib/lookFade.ts'; export { LEARNABLE_SETTINGS, soundMappable } from './src/lib/midi.ts'; export { DRIFTABLE } from './src/lib/drift.ts'; export { DEFAULT_SETTINGS } from './src/types.ts';",
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const { VIEWERS_FAR, VIEWERS_MIDDLE, VIEWERS_CLOSE, VIEWERS_REACH, viewerShare, viewerAngle, viewerReadout, softenPress, roomSway,
  kickPress, kickDepth, KICK_RADII, KICK_HOLD, KICK_RELEASE, frameSway, thicknessViscosity, AutoSpin, dishFollow, SPIN_RATE, SPIN_TEMPO,
  RIG_KEYS, targetLook, LEARNABLE_SETTINGS, soundMappable, DRIFTABLE, DEFAULT_SETTINGS } = await import(`../${out}`);

const STEPS = [['Far', VIEWERS_FAR], ['Middle', VIEWERS_MIDDLE], ['Close', VIEWERS_CLOSE]];
// The whole glass's kick, as stepDish asks for it with Press the Whole Glass on (kickPress's fourth argument).
const glass = () => kickPress(thicknessViscosity(0.45), 0, undefined, true);

// ── 1. Far is the plate as it was ───────────────────────────────────
{
  const far = glass();
  check('at Far the whole glass\'s press is handed back as it came (the same object, the same three discs)',
    softenPress(far, VIEWERS_FAR) === far && softenPress(far, undefined) === far && softenPress(far, NaN) === far && far.radii === KICK_RADII,
    `${softenPress(far, VIEWERS_FAR).radii.join('/')} cells, share ${softenPress(far, VIEWERS_FAR).share}`);
  const sheet = kickPress(thicknessViscosity(0.45), 0);
  check('and a rhythm sheet\'s dent too', softenPress(sheet, VIEWERS_FAR) === sheet, `${sheet.radii[0]} cells, share ${sheet.share}`);
  const sways = [0, 0.1, 0.35, 0.5, 1];
  check('and Frame Sway is the number it was, at every setting',
    sways.every((v) => roomSway({ frameSway: v, closestViewers: VIEWERS_FAR }) === frameSway(v) && roomSway({ frameSway: v }) === frameSway(v)) && viewerShare(VIEWERS_FAR) === 1 && viewerShare(undefined) === 1,
    sways.map((v) => `${v} → ${roomSway({ frameSway: v, closestViewers: VIEWERS_FAR })}`).join(', '));
  check('the default is Far', DEFAULT_SETTINGS.closestViewers === VIEWERS_FAR, `${DEFAULT_SETTINGS.closestViewers}`);
  const arrived = targetLook({ ...DEFAULT_SETTINGS, closestViewers: VIEWERS_CLOSE }, { ...DEFAULT_SETTINGS, closestViewers: VIEWERS_FAR });
  check('it is the room\'s: a Go to a look saved at Far leaves a room set to Close at Close',
    RIG_KEYS.has('closestViewers') && arrived.closestViewers === VIEWERS_CLOSE, `${arrived.closestViewers}`);
  check('neither the sound nor Evolve can move the seats', !soundMappable('closestViewers') && !DRIFTABLE.includes('closestViewers'));
  const learn = LEARNABLE_SETTINGS.find((s) => s.key === 'closestViewers');
  check('a MIDI fader can learn it, Far to Close in whole steps',
    learn && learn.min === VIEWERS_FAR && learn.max === VIEWERS_CLOSE && learn.step === 1,
    learn ? `${learn.min}..${learn.max} step ${learn.step}` : 'not learnable');
}

// ── 2. The rule ─────────────────────────────────────────────────────
{
  check('the share is the seat\'s distance over two picture widths: 1, 1/2, 1/4, and held there past either end',
    viewerShare(VIEWERS_MIDDLE) === 0.5 && viewerShare(VIEWERS_CLOSE) === 0.25 && viewerShare(7) === 0.25 && viewerShare(-3) === 1,
    STEPS.map(([n, v]) => `${n} ${viewerShare(v)}`).join(', '));
  // The angle a picture fills from d widths back, 2·atan(1/(2d)): 28.07°, 53.13° and 90°.
  const angles = STEPS.map(([, v]) => viewerAngle(v));
  check('and the readout is the angle the picture fills at that seat: 28°, 53° and 90°',
    Math.abs(angles[0] - 28.07) < 0.01 && Math.abs(angles[1] - 53.13) < 0.01 && Math.abs(angles[2] - 90) < 0.01
      && viewerReadout(VIEWERS_FAR) === 'Far · 28°' && viewerReadout(VIEWERS_MIDDLE) === 'Middle · 53°' && viewerReadout(VIEWERS_CLOSE) === 'Close · 90°',
    STEPS.map(([, v]) => viewerReadout(v)).join(', '));
  const mid = softenPress(glass(), VIEWERS_MIDDLE), close = softenPress(glass(), VIEWERS_CLOSE);
  check('the whole glass\'s three discs are half as wide at Middle and a quarter at Close, as deep as they were',
    mid.radii.join() === KICK_RADII.map((r) => Math.round(r / 2)).join() && close.radii.join() === KICK_RADII.map((r) => Math.round(r / 4)).join()
      && mid.share === 1 && close.share === 1,
    `${KICK_RADII.join('/')} → ${mid.radii.join('/')} → ${close.radii.join('/')} cells`);
  // The same list each kick: GlassPress cuts a new bowl for a new list, and a kick comes twice a second.
  check('and each step hands the plate one list of discs, not a new one every kick',
    softenPress(glass(), VIEWERS_MIDDLE).radii === softenPress(glass(), VIEWERS_MIDDLE).radii && softenPress(glass(), VIEWERS_CLOSE).radii !== mid.radii);
  /*
    A rhythm sheet's dent is one disc as wide as the sheet bends, 9 to 27
    cells of the dish's 128 from the thinnest liquid to the thickest. It is
    local already, so it keeps its width, and is pressed less only where it
    is wider than the whole glass's widest disc would be at that step (64
    cells times the share): by the area it has over that disc's, the same
    liquid moved as a dent of the allowed width. At Middle the allowance is
    32 cells and no sheet reaches it; at Close it is 16.
  */
  const dent = (r, v) => softenPress({ radii: [r], share: 3 }, v);
  const reach = VIEWERS_REACH * viewerShare(VIEWERS_CLOSE);
  check('a rhythm sheet\'s dent is left alone at Middle, and at Close only the dents wider than 16 cells are pressed less, by their area over the allowance\'s',
    [9, 16, 19, 27].every((r) => dent(r, VIEWERS_MIDDLE).share === 3 && dent(r, VIEWERS_MIDDLE).radii[0] === r)
      && dent(9, VIEWERS_CLOSE).share === 3 && dent(16, VIEWERS_CLOSE).share === 3
      && Math.abs(dent(19, VIEWERS_CLOSE).share - 3 * (reach / 19) ** 2) < 1e-12 && Math.abs(dent(27, VIEWERS_CLOSE).share - 3 * (reach / 27) ** 2) < 1e-12
      && dent(27, VIEWERS_CLOSE).radii[0] === 27,
    `at Close: 9 cells ×${(dent(9, VIEWERS_CLOSE).share / 3).toFixed(2)}, 16 ×${(dent(16, VIEWERS_CLOSE).share / 3).toFixed(2)}, 19 ×${(dent(19, VIEWERS_CLOSE).share / 3).toFixed(2)}, 27 ×${(dent(27, VIEWERS_CLOSE).share / 3).toFixed(2)}`);
  // The same rule on the dents the app's own kick asks for, thinnest liquid to thickest, not only on made ones.
  const real = [0, 0.2, 0.45, 0.7, 1].map((g) => { const p = kickPress(thicknessViscosity(g), 0); return { g, p, q: softenPress(p, VIEWERS_CLOSE), m: softenPress(p, VIEWERS_MIDDLE) }; });
  check('and so are the dents the kick asks for over the thinnest liquid to the thickest: one disc each, the widest of them pressed less at Close and none at Middle',
    real.every(({ p, q, m }) => p.radii.length === 1 && q.radii[0] === p.radii[0] && m === p
      && Math.abs(q.share - p.share * Math.min(1, (reach / p.radii[0]) ** 2)) < 1e-12)
      && real.some(({ p, q }) => q.share < p.share) && real.some(({ p, q }) => q === p),
    real.map(({ g, p, q }) => `thickness ${g}: ${p.radii[0]} cells ×${(q.share / p.share).toFixed(2)}`).join(', '));
  check('Frame Sway is half as far at Middle and a quarter at Close, and off stays off',
    [0.1, 0.35, 1].every((v) => roomSway({ frameSway: v, closestViewers: VIEWERS_MIDDLE }) === frameSway(v) / 2 && roomSway({ frameSway: v, closestViewers: VIEWERS_CLOSE }) === frameSway(v) / 4)
      && roomSway({ frameSway: 0, closestViewers: VIEWERS_CLOSE }) === 0,
    `0.35: ${frameSway(0.35)} → ${roomSway({ frameSway: 0.35, closestViewers: VIEWERS_MIDDLE })} → ${roomSway({ frameSway: 0.35, closestViewers: VIEWERS_CLOSE })}`);
}

// ── 3. The engine asks ──────────────────────────────────────────────
{
  // The source without its comments (turntable.mjs's way): a call left behind in a comment is not a call.
  const src = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const count = (s, re) => (s.match(re) ?? []).length;
  const dish = src('src/engine/frame/stepDish.ts'), present = src('src/engine/frame/present.ts'), macro = src('src/engine/frame/macro.ts'),
    sim = src('src/sim/fluidSimulation.ts'), house = src('src/engine/frame/house.ts');
  /*
    The kick: the one kickPress in the frame loop is the one softenPress is
    handed, and what softenPress hands back is what the plate is pressed
    with, its discs and its share both. A loop that softened the press and
    then pressed with the list it had before, or with its own share, fails
    here.
  */
  check('the frame loop asks for one kick, softens it with the room\'s setting, and presses the plate with the softened discs and share',
    /const press = softenPress\(kickPress\(nu, currentSettings\.frameSway \?\? 0, [^;]*currentSettings\.kickGlass\), currentSettings\.closestViewers\);/.test(dish)
      && count(dish, /kickPress\(/g) === 1 && count(dish, /KICK_RADII/g) === 0
      && /leadPlate\.pressKick\(cx, cy, a \* press\.share, [^;]*, press\.radii, nu,/.test(dish),
    `${count(dish, /kickPress\(/g)} kickPress, ${count(dish, /KICK_RADII/g)} KICK_RADII in stepDish`);
  // Every place the frame's sway is handed on, each by the call that takes it: the cover glass's room, the lamp, the two plate draws, the macro lens and the plate's slosh.
  const takes = {
    'the cover glass': count(dish, /coverRoom\(roomSway\(currentSettings\)\)/g),
    'the lamp': count(present, /lampRock\(rock, currentSettings\.plateRock, roomSway\(currentSettings\)\)/g),
    'both draws': count(present, /beatSway: roomSway\(currentSettings\)/g),
    'the macro lens': count(macro, /\bsway: roomSway\(currentSettings\)/g),
    'the slosh': count(sim, /stepPlateSlosh\([^;]*roomSway\(settings\)/g),
  };
  // And the dial itself is read nowhere else in the frame: once in stepDish, where kickPress asks whether the look presses the glass at all, which is not an amount of motion.
  const raw = [count(dish, /currentSettings\.frameSway/g), count(present, /currentSettings\.frameSway/g), count(macro, /currentSettings\.frameSway/g),
    count(house, /currentSettings\.frameSway/g), count(sim, /settings\.frameSway/g)];
  check('Frame Sway reaches the cover glass, the lamp, both draws, the macro lens and the slosh through roomSway, and the dial is read nowhere else in the frame but by kickPress',
    Object.values(takes).join() === '1,1,2,1,1' && raw.join() === '1,0,0,0,0',
    `${Object.entries(takes).map(([k, v]) => `${k} ${v}`).join(', ')}; the bare dial ${raw.join('/')}`);
  check('and the dish\'s motor and Auto Spin are written at the room\'s share, the lock shown the angle with the share divided out',
    /const roomShare = viewerShare\(currentSettings\.closestViewers\)/.test(house) && /const roomMotor = roomShare === 1 \? motor : motor \* roomShare/.test(house)
      && /dishFollow\(vel0, roomMotor,/.test(house)
      && /const autoRate = way \* roomShare \* auto\.target\([^;]*, way \* \(dishAngleRef\.current\[l\] \?\? 0\) \/ roomShare\);/.test(house)
      && /dishFollow\(dish0, Number\.isFinite\(autoRate\) \? autoRate : 0,/.test(house));
  /*
    Those two lines run, with the real AutoSpin and the dish's flywheel: a
    band at 120 beats a minute, a turn every 16 beats, a minute of frames.
    At Far the dish turns at 2π/8 s = 0.785 rad/s. At Middle and Close it
    has to turn at a half and a quarter of that. The lock steers the dish to
    an angle, so a lock shown the dish's own angle would wind a dish asked
    for half the speed back up to the whole of it (1.996 to 2.000 times the
    half, by review); `bare` is that mistake, kept as the control that says
    the line can fail.
  */
  const D = (0.04 + 0.25 * 1.2) * 1.7;   // the frame's dragRate at the default Plate Drag, thick, no pressure (turntable.mjs's)
  const spin = (mode, share, bare = false) => {
    const auto = new AutoSpin(), way = 1, dt = 1 / 60;
    let vel = 0, ang = 0, nowMs = 0, next = 500, from = 0;
    for (let k = 0; k < 60 * 60; k++) {
      nowMs += dt * 1000;
      while (next <= nowMs) next += 500;
      const autoRate = way * share * auto.target(mode, 6, 16, { periodMs: 500, nextBeatMs: next, nowMs }, way * ang / (bare ? 1 : share));
      vel = dishFollow(vel, Number.isFinite(autoRate) ? autoRate : 0, D, dt);
      ang += vel * dt;
      if (k === 60 * 40 - 1) from = ang;
    }
    return (ang - from) / 20;
  };
  const full = (2 * Math.PI * 1000) / (500 * 16), rpm = (2 * Math.PI * 6) / 60;
  const tempo = STEPS.map(([, v]) => spin(SPIN_TEMPO, viewerShare(v)) / full), rate = STEPS.map(([, v]) => spin(SPIN_RATE, viewerShare(v)) / rpm);
  const bare = spin(SPIN_TEMPO, 0.5, true) / full;
  check('locked to the tempo or at a Rate, the dish turns at the share of its speed over the last twenty seconds of a minute, within 2%; a lock shown the dish\'s own angle does not',
    [tempo, rate].every((t) => Math.abs(t[0] - 1) < 0.02 && Math.abs(t[1] / 0.5 - 1) < 0.02 && Math.abs(t[2] / 0.25 - 1) < 0.02) && Math.abs(bare / 0.5 - 1) > 0.2,
    `Tempo ${tempo.map((t) => t.toFixed(3)).join('/')} of ${full.toFixed(3)} rad/s, Rate ${rate.map((t) => t.toFixed(3)).join('/')} of ${rpm.toFixed(3)}; the bare lock at Middle ${bare.toFixed(3)}`);
}

// ── 4 and 5. In the lab ─────────────────────────────────────────────
const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  // The discs in cells of a 128 plate, as the frame loop hands them to the plate; the lab's hook lays them on its 192 as the app's plate does (GRID_SCALE 1.5).
  const presses = STEPS.map(([name, v]) => ({ name, share: viewerShare(v), radii: [...softenPress(glass(), v).radii] }));
  // A kick at the default Squeeze and a default beat, and at full (rides.mjs's two).
  const kicks = { def: kickDepth(0.5, 0.7, 1), full: kickDepth(1, 1, 1) };
  // The glass comes down over KICK_HOLD and back up over KICK_RELEASE: nine and twenty of the show's sixtieths.
  const HOLD = Math.round(KICK_HOLD * 60), RELEASE = Math.round(KICK_RELEASE * 60) + 1;
  const r = await page.evaluate(async ({ presses, kicks, HOLD, RELEASE }) => {
    const N = 192, DEF = 0.45;
    // The app's plate at the default Speed: its step and its glass (rides.mjs's app(), lift.mjs's APP_GLASS), on a flat dish as those are.
    const over = { thinGap: 1, gapThickness: DEF, dt: 0.003, advection: 0.45, gapSpring: 0.00048, turbDetail: 3, meanDensity: 0, maxCurrent: 0.75 / (0.003 * 0.45 * (N - 2)), currentDamp: 0.99 };
    const dyeA = async () => { const f = await lab.field('dye'); const a = new Float32Array(f.length / 4); for (let i = 0; i < a.length; i++) a[i] = f[i * 4 + 3]; return a; };
    // Forty pools, the same forty every run (rides.mjs's plate).
    const pools = () => {
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 40; k++) lab.dye(0.1 + 0.8 * rnd(), 0.1 + 0.8 * rnd(), 0.03 + 0.05 * rnd(), [rnd(), rnd(), rnd()], 0.5 + rnd());
      lab.flush();
    };
    // A ring of colour `R0` cells from the middle, and how far out it sits (rides.mjs's ring).
    const ringAt = (R0) => () => {
      for (let a = 0; a < 64; a++) { const t = a / 64 * 2 * Math.PI; lab.dye(0.5 + Math.cos(t) * R0 / N, 0.5 + Math.sin(t) * R0 / N, 2.5 / N, [1, 0, 0], 1); }
      lab.flush();
    };
    const ring = async () => {
      const f = await lab.field('dye'); let s = 0, w = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = f[(i + j * N) * 4 + 3]; if (a < 0.05) continue; s += a * Math.hypot(i + 0.5 - 96, j + 0.5 - 96); w += a; }
      return s / w;
    };
    /*
      One kick, as the app lays it on a thin gap where the kick is the glass
      (sim/kickLay.ts's middle branch, classichand.mjs's 'glass'): the clock
      glass pressed once over the discs, then stepped with the plate, each
      step's change of gap laid before the solver's step as liftStep lays
      it. The glass is down after HOLD steps and back after RELEASE more.
      `radii` null is the same calls with no glass pressed, so the two
      plates differ by the press and nothing else. `read` is called before
      the press, when the glass is down and when it is back.

      This pressed the discs through the shader's stamp (lab.squish, held
      against the spring, given back linearly) when it was first written,
      which is the kick as it was before PLAN 38w-28 and is now only the old
      plate's; the check's review caught it, and the numbers below are the
      glass's.
    */
    const kick = async (lay, radii, amount, read) => {
      await lab.create(N, N); lay();
      await lab.step(2, over);
      const seen = [await read()];
      if (radii) lab.glassPress(0.5, 0.5, amount, radii);
      const step = async () => { lab.glassStep(1 / 60, over.gapSpring); lab.flush(over.dt); await lab.step(1, over, true); };
      for (let k = 0; k < HOLD; k++) await step();
      seen.push(await read());
      for (let k = 0; k < RELEASE; k++) await step();
      seen.push(await read());
      return { seen, glass: lab.glassState() };
    };
    const res = { moved: {}, rings: {}, glass: {} };
    const still = (await kick(pools, null, 0, dyeA)).seen;
    let tot = 0; for (const x of still[0]) tot += x;
    // How much of the picture changed against the plate left alone: before the press (nothing), with the glass down, and with it back.
    const changed = (seen) => seen.map((sn, i) => { let d = 0; for (let k = 0; k < sn.length; k++) d += Math.abs(sn[k] - still[i][k]); return d / tot; });
    // The floor: the plate left alone a second time, against the first.
    res.floor = changed((await kick(pools, null, 0, dyeA)).seen);
    for (const depth of ['def', 'full']) {
      res.moved[depth] = [];
      for (const p of presses) {
        const k = await kick(pools, p.radii, kicks[depth], dyeA); const c = changed(k.seen);
        res.moved[depth].push({ before: c[0], held: c[1], left: c[2] });
        res.glass[`${depth} ${p.name}`] = k.glass;
      }
    }
    // The ring three eighths of the way out to the press's edge: 36 cells at Far, 18 at Middle, 9 at Close.
    for (const p of presses) {
      const R0 = 36 * p.share;
      const { seen } = await kick(ringAt(R0), p.radii, kicks.full, ring);
      res.rings[p.name] = { R0, r0: seen[0], out: seen[1] - seen[0], back: seen[2] - seen[0] };
    }
    return res;
  }, { presses, kicks, HOLD, RELEASE });
  /*
    What the glass itself says it did (lib/glassPress.ts's own count): one
    kick pressed each time, as deep at every step, and the gap it closed and
    gave back summed over the plate a quarter each step nearer, the press's
    area. This is the line that says "narrower, not shallower" of the press
    itself and not of the picture: a rule that also pressed less deep would
    fail the first half, one that kept the width the second. The lab lays
    the discs unrounded where the app's plate rounds them (Close's middle
    disc is 16.5 cells here, 17 there), which is the 1.6% Close sits over a
    sixteenth; 5% is the band.
  */
  for (const depth of ['def', 'full']) {
    const g = STEPS.map(([name]) => r.glass[`${depth} ${name}`]);
    const closed = g.map((x) => x?.closed ?? NaN), deep = g.map((x) => x?.deepest ?? NaN);
    check(`the glass at ${depth === 'def' ? 'the default Squeeze' : 'full Squeeze'} goes as deep at every step and closes a quarter of the gap each step nearer: one kick each, the depth within 1%, the gap closed within 5% of 1/4 and 1/16`,
      g.every((x) => x && x.kicks === 1 && x.live === false) && deep[0] > 0 && closed[0] > 0
        && Math.abs(deep[1] / deep[0] - 1) < 0.01 && Math.abs(deep[2] / deep[0] - 1) < 0.01
        && Math.abs(closed[1] / closed[0] / 0.25 - 1) < 0.05 && Math.abs(closed[2] / closed[0] / 0.0625 - 1) < 0.05,
      `deepest ${deep.map((x) => Number(x).toFixed(4)).join(', ')}; closed ${closed.map((x) => Number(x).toFixed(3)).join(', ')} (${(closed[1] / closed[0]).toFixed(3)}, ${(closed[2] / closed[0]).toFixed(4)} of Far's); kicks ${g.map((x) => x?.kicks).join('/')}, still pressing ${g.map((x) => x?.live).join('/')}`);
  }

  // 4.
  /*
    The floor. "Changed" is the pressed plate against the plate left alone,
    cell by cell, so it is only a measure if two plates left alone read the
    same: the same pools laid twice and stepped the same thirty-two steps
    differ by nothing, or by the solver's rounding. Under a thousandth of
    the picture is the bar, a hundredth of the least press read below.
  */
  check('the plate left alone twice reads the same picture, so what a press changes is the press: under 0.001 of the picture at each reading',
    r.floor.every((x) => x < 0.001), r.floor.map((x) => x.toExponential(1)).join(', '));
  for (const [depth, label] of [['def', 'the default Squeeze'], ['full', 'full Squeeze']]) {
    const [far, mid, near] = r.moved[depth];
    const said = `Far ${far.held.toFixed(3)} of the picture with the glass down (${far.left.toFixed(3)} left when it is back), Middle ${mid.held.toFixed(3)} (${mid.left.toFixed(3)}), Close ${near.held.toFixed(3)} (${near.left.toFixed(3)})`;
    /*
      Far is the whole glass as the app presses it today, and has to have
      changed the picture or the lines after it compare nothing: 0.379 of
      the picture at the default Squeeze and 0.673 at full on the day this
      was written (0.481 and 1.038 through the old plate's stamped discs,
      which is what this read before its review). The bar is two thirds of
      each.
    */
    const landed = depth === 'def' ? 0.25 : 0.45;
    check(`at ${label}, the whole glass kicked at Far changes over ${landed} of the picture, as it does today`,
      far.held > landed, said);
    /*
      Each step nearer, the press covers a quarter of the glass it did.
      The picture's change does not fall quite that fast, because the film
      it pushes out still crosses the pools round the press: 0.36 and 0.37
      of Far's at Middle (default, full), 0.30 of Middle's at Close at both.
      Under half each step is the claim; over a tenth says the press is
      still a press, since a step that pressed nothing would also be
      "less".
    */
    check(`and each step nearer changes under half as much of it, and still over a tenth: the press is narrower, not gone`,
      mid.held < 0.5 * far.held && near.held < 0.5 * mid.held && mid.held > 0.1 * far.held && near.held > 0.1 * mid.held,
      `Middle ${(mid.held / far.held).toFixed(2)} of Far, Close ${(near.held / mid.held).toFixed(2)} of Middle`);
    /*
      And the glass back up, the picture is mostly back: the press was a
      press and its release, not a stir. Under a quarter of what it changed
      while down is left at every step (0.06 to 0.09 measured), and less
      the nearer the step.
    */
    check(`and with the glass back up under a quarter of that change is left at every step, less the nearer`,
      [far, mid, near].every((o) => o.left < 0.25 * o.held) && mid.left < far.left && near.left < mid.left,
      [far, mid, near].map((o) => `${(o.left / o.held).toFixed(2)}`).join(', '));
  }
  // 5.
  {
    const { Far, Middle, Close } = r.rings;
    /*
      Under a press the film's liquid leaves at u(R) = R·ḣ/2h: twice as far
      out, twice as fast. So a press half as wide and as deep pushes a ring
      at the same place in it half as far, in cells, which from half the
      distance is the same angle at the eye. Measured 6.59 cells at Far,
      3.29 at Middle (0.500) and 1.67 at Close (0.253); the band is a tenth
      of the share either way. A rule that pressed shallower as well, or
      scaled the width by anything but the seat's distance, lands outside
      it. And Far's ring has to have gone out at all: over 4.4 cells, two
      thirds of what it went.
    */
    const m = Middle.out / Far.out, c = Close.out / Far.out;
    check('a ring at the same place in the press travels the share of Far\'s cells, the same angle at the nearest seat: half at Middle, a quarter at Close, each within a tenth',
      Far.out > 4.4 && Math.abs(m - 0.5) < 0.05 && Math.abs(c - 0.25) < 0.025,
      `Far ${Far.out.toFixed(2)} cells from ${Far.R0}, Middle ${Middle.out.toFixed(2)} from ${Middle.R0} (${m.toFixed(3)}), Close ${Close.out.toFixed(2)} from ${Close.R0} (${c.toFixed(3)})`);
    check('and let go, each ring comes most of the way back, as Far\'s does',
      [Far, Middle, Close].every((o) => o.back < 0.3 * o.out && o.back > -0.3 * o.out),
      [Far, Middle, Close].map((o) => `${o.back.toFixed(2)} of ${o.out.toFixed(2)} cells left`).join(', '));
  }
} finally {
  await close();
}
check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 2).join(' | '));

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ok`);
process.exit(failed.length ? 1 : 0);
