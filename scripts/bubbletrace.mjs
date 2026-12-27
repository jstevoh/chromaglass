/**
 * A ray trace of one small ball of air in dyed liquid, for the checks that hold the plate to a real one
 * (`bubblespecks`, `bubblethrough`; PLAN 38h-16cu, 38h-16cw). Plain numbers, no plate: rays are followed back from a
 * point of the picture through the lens, past the ball or through it by Snell's and Fresnel's laws, down to the lamp,
 * with the dye's own absorption on the way. A ball is one narrower than the gap, resting under the top glass.
 */

/** The gap's half in mm, water, and the projector's lens and how much of it the lamp fills, written out again: a number changed by mistake in the app must not move both sides. */
const HALF_GAP = 1, INDEX = 1.334, NA = 0.25, FILL = 0.9;
/** Where Bubble Glow 0.5 focuses, mm past the bubbles: half of 4, leveling off at 8 (lib/bubbleGlow.ts). */
export const PAST = 8 * Math.tanh(2 / 8);
/** What each channel weighs in light. */
export const LUMA = [0.2126, 0.7152, 0.0722];

/** Even points on 0..1 in four directions at once (a Kronecker sequence): the same answer every run. */
const G = 1.1673039782614187;
const steps = [1, 2, 3].map((k) => (1 / G) ** k % 1);
const lamp = (sine) => (sine < NA * FILL ? 0.92 / FILL ** 2 : 0) + (sine < NA * 2.36 ? 0.08 / 2.36 ** 2 : 0);
const pass = (ci, ct, n) => 1 - (((n * ci - ct) / (n * ci + ct)) ** 2 + ((ci - n * ct) / (ci + n * ct)) ** 2) / 2;
/** The light at one ray's end: a point `q` mm from the ball's middle on the focus plane, through the lens at sine (sx, sy). */
const ray = (q, R, past, dye, sx, sy) => {
  const m = Math.hypot(sx, sy), sz = Math.sqrt(1 - m * m);
  const x = q - (past * sx) / sz, y = (-past * sy) / sz;
  if (Math.hypot(x, y) >= R) return lamp(m) * dye;
  const l = [sx / INDEX, sy / INDEX, 0];
  l[2] = Math.sqrt(1 - l[0] ** 2 - l[1] ** 2);
  const along = x * l[0] + y * l[1], up = -along + Math.sqrt(along ** 2 - x * x - y * y + R * R);
  const top = [x + up * l[0], y + up * l[1], up * l[2]], n = top.map((v) => v / R);
  // Into the ball from above, going back toward the lamp.
  const ci = l[0] * n[0] + l[1] * n[1] + l[2] * n[2], s2 = INDEX ** 2 * (1 - ci * ci);
  if (s2 >= 1) return 0;
  const ct = Math.sqrt(1 - s2), w = l.map((v, j) => -INDEX * v + (INDEX * ci - ct) * n[j]);
  const across = -2 * (top[0] * w[0] + top[1] * w[1] + top[2] * w[2]);
  const foot = top.map((v, j) => v + across * w[j]), n2 = foot.map((v) => -v / R);
  const c2 = -(w[0] * n2[0] + w[1] * n2[1] + w[2] * n2[2]), c3 = Math.sqrt(1 - (1 - c2 * c2) / INDEX ** 2);
  const z = w.map((v, j) => v / INDEX + (c2 / INDEX - c3) * n2[j]);
  const sine = INDEX * Math.hypot(z[0], z[1]);
  if (z[2] >= 0 || sine >= 1) return 0;
  // The ball rests under the top glass, so the dye is what lies over its shoulder and under its foot.
  const wet = (R - top[2]) / l[2] + (2 * HALF_GAP - R + foot[2]) / -z[2];
  return lamp(sine) * pass(ci, ct, INDEX) ** 2 * dye ** (wet / (2 * HALF_GAP));
};
/** One color's mean light between two radii, as a share of the liquid's far from the ball. */
const traceOne = (R, past, dye, from, to, rays = 1e5) => {
  let sum = 0, bare = 0;
  for (let i = 1; i <= rays; i++) {
    const [a, b, c] = steps.map((s) => (i * s) % 1);
    const q = Math.sqrt(from ** 2 + (to ** 2 - from ** 2) * a), m = NA * Math.sqrt(b), th = 2 * Math.PI * c;
    sum += ray(q, R, past, dye, m * Math.cos(th), m * Math.sin(th));
    bare += lamp(m) * dye;
  }
  return sum / bare;
};
/** The same in light, each color through its own dye. */
export const trace = (R, past, dye, from, to) => {
  const light = dye.map((d, c) => LUMA[c] * d);
  return dye.reduce((s, d, c) => s + light[c] * traceOne(R, past, d, from, to), 0) / light.reduce((a, b) => a + b, 0);
};
