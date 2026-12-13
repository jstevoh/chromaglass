#!/usr/bin/env node
/**
 * Under Light = Physical, every camera's defocus is the thin lens's (PLAN 52-9a).
 *
 *   npm run thinlens                     (every line; red on main until 52-9a is built)
 *   npm run thinlens -- --owed=classic   (as checks.json runs it until then)
 *
 * The phenomenon. A lens focused on one plane draws a point off it as a disc,
 * the circle of confusion, whose size the thin-lens equation fixes: on the
 * sensor its diameter is c = Δz · m² / (N (1 + m)) for a point Δz from the
 * plane in focus, at magnification m and f-number N. So the blur grows in
 * proportion to the defocus, through zero at the focus, and as m² with the
 * framing: a camera framing the whole 0.2 m dish on a 36 mm sensor works at
 * m = 0.27 and draws the 4 mm the liquid spans almost sharp (a lens at f/2
 * blurs it by 1.2 px at 768), while the same camera at 1:1 blurs it by
 * ten times that. And a flat-field lens draws the plane in focus as sharp
 * in the corner as in the middle.
 *
 * Where it is. 31f-3 made the physical camera types that (`cameraLensUniforms`
 * in src/lib/lens.ts: `cocScale` from `thinLensCocRadiusPx`, the type's own
 * f-number set by the Aperture dial, the shot's zoom setting m). The Classic
 * camera, every look's default, blurs the old way whatever the light: a disc
 * of `abs(h - focus) * aperture * 9` pixels, whatever the framing, plus
 * `length(rad) * aperture * 1.2` that grows toward the corners at any depth
 * (src/gpu/wgsl/camera.ts, `U.lensMode < 0.5`). Under Light Physical (52-2)
 * that is wrong three ways: the whole dish's framing is as soft as a macro's,
 * eight times the law's at 768, a macro's is not the law's either, and the
 * plane in focus goes soft toward the corners. Under Light Classic it stays
 * as it is (the looks were tuned on it, and Light Classic keeps them bit for
 * bit, 52-2), as 52-2c holds the Classic camera's bloom (`npm run glarelight`).
 *
 * The Classic camera's lens, for the law: its own entry in lib/lens.ts's
 * camera types (50 mm, f/4 on a 36 mm sensor, `classic`), the Aperture dial
 * setting its stop as it does every physical type's (N = f/4 ÷ (2 × Aperture):
 * f/4 at the dial's 0.5, f/2 at 1), the shot's zoom its magnification as
 * `effectiveMagnification` frames it (m = 0.036 × 1.5 × zoom / 0.2). Those
 * are what the build honours; the law's numbers are typed here, not read
 * from lens.ts.
 *
 * What is held, rendered by the lab's own chain (the plate, the camera, the
 * stock and the finish, the sensor's roll-off held off, as glarelight
 * renders), a slide of 2 px dots 96 px apart on black at 768, which lies on
 * the plate's floor (the camera's height 0), so the Focus dial is the
 * defocus: focus 0.5 is 2 mm off it and 1 is 4 mm (AUX_HEIGHT_MAX_MM, the
 * liquid's 4 mm). A dot's blur is read as the radius of its farthest lit
 * pixel (over 3 of 255, past black's 0) less the dot's own 0.71 px in focus,
 * the median over the frame's dots; a disc's edge, not its spread, so the
 * finish's curve does not bend it (a kernel with a soft edge would read
 * brighter or dimmer; the control holds only the physical types' hard one).
 * A picture missing or short, a dot with nothing lit, or light between the
 * dots past 3 is an error, not a reading. Read to the pixel grid, so each bar is
 * the law within 15% or 0.75 px, whichever is more (at 384 the 2 mm point
 * read 17% over the law on the Standard camera and 4% at 768, so 768).
 *
 *   0. the control: the Standard camera (a physical type, f/2.8, so f/1.4 at
 *      the dial's 1) under Physical blurs by the law: 2 mm and 4 mm at zoom 4
 *      (8.55 and 17.09 px; main 8.91 and 16.97) and 4 mm at zoom 1 (1.75;
 *      main 2.21); if this fails the measure is wrong, not the item
 *   1. Light Classic keeps the Classic camera's old blur: 4 mm off at zoom 1
 *      and at zoom 4 alike, over 8 px and within 0.5 px of each other (the
 *      looks' default picture, held; to the byte is `npm run lenstypes` 2's)
 *   2. [classic] under Physical the Classic camera at the whole dish's
 *      framing (zoom 1) blurs 4 mm by the law, nearly sharp (1.22 px at f/2;
 *      main 10.08)
 *   3. [classic] and as the framing closes in, by the law: 4 mm at zoom 2
 *      (4.04 px), 2 mm and 4 mm at zoom 4 (5.98 and 11.96), 4 mm at zoom 8
 *      (31.5; main 10.08, 5.81, 10.08 and 10.08: one disc whatever the
 *      framing). A disc scaled by zoom misses at 2, by zoom² at 4: only the
 *      law's m²/(1 + m) passes all four
 *  3b. [classic] and the Aperture dial sets the stop: at its 0.5, f/4, 4 mm
 *      at zoom 2 blurs 2.02 px (half of f/2's; main 5.33, the old disc at
 *      half the dial: at zoom 4 the old disc lands on the law by chance)
 *   4. [classic] and draws the plane in focus as sharp in the corner as in
 *      the middle, within 0.5 px (a flat field; main 1.41 in the corner,
 *      the `length(rad)` term)
 *
 * Owed lines print as owed while the Classic camera under Physical still
 * blurs as the old disc does, one size whatever the framing: 4 mm off over
 * 3 px at both zooms, within 5% of each other (10.1 px at both on main).
 * The PR that builds 52-9a takes "classic" out of --owed in
 * scripts/checks.json and never edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['classic'];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/* Absent is read from the picture (set below), not the source: a build could gate the old block or map Classic elsewhere and leave the text. */
const absent = { classic: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const G = 768, S = 96, DOT = 0.71, LIT = 3;
/* The law, typed: the circle of confusion's radius in pixels of a G-wide frame for Δz mm at f-number N and zoom. */
const SENSOR_MM = 36, DISH_MM = 200;
const law = (dzMm, N, zoom) => {
  const m = (SENSOR_MM * 1.5 * zoom) / DISH_MM;
  return 0.5 * (dzMm * m * m) / (N * (1 + m)) * (G / SENSOR_MM);
};
/* lens, light model, focus (the defocus: 1 is 4 mm), zoom, and the Aperture dial (1 unless given). */
const SHOTS = [
  ['classic', 1, 0, 1], ['classic', 1, 0.5, 4], ['classic', 1, 1, 4], ['classic', 1, 1, 2], ['classic', 1, 1, 8], ['classic', 1, 1, 1], ['classic', 1, 1, 2, 0.5],
  ['classic', 0, 1, 1], ['classic', 0, 1, 4],
  ['standard', 1, 0.5, 4], ['standard', 1, 1, 4], ['standard', 1, 1, 1],
];
const key = (lens, lightModel, focus, zoom, aperture = 1) => `${lens}${lightModel}_${focus}_${zoom}${aperture === 1 ? '' : `_a${aperture}`}`;
const lab = await openLab();
let shots;
try {
  shots = await lab.page.evaluate(async ({ G, S, SHOTS }) => {
    const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    await lab.create(128); lab.flush(); await lab.step(1);
    const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, G, G); g.fillStyle = '#fff';
    for (let y = S / 2; y < G; y += S) for (let x = S / 2; x < G; x += S) g.fillRect(x - 1, y - 1, 2, 2);
    const o = {};
    for (const [lens, lightModel, focus, zoom, aperture = 1] of SHOTS) {
      o[`${lens}${lightModel}_${focus}_${zoom}${aperture === 1 ? '' : `_a${aperture}`}`] = b64(await lab.render(G, { filmMix: 1, markMix: 0, lightModel, camera: 1, aperture, focus, refraction: 0, chromaticAberration: 0, stockGrain: 0, stockWeave: 0, stockGate: 0, bloom: 0 },
        { film: c, cameraLens: lens, cameraZoom: zoom, chain: { sensor: false } }));
    }
    return o;
  }, { G, S, SHOTS });
} finally { await lab.close(); }

/* Each dot's blur: its farthest lit pixel's distance less the dot's own, in the green channel; the median, and the corner dot's. */
const blur = (k) => {
  const im = new Uint8Array(Buffer.from(shots[k] ?? '', 'base64'));
  // A missing or short picture, a dot with nothing lit, or light between the dots is not a reading (found in review: an empty frame read -0.71 everywhere).
  if (im.length !== G * G * 4) throw new Error(`${k}: ${im.length} bytes, not ${G * G * 4}`);
  const rs = [];
  let black = 0;
  for (let cy = S / 2; cy < G; cy += S) for (let cx = S / 2; cx < G; cx += S) {
    let far = 0;
    for (let y = cy - S / 2 + 1; y < cy + S / 2; y++) for (let x = cx - S / 2 + 1; x < cx + S / 2; x++) {
      const v = im[(y * G + x) * 4 + 1], d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (v > LIT) far = Math.max(far, d);
      if (d > S * 0.45) black = Math.max(black, v);
    }
    if (far === 0) throw new Error(`${k}: the dot at ${cx}, ${cy} has no lit pixel`);
    rs.push(far - DOT);
  }
  if (black > LIT) throw new Error(`${k}: ${black} of 255 between the dots, past the ${LIT} a lit pixel is read from`);
  const mid = rs.slice().sort((a, b) => a - b)[rs.length >> 1];
  return { mid, corner: rs[0], black };
};
const px = (v) => `${v.toFixed(2)} px`;
/* A disc's edge read to the pixel grid: within 15% of the law or 0.75 px, whichever is more (the in-focus dot itself reads 0 to 0.7). */
const near = (got, want) => Math.abs(got - want) <= Math.max(0.15 * want, 0.75);

const std4 = blur('standard1_1_4'), std2 = blur('standard1_0.5_4'), std1 = blur('standard1_1_1');
const sw2 = law(2, 1.4, 4), sw4 = law(4, 1.4, 4), sw1 = law(4, 1.4, 1);
check('0. the control: the Standard camera under Physical blurs by the thin lens, 2 mm and 4 mm at zoom 4 and 4 mm at zoom 1, each within 15% or 0.75 px',
  near(std2.mid, sw2) && near(std4.mid, sw4) && near(std1.mid, sw1) && std4.black <= LIT,
  `${px(std2.mid)} and ${px(std4.mid)} (law ${px(sw2)} and ${px(sw4)} at f/1.4, m 1.08); at m 0.27 ${px(std1.mid)} (law ${px(sw1)}); black between dots ${std4.black}`);

const old1 = blur('classic0_1_1'), old4 = blur('classic0_1_4');
check('1. Light Classic keeps the Classic camera\'s old blur: 4 mm off at zoom 1 and at zoom 4 alike, over 8 px and within 0.5 px of each other (the looks\' default, held; to the byte is lenstypes 2\'s)',
  old1.mid > 8 && old4.mid > 8 && Math.abs(old1.mid - old4.mid) <= 0.5, `${px(old1.mid)} at zoom 1, ${px(old4.mid)} at zoom 4`);

const c1 = blur('classic1_1_1'), c2 = blur('classic1_0.5_4'), c4 = blur('classic1_1_4'), cz2 = blur('classic1_1_2'), cz8 = blur('classic1_1_8'), cf4 = blur(key('classic', 1, 1, 2, 0.5)), cf = blur('classic1_0_1');
absent.classic = c1.mid > 3 && c4.mid > 3 && Math.abs(c1.mid - c4.mid) <= 0.05 * Math.max(c1.mid, c4.mid);
const cw1 = law(4, 2, 1), cw2 = law(2, 2, 4), cw4 = law(4, 2, 4), cwz2 = law(4, 2, 2), cwz8 = law(4, 2, 8), cwf4 = law(4, 4, 2);
owedCheck('classic', '2. under Physical the Classic camera at the whole dish\'s framing (zoom 1) blurs 4 mm out of focus by the thin lens, nearly sharp (within 15% or 0.75 px)',
  near(c1.mid, cw1), `${px(c1.mid)} (law ${px(cw1)} at f/2, m 0.27)`);
owedCheck('classic', '3. and as the framing closes in, by the law: 4 mm at zoom 2, 2 mm and 4 mm at zoom 4, 4 mm at zoom 8, each within 15% or 0.75 px',
  near(cz2.mid, cwz2) && near(c2.mid, cw2) && near(c4.mid, cw4) && near(cz8.mid, cwz8),
  `${px(cz2.mid)} at zoom 2 (law ${px(cwz2)}, m 0.54); ${px(c2.mid)} and ${px(c4.mid)} at zoom 4 (law ${px(cw2)} and ${px(cw4)}, m 1.08); ${px(cz8.mid)} at zoom 8 (law ${px(cwz8)}, m 2.16), f/2`);
owedCheck('classic', '3b. and the Aperture dial sets its stop as on every physical type: at the dial\'s 0.5, f/4, 4 mm at zoom 2 by the law within 15% or 0.75 px',
  near(cf4.mid, cwf4), `${px(cf4.mid)} (law ${px(cwf4)} at f/4)`);
owedCheck('classic', '4. and draws the plane in focus as sharp in the corner as in the middle, within 0.5 px (a flat field)',
  Math.abs(cf.corner - cf.mid) <= 0.5, `corner ${px(cf.corner)}, middle ${px(cf.mid)}`);

const bad = checks.filter((c) => !c).length;
console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} ok${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(bad ? 1 : 0);
