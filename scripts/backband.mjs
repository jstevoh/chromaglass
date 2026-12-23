#!/usr/bin/env node
/**
 * The back plate's lights through the front surface, per band, on the black ground (PLAN 52-4b).
 *
 *   npm run backband                     (the solver and the plate, in the lab: any adapter that computes and renders)
 *   npm run backband -- --owed=fringe    (the owed form: checks.json ran it until PLAN 52-4b was built, 2026-12-23)
 *
 * The phenomenon. Water's index falls with wavelength (Cauchy: about 1.339 at
 * 465 nm, 1.331 at 610 nm), so a ray through a tilted surface bends blue more
 * than red, and whatever lies behind the liquid is seen with a coloured fringe:
 * its blue image lands past its red one by the difference of the two rays. That
 * is true of everything behind the front surface, not only of the dye: the back
 * plate's edge light, its ring light and its shadowgraph are light coming up
 * through the same surface, and each band of them goes where that band's ray goes.
 *
 * Where it stands. Under Light = Physical, `backFluid` (wgsl/plateSurface.ts)
 * decodes the back plate's dye once per band, at each band's own ray; but the
 * rest of the back layer's light (layer1.ts: the near field from `derived1`,
 * the wall light, the boundary edge, the ring light) is read once, at the
 * green ray. On the lamp's white ground the picture is the dye's shadow, so it
 * is the dye that is seen and surface.mjs (f) reads the fringe at Cauchy's,
 * within 20% (1.00 of it here, 2026-12-19). On the black ground the disc is
 * seen through those lights too, which all land with green, and the fringe
 * reads 0.65 of Cauchy's (0.168 px against 0.258 at 512 px; 30 to 40% when
 * the item was written, 2026-12-12): the same surface, the same dye, two
 * thirds of the colour.
 *
 * The measure. surface.mjs (f)'s scene, with only the ground changed: a top
 * tilted by 0.15 for 12 mm either side of the back disc's ray, the back plate
 * 75 mm down, the disc's image drawn under Classic (no surface, no fringe) and
 * under Physical. Each channel's image is found by its weight: on black,
 * where the disc is light, all its light above the ground; on white, where
 * it is a shadow, how far it stands under the window's middle level. Its shift is Physical's centroid less Classic's, and the fringe is
 * blue's shift less red's. Cauchy's answer is the CPU trace of the two rays
 * (Snell into the water at the top, out the flat floor, down the 75 mm), the
 * same function surface.mjs checks the green ray against.
 *
 * Lines:
 *   fringe  on the black ground, blue lands past red by the two rays'
 *           difference, within 20% (the white ground's bar).
 *
 * Controls (each must pass, or the owed line says nothing):
 *   - the same measure on the lamp's white ground reads Cauchy's within 20%
 *     (the surface and the per-band dye are there, so a miss on black is
 *     the lights, not the scene);
 *   - a level top on the black ground reads no fringe (under a tenth of
 *     Cauchy's: the measure does not invent one from the lights' own colour);
 *   - the black ground's disc is seen at all: every channel's weight under
 *     Physical is over half of Classic's, and the green image moves by its own
 *     ray within 20% (the scene's geometry is the one (f) checks).
 *
 * Owed. While the black ground's fringe falls short of the bar (under 0.5 of
 * Cauchy's by the centroid read: lights that land with green can only pull it short, never past),
 * an owed `fringe` prints as owed. If it passes while owed, the check fails
 * and asks for "fringe" to come out of --owed in scripts/checks.json; if it
 * reads past 1.2 of Cauchy's, something was built and overshoots, and it
 * fails too. The building PR takes "fringe" out of --owed; it never moves
 * the bar.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const IDS = ['fringe'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = {};
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const N = 256, DISH = 0.2, STEEP = 0.15, SIZE = 512;

// surface.mjs's CPU trace for a level floor and no oil: the lens's ray straight down, Snell at the top (slope mTop
// along y) into the water, Snell out the flat floor into air, carried down the water and the back plate's depth.
function rayShift({ mTop, nW, water, depth }) {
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
  const d = refract([0, 0, -1], unit(mTop), 1, nW);
  const y = d[1] * water / -d[2];
  const o = refract(d, [0, 0, 1], nW, 1);
  return (y + o[1] * depth / -o[2]) / DISH;
}

const { page, close } = await openLab();
try {
  const r = await page.evaluate(async ({ N, DISH, STEEP, SIZE }) => {
    await lab.create(N);
    const solver = lab.solver();
    const device = solver.device;
    const dx = DISH / N, c = DISH / 2;
    const GAP_M = lab.DISH_GAP_METRES / lab.DISH_REST_GAP;
    // The top laid as the gap between the glasses, the view's last word (as surface.mjs lays it).
    const view = device.createTexture({ size: [N, N], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    const top = (f) => {
      const w = new Uint32Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        w[(y * N + x) * 4 + 3] = Math.max(0, Math.min(65535, Math.round(65535 * (f((x + 0.5) * dx, (y + 0.5) * dx) / GAP_M) / 0.06)));
      }
      device.queue.writeTexture({ texture: view }, w, { bytesPerRow: N * 16 }, [N, N]);
      solver.viewTex = view;
    };
    lab.surfaceLevelling(false);
    const g0 = lab.DISH_GAP_METRES;
    lab.dyeDisc(0.7, 0.5, 0.02, [0.2, 0.2, 0.2], 3);
    lab.flush();
    const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, keepPlate: true };
    const back = { ...plain, backPlate: true, backRotation: Math.PI };
    // Saturation at 1 (no push), so each band's picture is its own.
    const two = { layerCount: 2, backDepth: 1, saturationBoost: 1 };
    const shot = async (set) => Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...two, ...set }, back)));
    const out = {};
    // The steep top, 0.15 for 12 mm either side of the back disc's ray (the gap's 4 mm is the most it holds).
    top((x, y) => g0 + Math.min(0.0018, Math.max(-0.0018, STEEP * (y - c))));
    for (const ground of [0, 1]) {
      out[`c${ground}`] = await shot({ lightModel: 0, lampGround: ground });
      out[`p${ground}`] = await shot({ lightModel: 1, lampGround: ground });
    }
    // The level top on black: no tilt, no fringe.
    top(() => g0);
    out.lc = await shot({ lightModel: 0, lampGround: 0 });
    out.lp = await shot({ lightModel: 1, lampGround: 0 });
    return out;
  }, { N, DISH, STEEP, SIZE });

  const S = SIZE, g0 = 0.002;
  /*
    One channel's image in the window round the back disc (turned half a turn,
    it is seen at 0.2 of the frame): its centroid down the frame, each pixel
    weighed by how far it stands from the window's middle level, above it
    where the disc is light (the black ground) and below it where it is a
    shadow (the white ground). The ground and its gentle shading weigh
    nothing.

    On the black ground the light disc is weighed by all its light above the
    ground (v - lo, the window's darkest pixel), not by what stands above the
    middle level. 52-4b puts the edge and gooey lights on each band's own
    ray, and they draw the disc as a bright one-pixel rim (248) round a
    dimmer middle (140). The middle level, (248 + 0) / 2 = 124, then sits
    only 16 under the middle, so the read weighs little but the rim's upper
    half, and which rim pixels clear 124 turns on where the rim falls across
    the pixel grid. Measured in the lab on the build (scratch sweep of the
    disc by quarter pixels, 2026-12-23, over 31s-3e's tent-area blur): the
    middle-level read gave 1.45, 1.41, 1.17 and 1.11 of Cauchy's at phases 0,
    1/4, 1/2 and 3/4 of a pixel, the plain centroid 1.03, 1.05, 1.03 and 0.95
    (under 31s-3b's sampled blur, which moved edges under a texel, the same
    centroid read swung 0.95 to 1.25). On main, where the lights
    still land with green, the same two reads gave 0.53 to 0.65 and 0.29 to
    0.33: the centroid still tells a build that splits the lights from one
    that does not, by more. The white ground keeps the middle level: there
    the disc is a shadow with no rim, and the read was steady (1.01).
  */
  const chan = (p, k, light) => {
    const x0 = Math.round(S * 0.1), x1 = Math.round(S * 0.3), y0 = Math.round(S * 0.4), y1 = Math.round(S * 0.6);
    let hi = 0, lo = 255;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = p[4 * (y * S + x) + k]; hi = Math.max(hi, v); lo = Math.min(lo, v); }
    const g = light ? lo : (hi + lo) / 2;
    let w = 0, sy = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const v = p[4 * (y * S + x) + k], d = Math.max(0, light ? v - g : g - v);
      w += d; sy += d * (y + 0.5);
    }
    return { y: sy / Math.max(w, 1e-9), w };
  };
  const band = (nm) => 1.333 + 3046 * (1 / nm ** 2 - 1 / 589 ** 2);
  const at = (nm, m = STEEP) => Math.abs(rayShift({ mTop: m, nW: band(nm), water: g0, depth: 0.075 })) * 1.5 * S;
  const want = at(465) - at(610);
  const read = (a, b, light) => {
    const sh = [0, 1, 2].map((k) => { const p = chan(a, k, light), q = chan(b, k, light); return { d: q.y - p.y, w: p.w, wq: q.w }; });
    return { sh, fringe: sh[2].d - sh[0].d, seen: sh.every((s) => s.w > 0 && s.wq > 0.5 * s.w) };
  };
  const say = (m) => `red ${m.sh[0].d.toFixed(3)} px, green ${m.sh[1].d.toFixed(3)}, blue ${m.sh[2].d.toFixed(3)}: blue past red by ${m.fringe.toFixed(3)} px against ${want.toFixed(3)} (${(m.fringe / want).toFixed(2)} of Cauchy's)`;
  const black = read(r.c0, r.p0, true), white = read(r.c1, r.p1, false), level = read(r.lc, r.lp, true);
  const green = at(550);

  check('control: the disc on the black ground is seen, Classic and Physical alike (every channel\'s weight under Physical over half of Classic\'s), and its green image moves by its own ray within 20% (the scene (f) checks)',
    black.seen && Math.abs(black.sh[1].d - green) < 0.2 * green,
    `weights ${black.sh.map((s) => `${s.w.toFixed(0)}→${s.wq.toFixed(0)}`).join(', ')}; green moved ${black.sh[1].d.toFixed(3)} px against ${green.toFixed(3)}`);
  check('control: on the lamp\'s white ground the same scene reads Cauchy\'s fringe within 20% (the surface and the per-band dye are there)',
    white.seen && Math.abs(white.fringe - want) < 0.2 * want, say(white));
  check('control: a level top on the black ground reads no fringe (under a tenth of Cauchy\'s through the tilt)',
    level.seen && Math.abs(level.fringe) < 0.1 * want, `blue past red by ${level.fringe.toFixed(3)} px; the tilt's answer ${want.toFixed(3)}`);
  /*
    Owed while the lights still land with green, which pulls the fringe short
    of Cauchy's, never past it: 0.65 of it on 2026-12-19 by the middle-level
    read, 0.29 to 0.33 by the centroid read (2026-12-23). Owed only between
    0.2 and 0.5 of it, so a build that loses the fringe altogether (0, or
    blue landing short of red) fails as built and missing rather than
    staying owed for ever. And the pass needs the lights still there: each
    channel's weight on the black ground under Physical within 20% of
    Classic's (0.86 of it on 2026-12-19), since dimming or dropping the edge,
    ring and wall lights would also bring the fringe up to Cauchy's without
    any light landing per band.
  */
  const kept = black.sh.every((s) => s.w > 0 && Math.abs(s.wq - s.w) < 0.2 * s.w);
  absent.fringe = black.fringe > 0.2 * want && black.fringe < 0.5 * want;
  owedCheck('fringe', `on the black ground, through a top tilted by ${STEEP}, the back disc's blue lands past its red by their two rays' difference (Cauchy's water), within 20%, with every channel's weight within 20% of Classic's: every light from behind goes where its own band's ray goes, none dropped`,
    black.seen && kept && Math.abs(black.fringe - want) < 0.2 * want, `${say(black)}; Physical's weights ${black.sh.map((s) => (s.wq / s.w).toFixed(2)).join(', ')} of Classic's`);
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
