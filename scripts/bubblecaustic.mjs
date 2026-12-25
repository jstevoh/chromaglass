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
 * bars sit between what the two read (0.001 and 0.006 of the bubble's light) and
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
 * Then the picture itself, once each way: at 0 it is byte for byte what it was
 * before the dial was touched, at a half the dark ring is lifted, at the end the
 * dye outside is brighter, and racking Projector Focus changes a bubble at all.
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
/** The projector's lens and the bulb's picture in it, as sines. */
const LENS = 0.25;
const BULB = 0.9 * LENS;
/** The lamp's half angle as a point of the plate sees it, which blurs what lands. */
const LAMP = 0.02;
/** The dial's two readings: how far past the bubble it focuses, 8 tanh(4 dial / 8) mm, and the aperture. */
const DIALS = [
  { dial: 0.5, throwMm: 1.959, na: 0.25, bar: 0.01, name: 'on the real lens (Bubble Glow 0.5)' },
  { dial: 1, throwMm: 3.697, na: 0.95, bar: 0.02, name: 'on the lens opened past real (Bubble Glow 1)' },
];
/** Bubbles: a small ball, a ball's worth over the gap, a wide pancake. */
const BUBBLES = [
  { u: 0.41, v: 0.36, cells: 0.8 },
  { u: 0.63, v: 0.42, cells: 3 },
  { u: 0.47, v: 0.68, cells: 8 },
].map((b) => ({ ...b, mm: b.cells * CELL }));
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
function ray(r, R, D) {
  const L = Math.min(R, HALF_GAP), flat = R - L;
  let p = [r, 0], d = [0, 1], pass = 1;
  if (r > flat) {
    // The wall's circle: middle (flat, 0), down positive.
    const s = (r - flat) / L;
    p = [r, -L * Math.sqrt(1 - s * s)];
    const into = snell(d, [s, p[1] / L], N, 1);
    if (!into) return null;
    d = into.d; pass *= into.pass;
    const along = -2 * ((p[0] - flat) * d[0] + p[1] * d[1]);
    p = [p[0] + along * d[0], p[1] + along * d[1]];
    const out = snell(d, [-(p[0] - flat) / L, -p[1] / L], 1, N);
    if (!out) return null;
    d = out.d; pass *= out.pass;
  } else pass *= (1 - reflected(0, N, 1)) ** 2; // Straight through the flat middle, which is still two faces of glassy liquid and air.
  // Down to the glass, then out to the room's index; the glass between is a flat sheet and bends nothing in the end.
  if (d[1] <= 0) return null;
  p = [p[0] + ((HALF_GAP - p[1]) * d[0]) / d[1], HALF_GAP];
  const room = snell(d, [0, -1], N, 1);
  if (!room) return null;
  pass *= room.pass / (1 - reflected(0, N, 1));
  // The bubble's middle, seen through its half gap of liquid, stands HALF_GAP / N above the glass: that is where D is measured from.
  return { x: p[0] + ((D - HALF_GAP / N) * room.d[0]) / room.d[1], sin: room.d[0], pass };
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

/** Light inside each circle, share of what falls on the bubble; the last is all of it. The lamp's disc is laid over each landing in two dimensions. */
function trace(R, D, na, circles) {
  const got = circles.map(() => 0); let all = 0;
  const STEPS = 4000, blur = Math.abs(D) * LAMP;
  for (let i = 0; i < STEPS; i += 1) {
    const r = ((i + 0.5) / STEPS) * R, w = (2 * r) / (R * STEPS);
    const l = ray(r, R, D);
    if (!l) continue;
    const e = w * l.pass * taken(l.sin, na);
    if (e === 0) continue;
    all += e;
    for (const [k, c] of circles.entries()) {
      for (let j = 0; j < 12; j += 1) {
        const t = ((j + 0.5) / 12) * Math.PI;
        for (const q of [0.409, 0.707, 0.913]) if (Math.hypot(l.x + q * blur * Math.cos(t), q * blur * Math.sin(t)) <= c) got[k] += e / 36;
      }
    }
  }
  return { got, all };
}

const { page, close } = await openLab();
const read = await page.evaluate(async ({ bubbles, dials, DISH }) => {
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
  lab.flush(); await lab.step(8);
  lab.solver().setBubbles(new Float32Array(bubbles.flatMap((b) => [b.u, b.v, b.mm / DISH, 1])), bubbles.length, 0.25, new Float32Array(bubbles.length * 4));
  await lab.step(2, { bubbleClear: 1 });
  const SIZE = 384;
  const shot = async (s, b) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, ...s }, { zoom: 4, macroAmount: 0, view: true, cx: b.u, cy: b.v, bubbles: 0.8 }));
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
      const circles = b.circles, got = circles.map(() => 0);
      let all = 0, dyed = 0, mx = 0, my = 0;
      const far = b.mm + 14, x0 = Math.floor((b.u * DISH - far) / mm), y0 = Math.floor((b.v * DISH - far) / mm), k = Math.ceil((2 * far) / mm);
      for (let y = y0; y < y0 + k; y += 1) for (let x = x0; x < x0 + k; x += 1) {
        const dx = (x + 0.5) * mm - b.u * DISH, dy = (y + 0.5) * mm - b.v * DISH, r = Math.hypot(dx, dy);
        if (r > far) continue;
        const l = half(v[2 * (y * side + x) + 1]); if (l === 0) continue;
        all += l; mx += l * dx; my += l * dy; dyed += half(v[2 * (y * side + x)]);
        // A texel a circle cuts is shared by how far in its middle is, or a small bubble's count is the grid's.
        for (const [i, c] of circles.entries()) got[i] += l * Math.min(1, Math.max(0, (c - r) / mm + 0.5));
      }
      const unit = (mm * mm) / (Math.PI * b.mm * b.mm);
      return { circles, got: got.map((g) => g * unit), all: all * unit, dyed: dyed * unit, off: Math.hypot(mx, my) / all, mm };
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
  const up = await shot({ projectorFocus: 0.55 }, eye), down = await shot({ projectorFocus: 0.45 }, eye);
  return { atRest, light, plain: rings(p0), seen, backOff: same(p0, back), up: rings(up), down: rings(down), pxPerMm: SIZE * 4 * 1.5 / DISH };
}, { bubbles: BUBBLES.map((b) => ({ ...b, circles: circlesOf(b.mm) })), dials: DIALS, DISH });
await close();

const worst = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
const f2 = (v) => v.toFixed(3);
for (const [i, d] of DIALS.entries()) {
  const g = read.light[i];
  if (!g) { check(`the bent light is drawn ${d.name}`, false, 'the pass made no target'); continue; }
  for (const [j, b] of BUBBLES.entries()) {
    const m = g.out[j], t = trace(b.mm, d.throwMm, d.na, m.circles);
    if (process.env.VERBOSE) console.log(`   circles ${m.circles.map(f2)}\n   drawn   ${m.got.map(f2)} all ${f2(m.all)}\n   traced  ${t.got.map(f2)} all ${f2(t.all)}`);
    const back = trace(b.mm, -d.throwMm, d.na, m.circles), dead = trace(b.mm, 0, d.na, m.circles);
    check(`a ${b.cells} cell bubble's light lands where the trace puts it, ${d.name}`, worst(m.got, t.got) <= d.bar, `worst circle off by ${f2(worst(m.got, t.got))} of the light on the bubble (at most ${d.bar}); focused the other way the trace is ${f2(worst(m.got, back.got))} off, dead on ${f2(worst(m.got, dead.got))}`);
    check(`  and the two other focuses would miss that bar`, worst(m.got, back.got) > d.bar && worst(m.got, dead.got) > d.bar);
    check(`  and none of it is made or lost`, Math.abs(m.all - t.all) <= 0.01, `${f2(m.all)} of the light on the bubble drawn, ${f2(t.all)} traced (within 0.01)`);
    check(`  and it is centred on the bubble`, m.off <= m.mm, `${f2(m.off)} mm off (at most a texel, ${f2(m.mm)})`);
  }
}
const R = BUBBLES[1].mm * read.pxPerMm, L = HALF_GAP * read.pxPerMm;
const least = (a) => Math.min(...a.slice(Math.floor(R - L), Math.ceil(R)));
const mean = (a, x, y) => { const s = a.slice(Math.round(x), Math.round(y)); return s.reduce((m, v) => m + v, 0) / s.length; };
const out = [R + 0.5 * read.pxPerMm, R + 3 * read.pxPerMm];
if (process.env.VERBOSE) for (const [n, a] of [['plain', read.plain], ['half', read.seen[0]], ['one', read.seen[1]], ['up', read.up], ['down', read.down]]) console.log(`   ${n} ${a.slice(0, 80).map((v) => v.toFixed(0)).join(' ')}`);
check('at 0 the pass draws nothing, and the picture comes back byte for byte after the dial has been up', !read.atRest && read.backOff === 0, `${read.backOff} bytes differ`);
check('at a half the ring is no longer black', least(read.seen[0]) >= 3 * least(read.plain), `darkest ring ${least(read.plain).toFixed(1)} of 255 at 0, ${least(read.seen[0]).toFixed(1)} at 0.5`);
check('at the end the dye outside the bubble is brighter', mean(read.seen[1], ...out) >= mean(read.plain, ...out) * 1.1, `${mean(read.plain, ...out).toFixed(1)} of 255 at 0, ${mean(read.seen[1], ...out).toFixed(1)} at 1, half a millimetre to three past the outline`);
for (const [n, a] of [['toward the wall', read.up], ['toward the lamp', read.down]]) check(`racking Projector Focus ${n} changes a bubble`, worst(a.slice(0, Math.ceil(R)), read.plain) >= 10, `its rings change by up to ${worst(a.slice(0, Math.ceil(R)), read.plain).toFixed(1)} of 255`);
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
