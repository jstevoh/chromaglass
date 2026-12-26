/**
 * The Mac's half of the foam cells (PLAN 52-13g-2), run by `npm run raytrace`.
 *
 * Line 0j (raycpu.mjs) holds the shipped kernel text to the right pixels, but
 * it hands the kernel its walls through the CPU harness's own buffer. What it
 * cannot see is the Swift: RayFields.swift reading the CGP1 tail out of the
 * page's bytes, and RayRenderer.swift laying the walls out in buffer 6 the way
 * `raySphereHit` indexes them. These two lines are those two steps, on the
 * Mac's own GPU, and they are kept here rather than in raytrace.mjs because that
 * file is already past the size at which new code goes beside it.
 *
 * 12. The reader: the page's encoder writes a body for three bubbles pressed into
 *     one another, the app reads it on its live path, and it must find as many
 *     walls and borders as the page's own reader does (and more than none).
 * 13. The walls drawn: the pressed pair rendered with its walls, without them,
 *     and with no bubbles at all. Without the walls each dome shows through the
 *     other, so the two pictures must differ, but only inside the outline of the
 *     pair, and only over a part of it (where the two overlap).
 */
export function cellLines({ check, probe, picture, RAYS, O, tmp, writeFileSync, DISH }) {
  const R = 0.003, half = 0.00225, z = 0.006;
  {
    const packed = new Float32Array(12), side = 64, data = new Float32Array(side * side * 4);
    // Three, mutually 4.5 mm apart, so that there is a border to count as well as walls.
    for (const [i, [x, y]] of [[-half, 0], [half, 0], [0, half * Math.sqrt(3)]].entries()) packed.set([0.5 + x / DISH, 0.5 + y / DISH, R / DISH, 1], i * 4);
    const body = RAYS.encodeRayFields({ frame: 1, lamp: 'dark', heights: null, dye: { side, data }, vel: { side, data }, travel: 0, bubbles: { packed, count: 3 }, dyeStrength: 1 });
    const want = RAYS.decodeRayFields(body), walls = want.spheres.reduce((n, s) => n + s.planes.length, 0), borders = want.borders?.length ?? 0;
    const at = `${tmp}/fields-cells.bin`; writeFileSync(at, body);
    const got = probe('live', at, '--tier', 'still', '--frames', '2', '--size', '640x400');
    check('12. the app reads the walls of pressed bubbles off the page\'s bytes, as many as the page\'s own reader',
      walls > 0 && borders > 0 && got.planes === walls && got.borders === borders, `${got.planes} walls and ${got.borders} borders; the page reads ${walls} and ${borders}`);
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
}
