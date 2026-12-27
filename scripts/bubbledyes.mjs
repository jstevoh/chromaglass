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
 *     the picture that light has come through the dye beside it, just past its
 *     rim. The plate tinted it, and the light round it, with dye read 1.4 mm out, which
 *     for a ball half a millimeter across is the next dye's. In one dye the two are the
 *     same. Where two dyes meet the bubble broke into gray and lilac wedges, and
 *     what had hidden them was a shortcut that bunched the light in the middle,
 *     which was the orange dot in Classic's smallest bubbles.
 *   - The light a bubble bends was blurred by a lamp eleven times narrower than
 *     the lamp the rest of the plate is lit by. A wide bubble was a white coin
 *     with a hard edge in a thick dark ring; under the real lamp the coin
 *     melts into the ring from the middle out.
 *
 * What is right is worked out here from the geometry, Snell's law and Fresnel's:
 * for each point of the picture, rays through the whole of the lens, back past the
 * bubble or through it (a ball under the top glass, or a disc with a half round
 * wall from glass to glass), to the lamp, with each stretch of liquid read off the
 * plate where that stretch is. It shares no code with the shader, and three facts:
 * the dye, read off the plate with no bubble in it; the 2.2 curve that turns a picture's
 * levels into light; and that the lens focuses a stated distance past the bubble's own
 * middle depth. A fault in one of those it cannot see. It leaves out what the plate also draws: the layer's
 * own glow in the trapped ring, a few levels, and the film a flat bubble leaves on
 * the glass, which is why the wide bubbles are read with Bubble Tint at 0.
 *
 * The controls are the plate as it was, and the small balls with the lamp's faults or
 * the dye's put back alone, each of which has to miss on every ball.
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
const DIAL = { bubbleGlow: 0.5, bubbleTint: 0.7 };
const five = (u, shift) => ({ dial: DIAL, u, balls: [0.32, 0.4, 0.5, 0.6, 0.8].map((mm, i) => ({ u: u - 0.0227 + shift + 0.012 * i, v: 0.5 + 0.002 * (i % 3), mm })) });
/** The first five stand a little inside a patch of dye, so the next dye is what their light came through; the other five stand on the edge itself, where the wedges were. */
const INSIDE = five(0.35, 0), ACROSS = five(0.5, 0.0047);
const WIDE = { dial: { bubbleGlow: 0.5, bubbleTint: 0 }, u: 0.65, balls: [1.2, 1.6, 2.4].map((mm, i) => ({ u: 0.6243 + 0.024 * i, v: 0.5 + 0.002 * i, mm })) };
/**
 * Colors over a bubble may miss the traced ones by this many levels of 255 (root mean square): over the whole of a small
 * one, over its worst sixth, and over a wide one. They read 4 to 7, 5 to 9 and 10 to 12; the plate before read 24 to 35,
 * 28 to 41 and 17 to 19, and either fault put back alone passes one of the first two on every ball.
 */
const COLOR_BAR = 10, WEDGE_BAR = 14, WIDE_COLOR_BAR = 14;
/**
 * A wide bubble's light a tenth of its radius at a time, as a share of the lamp's: the worst tenth. The middle size has
 * a bar of its own, because the landing bends every ray at the bubble's middle plane and a flat bubble has two faces:
 * the lamp has a millimetre further to spread from the far one, and when the window is about as wide as that spread
 * (0.6 mm in radius for 0.67) its middle loses a fifth of its light that the plate still draws, 0.96 for 0.78. It is
 * a shortcut the plate names (wgsl/bubbleCaustic.ts), smaller than the fault this holds off and in the plan by itself.
 */
const tenths = (middle) => Array.from({ length: 10 }, (_, i) => (i < 3 ? middle : 0.1));
const RIM_BAR = { 1.2: tenths(0.1), 1.6: tenths(0.2), 2.4: tenths(0.1) };
const SIZE = 768, ZOOM = 8, PX = (SIZE * ZOOM * 1.5) / DISH;

/** The places the faults go back in, by the name of the control that draws them. */
const NARROW = [
  // The liquid caustics' lamp, a half angle of 0.02 for this one's 0.225, and a ball's share of the throw.
  ['let disc = abs(P.throwUv)', 'let disc = 0.089 * pow(min(d.z / halfGap, 1.0), 4.0) * abs(P.throwUv)'],
  ['P.throwUv * sent(', 'P.throwUv * pow(min(d.z / halfGap, 1.0), 4.0) * sent('],
  ['P.throwUv * mid.x', 'P.throwUv * pow(min(d.z / halfGap, 1.0), 4.0) * mid.x'],
];
const FAR = ['let ringOut = select(ringFar, mix(ringNear, ringFar, toRim), landedHere > 0.0 && ballSide);', 'let ringOut = ringFar;'];
const OWN = ['landedThr = mix(max(exp(rimLog / rimShare), vec3f(1e-4)), thrUse, toRim);', 'landedThr = thrUse;'];
/**
 * Each control and the bubbles it is drawn on. The dye on the pixel's own line has none to itself: with the ring read
 * close to the rim the two are the same dye, and put back alone it moved no ball by more than half a level.
 */
const FAULTS = { now: [], lamp: NARROW, far: [FAR], was: [...NARROW, FAR, OWN] };

const draw = async (how) => {
  const { page, close } = await openLab();
  const got = await page.evaluate(async ({ how, faults, GROUPS, DISH, SIZE, ZOOM }) => {
    const cut = faults.map(() => 0);
    const compile = GPUDevice.prototype.createShaderModule;
    GPUDevice.prototype.createShaderModule = function (d) {
      let code = d.code;
      for (const [i, [a, b]] of faults.entries()) if (code.includes(a)) { cut[i] += 1; code = code.replaceAll(a, b); }
      return compile.call(this, { ...d, code });
    };
    await lab.create(384);
    await lab.step(4);
    const all = async () => {
      const out = [];
      for (const g of GROUPS) {
        const p = new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, saturationBoost: 1, ...g.dial },
          { zoom: ZOOM, macroAmount: 0, view: true, cx: g.u, cy: 0.5, bubbles: 0.8, keepPlate: true }));
        let s = '';
        for (let i = 0; i < p.length; i += 32768) s += String.fromCharCode(...p.subarray(i, i + 32768));
        out.push(btoa(s));
      }
      return out;
    };
    // The plate with no bubble in it is the same in every control: only the first draws it.
    const bare = how === 'now' ? await all() : [];
    // Two dyes in a chequer of 2.4 mm.
    const dyes = [[0.2, 0.6, 0.5], [0.5, 0.2, 0.15]];
    for (const g of GROUPS) for (let k = -5; k <= 5; k++) for (let j = -5; j <= 5; j++) lab.dyeDisc(g.u + k * 0.012, 0.5 + j * 0.012, 0.0075, dyes[(k + j) & 1], 0.6);
    lab.flush(); await lab.step(4);
    const dye = how === 'now' ? await all() : [];
    const balls = GROUPS.flatMap((g) => g.balls);
    lab.solver().setBubbles(new Float32Array(balls.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), balls.length, new Float32Array(balls.length * 4));
    await lab.step(2, { bubbleClear: 1 });
    // Drawn before the count is read: the bubbles' own shader is compiled at the first picture that has one.
    const plate = await all();
    return { cut, bare, dye, plate };
  }, { how, faults: FAULTS[how], GROUPS: how === 'lamp' || how === 'far' ? [INSIDE, ACROSS] : [INSIDE, ACROSS, WIDE], DISH, SIZE, ZOOM });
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

/** Three browsers at once is what a runner's four cores carry; the first also draws the plate with no bubble. */
const NAMES = Object.keys(FAULTS), drawn = {};
{
  const left = [...NAMES];
  await Promise.all([0, 1, 2].map(async () => { while (left.length) { const how = left.shift(); drawn[how] = await draw(how); } }));
}
const now = drawn.now;
const f = (v) => v.toFixed(2), f1 = (v) => v.toFixed(1);
/**
 * What a bubble's disc reads in each drawing and traced: how far its colors miss over the whole disc and over the worst
 * sixth of it by angle (a wedge is a sixth or so, and a good rest of the disc would average it away), and its light by
 * tenths of the radius.
 */
const read = (g, k, b) => {
  const cx = SIZE / 2 + (b.u - g.u) * DISH * PX, cy = SIZE / 2 - (b.v - 0.5) * DISH * PX, r = b.mm * PX, step = r > 60 ? 4 : r > 40 ? 3 : 2;
  const at = (v) => Math.min(SIZE - 1, Math.max(0, Math.round(v)));
  const fog = (x, y, out, w) => {
    const i = 4 * (at(cy + y * PX - 0.5) * SIZE + at(cx + x * PX - 0.5));
    for (let c = 0; c < 3; c++) out[c] += w * Math.log(Math.min(1, Math.max(1e-3, LIN[now.dye[k][i + c]] / Math.max(LIN[now.bare[k][i + c]], 1e-3))));
  };
  const got = Object.fromEntries([...NAMES, 'traced'].map((name) => [name, { tenths: new Float64Array(10), sixths: new Float64Array(6) }]));
  const names = NAMES.filter((name) => drawn[name].plate[k]);
  const n = new Float64Array(10), inSixth = new Float64Array(6);
  for (let y = Math.floor(cy - r); y <= cy + r; y += step) for (let x = Math.floor(cx - r); x <= cx + r; x += step) {
    const dx = (x + 0.5 - cx) / PX, dy = (y + 0.5 - cy) / PX, q = Math.hypot(dx, dy) / b.mm;
    if (q >= 1) continue;
    const i = 4 * (y * SIZE + x), true3 = trace(dx, dy, b.mm, fog), bin = Math.floor(q * 10);
    const sixth = Math.min(5, Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 6));
    n[bin] += 3; inSixth[sixth] += 3;
    for (let c = 0; c < 3; c++) {
      const one = LIN[now.bare[k][i + c]], want = 255 * (true3[c] * one) ** (1 / 2.2);
      for (const name of names) {
        const v = drawn[name].plate[k][i + c];
        got[name].sixths[sixth] += (v - want) ** 2; got[name].tenths[bin] += LIN[v] / one;
      }
      got.traced.tenths[bin] += true3[c];
    }
  }
  const count = inSixth.reduce((s, v) => s + v, 0);
  for (const o of Object.values(got)) {
    o.off = Math.sqrt(o.sixths.reduce((s, v) => s + v, 0) / count);
    o.wedge = Math.max(...Array.from(o.sixths, (v, i) => Math.sqrt(v / inSixth[i])));
    o.rows = Array.from(o.tenths, (v, i) => v / n[i]);
  }
  return got;
};
const right = (o) => o.off <= COLOR_BAR && o.wedge <= WEDGE_BAR;
const said = (o) => `${f1(o.off)} levels over the whole of it, ${f1(o.wedge)} over its worst sixth`;

for (const [k, g] of [INSIDE, ACROSS].entries()) for (const b of g.balls) {
  const got = read(g, k, b);
  check(`a ball ${b.mm} mm in radius ${k ? 'across the edge of two dyes' : 'close to the next dye'} has the colors of a real one`, right(got.now), `off by ${said(got.now)} (within ${COLOR_BAR} and ${WEDGE_BAR})`);
  check('  and drawn as it was it had not', !right(got.was), said(got.was));
  check('  nor with the narrow, bunched lamp alone', !right(got.lamp), said(got.lamp));
  check('  nor with its dye read far out alone', !right(got.far), said(got.far));
}
for (const b of WIDE.balls) {
  const got = read(WIDE, 2, b), bar = RIM_BAR[b.mm];
  const miss = (o) => o.rows.map((v, i) => Math.abs(v - got.traced.rows[i]));
  const holds = (o) => miss(o).every((v, i) => v <= bar[i]);
  console.log(`Light from the middle of a bubble ${b.mm} mm in radius to its rim, a tenth at a time:`);
  for (const [name, o] of [['the plate', got.now], ['as it was', got.was], ['traced', got.traced]]) console.log(`     ${name.padEnd(10)} ${o.rows.map(f).join(' ')}`);
  check('its white middle melts into its ring as a real one\'s does', holds(got.now), `at worst ${f(Math.max(...miss(got.now)))} of the lamp's light from the trace (within ${bar[0]} in the middle, ${bar[9]} at the rim)`);
  check('  and drawn as it was it did not', !holds(got.was), f(Math.max(...miss(got.was))));
  check('  and its colors are the trace\'s', got.now.off <= WIDE_COLOR_BAR && got.was.off > WIDE_COLOR_BAR, `off by ${f1(got.now.off)} levels, ${f1(got.was.off)} as it was (within ${WIDE_COLOR_BAR})`);
}
for (const [how, faults] of Object.entries(FAULTS)) if (faults.length) check(`the control "${how}" put its fault back`, drawn[how].cut.every((n) => n > 0), `${drawn[how].cut.join(', ')} places`);
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
