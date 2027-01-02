/*
  `npm run neighbourlight`: does the wall of the bubble next door light a ring
  as the lamp in use, and that wall's own size, would? (PLAN 38h-16p-2, 38h-16p-3)

  A band of a projected bubble's rim sends the lamp's straight light nowhere.
  In clear water what lights it is the wall of a neighbour: a ray traced back
  from the band runs sideways between the two glasses, meets the neighbour's
  round wall, is turned down by it, leaves through the bottom glass and finds
  the lamp (38h-16p, `wallGuideLight` in src/gpu/wgsl/bubbleOptics.ts and the
  march in src/gpu/wgsl/plate/bubblesDrops.ts). `npm run guidelight` holds how
  much light that is. It asks nothing about where on the ring it lands, and
  its neighbours are all of the bubble's own size, so two faults pass it.

  How each is asked
  -----------------
  A clear dish drawn by the lab's own solver and plate at zoom 3 on the lamp
  ground, one bubble 10 cells in radius in the middle (the picture guidelight
  draws), and the light of the trapped band read as an angle from the
  direction of the neighbour. The reference is the same ray followed by a
  Monte Carlo in this file, through the same round walls and both glasses with
  Fresnel's shares. It keeps the angle each ray leaves toward the lamp at, so
  one set of rays answers for every lamp.

    cone  (38h-16p-2) the lamp is Dark Field's ring, and the light should land
          where that ring's rays do. The bulb fills the middle of the
          aperture, so a wall met straight on is brightest and the light is
          gone 0.15 radians to the side. The ring has a hole in the middle:
          its rays come in at a slant, the slant is what a wall met off the
          straight gives, and the rays say the arc is twice as wide with its
          brightest part to either side of the straight line, not on it. The
          plate as it stands draws the bulb's arc and multiplies all of it by
          the ring's share of the light, 3.4 times, so the whole is right (held
          below) and its place is wrong. Making the bulb's arc wider is not the
          fix, and fails: the outer zone's light is asked to be dimmer on the
          straight line than beside it.
          And the ring is two zones with a gel each. The inner zone's light
          is less slanted, so it lands nearer the straight line than the
          outer's. With a red inner gel and a blue outer one the arc's two
          colours have two widths; a plate that adds the gels up first and
          tints one arc with the sum has one.
    ball  (38h-16p-3) five neighbours in one picture, from 0.4 to 1.0 of half
          the gap in radius, each facing its own sixth of the ring. The march
          stops at a texel only where air fills more than 0.4 of the column,
          so a small ball sends nothing at all, and a growing one's light
          comes on at a step. Each ball's light is asked for as a share of the
          full wall's in the same picture, within a factor of 1.6 of the share
          the rays give a ball floating against the top glass (0.14, 0.19 and
          0.28 for the three smallest; one at half the depth sends up to 1.2
          times that, so where it floats does not decide the line).
          The picture is drawn at two distances because the march steps half a
          gap at a time: at the nearer the ball of 0.6 is found today, at the
          further it is jumped. Finding every ball by the name the field gives
          its texels, or by any air at all in place of the 0.4, both pass
          (measured). So does a lower threshold that still finds the 0.4: this
          check does not see where a smaller ball's light would come on, since
          one of 0.3 sends under two levels. The name also marks three texels past a ball's rim, and
          a wall lit from there as if the ray had met it would light the ring
          to both sides of where the ball stands: held below, the ring is dark
          past each ball's own arc.
          On a grid of 384, since at 192 the smallest is a third of a cell.
          The shows draw at 256 to 1024.

  Held on every run, whatever is owed: under the bulb the arc has the width the
  rays give it, Dark Field's whole light is the rays' within a factor of 1.6,
  the ring's far side is dark, the ball of 0.85 sends its share,
  nothing lands beside a ball's own arc, and every neighbour is where it was
  stood.

  `--owed=<ids>` names the ones that are not built. An owed line may fail, and
  prints ` owed `, only while its thing is not there at all: every reading it
  would move still stands where a plate without it leaves them. The build that
  makes it takes its own word out of the run line in scripts/checks.json, and
  half of a build fails here by name.

  The rays are `npm run guidelight`'s, copied and not shared: that check holds
  the law these two items change, and one that moved with this file could not.
*/
import { build } from 'esbuild';

const checks = [];
let failed = 0;
const check = (name, ok, detail = '') => {
  checks.push(name);
  if (!ok) failed += 1;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const IDS = ['cone', 'ball'];
/** Whether a thing is not there at all, decided from its own readings below. */
const absent = Object.fromEntries(IDS.map((id) => [id, false]));
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `${unknown.join(', ')} is not one of ${IDS.join(', ')}`);
/** A line that threw read nothing, and nothing read is never "not built yet": it fails whatever is owed. */
const owedCheck = (id, lines) => {
  const good = lines.every((l) => l.ok);
  for (const { name, ok, detail, threw } of lines) {
    if (!owed.has(id) || threw) check(name, ok, detail);
    else if (absent[id]) console.log(` owed  ${name} — ${detail}`);
    else if (!ok) check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  }
  if (owed.has(id) && absent[id]) checks.push(`${id} (owed)`);
  if (owed.has(id) && !absent[id] && good) check(`${id} is still in --owed`, false, `all ${lines.length} of its lines pass, so it is no longer owed: take "${id}" out of --owed`);
};
/** One line's reading, kept from taking the rest of the run down when it throws. */
const line = (name, f) => {
  try { const [ok, detail] = f(); return { name, ok, detail }; } catch (e) { return { name, ok: false, threw: true, detail: `threw: ${String(e?.message ?? e).split('\n')[0]}` }; }
};

// In node_modules/.cache/, never the repo root, for the reason scripts/bubbleoptics.mjs gives: two runs side by side.
const out = 'node_modules/.cache/neighbourlight-check.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/bubbleOptics.ts'; export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts'; export { ringGel } from './src/lib/darkField.ts'; export { RING_IN, RING_MID, RING_OUT, DARK_EXPOSURE } from './src/gpu/wgsl/plateDarkField.ts';",
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const B = await import(`../${out}`);

// ── The scene, in the lab's own measures ────────────────────────────────────
const N = 192, FINER = 2, SIZE = 640, ZOOM = 3;
/** The middle bubble's radius in cells of the 192 grid (1.04 mm each), and the water between its rim and a neighbour's. */
const CELLS = 10, APART = 2.9, FURTHER = 3.6;
/** Water's index in the green. */
const n = B.N_WATER_RGB[1];
/** Pixels across the plate (its picture is 1.5 windows wide), across a cell, and across half the gap; cells in one gap. */
const PLATE = SIZE * 1.5 * ZOOM, CELL = PLATE / N;
const RHO = 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * PLATE, GAP = 2 * RHO / CELL;
/** Where in the band the ring is read, as the sine of the wall's slope: the trapped band is about 0.72 to 0.88. */
const BAND = [0.76, 0.80, 0.84];
/** The balls' radii as shares of half the gap, and the way each stands from the bubble. The sixth way is left empty. */
const BALLS = [0.4, 0.5, 0.6, 0.85, 1].map((size, i) => ({ size, toward: i * Math.PI / 3 }));
/** The gels: the inner zone's red and the outer's blue, as deep as they go. */
const GELS = { darkField: 1, rheinberg: 1, rheinbergInner: 0, rheinbergOuter: 240 };

const SCENES = {
  bulb: { set: {} },
  ring: { set: { darkField: 1, rheinberg: 0 } },
  gels: { set: GELS },
  balls: { balls: true, finer: FINER },
  ballsFurther: { balls: true, finer: FINER, apart: FURTHER },
};
/** One picture: the pockets are stood in clear water and settled, and drawn. */
async function draw(page, { finer = 1, apart = APART, balls = false, set = {} }) {
  const stood = balls ? BALLS.map((b) => [b.toward, b.size * RHO / PLATE]) : [[0, CELLS / N]];
  return page.evaluate(async (o) => {
    const { lab } = window;
    const dt = lab.look('oil-and-water').settings.globalSpeed * 0.2;
    const still = { thinGap: 1, dt };
    const u = (Math.floor(0.5 * o.N) + 0.37) / o.N, v = (Math.floor(0.5 * o.N) + 0.61) / o.N;
    const solver = lab.solver();
    solver.setBubbles(new Float32Array(0), 0, new Float32Array(0));
    solver.clear();
    const at = [[u, v, o.r]];
    for (const [t, r] of o.stood) at.push([u + (o.r + o.apart + r) * Math.cos(t), v + (o.r + o.apart + r) * Math.sin(t), r]);
    solver.setBubbles(new Float32Array(at.flatMap(([x, y, r]) => [x, y, r, 1])), at.length,
      new Float32Array(at.flatMap(() => [0, 0, 1.3, 0.5])));
    await lab.step(3, { ...still, bubbleClear: 1 });
    const px = await lab.render(o.SIZE, { lampGround: 1, bubbleGlow: 0, bubbleTint: 0, ...o.set }, { zoom: o.ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.51 });
    return { px: Array.from(new Uint8ClampedArray(px)), u, v };
  }, { stood, set, N: N * finer, r: CELLS / N, apart: apart / N, SIZE, ZOOM });
}

// ── Reading a picture ───────────────────────────────────────────────────────
/** A screen level as light, 0 to 1: 2.2 is the plate's own display curve. */
const light = (level) => (level / 255) ** 2.2;
const lv = (y) => (255 * y ** (1 / 2.2)).toFixed(1);
/** A channel's level at a point between pixels. */
const level = (px, ch) => (x, y) => {
  const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
  const p = (i, j) => px[4 * (i + j * SIZE) + ch];
  return (p(x0, y0) * (1 - fx) + p(x0 + 1, y0) * fx) * (1 - fy) + (p(x0, y0 + 1) * (1 - fx) + p(x0 + 1, y0 + 1) * fx) * fy;
};
/** The light so many pixels from the middle bubble's centre, at an angle. */
const spot = (pic, ch, radius, t) => light(level(pic.px, ch)(SIZE / 2 + (pic.u - 0.5) * PLATE + Math.cos(t) * radius, SIZE / 2 - (pic.v - 0.5) * PLATE - Math.sin(t) * radius));
/** The trapped band's mean light from `from` to `to` radians off the direction `toward`, both sides of it. */
const band = (pic, ch, toward, from, to) => {
  let sum = 0;
  for (const s of BAND) for (let k = 0; k < 24; k++) for (const side of [-1, 1]) {
    sum += spot(pic, ch, CELLS * CELL - RHO + s * RHO, toward + side * (from + (k + 0.5) / 24 * (to - from)));
  }
  return sum / (BAND.length * 48);
};
/** An arc's light in steps of `STEP` radians away from the straight line. */
const STEP = 0.05, STEPS = 12;
const arc = (pic, ch) => Array.from({ length: STEPS }, (_, i) => band(pic, ch, 0, i * STEP, (i + 1) * STEP));
const whole = (a) => a.reduce((q, y) => q + y, 0) / a.length;
/** The mean angle its light lands at, radians off the straight line. */
const width = (a) => a.reduce((q, y, i) => q + y * (i + 0.5) * STEP, 0) / a.reduce((q, y) => q + y, 0);
/** The light a tenth to 0.15 radians off the straight line against the light on it. */
const lobe = (a) => a[2] / a[0];

// ── What the ring should be ─────────────────────────────────────────────────
/**
 * One ray, traced back from the eye off the trapped band until it reaches the
 * lamp or is lost: what is left of it, and the slant it leaves at in aperture
 * radii. Lengths are gaps, the layer is z 0 to 1. A pocket wider than the gap
 * is a flat disc with a half-round wall, the one `meniscusRay` turns light on;
 * one with a `z` is a ball about that height. The layer takes e of the light
 * in three gaps (`GUIDE_GAPS`), as the law has it.
 */
const wallAt = (p, b) => {
  if (b.z !== undefined) return Math.hypot(p[0] - b.x, p[1] - b.y, p[2] - b.z) - b.r;
  const q = Math.max(Math.hypot(p[0] - b.x, p[1] - b.y) - (b.r - 0.5), 0);
  return Math.hypot(q, p[2] - 0.5) - 0.5;
};
const facing = (p, b) => {
  const dx = p[0] - b.x, dy = p[1] - b.y, l = Math.hypot(dx, dy), q = Math.max(l - (b.r - 0.5), 0);
  const v = b.z !== undefined ? [dx, dy, p[2] - b.z] : [q * dx / l, q * dy / l, p[2] - 0.5], m = Math.hypot(...v);
  return v.map((a) => a / m);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function rayBack(pockets, s, phi, random, anyHeight = false) {
  const c = Math.sqrt(1 - s * s), r = pockets[0].r - 0.5 + s * 0.5;
  let d = [2 * c * s * Math.cos(phi), 2 * c * s * Math.sin(phi), 2 * c * c - 1];
  let p = [r * Math.cos(phi), r * Math.sin(phi), 0.5 + c * 0.5].map((a, i) => a + d[i] * 1e-3);
  if (anyHeight) { p = [(pockets[0].r + 0.01) * Math.cos(phi), (pockets[0].r + 0.01) * Math.sin(phi), random()]; if (random() < 0.5) d[2] = -d[2]; }
  let kept = 1;
  for (let k = 0; k < 3000 && kept > 1e-4 && Math.hypot(p[0], p[1]) < 40; k++) {
    let gap = Infinity, b = null;
    for (const q of pockets) { const e = wallAt(p, q); if (e < gap) { gap = e; b = q; } }
    const glass = d[2] > 0 ? (1 - p[2]) / d[2] : d[2] < 0 ? -p[2] / d[2] : Infinity;
    if (gap < 1e-4 && dot(facing(p, b), d) < 0) {
      const m = facing(p, b), ci = -dot(m, d), si = Math.sqrt(Math.max(0, 1 - ci * ci));
      if (random() < (si * n >= 1 ? 1 : B.fresnelOut(si, n))) {
        d = d.map((a, i) => a + 2 * ci * m[i]);
        p = p.map((a, i) => a + m[i] * 2e-3);
        continue;
      }
      // Through the wall into the pocket's air, and so down to the lamp or up and lost.
      const ct = Math.sqrt(1 - n * n * si * si), t = d.map((a, i) => n * a + (n * ci - ct) * m[i]);
      return t[2] >= 0 ? null : [kept, Math.hypot(t[0], t[1]) / B.BUBBLE_NA];
    }
    if (glass <= Math.max(gap, 1e-5)) {
      p = p.map((a, i) => a + d[i] * glass);
      kept *= Math.exp(-glass / B.GUIDE_GAPS);
      const sine = Math.hypot(d[0], d[1]);
      if (sine * n < 1 && random() >= B.fresnelOut(sine, n)) return d[2] < 0 ? [kept, sine * n / B.BUBBLE_NA] : null;
      d = [d[0], d[1], -d[2]];
      p[2] = Math.min(1 - 1e-9, Math.max(1e-9, p[2]));
      continue;
    }
    const go = Math.max(gap * 0.999, 5e-5);
    p = p.map((a, i) => a + d[i] * go);
    kept *= Math.exp(-go / B.GUIDE_GAPS);
  }
  return null;
}
/** The same rays on every run. */
const dice = () => { let q = 7; return () => { q = q * 48271 % 2147483647; return q / 2147483647; }; };
/** The lamps, as the share of each a ray leaving at slant d finds: the bulb with its glow, and the ring's two zones (`ringShare`, wgsl/plateDarkField.ts). */
const zone = (a, b) => (d) => Math.max(0, b * b * B.pupilPass(d, b) - a * a * B.pupilPass(d, a)) * B.DARK_EXPOSURE / B.BUBBLE_BULB_FILL ** 2;
const LAMPS = { bulb: (d) => B.LAMP_WHOLE * B.lampPass(d), inner: zone(B.RING_IN, B.RING_MID), outer: zone(B.RING_MID, B.RING_OUT) };
/**
 * The arc one bubble of the same size sends, under each lamp, in the steps
 * `arc` reads. Followed from its own height every ray meets the wall at one
 * height, set by how far off the wall is; from any height it is the mean over
 * those distances, which is what the plate draws. The arc's shape is held
 * between the two: they agree on how wide it is (0.108 and 0.097 radians
 * under the ring) and not on how deep its middle dips.
 */
function wallArc(rays, anyHeight) {
  const r = CELLS / GAP, pockets = [{ x: 0, y: 0, r }, { x: (2 * CELLS + APART) / GAP, y: 0, r }], random = dice();
  const got = Object.fromEntries(Object.keys(LAMPS).map((l) => [l, new Array(STEPS).fill(0)]));
  for (let k = 0; k < rays; k++) {
    const phi = random() * STEP * STEPS, hit = rayBack(pockets, BAND[k % 3] + (random() - 0.5) * 0.03, phi, random, anyHeight);
    if (hit) for (const l in LAMPS) got[l][Math.floor(phi / STEP)] += hit[0] * LAMPS[l](hit[1]) * STEPS / rays;
  }
  return got;
}
/**
 * The bulb's light a ball of `size` half gaps sends, afloat against the top glass, over `ARC` radians either side of it. The ray may be at any height as
 * it leaves the bubble: every ray of this band runs at nearly one slope, so
 * followed from its own height they all meet the ball at one height, and a
 * hair's difference in where the ball stands decides whether they meet it at
 * all. The plate does not follow that zigzag (it takes its mean, as
 * `wallGuideLight` says), and no show would hold it still.
 */
const ARC = 0.05;
function ballLight(size, rays) {
  const r = size / 2, random = dice();
  const pockets = [{ x: 0, y: 0, r: CELLS / GAP }, { x: (CELLS + APART) / GAP + r, y: 0, r, z: 1 - r }];
  let sum = 0;
  for (let k = 0; k < rays; k++) {
    const hit = rayBack(pockets, BAND[k % 3] + (random() - 0.5) * 0.03, random() * ARC, random, true);
    if (hit) sum += hit[0] * LAMPS.bulb(hit[1]);
  }
  return sum / rays;
}

// ── Drawing them ────────────────────────────────────────────────────────────
const { openLab } = await import('./lab.mjs');
const { page, close } = await openLab();
const pics = {}, thrown = {};
/** A picture that could not be drawn fails the lines that read it, and says why, and leaves the others. */
const pic = (name) => { if (!pics[name]) throw new Error(`${name} was not drawn: ${thrown[name]}`); return pics[name]; };
let rays = null, mean = null, balls = null;
try {
  let made = 0;
  for (const [name, scene] of Object.entries(SCENES)) {
    const size = N * (scene.finer ?? 1);
    if (size !== made) await page.evaluate((s) => window.lab.create(s, s), made = size);
    const drawn = draw(page, scene).catch((e) => { thrown[name] = String(e?.message ?? e).split('\n')[0]; return null; });
    // The page is another process, so the rays cost the run nothing while it draws its first picture.
    rays ??= wallArc(90000, false);
    mean ??= wallArc(90000, true);
    balls ??= BALLS.map((b) => ballLight(b.size, 50000));
    pics[name] = await drawn;
  }
} finally {
  await close();
}
const R = 0, G = 1, BLUE = 2;
const f2 = (a) => a.toFixed(2), f3 = (a) => a.toFixed(3), times = (a) => `${f2(a)}×`;
const within = (a, by) => a > 1 / by && a < by;
const safely = (f) => { try { return f(); } catch { return NaN; } };
const gel = [B.ringGel(GELS.rheinbergInner, 1), B.ringGel(GELS.rheinbergOuter, 1)];
/** The ring's arc by the rays, through its two gels in a channel, or bare. */
const ringRays = (ch, from = rays) => from.inner.map((y, i) => y * (ch === undefined ? 1 : gel[0][ch]) + from.outer[i] * (ch === undefined ? 1 : gel[1][ch]));
/** How much further out the blue arc lands than the red. */
const parted = (blue, red) => width(blue) / width(red);

// ── Held now ────────────────────────────────────────────────────────────────
for (const l of [
  line('under the bulb the arc is as wide as its rays make it', () => {
    const got = width(arc(pic('bulb'), G)), want = width(rays.bulb);
    return [within(got / want, 1.25), `light lands ${f3(got)} radians off the straight line, the rays ${f3(want)} (within a factor of 1.25)`];
  }),
  line('and under the ring its whole light is the rays\'', () => {
    // Its own height's rays bring twice what the mean over heights does, and a plate drawing either is right.
    const got = [[pic('ring'), G], [pic('gels'), R, R], [pic('gels'), BLUE, BLUE]].map(([p, c, through]) => [whole(arc(p, c)), whole(ringRays(through)), whole(ringRays(through, mean))]);
    return [got.every(([a, own, most]) => a > most / 1.6 && a < own * 1.6), `${got.map(([a, own, most]) => `level ${lv(a)}, the rays ${lv(own)}, or ${lv(most)} as the mean over how far off the wall is`).join('; ')} (bare, red through its gel and blue through its own; within a factor of 1.6 of the two)`];
  }),
  line('the side of the ring that faces no neighbour is dark', () => {
    const got = ['bulb', 'ring', 'gels'].map((s) => Math.max(...[R, G, BLUE].map((c) => band(pic(s), c, Math.PI, 0, 2.5))));
    return [Math.max(...got) < light(3), `level ${got.map(lv).join(', ')} under the bulb, the ring and the gels (under 3)`];
  }),
  line('the neighbours are where they were stood, and the rest of the plate is lit', () => {
    const at = (s, cells, toward) => spot(pic(s), G, (CELLS + cells) * CELL, toward), rims = [at('bulb', APART + 0.2, 0)], bare = [at('bulb', APART + 0.2, Math.PI)];
    // A ball is darkest near its outline, where its wall turns the lamp away.
    for (const [s, apart] of [['balls', APART], ['ballsFurther', FURTHER]]) {
      for (const b of BALLS) rims.push(at(s, apart + 0.12 * b.size * RHO / CELL, b.toward));
      bare.push(at(s, apart + 0.5, 5 * Math.PI / 3), at(s, 1.5, 0));
    }
    return [Math.max(...rims) < light(130) && Math.min(...bare) > light(230), `level ${rims.map(lv).join(', ')} just inside their rims (under 130), ${lv(Math.min(...bare))} or more elsewhere (over 230)`];
  }),
]) check(l.name, l.ok, l.detail);

const ballShare = (s, i) => band(pic(s), G, BALLS[i].toward, 0, ARC) / band(pic(s), G, BALLS[BALLS.length - 1].toward, 0, ARC);
const rayShare = (i) => balls[i] / balls[BALLS.length - 1];
const SMALL = BALLS.map((b, i) => i).filter((i) => BALLS[i].size < 0.8);
for (const l of [
  line('a ball of 0.85 of half the gap sends its share of a full wall\'s light', () => {
    const got = ['balls', 'ballsFurther'].map((s) => ballShare(s, 3)), full = band(pic('balls'), G, BALLS[4].toward, 0, ARC);
    return [got.every((a) => within(a / rayShare(3), 1.6)) && full > light(20), `${got.map(f2).join(' and ')} of it at the two distances, the rays ${f2(rayShare(3))} (within a factor of 1.6); the full wall's is level ${lv(full)} (over 20)`];
  }),
  line('no ball lights the ring beside its own arc', () => {
    const got = ['balls', 'ballsFurther'].flatMap((s) => BALLS.map((b) => band(pic(s), G, b.toward, 0.09, 0.2) / band(pic(s), G, BALLS[4].toward, 0, ARC)));
    return [Math.max(...got) < 0.01, `${Math.max(...got).toExponential(1)} of the full wall's light or less from 0.09 to 0.2 radians to its sides (under 0.01)`];
  }),
]) check(l.name, l.ok, l.detail);

// ── cone (38h-16p-2) ────────────────────────────────────────────────────────
absent.cone = [() => width(arc(pic('ring'), G)) / width(arc(pic('bulb'), G)), () => parted(arc(pic('gels'), BLUE), arc(pic('gels'), R))].every((f) => within(safely(f), 1.06))
  && safely(() => lobe(arc(pic('gels'), BLUE))) < 0.3;
owedCheck('cone', [
  line('38h-16p-2: under Dark Field\'s ring the arc is as wide as the ring\'s rays make it', () => {
    const got = width(arc(pic('ring'), G)), want = width(ringRays());
    return [within(got / want, 1.25), `light lands ${f3(got)} radians off the straight line, the rays ${f3(want)} (within a factor of 1.25)`];
  }),
  line('38h-16p-2: and the outer zone\'s light is brighter to either side of the straight line than on it', () => {
    const got = lobe(arc(pic('gels'), BLUE)), want = lobe(ringRays(BLUE)), least = lobe(ringRays(BLUE, mean));
    return [got > 1 && got < want * 1.25, `${times(got)} the straight line's light a tenth of a radian off it, the rays ${times(want)}, or ${times(least)} as the mean over how far off the wall is (over 1, and no more than a quarter past the rays)`];
  }),
  line('38h-16p-2: with a red inner gel and a blue outer one, the blue lands further out than the red', () => {
    const got = parted(arc(pic('gels'), BLUE), arc(pic('gels'), R)), want = parted(ringRays(BLUE), ringRays(R));
    return [got > 1 + (want - 1) / 2 && got < 1 + (want - 1) * 2, `${times(got)} as far, the rays ${times(want)} (from half to twice that difference)`];
  }),
]);

// ── ball (38h-16p-3) ────────────────────────────────────────────────────────
absent.ball = ['balls', 'ballsFurther'].every((s) => SMALL.slice(0, 2).every((i) => safely(() => ballShare(s, i)) < 0.01)) && safely(() => ballShare('ballsFurther', 2)) < 0.01;
owedCheck('ball', [['balls', APART], ['ballsFurther', FURTHER]].map(([s, apart]) => line(`38h-16p-3: the small balls send their share too, ${apart} cells off`, () => {
  const got = SMALL.map((i) => ballShare(s, i));
  return [SMALL.every((i, k) => within(got[k] / rayShare(i), 1.6)), `${SMALL.map((i, k) => `radius ${BALLS[i].size}: ${f3(got[k])} of the full wall's, the rays ${f3(rayShare(i))}`).join('; ')} (each within a factor of 1.6)`];
})));

console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
