/**
 * A bubble over two dyes, and the width of its rim, held to a ray trace of the
 * same dish (PLAN 38h-16cw, 38h-16ar).
 *
 *   npm run bubbledyes
 *
 * Two faults the other bubble checks could not see, because each of them stands
 * its bubbles in one even dye and reads the light in whole discs and thirds:
 *
 *   - A small bubble bends its light sideways by more than its own width, so in
 *     the picture that light has come through the dye beside it. The plate
 *     tinted it with the dye on the pixel's own line. In one dye the two are the
 *     same. Where two dyes meet the bubble broke into gray and lilac wedges, and
 *     what had hidden them was a shortcut that bunched the light in the middle,
 *     which was the orange dot in Classic's smallest bubbles.
 *   - The light a bubble bends was blurred by a lamp eleven times narrower than
 *     the lamp the rest of the plate is lit by. A wide bubble was a white coin
 *     with a hard edge in a thick dark ring; under the real lamp the coin
 *     melts into the ring from the middle out.
 *
 * What is right is worked out here from the geometry, Snell's law, Fresnel's and
 * the dye the plate shows with no bubble in it, sharing nothing with the shader:
 * for each point of the picture, rays through the whole of the lens, back past the
 * bubble or through it (a ball under the top glass, or a disc with a half round
 * wall from glass to glass), to the lamp, with each stretch of liquid read off the
 * plate where that stretch is. It leaves out what the plate also draws: the layer's
 * own glow in the trapped ring, a few levels, and the film a flat bubble leaves on
 * the glass, which is why the wide bubbles are read with Bubble Tint at 0.
 *
 * The control is the plate as it was, its three faults put back together: the narrow
 * lamp, the bunching and the dye on the pixel's own line.
 */
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** The dish in mm, water, and the projector's lens and lamp, written out again: a number changed by mistake must not move both sides. */
const DISH = 200, HALF_GAP = 1, INDEX = 1.334, NA = 0.25, FILL = 0.9;
/** Where Bubble Glow 0.5 focuses, mm past the bubbles (lib/bubbleGlow.ts). */
const PAST = 8 * Math.tanh(2 / 8);
/** Radii in mm. Both dials are named, so what is read does not follow the defaults. */
const SMALL = { dial: { bubbleGlow: 0.5, bubbleTint: 0.7 }, u: 0.35, balls: [0.32, 0.4, 0.5, 0.6, 0.8].map((mm, i) => ({ u: 0.3273 + 0.012 * i, v: 0.5 + 0.002 * (i % 3), mm })) };
const WIDE = { dial: { bubbleGlow: 0.5, bubbleTint: 0 }, u: 0.65, balls: [1.2, 1.6, 2.4].map((mm, i) => ({ u: 0.6243 + 0.024 * i, v: 0.5 + 0.002 * i, mm })) };
/** Colors over a small bubble may miss the traced ones by this many levels of 255 (root mean square); it reads 4 to 6, and the plate before 15 to 27. */
const COLOR_BAR = 14;
/**
 * A wide bubble's light a tenth of its radius at a time, as a share of the lamp's: the worst tenth. The middle size has
 * a bar of its own, because the landing bends every ray at the bubble's middle plane and a flat bubble has two faces:
 * the lamp has a millimetre further to spread from the far one, and when the window is about as wide as that spread
 * (0.6 mm in radius for 0.67) its middle loses a fifth of its light that the plate still draws, 0.96 for 0.78. It is
 * a shortcut the plate names (wgsl/bubbleCaustic.ts), smaller than the fault this holds off and in the plan by itself.
 */
const RIM_BAR = { 1.2: 0.1, 1.6: 0.2, 2.4: 0.1 };
const SIZE = 768, ZOOM = 8, PX = (SIZE * ZOOM * 1.5) / DISH;

const draw = async (old) => {
  const { page, close } = await openLab();
  const got = await page.evaluate(async ({ old, SMALL, WIDE, DISH, SIZE, ZOOM }) => {
    let cut = 0;
    const compile = GPUDevice.prototype.createShaderModule;
    GPUDevice.prototype.createShaderModule = function (d) {
      if (!old) return compile.call(this, d);
      let code = d.code;
      for (const [a, b] of [
        // The liquid caustics' lamp, a half angle of 0.02 for this one's 0.225, and a ball's share of the throw.
        ['let disc = abs(P.throwUv)', 'let disc = 0.089 * pow(min(d.z / halfGap, 1.0), 4.0) * abs(P.throwUv)'],
        ['P.throwUv * sent(', 'P.throwUv * pow(min(d.z / halfGap, 1.0), 4.0) * sent('],
        ['P.throwUv * mid.x', 'P.throwUv * pow(min(d.z / halfGap, 1.0), 4.0) * mid.x'],
        ['landedThr = mix(max(exp(rimLog / rimShare), vec3f(1e-4)), thrUse, toRim);', 'landedThr = thrUse;'],
      ]) if (code.includes(a)) { cut += 1; code = code.replaceAll(a, b); }
      return compile.call(this, { ...d, code });
    };
    await lab.create(384);
    await lab.step(4);
    const shot = async (g) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, saturationBoost: 1, ...g.dial },
      { zoom: ZOOM, macroAmount: 0, view: true, cx: g.u, cy: 0.5, bubbles: 0.8, keepPlate: true }));
    const all = async () => [await shot(SMALL), await shot(WIDE)];
    const bare = await all();
    // Two dyes in a chequer of 2.4 mm, so every bubble stands across an edge of it.
    const dyes = [[0.2, 0.6, 0.5], [0.5, 0.2, 0.15]];
    for (const g of [SMALL, WIDE]) for (let k = -5; k <= 5; k++) for (let j = -5; j <= 5; j++) lab.dyeDisc(g.u + k * 0.012, 0.5 + j * 0.012, 0.0075, dyes[(k + j) & 1], 0.6);
    lab.flush(); await lab.step(4);
    const dye = await all();
    const balls = [...SMALL.balls, ...WIDE.balls];
    lab.solver().setBubbles(new Float32Array(balls.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), balls.length, new Float32Array(balls.length * 4));
    await lab.step(2, { bubbleClear: 1 });
    const text = (list) => list.map((p) => { let s = ''; for (let i = 0; i < p.length; i += 32768) s += String.fromCharCode(...p.subarray(i, i + 32768)); return btoa(s); });
    // Drawn before the count is read: the bubbles' own shader is compiled at the first picture that has one.
    const plate = await all();
    return { cut, bare: text(bare), dye: text(dye), plate: text(plate) };
  }, { old, SMALL, WIDE, DISH, SIZE, ZOOM });
  await close();
  for (const k of ['bare', 'dye', 'plate']) got[k] = got[k].map((s) => Buffer.from(s, 'base64'));
  return got;
};

const LIN = Float64Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2);
/** The bulb and the condenser's glow, by the sine of a ray in the room. */
const lamp = (sine) => (sine < NA * FILL ? 0.92 / FILL ** 2 : 0) + (sine < NA * 2.36 ? 0.08 / 2.36 ** 2 : 0);
const pass = (ci, ct, n) => 1 - (((n * ci - ct) / (n * ci + ct)) ** 2 + ((ci - n * ct) / (ci + n * ct)) ** 2) / 2;
/** Points of the lens, the same for every pixel: a sunflower's, each as much of it as the next. */
const LENS = Array.from({ length: 160 }, (_, k) => { const m = NA * Math.sqrt((k + 0.5) / 160), a = k * 2.399963; return [m * Math.cos(a), m * Math.sin(a), m]; });
const WHOLE = LENS.reduce((s, [, , m]) => s + lamp(m), 0);

/**
 * The three colors at (x, y) mm from the middle of a bubble of radius R, a share of the lamp's
 * light. `fog(x, y, out, w)` adds w gaps of the liquid at a place to out, each color as a power of e.
 * Depth runs down from the top glass, so z is never above 0.
 */
const trace = (X, Y, R, fog) => {
  const round = Math.min(R, HALF_GAP), flat = R - round, mid = -round, sum = [0, 0, 0];
  const away = (x, y, z) => { const r = Math.hypot(x, y); return Math.hypot(Math.max(r - flat, 0), z - mid) - round; };
  const facing = (x, y, z) => { const r = Math.hypot(x, y), k = Math.max(r - flat, 0) / Math.max(r, 1e-9), l = Math.hypot(x * k, y * k, z - mid); return [(x * k) / l, (y * k) / l, (z - mid) / l]; };
  for (const [sx, sy, m] of LENS) {
    const sz = Math.sqrt(1 - m * m), x = X - (PAST * sx) / sz, y = Y - (PAST * sy) / sz, through = [0, 0, 0];
    const add = (light) => { for (let c = 0; c < 3; c++) sum[c] += light * Math.exp(through[c]); };
    // Back down into the liquid, set so that a ray with no bubble in its way crosses the bubble's middle depth at (x, y).
    const d = [-sx / INDEX, -sy / INDEX, 0]; d[2] = -Math.sqrt(1 - d[0] ** 2 - d[1] ** 2);
    const p = [x - (d[0] / d[2]) * mid, y - (d[1] / d[2]) * mid, 0];
    let t = 0, near = away(...p);
    for (let i = 0; i < 80 && near > 2e-4 && t < 3; i++) { t += near; near = away(p[0] + t * d[0], p[1] + t * d[1], t * d[2]); }
    if (near > 2e-4) { fog(x, y, through, 1); add(lamp(m)); continue; }
    const a = p.map((v, i) => v + t * d[i]), n = facing(...a);
    const ci = -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]), s2 = INDEX ** 2 * (1 - ci * ci);
    if (ci <= 0 || s2 >= 1) continue; // Trapped: what it sees is the layer's own glow, which is not the lamp's.
    const ct = Math.sqrt(1 - s2), w = d.map((v, i) => INDEX * v + (INDEX * ci - ct) * n[i]);
    let u = 2e-3;
    for (let i = 0; i < 80; i++) { const s = -away(a[0] + u * w[0], a[1] + u * w[1], a[2] + u * w[2]); if (s < 1e-4) break; u += s; }
    const b = a.map((v, i) => v + u * w[i]), n2 = facing(...b).map((v) => -v);
    const c2 = Math.min(1, -(w[0] * n2[0] + w[1] * n2[1] + w[2] * n2[2])), c3 = Math.sqrt(1 - (1 - c2 * c2) / INDEX ** 2);
    const z = w.map((v, i) => v / INDEX + (c2 / INDEX - c3) * n2[i]), sine = INDEX * Math.hypot(z[0], z[1]);
    if (c2 <= 0 || z[2] >= 0 || sine >= 1) continue;
    const under = Math.max(0, 2 * HALF_GAP + b[2]) / -z[2];
    // Each stretch of liquid at its own middle: over the bubble, and under it.
    fog(p[0] + (t / 2) * d[0], p[1] + (t / 2) * d[1], through, t / (2 * HALF_GAP));
    fog(b[0] + (under / 2) * z[0], b[1] + (under / 2) * z[1], through, under / (2 * HALF_GAP));
    add(lamp(sine) * pass(ci, ct, INDEX) ** 2);
  }
  return sum.map((v) => v / WHOLE);
};

const [now, was] = await Promise.all([draw(false), draw(true)]);
const f = (v) => v.toFixed(2);
/** What a bubble's disc reads, on the plate as it is, as it was, and traced: color missed by, and light by tenths of the radius. */
const read = (g, k, b) => {
  const cx = SIZE / 2 + (b.u - g.u) * DISH * PX, cy = SIZE / 2 - (b.v - 0.5) * DISH * PX, r = b.mm * PX, step = r > 60 ? 4 : r > 40 ? 3 : 2;
  const at = (v) => Math.min(SIZE - 1, Math.max(0, Math.round(v)));
  const fog = (x, y, out, w) => {
    const i = 4 * (at(cy + y * PX - 0.5) * SIZE + at(cx + x * PX - 0.5));
    for (let c = 0; c < 3; c++) out[c] += w * Math.log(Math.min(1, Math.max(1e-3, LIN[now.dye[k][i + c]] / Math.max(LIN[now.bare[k][i + c]], 1e-3))));
  };
  const tenths = [0, 1, 2].map(() => new Float64Array(10)), n = new Float64Array(10), off = [0, 0];
  let count = 0;
  for (let y = Math.floor(cy - r); y <= cy + r; y += step) for (let x = Math.floor(cx - r); x <= cx + r; x += step) {
    const dx = (x + 0.5 - cx) / PX, dy = (y + 0.5 - cy) / PX, q = Math.hypot(dx, dy) / b.mm;
    if (q >= 1) continue;
    const i = 4 * (y * SIZE + x), true3 = trace(dx, dy, b.mm, fog), bin = Math.floor(q * 10);
    n[bin] += 3; count += 3;
    for (let c = 0; c < 3; c++) {
      const one = LIN[now.bare[k][i + c]];
      for (const [j, p] of [now, was].entries()) { off[j] += (p.plate[k][i + c] - 255 * (true3[c] * one) ** (1 / 2.2)) ** 2; tenths[j][bin] += LIN[p.plate[k][i + c]] / one; }
      tenths[2][bin] += true3[c];
    }
  }
  const rows = tenths.map((t) => Array.from(t, (v, i) => v / n[i]));
  return { off: off.map((v) => Math.sqrt(v / count)), rows, worst: [0, 1].map((j) => Math.max(...rows[j].map((v, i) => Math.abs(v - rows[2][i])))) };
};

for (const b of SMALL.balls) {
  const { off } = read(SMALL, 0, b);
  check(`a ball ${b.mm} mm in radius across two dyes has the colors of a real one`, off[0] <= COLOR_BAR, `${off[0].toFixed(1)} levels from the traced ones (within ${COLOR_BAR})`);
  check('  and drawn as it was it had not', off[1] > COLOR_BAR, `${off[1].toFixed(1)} levels`);
}
for (const b of WIDE.balls) {
  const { rows, worst } = read(WIDE, 1, b);
  console.log(`Light from the middle of a bubble ${b.mm} mm in radius to its rim, a tenth at a time:`);
  for (const [i, name] of ['the plate', 'as it was', 'traced'].entries()) console.log(`     ${name.padEnd(10)} ${rows[i].map(f).join(' ')}`);
  check('its white middle melts into its ring as a real one\'s does', worst[0] <= RIM_BAR[b.mm], `at worst ${f(worst[0])} of the lamp's light from the trace (within ${RIM_BAR[b.mm]})`);
  check('  and drawn as it was it did not', worst[1] > RIM_BAR[b.mm], `${f(worst[1])}`);
}
check('the control put all three faults back', was.cut >= 4, `${was.cut} places`);
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
