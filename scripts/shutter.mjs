/**
 * The camera's shutter over the moving plate (PLAN 52-9b): `npm run shutter`.
 *
 * A shutter open for T seconds adds up every picture the plate showed while it
 * was open. So the truth needs no model of the blur at all: draw the plate at
 * many instants inside the exposure with the shutter shut to nothing, add their
 * light, and the one frame drawn with the shutter open should be that sum. The
 * blur (gpu/wgsl/shutter.ts) never sees those pictures; it has one sharp frame
 * and the plate's speeds, so every sign, centre and unit it could have wrong
 * shows up here as a picture that does not match.
 *
 * It draws the app's own frame (`makeDraw`, the real plate and its display, the
 * real camera) over the lab's solver, small dots of dye on a black dish:
 *  (a) a turntable: against the sum, and against arithmetic. A dot r from the
 *      axis is drawn out over an angle of speed times time, its middle half
 *      that angle behind; half the time is half the arc; the dot on the axis
 *      does not change; no light is made or lost.
 *  (b) the camera panning and pushing in; (c) a kaleidoscope: its mirrors
 *      turning, its zoom moving, and mirrors and plate both turning.
 *  (d) the plate as a disc on a stage (Dish Spread), small and off the frame's
 *      middle, while it turns.
 *  (e) the liquid itself: the solver steps between instants and the exposure
 *      is over the dye it carried, once pushed all together and once pushed at
 *      one dot under a turned plate, where the speed is right only if it is
 *      looked up at the right place.
 *  (f) Off is off: the frame is byte for byte the frame before the shutter
 *      existed and neither the pass nor its second picture is built. A stopped
 *      show is sharp, a cut is not a streak.
 *  (g) The Physical lens adds linear light in half floats, and Metal's canvas
 *      keeps blue first: a disc of known light, in place of the plate, streaks to
 *      the length and the light it should on both.
 *
 * What the numbers are: `left` is how far the blurred frame is from the sum of
 * the instants, over how far the sharp frame is from it. 1 would be no blur at
 * all, 0 perfect.
 *
 * Two pages work side by side, one on what moves over the plate and one on the
 * dish on its stage and the liquid. Most of the time is the software adapter's all
 * the same: building the plate's display is over a minute, and each instant
 * drawn is a second. That is what an answer from the plate's own geometry costs.
 *
 * `SHUTTER_PICS=<dir>` writes sharp, blurred and summed frames as PPMs.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const W = 200, H = 136, FPS = 60;
/** Every look off but the dye and the lamp, so a dot is a dot; the two scenes that need more say so. */
const PLAIN = {
  layerCount: 1, lacing: 0, lumia: 0, boundaryContrast: 0, phaseAmount: 0, macroCells: 0, beads: 0, beadDrops: 0, lampWarmth: 0,
  twoProjectors: 0, phIndicator: 0, benDay: 0, thinFilm: 0, microDroplets: 0, dishVignette: 0, lampGround: 0, liesegang: 0,
  spectralOptics: 0, bzReaction: 0, filmPhysics: 0, cells: 0, granulation: 0, soapFilm: 0, glow: 0, faradayHz: 0, macroLacing: 0,
  foamOptics: 0, moireAmount: 0, polariser: 0, particles: 0, darkField: 0, uvLamp: 0, fireLamp: 0, inkWater: 0, edgeLamp: 0,
};
const FOLDS = 6, SPREAD = 0.6;
/** The plate's turn, rad/s, and how long the shutter is open, seconds. */
const TURN = 1.6, OPEN = 0.25;
/** The dots, as distance from the axis (plate widths), angle and radius; the last sits on the axis. */
const DOTS = [[0.19, 0.3, 0.02], [0.15, 2.4, 0.02], [0.1, 4.4, 0.018], [0, 0, 0.018]];
/**
 * Twice as wide for the dish on its stage, which stands small in the frame: at two or
 * three pixels a dot is all rim, and a rim is what a tap between pixels softens.
 */
const WIDE_DOTS = DOTS.map(([r, a, size]) => [r, a, 2 * size]);

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const f2 = (x, d = 2) => x.toFixed(d);

function half(h) {
  const e = (h >> 10) & 31, m = h & 1023, s = h & 0x8000 ? -1 : 1;
  return e === 0 ? s * m * 2 ** -24 : e === 31 ? NaN : s * (1 + m / 1024) * 2 ** (e - 15);
}
/** A read frame as light, three floats a pixel: what an exposure adds up. */
function light(frame) {
  const b = Buffer.from(frame.scene, 'base64'), out = new Float64Array(W * H * 3);
  const swap = frame.format.startsWith('bgra');
  for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) {
    out[i * 3 + c] = frame.format === 'rgba16float' ? half(b.readUInt16LE(i * 8 + c * 2)) : (b[i * 4 + (swap ? 2 - c : c)] / 255) ** 2.2;
  }
  return out;
}
const mean = (pictures, weights = pictures.map(() => 1)) => {
  const out = new Float64Array(W * H * 3), sum = weights.reduce((a, b) => a + b, 0);
  pictures.forEach((p, k) => { for (let i = 0; i < out.length; i++) out[i] += p[i] * weights[k] / sum; });
  return out;
};
const apart = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const total = (a) => { let s = 0; for (const v of a) s += v; return s; };
const picture = (name, p) => {
  if (!process.env.SHUTTER_PICS) return;
  mkdirSync(process.env.SHUTTER_PICS, { recursive: true });
  writeFileSync(`${process.env.SHUTTER_PICS}/${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`),
    Buffer.from(Array.from(p, (v) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2))))]));
};
/** Where the light within `near` pixels of radius r and 0.8 rad of angle `about` lies round the middle: mean angle, its variance, and how much. */
function arc(p, r, about, near = 11) {
  let s = 0, sa = 0, saa = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - W / 2, dy = y + 0.5 - H / 2;
    if (Math.abs(Math.hypot(dx, dy) - r) > near) continue;
    let a = Math.atan2(dy, dx) - about;
    a -= 2 * Math.PI * Math.round(a / (2 * Math.PI));
    if (Math.abs(a) > 0.8) continue;
    const i = (x + y * W) * 3, v = p[i] + p[i + 1] + p[i + 2];
    s += v; sa += v * a; saa += v * a * a;
  }
  return { light: s, at: sa / s, spread: saa / s - (sa / s) ** 2 };
}
/** A dot spread evenly along an arc gains the arc's own variance, length²/12: so the length, back from the two spreads. */
const drawnOut = (blurred, sharp) => Math.sqrt(12 * Math.max(0, blurred.spread - sharp.spread));

/** The middle of a picture's light, in pixels. */
const centre = (p) => { let s = 0, sx = 0, sy = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (x + y * W) * 3, v = p[i] + p[i + 1] + p[i + 2]; s += v; sx += v * x; sy += v * y; } return [sx / s, sy / s]; };

/** A frame of `spec` as `at` places it; a move may carry settings of its own (the kaleidoscope's zoom is one). */
const placed = (spec, move) => ({ ...spec, ...move, settings: { ...spec.settings, ...move.settings } });
/** The frames before the one that is read, at the show's rate: the shutter learns the plate's speeds from them. */
const running = (at, end, spec) => [4, 3, 2, 1].map((k) => ({ ...placed(spec, at(end - k / FPS)), seconds: end - k / FPS, unseen: true }));

/** A page of its own: the lab, the frames it draws and the exposures made of them. */
async function bench() {
  const { page, close } = await openLab({ entry: 'scripts/shutter-entry.ts' });
  const b = { page, close, errors: [], built: null };
  b.frames = async (list) => {
    const r = await page.evaluate((l) => window.shutterLab.frames(l), list);
    b.errors.push(...r.errors); b.built = r.built;
    const wanted = list.filter((f) => f.read).length, had = r.frames.filter(Boolean).length;
    if (had !== wanted) throw new Error(`${had} of ${wanted} frames reached the camera: ${r.errors[0] ?? 'no GPU error'}`);
    return r.frames.filter(Boolean);
  };
  /** The real plate with these dots of dye on it, still, on a stage that may use these looks. */
  b.plate = (dots, looks) => page.evaluate(async ([dots, w, h, looks]) => {
    const l = window.lab, ink = [[2, 0.4, 0.2], [0.2, 2, 0.4], [0.3, 0.4, 2], [1.5, 1.5, 0.3]];
    await l.create(128, 192);
    dots.forEach(([r, a, size], i) => l.dyeDisc(0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a), size, ink[i]));
    l.flush();
    await l.step(1);
    window.shutterLab.open(w, h, looks);
  }, [dots, W, H, { ...PLAIN, ...looks }]);
  /** One exposure ending at `end`: the sum of n instants with the shutter shut, the sharp last frame, and the frame with it open. */
  b.exposure = async (name, at, open, n, looks = {}, end = 2) => {
    const settings = { ...PLAIN, ...looks }, spec = { settings: { ...settings, cameraShutter: open } };
    const instants = Array.from({ length: n }, (_, k) => end - open * (k + 0.5) / n);
    const got = (await b.frames([
      ...instants.map((t) => ({ ...placed({ settings }, at(t)), seconds: t, read: true })),
      { ...placed({ settings }, at(end)), seconds: end, read: true },
      ...running(at, end, spec), { ...placed(spec, at(end)), seconds: end, read: true },
    ])).map(light);
    const truth = mean(got.slice(0, n)), sharp = got[n], blurred = got[n + 1];
    picture(`${name}-sharp`, sharp); picture(`${name}-blurred`, blurred); picture(`${name}-sum`, truth);
    return { truth, sharp, blurred, left: apart(blurred, truth) / apart(sharp, truth), moved: apart(sharp, truth) / (total(sharp) / sharp.length) };
  };
  return b;
}

const spin = (t) => ({ rotation: TURN * (t - 2) + 0.5 });

async function overThePlate(b) {
  const { page, frames, exposure } = b;
  // ── (g) known light on the other two kinds of canvas ───────────────────────
  await page.evaluate(async () => { const l = window.lab; await l.create(128, 192); await l.step(1); });
  for (const [name, format, looks, bright] of [['the Physical lens', 'rgba8unorm', { lightModel: 1 }, 3], ['a blue-first canvas', 'bgra8unorm', {}, 1]]) {
    await page.evaluate(([w, h, l, f]) => window.shutterLab.open(w, h, l, f, true), [W, H, { ...PLAIN, ...looks }, format]);
    const settings = { ...PLAIN, ...looks }, disc = { x: W / 2 + 50, y: H / 2, r: 5, light: bright };
    const at = (t) => ({ rotation: TURN * t, disc }), spec = { settings: { ...settings, cameraShutter: OPEN } };
    const read = await frames([{ settings, ...at(2), seconds: 2, read: true }, ...running(at, 2, spec), { ...spec, ...at(2), seconds: 2, read: true }]);
    const [sharp, blurred] = read.map(light), a = arc(sharp, 50, 0), b = arc(blurred, 50, 0);
    const long = drawnOut(b, a);
    check(`(g) ${name} draws the arc out by speed times time and keeps its light`,
      Math.abs(long / (TURN * OPEN) - 1) < 0.05 && Math.abs(total(blurred) / total(sharp) - 1) < 0.02,
      `${read[0].format}, ${f2(long, 3)} rad of ${f2(TURN * OPEN, 3)}, light ×${f2(total(blurred) / total(sharp), 3)}`);
  }

  // ── The real plate from here on ────────────────────────────────────────────
  await b.plate(DOTS, { kaleidoscope: FOLDS });

  // ── (f) off is off, a stopped show is sharp, a cut is not a streak ─────────
  const still = { settings: PLAIN, rotation: 0.5, seconds: 1, read: true };
  const [before] = await frames([still]);
  check('(f) with the shutter off no pass and no second picture is built', b.built.camera && !b.built.spare && !b.built.pass, JSON.stringify(b.built));
  const on = { settings: { ...PLAIN, cameraShutter: OPEN } }, turning = (t) => ({ rotation: 0.5 + TURN * (t - 1) });
  const [moving, stopped, after] = await frames([
    ...running(turning, 1, on), { ...on, rotation: 0.5, seconds: 1, read: true },
    { ...on, rotation: 0.5, seconds: 1, read: true }, { ...still }]);
  const [cut] = await frames([{ ...on, rotation: -0.8, seconds: 3, unseen: true }, { ...on, rotation: -0.8, seconds: 3 + 1 / FPS, unseen: true }, { ...on, rotation: 0.5, seconds: 3 + 2 / FPS, read: true }]);
  check('(f) the same frame while the plate turns is not that picture (the three lines below can fail)', moving.scene !== before.scene && b.built.pass);
  check('(f) stopped, the show is sharp to the byte', stopped.scene === before.scene);
  check('(f) a cut of 1.3 rad between two frames is sharp to the byte', cut.scene === before.scene);
  check('(f) off again is the picture it was, to the byte', after.scene === before.scene);

  // ── (a) the turntable ──────────────────────────────────────────────────────
  const full = await exposure('turn', spin, OPEN, 20);
  check('(a) a turning plate is the sum of its instants', full.left < 0.12, `left ${f2(full.left, 3)}`);
  const short = await (async () => { const spec = { settings: { ...PLAIN, cameraShutter: OPEN / 2 } }; return light((await frames([...running(spin, 2, spec), { ...spec, ...spin(2), seconds: 2, read: true }]))[0]); })();
  // Pixels a plate width spans at zoom 1: the view is 1.5 times the frame's width (lib/bubbleField.ts, `rayView`).
  const PX = 1.5 * W;
  for (const [r, a0] of DOTS.slice(0, 3)) {
    // Where the dot is on the screen, whichever way up the screen counts: the brightest place at that radius.
    let best = 0, about = 0;
    for (let a = 0; a < 2 * Math.PI; a += 0.05) { const v = arc(full.sharp, r * PX, a); const c = v.light * Math.max(0, 0.8 - Math.abs(v.at)); if (c > best) { best = c; about = a; } }
    const s = arc(full.sharp, r * PX, about), b = arc(full.blurred, r * PX, about), h = arc(short, r * PX, about);
    const long = drawnOut(b, s), halfLong = drawnOut(h, s), arcOf = TURN * OPEN;
    check(`(a) ${f2(r)} from the axis is an arc of speed times time, and half the time is half of it`,
      Math.abs(long / arcOf - 1) < 0.08 && Math.abs(halfLong / long - 0.5) < 0.05,
      `${f2(long * r * PX, 1)} px of ${f2(arcOf * r * PX, 1)}, then ${f2(halfLong * r * PX, 1)}`);
    check(`(a) ${f2(r)} from the axis it trails the dot by half the arc`, Math.abs(Math.abs(b.at - s.at) / (arcOf / 2) - 1) < 0.1,
      `${f2(Math.abs(b.at - s.at), 3)} rad of ${f2(arcOf / 2, 3)}`);
  }
  /*
    The dot on the axis: no arc, so no trail and no growth. Not pixel against
    pixel: its rim is two pixels' arc from the middle and the dye's disc is not
    quite round, so the instants themselves move 5% of its light. Its middle and
    its width are what a wrong axis would move. A tap between pixels softens an
    edge a little whatever it follows, which is the 1% it does grow.
  */
  const middle = (p) => {
    let s = 0, sx = 0, sy = 0, rr = 0;
    for (let y = -9; y < 9; y++) for (let x = -9; x < 9; x++) {
      const i = ((x + W / 2) + (y + H / 2) * W) * 3, v = p[i] + p[i + 1] + p[i + 2];
      s += v; sx += v * (x + 0.5); sy += v * (y + 0.5); rr += v * ((x + 0.5) ** 2 + (y + 0.5) ** 2);
    }
    return { x: sx / s, y: sy / s, wide: Math.sqrt(rr / s - (sx / s) ** 2 - (sy / s) ** 2) };
  };
  const m0 = middle(full.sharp), m1 = middle(full.blurred), mt = middle(full.truth), slid = Math.hypot(m1.x - m0.x, m1.y - m0.y);
  check('(a) the dot on the axis has no arc', slid < 0.1 && Math.abs(m1.wide / m0.wide - 1) < 0.02,
    `it slid ${f2(slid, 3)} px and is ×${f2(m1.wide / m0.wide, 3)} as wide (the instants: ${f2(Math.hypot(mt.x - m0.x, mt.y - m0.y), 3)} px, ×${f2(mt.wide / m0.wide, 3)})`);
  check('(a) no light is made or lost', Math.abs(total(full.blurred) / total(full.sharp) - 1) < 0.02, `×${f2(total(full.blurred) / total(full.sharp), 3)}`);

  // ── (b) the camera ─────────────────────────────────────────────────────────
  const push = await exposure('push', (t) => ({ rotation: 0.4, shot: { cx: 0.5 + 0.25 * (t - 2), cy: 0.5 - 0.15 * (t - 2), zoom: 1.2 * Math.exp(0.8 * (t - 2)) } }), OPEN, 12);
  check('(b) a pan with a push in is the sum of its instants', push.left < 0.15, `left ${f2(push.left, 3)}`);
  // ── (c) the mirrors ────────────────────────────────────────────────────────
  const mirrors = await exposure('mirrors', (t) => ({ rotation: 0.4, kaleidoPhase: 1.2 * (t - 2) + 0.35 }), OPEN, 14, { kaleidoscope: FOLDS });
  check('(c) turning mirrors are the sum of their instants', mirrors.left < 0.07, `left ${f2(mirrors.left, 3)}`);
  // The mirrors' zoom is a setting, so it moves by a hand on the dial or by the beat's sway.
  const zoomed = await exposure('mirror-zoom', (t) => ({ rotation: 0.4, kaleidoPhase: 0.35, settings: { kaleidoZoom: 0.72 + 0.6 * (t - 2) } }), OPEN, 14, { kaleidoscope: FOLDS });
  check('(c) the mirrors zooming are the sum of their instants', zoomed.left < 0.1, `left ${f2(zoomed.left, 3)}`);
  /*
    Mirrors and plate at different speeds: now the plate's own speed is seen
    through the mirrors, reflected in every other wedge. What slides into a
    mirror is gone from this frame's picture, so no blur made from one frame can
    know what it was, and a pixel on a mirror is left sharp (PLAN 52-9b-3). That
    is what this line has left over that the two above, whose plate stands
    still, do not, and why its bar is its own.
  */
  const both = await exposure('mirrors-and-plate', (t) => ({ rotation: 0.4 + 0.8 * (t - 2), kaleidoPhase: 0.6 * (t - 2) + 0.35 }), OPEN, 14, { kaleidoscope: FOLDS });
  check('(c) mirrors and plate both turning are the sum of their instants', both.left < 0.15, `left ${f2(both.left, 3)}`);
}

async function dishAndLiquid(b) {
  const { page, frames, exposure } = b;
  await b.plate(WIDE_DOTS, { dishSpread: SPREAD });
  // ── (d) the dish on its stage ──────────────────────────────────────────────
  /*
    Open twice as long as the plate above, with the bar where it was. Seen from
    here the dish is a third of the frame, so the same turn draws an arc a third
    as long, about five pixels, and at that length the line read 0.165 with the
    streaks in the right place, the right length and the right light: what was
    left were one pixel stripes along the dots' rims, drawn hard at this size, so
    each instant has its own staircase and one frame's staircase smeared is not
    the average of them all. Twice the arc and the rims are half as much of it:
    0.105. A streak a tenth too long or too short still fails, at 0.174.
    The dish is a disc drawn smaller and off the frame's middle, never tilted
    (`dishToPlate`), so what this line holds is the turn's centre and its size.
    The stage round the disc is one even black here, which looks the same
    whether or not it is followed: that it stands still is not measured.
  */
  const dish = await exposure('dish', spin, 2 * OPEN, 28, { dishSpread: SPREAD });
  check('(d) a dish on its stage, turning, is the sum of its instants', dish.left < 0.15, `left ${f2(dish.left, 3)}`);

  // ── (e) the liquid ─────────────────────────────────────────────────────────
  /*
    The solver runs, a step a frame, and the dots ride a kick. A shutter of a
    ten-thousandth of a second keeps the pass's clock running and moves nothing
    a pixel could show, so the same frames are the clock's and the truth's; the
    last is drawn open, then shut. The blur holds one velocity over the whole
    exposure and the liquid slows and curves through it, so this is held less
    tightly than the turning plate, which is exact.
  */
  // The kick is laid again every step, as a hand on the plate would: one alone is spent within a few.
  const STEPS = 12;
  const stirred = (kick, n) => page.evaluate(async ([kick, n]) => {
    const l = window.lab;
    let clock = 0;
    for (let i = 0; i < n; i++) { l.vel(...kick); l.flush(); clock = await window.shutterLab.step(1); }
    return clock;
  }, [kick, n]);
  const flowing = async (name, kick, from, view = {}) => {
    const nearly = { ...view, settings: { ...PLAIN, cameraShutter: 1e-4 }, read: true }, flown = [];
    // Eight seconds after the last frame: a show that was away and came back, whose gap must not be taken for a still plate.
    let clock = await stirred(kick, 6);
    for (let k = 0; k <= STEPS; k++) {
      if (k) clock = await stirred(kick, 1);
      const seconds = from + k / FPS;
      if (k < STEPS) flown.push(...await frames([{ ...nearly, seconds, cellClock: clock }]));
      else flown.push(...await frames([{ ...nearly, settings: { ...PLAIN, cameraShutter: STEPS / FPS }, seconds, cellClock: clock }, { ...nearly, settings: PLAIN, seconds, cellClock: clock }]));
    }
    const pics = flown.map(light), open = pics[STEPS], shut = pics[STEPS + 1];
    const sum = mean([...pics.slice(0, STEPS), shut], Array.from({ length: STEPS + 1 }, (_, k) => (k === 0 || k === STEPS ? 0.5 : 1)));
    picture(`${name}-sharp`, shut); picture(`${name}-blurred`, open); picture(`${name}-sum`, sum); picture(`${name}-first`, pics[0]);
    const [first, last, middle, truth] = [pics[0], shut, open, sum].map(centre);
    const back = [truth[0] - last[0], truth[1] - last[1]], long = Math.hypot(...back);
    return {
      left: apart(open, sum) / apart(shut, sum), went: Math.hypot(last[0] - first[0], last[1] - first[1]),
      // How far the blurred light hangs back along the way the instants' does, over how far theirs does: the speed, where `left` is the shape.
      trails: ((middle[0] - last[0]) * back[0] + (middle[1] - last[1]) * back[1]) / long ** 2,
    };
  };
  const pushed = await flowing('flow', [0.5, 0.5, 0.45, [1.6, 0.8, 0, 0]], 10);
  check('(e) moving liquid is the sum of its instants', pushed.went > 3 && pushed.left < 0.2, `left ${f2(pushed.left, 3)}, the dye went ${f2(pushed.went, 1)} px at ${f2(pushed.went * FPS / STEPS, 0)} px/s`);
  check('(e) and trails by as far as the instants do', Math.abs(pushed.trails - 1) < 0.1, `×${f2(pushed.trails, 3)}`);
  /*
    One push the size of a dot, on a dot well off the axis, seen on a plate that
    has been turned: the liquid is still everywhere but there, so a speed read
    at the wrong place (the turn the wrong way, rows upside down, always the
    middle) is no speed, or another dot's.
  */
  const [r, a] = WIDE_DOTS[0];
  const poked = await flowing('poke', [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a), 0.1, [-1.2, 2.4, 0, 0]], 30, { rotation: 0.9 });
  check('(e) one dot pushed on a turned plate is the sum of its instants', poked.went > 1 && poked.left < 0.22, `left ${f2(poked.left, 3)}, trailing ×${f2(poked.trails, 3)}, the light went ${f2(poked.went, 1)} px`);
}

const benches = [];
try {
  await Promise.all([overThePlate, dishAndLiquid].map(async (part) => { const b = await bench(); benches.push(b); await part(b); }));
  const errors = benches.flatMap((b) => b.errors);
  check('no GPU validation error in any of it', errors.length === 0, errors[0]);
} finally { await Promise.all(benches.map((b) => b.close())); }
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall ok');
