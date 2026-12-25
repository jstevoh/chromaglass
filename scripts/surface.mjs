#!/usr/bin/env node
/**
 * Every layer's one real surface, and the rays through it (PLAN 52-4, 52-6).
 *
 *   npm run surface     (the solver and the plate, in the lab: any adapter that computes and renders)
 *
 * The surface pass (wgsl/plateSurface.ts) turns each layer's physics into a
 * height in metres, a normal and a mean curvature; the display, under Light
 * = Physical, takes its normals from it and bends the lens's rays through it
 * by Snell's law into the layer behind. A surface can look like relief and
 * still be the wrong surface, so this asks for numbers with known answers:
 *
 *   (a) a spherical cap laid as the top's gap (the view's last word), R = 5 cm,
 *       25 mm across its base: the mean curvature over its middle is 2/R
 *       (40 per metre), within 2% (the plain Laplacian −∇²h reads 4.5% off
 *       there, so the bar tells the full −∇·(∇h/√(1+|∇h|²)) from it), and
 *       each component of its slope is −x/√(R² − r²), within 1% of the
 *       slope's size (Laplace's pressure is σ·κ, so this is the number a
 *       pressure built on the surface would see); the buffer's header holds
 *       the surface tag and the grid side;
 *   (b) a sine wave of amplitude 0.4 mm and eight crests across the plate:
 *       at each crest the curvature is A·k² (25.3 per metre), within 5%;
 *   (c) Classic writes no surface (the pass is not encoded), and Classic
 *       drawn on the plate after its Physical frames is a fresh plate's
 *       Classic to the byte (nothing Physical leaves behind reaches it);
 *       and Physical with its surface held (lab.holdSurface, which the
 *       tone path's check, npm run hdr, uses) writes none and draws
 *       Classic's geometry, under (f)'s steep top: both discs' images stay
 *       where Classic's are, within 0.02 px, while with the surface the back
 *       disc moves (Light's tone curve changes the levels, 52-2, so the
 *       geometry is read by where the discs land, not byte for byte);
 *   (d) the top glass tilted by 0.015 (the gap laid as a wedge), a dye
 *       disc on the back plate, Back Depth 75 mm: the back disc's image
 *       moves by the exact answer (Snell into the water at the top's
 *       normal, Snell out through the flat floor into air, carried down the
 *       water's 2 mm and the 75 mm), within 5%, signed, along the tilt, and
 *       the front's own disc by under 0.13 px (a bound: a 2 mm layer barely
 *       displaces its own dye, 0.03 px here, which is the truth of a thin
 *       layer, and nothing moves the whole picture);
 *
 *   (e) a level top over an oil layer whose underside tilts by 0.05: the
 *       same, by Snell at the oil's underside (oil 1.47 to water) instead;
 *   (f) a top tilted by 0.15 near the back disc's ray (14 px of shift): the
 *       disc's blue image lands past its red by the difference of their two
 *       rays (each band's index by Cauchy's law for water), within 20%, and
 *       the front's own disc there moves by its own ray (0.29 px), within 20%;
 *   (g) the shaken dish's wave (PLAN 52-4e) lives on its own 256 grid
 *       (gpu/faraday.ts) and the surface is built on the plate's: a known
 *       wave written there (20 µm, seventeen crests one way and fifteen the
 *       other, each at its own phase) is read back on a 384 and a 512 plate
 *       with its slope within 1% of what the pass's own stencil makes of
 *       the true wave, and on 384 its curvature within 4%; on 256 the cells
 *       are the wave's own samples and both are the stencil's, within 0.5%.
 *
 * (c)'s held line and (f) read each disc as the light it takes away: every
 * frame divided by the same frame drawn before any dye was laid. The steep
 * top shades the lamp's ground from 156 to 254 levels across the window and
 * Physical's tone curve draws that ramp to 224, so a disc weighed against the
 * raw frame's middle level "moved" by 0.12 px between two lights that put
 * every pixel in the same place (52-8e): six times the held line's bar.
 * Over its own ground the same pair reads 0.000 px.
 *
 * Controls: `--control=flat` lays no height, and (a), (b), (d), (e), (f) and
 * (g) must fail, and so does (c)'s held line (the curvature is 0 and nothing
 * moves, so the surface changes nothing to tell held from); `--control=mirror` lays
 * every tilt the other way and keeps the answers, and (d), (e), (f) and (g)
 * must fail (a shift's size with its sign wrong is the wrong surface).
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const control = process.argv.find((a) => a.startsWith('--control='))?.slice('--control='.length) ?? '';
if (control && control !== 'flat' && control !== 'mirror') { console.log(`unknown control ${control} (known: flat, mirror)`); process.exit(1); }
// The mirror control lays each tilt the other way; the answers below keep their sign.
const SIGN = control === 'mirror' ? -1 : 1;

const N = 256;
const DISH = 0.2;
const R = 0.05, BASE = 0.0125;
const A = 0.0004, WAVES = 8;
const TOP = 0.015, OIL = 0.05, STEEP = 0.15, SIZE = 512;

// A half float, as the buffer packs two to a word.
const half = (v) => {
  const e = (v >> 10) & 31, f = v & 1023, s = v & 0x8000 ? -1 : 1;
  return e === 0 ? s * f * 2 ** -24 : e === 31 ? NaN : s * (1 + f / 1024) * 2 ** (e - 15);
};
const cell = (words, layer, x, y) => {
  const k = (1 + (layer * N + y) * N + x) * 4;
  const w = (i, hi) => half(hi ? words[k + i] >>> 16 : words[k + i] & 0xffff);
  return { sx: w(0, 0), sy: w(0, 1), h: w(1, 0), liquid: w(1, 1), film: w(2, 0), ior: w(2, 1) + 1.333, kappa: w(3, 0) };
};

// The exact answer for (d) and (e), the shader's trace on the CPU: the lens's ray straight down, Snell at the top
// (slope mTop along y) into the oil or the water, at the oil's underside (slope mUnder) into the water, out the flat floor.
function rayShift({ mTop, oil = 0, mUnder = 0, nO = 1.47, nW, water, depth }) {
  const unit = (m) => { const l = Math.hypot(m, 1); return [0, -m / l, 1 / l]; };
  const refract = (d, nn, n1, n2) => {
    let c = -(d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]);
    let mm = nn;
    if (c < 0) { mm = nn.map((v) => -v); c = -c; }
    const eta = n1 / n2, k = 1 - eta * eta * (1 - c * c);
    const t = d.map((v, j) => eta * v + (eta * c - Math.sqrt(k)) * mm[j]);
    const l = Math.hypot(...t);
    return t.map((v) => v / l);
  };
  let d = refract([0, 0, -1], unit(mTop), 1, oil > 0 ? nO : nW);
  let y = 0;
  if (oil > 0) { y += d[1] * oil / -d[2]; d = refract(d, unit(mUnder), nO, nW); }
  y += d[1] * water / -d[2];
  const o = refract(d, [0, 0, 1], nW, 1);
  return (y + o[1] * depth / -o[2]) / DISH;
}

const { page, close } = await openLab();
try {
  const r = await page.evaluate(async ({ N, DISH, R, BASE, A, WAVES, TOP, OIL, STEEP, SIZE, flat, SIGN }) => {
    await lab.create(N);
    const solver = lab.solver();
    const device = solver.device;
    const dx = DISH / N, c = DISH / 2;
    const GAP_M = lab.DISH_GAP_METRES / lab.DISH_REST_GAP;
    /*
      The top laid as the gap between the glasses (the view's last word,
      0 to 0.06 gap units in sixteen bits, packView), which is where the
      solver keeps it: the plate is drawn from this view, not a stepped one.
    */
    const view = device.createTexture({ size: [N, N], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    const top = (f) => {
      const w = new Uint32Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const h = flat ? lab.DISH_GAP_METRES : f((x + 0.5) * dx, (y + 0.5) * dx);
        w[(y * N + x) * 4 + 3] = Math.max(0, Math.min(65535, Math.round(65535 * (h / GAP_M) / 0.06)));
      }
      device.queue.writeTexture({ texture: view }, w, { bytesPerRow: N * 16 }, [N, N]);
      solver.viewTex = view;
    };
    const oil = (f) => {
      const d = new Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = flat || !f ? 0 : f((x + 0.5) * dx, (y + 0.5) * dx);
      lab.setSurfaceHeight(d);
    };
    lab.surfaceLevelling(false);
    const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, keepPlate: true };
    const phys = { lightModel: 1 };   // the Light dial at its top (any amount above 0 is Physical, lib/lightModel.ts)
    const g0 = lab.DISH_GAP_METRES;
    // (a) the cap, on the 2 mm rest gap
    const capTop = Math.sqrt(R * R - BASE * BASE);
    top((x, y) => { const q = (x - c) ** 2 + (y - c) ** 2; return g0 + (q < BASE * BASE ? Math.sqrt(R * R - q) - capTop : 0); });
    await lab.render(64, phys, plain);
    const dome = await lab.plateSurface();
    // (b) the wave
    const k = 2 * Math.PI * WAVES / DISH;
    top((x) => g0 + A * Math.sin(k * x));
    await lab.render(64, phys, plain);
    const wave = await lab.plateSurface();
    // (c) Classic
    await lab.render(64, { lightModel: 0 }, plain);
    const classic = await lab.plateSurface();
    const back = { ...plain, backPlate: true, backRotation: Math.PI };
    // The look's saturation grade at 1 (no push), so each band's picture is its own (saturate3 moves the bands together above 1).
    const two = { layerCount: 2, backDepth: 1, saturationBoost: 1 };
    /*
      Each picture goes back as base64: eleven of these as arrays of numbers
      are eleven million values, and the browser refuses an answer that size
      ("Object is too large to be returned by value"), which Playwright
      reports as a destroyed page (lampzero's 53-16g).
    */
    const sent = (buffer) => new Promise((done) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result.slice(reader.result.indexOf(',') + 1));
      reader.readAsDataURL(new Blob([new Uint8Array(buffer)]));
    });
    const shot = async (set, opts = back) => sent(await lab.render(SIZE, { ...two, ...set }, opts));
    /*
      (f)'s scene, and (c)'s held line: a steep top, 0.15 for 12 mm either
      side of the back disc's ray (the gap's 4 mm is the most it holds), so
      the bands part by more than the tenth of a pixel backFluid draws from.
      Drawn once on the clean plate, for the ground each disc is read over,
      and once with the dye down.
    */
    const steep = async () => {
      oil(null);
      top((x, y) => g0 + Math.min(0.0018, Math.max(-0.0018, SIGN * STEEP * (y - c))));
      const classicLight = await shot({ lightModel: 0, lampGround: 1 }), physical = await shot({ lightModel: 1, lampGround: 1 });
      lab.holdSurface(true);
      const held = await shot({ lightModel: 1, lampGround: 1 });
      const heldBuf = await lab.plateSurface();
      lab.holdSurface(false);
      return { classic: classicLight, physical, held, heldBuf };
    };
    const ground = await steep();
    // (d) a tilted top over a back disc; (e) a level top over a tilted oil underside.
    lab.dyeDisc(0.7, 0.5, 0.02, [0.2, 0.2, 0.2], 3);
    lab.flush();
    top((x, y) => g0 + SIGN * TOP * (y - c));
    oil(null);
    const d0 = await shot({ lightModel: 0 }), d1 = await shot({ lightModel: 1 });
    // (c) the same scene in Classic on a fresh plate (keepPlate off), after the kept plate's Physical frames, held and not.
    const dFresh = await shot({ lightModel: 0 }, { ...back, keepPlate: false });
    top(() => g0);
    oil((x, y) => Math.min(g0, Math.max(0, g0 / 2 + SIGN * OIL * (y - c))));
    const e0 = await shot({ lightModel: 0 }), e1 = await shot({ lightModel: 1 });
    return { dome, wave, classic, d0, d1, dFresh, e0, e1, ground, steep: await steep() };
  }, { N, DISH, R, BASE, A, WAVES, TOP, OIL, STEEP, SIZE, flat: control === 'flat', SIGN });
  const picture = (text) => {
    const p = Uint8ClampedArray.from(Buffer.from(text, 'base64'));
    if (p.length !== 4 * SIZE * SIZE) throw new Error(`a picture came back ${p.length} bytes long, not ${4 * SIZE * SIZE}`);
    return p;
  };
  for (const name of ['d0', 'd1', 'dFresh', 'e0', 'e1']) r[name] = picture(r[name]);
  for (const scene of [r.ground, r.steep]) for (const name of ['classic', 'physical', 'held']) scene[name] = picture(scene[name]);

  const dx = DISH / N;
  // A surface the kernel wrote at all, and its header: the tag (the caustic trace's reader declines it) and the grid side.
  const tagBits = new Uint32Array(new Float32Array([3.0e38]).buffer)[0];
  for (const [what, w] of [['the cap', r.dome], ['the wave', r.wave]]) {
    check(`(a) under Physical, ${what} is written, its header the surface tag and the grid side`, w !== null && w[0] === tagBits && w[1] === N,
      w ? `tag ${w[0] === tagBits ? 'ok' : w[0]}, side ${w[1]}` : 'no surface buffer');
  }
  if (!r.dome || !r.wave) { console.log('\nno surface to measure'); process.exit(1); }
  // (a)
  {
    let worstK = 0, worstS = 0, n = 0, sumK = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = (x + 0.5) * dx - DISH / 2, py = (y + 0.5) * dx - DISH / 2, q = Math.hypot(px, py);
      if (q > 0.8 * BASE) continue;
      const s = cell(r.dome, 0, x, y);
      worstK = Math.max(worstK, Math.abs(s.kappa - 2 / R) / (2 / R));
      if (q > 0.2 * BASE) {
        // Each component, signed (a swapped or turned slope is the wrong surface), against the slope's size.
        const root = Math.sqrt(R * R - q * q), size = q / root;
        worstS = Math.max(worstS, Math.hypot(s.sx + px / root, s.sy + py / root) / size);
      }
      sumK += s.kappa; n++;
    }
    check('(a) a spherical cap: mean curvature 2/R over its middle, within 2%', worstK < 0.02,
      `R ${R * 100} cm: ${(sumK / n).toFixed(2)} /m mean over ${n} cells against ${(2 / R).toFixed(2)}, worst ${(worstK * 100).toFixed(2)}%`);
    check('(a) its slope at every point −(x, y)/√(R² − r²), each component within 1% of its size', worstS < 0.01, `worst ${(worstS * 100).toFixed(2)}%`);
  }
  // (b)
  {
    const k = 2 * Math.PI * WAVES / DISH;
    let worst = 0, crests = 0, mean = 0;
    for (let x = 0; x < N; x++) {
      const px = (x + 0.5) * dx;
      if (Math.sin(k * px) < 0.98) continue;
      const want = A * k * k * Math.sin(k * px) / (1 + (A * k * Math.cos(k * px)) ** 2) ** 1.5;
      const got = cell(r.wave, 0, x, N / 2).kappa;
      worst = Math.max(worst, Math.abs(got - want) / want); crests++; mean += got;
    }
    check('(b) a sine wave: curvature A·k² at every crest, within 5%', crests > 0 && worst < 0.05,
      `A ${A * 1000} mm, ${WAVES} crests: ${(mean / Math.max(1, crests)).toFixed(2)} /m over ${crests} crest columns against ${(A * k * k).toFixed(2)}, worst ${(worst * 100).toFixed(2)}%`);
  }
  // (c)
  check('(c) Classic writes no surface (the pass is not encoded)', r.classic === null, r.classic ? 'a surface buffer was bound under Classic' : 'none bound');
  {
    const diff = (a, b) => { let n = 0, worst = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { n++; worst = Math.max(worst, d); } } return { n, worst }; };
    const fresh = diff(r.d0, r.dFresh);
    check('(c) Classic after Physical frames on the kept plate is a fresh plate\'s Classic to the byte', fresh.n === 0, `${fresh.n} bytes differ, worst ${fresh.worst} levels`);
  }
  // (d), (e)
  {
    const luma = (p, i) => 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
    /*
      The centre of the disc's core in a window: the lab's plate is a black
      ground and the disc lights the lamp's colour through it, so each pixel
      is weighed by how far it stands above the level halfway between the
      window's darkest and lightest; the ground and any gentle shading weigh
      nothing, and the core moves as the disc does.
    */
    const centre = (p, x0, x1, y0, y1) => {
      let hi = 0, lo = 255;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const l = luma(p, y * SIZE + x); hi = Math.max(hi, l); lo = Math.min(lo, l); }
      const ground = (hi + lo) / 2;
      let w = 0, sx = 0, sy = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const d = Math.max(0, luma(p, y * SIZE + x) - ground);
        w += d; sx += d * (x + 0.5); sy += d * (y + 0.5);
      }
      return { x: sx / Math.max(w, 1e-9), y: sy / Math.max(w, 1e-9), w };
    };
    // The front's disc at 0.7 of the plate is seen at 0.8 of the frame (a plate uv is 1.5 frames), the back's (turned half a turn) at 0.2.
    const win = (p, x) => centre(p, Math.round(SIZE * (x - 0.1)), Math.round(SIZE * (x + 0.1)), Math.round(SIZE * 0.4), Math.round(SIZE * 0.6));
    // w is the Classic frame's weight and wq the Physical's: a window gone blank on either side reads as nothing measured.
    const moved = (a, b, x) => { const p = win(a, x), q = win(b, x); return { got: Math.hypot(q.x - p.x, q.y - p.y), dx: q.x - p.x, dy: q.y - p.y, w: p.w, wq: q.w }; };
    const nG = 1.333 + 3046 * (1 / 550 ** 2 - 1 / 589 ** 2);
    const nOG = 1.47 + 4900 * (1 / 550 ** 2 - 1 / 589 ** 2);
    // One plate uv is 1.5 frames on a square frame (uvToFluid, at zoom 1).
    const px = (uv) => Math.abs(uv) * 1.5 * SIZE;
    const g0 = 0.002;
    const lines = [
      ['(d) a top tilted by ' + TOP + ': the back plate\'s image moves by Snell at the top and out the floor, within 5%, along the tilt', r.d0, r.d1,
        px(rayShift({ mTop: TOP, nW: nG, water: g0, depth: 0.075 })), px(rayShift({ mTop: TOP, nW: nG, water: g0, depth: 0 }))],
      ['(e) a level top over oil whose underside tilts by ' + OIL + ': the back plate\'s image moves by Snell at the oil\'s underside, within 5%, along the tilt', r.e0, r.e1,
        px(rayShift({ mTop: 0, oil: g0 / 2, mUnder: -OIL, nO: nOG, nW: nG, water: g0 / 2, depth: 0.075 })), px(rayShift({ mTop: 0, oil: g0 / 2, mUnder: -OIL, nO: nOG, nW: nG, water: g0 / 2, depth: 0 }))],
    ];
    /*
      Signed: frame rows run against the plate's y (out.uv is +y up) and an
      image moves against its ray, so the two turn the twin's shift into
      rows down the frame; the mirror control's shift, the same size the
      other way, fails here.
    */
    for (const [name, a, b, want, frontWant] of lines) {
      const m = moved(a, b, 0.2);
      const along = Math.abs(m.dy) / Math.max(m.got, 1e-9);
      check(name, m.w > 0 && m.wq > 0.5 * m.w && Math.abs(m.dy - want) / want < 0.05 && along > 0.99,
        `moved ${m.got.toFixed(3)} px (${m.dx.toFixed(3)}, ${m.dy.toFixed(3)}) against ${want.toFixed(3)} px down the frame, 75 mm down at ${SIZE} px`);
      const f = moved(a, b, 0.8);
      check(`${name.slice(0, 3)} the front plate's own disc moves by under 0.13 px (its 2 mm of liquid alone)`, f.w > 0 && f.wq > 0.5 * f.w && f.got < frontWant + 0.1,
        `moved ${f.got.toFixed(3)} px; its own ray ${frontWant.toFixed(3)}`);
    }
    /*
      Where a disc is drawn, by the light it takes away: one band of the frame
      over the same frame without the dye, each pixel weighed by how much more
      than half of the disc's deepest shade it holds. The ground's own ramp is
      in both frames and divides out. A tone curve divides out only where it is
      straight, and these discs lie where it is: the ground there is about 156
      levels, under the knee Physical's curve starts to bend at. That is what
      lets (c) ask for 0.02 px between two lights.
    */
    const shade = (light, k, x) => {
      const p = r.steep[light], blank = r.ground[light];
      const x0 = Math.round(SIZE * (x - 0.1)), x1 = Math.round(SIZE * (x + 0.1)), y0 = Math.round(SIZE * 0.4), y1 = Math.round(SIZE * 0.6);
      const taken = (xx, y) => 1 - p[4 * (y * SIZE + xx) + k] / Math.max(1, blank[4 * (y * SIZE + xx) + k]);
      let deepest = 0;
      for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx++) deepest = Math.max(deepest, taken(xx, y));
      let w = 0, sx = 0, sy = 0;
      for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx++) {
        const d = Math.max(0, taken(xx, y) - deepest / 2);
        w += d; sx += d * (xx + 0.5); sy += d * (y + 0.5);
      }
      return { x: sx / Math.max(w, 1e-9), y: sy / Math.max(w, 1e-9), w };
    };
    // Same meaning as `moved` above: w is Classic's weight, wq the other light's.
    const shifted = (light, k, x) => { const p = shade('classic', k, x), q = shade(light, k, x); return { got: Math.hypot(q.x - p.x, q.y - p.y), dy: q.y - p.y, w: p.w, wq: q.w }; };
    /*
      Both pictures hold a disc, and about the same one. The upper bound is for
      a picture gone black or dim all over: every pixel of the window then takes
      light away, its middle is the window's middle, and that is where the disc
      was laid, so a frame with no disc in it read 0.0006 px out. It weighs some
      fifty times a disc.
    */
    const seen = (m) => m.w > 0 && m.wq > 0.5 * m.w && m.wq < 2 * m.w;
    // (c), held: (f)'s scene, its geometry read where the discs land (the tone curve moves the levels, not the places).
    {
      const heldBuf = r.steep.heldBuf;
      const hb = shifted('held', 1, 0.2), hf = shifted('held', 1, 0.8), lit = shifted('physical', 1, 0.2);
      // Held is still Physical's light: its curve draws the bright end of the ground darker than Classic does, so a held frame that quietly drew Classic is caught here.
      let curve = 0;
      for (let i = 1; i < r.ground.held.length; i += 4) curve = Math.max(curve, r.ground.classic[i] - r.ground.held[i]);
      check('(c) Physical with its surface held writes none and keeps Classic\'s geometry: both discs within 0.02 px of Classic\'s; with its surface the back disc moves', heldBuf === null
        && curve > 10 && seen(hb) && seen(hf) && hb.got < 0.02 && hf.got < 0.02 && lit.got > 1,
        `held: ${heldBuf === null ? 'no buffer' : 'a buffer'}, back ${hb.got.toFixed(3)} px, front ${hf.got.toFixed(3)} px; with the surface the back ${lit.got.toFixed(3)} px; its weight over Classic's ${(hb.wq / hb.w).toFixed(2)} and ${(hf.wq / hf.w).toFixed(2)}, the bright ground ${curve} levels under Classic's`);
    }
    // (f) each band's own index (Cauchy): the back disc's red and blue images land apart by the difference of their two rays.
    {
      const S = SIZE;
      const [red, green, blue] = [0, 1, 2].map((k) => shifted('physical', k, 0.2));
      const band = (nm) => 1.333 + 3046 * (1 / nm ** 2 - 1 / 589 ** 2);
      const at = (nm) => Math.abs(rayShift({ mTop: STEEP, nW: band(nm), water: g0, depth: 0.075 })) * 1.5 * S;
      const got = blue.dy - red.dy, want = at(465) - at(610);
      check(`(f) dispersion: through a top tilted by ${STEEP}, the back disc's blue lands past its red by their two rays' difference (Cauchy's water), within 20%`,
        seen(red) && seen(green) && seen(blue) && Math.abs(got - want) < 0.2 * want,
        `red ${red.dy.toFixed(3)} px, green ${green.dy.toFixed(3)}, blue ${blue.dy.toFixed(3)}: blue past red by ${got.toFixed(3)} px against ${want.toFixed(3)} at ${S} px (green alone ${at(550).toFixed(2)})`);
      // The front's own disc, inside the steep band too: its own ray through 2 mm, the shift the thin-layer bound above cannot see.
      const front = shifted('physical', 1, 0.8);
      const frontWant = rayShift({ mTop: STEEP, nW: band(550), water: g0, depth: 0 }) * 1.5 * S;
      check(`(f) the front plate's own disc through the same tilt moves by its own ray, within 20%, signed`, seen(front) && Math.abs(front.dy - frontWant) < 0.2 * Math.abs(frontWant),
        `moved ${front.dy.toFixed(3)} px against ${frontWant.toFixed(3)}`);
    }
  }

  /*
    (g) The shaken dish's wave on a plate that is not its grid (PLAN 52-4e).

    The Faraday surface is solved on 256 cells a side whatever the plate is
    (gpu/faraday.ts), and the surface pass adds it to the top's height at each
    of the plate's own cells, then differences that height for the normal and
    the curvature. Read between its samples with two-point weights, the wave
    is a sheet of flat facets: every difference that crosses a sample sees a
    kink and every one that does not sees none (PLAN 52-4e's audit read the
    curvature 95% off at 768, where two differences in three cross no sample).
    The pass now reads it with Catmull-Rom's four-point weights each way,
    which pass through every sample and keep the slope continuous.

    What each line compares with. The pass takes its slope by a central
    difference and its curvature on the five-point stencil at the plate's own
    spacing d, and of a wave of wavenumber k those read sin(k·d)/(k·d) of the
    slope and (2 − 2·cos(k·d))/(k·d)² of the curvature: 2.6% and 1.3% short on
    a 256 plate, by arithmetic and with nothing wrong. So the reference is
    that reading of the true wave, worked out here in closed form, and what is
    left is the read between samples alone (the error against the wave itself
    is printed beside it). Measured on the wave below, the old two-point read
    and then the cubic:

      plate 256   slope 0.02%, curvature 0.02%, both reads (a cell is a sample)
      plate 384   slope 2.96% → 0.26%, curvature 13.87% → 2.72%
      plate 512   slope 2.85% → 0.15%, curvature 7.53% → 7.17%

    The bars (0.5% on 256, 1% for the slopes, 4% for the 384 plate's
    curvature) sit between the two reads with room each side. A wave laid
    2.5% too low, which a blurring read would do, fails the 256 line, where
    the comparison with the wave itself would have read it as better. On 512
    the curvature is printed and not barred: at exactly two cells a sample
    every stencil crosses one kink, the facets' curvature comes out even, and
    the cubic's own second derivative, which jumps at each sample, does no
    better; a bar there would tell the two apart by a third of a point
    (PLAN 52-4e-3).

    The wave is lopsided on purpose: seventeen crests one way, fifteen the
    other, each at its own phase. The first wave tried had sixteen each way
    and no phase, and a read that swapped x and y, mirrored either, turned
    the grid half round or slid it a whole wave gave the same numbers to the
    last digit. This one has none of those symmetries: any of them moves the
    crests off the reference and reads near 100% or more.

    The wave is written straight into the shaker's surface buffer after one
    step with the shaker running at no strength (the buffer exists only while
    it runs, and that step leaves it level), and no step follows, so what the
    surface pass reads is exactly what was written.
  */
  {
    const G_WX = 17, G_WY = 15, G_PX = 0.7, G_PY = 1.9, G_AMP = 20e-6;
    const g = await page.evaluate(async ({ DISH, G_WX, G_WY, G_PX, G_PY, G_AMP, flat, SIGN }) => {
      const FN = 256;
      const half = (h) => { const sg = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? sg * f * 2 ** -24 : e === 31 ? NaN : sg * (1 + f / 1024) * 2 ** (e - 15); };
      const kx = 2 * Math.PI * G_WX / DISH, ky = 2 * Math.PI * G_WY / DISH, amp = flat ? 0 : G_AMP;
      const out = [];
      for (const n of [256, 384, 512]) {
        await lab.create(n);
        await lab.step(1, { faradayHz: 90, faraday: 0 });
        const solver = lab.solver(), wave = solver.fields.faraday;
        if (!wave || wave.n !== FN) { out.push({ n, missing: true }); continue; }
        const eta = new Float32Array(FN * FN);
        for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) eta[y * FN + x] = SIGN * amp * Math.cos(kx * (x + 0.5) * DISH / FN + G_PX) * Math.cos(ky * (y + 0.5) * DISH / FN + G_PY);
        solver.device.queue.writeBuffer(wave.eta, 0, eta);
        await lab.render(64, { lightModel: 1 }, { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, keepPlate: true });
        const w = await lab.plateSurface();
        if (!w || w[1] !== n) { out.push({ n, missing: true }); continue; }
        // What the pass's own stencil makes of the true wave at this plate's spacing d: a central difference is sin(k·d)/(k·d) of the slope, the five-point curvature (2 − 2·cos(k·d))/(k·d)² of each axis's share.
        const d = DISH / n, sinc = (t) => Math.sin(t) / t, lap = (t) => (2 - 2 * Math.cos(t)) / (t * t);
        const fx = sinc(kx * d), fy = sinc(ky * d), cx = kx * kx * lap(kx * d), cy = ky * ky * lap(ky * d);
        // Away from the rim (the pass clamps its stencil there): slope x, slope y and the curvature (kx² + ky²)·η of a shallow wave, against the wave itself and against the stencil's reading of it.
        let es = 0, ed = 0, ts = 0, ek = 0, eq = 0, tk = 0;
        for (let y = 8; y < n - 8; y++) for (let x = 8; x < n - 8; x++) {
          const i = 4 * (1 + y * n + x);
          const X = kx * (x + 0.5) * d + G_PX, Y = ky * (y + 0.5) * d + G_PY, cc = G_AMP * Math.cos(X) * Math.cos(Y);
          const sx = -G_AMP * kx * Math.sin(X) * Math.cos(Y), sy = -G_AMP * ky * Math.cos(X) * Math.sin(Y), kap = (kx * kx + ky * ky) * cc;
          const gx = half(w[i] & 0xffff), gy = half(w[i] >>> 16), gk = half(w[i + 3] & 0xffff);
          es += (gx - sx) ** 2 + (gy - sy) ** 2; ed += (gx - sx * fx) ** 2 + (gy - sy * fy) ** 2; ts += sx * sx + sy * sy;
          ek += (gk - kap) ** 2; eq += (gk - (cx + cy) * cc) ** 2; tk += kap * kap;
        }
        out.push({ n, slope: Math.sqrt(es / ts), slopeD: Math.sqrt(ed / ts), curve: Math.sqrt(ek / tk), curveD: Math.sqrt(eq / tk) });
      }
      return out;
    }, { DISH, G_WX, G_WY, G_PX, G_PY, G_AMP, flat: control === 'flat', SIGN });
    const at = (n) => g.find((v) => v.n === n) ?? { missing: true };
    const pc = (v) => `${(v * 100).toFixed(2)}%`;
    const say = (v, more = '') => v.missing ? 'no surface or no wave buffer' : `slope ${pc(v.slopeD)} off the stencil's reading of the wave (${pc(v.slope)} off the wave itself), curvature ${pc(v.curveD)} (${pc(v.curve)})${more}`;
    const g256 = at(256), g384 = at(384), g512 = at(512);
    check('(g) the shaken dish\'s wave on its own 256 grid: slope and curvature are the stencil\'s own reading of the wave, each within 0.5%',
      !g256.missing && g256.slopeD < 0.005 && g256.curveD < 0.005, say(g256));
    check('(g) the same wave on a 384 plate, read between its samples: slope within 1% of the stencil\'s reading, curvature within 4%',
      !g384.missing && g384.slopeD < 0.01 && g384.curveD < 0.04, say(g384));
    check('(g) the same wave on a 512 plate: slope within 1% of the stencil\'s reading',
      !g512.missing && g512.slopeD < 0.01, say(g512, '; the curvature is printed, not barred (52-4e-3)'));
  }
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
