#!/usr/bin/env node
/**
 * Under Light = Physical, the Classic camera's colour fringe and light fall-off are its glass's (PLAN 52-9d, 52-9e),
 * and in every camera lens each colour focuses at its own depth (PLAN 52-9d, the axial half).
 *
 *   npm run classiclens                          (every line, as checks.json runs it)
 *   npm run classiclens -- --owed=fringe,falloff  (as it ran while lines 2 and 3 were still owed)
 *
 * The phenomena. Glass bends blue more than red, by an amount its Abbe number
 * V says (V = (n_d − 1)/(n_F − n_C): a high V disperses little). A lens
 * therefore images each colour at a slightly different size, lateral colour:
 * the blue picture of a point a height r off the axis lands r·k/V further out
 * than the red, so the fringe grows in proportion to the height (zero on the
 * axis, twice as wide twice as far out) and with the glass's 1/V. And a lens
 * passes less light to the edge of the frame than to the middle by the law of
 * natural vignetting, cos⁴θ for a point seen at θ off the axis (one cosine
 * for the stop seen at a slant, two for the inverse square of the longer
 * path, one for the light landing on the sensor at a slant): for a 50 mm
 * lens on a 36 mm frame the corner of a square picture, 25.5 mm out, is at
 * 27° and gets 0.63 of the middle's light, the middle of an edge 0.78.
 *
 * And the third: glass that bends blue more than red also brings the colours
 * to focus at different depths, axial colour, which shows in the middle of the
 * frame where the lateral kind is zero. A camera lens is an achromat, a crown
 * and a flint cemented so that two colours share a focus, and what is left
 * over is its secondary spectrum: red focuses 1.94e-4 of the focal length
 * behind green and blue 1.11e-3 (N-BK7 with F2, from Schott's dispersion
 * formulas, at the sRGB primaries' wavelengths). So with green in focus the
 * other two are not, blue most; over the focal plane blue is the most
 * blurred of the three and below it the least.
 *
 * Where it is. The physical camera types draw both by those laws (`caScale` =
 * `abbeLateralShift` and `cos4Power` in src/lib/lens.ts, read in
 * src/gpu/wgsl/camera.ts's `lensMode >= 0.5` branch: the blue and red sampled
 * at ±(uv − 0.5)·caScale/2, the light times cos⁴θ and the cat's-eye pupil's
 * overlap). The Classic camera, every look's default, draws the old way
 * whatever the light: a fringe of `rad · 0.0035 · length(rad)` times the
 * Chromatic dial (it grows as the square of the height, and its size is no
 * glass's), and a fixed 0.6 vignette by `smoothstep(0.45, 1.15, length(rad) ·
 * 1.3)`, flat out to 0.35 of the frame and then too steep. Under Light
 * Classic both stay as they are (the looks were tuned on them; lenstypes 2
 * holds the Classic camera to the byte), as 52-9a holds its blur (`npm run
 * thinlens`) and 52-2c its bloom (`npm run glarelight`).
 *
 * The Classic camera's lens, for the laws: its own entry in lib/lens.ts (50 mm
 * on a 36 mm sensor, Abbe number 58), with the dispersion of the Standard 50
 * mm (`dispersionScale` 0.35: the same class of camera lens), so its fringe
 * is Δr/r = 0.35 / V_eff, V_eff = V / (2 × Chromatic) (`effectiveAbbeV`: the
 * dial's 0.5 is the real glass, 1 twice its dispersion); and no cat's eye
 * (its `pupilVignette` is 0), so its fall-off is cos⁴θ alone. The laws'
 * numbers are typed here, not read from lens.ts.
 *
 * What is held, rendered by the lab's own chain with the camera on (as
 * `npm run thinlens` renders, the sensor's roll-off held off):
 *   fringe: a slide of 4 px white dots on black at 0.2 and 0.4 of the frame
 *   from the middle in eight directions, in focus (the floor, Focus 0,
 *   Aperture 0), at 512. Each dot's red and blue centroids are read in light
 *   from the camera's own target under Physical (the lab's `readScene`), from
 *   the 8-bit picture under Classic. Not the finished 8 bits under Physical:
 *   the finish's shoulder flattens a white dot's core, and read there the
 *   Standard's fringe came back 0.0136 and 0.0145 and the Classic camera's
 *   old one 0.0044 at both heights, where in light they are 0.0140 at both
 *   and 0.0014 and 0.0028. The fringe is the blue's radial lead over the red
 *   as a share of the green's radius, the median over the eight dots at each
 *   height. A missing picture or a dot with no light is an error.
 *   falloff: a white slide over the whole frame, read in light from the
 *   camera's own target (the lab's `readScene`, as `npm run sensornoise`
 *   reads it, before the finish's curve), each ring's mean over the middle's
 *   at 0.3 of the frame, the middle of the four edges and the four corners.
 *
 *   0. the controls: the Standard 50 mm under Physical draws its fringe by
 *      the law (Δr/r = 0.35 / (50 / 2) = 0.014 at Chromatic 1, at 0.2 and 0.4
 *      alike, within 10%) and its fall-off by cos⁴θ times its own cat's-eye
 *      pupil (within 3% at each ring); if these fail the measure is wrong,
 *      not the items
 *   1. held: Light Classic keeps the Classic camera's old fringe and fall-off:
 *      the fringe grows as the square of the height (its share of the radius
 *      at 0.4 between 1.6 and 2.4 times that at 0.2) and the picture is flat
 *      out to 0.3 of the frame (within 1%, 8-bit) and darker in the corners
 *   2. [fringe] under Physical the Classic camera's fringe is its glass's:
 *      Δr/r = 0.35/58 × 2 × Chromatic, at Chromatic 1 (0.0121) at 0.2 and 0.4
 *      of the frame alike and at Chromatic 0.5 (0.0060) at 0.4, each within
 *      15% (main: 0.0013 and 0.0028 at Chromatic 1, growing with the height)
 *   3. [falloff] under Physical the Classic camera's light falls off by cos⁴θ:
 *      at 0.3 of the frame, the middle of an edge and the corner (each
 *      patch 6 px inside the frame, the law taken there), within 3% of 0.913,
 *      0.792 and 0.643 (main: 0.996, 0.875 and 0.557)
 *   4. each colour focuses at its own depth: a dot on the axis, its blur in
 *      each colour read as the mean square radius of its light, green in focus
 *      and then with the focus 2 mm over the dot, against the thin lens's circle
 *      for that colour's own focal length. On the Standard 50 mm and on the
 *      Classic camera under Physical (before it was built: blue in focus
 *      blurred by 0.08 and 0.07 px² where the law asks 1.62 and 1.08, and at 2 mm all
 *      three alike, blue 30.49 and 18.17 where it asks 19.5 and 11.6)
 *      The red's shift is a sixth of the blue's, inside that bar at either
 *      focus, so at 2 mm the red's blur is also asked over the green's, where
 *      what the two share divides out: 0.919 within 0.015 (0.988 with no shift)
 *      Then the law's two other terms on the Standard, by the blue at 2 mm:
 *      Chromatic at a half shifts by a half (24.8 px²; its square would leave
 *      27.7), and at zoom 3 by that magnification's ((1 + m)/m)² (7.0; with
 *      zoom 4's it would be 8.4)
 *   5. held: Light Classic's camera focuses all three colours at one depth,
 *      and blurs them by as much as it did (18.50 px²)
 *   Not seen: an 85 or 100 mm lens. Every shot here is a 50 mm, so a focal
 *   length typed into the shift would pass (src/lib/lens.ts reads the spec's).
 *
 * Owed while the old paths draw under Physical: the fringe's share of the
 * radius at 0.4 over 1.6 times that at 0.2 (it grows with the height), and
 * the picture at 0.3 of the frame within 1% of the middle (the old flat
 * centre). The PR that builds 52-9d takes "fringe" out of --owed in
 * scripts/checks.json, 52-9e "falloff", and neither edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['fringe', 'falloff'];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/* Absent is read from the pictures (set below), not the source: a build could gate the old lines and leave the text. */
const absent = { fringe: true, falloff: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const G = 512, DOT = 4, WIN = 14;
const HEIGHTS = [0.2, 0.4];
const DIRS = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4);
/* Where each dot's middle is, in pixels from the frame's top left. */
const DOTS = HEIGHTS.flatMap((h) => DIRS.map((a) => ({ h, x: G / 2 + h * G * Math.cos(a), y: G / 2 + h * G * Math.sin(a) })));
/* The laws, typed. Lateral colour: Δr/r = k / V_eff, V_eff = V / (2c). Fall-off: cos⁴θ, θ = atan(r_mm / f), 36 mm across the frame, f 50 mm. */
const fringeLaw = (k, V, c) => (k * 2 * c) / V;
const theta = (h) => Math.atan((h * 36) / 50);
const cos4 = (h) => Math.cos(theta(h)) ** 4;
/* The Standard's cat's-eye pupil overlap (its pupilVignette 0.25, the lab's vignette scale 1), as a fraction of the round pupil: s grows to 0.25 at the frame's corner. */
const catsEye = (h) => {
  const s = 0.25 * (h / Math.SQRT1_2);
  return s <= 0 ? 1 : (Math.acos(s) - s * Math.sqrt(1 - s * s)) * (2 / Math.PI);
};
/* Each ring's patch sits 6 px inside the frame's edge and corner (a 7 px patch), so the laws are taken at the patch's own height (found in review: at the nominal 0.5 and 0.707 the control read 2.8% off at the corner by the instrument alone). */
const RINGS = [['0.3', 0.3, 0.3], ['edge', 0.5, 0.5 - 6 / G], ['corner', Math.SQRT1_2, Math.SQRT1_2 - (6 / G) * Math.SQRT2]];

/* name, lens, light model, Chromatic, what is read. */
const SHOTS = [
  ['std1', 'standard', 1, 1, 'dots'], ['cls1', 'classic', 1, 1, 'dots'], ['cls1h', 'classic', 1, 0.5, 'dots'], ['old1', 'classic', 0, 1, 'dots'],
  ['stdF', 'standard', 1, 0, 'flat'], ['clsF', 'classic', 1, 0, 'flat'], ['oldF', 'classic', 0, 0, 'flat'],
];
/* Line 4's: one dot in the middle of the slide, at 768 and zoom 4 with Aperture 1, where a defocus is pixels wide. Name, lens, light model, Chromatic, Focus (1 is 4 mm off the floor the slide lies on), and the zoom where it is not 4. */
const AG = 768, AWIN = 16;
const AXIAL = ['standard', 'classic'].flatMap((lens) => [0, 1].flatMap((c) => [0, 0.5].map((focus) => [`${lens}${c}@${focus}`, lens, 1, c, focus])))
  .concat([['old1@0.5', 'classic', 0, 1, 0.5], ['old0@0.5', 'classic', 0, 0, 0.5],
    ['half@0.5', 'standard', 1, 0.5, 0.5], ['zoom3@0', 'standard', 1, 1, 0, 3], ['zoom3@0.5', 'standard', 1, 1, 0.5, 3]]);
const lab = await openLab();
let shots;
try {
  shots = await lab.page.evaluate(async ({ G, DOT, WIN, DOTS, SHOTS, RINGS, AG, AWIN, AXIAL }) => {
    await lab.create(128); lab.flush(); await lab.step(1);
    const slide = (what) => {
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
      g.fillStyle = what === 'flat' ? '#fff' : '#000'; g.fillRect(0, 0, G, G);
      if (what === 'dots') { g.fillStyle = '#fff'; for (const d of DOTS) g.fillRect(Math.round(d.x - DOT / 2), Math.round(d.y - DOT / 2), DOT, DOT); }
      return c;
    };
    const o = {};
    for (const [name, lens, lightModel, chromaticAberration, what] of SHOTS) {
      // Under Physical both are read in light from the camera's own target, before the finish's curve; under Classic from the 8-bit picture.
      const readScene = lightModel > 0;
      const bytes = new Uint8ClampedArray(await lab.render(G, { filmMix: 1, markMix: 0, lightModel, camera: 1, aperture: 0, focus: 0, refraction: 0, chromaticAberration, stockGrain: 0, stockWeave: 0, stockGate: 0, bloom: 0 },
        { film: slide(what), cameraLens: lens, chain: { sensor: false }, readScene }));
      if (bytes.length !== G * G * 4) throw new Error(`${name}: ${bytes.length} bytes, not ${G * G * 4}`);
      const sc = readScene ? lab.scene() : null;
      if (sc && sc.n !== G) throw new Error(`${name}: scene ${sc.n} a side`);
      const at = sc ? (x, y, c) => sc.rgba[(y * G + x) * 4 + c] : (x, y, c) => bytes[(y * G + x) * 4 + c];
      if (what === 'dots') {
        // Each dot's red, green and blue centroids in its window, in pixels from the frame's middle.
        o[name] = DOTS.map((d) => {
          const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          for (let y = Math.round(d.y) - WIN; y <= Math.round(d.y) + WIN; y++) for (let x = Math.round(d.x) - WIN; x <= Math.round(d.x) + WIN; x++) {
            for (let c = 0; c < 3; c++) { const v = at(x, y, c); m[c][0] += v; m[c][1] += v * (x + 0.5 - G / 2); m[c][2] += v * (y + 0.5 - G / 2); }
          }
          return m.map(([w, sx, sy]) => (w > 0 ? [sx / w, sy / w, w] : [NaN, NaN, 0]));
        });
      } else {
        // Each ring's mean over the middle's: in light from the camera's own target under Physical, in 8-bit green under Classic.
        const px = (x, y) => at(x, y, 1);
        const patch = (cx, cy) => { let s = 0, n = 0; for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) { s += px(x, y); n++; } return s / n; };
        const mid = patch(G / 2, G / 2);
        const ring = (h) => {
          const a = h === Math.SQRT1_2 ? [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4] : [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
          const r = h === Math.SQRT1_2 ? 0.5 * Math.SQRT2 - 6 / G * Math.SQRT2 : h - (h === 0.5 ? 6 / G : 0);
          return a.reduce((s, t) => s + patch(Math.round(G / 2 + r * G * Math.cos(t)), Math.round(G / 2 + r * G * Math.sin(t))), 0) / a.length;
        };
        o[name] = { mid, rings: Object.fromEntries(RINGS.map(([k, h]) => [k, ring(h) / mid])) };
      }
    }
    // The one dot, in light under both light models: each colour's mean square distance from its own middle, over the window's border as the black, with its light.
    const c = new OffscreenCanvas(AG, AG), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, AG, AG); g.fillStyle = '#fff'; g.fillRect(AG / 2 - 2, AG / 2 - 2, 4, 4);
    for (const [name, lens, lightModel, chromaticAberration, focus, cameraZoom = 4] of AXIAL) {
      await lab.render(AG, { filmMix: 1, markMix: 0, lightModel, camera: 1, aperture: 1, focus, refraction: 0, chromaticAberration, stockGrain: 0, stockWeave: 0, stockGate: 0, bloom: 0 },
        { film: c, cameraLens: lens, cameraZoom, chain: { sensor: false }, readScene: true });
      const sc = lab.scene();
      if (sc.n !== AG) throw new Error(`${name}: scene ${sc.n} a side`);
      o[name] = [0, 1, 2].map((ch) => {
        const at = (x, y) => sc.rgba[((AG / 2 + y) * AG + AG / 2 + x) * 4 + ch];
        const rim = [];
        for (let k = -AWIN; k < AWIN; k++) rim.push(at(k, -AWIN), at(AWIN - 1, k), at(-k - 1, AWIN - 1), at(-AWIN, -k - 1));
        const black = rim.sort((a, b) => a - b)[rim.length >> 1];
        let w = 0, sx = 0, sy = 0, sq = 0;
        for (let y = -AWIN; y < AWIN; y++) for (let x = -AWIN; x < AWIN; x++) { const v = at(x, y) - black; w += v; sx += v * (x + 0.5); sy += v * (y + 0.5); sq += v * ((x + 0.5) ** 2 + (y + 0.5) ** 2); }
        return { light: w, ms: sq / w - (sx / w) ** 2 - (sy / w) ** 2 };
      });
    }
    return o;
  }, { G, DOT, WIN, DOTS, SHOTS, RINGS, AG, AWIN, AXIAL });
} finally { await lab.close(); }

/* The fringe: the blue's radial lead over the red as a share of the green's radius, the median of the eight dots at a height. */
const fringe = (name) => {
  const per = shots[name];
  if (!per || per.length !== DOTS.length) throw new Error(`${name}: ${per ? per.length : 0} dots, not ${DOTS.length}`);
  return Object.fromEntries(HEIGHTS.map((h) => {
    const v = DOTS.map((d, i) => [d, per[i]]).filter(([d]) => d.h === h).map(([d, [r, g, b]]) => {
      if (!(r[2] > 0 && g[2] > 0 && b[2] > 0)) throw new Error(`${name}: the dot at ${d.x.toFixed(0)}, ${d.y.toFixed(0)} has no light`);
      const rg = Math.hypot(g[0], g[1]), ux = g[0] / rg, uy = g[1] / rg;
      return ((b[0] - r[0]) * ux + (b[1] - r[1]) * uy) / rg;
    }).sort((a, b) => a - b);
    return [h, (v[3] + v[4]) / 2];
  }));
};
const f4 = (x) => x.toFixed(4);
const within = (got, want, tol) => Math.abs(got / want - 1) <= tol;
const fall = (name) => { const s = shots[name]; if (!s || !(s.mid > 0)) throw new Error(`${name}: no light in the middle`); return s.rings; };
const ringText = (r) => RINGS.map(([k]) => `${k} ${r[k].toFixed(3)}`).join(', ');

const std = fringe('std1'), stdLaw = fringeLaw(0.35, 50, 1);
const stdF = fall('stdF'), stdFLaw = Object.fromEntries(RINGS.map(([k, , at]) => [k, cos4(at) * catsEye(at)]));
check('0. the controls: the Standard 50 mm under Physical draws its fringe by the law at 0.2 and 0.4 of the frame (within 10%) and its fall-off by cos⁴θ times its cat\'s-eye pupil (within 3% at each ring)',
  HEIGHTS.every((h) => within(std[h], stdLaw, 0.10)) && RINGS.every(([k]) => within(stdF[k], stdFLaw[k], 0.03)),
  `fringe ${f4(std[0.2])} and ${f4(std[0.4])} (law ${f4(stdLaw)}); fall-off ${ringText(stdF)} (law ${ringText(stdFLaw)})`);

const old = fringe('old1'), oldF = fall('oldF');
check('1. held: Light Classic keeps the Classic camera\'s old fringe (growing as the height\'s square: its share at 0.4 1.6 to 2.4 times that at 0.2) and old fall-off (flat to 0.3 of the frame within 1%, darker in the corners)',
  old[0.2] > 0 && old[0.4] / old[0.2] >= 1.6 && old[0.4] / old[0.2] <= 2.4 && Math.abs(oldF['0.3'] - 1) <= 0.01 && oldF.corner < 0.97,
  `fringe ${f4(old[0.2])} and ${f4(old[0.4])} (${(old[0.4] / old[0.2]).toFixed(2)}x); fall-off ${ringText(oldF)} (8-bit)`);

const cls = fringe('cls1'), clsH = fringe('cls1h'), clsLaw = fringeLaw(0.35, 58, 1), clsLawH = fringeLaw(0.35, 58, 0.5);
/* The old path's mark: a fringe of some size that grows as the height's square. None at all (a build that sends Classic through the physical branch with its dispersion 0) is a build that misses, decided without the noise's sign. */
absent.fringe = cls[0.4] > 0.002 && cls[0.4] / cls[0.2] > 1.6;
owedCheck('fringe', '2. under Physical the Classic camera\'s colour fringe is its glass\'s: Δr/r = 0.35/V_eff (V 58) at Chromatic 1 at 0.2 and 0.4 of the frame alike, and at Chromatic 0.5 at 0.4, each within 15%',
  within(cls[0.2], clsLaw, 0.15) && within(cls[0.4], clsLaw, 0.15) && within(clsH[0.4], clsLawH, 0.15),
  `${f4(cls[0.2])} and ${f4(cls[0.4])} at Chromatic 1 (law ${f4(clsLaw)}), ${f4(clsH[0.4])} at 0.5 (law ${f4(clsLawH)})`);

const clsF = fall('clsF'), clsFLaw = Object.fromEntries(RINGS.map(([k, , at]) => [k, cos4(at)]));
absent.falloff = Math.abs(clsF['0.3'] - 1) <= 0.01;
owedCheck('falloff', '3. under Physical the Classic camera\'s light falls off by cos⁴θ: at 0.3 of the frame, the middle of an edge and the corner, each within 3%',
  RINGS.every(([k]) => within(clsF[k], clsFLaw[k], 0.03)), `${ringText(clsF)} (law ${ringText(clsFLaw)})`);

/*
  Axial colour, the laws typed. Focal length over green's: red +1.94e-4, blue +1.11e-3 (N-BK7 + F2, C and F brought together).
  A colour with a longer focal length is sharp f·(δf/f)·((1+m)/m)² farther from the lens, so that much lower over the glass;
  its blur on the sensor is dz·m²/(N(1+m)) across, 768 px over 36 mm, evenly filled: a hexagon (the Standard's six blades)
  or a disc (Classic). m = 36 mm·1.5·4 / 200 mm = 1.08 at zoom 4, and Aperture 1 is one stop over nominal. A read x of the
  way between two pixels shares its light between them, which spreads it x(1 - x) more along that axis: up to a third of a
  square pixel, nothing beside a wide blur and a quarter of the blue's in focus, so the law counts it. The Classic camera's
  disc takes the nearest pixel instead (thinlens 2 holds it to that), so there a read lands on the whole pixel beside it.
*/
const M4 = 1.08, DF = [1.94e-4, 0, 1.11e-3], AXIAL_LENS = { standard: { N: 1.4, blades: 6, V: 50 }, classic: { N: 2, blades: 0, V: 58 } };
const blurOver = (lens, chromatic, focus, ch, m = M4) => {
  const dz = -focus * 4 + 2 * chromatic * 50 * DF[ch] * ((1 + m) / m) ** 2;
  const R = (0.5 * Math.abs(dz) * m ** 2) / (AXIAL_LENS[lens].N * (1 + m)) * (AG / 36);
  let n = 0, sum = 0;
  for (let i = -100; i <= 100; i++) for (let j = -100; j <= 100; j++) {
    const x = i / 100, y = j / 100;
    // Inside the hexagon: within its flat side's distance along all three of its side directions.
    const inside = AXIAL_LENS[lens].blades ? [0, 1, 2].every((k) => Math.abs(x * Math.cos((k * Math.PI) / 3) + y * Math.sin((k * Math.PI) / 3)) <= Math.sqrt(3) / 2) : x * x + y * y <= 1;
    if (!inside) continue;
    const spread = (v) => { const f = v - Math.floor(v); return lens === 'classic' ? Math.round(v) ** 2 : v * v + f * (1 - f); };
    n++; sum += spread(R * x) + spread(R * y);
  }
  return sum / n;
};
const ms = (name) => { const s = shots[name]; if (!s || s.some((q) => !(q.light > 0.5) || !Number.isFinite(q.ms))) throw new Error(`${name}: a colour of the dot has no light`); return s.map((q) => q.ms); };
/* The dot's own spread is the same picture in green, in focus, with no colour error; what is over it is the lens's blur. */
for (const lens of ['standard', 'classic']) {
  const own = ms(`${lens}0@0`)[1];
  const got = {}, law = {};
  let held = true, plain = true;
  for (const focus of [0, 0.5]) {
    got[focus] = ms(`${lens}1@${focus}`).map((v) => v - own);
    law[focus] = [0, 1, 2].map((ch) => blurOver(lens, 1, focus, ch));
    // Within 8% of the law, or 0.15 px² where the law is under two pixels square (a blur the size of the pixel it is read on, laid with a few dozen taps).
    held &&= got[focus].every((v, ch) => Math.abs(v - law[focus][ch]) <= Math.max(0.15, 0.08 * law[focus][ch]));
    const none = ms(`${lens}0@${focus}`);
    plain &&= [0, 2].every((ch) => Math.abs(none[ch] / none[1] - 1) <= 0.01) && Math.abs(ms(`${lens}1@${focus}`)[1] / none[1] - 1) <= 0.01;
  }
  // The red picture is drawn smaller than the green by half the lateral fringe (line 2's law), its dots with it.
  const red = got[0.5][0] / got[0.5][1], redLaw = (law[0.5][0] / law[0.5][1]) * (1 - fringeLaw(0.35, AXIAL_LENS[lens].V, 1) / 2) ** 2;
  held &&= Math.abs(red - redLaw) <= 0.015;
  const say = (v) => v.map((x) => x.toFixed(2)).join(' ');
  check(`4. under Physical the ${lens === 'standard' ? 'Standard' : 'Classic'} camera focuses each colour at its own depth, an achromat's secondary spectrum: a dot on the glass blurs in red, green and blue by the law, focused on the glass and 2 mm over it (within 8%, and red over green within 0.015), and with Chromatic 0 all three blur as green (within 1%)`,
    held && plain, `focused on it ${say(got[0])} px² (law ${say(law[0])}), 2 mm over ${say(got[0.5])} (law ${say(law[0.5])}), red over green ${red.toFixed(3)} (law ${redLaw.toFixed(3)})${plain ? '' : '; Chromatic 0 does not draw the three alike, or Chromatic moved green'}`);
}
{
  const M3 = 0.81;
  const half = ms('half@0.5')[2] - ms('standard0@0')[1], z3 = ms('zoom3@0.5')[2] - ms('zoom3@0')[1];
  const halfLaw = blurOver('standard', 0.5, 0.5, 2), z3Law = blurOver('standard', 1, 0.5, 2, M3);
  check('4. and that depth goes with Chromatic and with the magnification: the Standard\'s blue 2 mm over at Chromatic 0.5, and at zoom 3, each within 8% of the law',
    within(half, halfLaw, 0.08) && within(z3, z3Law, 0.08), `${half.toFixed(2)} px² at Chromatic 0.5 (law ${halfLaw.toFixed(2)}), ${z3.toFixed(2)} at zoom 3 (law ${z3Law.toFixed(2)})`);
}
const oldA = ms('old1@0.5'), oldB = ms('old0@0.5');
check('5. held: under Light Classic the Classic camera still blurs the three colours alike at Chromatic 1 (within 0.5%), and by as much as it did (18.50 px² within 3%)',
  Math.abs(oldA[1] / 18.5 - 1) <= 0.03 && oldA.every((v, ch) => Math.abs(v / oldB[ch] - 1) <= 0.005 && Math.abs(v / oldA[1] - 1) <= 0.005), `${oldA.map((v) => v.toFixed(3)).join(' ')} px², ${oldB.map((v) => v.toFixed(3)).join(' ')} at Chromatic 0`);

const bad = checks.filter((c) => !c).length;
console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} ok${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(bad ? 1 : 0);
