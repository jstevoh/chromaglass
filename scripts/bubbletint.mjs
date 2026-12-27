/**
 * The dyed liquid a bubble leaves on the glass, held to the law of absorption
 * (PLAN 38h-16bk).
 *
 *   npm run bubbletint
 *
 * A bubble that touches both glasses showed the bare lamp through its middle, a
 * white disc about ten times as bright as pale dye beside it. A real one leaves a
 * film of the liquid on each glass, and Bubble Tint is how thick: a share f of the
 * gap (src/lib/bubbleTint.ts). So there is one right answer for the middle, in
 * every color at once: what the whole gap beside the bubble lets through, to the
 * power f, times the lamp.
 *
 * What it is held to: that sum, done here from two pictures and no shader code.
 * The dye's own share of the lamp is the dyed dish over the same dish with no dye
 * in it, read in a ring round the bubble. The middle with the dial up, over the
 * middle with it at 0, has to be that share to the power f. The power is read
 * back from each color apart, so a film that was mixed in as a paint (the wrong
 * law, right at both ends) or was grey is caught where a glance at the picture
 * would pass it: the control below is that paint, and it has to miss.
 *
 * Then where the film must not be. A bubble smaller than the gap floats clear of
 * both glasses and leaves nothing, and in clear water there is no color to leave:
 * neither may change by one byte. At 0 nothing may change anywhere.
 *
 * And a bubble astride two dyes: each half leans to the dye on its own side, by
 * what the smoothest film meeting the liquid round it would, and the two halves
 * together are the whole ring's own mean in the exponent. (The first version took each
 * spoke's own dye and drew the middle as wedges of pie; the second took one flat
 * mean, and a big bubble over patterned dye was a blank disc.) The two dyes meet off the plate's middle,
 * and the bubbles sit off it by different amounts both ways, so a plate that read
 * the dye mirrored left for right would find the wrong one. The line stands upright
 * here, so dye mirrored up for down, or turned, reads the same: `npm run
 * bubblethrough` leans its line and holds those.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const made = await build({ entryPoints: ['src/lib/bubbleTint.ts'], bundle: true, write: false, format: 'esm' });
const { REAL_FILM, MOST_FILM, REAL_DIAL, bubbleWet } = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);

/** How far a power read back may stand from the dial's. Eight bits a color put it within 0.01; paint misses by 0.05 and more. */
const POWER_BAR = 0.02;
const DISH = 200;
/** The middle of a bubble, as a share of its radius: the disc its color is read on. */
const MIDDLE = 0.3;
/** Where the shader's ring of samples stands round the big bubble (half as far out
 * again as its rim, and 0.8 mm more), and how many sectors this reads it in. */
const RING = 8 * 1.5 + 0.8, ANGLES = 48;
/**
 * Radii in millimetres. The gap is about 2 mm, so a bubble reaches both glasses at a radius of about
 * 1: the 0.8 is a ball just clear of them and the 1.3 just presses them, which between them place
 * where the film begins. (A 0.9 already holds a trace of it, on the way in.)
 */
const bubbles = [{ u: 0.42, v: 0.45, mm: 8 }, { u: 0.6, v: 0.56, mm: 5 }, { u: 0.55, v: 0.4, mm: 0.8 }, { u: 0.53, v: 0.62, mm: 1.3 }];
const dials = [0.35, REAL_DIAL, 1];

console.log('The dial (src/lib/bubbleTint.ts)');
check('real ends where a finger of air can get no narrower: 0.42 of the gap left behind, at 0.7 of the dial',
  REAL_FILM === 0.42 && Math.abs(bubbleWet(REAL_DIAL) - REAL_FILM) < 1e-9 && Math.abs(REAL_DIAL - 0.7) < 1e-9, `${bubbleWet(REAL_DIAL).toFixed(3)} at ${REAL_DIAL.toFixed(2)}`);
check('it starts at nothing and stops at its most, whatever it is handed',
  bubbleWet(0) === 0 && bubbleWet(undefined) === 0 && bubbleWet(NaN) === 0 && bubbleWet(-1) === 0 && bubbleWet(1) === MOST_FILM && bubbleWet(9) === MOST_FILM);

const { page, close } = await openLab();
const read = await page.evaluate(async ({ bubbles, dials, DISH, MIDDLE, RING, ANGLES }) => {
  const SIZE = 384, pxPerMm = (SIZE * 4 * 1.5) / DISH;
  // The plate writes its picture as a plain 2.2 power (plateLight.ts), not as sRGB, so that is what
  // turns a pixel back into light here. The sRGB curve reads the darks up to a tenth off.
  const lin = (v) => (v / 255) ** 2.2;
  // Every look ends in a color boost of 1.35 (gradeOut in display.ts), which pushes red, green and
  // blue apart by what the other two read. That is a grade laid over the finished light, so a law
  // about light one channel at a time cannot be read through it: at 1.35 red's middle read .877
  // where the light was .739, and .739 is dyed^0.42. The boost is off here, and nothing else is.
  const shot = async (s, b, view = {}) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, saturationBoost: 1, bubbleGlow: 0, bubbleTint: 0, ...s }, { zoom: 4, macroAmount: 0, view: true, cx: b.u, cy: b.v, bubbles: 0.8, keepPlate: true, ...view }));
  /** Mean linear light of each color where the mask says, distances in millimetres from the bubble's middle. */
  const mean = (p, mask) => {
    const sum = [0, 0, 0]; let n = 0;
    for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
      const dx = (x + 0.5 - SIZE / 2) / pxPerMm, dy = (y + 0.5 - SIZE / 2) / pxPerMm;
      if (!mask(dx, dy, Math.hypot(dx, dy))) continue;
      for (let c = 0; c < 3; c += 1) sum[c] += lin(p[4 * (y * SIZE + x) + c]);
      n += 1;
    }
    return sum.map((v) => v / n);
  };
  const moved = (a, b, mask = () => true) => {
    let d = 0;
    for (let i = 0; i < a.length; i += 1) {
      const px = i >> 2, dx = ((px % SIZE) + 0.5 - SIZE / 2) / pxPerMm, dy = (Math.floor(px / SIZE) + 0.5 - SIZE / 2) / pxPerMm;
      if (a[i] !== b[i] && mask(dx, dy, Math.hypot(dx, dy))) d += 1;
    }
    return d;
  };
  const middle = (b) => (dx, dy, r) => r < b.mm * MIDDLE;
  const beside = (b) => (dx, dy, r) => r > b.mm + 0.8 && r < b.mm + 2.5;
  const lay = async () => {
    lab.flush(); await lab.step(8);
    lab.solver().setBubbles(new Float32Array(bubbles.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), bubbles.length, new Float32Array(bubbles.flatMap(() => [0, 0, 0, 0])));
    await lab.step(2, { bubbleClear: 1 });
  };
  const [big, mid, ball, least] = bubbles, out = {};
  const outward = (b) => (dx, dy, r) => r > b.mm * 0.4 && r < b.mm * 0.7;
  const camera = { macroAmount: 1, bubbles: 1 };
  // One dye over the whole view, each color taken by a different amount.
  await lab.create(192);
  lab.dyeDisc(0.5, 0.5, 0.45, [0.2, 0.9, 0.55], 0.5);
  await lay();
  const rest = await shot({}, big), untouchedBall = await shot({}, ball);
  out.law = [];
  for (const b of [big, mid]) {
    const zero = b === big ? rest : await shot({}, b), row = { mm: b.mm, dyed: mean(zero, beside(b)), zero: mean(zero, middle(b)), at: [] };
    for (const d of dials) row.at.push(mean(await shot({ bubbleTint: d }, b), middle(b)));
    out.law.push(row);
  }
  // The same bubble further out from its middle, the least one that touches, and the closeup, which
  // draws a bubble by its own lines (camBounce and airColumn) and so carries the film separately.
  const full = await shot({ bubbleTint: 1 }, big);
  out.wide = { zero: mean(rest, outward(big)), at: mean(full, outward(big)) };
  out.least = { zero: mean(await shot({}, least), middle(least)), at: mean(await shot({ bubbleTint: 1 }, least), middle(least)) };
  const cam0 = await shot({}, big, camera);
  out.cam = { zero: mean(cam0, middle(big)), dyed: mean(cam0, beside(big)), at: mean(await shot({ bubbleTint: 1 }, big, camera), middle(big)), still: moved(cam0, await shot({ bubbleTint: 0 }, big, camera)) };
  const glow0 = await shot({ bubbleGlow: 0.5 }, big), glow1 = await shot({ bubbleGlow: 0.5, bubbleTint: 1 }, big);
  out.glow = { zero: mean(glow0, middle(big)), at: mean(glow1, middle(big)) };
  out.glowMoved = moved(rest, glow0);
  out.outside = moved(rest, full, (dx, dy, r) => r > big.mm + 0.3 && r < big.mm + 6);
  out.ball = moved(untouchedBall, await shot({ bubbleTint: 1 }, ball), (dx, dy, r) => r < ball.mm + 3);
  // Its dark rim, so that a ball which stopped being drawn could not pass as one that did not change.
  const rim = (b) => (dx, dy, r) => r > b.mm * 0.8 && r < b.mm;
  out.ballRim = mean(untouchedBall, rim(ball))[0] / mean(untouchedBall, beside(ball))[0];
  out.back = moved(rest, await shot({ bubbleTint: 0 }, big));
  out.up = moved(rest, full);
  // The same dish with no dye.
  await lab.create(192); await lay();
  const clear = await shot({}, big);
  out.clearMoved = moved(clear, await shot({ bubbleTint: 1 }, big));
  const clearMid = await shot({}, mid);
  const camClear = await shot({}, big, camera);
  out.cam.clear = mean(camClear, beside(big)); out.cam.bare = mean(camClear, middle(big));
  out.law[0].clear = mean(clear, beside(big)); out.law[0].bare = mean(clear, middle(big));
  out.law[1].clear = mean(clearMid, beside(mid)); out.law[1].bare = mean(clearMid, middle(mid));
  // Two dyes that meet down the big bubble's middle.
  await lab.create(192);
  lab.dyeDisc(big.u - 0.2, big.v, 0.2, [0.2, 0.9, 0.55], 0.5);
  lab.dyeDisc(big.u + 0.2, big.v, 0.2, [0.9, 0.3, 0.1], 0.5);
  await lay();
  const seam0 = await shot({}, big), seam = await shot({ bubbleTint: 1 }, big), half = (s, m) => (dx, dy, r) => dx * s > 0 && m(dx, dy, r);
  out.seam = [-1, 1].map((s) => ({ zero: mean(seam0, half(s, middle(big))), at: mean(seam, half(s, middle(big))), dyed: mean(seam0, half(s, beside(big))) }));
  // The liquid the shader's ring of samples stands on, all the way round, in ANGLES sectors.
  out.ring = Array.from({ length: ANGLES }, (_, k) => mean(seam0, (dx, dy, r) => Math.abs(r - RING) < 0.3
    && Math.floor(((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * ANGLES) === k));
  return out;
}, { bubbles, dials, DISH, MIDDLE, RING, ANGLES });
await close();

const f3 = (a) => a.map((v) => v.toFixed(3)).join(', ');
console.log('The middle of a bubble on one even dye');
for (const b of read.law) {
  const share = b.dyed.map((v, c) => v / b.clear[c]);
  for (const [k, d] of dials.entries()) {
    const want = bubbleWet(d), got = b.at[k].map((v, c) => v / b.zero[c]), power = got.map((v, c) => Math.log(v) / Math.log(share[c]));
    const paint = share.map((s) => Math.log(1 - want + want * s) / Math.log(s));
    const off = Math.max(...power.map((p) => Math.abs(p - want))), missed = Math.max(...paint.map((p) => Math.abs(p - want)));
    check(`a ${b.mm} mm bubble at ${d.toFixed(2)} lets the lamp through as ${want.toFixed(2)} of the gap does, in every color`,
      off < POWER_BAR && missed > POWER_BAR * 2, `power ${f3(power)} (dye alone ${f3(share)}); mixed in as paint it would be off by ${missed.toFixed(3)}`);
  }
}
{
  const share = read.law[0].dyed.map((v, c) => v / read.law[0].clear[c]), power = read.glow.at.map((v, c) => Math.log(v / read.glow.zero[c]) / Math.log(share[c]));
  check('and the same with Bubble Glow at a half', Math.max(...power.map((p) => Math.abs(p - MOST_FILM))) < POWER_BAR && read.glowMoved > 1000, `power ${f3(power)}; the glow itself moved ${read.glowMoved} bytes`);
  const by = (r, s) => r.at.map((v, c) => Math.log(v / r.zero[c]) / Math.log(s[c])), near = (p) => Math.max(...p.map((v) => Math.abs(v - MOST_FILM)));
  const wide = by(read.wide, share), least = by(read.least, share), cam = by(read.cam, read.cam.dyed.map((v, c) => v / read.cam.clear[c]));
  check('it is a film over the whole window, not a spot in the middle', near(wide) < POWER_BAR, `power ${f3(wide)} from 0.4 to 0.7 of the radius`);
  check('the least bubble that presses both glasses leaves a whole one', near(least) < POWER_BAR, `power ${f3(least)} at 1.3 mm`);
  check('the closeup draws the same film', near(cam) < POWER_BAR && read.cam.still === 0, `power ${f3(cam)}; ${read.cam.still} bytes moved at 0`);
}
console.log('Where the film is not');
check('at 0 the picture is byte for byte what it was before the dial was touched', read.back === 0 && read.up > 1000, `${read.back} bytes, against ${read.up} at 1`);
// The line above holds two pictures of today's code against each other, so a film that never quite
// goes away would pass it. This one asks what nothing in the way means: over a deep dye, the middle
// lets through all the lamp that it lets through over clear water.
{
  const power = read.law.map((b) => b.zero.map((v, c) => Math.log(v / b.bare[c]) / Math.log(b.dyed[c] / b.clear[c])));
  check('and at 0 the film is really gone: the middle is as bright over the dye as over clear water',
    Math.max(...power.flat().map(Math.abs)) < POWER_BAR / 2, power.map((p, k) => `${bubbles[k].mm} mm: power ${f3(p)}`).join('; '));
}
check('a bubble smaller than the gap keeps every byte at the end of the dial, and is there to keep them',
  read.ball === 0 && read.ballRim < 0.7, `${read.ball} bytes; its rim at ${read.ballRim.toFixed(3)} of the dye beside it`);
check('so does a bubble in clear water', read.clearMoved === 0, `${read.clearMoved} bytes`);
check('and the plate outside a bubble', read.outside === 0, `${read.outside} bytes`);
console.log('A bubble astride two dyes');
{
  const [l, r] = read.seam, ratio = (s) => s.at.map((v, c) => v / s.zero[c]), a = ratio(l), b = ratio(r), across = Math.max(...a.map((v, c) => Math.abs(v / b[c] - 1)));
  // Until 38h-16cd this line asked for one flat color, side to side, because the shader
  // took the plain mean of its ring. A film is fed from the liquid nearest it, so each half
  // is held to what the smoothest film meeting that ring has there (Poisson's integral of
  // the ring's logs, over the same half disc the picture is read on), color by color.
  const half = (sign) => [0, 1, 2].map((c) => {
    let sum = 0, n = 0;
    for (let i = -9.5; i < 10; i += 1) for (let j = -9.5; j < 10; j += 1) {
      const q = Math.hypot(i, j) / 10, at = Math.atan2(j, i);
      if (q >= 1 || i * sign < 0) continue;
      const out = (q * MIDDLE * bubbles[0].mm) / RING;
      read.ring.forEach((v, k) => {
        const turn = at - ((k + 0.5) / ANGLES) * 2 * Math.PI;
        sum += (Math.log(v[c] / read.law[0].clear[c]) * (1 - out * out)) / (1 - 2 * out * Math.cos(turn) + out * out) / ANGLES;
      });
      n += 1;
    }
    return Math.exp((MOST_FILM * sum) / n);
  });
  // This line holds the lean, left over right, and the next holds the level. The two round
  // pours part a little, so between them stand two thin wedges of nearly clear liquid, a tenth
  // to a seventh of the ring, and they are part of what the film is fed from.
  const wl = half(-1), wr = half(1), leanOf = (p, q) => p.map((v, c) => v / q[c]), got = leanOf(a, b), film = leanOf(wl, wr);
  const miss = Math.max(...got.map((v, c) => Math.abs(v - film[c]))), lean = Math.max(...film.map((v) => Math.abs(v - 1)));
  check('each half leans to its own side, by what the smoothest film would', miss < 0.02 && lean > 0.06 && across > 0.06,
    `left over right ${f3(got)}, the film ${f3(film)}; off by ${miss.toFixed(3)} (bar 0.02); left ${f3(a)}, right ${f3(b)}`);
  const share = (s) => s.dyed.map((v, c) => v / read.law[0].clear[c]), sl = share(l), sr = share(r);
  // The level is held to the ring's own film too, wedges and all (38h-16dl). Until 2026-12-27 it
  // was held to the mean of the two dyes alone, which left the wedges out: that asked for a
  // darker film than the ring gives, so a film right to 0.007 stood 0.039 off, under a bar of
  // 0.04. A film fed three quarters of its dye reads 0.097 here. The control stays the nearer dye
  // alone, which no film between two dyes can be.
  const want = wl.map((v, c) => (v + wr[c]) / 2), off = Math.max(...want.map((w, c) => Math.abs((a[c] + b[c]) / 2 - w)));
  const one = Math.min(...[sl, sr].map((s) => Math.max(...s.map((v, c) => Math.abs((a[c] + b[c]) / 2 - v ** MOST_FILM)))));
  check('and its level is the whole ring\'s, both dyes and the gap between, not either one', off < 0.04 && one > 0.08, `off by ${off.toFixed(3)} (bar 0.04); from the nearer dye alone ${one.toFixed(3)}`);
}
console.log(failed ? `\n${failed} FAIL` : '\nall ok');
process.exit(failed ? 1 : 0);
