/**
 * The light a bubble bends, held to a ray trace that shares no code with it
 * (PLAN 38h-16ap).
 *
 *   npm run bubblecaustic
 *
 * Bubble Glow focuses the projector a little past the bubbles, and the plate
 * then draws where each bubble's bent light lands (src/gpu/wgsl/bubbleCaustic.ts):
 * rings of its wall, moved along the radius and drawn as bright as they are
 * squeezed. That is light moved about, so the ways it can be wrong are the ways
 * a sum can be: a ring landing at the wrong place, a ring's light counted twice
 * or lost where rays cross, light the lens could never take in. A glow that is
 * simply too bright looks better than a right one, so the eye is no judge here.
 *
 * What it is held to: the trace below, written from the geometry and Snell's
 * law alone. The bubble is a solid with a half round wall in a layer of liquid
 * two millimetres deep. A ray comes down at radius r, meets the wall at its own
 * height, crosses the air, leaves by the wall's other face, goes on through the
 * liquid to the glass and out into the room, and is read where it crosses the
 * plane the lens is focused on. The shader bends the whole ray at the bubble's
 * middle plane, a shortcut it states, so the two agree closely on the real lens
 * and less closely once the dial has opened the lens far past a real one. The
 * bars sit between what the two read (up to 0.002 and 0.009 of the bubble's light) and
 * the nearest a wrong focus comes (0.022 and 0.087).
 *
 * What is read: the pass's own target, on the app's own plate in the lab, at two
 * dial values, for three bubbles that sit off the plate's middle by different
 * amounts both ways (a picture mirrored or with its axes swapped finds nothing
 * where they are). Light is counted inside circles round each one, as a share of
 * the lamp's light that falls on the bubble's own disc.
 *
 * Controls: the same trace focused as far the other way, and focused dead on the
 * bubble (the plate before the dial), have to miss the same bars.
 *
 * Two more bubbles the first three cannot speak for. One stands in oil, whose
 * index bends the same wall differently: the trace is run with oil's, and water's
 * has to miss. One has a lobed outline, turned so its mirror image is another
 * shape: its light, counted by angle, has to follow the outline and not the mirror.
 *
 * Projector Focus is held to the same trace, both ways, each missing the other's:
 * "the picture changes" passed a plate that focused every rack the wrong way.
 *
 * Then the picture itself. Drawn again on the same plate with the dial back at 0
 * it is byte for byte the picture from before the dial was touched, and at a half
 * the dark ring is lifted. Last, on an even grey dish, where nothing but the
 * bubble can make one side differ from another: at the end of the dial the dye
 * just outside is brighter by what the trace lands there, on all four sides. (A
 * plate that drew the light four times over, shifted it or turned it about read
 * as "brighter" on the coloured dish and passed.)
 */
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// The plate, in millimetres. Written here and not read from the app: a dish changed by mistake must not move both sides.
const DISH = 200;
const HALF_GAP = 1;
const CELL = DISH / 192;
/** Water at the green line (587 nm), 20 C. */
const N = 1.333;
/** The app's oil at the green line it draws with (546 nm). */
const N_OIL = 1.472;
/** The projector's lens and the bulb's picture in it, as sines. */
const LENS = 0.25;
const BULB = 0.9 * LENS;
/** The dial's two readings: how far past the bubble it focuses, 8 tanh(4 dial / 8) mm, and the aperture; and the bubbles (in cells) whose light a lamp eleven times narrower would land more than the bar away. A wide one's hardly moves: 0.006. */
const DIALS = [
  { dial: 0.5, throwMm: 1.959, na: 0.25, bar: 0.01, narrow: [0.8, 3], name: 'on the real lens (Bubble Glow 0.5)' },
  { dial: 1, throwMm: 3.697, na: 0.95, bar: 0.02, narrow: [3], name: 'on the lens opened past real (Bubble Glow 1)' },
];
/** Bubbles: a small ball, a ball's worth over the gap, a wide pancake. */
const BUBBLES = [
  { u: 0.41, v: 0.36, cells: 0.8 },
  { u: 0.63, v: 0.42, cells: 3 },
  { u: 0.47, v: 0.68, cells: 8 },
].map((b) => ({ ...b, mm: b.cells * CELL }));
/** In a pool of oil, and with an outline of five lobes: (depth, count, turn, sway), as the solver hands them over. */
const IN_OIL = { u: 0.76, v: 0.7, cells: 3, mm: 3 * CELL };
const LOBED = { u: 0.29, v: 0.57, cells: 5, mm: 5 * CELL, rim: [0.6, 5, 1, 0] };
const SECTORS = 30;
/** Projector Focus's two readings, a twentieth of its travel each way: 0.05 of 1.5 projector racks of 183 mm is 13.7 mm, eased to 8 tanh(13.7 / 8) mm, on the real lens. */
const RACKS = [
  { focus: 0.55, throwMm: 7.499, name: 'toward the wall' },
  { focus: 0.45, throwMm: -7.499, name: 'toward the lamp' },
];
/** The outline's radius at an angle, over the plain one: the five fold shape lib/bubbles.ts draws, written out again so a turned or mirrored read cannot agree with itself. */
function lobes(th, [depth, count, turn]) {
  const warped = th + (0.3 * Math.sin(th + 1.3 * turn)) / count;
  const lobe = (0.5 + 0.5 * Math.cos(count * warped + turn)) ** 5;
  const long = 1 + 0.25 * Math.sin(th + 2.3 * turn) + 0.2 * Math.sin(2 * th + 1.7 * turn);
  return Math.sqrt(Math.max(0.05, 1 + depth * 1.8 * (lobe * long - 63 / 256)));
}
/**
 * Circles the light is counted in, in millimetres. Four of them stand inside the
 * wall's own depth, because that is the only place the real lens moves a big
 * bubble's light: counted at the outline and past it alone, an 8 cell bubble
 * focused the wrong way read 0.003 from the right one and passed.
 */
const circlesOf = (R) => {
  const L = Math.min(R, HALF_GAP);
  return [R / 2, ...[0.8, 0.6, 0.4, 0.2].map((q) => R - q * L), ...[0, 0.3, 0.8, 1.6, 3, 6].map((q) => R + q)];
};

/** Fresnel, unpolarised, from index a to b at an incidence whose sine is s; 1 past the critical angle. */
function reflected(s, a, b) {
  const t = (a / b) * s;
  if (t >= 1) return 1;
  const ci = Math.sqrt(1 - s * s), ct = Math.sqrt(1 - t * t);
  return 0.5 * (((a * ci - b * ct) / (a * ci + b * ct)) ** 2 + ((b * ci - a * ct) / (b * ci + a * ct)) ** 2);
}

/** Bend direction d (unit, [r, down]) at a face whose normal m points back at the ray. */
function snell(d, m, a, b) {
  const c = -(d[0] * m[0] + d[1] * m[1]);
  const k = a / b, q = 1 - k * k * (1 - c * c);
  if (q <= 0) return null;
  const w = k * c - Math.sqrt(q);
  return { d: [k * d[0] + w * m[0], k * d[1] + w * m[1]], pass: 1 - reflected(Math.sqrt(Math.max(1 - c * c, 0)), a, b) };
}

/** One ray down at radius r through a bubble of radius R: where it lands at D past the middle, its sine in the room, and its light. */
function ray(r, R, D, n = N) {
  const L = Math.min(R, HALF_GAP), flat = R - L;
  let p = [r, 0], d = [0, 1], pass = 1;
  if (r > flat) {
    // The wall's circle: middle (flat, 0), down positive.
    const s = (r - flat) / L;
    p = [r, -L * Math.sqrt(1 - s * s)];
    const into = snell(d, [s, p[1] / L], n, 1);
    if (!into) return null;
    d = into.d; pass *= into.pass;
    const along = -2 * ((p[0] - flat) * d[0] + p[1] * d[1]);
    p = [p[0] + along * d[0], p[1] + along * d[1]];
    const out = snell(d, [-(p[0] - flat) / L, -p[1] / L], 1, n);
    if (!out) return null;
    d = out.d; pass *= out.pass;
  } else pass *= (1 - reflected(0, n, 1)) ** 2; // Straight through the flat middle, which is still two faces of glassy liquid and air.
  // Down to the glass, then out to the room's index; the glass between is a flat sheet and bends nothing in the end.
  if (d[1] <= 0) return null;
  p = [p[0] + ((HALF_GAP - p[1]) * d[0]) / d[1], HALF_GAP];
  const room = snell(d, [0, -1], n, 1);
  if (!room) return null;
  pass *= room.pass / (1 - reflected(0, n, 1));
  // The bubble's middle, seen through its half gap of liquid, stands HALF_GAP / n above the glass: that is where D is measured from.
  return { x: p[0] + ((D - HALF_GAP / n) * room.d[0]) / room.d[1], sin: room.d[0], pass };
}

/** The share of the bulb's picture, moved by `at`, that falls inside the lens. */
function taken(at, na) {
  let inside = 0, all = 0;
  for (let i = 0; i < 40; i += 1) for (let j = 0; j < 40; j += 1) {
    const a = ((i + 0.5) / 20 - 1) * BULB, b = ((j + 0.5) / 20 - 1) * BULB;
    if (a * a + b * b > BULB * BULB) continue;
    all += 1;
    if ((at + a) ** 2 + b * b <= na * na) inside += 1;
  }
  return inside / all;
}

/**
 * Points of equal share over half the bulb's picture (the other half lands as its mirror image), as sines off a ray's own.
 *
 * This is the same bulb whose share the lens takes in above, and it has to be: what lands is each of its points sent on
 * from where the ray left, if the lens takes that point in. It was a second lamp, the liquid caustics', a cone of 0.02
 * where the bulb's is 0.23, laid whole over a landing worked out from the bulb's middle. The shader had the same two
 * lamps, so the two agreed on light no dish was lit by (PLAN 38h-16ar).
 */
const BULB_POINTS = Array.from({ length: 8 * 16 }, (_, k) => {
  const q = BULB * Math.sqrt(((k >> 4) + 0.5) / 8), t = (((k & 15) + 0.5) / 16) * Math.PI;
  return [q * Math.cos(t), q * Math.sin(t)];
});

/** The narrow lamp both sides once had, the liquid caustics' half angle of 0.02: the bar has to tell it from the bulb. */
const NARROW_POINTS = BULB_POINTS.map(([a, b]) => [(a * 0.02) / BULB, (b * 0.02) / BULB]);

/** Light inside each circle, share of what falls on the bubble; then all of it, and the part whose ray crossed dyed liquid. */
function trace(R, D, na, circles, n = N, bulb = BULB_POINTS) {
  const got = circles.map(() => 0), gotDyed = circles.map(() => 0); let all = 0, dyed = 0;
  const L = Math.min(R, HALF_GAP), flat = R - L;
  const STEPS = 2000;
  for (let i = 0; i < STEPS; i += 1) {
    const r = ((i + 0.5) / STEPS) * R, w = (2 * r) / (R * STEPS);
    const l = ray(r, R, D, n);
    if (!l) continue;
    const e = w * l.pass * taken(l.sin, na);
    if (e === 0) continue;
    all += e;
    // Dyed liquid stands over and under the air: none above a pancake's window, the whole gap at its edge.
    const wet = e * (1 - (L / HALF_GAP) * Math.sqrt(1 - (Math.max(r - flat, 0) / L) ** 2));
    dyed += wet;
    const from = l.x - (D * l.sin) / Math.sqrt(1 - l.sin ** 2), lands = [];
    for (const [a, b] of bulb) {
      const sq = (l.sin + a) ** 2 + b * b;
      if (sq <= na * na) lands.push(Math.hypot(from + (D * (l.sin + a)) / Math.sqrt(1 - sq), (D * b) / Math.sqrt(1 - sq)));
    }
    // A sliver of the bulb thinner than the points: it lands where the lens's edge sends it.
    if (!lands.length) lands.push(Math.abs(from + (D * na) / Math.sqrt(1 - na * na)));
    for (const [k, c] of circles.entries()) {
      const part = lands.filter((x) => x <= c).length / lands.length;
      got[k] += e * part; gotDyed[k] += wet * part;
    }
  }
  return { got, gotDyed, all, dyed };
}

const { page, close } = await openLab();
const read = await page.evaluate(async ({ bubbles, dials, racks, DISH, SECTORS }) => {
  // The pass's own target, by its label: the app keeps no door to it, and the check should not need one.
  let tex = null, device = null;
  const make = GPUDevice.prototype.createTexture;
  GPUDevice.prototype.createTexture = function (d) {
    const t = make.call(this, d);
    // The lab puts its plate away after a picture, and this with it: kept until it has been read.
    if (d.label === 'bubble caustic') { tex = t; device = this; t.destroy = () => {}; }
    return t;
  };
  await lab.create(192);
  lab.dyeDisc(0.44, 0.47, 0.2, [0.15, 1.1, 0.9], 1.2);
  lab.dyeDisc(0.6, 0.56, 0.17, [1.2, 0.6, 0.1], 1.2);
  const pool = bubbles[3];
  for (let k = 0; k < 3; k += 1) lab.solver().addMix(pool.u, pool.v, 0.1, { oil: 1 });
  const lay = async () => {
    lab.flush(); await lab.step(8);
    lab.solver().setBubbles(new Float32Array(bubbles.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), bubbles.length, new Float32Array(bubbles.flatMap((b) => b.rim ?? [0, 0, 0, 0])));
    await lab.step(2, { bubbleClear: 1 });
  };
  await lay();
  const mix = await lab.chemistry('mix'), oil = mix ? mix.data[4 * (Math.floor(pool.u * mix.n) + Math.floor(pool.v * mix.n) * mix.n)] : 0;
  const SIZE = 384;
  const shot = async (s, b) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, bubbleGlow: 0, bubbleTint: 0, ...s }, { zoom: 4, macroAmount: 0, view: true, cx: b.u, cy: b.v, bubbles: 0.8, keepPlate: true }));
  /** Mean of the three colours by distance from the picture's middle, a pixel a step. */
  const rings = (p) => {
    const sum = new Float64Array(SIZE), n = new Float64Array(SIZE);
    for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
      const r = Math.floor(Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2)), i = 4 * (y * SIZE + x);
      sum[r] += p[i] + p[i + 1] + p[i + 2]; n[r] += 3;
    }
    return Array.from(sum.subarray(0, SIZE / 2), (v, i) => v / n[i]);
  };
  const same = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) d += 1; return d; };
  const half = (h) => { const e = (h >> 10) & 31, m = h & 1023, s = h & 32768 ? -1 : 1; return s * (e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15)); };
  const landed = async () => {
    if (!tex) return null;
    const side = tex.width, buf = device.createBuffer({ size: side * side * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: side * 4 }, [side, side]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const v = new Uint16Array(buf.getMappedRange()), mm = DISH / side;
    const out = bubbles.map((b) => {
      const circles = b.circles, got = circles.map(() => 0), sectors = new Array(SECTORS).fill(0);
      let all = 0, dyed = 0, mx = 0, my = 0;
      const far = b.mm + 14, x0 = Math.floor((b.u * DISH - far) / mm), y0 = Math.floor((b.v * DISH - far) / mm), k = Math.ceil((2 * far) / mm);
      for (let y = y0; y < y0 + k; y += 1) for (let x = x0; x < x0 + k; x += 1) {
        const dx = (x + 0.5) * mm - b.u * DISH, dy = (y + 0.5) * mm - b.v * DISH, r = Math.hypot(dx, dy);
        if (r > far) continue;
        const l = half(v[2 * (y * side + x) + 1]); if (l === 0) continue;
        all += l; mx += l * dx; my += l * dy; dyed += half(v[2 * (y * side + x)]);
        sectors[Math.floor(((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * SECTORS) % SECTORS] += l;
        // A texel a circle cuts is shared by how far in its middle is, or a small bubble's count is the grid's.
        for (const [i, c] of circles.entries()) got[i] += l * Math.min(1, Math.max(0, (c - r) / mm + 0.5));
      }
      const unit = (mm * mm) / (Math.PI * b.mm * b.mm);
      return { circles, got: got.map((g) => g * unit), all: all * unit, dyed: dyed * unit, off: Math.hypot(mx, my) / all, sectors: sectors.map((q) => q / all), mm };
    });
    let everywhere = 0; for (let i = 1; i < v.length; i += 2) if (v[i]) everywhere += half(v[i]);
    buf.unmap(); buf.destroy();
    return { out, everywhere: everywhere * mm * mm, side };
  };
  const eye = bubbles[1];
  const p0 = await shot({}, eye), atRest = tex !== null;
  const light = [], seen = [];
  for (const d of dials) { const p = await shot({ bubbleGlow: d.dial }, eye); light.push(await landed()); seen.push(rings(p)); }
  const back = await shot({ bubbleGlow: 0 }, eye);
  const racked = [];
  for (const r of racks) { await shot({ projectorFocus: r.focus }, eye); racked.push(await landed()); }
  // The grey dish: one even dye, the same bubbles, and nothing else for one side to differ by.
  await lab.create(192);
  lab.dyeDisc(eye.u, eye.v, 0.45, [0.5, 0.5, 0.5], 0.3);
  await lay();
  const pxPerMm = (SIZE * 4 * 1.5) / DISH, lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  /** Mean linear light in the ring from 0.5 to 3 mm past the outline, by the quarter it stands in: right, down, left, up. */
  const sides = (p, eye) => {
    const sum = [0, 0, 0, 0], n = [0, 0, 0, 0];
    for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
      const dx = x + 0.5 - SIZE / 2, dy = y + 0.5 - SIZE / 2, r = Math.hypot(dx, dy) / pxPerMm - eye.mm;
      if (r < 0.5 || r > 3) continue;
      const q = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, i = 4 * (y * SIZE + x);
      sum[q] += lin(p[i]) + lin(p[i + 1]) + lin(p[i + 2]); n[q] += 3;
    }
    return sum.map((v, i) => v / n[i]);
  };
  // Two bubbles, and not one: a picture turned about the middle one's own centre has it right and every other wrong.
  const looks = [eye, bubbles[2]], grey = [];
  for (const b of looks) grey.push({ off: sides(await shot({}, b), b), on: sides(await shot({ bubbleGlow: 1 }, b), b) });
  // The same dish with no dye in it: what the grey takes out of the lamp.
  await lab.create(192); await lay();
  for (const [k, b] of looks.entries()) grey[k].clear = sides(await shot({}, b), b);
  return { atRest, light, plain: rings(p0), seen, backOff: same(p0, back), racked, oil, grey, pxPerMm };
}, { bubbles: [...BUBBLES, IN_OIL, LOBED].map((b) => ({ ...b, circles: circlesOf(b.mm) })), dials: DIALS, racks: RACKS, DISH, SECTORS });
await close();

const worst = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
const f2 = (v) => v.toFixed(3);
for (const [i, d] of DIALS.entries()) {
  const g = read.light[i];
  if (!g) { check(`the bent light is drawn ${d.name}`, false, 'the pass made no target'); continue; }
  for (const [j, b] of BUBBLES.entries()) {
    // Every bubble's light is thrown the same distance, as one lens focused at one place throws it. For a while a bubble
    // smaller than half the gap was thrown the fourth power of its size instead (38h-16ce), here and in the shader, to
    // hide that the whole throw drew the small ones as black specks. It drew a bright coloured point in the middle of
    // each instead (38h-16cw). What had made them black was the landed light's own two faults, the second lamp named at
    // BULB_POINTS and a tint taken from the wrong place, and with those gone one lens does for all of them.
    const throwMm = d.throwMm;
    const m = g.out[j], t = trace(b.mm, throwMm, d.na, m.circles);
    if (process.env.VERBOSE) console.log(`   circles ${m.circles.map(f2)}\n   drawn   ${m.got.map(f2)} all ${f2(m.all)}\n   traced  ${t.got.map(f2)} all ${f2(t.all)}`);
    const back = trace(b.mm, -throwMm, d.na, m.circles), dead = trace(b.mm, 0, d.na, m.circles);
    check(`a ${b.cells} cell bubble's light lands where the trace puts it, ${d.name}`, worst(m.got, t.got) <= d.bar, `worst circle off by ${f2(worst(m.got, t.got))} of the light on the bubble (at most ${d.bar}); focused the other way the trace is ${f2(worst(m.got, back.got))} off, dead on ${f2(worst(m.got, dead.got))}`);
    check(`  and the two other focuses would miss that bar`, worst(m.got, back.got) > d.bar && worst(m.got, dead.got) > d.bar);
    if (d.narrow.includes(b.cells)) {
      const narrow = trace(b.mm, throwMm, d.na, m.circles, N, NARROW_POINTS);
      check(`  and the narrow lamp it was once lit by would miss it`, worst(m.got, narrow.got) > d.bar, `${f2(worst(m.got, narrow.got))} off`);
    }
    check(`  and none of it is made or lost`, Math.abs(m.all - t.all) <= 0.01, `${f2(m.all)} of the light on the bubble drawn, ${f2(t.all)} traced (within 0.01)`);
    check(`  and as much of it came through dye as the trace says`, Math.abs(m.dyed - t.dyed) <= 0.01, `${f2(m.dyed)} drawn, ${f2(t.dyed)} traced (within 0.01)`);
    check(`  and it is centred on the bubble`, m.off <= m.mm, `${f2(m.off)} mm off (at most a texel, ${f2(m.mm)})`);
  }
  const wet = g.out[3], oil = trace(IN_OIL.mm, d.throwMm, d.na, wet.circles, N + (N_OIL - N) * read.oil), water = trace(IN_OIL.mm, d.throwMm, d.na, wet.circles);
  check(`a bubble in oil bends by oil's index, ${d.name}`, worst(wet.got, oil.got) <= d.bar && worst(wet.got, water.got) > d.bar, `worst circle off by ${f2(worst(wet.got, oil.got))} (at most ${d.bar}); in water the trace is ${f2(worst(wet.got, water.got))} off`);
  // How much of the light a lobed outline throws each way: a slice of a round bubble as wide as the outline is there.
  const slices = (sign) => {
    const w = new Array(SECTORS).fill(0);
    for (let k = 0; k < SECTORS * 8; k += 1) {
      const r = LOBED.mm * lobes((sign * (k + 0.5) * 2 * Math.PI) / (SECTORS * 8), LOBED.rim);
      w[Math.floor(k / 8)] += trace(r, d.throwMm, d.na, []).all * r * r;
    }
    const sum = w.reduce((p, q) => p + q, 0);
    return w.map((q) => q / sum);
  };
  const lobed = g.out[4].sectors, apart = (w) => w.reduce((p, q, k) => p + Math.abs(q - lobed[k]), 0) / 2;
  const own = apart(slices(-1)), mirror = apart(slices(1));
  if (process.env.VERBOSE) console.log(`   drawn  ${lobed.map((v) => (v * 100).toFixed(1)).join(' ')}\n   traced ${slices(-1).map((v) => (v * 100).toFixed(1)).join(' ')}`);
  check(`a lobed bubble throws its light where its lobes are, ${d.name}`, own <= 0.05 && mirror > 0.15, `${f2(own)} of its light in the wrong slice (at most 0.05); against its mirror image ${f2(mirror)}`);
}
for (const [i, r] of RACKS.entries()) {
  const g = read.racked[i], b = BUBBLES[1];
  if (!g) { check(`racking Projector Focus ${r.name} draws the bent light`, false, 'the pass made no target'); continue; }
  const m = g.out[1], t = trace(b.mm, r.throwMm, LENS, m.circles), other = trace(b.mm, -r.throwMm, LENS, m.circles);
  check(`racking Projector Focus ${r.name} lands the light where the trace puts it`, worst(m.got, t.got) <= 0.02 && worst(m.got, other.got) > 0.02, `worst circle off by ${f2(worst(m.got, t.got))} (at most 0.02); racked the other way the trace is ${f2(worst(m.got, other.got))} off`);
}
const R = BUBBLES[1].mm * read.pxPerMm, L = HALF_GAP * read.pxPerMm;
const least = (a) => Math.min(...a.slice(Math.floor(R - L), Math.ceil(R)));
const mean = (a, x, y) => { const s = a.slice(Math.round(x), Math.round(y)); return s.reduce((m, v) => m + v, 0) / s.length; };
const out = [R + 0.5 * read.pxPerMm, R + 3 * read.pxPerMm];
if (process.env.VERBOSE) for (const [n, a] of [['plain', read.plain], ['half', read.seen[0]], ['one', read.seen[1]]]) console.log(`   ${n} ${a.slice(0, 80).map((v) => v.toFixed(0)).join(' ')}`);
check('at 0 the pass draws nothing, and the picture comes back byte for byte after the dial has been up', !read.atRest && read.backOff === 0, `${read.backOff} bytes differ`);
check('at a half the ring is no longer black', least(read.seen[0]) >= 3 * least(read.plain), `darkest ring ${least(read.plain).toFixed(1)} of 255 at 0, ${least(read.seen[0]).toFixed(1)} at 0.5`);
check('at the end the dye outside the bubble is brighter', mean(read.seen[1], ...out) >= mean(read.plain, ...out) * 1.1, `${mean(read.plain, ...out).toFixed(1)} of 255 at 0, ${mean(read.seen[1], ...out).toFixed(1)} at 1, half a millimetre to three past the outline`);
const all4 = (a) => a.reduce((p, q) => p + q, 0) / 4;
for (const [k, b] of [BUBBLES[1], BUBBLES[2]].entries()) {
  const g = read.grey[k], gains = g.on.map((v, i) => v / g.off[i]);
  const ring = [b.mm + 0.5, b.mm + 3], lands = trace(b.mm, DIALS[1].throwMm, DIALS[1].na, ring);
  const density = ((lands.got[1] - lands.got[0]) * b.mm ** 2) / (ring[1] ** 2 - ring[0] ** 2), share = (lands.gotDyed[1] - lands.gotDyed[0]) / (lands.got[1] - lands.got[0]);
  const T = all4(g.off) / all4(g.clear), want = 1 + density * T ** (share - 1);
  check(`on an even grey dish all four sides of the ${b.cells} cell bubble brighten alike`, Math.max(...gains) - Math.min(...gains) <= 0.03, `${gains.map(f2).join(', ')} times brighter (within 0.03)`);
  check('  and by the light the trace lands there', want > 1.03 && Math.abs(all4(gains) - want) <= 0.03, `${f2(all4(gains))} times, ${f2(want)} traced (${f2(density)} of the lamp lands, ${f2(share)} of it dyed, through dye passing ${f2(T)}; clear liquid is drawn at ${f2(all4(g.clear))})`);
}
/*
  The same pass on a GPU whose arithmetic is a hair off (38h-16bn). The software GPU here divides exactly, so 1 - n/n is
  0 and a power of it is 0. On the owner's Mac it was not a number, the rings added it to every texel they touched, and
  the dial at 1 turned 97% of the plate black while every line above passed. So the shader is handed over with each
  power of nothing, or of less than nothing, made not-a-number, which WGSL allows a GPU to do: the pass has to have
  none left in it, and its light has to come to what it comes to untouched, since an empty target has no broken number
  in it either. One of the bubbles is lobed, and turned so that a sector's edge stands at the very foot of a trough, where
  the rim's raised cosine is nothing; the rim's own floor is made to keep a not-a-number, for the reason below. Two
  passes read that rim, the light a bubble throws and the shade it leaves (38h-16cu), so the floor is found twice, and
  the shade's own target is searched with the light's. Then the ends' own values are
  taken out again, to see that this would have found the fault, and that a plate handed a list with such numbers in it
  still shows its picture. For that the plate's own max(light, 0) is made to keep a not-a-number too: here it gives the
  0, WGSL lets a GPU give either, and with the 0 the plate's guard could be taken away and nothing would tell.
*/
const hair = async (how) => {
  const torn = how === 'torn', plain = how === 'plain';
  const { page, close } = await openLab();
  const got = await page.evaluate(async ({ torn, plain, bubbles, dials, DISH }) => {
    let tex = null, shade = null, device = null, powers = 0, ends = 0, kept = 0, rims = 0, shades = 0;
    const make = GPUDevice.prototype.createTexture, compile = GPUDevice.prototype.createShaderModule;
    GPUDevice.prototype.createTexture = function (d) {
      const t = make.call(this, d);
      if (d.label === 'bubble caustic') { tex = t; device = this; t.destroy = () => {}; }
      if (d.label === 'bubble shade') { shade = t; t.destroy = () => {}; }
      return t;
    };
    GPUDevice.prototype.createShaderModule = function (d) {
      if (plain) return compile.call(this, d);
      if (torn && d.code.includes('fn landedAt')) {
        const code = d.code.replace('max(l.y, 0.0)', () => { kept += 1; return 'select(l.y, 0.0, l.y < 0.0)'; });
        return compile.call(this, { ...d, code });
      }
      if (!d.code.includes('P.throwUv')) return compile.call(this, d);
      let code = d.code.replace(/\bpow\(/g, () => { powers += 1; return 'hairPow('; });
      if (torn) code = code.replace(/if \(i >= n\) \{ return 1\.0; \}/, () => { ends += 1; return ''; });
      code = code.replace('return sqrt(max(0.05, ', () => { rims += 1; return 'return sqrt(hairFloor(0.05, '; });
      if (torn) code = code.replace('return vec4f(covered(', () => { shades += 1; return 'return vec4f(hairPow(0.0, 2.0) + covered('; });
      code += '\nfn hairFloor(low: f32, x: f32) -> f32 { return select(x, low, x < low); }';
      code += '\nfn hairPow(x: f32, y: f32) -> f32 { if (x < 1e-6) { return bitcast<f32>(0x7fc00000u | (P.rings & 1u)); } return pow(x, y); }\n';
      return compile.call(this, { ...d, code });
    };
    await lab.create(192);
    lab.dyeDisc(0.5, 0.5, 0.45, [0.5, 0.5, 0.5], 0.3);
    lab.flush(); await lab.step(8);
    lab.solver().setBubbles(new Float32Array(bubbles.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), bubbles.length, new Float32Array(bubbles.flatMap((b) => b.rim ?? [0, 0, 0, 0])));
    await lab.step(2, { bubbleClear: 1 });
    const out = [];
    for (const bubbleGlow of [0, ...dials]) {
      const p = new Uint8ClampedArray(await lab.render(384, { lampGround: 1, bubbleGlow }, { zoom: 1, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8, keepPlate: true }));
      let sum = 0, black = 0;
      for (let i = 0; i < p.length; i += 4) { const c = p[i] + p[i + 1] + p[i + 2]; sum += c / 3; if (c <= 6) black += 1; }
      let broken = 0, light = 0, shadeBroken = 0, hidden = 0;
      if (tex) {
        const side = tex.width, buf = device.createBuffer({ size: side * side * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = device.createCommandEncoder();
        enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: side * 4 }, [side, side]);
        device.queue.submit([enc.finish()]);
        await buf.mapAsync(GPUMapMode.READ);
        for (const h of new Uint16Array(buf.getMappedRange())) {
          const e = (h >> 10) & 31, m = h & 1023;
          if (e === 31) broken += 1;
          else light += e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15);
        }
        buf.unmap(); buf.destroy();
      }
      if (shade) {
        const side = shade.width, buf = device.createBuffer({ size: side * side * 2, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = device.createCommandEncoder();
        enc.copyTextureToBuffer({ texture: shade }, { buffer: buf, bytesPerRow: side * 2 }, [side, side]);
        device.queue.submit([enc.finish()]);
        await buf.mapAsync(GPUMapMode.READ);
        for (const h of new Uint16Array(buf.getMappedRange())) {
          const e = (h >> 10) & 31, m = h & 1023;
          if (e === 31) shadeBroken += 1;
          else hidden += e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15);
        }
        buf.unmap(); buf.destroy();
      }
      out.push({ drawn: tex !== null && shade !== null, broken, light, shadeBroken, hidden, mean: (4 * sum) / p.length, black: (4 * black) / p.length });
    }
    return { out, powers, ends, kept, rims, shades };
  }, { torn, plain, bubbles: [...BUBBLES, { ...LOBED, rim: [0.6, 5, 0, 0] }], dials: DIALS.map((d) => d.dial), DISH });
  await close();
  return got;
};
const plain = await hair('plain'), off = await hair('hair'), torn = await hair('torn');
for (const [i, d] of DIALS.entries()) {
  const g = off.out[i + 1], t = torn.out[i + 1], rest = torn.out[0], as = plain.out[i + 1];
  check(`no ring's light is a broken number where a power of nothing is one, at ${d.dial}`, off.powers > 0 && g.drawn && g.broken === 0, `${g.broken} broken halves in the target (${off.powers} powers changed), plate mean ${g.mean.toFixed(1)} of 255`);
  check('  and the light it lays is all there', off.rims === 2 && as.light > 0 && Math.abs(g.light / as.light - 1) <= 0.001, `${g.light.toFixed(0)} summed over the target, ${as.light.toFixed(0)} untouched (within 0.1%)`);
  check('  and this would have found the one that was', torn.ends === 1 && t.broken > 0, `${t.broken} broken halves with the last edge worked out by the power`);
  check('  and the shade is all there too, with no broken number in it', g.shadeBroken === 0 && as.hidden > 0 && Math.abs(g.hidden / as.hidden - 1) <= 0.001 && torn.shades === 1 && t.shadeBroken > 0, `${g.hidden.toFixed(0)} summed, ${as.hidden.toFixed(0)} untouched, ${g.shadeBroken} broken; ${t.shadeBroken} where it is made to have some`);
  check('  and the plate shows its picture even then', torn.kept > 0 && t.mean >= 0.97 * rest.mean && t.black <= rest.black + 0.001, `mean ${t.mean.toFixed(1)} of 255, ${rest.mean.toFixed(1)} with the dial at 0; black ${(100 * t.black).toFixed(2)}% of the plate, ${(100 * rest.black).toFixed(2)}% at 0`);
}
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
