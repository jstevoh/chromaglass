/**
 * How dark a small bubble may be, with the dials a show opens with (PLAN 38h-16cu).
 *
 *   npm run bubblespecks
 *
 * In Classic every bubble under about 1.2 mm across stood as a black dot at the
 * size a show is watched at: lightness 7.5 where the liquid beside it is 36.7,
 * the same with Bubble Glow and Bubble Tint up or down. Some of that is real. In
 * focus a small ball of air in dyed liquid IS a dark dot, because it throws nearly
 * all of the lamp's light outside the lens. But a show opens with the lens focused two
 * millimeters past the bubbles, and there the lamp's own width matters: the
 * light through a point comes down a cone 0.9 mm across where it passes the
 * bubbles, so a ball under a millimeter cannot stand in the way of all of it.
 *
 * What is right is worked out here and not taken from the plate: rays are followed
 * back from the picture through the lens, past the ball or through it by Snell's and
 * Fresnel's laws, down to the lamp, with the dye's own absorption on the way. That
 * says 0.55 to 0.75 of the liquid's light over the whole ball, with a soft edge and
 * the liquid close by a little dimmer, since what fills the ball came from there. The
 * plate is held to it for five sizes, at the size a show is watched at.
 *
 * The lamp is the one the plate draws every bubble and drop with: an effective
 * aperture of 0.25, nine tenths filled (wgsl/caustic.ts PROJECTOR_NA,
 * lib/bubbleOptics.ts BUBBLE_BULB_FILL), written out again here as numbers.
 *
 * What the bars let through: the plate keeps more of a ball's own light inside it than a
 * real lens would (the fourth-power shortcut in lib/bubbleGlow.ts), so its smallest
 * balls are up to 0.09 brighter than traced. The drawing before this fix was darker by 0.3
 * and more on the four smallest, and is drawn again here to show that it misses.
 *
 * One more fault is held off, which the first draft of the fix had. The light that comes in from
 * round a bubble takes the color of the liquid it crossed. Read on the pixel's own line out of the
 * bubble, that liquid can be the hole of the bubble next door, with no dye in it, and two
 * bubbles in dark dye wore a white sliver where they face. So the brightest point of that side is
 * held to the side that faces nobody.
 */
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const DISH = 200, HALF_GAP = 1, INDEX = 1.334, NA = 0.25, FILL = 0.9;
/** Both dials are named, so what is read does not follow the defaults. */
const OFF = { bubbleGlow: 0, bubbleTint: 0 }, SHOW = { bubbleGlow: 0.5, bubbleTint: 0.7 };
/** Where Bubble Glow 0.5 focuses, mm past the bubbles: half of 4, leveling off at 8 (lib/bubbleGlow.ts). */
const PAST = 8 * Math.tanh(2 / 8);
/** Radii in mm: all balls, narrower than the 2 mm gap. */
const BALLS = [0.32, 0.4, 0.5, 0.6, 0.8].map((mm, i) => ({ u: 0.38 + 0.06 * i, v: 0.5 + 0.01 * i, mm }));
/** The ring of liquid beside a ball that lends it light, mm from its outline. */
const BESIDE = 0.4;
/** How far the plate may be from the trace, as a share of the liquid's light. */
const DISC_BAR = 0.12, BESIDE_BAR = 0.08;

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
/** The mean light between two radii, as a share of the liquid's far from the ball. */
const trace = (R, past, dye, from, to, rays = 4e5) => {
  let sum = 0, bare = 0;
  for (let i = 1; i <= rays; i++) {
    const [a, b, c] = steps.map((s) => (i * s) % 1);
    const q = Math.sqrt(from ** 2 + (to ** 2 - from ** 2) * a), m = NA * Math.sqrt(b), th = 2 * Math.PI * c;
    sum += ray(q, R, past, dye, m * Math.cos(th), m * Math.sin(th));
    bare += lamp(m) * dye;
  }
  return sum / bare;
};

/** Two flat bubbles in the dark dye, their outlines 0.5 mm apart, and how much brighter one may be where they face. */
const PAIR = [{ u: 0.5 - 3.25 / DISH, v: 0.5, mm: 3 }, { u: 0.5 + 3.25 / DISH, v: 0.5, mm: 3 }], FACING_BAR = 1.5;

/**
 * The plate as it is ('now'), with the light from round a bubble taken out again ('old'), or with
 * that light crossing the liquid on the pixel's own line ('line').
 */
const draw = async (how) => {
  const { page, close } = await openLab();
  const got = await page.evaluate(async ({ how, OFF, SHOW, BALLS, PAIR, DISH, BESIDE }) => {
    const SIZE = 384, ZOOM = 2.8125; // A pixel of a 1080 plate at zoom 1.
    const lin = (v) => (v / 255) ** 2.2;
    let cut = 0, tex = null, device = null;
    const compile = GPUDevice.prototype.createShaderModule, make = GPUDevice.prototype.createTexture;
    GPUDevice.prototype.createShaderModule = function (d) {
      if (how === 'now' || !d.code.includes('fn unshadedAt')) return compile.call(this, d);
      if (how === 'line') {
        const code = d.code.replace('lightOf(exp(rimLog / rimShare) /', () => { cut += 1; return 'lightOf(thrUse /'; });
        return compile.call(this, { ...d, code });
      }
      const code = d.code
        .replace(/bubbleSpill = unshadedAt\(/, () => { cut += 1; return 'bubbleSpill = 0.0 * unshadedAt('; })
        .replace(/\(1\.0 - unshadedAt\(/, () => { cut += 1; return '(0.0 * unshadedAt('; });
      return compile.call(this, { ...d, code });
    };
    GPUDevice.prototype.createTexture = function (d) {
      const t = make.call(this, d);
      if (d.label === 'bubble shade') { tex = t; device = this; t.destroy = () => {}; }
      return t;
    };
    await lab.create(256);
    lab.dyeDisc(0.5, 0.5, 0.45, [0.25, 1.1, 0.9], 0.9);
    lab.flush(); await lab.step(8);
    const lay = async (list) => {
      lab.solver().setBubbles(new Float32Array(list.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), list.length, new Float32Array(list.length * 4));
      await lab.step(2, { bubbleClear: 1 });
    };
    const shot = async (dial, u, v) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, saturationBoost: 1, ...dial },
      { zoom: ZOOM, macroAmount: 0, view: true, cx: u, cy: v, bubbles: 0.8, keepPlate: true }));
    const pxPerMm = (SIZE * ZOOM * 1.5) / DISH;
    const rows = [[], []];
    let hidden = 0;
    if (how !== 'line') await lay(BALLS);
    // With the dials at 0 one ball is enough: nothing here may move a byte.
    if (how !== 'line') for (const [k, dial] of [OFF, SHOW].entries()) for (const b of k ? BALLS : BALLS.slice(3, 4)) {
      const p = await shot(dial, b.u, b.v);
      const light = [0, 0, 0], n = [0, 0, 0];
      let hash = 2166136261;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const i = 4 * (y * SIZE + x), r = Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2) / pxPerMm;
        for (let c = 0; c < 3; c++) hash = Math.imul(hash ^ p[i + c], 16777619) >>> 0;
        const at = r < b.mm ? 0 : r < b.mm + BESIDE ? 1 : r > b.mm + 1 && r < b.mm + 2.5 ? 2 : -1;
        if (at < 0) continue;
        light[at] += 0.2126 * lin(p[i]) + 0.7152 * lin(p[i + 1]) + 0.0722 * lin(p[i + 2]);
        n[at] += 1;
      }
      const [disc, near, far] = light.map((v, j) => v / n[j]);
      rows[k].push({ disc: disc / far, near: near / far, far, hash });
    }
    if (tex && how === 'now') {
      const side = tex.width, row = Math.ceil((side * 2) / 256) * 256;
      const buf = device.createBuffer({ size: row * side, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [side, side]);
      device.queue.submit([enc.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      let sum = 0;
      for (const h of new Uint16Array(buf.getMappedRange())) {
        const e = (h >> 10) & 31, m = h & 1023;
        sum += e === 31 ? NaN : e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15);
      }
      hidden = (sum / side ** 2) * DISH ** 2;
    }
    // The outer third of the left bubble, on the side that faces the other one and on the side that faces nobody.
    let facing = 0, away = 0;
    if (how !== 'old') {
      await lay(PAIR);
      const p = await shot(SHOW, 0.5, 0.5);
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const dx = (x + 0.5 - SIZE / 2) / pxPerMm - (PAIR[0].u - 0.5) * DISH, dy = (y + 0.5 - SIZE / 2) / pxPerMm, r = Math.hypot(dx, dy) / PAIR[0].mm;
        if (r < 0.75 || r > 0.97 || Math.abs(dy) > 0.5 * Math.abs(dx)) continue;
        const i = 4 * (y * SIZE + x), Y = 0.2126 * lin(p[i]) + 0.7152 * lin(p[i + 1]) + 0.0722 * lin(p[i + 2]);
        if (dx > 0) facing = Math.max(facing, Y); else away = Math.max(away, Y);
      }
    }
    return { rows, cut, shade: hidden, facing: facing / away };
  }, { how, OFF, SHOW, BALLS, PAIR, DISH, BESIDE });
  await close();
  return got;
};

const now = await draw('now'), was = await draw('old'), line = await draw('line');
const f = (v) => v.toFixed(2);
for (const [i, b] of BALLS.entries()) {
  const dye = now.rows[1][i].far / 0.85; // The bare lamp is drawn at 0.85 of white.
  const disc = trace(b.mm, PAST, dye, 0, b.mm), near = trace(b.mm, PAST, dye, b.mm, b.mm + BESIDE);
  const g = now.rows[1][i], o = was.rows[1][i];
  console.log(`A ball ${b.mm} mm in radius, Glow 0.5 and Tint 0.7 (traced in focus: ${f(trace(b.mm, 0, dye, 0, b.mm))} of the liquid's light):`);
  check('it is as dark as a real one', Math.abs(g.disc - disc) <= DISC_BAR, `${f(g.disc)} of the liquid's light, ${f(disc)} traced (within ${DISC_BAR})`);
  check('  and the liquid beside it dims by what went in', Math.abs(g.near - near) <= BESIDE_BAR, `${f(g.near)} within ${BESIDE} mm of it, ${f(near)} traced (within ${BESIDE_BAR})`);
  check('  and the drawing before would have missed', was.cut === 2 && Math.abs(o.disc - disc) > DISC_BAR, `${f(o.disc)} of the liquid's light with the light from round it left out`);
}
const area = BALLS.reduce((s, b) => s + Math.PI * b.mm ** 2, 0);
check('what the bubbles hide is their own area, no more and no less', Math.abs(now.shade / area - 1) <= 0.01, `${now.shade.toFixed(3)} square mm of lamp hidden, ${area.toFixed(3)} of bubble (within 1%)`);
check('with both dials at 0 the picture is byte for byte what it was', was.cut === 2 && now.rows[0].every((r, i) => r.hash === was.rows[0][i].hash) && now.rows[1].every((r, i) => r.hash !== was.rows[1][i].hash), 'and with them up it is not');
check('two bubbles have no white sliver where they face', now.facing <= FACING_BAR, `its brightest point is ${f(now.facing)} times the other side's (bar ${FACING_BAR})`);
check('  and with the liquid read on the pixel\'s own line they would', line.cut === 1 && line.facing > FACING_BAR, `${f(line.facing)} times`);
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
