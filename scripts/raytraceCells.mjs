/**
 * The Mac's half of the foam cells (PLAN 52-13g-2), run by `npm run raytrace`.
 *
 * Line 0j (raycpu.mjs) holds the shipped kernel text to the right pixels, but
 * it hands the kernel its walls through the CPU harness's own buffer. What it
 * cannot see is the Swift: RayFields.swift reading the CGP1 tail out of the
 * page's bytes, and RayRenderer.swift laying the walls out in buffer 6 the way
 * `raySphereHit` indexes them. These lines are those steps, on the
 * Mac's own GPU, and they are kept here rather than in raytrace.mjs because that
 * file is already past the size at which new code goes beside it.
 *
 * 12. The reader: the page's encoder writes a body for three bubbles pressed into
 *     one another, the app reads it on its live path, and it must find as many
 *     walls and borders as the page's own reader does (and more than none), and lay
 *     them out in buffer 6 row for row as this file works them out from the same body.
 * 13. The walls drawn: the pressed pair rendered with its walls, without them,
 *     and with no bubbles at all. Without the walls each dome shows through the
 *     other, so the two pictures must differ, but only inside the outline of the
 *     pair, and only over a part of it (where the two overlap).
 * 14. The liquid drawn where three walls meet (52-13o): three pressed bubbles
 *     with their border and without it. RayRenderer.swift writes a border three
 *     times, once in each bubble's own frame, beside the rows of the two walls it
 *     lies between. The pictures must differ along the whole of the thread and
 *     nowhere that a ray does not pass through it; but a thread drawn from two of
 *     its three bubbles passes that, so the rows themselves are read back and
 *     compared too. Line 0k holds the shader's own picture of the thread to the
 *     laws, and 0m says off the Mac which wrong threads this question catches.
 */
import { pressed } from './raycpuBorders.mjs';
import { cellRows } from './raycpu.mjs';

/** Three pressed bubbles over a lamp that is behind the whole of the thread: line 13's camera looks past the lamp's edge there, and black against black says nothing. */
export const threadScene = (O) => ({
  plate: [0.02, 0.02], media: [[1, 0, 0], [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 1]], up: [0, 1, 0], aperture: 0, focus: 0.03, lightBlur: 1e-7,
  layers: [{ flat: 0.002, above: 0, below: 1 }], lights: [[0, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, 0.05]],
  eye: [0.008, -0.004, 0.034], target: [0, 0.0013, 0.006], fovY: 0.27,
});

/** Line 14's bars. What they catch and what they let by is printed by line 0m, which asks them of threads drawn wrong on purpose. */
export const threadHolds = (t) => t.found === 1 && t.changed > 0.45 * t.seen && t.astray <= 0.02 * t.seen && t.eighths === 8;
export const threadSaid = (t) => (t.found === 1 ? `${t.changed} pixels changed of the ${t.seen} that look at it, ${t.astray} off it, ${t.eighths} of 8 lengths of it seen` : `${t.found} threads worked out, not one`);

/**
 * How many of the rows the app wrote in buffer 6 are not the rows this scene has. Both sides are floats that came by
 * different sums, so a number may be off by a float's own rounding and no more; 20 nm is a tenth of the thinnest wall.
 * A bubble with no corner has nowhere for its corners to start, and what is written there is nobody's business.
 */
export function rowsApart(got, scene) {
  const want = cellRows(scene), n = scene.spheres.length;
  if (!Array.isArray(got) || got.length !== want.length) return Infinity;
  return want.reduce((bad, row, i) => bad + (row.every((v, k) => (i < n && k === 2 && row[3] === 0) || Math.abs(v - got[i][k]) <= 2e-8 + 1e-6 * Math.abs(v)) ? 0 : 1), 0);
}

/** The walls as the body lists them. The page's reader files each under its bubble and so forgets the order they came in, which is what a corner names them by. */
function wallsInOrder(body) {
  const v = new DataView(body.buffer ?? body, body.byteOffset ?? 0, body.byteLength);
  for (let at = 0; at + 12 <= v.byteLength; at += 4) {
    if (v.getUint32(at, true) !== 0x31504743) continue;   // 'CGP1', src/lib/rays.ts
    return [...Array(v.getUint32(at + 4, true)).keys()].map((p) => [v.getUint32(at + 12 + p * 24, true), ...[1, 2, 3, 4, 5].map((k) => v.getFloat32(at + 12 + p * 24 + k * 4, true))]);
  }
  return [];
}

/**
 * Line 14's question, asked of whatever draws the scene: `draw(name, extra)` hands back { w, h, px }. A pixel looks at
 * the thread when its ray passes the axis closer than the liquid reaches from it, between the ends the bubbles give it.
 * Every face here is a soap film and the ray runs straight, so where it passes is geometry and not another picture.
 * Rays are taken at five points of the pixel, because the picture is a mean over the pixel and not over its middle.
 */
export function threadDrawn(O, scene, draw) {
  const h = 0.00225, balls = [[-h, 0], [h, 0], [0, h * Math.sqrt(3)]].map(([x, y]) => [[x, y, 0.006], 0.003]), cells = pressed(O, balls, 400, 250);
  if (cells.borders.length !== 1) return { found: cells.borders.length };
  const [, at, axis, r] = cells.borders[0], reach = r / Math.sqrt(3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, k) => v - b[k]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a));
  const half = Math.sqrt(balls[0][1] ** 2 - Math.hypot(at[0] - balls[0][0][0], at[1] - balls[0][0][1]) ** 2);
  const wet = draw('cells-thread', cells), dry = draw('cells-nothread', { ...cells, borders: [] });
  const f = unit(sub(scene.target, scene.eye)), right = unit(cross(f, scene.up)), up = cross(right, f), th = Math.tan(scene.fovY / 2);
  let seen = 0, changed = 0, astray = 0; const along = new Set();
  for (let i = 0; i < wet.w * wet.h; i++) {
    const x = i % wet.w, y = Math.floor(i / wet.w);
    let near = Infinity, where = 0;
    for (const [a, b] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) {
      const sx = ((x + a) / wet.w * 2 - 1) * th * wet.w / wet.h, sy = (1 - (y + b) / wet.h * 2) * th;
      const d = unit(f.map((v, k) => v + right[k] * sx + up[k] * sy)), o = sub(scene.eye, at), da = dot(d, axis), s = (dot(o, axis) - dot(o, d) * da) / (1 - da * da);
      const t = Math.max(-half - reach, Math.min(half + reach, s)), q = axis.map((v, k) => v * t - o[k]), miss = Math.hypot(...cross(q, d));
      if (miss < near) { near = miss; where = t; }
    }
    const gap = Math.max(...[0, 1, 2].map((k) => Math.abs(wet.px[i * 4 + k] - dry.px[i * 4 + k]) / Math.max(1e-6, dry.px[i * 4 + k])));
    if (near < reach) seen++;
    if (gap > 0.02) { changed++; if (near < reach) along.add(Math.floor((where + half) / (2 * half) * 8)); else astray++; }
  }
  return { found: 1, seen, changed, astray, eighths: [...along].filter((k) => k >= 0 && k < 8).length, r, wet, dry, cells };
}

export function cellLines({ check, probe, picture, RAYS, O, tmp, writeFileSync, DISH }) {
  const R = 0.003, half = 0.00225, z = 0.006;
  {
    const packed = new Float32Array(12), side = 64, data = new Float32Array(side * side * 4);
    // Three, mutually 4.5 mm apart, so that there is a border to count as well as walls.
    for (const [i, [x, y]] of [[-half, 0], [half, 0], [0, half * Math.sqrt(3)]].entries()) packed.set([0.5 + x / DISH, 0.5 + y / DISH, R / DISH, 1], i * 4);
    const body = RAYS.encodeRayFields({ frame: 1, lamp: 'dark', heights: null, dye: { side, data }, vel: { side, data }, travel: 0, bubbles: { packed, count: 3 }, dyeStrength: 1 });
    const want = RAYS.decodeRayFields(body), walls = want.spheres.reduce((n, s) => n + s.planes.length, 0), borders = want.borders?.length ?? 0;
    const at = `${tmp}/fields-cells.bin`; writeFileSync(at, body);
    const got = probe('live', at, '--tier', 'still', '--frames', '2', '--size', '640x400', '--cells');
    const rows = rowsApart(got.cells, {
      spheres: want.spheres.map((s) => [s.x, s.y, s.z]), planes: wallsInOrder(body),
      borders: (want.borders ?? []).map((b) => [b.cells, [b.x, b.y, b.z], [b.dx, b.dy, b.dz], b.r]),
    });
    check('12. the app reads the walls of pressed bubbles off the page\'s bytes, as many as the page\'s own reader and every one where it belongs',
      walls > 0 && borders > 0 && got.planes === walls && got.borders === borders && rows === 0, `${got.planes} walls and ${got.borders} borders; the page reads ${walls} and ${borders}; ${rows} of the shader's rows differ`);
  }
  {
    const scene = {
      plate: [0.02, 0.02], media: [[1, 0, 0], [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 1]], up: [0, 1, 0], aperture: 0, focus: 0.03, lightBlur: 1e-7,
      layers: [{ flat: 0.002, above: 0, below: 1 }], lights: [[0, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, 0.05]],
      eye: [0.014, -0.006, 0.034], target: [0, 0, z], fovY: 0.27,
    };
    const spheres = [-half, half].map((x) => [x, 0, z, R, 400, 400, 1.33, 0]), planes = [[0, 1, 0, 0, half, 250], [1, -1, 0, 0, half, 250]];
    const draw = (name, extra) => picture(name, { ...scene, ...extra }, { frames: 8, size: [320, 200] });
    const walled = draw('cells-walled', { spheres, planes }), whole = draw('cells-whole', { spheres }), bare = draw('cells-bare', {});
    let pair = 0, changed = 0, outside = 0;
    for (let i = 0; i < walled.w * walled.h; i++) {
      const gap = (a, b) => Math.max(...[0, 1, 2].map((k) => Math.abs(a.px[i * 4 + k] - b.px[i * 4 + k]))) / Math.max(1e-6, ...[0, 1, 2].map((k) => bare.px[i * 4 + k]));
      const inPair = gap(whole, bare) > 0.005 || gap(walled, bare) > 0.005;
      if (inPair) pair++;
      if (gap(walled, whole) > 0.005) { changed++; if (!inPair) outside++; }
    }
    check('13. the walls are drawn: with them the pressed pair differs from two whole domes, inside the pair\'s outline and over part of it only',
      pair > 500 && changed > 0.03 * pair && changed < 0.6 * pair && outside === 0, `${changed} of the pair's ${pair} pixels changed, ${outside} outside it`);
  }
  {
    const scene = threadScene(O), t = threadDrawn(O, scene, (name, extra) => picture(name, { ...scene, ...extra }, { frames: 8, size: [320, 200], probe: ['--cells'] }));
    const rows = t.found === 1 ? rowsApart(t.wet.cells, t.cells) : Infinity;
    check('14. the liquid where three walls meet is drawn: with it three pressed bubbles differ along the whole of the thread, and nowhere off it',
      threadHolds(t) && rows === 0, `${threadSaid(t)}; ${rows} of the shader's rows differ`);
  }
}
