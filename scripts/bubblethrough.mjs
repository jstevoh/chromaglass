/**
 * The light that comes through a bubble with the dials a show opens with: a small
 * one went black (PLAN 38h-16ce), and a big flat one showed one flat color (38h-16cd).
 *
 *   npm run bubblethrough
 *
 * The owner, 2026-12-26: bubbles "are just bright white and the contrast with
 * what's around them is distracting", and he asked when a bubble lets the color
 * and texture under it through and when it shows the bare lamp. There is an answer
 * for each kind of bubble, and each had a fault.
 *
 * A bubble SMALLER than the gap is a ball with dyed liquid over and under it. Its
 * wall spreads the lamp, so what reaches the plate is a small window in the middle of
 * it and a dark ring. Bubble Glow softens that ring by letting the walls throw their
 * light aside, and it gave the smallest ball the throw of the largest: 2 mm for a
 * ball under a millimeter across, which carried the window's light clean off it and
 * left a black speck. So the middle of the window is read (0.4 of the radius) on balls
 * of 0.4 and 0.6 mm, once with both dials at 0 and once at 0.5 and 0.7.
 *
 * It had to keep half of what it had, and half the light of the liquid beside it. A
 * real lens does not: focused 2 mm past a ball this small it spreads the window's light
 * too, and a trace keeps 0.38 of it at 0.4 mm and 0.18 at 0.6. The plate met the half
 * by bunching a small ball's light in its middle, which was the colored point in
 * Classic's smallest bubbles (38h-16cw). The owner was asked, and chose the real lens
 * over the lighter middle (2026-12-26). So the bars are four fifths of what the trace
 * has for the same ball in the same dye. The black speck kept 0.11 at 0.4 mm and still
 * fails there. At 0.6 mm it kept 0.17, which is close to a real one's, so that size tells
 * less than it did; `bubblespecks` holds the whole ball, its ring and its middle there.
 *
 * A bubble pressed on both glasses has no layer of dye in it, so with the dials at 0
 * its middle is the lamp. What a real one does have is the film it left, and that is
 * the rest of this check.
 *
 * A bubble WIDER than the gap presses both glasses and leaves a film of the liquid
 * on each. Bubble Tint drew that film as one flat color, the mean of all the dye
 * round the bubble, so a bubble across two colors was a plain disc on a patterned
 * plate. The film was left by the liquid the rim passed over, so each side of it
 * is nearest the liquid on that side. With nothing to say otherwise the smoothest
 * film that meets the ring round it is the one that solves Laplace's equation, and
 * for a disc that has an exact answer: Poisson's integral of the ring. So the ring is
 * read out of the picture, all the way round in 48 sectors at the radius the plate
 * reads it (one and a half radii and 0.8 mm), the integral is done here from those, and
 * the film's own light is held to it on each side of the line. The plate has six
 * points of that ring and a sum in WGSL; this has the picture and a sum of its own. A
 * flat film is the mean on both sides and misses by 0.36.
 *
 * Each half is read in the color that tells the two dyes apart, and the line
 * itself has to be soft: no two neighboring pixels in the middle of the film may
 * step by more than a fiftieth of the lamp, which is what a wedge or a seam does.
 */
import { LUMA, PAST, trace } from './bubbletrace.mjs';
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const DISH = 200;
/** The Bubble Tint read at, and the film it asks for as a share of the gap (bubbletint holds that). */
const TINT = 0.7;
const FILM = 0.42;
/** Where the film reads its ring (bubblesDrops.ts): one and a half radii and 0.8 mm. */
const RING = { share: 1.5, mm: 0.8 };
/**
 * How far the film may miss, in natural-log density of the liquid beside it. The
 * plate reads its ring at six points turned by a number of the bubble's own, so where a
 * color line falls between two of them it is out by a little; a flat film is out by
 * 0.36, and a ring read mirrored or turned by at least 0.04 on one of the bubbles.
 */
const LEAN = 0.03;
/** Sectors the ring is read in from the picture. */
const ANGLES = 48;
/**
 * The line between the two dyes leans 30 degrees, and each bubble carries a phase of
 * its own (the number that turns its six points). With the line upright and both
 * phases nought, top and bottom matched, and a ring read upside down, or turned
 * without its bubble's own number, came out the same as the right one.
 */
const TILT = Math.PI / 6;
const onLine = (along) => ({ u: 0.5 - along * Math.sin(TILT), v: 0.5 + along * Math.cos(TILT) });
/**
 * The small balls, by radius in mm, and the dials: both at 0, and as a show opens.
 * Both are named every time, so what is read does not follow the defaults.
 */
const BALLS = [{ u: 0.4, v: 0.45, mm: 0.4, phase: 0 }, { u: 0.6, v: 0.55, mm: 0.6, phase: 0 }];
const DIALS = { off: { bubbleGlow: 0, bubbleTint: 0 }, show: { bubbleGlow: 0.5, bubbleTint: 0.7 } };
const WIDE = [{ ...onLine(-0.1), mm: 10, phase: 1.26 }, { ...onLine(0.12), mm: 5, phase: 2.83 }];

const { page, close } = await openLab();
const read = await page.evaluate(async ({ BALLS, DIALS, WIDE, TINT, DISH, RING, ANGLES, TILT }) => {
  const SIZE = 384;
  const lin = (v) => (v / 255) ** 2.2;
  const shot = async (settings, b, zoom) => new Uint8ClampedArray(await lab.render(SIZE,
    // Both dials are named here, at 0, so that a picture asked for without one is a picture with
    // that dial off whatever a show opens with. Taken from the defaults, the "off" half of a pair
    // would carry the tint too on the day the default rises, and the pair would differ by nothing.
    { lampGround: 1, saturationBoost: 1, bubbleGlow: 0, bubbleTint: 0, ...settings },
    { zoom, macroAmount: 0, view: true, cx: b.u, cy: b.v, bubbles: 0.8, keepPlate: true }));
  /** The mean linear light where `where(dx, dy, r)` is true, in mm from the bubble's middle. */
  const mean = (p, zoom, where) => {
    const pxPerMm = (SIZE * zoom * 1.5) / DISH;
    const sum = [0, 0, 0];
    let n = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const dx = (x + 0.5 - SIZE / 2) / pxPerMm;
      const dy = (y + 0.5 - SIZE / 2) / pxPerMm;
      if (!where(dx, dy, Math.hypot(dx, dy))) continue;
      const i = 4 * (y * SIZE + x);
      for (let c = 0; c < 3; c++) sum[c] += lin(p[i + c]);
      n += 1;
    }
    return sum.map((v) => v / n);
  };
  const lay = async (bubbles) => {
    lab.solver().setBubbles(new Float32Array(bubbles.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])),
      bubbles.length, new Float32Array(bubbles.flatMap((b) => [0, 0, b.phase, 0])));
    await lab.step(2, { bubbleClear: 1 });
  };
  const out = { balls: [], wide: [] };

  // Small balls in one even dye, close up: at zoom 8 the smallest window is 19 pixels across.
  await lab.create(256);
  await lab.step(4);
  const bare = [];
  for (const b of BALLS) bare.push(mean(await shot(DIALS.show, b, 8), 8, (x, y, r) => r > b.mm + 0.8 && r < b.mm + 3));
  lab.dyeDisc(0.5, 0.5, 0.45, [0.3, 1.1, 0.8], 0.9);
  lab.flush();
  await lab.step(8);
  await lay(BALLS);
  for (const b of BALLS) {
    const row = { mm: b.mm, bare: bare[out.balls.length] };
    for (const [name, dials] of Object.entries(DIALS)) {
      const p = await shot(dials, b, 8);
      row[name] = {
        middle: mean(p, 8, (x, y, r) => r < b.mm * 0.4),
        beside: mean(p, 8, (x, y, r) => r > b.mm + 0.8 && r < b.mm + 3),
      };
    }
    out.balls.push(row);
  }

  // Wide bubbles astride a line between two dyes. Each half is one very large disc
  // with its middle far off the plate, so its edge crosses the plate as a line and
  // the dye on either side of it is even: drops poured in rows left lumps the ring
  // read and the check did not.
  await lab.create(256);
  const [ax, ay] = [Math.cos(TILT), Math.sin(TILT)];
  lab.dyeDisc(0.5 - 40 * ax, 0.5 - 40 * ay, 40, [1.2, 0.35, 0.5], 0.3);
  lab.dyeDisc(0.5 + 40 * ax, 0.5 + 40 * ay, 40, [0.35, 0.35, 1.2], 0.3);
  lab.flush();
  await lab.step(8);
  await lay(WIDE);
  for (const b of WIDE) {
    const off = await shot({}, b, 4);
    const on = await shot({ bubbleTint: TINT }, b, 4);
    // A slab either side of the line at 0.5 to 0.7 of the radius, straight out from
    // the line, so one distance out stands for the whole patch.
    // The picture counts y downward and the plate's v runs up, so the
    // line that leans by TILT on the plate leans by -TILT here.
    const side = (sign, lo, hi) => (x, y) => {
      const out = sign * (x * ax - y * ay);
      return out > lo && out < hi && Math.abs(y * ax + x * ay) < b.mm * 0.1;
    };
    const film = [-1, 1].map((s) => {
      const lit = mean(on, 4, side(s, b.mm * 0.5, b.mm * 0.7));
      const lamp = mean(off, 4, side(s, b.mm * 0.5, b.mm * 0.7));
      return lit.map((v, c) => v / lamp[c]);
    });
    // The liquid the shader's ring stands on, all the way round, in ANGLES sectors.
    const ringR = b.mm * RING.share + RING.mm;
    const ring = Array.from({ length: ANGLES }, (_, k) => mean(on, 4, (x, y, r) => Math.abs(r - ringR) < 0.3
      && Math.floor(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * ANGLES) === k));
    let step = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 1; x < SIZE; x++) {
      const pxPerMm = (SIZE * 4 * 1.5) / DISH;
      if (Math.hypot(x - SIZE / 2, y + 0.5 - SIZE / 2) / pxPerMm > b.mm * 0.6) continue;
      const i = 4 * (y * SIZE + x);
      for (let c = 0; c < 3; c++) step = Math.max(step, Math.abs(lin(on[i + c]) - lin(on[i + c - 4])));
    }
    out.wide.push({ mm: b.mm, film, ring, step });
  }
  return out;
}, { BALLS, DIALS, WIDE, TINT, DISH, RING, ANGLES, TILT });
await close();

console.log('\nA ball smaller than the gap, in one dye:');
const light = (c) => LUMA.reduce((s, w, i) => s + w * c[i], 0);
/** The least of a real window's light the plate's may have. */
const OF_REAL = 0.8;
for (const b of read.balls) {
  const [off, show] = [light(b.off.middle), light(b.show.middle)];
  const beside = light(b.show.beside);
  // The ground the next two stand on: a window that let nothing through, or one at the
  // top of the scale, would have nothing to lose.
  check(`${b.mm} mm: with the dials at 0 its window lets light through`,
    off > 0.5 * light(b.off.beside) && off < 0.95,
    `${off.toFixed(3)} of the lamp, ${(off / light(b.off.beside)).toFixed(2)} of the liquid beside it (bars 0.95, 0.5)`);
  // The same ball in the same dye, traced: its window as a share of the liquid's light, in focus and as a show opens.
  const dye = b.show.beside.map((v, c) => Math.min(1, v / b.bare[c]));
  const [sharp, real] = [0, PAST].map((past) => trace(b.mm, past, dye, 0, b.mm * 0.4));
  check(`${b.mm} mm: Glow 0.5 and Tint 0.7 leave the window what a real lens leaves it`, show / off >= OF_REAL * (real / sharp),
    `${(show / off).toFixed(2)} of it kept, ${(real / sharp).toFixed(2)} traced (bar ${(OF_REAL * real / sharp).toFixed(2)})`);
  check(`${b.mm} mm: and as much of the light of the liquid beside it`, show / beside >= OF_REAL * real,
    `${(show / beside).toFixed(2)} of it, ${real.toFixed(2)} traced (bar ${(OF_REAL * real).toFixed(2)})`);
}

console.log('\nA bubble pressed on both glasses, across a line of two dyes:');
/**
 * What the smoothest film meeting `ring` holds at a patch: Poisson's integral of the
 * ring's logs, averaged over the same patch of the film the picture is read on.
 */
const smooth = (ring, c, sign, mm) => {
  let sum = 0, n = 0;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const x = sign * mm * (0.5 + 0.2 * (i + 0.5) / 8), y = mm * 0.2 * ((j + 0.5) / 8 - 0.5);
    const q = Math.hypot(x, y) / (mm * RING.share + RING.mm), at = Math.atan2(y, x) - TILT;
    ring.forEach((l, k) => {
      const a = ((k + 0.5) / ANGLES) * 2 * Math.PI;
      sum += Math.log(l[c]) * (1 - q * q) / (1 - 2 * q * Math.cos(at - a) + q * q) / ANGLES;
    });
    n += 1;
  }
  return sum / n;
};
for (const b of read.wide) {
  for (const [c, name] of [[0, 'red'], [2, 'blue']]) {
    const got = [0, 1].map((i) => Math.log(b.film[i][c]) / FILM);
    const want = [-1, 1].map((s) => smooth(b.ring, c, s, b.mm));
    check(`${b.mm} mm: the two dyes are far enough apart in ${name} to tell`, Math.abs(want[0] - want[1]) > 0.3,
      `${Math.abs(want[0] - want[1]).toFixed(3)} apart (bar 0.3)`);
    check(`${b.mm} mm: each side of the film is the dye on that side, in ${name}`,
      got.every((v, i) => Math.abs(v - want[i]) < LEAN),
      `density ${got.map((v) => (-v).toFixed(3)).join(' and ')} where the ring asks ${want.map((v) => (-v).toFixed(3)).join(' and ')} (bar ${LEAN})`);
  }
  check(`${b.mm} mm: with no seam down it`, b.step < 0.02, `largest step ${b.step.toFixed(4)} of the lamp (bar 0.02)`);
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
