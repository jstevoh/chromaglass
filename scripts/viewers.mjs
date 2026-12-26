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
 *   6. The follow-ups (PLAN 59-57b, 59-57c), in node: the hand's Press
 *      (sim's handPress, the app's own function), a press sent from a
 *      phone or the assistant and a flick (the engine's own lines, cut from
 *      the source and run), Plate Rock's swing (lib's rockSwing), a tilt
 *      the player holds (lib's tipPlate, PLAN 59-57g) and the frame's asks
 *      for the share, each at the three steps, each with Far to the bit and
 *      a control that fails. The stills' own copy of those lines
 *      (lookstills-entry.ts, 59-57i) is asked the same.
 *   7. And those in the lab, on the same forty pools: the hand's palm and
 *      the bass's hand close the share squared of Far's gap at Far's
 *      depth, read back from the solver's gap, and change under half as
 *      much of the picture each step nearer; one Plate Rock changes more of
 *      the picture at Far than the kick does (so it takes the kick's rule),
 *      and the colour slides the share of Far's distance. A Tilt knob held at
 *      its end does the same, more slowly, so it is held to the same. The
 *      lab lays what the app's own functions return at each share
 *      (handPress's bowls, rockSwing's swing, tipPlate's slope) and, for the
 *      bass, the cord's palm times the share as stepMusic's line does; it
 *      does not run the engine's frame.
 *      That the frame hands each the share is item 6's source lines, so the
 *      two are read together: 6 says the share arrives, 7 what it does.
 *
 * And any GPU validation error fails the run: a pass that never ran would
 * read as a picture that did not change.
 */
import { readFileSync } from 'node:fs';
import { build, transform } from 'esbuild';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const out = 'node_modules/.cache/viewers-lib.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/viewers.ts'; export { kickPress, kickDepth, KICK_RADII, KICK_HOLD, KICK_RELEASE } from './src/lib/squish.ts'; export { frameSway, roomSway, restingHand, kickRock, stepRock, rockSwing, rockPast, plateSin, CUR_ROCK, HOLD_TILT } from './src/lib/plateRock.ts'; export { makeHandTilt, stepHandTilt, tipPlate, REST_X, REST_Y } from './src/lib/handTilt.ts'; export { handPress, PALM_RADII } from './src/sim/pressLay.ts'; export { PRESS_DEPTH } from './src/lib/areaCords.ts'; export { thicknessViscosity, AutoSpin, dishFollow, SPIN_RATE, SPIN_TEMPO } from './src/lib/turntable.ts'; export { RIG_KEYS, targetLook } from './src/lib/lookFade.ts'; export { LEARNABLE_SETTINGS, soundMappable } from './src/lib/midi.ts'; export { DRIFTABLE } from './src/lib/drift.ts'; export { DEFAULT_SETTINGS } from './src/types.ts';",
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const { VIEWERS_FAR, VIEWERS_MIDDLE, VIEWERS_CLOSE, VIEWERS_REACH, viewerShare, viewerAngle, viewerReadout, softenPress, roomSway,
  kickPress, kickDepth, KICK_RADII, KICK_HOLD, KICK_RELEASE, frameSway, thicknessViscosity, AutoSpin, dishFollow, SPIN_RATE, SPIN_TEMPO,
  RIG_KEYS, targetLook, LEARNABLE_SETTINGS, soundMappable, DRIFTABLE, DEFAULT_SETTINGS,
  restingHand, kickRock, stepRock, rockSwing, rockPast, plateSin, CUR_ROCK, HOLD_TILT, makeHandTilt, stepHandTilt, tipPlate, REST_X, REST_Y, handPress, PALM_RADII, PRESS_DEPTH } = await import(`../${out}`);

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

// ── 6. The hand, the flick, the rock and the bass ───────────────────
/*
  The four the first Closest Viewers left as they were (PLAN 59-57b, 59-57c),
  each run here from the app's own code and not from a copy of its numbers.

  The hand's Press is `handPress` (sim/pressLay.ts), called on a stand-in
  plate that writes down what it was asked. The press a phone, a pad or a
  cue sends and the flick are bodies inside larger functions (engine/
  gesture.ts, engine/inbox.ts), so they are cut from the source by the lines
  that open and close them, compiled, and run with the names they use handed
  in: a body that stops asking the room, or asks it of another key, lays
  Far's palm at Close and the line says so. Each has a control, the same
  body told that every room is Far, which has to fail the same test.

  Plate Rock is `rockSwing` (lib/plateRock.ts). What the room scales is the
  sine of the tilt, because the film slides down a tipped dish at a speed
  that goes as the sine: so the swing at Middle is exactly half of Far's and
  at Close a quarter, in the same direction, at every dial, and past the
  cap (70°) it is the capped sine that is shared out (28° and 13.6°), not
  half and a quarter of the angle (35° would slide 0.61 as fast, not 0.5).

  The last three lines hold the frame loop to asking: `handPress`,
  `rockSwing` and `pressBass` are each called once in the frame, with the
  room's share, read on the source with its comments taken out (this file
  quotes the old lines), and each with the line as it was as the control.
*/
const bareSrc = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const cut = (text, from, to) => { const a = text.indexOf(from), b = a < 0 ? -1 : text.indexOf(to, a + from.length); return b < 0 ? null : text.slice(a + from.length, b); };
const made = async (text) => { const { code } = await transform(text, { loader: 'ts' }); return new Function(`return ${code.trim().replace(/;$/, '')}`)(); };
const near = (a, b) => Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b));
const SHARES = STEPS.map(([, v]) => viewerShare(v));
// A plate standing in for the one a press is laid on: it keeps each bowl's radius and amount, and the old plate's carry.
const plateSaid = () => { const laid = [], carried = []; return { laid, carried, applySquish: (_x, _y, r, a) => { laid.push([r, a]); }, squeezeOut: (_x, _y, r, a) => { carried.push([r, a]); } }; };
// The hand's Press for one sixtieth at Amount 1, as stepHands calls it (GRID_SCALE 1.5); `share` left out is the call every other check makes.
const palmOf = (share) => { const p = plateSaid(); if (share === undefined) handPress(p, 64, 64, 1, 0, 1 / 60, 1.5); else handPress(p, 64, 64, 1, 0, 1 / 60, 1.5, share); return p; };
{
  const far = palmOf(undefined), one = palmOf(1), at = SHARES.map((sh) => palmOf(sh));
  const pa = far.laid[0]?.[1];
  // What the hand closed of the gap in one sixtieth at Amount 1 before it took a share (main's handPress, run beside this tree): a palm the share made narrower and also harder, or softer, is not the palm it was.
  const PALM_RATE_WAS = 0.004;
  const fits = (p, sh) => p.laid.length === 3 && p.carried.length === 1 && p.laid.every(([r, a], i) => near(r, PALM_RADII[i] * sh) && a === pa)
    && near(p.carried[0][0], PALM_RADII[0] * sh * 1.5) && p.carried[0][1] === pa;
  check("the hand's Press lays its palm at the room's share of its width and at the same rate: 30, 18 and 8 cells with no share and at Far, to the bit, half at Middle, a quarter at Close; Far's palm is not Close's",
    pa === PALM_RATE_WAS && JSON.stringify(far.laid) === JSON.stringify(one.laid) && JSON.stringify(far.laid.map(([r]) => r)) === '[30,18,8]' && far.carried[0][0] === 45
      && at.every((p, i) => fits(p, SHARES[i])) && !fits(at[0], SHARES[2]) && !fits(at[2], SHARES[0]),
    `${at.map((p, i) => `${STEPS[i][0]} ${p.laid.map(([r]) => r).join('/')} cells, the carry ${p.carried[0]?.[0]}`).join('; ')}; ${pa} of the gap a step at each`);

  const pressBody = cut(bareSrc('src/engine/gesture.ts'), "case 'press': {", "case 'finger': {");
  const sentPress = pressBody ? await made(`(function (af, x, y, amt, settingsRef, GRID_SCALE, viewerShare) { switch (0) { case 0: {${pressBody} } })`) : null;
  const sent = (v, amt, share = viewerShare) => { const p = plateSaid(); sentPress(p, 64, 64, amt, { current: v === undefined ? { fingering: 0 } : { fingering: 0, closestViewers: v } }, 1.5, share); return p; };
  const sentFits = (p, sh, amt) => p.laid.length === 3 && p.carried.length === 1
    && near(p.laid[0][0], (20 + 12 * amt) * sh) && near(p.laid[1][0], (12 + 6 * amt) * sh) && near(p.laid[2][0], 6 * sh)
    && p.laid.every(([, a]) => near(a, 0.002 + 0.004 * amt)) && near(p.carried[0][0], (20 + 12 * amt) * sh * 1.5);
  let okSent = !!sentPress, saidSent = 'the press was not found in engine/gesture.ts';
  if (sentPress) {
    for (const amt of [0, 0.5, 1]) okSent = okSent && STEPS.every(([, v], i) => sentFits(sent(v, amt), SHARES[i], amt)) && sentFits(sent(undefined, amt), 1, amt);
    const deaf = sent(VIEWERS_CLOSE, 1, () => 1);
    okSent = okSent && !sentFits(deaf, SHARES[2], 1) && sentFits(deaf, 1, 1);
    saidSent = `pressed full: ${STEPS.map(([name, v]) => `${name} ${sent(v, 1).laid.map(([r]) => r).join('/')}`).join('; ')} cells, ${sent(VIEWERS_CLOSE, 1).laid[0][1]} deep at each; told every room is Far, Close lays ${deaf.laid.map(([r]) => r).join('/')}`;
  }
  check("a press sent from a phone, a pad or a cue is the room's share as wide and as deep, at a light press, a middling one and a full one; with no room set it is Far's; the same lines told every room is Far lay Far's palm at Close",
    okSent, saidSent);

  const flickBody = cut(bareSrc('src/engine/inbox.ts'), 'const flickSpin = ', 'const take = ');
  const flickOf = flickBody ? await made(`(function (spinVelRef, settingsRef, viewerShare) { const flickSpin = ${flickBody} return flickSpin; })`) : null;
  // The dish's speed after `n` flicks on plate `layer` of two, from rest, at the default Spin Impulse.
  const flick = (v, layer, n = 1, share = viewerShare) => {
    const vel = { current: [0, 0] };
    const f = flickOf(vel, { current: v === undefined ? {} : { spinImpulse: 0.5, closestViewers: v } }, share);
    for (let i = 0; i < n; i++) f(layer);
    return vel.current;
  };
  // Six tenths of a turn a second at full strength, half of it at the default Spin Impulse (inbox.ts).
  const top = 2 * Math.PI * 0.6 * 0.5;
  let okFlick = !!flickOf, saidFlick = 'the flick was not found in engine/inbox.ts';
  if (flickOf) {
    const one = STEPS.map(([, v]) => flick(v, 0)[0]), two = STEPS.map(([, v]) => flick(v, 0, 2)[0]), back = STEPS.map(([, v]) => flick(v, 1));
    const deaf = flick(VIEWERS_CLOSE, 0, 1, () => 1)[0];
    okFlick = flick(undefined, 0)[0] === top && one[0] === top
      && SHARES.every((sh, i) => near(one[i], top * sh) && near(two[i], 2 * top * sh) && back[i][0] === 0 && near(back[i][1], -top * sh))
      && deaf === top && !near(deaf, top * SHARES[2]);
    saidFlick = `one flick ${one.map((x) => x.toFixed(3)).join('/')} rad/s, two ${two.map((x) => x.toFixed(3)).join('/')}, the back plate ${back.map((x) => x[1].toFixed(3)).join('/')}; told every room is Far, Close is thrown at ${deaf.toFixed(3)}`;
  }
  check("a flick throws the dish at the room's share of its speed: Far and no room set the number it was, to the bit, half at Middle, a quarter at Close; a second flick adds and the back plate turns the other way; told every room is Far, Close is thrown at Far's speed",
    okFlick, saidFlick);

  // Hands on the dish from a light lean to past the cap, at dials below, at and past real, with and without the sway between beats.
  const leans = [[{ x: 0.3, y: -0.2 }, 0.45, 0.4, -0.7], [{ x: 1.2, y: 0.4 }, 1, 0, 0], [{ x: -0.6, y: 0.9 }, 2, 0.2, 0.1], [{ x: 3, y: 4 }, 2, 0, 0]];
  const unit = HOLD_TILT * 10 + CUR_ROCK;
  const sine = (sw) => Math.hypot(sw[0], sw[1]) * unit;
  /*
    What rockSwing returned for these four leans before it took a share, to
    the last bit, from main's own lib/plateRock.ts built and run beside this
    tree. "Far is the show as it was" needs a number the new code did not
    make: a line that compared the swing with no share against the swing at
    Far would pass a rock whose angle, or whose sign, had changed for both
    (found by review: a tenth off the angle and both signs flipped each
    stayed green against that).
  */
  const ROCK_WAS = [[0.15653858534938425, -0.12774987999777337], [1.181652748523453, 0.39388424950781764], [-1.124022578389194, 1.7319123401711052], [2.3492315519647704, 3.1323087359530275]];
  const swings = leans.map(([rock, R, sx, sy], i) => ({ was: ROCK_WAS[i], none: rockSwing(rock, R, sx, sy), at: SHARES.map((sh) => rockSwing(rock, R, sx, sy, sh)) }));
  const capped = swings[3].at.map(sine), deg = (x) => (Math.asin(x) * 180 / Math.PI).toFixed(1);
  check("Plate Rock tips the dish to the room's share of its slope: with no share and at Far the swing it was, to the bit, exactly half at Middle and a quarter at Close, the same way, at every lean and dial; past the 70° cap it is the capped slope that is shared (28.0° and 13.6°), not the angle (35°)",
    swings.every((w) => Object.is(w.none[0], w.was[0]) && Object.is(w.none[1], w.was[1]) && Object.is(w.at[0][0], w.was[0]) && Object.is(w.at[0][1], w.was[1]) && Math.hypot(...w.none) > 0
      && w.at.every((sw, i) => sw[0] === w.none[0] * SHARES[i] && sw[1] === w.none[1] * SHARES[i]))
      && near(capped[0], Math.sin(70 * Math.PI / 180)) && near(capped[1], capped[0] / 2) && near(capped[2], capped[0] / 4)
      && Math.abs(capped[1] - Math.sin(35 * Math.PI / 180)) > 0.1,
    `sinθ ${swings.map((w) => w.at.map((sw) => sine(sw).toFixed(4)).join('/')).join('; ')}; past the cap ${capped.map(deg).join('°, ')}° (half the angle would be 35°, sinθ ${Math.sin(35 * Math.PI / 180).toFixed(4)})`);

  /*
    The hand's own tilt (59-57g): the phone tipped and laid to rest, the two
    Tilt knobs, and Evolve's hand on a resting dish, which are one vector by
    the time `tipPlate` joins it to the swing. TIPS_WAS is what the plate was
    given for these four before tipPlate took a share, to the last bit, from
    main's own lib/handTilt.ts: the hand stepped two seconds, then joined to
    the swing on a dish turned by `angle`. The last is past the corner two
    full knobs make, where the tip is held.

    The swing arrives already softened, so the share has to reach the hand's
    part alone. That is asked by subtraction: the plate tipped by the swing
    with no hand is taken from the plate tipped by both, and what is left is
    the hand's, which has to be the share of Far's. A tipPlate that scaled
    the whole sum would soften a rock twice and leave a remainder that is
    still the share, so the swing's own part is asked about as well: with no
    hand on the dish the six numbers are the same in every seat.
  */
  const tips = [
    { phone: [0.8, -0.5], rest: [0, 0], knob: [0, 0], angle: 0, swing: [0, 0] },
    { phone: [0, 0], rest: [0, 0], knob: [1, 0.3], angle: 0.7, swing: [0.3, -0.2] },
    { phone: [0, 0], rest: [-0.3, 0.4], knob: [0, 0], angle: NaN, swing: [0, 0] },
    { phone: [1, 1], rest: [0.2, 0], knob: [1, 1], angle: 2.1, swing: [1.2, -0.5] },
  ];
  const TIPS_WAS = [
    [0.0036, -0.00225, 0.8800000000000001, -0.55, 0.8, -0.5],
    [0.007619356442848344, -0.005517099261723101, 1.8647451108904356, -1.356318347168496, 1.6037599928660247, -0.9182587304911736],
    [-0.0013499999999999999, 0.0018, -0.33, 0.44000000000000006, -0.3, 0.4],
    [-0.001602678957015618, -0.014420744381196244, -0.41481974524480125, -3.542480364018609, 0.566000239635877, -2.508229251218081],
  ];
  const tipped = ({ phone, rest, knob, angle, swing }, ...share) => {
    const h = makeHandTilt(), pl = { plateAngle: angle, tiltX: 0, tiltY: 0, rockX: 0, rockY: 0, extTiltX: 0, extTiltY: 0 };
    for (let k = 0; k < 120; k++) stepHandTilt(h, { x: phone[0], y: phone[1], at: 0 }, 0, knob[0], knob[1], 1 / 60);
    h[REST_X] = rest[0]; h[REST_Y] = rest[1];
    tipPlate(pl, h, swing[0], swing[1], ...share);
    return [pl.tiltX, pl.tiltY, pl.rockX, pl.rockY, pl.extTiltX, pl.extTiltY];
  };
  const bare = tips.map((t) => tipped({ ...t, phone: [0, 0], rest: [0, 0], knob: [0, 0] }));
  // `shareOf` finds the share a set of six was tipped at, from the hand's part of each of the six; null where they do not agree.
  const handShare = (got, i) => {
    const parts = got.map((x, k) => (x - bare[i][k]) / (TIPS_WAS[i][k] - bare[i][k]));
    return parts.every((x) => Math.abs(x - parts[4]) < 1e-9) ? parts[4] : null;
  };
  const tipAt = SHARES.map((sh) => tips.map((t) => tipped(t, sh)));
  const tipShares = tipAt.map((row) => row.map((got, i) => handShare(got, i)));
  const same6 = (a, b) => a.every((x, k) => Object.is(x, b[k]));
  // The fault this could hide: the whole sum scaled, the swing with it.
  const twice = tips.map((t, i) => handShare(TIPS_WAS[i].map((x) => x * SHARES[1]), i));
  check("a held tilt, the phone's or the Tilt knobs', tips the plate to the room's share of its slope: with no share and at Far the six numbers it was, to the bit, half at Middle and a quarter at Close in the slope, the slide and the slosh alike, and past two full knobs it is the held slope that is shared",
    tips.every((t, i) => same6(tipped(t), TIPS_WAS[i]) && same6(tipAt[0][i], TIPS_WAS[i]))
      && tipShares.every((row, k) => row.every((x) => x !== null && Math.abs(x - SHARES[k]) < 1e-9)),
    `share reaching the plate ${tipShares.map((row) => row.map((x) => (x === null ? 'uneven' : x.toFixed(3))).join('/')).join('; ')}`);
  check("and the swing it is joined to is not softened a second time: with no hand on the dish the plate is given the same six numbers in every seat, and a tilt that scaled the sum of the two fails the line above",
    tips.every((t, i) => SHARES.every((sh) => same6(tipped({ ...t, phone: [0, 0], rest: [0, 0], knob: [0, 0] }, sh).map((x) => x + 0), bare[i].map((x) => x + 0))))
      && bare[1][2] !== 0 && twice[1] !== SHARES[1] && twice[3] !== SHARES[1],
    `the swing alone ${bare.map((b) => b[2].toFixed(3)).join('/')}; the sum scaled reads ${twice.map((x) => (x === null ? 'uneven' : x.toFixed(3))).join('/')}`);

  const count = (text, re) => (text.match(re) ?? []).length;
  const hands = bareSrc('src/engine/frame/stepHands.ts'), dish = bareSrc('src/engine/frame/stepDish.ts'), music = bareSrc('src/engine/frame/stepMusic.ts');
  const asksHand = (text) => /handPress\(af, x, y, k, currentSettings\.fingering \?\? 0, simStepS, GRID_SCALE, viewerShare\(currentSettings\.closestViewers\)\);/.test(text);
  check("the frame's one held Press hands the room's share to the hand's lay; the line as it was does not",
    asksHand(hands) && count(hands, /\bhandPress\(/g) === 1 && !asksHand('handPress(af, x, y, k, currentSettings.fingering ?? 0, simStepS, GRID_SCALE);'),
    `${count(hands, /\bhandPress\(/g)} call in frame/stepHands.ts`);
  const asksRock = (text) => /rockSwing\(rock, R, \.\.\.swayAt\(noise2D, time\), viewerShare\(currentSettings\.closestViewers\)\)/.test(text);
  // And what the swing is handed on as: the same two numbers to the plate's tilt and to the plate's own record, with nothing done to them between (a share divided back out at the hand-off would pass the line above).
  const tipsShared = (text) => /const \[swingX, swingY\] = rockSwing\(/.test(text) && /tipPlate\(fluid, hand, swingX, swingY, viewerShare\(currentSettings\.closestViewers\)\); fluid\.rockGain = rockPast\(R\); fluid\.swingX = swingX; fluid\.swingY = swingY;/.test(text);
  check("the frame's one Plate Rock swing takes the room's share and hands it to the plate as it is, with the share the hand's tilt is due; the lines as they were do not, nor one that divides the share back out",
    asksRock(dish) && count(dish, /\brockSwing\(/g) === 1 && !asksRock('const [swingX, swingY] = rockSwing(rock, R, ...swayAt(noise2D, time));')
      && tipsShared(dish) && count(dish, /\btipPlate\(/g) === 1 && !tipsShared('const [swingX, swingY] = rockSwing(); tipPlate(fluid, hand, swingX / room, swingY / room, viewerShare(currentSettings.closestViewers)); fluid.rockGain = rockPast(R); fluid.swingX = swingX; fluid.swingY = swingY;')
      && !tipsShared('const [swingX, swingY] = rockSwing(); tipPlate(fluid, hand, swingX, swingY); fluid.rockGain = rockPast(R); fluid.swingX = swingX; fluid.swingY = swingY;'),
    `${count(dish, /\brockSwing\(/g)} call in frame/stepDish.ts, ${count(dish, /\btipPlate\(/g)} hand-off to the plate`);
  const asksBass = (text) => /const room = viewerShare\(currentSettings\.closestViewers\);/.test(text)
    && /pl\.pressBass\(p \? p\.x : 0, p \? p\.y : 0, p \? p\.r \* room : 1, p \? p\.depth : 0\);/.test(text)
    && /pl\.pressBasses\(list, room\);/.test(text);
  check("the frame's one Bass Press is handed its radius at the room's share and its depth as it was; the line as it was does not",
    asksBass(music) && count(music, /\bpressBass\(/g) === 1 && !asksBass('pl.pressBass(p ? p.x : 0, p ? p.y : 0, p ? p.r : 1, p ? p.depth : 0);'),
    `${count(music, /\bpressBass\(/g)} call in frame/stepMusic.ts`);
  /*
    `npm run lookstills` photographs a look on its own copy of the frame's
    lines (scripts/lookstills-entry.ts), and a copy that leaves the room out
    prints Far's picture whatever the look asks for (59-57i). So the copy is
    held to the same four hand-offs as the frame, and each one as it was
    before is the control.
  */
  const stills = bareSrc('scripts/lookstills-entry.ts');
  const copied = {
    'Bass Press': [/fluid\.pressBass\([^;]*bassPressAt \? bassPressAt\.r \* room : 1,/, 'fluid.pressBass(bassPressAt ? bassPressAt.x : 0, bassPressAt ? bassPressAt.y : 0, bassPressAt ? bassPressAt.r : 1, 0);'],
    'Plate Rock': [/rockSwing\(rock, R, \.\.\.swayAt\(noise2D, simTime\), room\)/, 'rockSwing(rock, R, ...swayAt(noise2D, simTime));'],
    'the held tilt': [/tipPlate\(fluid, hand, swingX, swingY, room\)/, 'tipPlate(fluid, hand, swingX, swingY);'],
    'the lamp\'s sway': [/lampRock\(rock, picSettings\.plateRock, roomSway\(picSettings\)\)/, 'lampRock(rock, picSettings.plateRock, picSettings.frameSway)'],
  };
  const heard = Object.entries(copied).map(([name, [re, was]]) => [name, re.test(stills), re.test(was)]);
  check("a still is taken from the room the look asks for: lookstills hands the share to its Bass Press, its Plate Rock, its held tilt and the lamp's sway, and each of the four lines as it was does not",
    heard.every(([, now, then]) => now && !then) && /const room = viewerShare\(stepSettings\.closestViewers\);/.test(stills),
    heard.map(([name, now]) => `${name} ${now ? 'shared' : 'Far\'s'}`).join(', '));
  /*
    The lines above say the share reaches the tilt. These say nothing else
    does: a knob softened before the hand takes it, a plate's tilt scaled
    after the hand-off, a second bare tip after the shared one, or a swing
    cut again on its way to the slosh would each leave a seat at the wrong
    slope with every line above still green. So the frame's and the still's
    tilt are read whole, from the swing to the last thing written on the
    plate, and nothing else in either file may write those numbers. Each of
    the faults is put in as a control.
  */
  const flat = (text) => text.replace(/\s+/g, ' ');
  const WRITES = /\.(?:tilt|rock|extTilt|swing)[XY]\s*(?:[-+*/]|\*\*)?=(?!=)/g;
  const tiltWhole = (text, block) => flat(text).includes(block) && count(text, WRITES) === 2
    && ['rockSwing', 'stepHandTilt', 'tipPlate'].every((fn) => count(text, new RegExp(`\\b${fn}\\(`, 'g')) === 1);
  const FRAME_TILT = 'const [swingX, swingY] = rockSwing(rock, R, ...swayAt(noise2D, time), viewerShare(currentSettings.closestViewers)); const hand = handTiltRef.current; stepHandTilt(hand, externalTiltRef.current, showNow() * 0.001, currentSettings.plateTiltX, currentSettings.plateTiltY, simStepS); for (const fluid of fluidsRef.current) { tipPlate(fluid, hand, swingX, swingY, viewerShare(currentSettings.closestViewers)); fluid.rockGain = rockPast(R); fluid.swingX = swingX; fluid.swingY = swingY; }';
  const STILL_TILT = 'const [swingX, swingY] = rockSwing(rock, R, ...swayAt(noise2D, simTime), room); stepHandTilt(hand, { x: 0, y: 0, at: -10 }, simTime, stepSettings.plateTiltX, stepSettings.plateTiltY, dt); tipPlate(fluid, hand, swingX, swingY, room); fluid.rockGain = rockPast(R); fluid.swingX = swingX; fluid.swingY = swingY;';
  const slosh = (text) => /stepPlateSlosh\(this\.gpu, this\.thinGap, settings\.slosh \?\? 0, roomSway\(settings\), this\.extTiltX, this\.extTiltY, this\.swingX, this\.swingY, this\.dishSpin,/.test(flat(text));
  const solver = bareSrc('src/sim/fluidSimulation.ts');
  // [what is wrong, the file it is put in, its block, the words changed, what they are changed to]
  const faults = [
    ['the knob softened before the hand takes it', dish, FRAME_TILT, 'currentSettings.plateTiltX,', 'currentSettings.plateTiltX * room,'],
    ['the plate\'s rock cut after the hand-off', dish, FRAME_TILT, 'const lead = fluidsRef.current[0];', 'const lead = fluidsRef.current[0]; lead.rockX *= room;'],
    ['a still tipped a second time, bare', stills, STILL_TILT, 'fluid.rockGain = rockPast(R);', 'fluid.rockGain = rockPast(R); tipPlate(fluid, hand, swingX, swingY);'],
    ['a still\'s slosh handed the swing cut twice', stills, STILL_TILT, 'fluid.swingX = swingX;', 'fluid.swingX = swingX * room;'],
    ['a still\'s knob softened twice', stills, STILL_TILT, 'stepSettings.plateTiltX,', 'stepSettings.plateTiltX * room,'],
  ].map(([what, text, block, from, to]) => [what, text.includes(from) && !tiltWhole(text.replace(from, () => to), block)]);
  faults.push(['the slosh handed the phone\'s tilt cut again', slosh(solver) && !slosh(solver.replace('roomSway(settings), this.extTiltX,', 'roomSway(settings), this.extTiltX * share,'))]);
  check("and the share is taken once: the knobs reach the hand as they are set, the plate's tilt, rock, slosh and swing are written nowhere else in the frame or the still, and the slosh is handed them as they stand; each of six ways to soften one twice, or not at all, fails",
    tiltWhole(dish, FRAME_TILT) && tiltWhole(stills, STILL_TILT) && slosh(solver) && faults.every(([, caught]) => caught),
    `frame ${tiltWhole(dish, FRAME_TILT) ? 'whole' : 'changed'}, still ${tiltWhole(stills, STILL_TILT) ? 'whole' : 'changed'}, slosh ${slosh(solver) ? 'bare' : 'changed'}; ${faults.map(([what, c]) => `${what} ${c ? 'caught' : 'MISSED'}`).join(', ')}`);
}
/*
  One Plate Rock kick as the app's hand makes it (rides.mjs's tilts): a kick
  at a bass of 0.8 on the first step, the hand stepped at the show's sixty a
  second for the two beats a kick takes (lean, dwell, fall, and the counter
  lean), at the dial's 1, and the tilt the plate is handed each step (the
  swing × CUR_ROCK, lib/plateRock.ts `plateSin` with no hold).
*/
const ROCK_STEPS = 60;
const rockTilts = (share) => {
  const rock = restingHand(), tilt = [];
  for (let k = 0; k < ROCK_STEPS; k++) {
    if (k === 0) kickRock(rock, 0.8, 1);
    stepRock(rock, 1 / 60);
    const [sx, sy] = rockSwing(rock, 1, 0, 0, share);
    tilt.push([sx * CUR_ROCK, sy * CUR_ROCK]);
  }
  return tilt;
};

/*
  A Tilt knob turned to its end and held (59-57g), through the hand's own
  spring and the plate's own hand-off: the slope the solver is given each
  step (`plateSin`, the hold and the slide's part together, as
  gpu/fluid/frame.ts hands it on) for the same second as the rock's.
*/
const heldTilts = (share) => {
  const h = makeHandTilt(), pl = { plateAngle: 0, tiltX: 0, tiltY: 0, rockX: 0, rockY: 0, extTiltX: 0, extTiltY: 0 }, tilt = [];
  for (let k = 0; k < ROCK_STEPS; k++) {
    stepHandTilt(h, { x: 0, y: 0, at: 0 }, 0, 1, 0.3, 1 / 60);
    tipPlate(pl, h, 0, 0, share);
    tilt.push([plateSin(pl.tiltX, pl.rockX), plateSin(pl.tiltY, pl.rockY)]);
  }
  return tilt;
};

// ── 4, 5 and 7. In the lab ──────────────────────────────────────────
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
  // 7's hands: the palm's bowls a step at each room (cells of the 128 grid), one rock's tilts and the dial's gain, and a Bass Press cord's palm.
  const hand = SHARES.map((sh) => palmOf(sh).laid);
  const rocks = { tilts: SHARES.map((sh) => rockTilts(sh)), gain: rockPast(1), held: SHARES.map((sh) => heldTilts(sh)), heldGain: rockPast(0) };
  // A quarter of the plate in radius, pressed to half the cord's depth (lib/areaCords.ts: PRESS_DEPTH × the cord's 0.5), in cells of the lab's 192.
  const bass = { r: 48, depth: PRESS_DEPTH * 0.5 };
  const r = await page.evaluate(async ({ presses, kicks, HOLD, RELEASE, hand, rocks, bass }) => {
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
    /*
      `palm` (7) is a hand on the same clock in place of the glass: `down`
      is called before each of the HOLD steps, as the frame loop lays a held
      press before the solver's step, and `up` once when it lets go. With a
      palm the gap is read too, at rest, held and back, and what the palm
      closed is counted from the gap itself: the sum over the plate of how
      far each cell came down, and the deepest cell.
    */
    const gapNow = async () => { const q = await lab.squeeze(); return q ? q.gap : null; };
    const shut = (rest, now) => {
      if (!rest || !now) return { closed: NaN, deepest: NaN };
      let closed = 0, deepest = 0;
      for (let i = 0; i < rest.length; i++) { const d = rest[i] - now[i]; if (d > 0) closed += d; if (d > deepest) deepest = d; }
      return { closed, deepest };
    };
    const kick = async (lay, radii, amount, read, palm = null) => {
      await lab.create(N, N); lay();
      if (palm) lab.gridLayReset(false);
      await lab.step(2, over);
      const seen = [await read()];
      const rest = palm ? await gapNow() : null;
      if (radii) lab.glassPress(0.5, 0.5, amount, radii);
      const step = async () => { lab.glassStep(1 / 60, over.gapSpring); lab.flush(over.dt); await lab.step(1, over, true); };
      for (let k = 0; k < HOLD; k++) { if (palm) palm.down(); await step(); }
      seen.push(await read());
      const held = palm ? shut(rest, await gapNow()) : null;
      for (let k = 0; k < RELEASE; k++) { if (palm?.up && k === 0) palm.up(); await step(); }
      seen.push(await read());
      return { seen, glass: lab.glassState(), held, back: palm ? shut(rest, await gapNow()) : null };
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
    // 7. The hand's Press, held for the kick's nine steps and let go: the bowls handPress laid in node, on the lab's plate as the app's plate lays them (× GRID_SCALE 1.5, sim's applySquish on a thin gap).
    res.hand = [];
    for (const lays of hand) {
      const k = await kick(pools, null, 0, dyeA, { down: () => { for (const [rad, a] of lays) lab.gridLay('press', N / 2, N / 2, rad * 1.5, a, true); } });
      const c = changed(k.seen);
      res.hand.push({ held: c[1], left: c[2], shut: k.held, back: k.back });
    }
    // 7. Bass Press: the bass's hand following one cord's palm for the nine steps and letting go (classicbeat.mjs's replay of the frame's pressBass).
    res.bass = [];
    for (const p of presses) {
      const k = await kick(pools, null, 0, dyeA, {
        down: () => { lab.gridLay('bass', N / 2, N / 2, bass.r * p.share, bass.depth, true, 0); },
        up: () => { lab.gridLay('bass', 0, 0, 1, 0, true, 0); },
      });
      const c = changed(k.seen);
      res.bass.push({ held: c[1], left: c[2], shut: k.held, back: k.back });
    }
    /*
      7. Plate Rock, as rides.mjs rocks its forty pools: the tilt moves only
      the colour heavier than the plate's mean, so the plate is told its
      mean (the kick's plates above are not: a press does not weigh the
      colour), the churn is off, and each step is handed that step's tilt
      and the dial's gain. Read after each beat, against the same plate
      stepped level, and a second level plate against the first is the
      floor. `travel` is how far the colour's centre of weight has gone from
      the level plate's, in cells.
    */
    const rock = async (tilt, gain = rocks.gain) => {
      await lab.create(N, N); pools();
      const a0 = await dyeA(); let mean = 0; for (const x of a0) mean += x; mean /= a0.length;
      const app = { ...over, meanDensity: mean, turbScale: 0, rockGain: gain };
      await lab.step(2, { ...app, rockX: 0, rockY: 0 });
      const seen = [];
      for (let k = 0; k < rocks.tilts[0].length; k++) {
        await lab.step(1, { ...app, rockX: tilt ? tilt[k][0] : 0, rockY: tilt ? tilt[k][1] : 0 });
        if (k % 30 === 29) seen.push(await dyeA());
      }
      return seen;
    };
    const centre = (a) => { let sx = 0, sy = 0, w = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = a[i + j * N]; sx += v * i; sy += v * j; w += v; } return [sx / w, sy / w]; };
    const level = await rock(null);
    const against = (seen) => seen.map((sn, i) => {
      let d = 0, t = 0; for (let k = 0; k < sn.length; k++) { d += Math.abs(sn[k] - level[i][k]); t += level[i][k]; }
      const c = centre(sn), c0 = centre(level[i]);
      return { changed: d / t, travel: Math.hypot(c[0] - c0[0], c[1] - c0[1]), dx: c[0] - c0[0], dy: c[1] - c0[1] };
    });
    res.rockFloor = against(await rock(null));
    res.rock = [];
    for (const tilt of rocks.tilts) res.rock.push(against(await rock(tilt)));
    // The knob held, on the same pools against the same level plate.
    res.tilt = [];
    for (const tilt of rocks.held) res.tilt.push(against(await rock(tilt, rocks.heldGain)));
    return res;
  }, { presses, kicks, HOLD, RELEASE, hand, rocks, bass });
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
  // 7.
  {
    const names = STEPS.map(([name]) => name);
    const half = (a) => a[1] < 0.5 * a[0] && a[2] < 0.5 * a[1] && a[1] > 0.1 * a[0] && a[2] > 0.1 * a[1];
    /*
      A palm is narrower by the share and no shallower when the gap it
      closed, summed over the plate, is the share squared of Far's (the
      palm's area) and its deepest cell is Far's. The sum is of the gap the
      solver holds, read back from the plate, not of the radii this script
      asked for: a lay that ignored its radius would close Far's gap at
      every step and fail the first half, one that pressed less hard to
      make up the difference would fail the second.
    */
    const narrower = (runs) => {
      const closed = runs.map((x) => x.shut.closed), deep = runs.map((x) => x.shut.deepest);
      const fits = (c, d) => c[0] > 0 && d[0] > 0
        && SHARES.every((sh, i) => Math.abs(c[i] / c[0] / (sh * sh) - 1) < 0.05 && Math.abs(d[i] / d[0] - 1) < 0.01);
      return {
        closed, deep,
        ok: fits(closed, deep),
        /*
          The control: a palm the share never reached. The whole test is
          run again on what was read with Far's run in every seat, and has
          to fail there. (It was first written as one ratio of Far's number
          to itself, which is 1 whatever was read, a plate of zeros
          included; review found it.)
        */
        control: !fits(closed.map(() => closed[0]), deep.map(() => deep[0])),
        said: `closed ${closed.map((x) => x.toFixed(3)).join(', ')} (${(closed[1] / closed[0]).toFixed(4)}, ${(closed[2] / closed[0]).toFixed(4)} of Far's), deepest ${deep.map((x) => x.toFixed(6)).join(', ')}`,
      };
    };
    /*
      The hand's Press (59-57b). The three bowls handPress laid in node at
      each share, on the lab's plate as the app's thin gap lays them, held
      for the kick's nine steps and lifted. Measured the day this was
      written: the gap closed 71.43, 17.86 and 4.46 (0.2500 and 0.0625 of
      Far's, the share squared to four places), the deepest cell 0.023659 at
      all three, and the picture changed 0.807, 0.259 and 0.081 while the
      hand was down. A hand's press is a bigger event than the beat's kick
      at Far (0.807 of the picture against 0.379): the palm is as wide as
      the whole glass and the hand holds it, which is why a near audience is
      given less of it.

      The hand's press is not given back when the hand lifts, as the kick's
      is (the palm's gap stays where the hand left it until the glass
      springs back on its own clock), so "left" here is most of "held":
      0.771, 0.246, 0.077. That is the tool as it is, at every step, and not
      this change's to alter; the line only asks that what stays is also
      smaller the nearer the seat.

      Is 0.771 a fault of its own (59-57j)? No. This replay stops laying the
      palm and leaves the glass only its own spring, which works against the
      film's suction and is about 24 s to half way back at the default look
      (38l, by design); the lab looks after a second. In the app with
      Fingering up the lifted hand opens the film itself, over 1.2 s
      (lib/squish.ts, PressLift), and `npm run lift` holds that. With
      Fingering at 0 the app has only the spring, as here.
    */
    {
      const n = narrower(r.hand), held = r.hand.map((x) => x.held), left = r.hand.map((x) => x.left);
      check('the hand\'s Press in the lab: the palm goes as deep at every step and closes the share squared of Far\'s gap (1/4, 1/16 within 5%, the depth within 1%), and Far\'s palm fed to Close\'s test fails it',
        n.ok && n.control, n.said);
      check('and the picture it changes while the hand is down is over a quarter of it at Far, under half as much each step nearer and still over a tenth, and so is what stays when the hand lifts',
        held[0] > 0.25 && half(held) && half(left),
        names.map((nm, i) => `${nm} ${held[i].toFixed(3)} held, ${left[i].toFixed(3)} left`).join('; '));
    }
    /*
      Bass Press (59-57c). The bass's hand follows one cord's palm, 48 cells
      wide at Far and as deep as a cord's loudest note at half Squeeze, for
      the nine steps, then is told the cord let go (the frame's pressBass
      with depth 0). Measured: closed 19.77, 4.94 and 1.24 (0.2500, 0.0625),
      deepest 0.007135 at all three, the picture 0.239, 0.071 and 0.022, and
      the gap wholly back once the cord lets go (0 closed), which the hand's
      press above is not: the bass's hand is a press and its release.
    */
    {
      const n = narrower(r.bass), held = r.bass.map((x) => x.held);
      const back = r.bass.map((x) => x.back.closed / x.shut.closed);
      check('Bass Press in the lab: the cord\'s palm goes as deep at every step and closes the share squared of Far\'s gap (1/4, 1/16 within 5%, the depth within 1%), and Far\'s palm fed to Close\'s test fails it',
        n.ok && n.control, n.said);
      check('and it changes over a tenth of the picture at Far, under half as much each step nearer and still over a tenth, and the gap is back within 1% of what it closed when the cord lets go',
        held[0] > 0.1 && half(held) && back.every((x) => x < 0.01),
        `${names.map((nm, i) => `${nm} ${held[i].toFixed(3)}`).join(', ')}; gap still closed ${back.map((x) => x.toFixed(4)).join(', ')} of the press`);
    }
    /*
      Plate Rock (59-57c). One kick at the dial's 1 (bass 0.8, the accent
      full), the swing rockSwing returns at each share handed to the plate
      step by step for one second, the forty pools read after half a second
      (the rock out) and after the whole (the rock back), against the same
      plate stepped level.

      What the plan asked: does a rock change the picture as a press does?
      It does, and more: 0.458 of the picture at Far where the whole glass
      kicked at the default Squeeze changes 0.379 in this same run. So the
      rock takes the press's rule. The line compares the two readings of
      this run and not a number written here; half the kick's is the bar
      for "like the press's", since a rock that changed a twentieth of what
      the kick does would not need softening.

      What the share scales is the slope, and the slide of a film down a
      slope is the slope's sine times the same mobility, so the colour's
      centre of weight goes the share of Far's distance: 3.54, 1.77 and
      0.89 cells measured, 0.499 and 0.2505 of Far's. That is the real
      quantity, and the bar is the share within a tenth. The picture's
      change falls more slowly than a press's (0.458, 0.247, 0.128: a slide
      of the whole picture changes it in proportion to the distance, where a
      press loses its area), so the bar there is under two thirds each step
      and not under half.
    */
    {
      const kickSeen = r.moved.def[0].held;
      const out = r.rock.map((x) => x[0]), home = r.rock.map((x) => x[1]);
      const travel = out.map((x) => x.travel), seen = out.map((x) => x.changed);
      check('the plate stepped level twice reads the same picture, so what a rock changes is the rock: under 0.001 at each reading',
        r.rockFloor.length === 2 && r.rockFloor.every((x) => x.changed < 0.001), r.rockFloor.map((x) => x.changed.toExponential(1)).join(', '));
      check('Plate Rock at Far changes over half as much of the picture as the whole glass kicked at the default Squeeze does: it reads like the press\'s, so it takes the press\'s rule',
        seen[0] > 0.5 * kickSeen && kickSeen > 0.25, `one rock ${seen[0].toFixed(3)} of the picture, the kick ${kickSeen.toFixed(3)}`);
      // The same test on a rock the share never reached (Far's slide in every seat) is the control: it has to fail.
      const slides = (t) => t[0] > 1 && SHARES.every((sh, i) => Math.abs(t[i] / t[0] - sh) < 0.1 * sh);
      check('and the colour slides the share of Far\'s distance, the slope\'s sine: over a cell at Far, half at Middle and a quarter at Close, each within a tenth, and Far\'s slide in every seat fails it',
        slides(travel) && !slides(travel.map(() => travel[0])),
        `${names.map((nm, i) => `${nm} ${travel[i].toFixed(2)} cells`).join(', ')} (${(travel[1] / travel[0]).toFixed(3)}, ${(travel[2] / travel[0]).toFixed(4)} of Far's)`);
      check('and the picture it changes is under two thirds as much each step nearer and still over a fifth: the rock is gentler, not gone; back level, less is left the nearer the seat',
        seen[1] < 0.667 * seen[0] && seen[2] < 0.667 * seen[1] && seen[1] > 0.2 * seen[0] && seen[2] > 0.2 * seen[1]
          && home[1].changed < home[0].changed && home[2].changed < home[1].changed,
        `${names.map((nm, i) => `${nm} ${seen[i].toFixed(3)} out, ${home[i].changed.toFixed(3)} back`).join('; ')}`);
    }
    /*
      The Tilt knob turned to its end and held (59-57g). The question was
      whether a slope the player holds is the picture moving as one, as a
      rock is, or something slower. Measured on 2026-12-25 before anything
      was softened: the colour's centre slid 1.16 cells in half a second and
      2.91 in one, and 0.154 then 0.362 of the picture had changed, where a
      whole-glass kick changes 0.379. It starts slower than a kick and keeps
      going, but it is the whole picture sliding one way, so it takes the
      same share. A thin film runs down a slope in proportion to the slope,
      so a half of the slope is a half of the slide: 0.58 and 0.29 cells at
      half a second, and 0.192 and 0.098 of the picture at one.
    */
    {
      const kickSeen = r.moved.def[0].held;
      const early = r.tilt.map((x) => x[0]), late = r.tilt.map((x) => x[1]);
      const travel = early.map((x) => x.travel), seen = late.map((x) => x.changed);
      check('a Tilt knob held at its end changes over half as much of the picture in a second as the whole glass kicked does: a slide of the whole plate, so it takes the same rule',
        seen[0] > 0.5 * kickSeen && kickSeen > 0.25, `the knob held ${early[0].changed.toFixed(3)} at half a second and ${seen[0].toFixed(3)} at one, the kick ${kickSeen.toFixed(3)}`);
      const slides = (t) => t[0] > 1 && SHARES.every((sh, i) => Math.abs(t[i] / t[0] - sh) < 0.1 * sh);
      check('and the colour slides the share of Far\'s distance under a held tilt: over a cell at Far in half a second, half at Middle and a quarter at Close, each within a tenth, and Far\'s slide in every seat fails it',
        slides(travel) && !slides(travel.map(() => travel[0])),
        `${names.map((nm, i) => `${nm} ${travel[i].toFixed(2)} cells, ${late[i].travel.toFixed(2)} at one second`).join('; ')} (${(travel[1] / travel[0]).toFixed(3)}, ${(travel[2] / travel[0]).toFixed(4)} of Far's)`);
      check('and the picture it changes is under two thirds as much each step nearer and still over a fifth: the tilt is gentler, not gone',
        seen[1] < 0.667 * seen[0] && seen[2] < 0.667 * seen[1] && seen[1] > 0.2 * seen[0] && seen[2] > 0.2 * seen[1],
        names.map((nm, i) => `${nm} ${early[i].changed.toFixed(3)} then ${seen[i].toFixed(3)}`).join('; '));
    }
  }
} finally {
  await close();
}
check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 2).join(' | '));

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ok`);
process.exit(failed.length ? 1 : 0);
