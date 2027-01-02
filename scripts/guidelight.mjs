/*
  `npm run guidelight`: does a bubble's ring take its light from the layer it
  really sits in? (PLAN 38h-16n, 38h-16o, 38h-16p)

  A band of a projected bubble's rim sends the lamp's straight light nowhere:
  the meniscus there is steeper than the critical angle. What lights it instead
  is light running sideways inside the liquid, held between the two glasses by
  total reflection (38h-16l, `layerLight` in src/lib/bubbleOptics.ts, and the
  same law in WGSL). That law was written for a layer that is the same all the
  way out: one share of light scattered (0.16) for every colour, the dye beside
  the pocket taken as the dye everywhere, and the dye as the only thing that can
  turn a lamp ray into the guide. Three items of the plan say where the plate is
  not like that, and `npm run bubbleoptics` cannot see any of them, because it
  holds the plate to that same law under a level dye. This check holds the plate
  to the light traced through the layer that is there.

  How each is asked
  -----------------
  One grey bubble, 10 cells in radius (about five gaps of the dish), drawn by
  the lab's own solver and plate at zoom 3 on the lamp ground, and the mean of
  three circles inside the trapped band read off the picture. Ratios are of
  light, not of screen levels: 2.2 is the plate's own display curve.

    trace    (38h-16o) the dye beside the bubble is the same in every picture
             and only what lies more than 5 cells away changes. Light in the
             guide falls by e in three gaps of clear liquid and faster in dye,
             so what lies 5 to 12 cells off still feeds the ring: clear water
             there costs it about a third of its light, a dark pool nearly
             doubles it. The reference is the scattered light summed along the
             way in, through the dye the PICTURE shows (its own columns, read off
             the same render), so it is the plate's dye that is asked about and
             not the numbers the scene was laid with. It is first order: what
             scatters twice is a few in a hundred at this dye.
             Why 5 cells and not nearer: the plate takes the dye it paints
             beside a rim from about three cells out (`COLUMN_HOLE`), to stay
             clear of the liquid the pocket pushed aside. A ring of dye
             narrower than that is not a scene the picture can be held to.
    menisci  (38h-16p) clear water, so no dye scatters anything, and six
             bubbles stood round the one. Their walls are menisci too: a lamp
             ray that meets one a little outside the trapped band leaves it
             flat enough to stay in the guide, and arrives. The reference is
             that ray followed by a Monte Carlo in this file, off the same
             round wall `meniscusRay` uses, through both glasses, with
             Fresnel's shares. The bar is a factor of four in light either way,
             because a build is free to choose how it gets there, and the lab's
             own dish and a wall's exact shape move the answer. One bubble is
             held to its own rays and six to theirs: one near wall fills a
             narrow part of the ring's horizon, and light that did not care
             how many walls there were would pass either alone.
             What stands between the two is asked as well: the same neighbour
             eight cells off, with and without a pool of dark dye half way.
             The wall's light crosses that pool, so the ring's side facing it
             keeps the share Beer's law leaves and no more. As first built the
             whole way was charged with the dye at the rim, which is clear
             here, and the pool took nothing: 0.99 of the light came through
             where 0.18 should.
             A drop of oil is not here on purpose. Its edge against water turns
             a lamp ray at most about 50 degrees, where 48.6 are needed to stay
             in the guide, so it feeds the ring next to nothing; the item names
             drop edges and this is what they come to.
    albedo   (38h-16n, its pigment half only) a level magenta dye that takes
             3.6 times as much of the red and blue as of the green. A
             colourant that scatters (a pigment) scatters most where it absorbs
             least, so the green it passes should carry more than the 0.16 of a
             carbon black, which scatters all colours alike. The bar asks for
             half as much light again, which here is an albedo of about 0.26 in
             the green, and stops at a dye that absorbs nothing. The item's
             other half, a dissolved dye, scatters next to nothing (0.001 to
             0.01) and would be darker, not brighter: a plate that took every
             colour for a dissolved dye fails here, and should, because the
             plate knows three absorbances a cell and not what a colourant is
             until PLAN 53-19b gives it inks. Fluorescence waits for the same.
             Grey dye must stay as it is, and so must the red and blue the
             magenta absorbs: both are held now.

  Held on every run, whatever is owed: the ring in a level grey dye is the law's
  own, a pool 18 cells off (nine gaps) hardly moves it, a bubble alone in clear
  water is dark there, and the scenes really are what they are meant to be: the
  dye beside the bubble, what lies past it, and in clear water a lit plate with
  the neighbours' rims where they were stood and nowhere else.

  The level grey line reads the law with whatever `DYE_ALBEDO` says, so it would
  follow that number anywhere. The number itself is held to 0.1 to 0.2 by law 17
  of `npm run bubbleoptics`, against measured carbon blacks.

  `--owed=<ids>` names the ones that are not built. An owed line may fail, and
  prints ` owed `, only while its thing is not there at all: every one of the
  readings it would move still stands where a plate without it leaves them. The
  build that makes it takes its own word out of the run line in
  scripts/checks.json, and half of a build, or one on the wrong side of the
  bubble, fails here by name.

  What a build is asked for by name, and nothing more: that
  src/lib/bubbleOptics.ts still exports `layerLight`, `DYE_ALBEDO` (the grey
  one), `LAMP_WHOLE`, `GUIDE_GAPS`, `BUBBLE_NA`, `lampPass`, `fresnelOut` and
  `N_WATER_RGB`. How the plate gets its light is the build's own business.

  In node_modules/.cache/, never the repo root, for the reason
  scripts/bubbleoptics.mjs gives: two runs side by side.
*/
import { build } from 'esbuild';

const checks = [];
let failed = 0;
const check = (name, ok, detail = '') => {
  checks.push(name);
  if (!ok) failed += 1;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const IDS = ['albedo', 'trace', 'menisci'];
/** Whether a thing is not there at all, decided from its own reading below. */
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

const out = 'node_modules/.cache/guidelight-check.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/bubbleOptics.ts'; export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';",
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const B = await import(`../${out}`);

// ── The scene, in the lab's own measures ────────────────────────────────────
const N = 192, SIZE = 640, ZOOM = 3;
/** The bubble's radius and, for the pools, how far out the dye beside it stays the same, in solver cells (1.04 mm each). */
const CELLS = 10, NEAR = 5;
/** Water's index in the green: the band's edges move a hundredth over the three. */
const n = B.N_WATER_RGB[1];
/** Pixels across the plate (its picture is 1.5 windows wide), across a cell, and across half the gap. */
const PLATE = SIZE * 1.5 * ZOOM, CELL = PLATE / N;
const RHO = 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * PLATE;
/** Cells in one gap: 1.92. */
const GAP = 2 * RHO / CELL;
/** Where in the band the ring is read, as the sine of the wall's slope: the trapped band is about 0.72 to 0.88. */
const BAND = [0.76, 0.80, 0.84];
/** Pale grey: about 0.06 of an absorbance a gap. Pale is where the layer is clearest, so where what is far away counts most. */
const PALE = 0.02, DARK = 0.4;
/**
 * A soft magenta, about 1.8 of an absorbance a gap in red and blue and 0.5 in
 * green. Not a stronger one: the plate prints a deeply coloured layer purer
 * than the light in it, so at 0.9, 0.2, 0.9 the green outside read 0.13 a gap,
 * the ring was lit as by 0.19, and today's one albedo came to 1.30 times its
 * own law. At this one it comes to 0.90, where a grey of the same depth is 0.84.
 */
const MAGENTA = [0.8, 0.35, 0.8];
/**
 * How much finer the grid of the two fine scenes is: 384, where every other scene is on 192. There
 * one gap of liquid happens to be about two cells, so a trace that walked in cells (38h-16o as it
 * was first written) was right in all of them. The shows draw at 256 to 1024, where it stopped
 * short of what lies past the near dye: at 576, clear water there cost the ring nothing (1.00 times
 * the level dye's light) where it should cost a third. A 576 grid takes this check minutes a
 * picture and a 384 one half a minute, so the pool starts seven plain cells out instead of five:
 * one of the finer grid's cells past where seven steps of two of them are last read.
 */
const FINER = 2;
/** Six neighbours' rims, this far from the bubble's own: a gap and a half. */
const APART = 2.9;
/** One neighbour far enough off (four gaps) to stand a pool between, and the pool: cells past the rim, clear of the rim's own reading and of the neighbour. */
const APART_POOL = 8, POOL = [3.5, 6.5];

/**
 * Every picture. `near` and `far` are the dye's amount beside the bubble and
 * past `width` cells from its rim (`side`: only on the right of it), `around`
 * how many bubbles of its own size stand round it, `apart` cells from its rim,
 * and `pool` a band of dark dye on its right with clear water on both sides.
 */
const SCENES = {
  level: { near: PALE, far: PALE, width: NEAR },
  clearBeyond: { near: PALE, far: 0, width: NEAR },
  poolBeyond: { near: PALE, far: DARK, width: NEAR },
  poolRight: { near: PALE, far: DARK, width: NEAR, side: true },
  poolFarOff: { near: PALE, far: DARK, width: 18 },
  alone: {},
  one: { around: 1 },
  six: { around: 6 },
  oneFar: { around: 1, apart: APART_POOL },
  poolAlone: { pool: POOL },
  poolBetween: { pool: POOL, around: 1, apart: APART_POOL },
  magenta: { near: 0.3, far: 0.3, width: NEAR, rgb: MAGENTA },
  // The same dish on a finer grid (`FINER`), last because the solver is made again for them.
  levelFine: { near: PALE, far: PALE, width: 7, finer: FINER },
  poolFine: { near: PALE, far: DARK, width: 7, finer: FINER },
};

/**
 * One picture. The pockets are stood and settled first and the dye is laid
 * after, so none of it is displaced by a pocket arriving: what the scene says
 * is beside the rim is what is there.
 */
async function draw(page, { finer = 1, ...scene }) {
  return page.evaluate(async (o) => {
    const { lab } = window;
    const dt = lab.look('oil-and-water').settings.globalSpeed * 0.2;
    const still = { thinGap: 1, dt };
    const u = (Math.floor(0.5 * o.N) + 0.37) / o.N, v = (Math.floor(0.5 * o.N) + 0.61) / o.N;
    const solver = lab.solver();
    solver.setBubbles(new Float32Array(0), 0, new Float32Array(0));
    solver.clear();
    const at = [[u, v]];
    for (let i = 0; i < (o.around ?? 0); i++) {
      const t = i * Math.PI / 3, d = (2 * o.CELLS + o.APART) / o.N;
      at.push([u + d * Math.cos(t), v + d * Math.sin(t)]);
    }
    solver.setBubbles(new Float32Array(at.flatMap(([x, y]) => [x, y, o.CELLS / o.N, 1])), at.length,
      new Float32Array(at.flatMap(() => [0, 0, 1.3, 0.5])));
    await lab.step(2, { ...still, bubbleClear: 1 });
    const rgb = o.rgb ?? [0.5, 0.5, 0.5], dye = new Array(o.N * o.N * 4).fill(0);
    if (o.near || o.pool) {
      for (let j = 0; j < o.N; j++) for (let i = 0; i < o.N; i++) {
        const dx = i + 0.5 - u * o.N, dy = j + 0.5 - v * o.N, past = Math.hypot(dx, dy) - o.CELLS;
        const amount = o.pool ? (dx > 0 && past > o.pool[0] && past < o.pool[1] ? o.DARK : 0)
          : past < -1 ? 0 : past > o.width && (!o.side || dx > 0) ? o.far : o.near;
        const k = 4 * (i + j * o.N);
        for (let c = 0; c < 3; c++) dye[k + c] = rgb[c] * amount;
        dye[k + 3] = amount;
      }
    }
    lab.addDye(dye);
    lab.flush(dt);
    await lab.step(1, { ...still, bubbleClear: 0 });
    const px = await lab.render(o.SIZE, { lampGround: 1, bubbleGlow: 0, bubbleTint: 0 }, { zoom: o.ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.51 });
    return { px: Array.from(new Uint8ClampedArray(px)), u, v };
  }, { ...scene, width: (scene.width ?? 0) * finer, N: N * finer, SIZE, ZOOM, DARK, CELLS: CELLS * finer, APART: (scene.apart ?? APART) * finer });
}

// ── Reading a picture ───────────────────────────────────────────────────────
/** A screen level as light, 0 to 1. */
const light = (level) => (level / 255) ** 2.2;
/** A channel's level at a point between pixels. */
const level = (px, ch) => (x, y) => {
  const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
  const p = (i, j) => px[4 * (i + j * SIZE) + ch];
  return (p(x0, y0) * (1 - fx) + p(x0 + 1, y0) * fx) * (1 - fy) + (p(x0, y0 + 1) * (1 - fx) + p(x0 + 1, y0 + 1) * fx) * fy;
};
/**
 * The mean light, 0 to 1, round the bubble at a radius in pixels, or over `half`
 * radians either side of `toward` (0 is the right). Each sample is made light
 * before the mean is taken, never the mean level made light after: what comes
 * from six neighbours lies on the ring in patches, and the light of its mean
 * level was four tenths of its mean light (three hundredths of it for one
 * neighbour), where the rays it is held to are a mean of light.
 */
const around = (pic, ch, radius, toward = 0, half = Math.PI) => {
  const f = level(pic.px, ch), cx = SIZE / 2 + (pic.u - 0.5) * PLATE, cy = SIZE / 2 - (pic.v - 0.5) * PLATE;
  let sum = 0, seen = 0;
  for (let k = 0; k < 192; k++) {
    const t = toward - half + (k + 0.5) / 192 * 2 * half, x = cx + Math.cos(t) * radius, y = cy - Math.sin(t) * radius;
    if (x < 1 || y < 1 || x > SIZE - 2 || y > SIZE - 2) continue;
    sum += light(f(x, y)); seen += 1;
  }
  if (!seen) throw new Error(`nothing of the circle ${(radius / CELL).toFixed(1)} cells out is in the picture`);
  return sum / seen;
};
/** The trapped band's light, 0 to 1: the wall at slope s stands s half gaps out from the pocket's flat top. */
const ring = (pic, ch, toward, half) => BAND.reduce((a, s) => a + around(pic, ch, CELLS * CELL - RHO + s * RHO, toward, half), 0) / BAND.length;
/** The dye's absorbance a gap, so many cells out from the rim, as the picture shows it against the lamp's white. */
const column = (pic, ch, toward, half) => (cells) => -Math.log(Math.max(light(0.5), around(pic, ch, (CELLS + cells) * CELL, toward, half)));
const lv = (y) => (255 * y ** (1 / 2.2)).toFixed(1);

// ── What the ring should be ─────────────────────────────────────────────────
const KEPT = Math.sqrt(1 - 1 / n / n);
/**
 * 38h-16l's law with the layer let vary: the light the dye scatters into the
 * guide at each place, times what is left of it by the time it is at the wall.
 * With one absorbance everywhere the sum is the law itself, which the first
 * line below holds. Within three cells the plate paints the dye of three cells
 * out (`COLUMN_HOLE`), and past twelve the picture's own edge comes in, so the
 * column is held at those two.
 */
const traced = (x) => {
  const perCell = 8, d = 1 / perCell / GAP;
  let left = 1, sum = 0;
  for (let k = 0; k < 60 * perCell; k++) {
    const X = x(Math.min(12, Math.max(3, (k + 0.5) / perCell))), lost = X + 1 / B.GUIDE_GAPS, here = Math.exp(-lost * d);
    const lit = X < 1e-3 ? 1 - X / 2 : (1 - Math.exp(-X)) / X;
    sum += B.DYE_ALBEDO * X * lit * left * (1 - here) / lost;
    left *= here;
  }
  const X0 = x(3), again = B.DYE_ALBEDO * X0 / (X0 + 1 / B.GUIDE_GAPS) * KEPT;
  return B.LAMP_WHOLE * B.BUBBLE_NA ** 2 / (4 * n * n) * sum / (1 - again);
};

/**
 * One ray, traced back from the eye off the trapped band until it reaches the
 * lamp or is lost: its share of the lamp's light. Lengths are gaps, the layer
 * is z 0 to 1, and every pocket is a flat disc with a half-round wall, the one
 * `meniscusRay` turns light on. The layer takes e of it in three gaps
 * (`GUIDE_GAPS`), as the law has it.
 */
const wallAt = (p, b) => { const q = Math.max(Math.hypot(p[0] - b.x, p[1] - b.y) - (b.r - 0.5), 0); return Math.hypot(q, p[2] - 0.5) - 0.5; };
const facing = (p, b) => {
  const dx = p[0] - b.x, dy = p[1] - b.y, l = Math.hypot(dx, dy), q = Math.max(l - (b.r - 0.5), 0);
  const v = [q * dx / l, q * dy / l, p[2] - 0.5], m = Math.hypot(...v);
  return v.map((a) => a / m);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function rayBack(pockets, s, phi, random) {
  const c = Math.sqrt(1 - s * s), r = pockets[0].r - 0.5 + s * 0.5;
  let d = [2 * c * s * Math.cos(phi), 2 * c * s * Math.sin(phi), 2 * c * c - 1];
  let p = [r * Math.cos(phi), r * Math.sin(phi), 0.5 + c * 0.5].map((a, i) => a + d[i] * 1e-3);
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
      return t[2] >= 0 ? 0 : kept * B.lampPass(Math.hypot(t[0], t[1]) / B.BUBBLE_NA);
    }
    if (glass <= Math.max(gap, 1e-5)) {
      p = p.map((a, i) => a + d[i] * glass);
      kept *= Math.exp(-glass / B.GUIDE_GAPS);
      const sine = Math.hypot(d[0], d[1]);
      if (sine * n < 1 && random() >= B.fresnelOut(sine, n)) return d[2] < 0 ? kept * B.lampPass(sine * n / B.BUBBLE_NA) : 0;
      d = [d[0], d[1], -d[2]];
      p[2] = Math.min(1 - 1e-9, Math.max(1e-9, p[2]));
      continue;
    }
    const go = Math.max(gap * 0.999, 5e-5);
    p = p.map((a, i) => a + d[i] * go);
    kept *= Math.exp(-go / B.GUIDE_GAPS);
  }
  return 0;
}
/** The band's light with `count` pockets of the scene's own size round it. The same rays on every run. */
function menisciLight(count) {
  const r = CELLS / GAP, d = (2 * CELLS + APART) / GAP, pockets = [{ x: 0, y: 0, r }];
  for (let i = 0; i < count; i++) pockets.push({ x: d * Math.cos(i * Math.PI / 3), y: d * Math.sin(i * Math.PI / 3), r });
  let q = 7, sum = 0;
  const random = () => { q = q * 48271 % 2147483647; return q / 2147483647; };
  const rays = 120000;
  for (let k = 0; k < rays; k++) sum += rayBack(pockets, BAND[k % 3] + (random() - 0.5) * 0.03, random() * 2 * Math.PI, random);
  return B.LAMP_WHOLE * sum / rays;
}

// ── Drawing them ────────────────────────────────────────────────────────────
const { openLab } = await import('./lab.mjs');
const { page, close } = await openLab();
const pics = {};
/** A picture that could not be drawn fails the lines that read it, and says why, and leaves the others. */
const thrown = {};
const pic = (name) => { if (!pics[name]) throw new Error(`${name} was not drawn: ${thrown[name]}`); return pics[name]; };
let walls = null;
try {
  await page.evaluate((size) => window.lab.create(size, size), N);
  let made = N;
  for (const [name, scene] of Object.entries(SCENES)) {
    const size = N * (scene.finer ?? 1);
    if (size !== made) await page.evaluate((s) => window.lab.create(s, s), made = size);
    const drawn = draw(page, scene).catch((e) => { thrown[name] = String(e?.message ?? e).split('\n')[0]; return null; });
    // The page is another process, so the rays cost the run nothing while it draws its first picture.
    walls ??= { none: menisciLight(0), one: menisciLight(1), six: menisciLight(6) };
    pics[name] = await drawn;
  }
} finally {
  await close();
}

const G = 1, R = 0, BLUE = 2;
const LEFT = Math.PI, ARC = 1;
/** Half the arc, in radians, that faces the one neighbour: its wall lights about 15 degrees either way, brightest in the middle. */
const FACING = 0.12;
const times = (a) => `${a.toFixed(2)}×`;
const safely = (f) => { try { return f(); } catch { return NaN; } };
/** How much of the level dye's ring a scene's ring has, on the plate and traced. */
const share = (name) => ring(pic(name), G) / ring(pic('level'), G);
const tracedShare = (name) => traced(column(pic(name), G)) / traced(column(pic('level'), G));
/** A channel's ring in the magenta against what the law gives it at the one grey albedo. */
const overGrey = (ch) => ring(pic('magenta'), ch) / B.layerLight(column(pic('magenta'), ch)(NEAR), n);
/** The right of the ring against its left, with the dark pool on the right. */
const rightOverLeft = () => ring(pic('poolRight'), G, 0, ARC) / ring(pic('poolRight'), G, LEFT, ARC);

// ── Held now ────────────────────────────────────────────────────────────────
for (const l of [
  line('a level grey dye lights the ring by the layer\'s own law', () => {
    const got = ring(pic('level'), G), x = column(pic('level'), G)(NEAR), law = B.layerLight(x, n);
    return [Math.abs(got / law - 1) < 0.25, `level ${lv(got)} of 255 where ${lv(law)} is asked for, ${times(got / law)} its light (0.75 to 1.25), at ${x.toFixed(3)} absorbed a gap`];
  }),
  line('and light traced through a level layer comes to that same law', () => {
    const x = column(pic('level'), G)(NEAR), a = traced(() => x) / B.layerLight(x, n);
    return [Math.abs(a - 1) < 0.02, `${times(a)} (0.98 to 1.02)`];
  }),
  line('the dye beside the bubble is the same in every pool scene', () => {
    const near = ['level', 'clearBeyond', 'poolBeyond', 'poolRight', 'poolFarOff'].map((s) => column(pic(s), G)(3));
    return [Math.max(...near) - Math.min(...near) < 0.03 && Math.min(...near) > 0.03, `${near.map((x) => x.toFixed(3)).join(', ')} absorbed a gap, 3 cells out`];
  }),
  line('and what lies past it is a clear layer, and a pool', () => {
    const [c, p] = ['clearBeyond', 'poolBeyond'].map(tracedShare);
    return [c < 0.75 && p > 1.5, `traced through the picture's own dye they should have ${times(c)} (under 0.75) and ${times(p)} (over 1.5) the level dye's light`];
  }),
  line('a pool nine gaps off hardly reaches the ring', () => {
    const a = share('poolFarOff');
    return [Math.abs(a - 1) < 0.2, `${times(a)} the level dye's light (0.8 to 1.2)`];
  }),
  line('a bubble alone in clear water is dark there', () => {
    const got = ring(pic('alone'), G);
    return [got < light(2), `level ${lv(got)} (under 2)`];
  }),
  line('and in clear water the plate is lit, and dark only at the rims that were stood there', () => {
    // A picture that never drew is black all over and would read as a ring with no light in it.
    const scenes = [['alone', 0], ['one', 1], ['six', 6]], bright = [], rims = [], bare = [];
    for (const [name, count] of scenes) {
      const p = pic(name);
      bright.push(around(p, G, CELLS / 2 * CELL), around(p, G, (CELLS + 1) * CELL));
      // Just inside a neighbour's rim, if there is one that way.
      for (let i = 0; i < 6; i++) (i < count ? rims : bare).push(around(p, G, (CELLS + APART + 0.2) * CELL, i * Math.PI / 3, 0.03));
    }
    return [Math.min(...bright, ...bare) > light(230) && Math.max(...rims) < light(60),
      `the pocket's middle and the plate beside it ${lv(Math.min(...bright))} or more, where no neighbour stands ${lv(Math.min(...bare))} or more (over 230), at the ${rims.length} neighbours' rims ${lv(Math.max(...rims))} or less (under 60)`];
  }),
  line('and magenta sends the ring no more of the red and blue it absorbs than carbon would', () => {
    const a = [R, BLUE].map(overGrey);
    return [a.every((q) => q > 0.05 && q < 1.25), `red ${times(a[0])}, blue ${times(a[1])} (0.05 to 1.25)`];
  }),
]) check(l.name, l.ok, l.detail);

// ── trace (38h-16o) ─────────────────────────────────────────────────────────
/** Not there at all is all three where they stand without it: a trace that only feeds one side, or only sees pools, is there and wrong. */
absent.trace = [() => share('clearBeyond'), () => share('poolBeyond'), rightOverLeft].every((f) => Math.abs(safely(f) - 1) < 0.08);
owedCheck('trace', [
  line('38h-16o: clear water past the dye beside it dims the ring', () => {
    const a = share('clearBeyond');
    return [a > 0.45 && a < 0.82, `${times(a)} the level dye's light (0.45 to 0.82), traced ${times(tracedShare('clearBeyond'))}`];
  }),
  line('38h-16o: a dark pool there brightens it', () => {
    const a = share('poolBeyond');
    return [a > 1.35 && a < 2.4, `${times(a)} (1.35 to 2.4), traced ${times(tracedShare('poolBeyond'))}`];
  }),
  line('38h-16o: and on a grid twice as fine a pool as many gaps out does too', () => {
    const a = ring(pic('poolFine'), G) / ring(pic('levelFine'), G), t = traced(column(pic('poolFine'), G)) / traced(column(pic('levelFine'), G));
    return [t > 1.35 && Math.abs(a / t - 1) < 0.25, `${times(a)}, traced ${times(t)} (over 1.35, and the two within a quarter)`];
  }),
  line('38h-16o: a pool on the right brightens the right of the ring', () => {
    const p = pic('poolRight'), a = rightOverLeft();
    return [a > 1.3 && a < 2.4, `${times(a)} its left (1.3 to 2.4), traced ${times(traced(column(p, G, 0, ARC)) / traced(column(p, G, LEFT, ARC)))}`];
  }),
]);

// ── menisci (38h-16p) ───────────────────────────────────────────────────────
absent.menisci = ['one', 'six'].every((s) => safely(() => ring(pic(s), G)) < light(1));
owedCheck('menisci', [
  line('38h-16p: six bubbles round it light its ring through clear water', () => {
    const got = ring(pic('six'), G), a = got / walls.six;
    return [a > 1 / 4 && a < 4, `level ${lv(got)} where the rays come to ${lv(walls.six)}, ${times(a)} their light (0.25 to 4)`];
  }),
  line('38h-16p: one bubble beside it lights it too, and less than six do', () => {
    const one = ring(pic('one'), G), a = one / walls.one, more = ring(pic('six'), G) / one;
    return [a > 1 / 4 && a < 4 && more > 2.5 && more < 12, `level ${lv(one)} where the rays come to ${lv(walls.one)}, ${times(a)} their light (0.25 to 4); six give ${times(more)} its light (2.5 to 12; the rays ${times(walls.six / walls.one)})`];
  }),
  line('38h-16p: a dark pool between the two takes its share of the neighbour\'s light', () => {
    const facing = (s) => ring(pic(s), G, 0, FACING), dye = column(pic('poolAlone'), G, 0, FACING);
    // From three cells out, half a cell before the pool: nearer the rim the water is clear and the picture there is the rim's own shade, which is not dye.
    let deep = 0;
    for (let c = 3.125; c < APART_POOL; c += 0.25) deep += dye(c) * 0.25 / GAP;
    const kept = (facing('poolBetween') - facing('poolAlone')) / facing('oneFar'), beer = Math.exp(-deep);
    return [beer < 0.3 && kept > beer / 2 && kept < beer * 2, `${kept.toFixed(2)} of it comes through, where the pool's own dye leaves ${beer.toFixed(2)} (within a factor of two, and under 0.3 so that there is a pool)`];
  }),
]);
check('and by the rays, a bubble alone in clear water has none', walls.none < 1e-6, `${walls.none.toExponential(1)} of the lamp`);

// ── albedo (38h-16n) ────────────────────────────────────────────────────────
absent.albedo = Math.abs(safely(() => overGrey(G)) - 1) < 0.25;
owedCheck('albedo', [
  line('38h-16n, a pigment: magenta scatters more of the green it passes than carbon would', () => {
    const x = column(pic('magenta'), G)(NEAR), a = overGrey(G), all = B.layerLight(0, n, x) / B.layerLight(x, n);
    return [a > 1.5 && a <= all, `${times(a)} the light of an albedo of ${B.DYE_ALBEDO} (over 1.5, and no more than the ${times(all)} of a dye that absorbs none), at ${x.toFixed(2)} a gap`];
  }),
]);

console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
