#!/usr/bin/env node
/**
 * The Lens Types (PLAN 31f-2, 31f-3, 31f-4): the glass each one is, from
 * outside its file, and the projector's head lens drawn by the real pass.
 *
 *   npm run lenstypes      (the lab: any adapter that computes, so a cloud session too)
 *
 * What was asked. The owner, 2026-10-31: pick the lens the show goes through
 * as a real lens, not a filter: a fast projection objective whose two dishes
 * cannot both be sharp, a dome's fisheye, an old single crown-glass element,
 * the multi-facet prism real light shows mounted on the projector, and on the
 * camera a 1:1 macro, a Petzval portrait lens, a 2x anamorphic and a
 * tilt-shift. The first build (two Antigravity PRs, #1447 and #1452) measured
 * each with a throwaway harness and deleted it; this is the harness kept, so
 * a later change to the lens model or the pass is held to the same optics.
 *
 * The numbers here are typed from the glass catalogues and the laws, not read
 * from lib/lens.ts, so a slip in that file cannot agree with itself:
 *
 *   0. the laws: a thin prism of apex A and index n turns light by
 *      δ = 2·asin(n·sin(A/2)) − A at minimum deviation, within 2% of the
 *      small-angle (n − 1)·A at the prism type's 10° of Schott F2
 *      (n_d 1.6200, V_d 36.37, from Schott's datasheet); its red-to-blue
 *      spread over δ is dδ/dn·(n_d − 1)/V_d over δ, the Abbe number's
 *      definition (n_F − n_C = (n_d − 1)/V_d); the singlet's glass is
 *      N-BK7 (1.5168, 64.17); a 1:1 macro's total depth of field is
 *      2·N·c·(1 + m)/m²;
 *   1. the picker and the lens model are one list: the same ids in the
 *      stored order (an index in every preset, MIDI map and cord, so it only
 *      grows at the end), the same names, and each glass where it sits: a
 *      projector lens turns the projector pass on only on the projected
 *      show, a camera lens never does, and Classic never does;
 *   2. Classic is today's picture to the byte, picked, left out, or with a
 *      camera lens picked on the projected show; a Fast lens is not (the
 *      positive control);
 *   3. the prism: five copies of a grey square on white, each where the law
 *      puts it, R = tan δ · f / stage of the frame (f 320 mm over the 285 mm
 *      stage), within 2%; the blue copy farther out than the red by the
 *      spread the Abbe number predicts, within a quarter (a spread of 3 px
 *      at 1024, measured by centroids); turned 20° by the Prism Turn, the
 *      copies turn 20°; the light kept within 2%: the five copies take from
 *      the white what the one square does (a prism splits the beam, it does
 *      not add to it);
 *   4. the fast lens: a white field's corner falls to cos⁴θ times the
 *      cat's-eye overlap of two pupils at the type's vignetting (Kingslake,
 *      Lens Design Fundamentals, ch. 7), within 3%, the centre untouched;
 *   5. where a lens puts the stage, in x and y (a pass drawn upside down
 *      or mirrored lands elsewhere): the dome fisheye equidistant, r = f·θ,
 *      and the vintage singlet's barrel (Brown–Conrady, k1 −0.06), each
 *      within a quarter pixel at 512 of the law's own picture of an
 *      off-axis square, worked out here.
 *
 *   6. the camera lens's bloom (PLAN 38q-1), its glare on linear light: an
 *      even field keeps its light through it within 0.5%, and a slide all
 *      under Classic's old knee still spreads; Classic's adds a third to the
 *      even field and moves nothing on the dim slide (the controls);
 *   7. where that glare goes (PLAN 38q-1c, scripts/glareshape.mjs): ISO
 *      9358's power law round a small lamp, and as strong as the light the
 *      lens is told to scatter, with no gaps, the same on every side, round
 *      its own lamp when the lamp is off the middle, and summed as light (a
 *      grey square veils as much per unit of light as a white one).
 *
 * Owed (PLAN 31f-3b): the camera types drawn by the camera pass in the lab
 * (the macro's sharp band against its depth of field, the anamorphic disc's
 * 2:1, the tilt-shift's band where Scheimpflug puts it, the Petzval swirl's
 * tangential discs). Their laws are asked in 0.; their pictures need the
 * camera pass and a relief in the lab, which this harness does not build yet.
 * Also owed there: the singlet's lateral colour and Petzval corner blur
 * against its glass, and the projector pass sitting out under the camera.
 */
import { build } from 'esbuild';
import { GLARE_SIZE, glareChecks, glareShots } from './glareshape.mjs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f2 = (v) => v.toFixed(2), f3 = (v) => v.toFixed(3), pc = (v) => `${(100 * v).toFixed(2)}%`;
const deg = Math.PI / 180;

const out = 'node_modules/.cache/lenstypes.mjs';
await build({
  stdin: { contents: "export * from './src/lib/lens.ts'; export * from './src/lib/lensUi.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const L = await import(`../${out}`);

// Typed from the catalogues: Schott F2 and N-BK7 (n_d, V_d), the stage of an overhead projector (285 mm).
const F2 = { n: 1.62004, V: 36.37 }, BK7 = { n: 1.5168, V: 64.17 };
const STAGE_MM = 285, PRISM_APEX = 10, PRISM_FACETS = 5, HEAD_F = 320;
/*
  Each drawn type's glass, typed from its source (the spec's own \`source\`
  line names it): focal length, the cos^n of its illumination falloff, its
  mechanical vignetting (the cat's-eye at the frame's corner), its radial
  distortion. Read from lib/lens.ts, a change there would move the answer
  with it.
*/
const FAST = { f: 300, cos: 4, vig: 0.2, k1: 0 };          // 300 mm f/2 projection objective, cos⁴
const FISH = { f: 120, cos: 1, vig: 0.15, k1: 0 };         // 15 mm f/2.8 equidistant scaled to the stage, Miyamoto's cos θ
const SINGLET = { f: 280, cos: 4, vig: 0.45, k1: -0.06 };  // one N-BK7 element, f/4, barrel
const devMin = (A, n) => 2 * Math.asin(n * Math.sin(A / 2)) - A;
const dDevDn = (A, n) => 2 * Math.sin(A / 2) / Math.sqrt(1 - n * n * Math.sin(A / 2) ** 2);

// ── 0. The laws, from outside the file ───────────────────────────────
{
  const P = L.PROJECTOR_LENS_SPECS.prism, A = PRISM_APEX * deg;
  const glass = Math.abs(P.prismIndex - F2.n) < 1e-3 && Math.abs(P.prismAbbeV - F2.V) < 0.05
    && P.prismApexDeg === PRISM_APEX && P.prismFacets === PRISM_FACETS;
  const d = devMin(A, F2.n), thin = (F2.n - 1) * A;
  const ours = L.prismDeviationRad(PRISM_APEX, P.prismIndex);
  const [dR, dG, dB] = L.prismRgbDeviations(PRISM_APEX, P.prismIndex, P.prismAbbeV, 1);
  const spread = (dB - dR) / dG, want = dDevDn(A, F2.n) * (F2.n - 1) / F2.V / d;
  check('the prism, from Schott F2 and the law of minimum deviation: the model\'s δ the law\'s (0.5% past the thin prism\'s (n − 1)·A), its red-to-blue spread the Abbe number\'s',
    glass && Math.abs(ours - d) / d < 1e-3 && Math.abs(dG - d) / d < 2e-3 && Math.abs(spread - want) / want < 0.03 && dB > dG && dG > dR,
    `δ ${f3(d / deg)}° vs (n−1)A ${f3(thin / deg)}° (${pc(Math.abs(d - thin) / thin)}); model ${f3(ours / deg)}°; spread ${(spread * 1000).toFixed(2)}e-3 vs ${(want * 1000).toFixed(2)}e-3`);

  const S = L.PROJECTOR_LENS_SPECS.vintage_singlet;
  const stage = Object.values(L.PROJECTOR_LENS_SPECS).every((s) => Math.abs(s.sensorWidthMm - STAGE_MM) < 1);
  const sources = [...Object.values(L.PROJECTOR_LENS_SPECS), ...Object.values(L.CAMERA_LENS_SPECS)].every((s) => s.legacy || (typeof s.source === 'string' && s.source.length > 20));
  check('the singlet is N-BK7, every projector type is over the 285 mm stage, every type names its source',
    Math.abs(S.abbeV - BK7.V) < 0.05 && stage && sources,
    `singlet V ${S.abbeV}; stages ${Object.values(L.PROJECTOR_LENS_SPECS).map((s) => s.sensorWidthMm).join('/')} mm`);

  // A 1:1 macro at f/2.8 with a 0.03 mm circle: 2·2.8·0.03·2/1 = 0.336 mm; at half life size 2·2.8·0.03·1.5/0.25 = 1.008 mm.
  const m1 = L.macroTotalDofMm(2.8, 1, 0.03), mh = L.macroTotalDofMm(2.8, 0.5, 0.03);
  const M = L.CAMERA_LENS_SPECS.macro_1_1, An = L.CAMERA_LENS_SPECS.anamorphic_2x;
  check('the macro\'s depth of field is 2·N·c·(1 + m)/m² (0.336 mm at 1:1 f/2.8, 1.008 mm at 1:2), the macro reaches 1:1, the anamorphic squeezes 2:1',
    Math.abs(m1 - 0.336) < 1e-9 && Math.abs(mh - 1.008) < 1e-9 && M.minMagnification === 1 && An.anamorphicSqueeze === 2,
    `${m1.toFixed(3)} / ${mh.toFixed(3)} mm`);
}

// ── 1. The picker and the lens model, one list ───────────────────────
{
  // The stored order, typed: an index in presets, MIDI maps and cords. Grows only at the end.
  const ORDER = ['classic', 'standard', 'fast', 'dome_fisheye', 'vintage_singlet', 'prism', 'macro_1_1', 'petzval_swirl', 'anamorphic_2x', 'tilt_shift'];
  const ids = [...L.LENS_TYPE_IDS];
  const order = ids.length === ORDER.length && ids.every((id, i) => id === ORDER[i]);
  const keys = Object.keys(L.LENS_SPECS).sort().join();
  const same = keys === [...ORDER].sort().join();
  const names = L.LENS_TYPE_OPTIONS.every((o) => o.id === 'classic' || o.label === L.LENS_SPECS[o.id].label);
  // Where each glass sits, typed (PLAN 31f-2's projector types, 31f-3's camera types and 31f-1's Standard 50 mm).
  const proj = new Set(['fast', 'dome_fisheye', 'vintage_singlet', 'prism']);
  const cam = new Set(['standard', 'macro_1_1', 'petzval_swirl', 'anamorphic_2x', 'tilt_shift']);
  const maps = [...proj].every((k) => k in L.PROJECTOR_LENS_SPECS) && [...cam].every((k) => k === 'standard' || k in L.CAMERA_LENS_SPECS);
  const sits = L.LENS_TYPE_OPTIONS.every((o) => (o.id === 'classic' ? o.actsOn === 'both' : o.actsOn === (proj.has(o.id) ? 'projector' : cam.has(o.id) ? 'camera' : '?')));
  const prismOnly = L.LENS_TYPE_OPTIONS.every((o) => o.isPrism === (o.id === 'prism'));
  const old = L.lensTypeIndex(undefined) === 0 && L.lensTypeIndex('prism') === 5 && L.lensTypeIndex(99) === ORDER.length - 1 && L.lensTypeIndex('nope') === 0 && L.LENS_TYPE_MAX === ORDER.length - 1;
  check('the picker and the lens model are one list: the stored order, the same names, each glass where it sits, an old preset Classic',
    order && same && maps && names && sits && prismOnly && old,
    `order ${order}, ids ${same}, maps ${maps}, names ${names}, sits ${sits}, prism ${prismOnly}, old presets ${old}`);

  const st = L.emptyProjectorLensUniforms();
  const on = (i, projectedShow) => { L.lensToProjectorUniforms(st, { lens: L.projectorLensIdAt(i), projectedShow, finishMode: 0, zoom: 1 }, 512, 512); return st.enabled > 0.5; };
  const wrong = [];
  ORDER.forEach((id, i) => {
    const want = proj.has(id);
    if (on(i, true) !== want) wrong.push(`${id} on the show`);
    if (on(i, false)) wrong.push(`${id} under the camera`);
    if (L.cameraLensIdAt(i) !== (cam.has(id) || id === 'classic' ? id : 'classic')) wrong.push(`${id} camera`);
  });
  check('each glass acts where it sits: a projector lens runs the projector pass on the projected show only, a camera lens and Classic never do',
    wrong.length === 0, wrong.length ? wrong.join(', ') : `${proj.size} projector, ${cam.size} camera`);
}

// ── 2–5. The projector pass, drawn ───────────────────────────────────
const NEUTRAL = { saturationBoost: 1, granulation: 0, boundaryContrast: 0, edgeRelief: 0, beads: 0, lacing: 0, cells: 0, glossiness: 0,
  microDroplets: 0, thinFilm: 0, lampWarmth: 0, dishVignette: 0, lampHotspot: 0, lampGround: 1 };
const S = 512, BIG = 1024, SQ = 0.06, OFF = [0.28, -0.16];
// What the painter hands each pass for each pick (lib/lensUi.ts), worked out here and handed to the page.
const PICKS = L.LENS_TYPE_IDS.map((_, i) => ({ projectorLens: L.projectorLensIdAt(i), cameraLens: L.cameraLensIdAt(i) }));
// The Prism Turn at 20°, through the painter's own conversion (degrees on the desk, radians in the pass).
const TURN20 = L.projectorDialsInto({}, { prismAngle: 20 });
const lab = await openLab();
let shots, glare;
try {
  shots = await lab.page.evaluate(async ([S, BIG, N, SQ, OFF, PICKS, TURN20]) => {
    const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    // A slide in the projector's beam: white glass with a grey square (grey, not black: the film's key passes nothing under 0.18).
    const slide = (size, cx, w, cy = 0.5) => {
      const c = new OffscreenCanvas(size, size), g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
      if (w > 0) { g.fillStyle = 'rgb(80,80,80)'; g.fillRect(size * (cx - w / 2), size * (cy - w / 2), size * w, size * w); }
      return c;
    };
    await lab.create(128); lab.flush(); await lab.step(1);
    const r = async (size, film, cam = {}) => b64(await lab.render(size, { ...N, filmMix: 1, markMix: 0 }, { film, ...cam }));
    // A pick on the picker, handed on as the painter does (src/engine/frame/draw.ts): each pass gets its own glass or Classic.
    const pick = (i, dials) => ({ ...PICKS[i], ...(dials ? { projectorDials: dials } : {}) });
    const dot = slide(S, 0.5, SQ), bigDot = slide(BIG, 0.5, SQ), white = slide(S, 0.5, 0);
    // Off both axes, so a pass drawn upside down or mirrored lands somewhere else.
    const side = slide(S, 0.5 + OFF[0], SQ, 0.5 + OFF[1]);
    const o = {};
    o.plain = await r(S, dot);
    o.classic = await r(S, dot, pick(0));
    /*
      A camera lens with no projector lens handed at all: the first build let
      the camera's lens stand in for an absent projector lens (36 levels off,
      a 100 mm macro's numbers thrown through the projector pass), so this is
      asked without the painter's Classic in front of it.
    */
    o.camOnShow = await r(S, dot, { cameraLens: 'macro_1_1' });
    o.fastDot = await r(S, dot, pick(2));
    o.prism0 = await r(BIG, bigDot, pick(5));
    o.prism20 = await r(BIG, bigDot, pick(5, TURN20));
    o.prismWhite = await r(BIG, slide(BIG, 0.5, 0), pick(5));
    o.bigPlain = await r(BIG, bigDot);
    o.bigWhite = await r(BIG, slide(BIG, 0.5, 0));
    o.white = await r(S, white);
    o.fastWhite = await r(S, white, pick(2));
    o.side = await r(S, side);
    o.fishSide = await r(S, side, pick(3));
    o.fishWhite = await r(S, white, pick(3));
    o.oldSide = await r(S, side, pick(4));
    o.oldWhite = await r(S, white, pick(4));
    /*
      6. The camera's bloom (PLAN 38q-1), through the chain the painter runs
      (the camera, then the stock and the finish; the sensor's roll-off held
      off so the light is read as it leaves the lens). Two greys of slide: an
      even field, and a darker square on a grey whose brightest pixel stays
      under Classic's knee (0.268 of the light).
    */
    const grey = (size, bg, fg) => {
      const c = new OffscreenCanvas(size, size), g = c.getContext('2d');
      g.fillStyle = `rgb(${bg},${bg},${bg})`; g.fillRect(0, 0, size, size);
      if (fg != null) { g.fillStyle = `rgb(${fg},${fg},${fg})`; g.fillRect(size * 0.35, size * 0.35, size * 0.3, size * 0.3); }
      return c;
    };
    const G = 160, even = grey(G, 200), dim = grey(G, 110, 70);
    // The lab's own lamp, not NEUTRAL's flat ground: under it the dim slide sits under the knee.
    // Classic's control renders under Light Classic (lightModel 0): since 52-2c Classic under Light Physical
    // takes the ISO 9358 glare pyramid, so only Light Classic still runs its old 8-tap bloom that the
    // control is about. The physical lenses stay under Light Physical, where their bloom is the subject.
    const glow = async (film, cameraLens, bloom) => b64(await lab.render(G, { filmMix: 1, markMix: 0, lightModel: cameraLens === 'classic' ? 0 : 1, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0, stockGrain: 0, stockWeave: 0, stockGate: 0, bloom }, { film, cameraLens, chain: { sensor: false } }));
    for (const id of ['classic', 'standard']) for (const b of [0, 1]) {
      o[`even_${id}${b}`] = await glow(even, id, b);
      o[`dim_${id}${b}`] = await glow(dim, id, b);
    }
    return o;
  }, [S, BIG, NEUTRAL, SQ, OFF, PICKS, TURN20]);
  glare = await lab.page.evaluate(glareShots, GLARE_SIZE);
} finally { await lab.close(); }
const img = Object.fromEntries(Object.entries(shots).map(([k, v]) => [k, new Uint8Array(Buffer.from(v, 'base64'))]));
// `-- --dump`: each picture as raw RGBA in scratch/lenstypes/ (git-ignored), to look at when a line goes red.
if (process.argv.includes('--dump')) {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  mkdirSync('scratch/lenstypes', { recursive: true });
  for (const [k, v] of Object.entries(img)) writeFileSync(`scratch/lenstypes/${k}-${Math.round(Math.sqrt(v.length / 4))}.rgba`, v);
}

const lin = (v) => Math.pow(Math.max(0, v) / 255, 2.2);
const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const maxDiff = (a, b) => { let m = 0; for (let k = 0; k < a.length; k++) if (k % 4 !== 3) m = Math.max(m, Math.abs(a[k] - b[k])); return m; };
// Mean linear light of one channel over a box of pixels.
const boxLin = (im, size, x0, y0, w, c = 1) => { let s = 0; for (let y = y0; y < y0 + w; y++) for (let x = x0; x < x0 + w; x++) s += lin(im[(y * size + x) * 4 + c]); return s / (w * w); };
/*
  What the square takes from the white, per channel, as weights: the same lens
  over a white slide less the picture, pixel by pixel, so the lens's own
  falloff (and the lamp's) is not read as the square.
*/
const taken = (im, ref, size, c) => {
  const t = new Float64Array(size * size);
  for (let p = 0; p < size * size; p++) t[p] = Math.max(0, lin(ref[p * 4 + c]) - lin(im[p * 4 + c]));
  return t;
};
/* The copies around the centre: the weighted centroid of what is taken in each facet's sector of an annulus (sectors centred on the facets turned by turnDeg), its radius and angle (y up). */
function copies(im, ref, size, c, rMin, rMax, turnDeg = 0, facets = 5) {
  const t = taken(im, ref, size, c), cx = size / 2, cy = size / 2;
  const sec = Array.from({ length: facets }, () => ({ w: 0, x: 0, y: 0 }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x + 0.5 - cx, dy = cy - (y + 0.5), r = Math.hypot(dx, dy), w = t[y * size + x];
    if (r < rMin || r > rMax || w <= 0) continue;
    let a = Math.atan2(dy, dx) - turnDeg * deg; a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const k = Math.floor(((a + Math.PI / facets) % (2 * Math.PI)) / (2 * Math.PI / facets)) % facets;
    sec[k].w += w; sec[k].x += w * dx; sec[k].y += w * dy;
  }
  return sec.map((s) => { const x = s.x / s.w, y = s.y / s.w; let a = Math.atan2(y, x) / deg; if (a < 0) a += 360; return { r: Math.hypot(x, y), a, w: s.w }; });
}
const angErr = (a, set) => Math.min(...set.map((b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; }));

// ── 2. Classic is today's picture ────────────────────────────────────
check('Classic is today\'s picture to the byte: picked, left out, or a camera lens picked on the projected show; a Fast lens moves it (the control)',
  sameBytes(img.plain, img.classic) && sameBytes(img.plain, img.camOnShow) && maxDiff(img.plain, img.fastDot) > 8,
  `picked ${maxDiff(img.plain, img.classic)}, camera lens on the show ${maxDiff(img.plain, img.camOnShow)}, Fast ${maxDiff(img.plain, img.fastDot)} levels`);

// ── 3. The prism ─────────────────────────────────────────────────────
{
  const A = PRISM_APEX * deg;
  const R = (n) => Math.tan(devMin(A, n)) * HEAD_F / STAGE_MM * BIG;
  // n at C and F from n_d and V_d, split about d as a Cauchy fit puts it (the d line sits 0.30 of the way from C to F in 1/λ²).
  const dn = (F2.n - 1) / F2.V, lam = (nm) => 1 / (nm * nm), t = (lam(587.56) - lam(656.27)) / (lam(486.13) - lam(656.27));
  const nC = F2.n - t * dn, nF = nC + dn;
  const rG = R(F2.n), want = R(nF) - R(nC);
  const W = img.prismWhite;
  const g = copies(img.prism0, W, BIG, 1, 0.5 * rG, 1.5 * rG), rd = copies(img.prism0, W, BIG, 0, 0.5 * rG, 1.5 * rG), bl = copies(img.prism0, W, BIG, 2, 0.5 * rG, 1.5 * rG);
  const meanR = (cs) => cs.reduce((s, c) => s + c.r, 0) / cs.length;
  const mG = meanR(g), spread = meanR(bl) - meanR(rd);
  const set0 = [0, 72, 144, 216, 288];
  const at0 = Math.max(...g.map((c) => angErr(c.a, set0)));
  check('the prism\'s five copies sit where minimum deviation puts them, R = tan δ · f / stage, within 0.25% (the thin prism\'s (n − 1)·A is 0.5% short), at the facets\' angles',
    Math.abs(mG - rG) / rG < 0.0025 && at0 < 0.2 && Math.max(...g.map((c) => Math.abs(c.r - mG))) < 0.01 * rG,
    `green ${f2(mG)} px vs ${f2(rG)} px (${pc(Math.abs(mG - rG) / rG)}); copies ${g.map((c) => f2(c.r)).join('/')} px at ${g.map((c) => c.a.toFixed(1)).join('/')}°`);
  check('the blue copy lies farther out than the red by the spread the Abbe number predicts, within 5%',
    spread > 0 && Math.abs(spread - want) / want < 0.05,
    `blue − red ${f2(spread)} px vs ${f2(want)} px (F2, V_d ${F2.V}; at 1024)`);
  // Turned counter-clockwise (y up) by a positive Prism Turn, as the dial reads; the mirror turn is a fault.
  const g20 = copies(img.prism20, W, BIG, 1, 0.5 * rG, 1.5 * rG, 20);
  const turned = Math.max(...g20.map((c) => angErr(c.a, set0.map((a) => a + 20))));
  const notStill = Math.min(...g20.map((c) => angErr(c.a, set0)));
  /*
    The light kept: what the five copies take from the white, summed in linear
    light, is what the one square takes without the prism. Not the frame's
    mean: a copy thrown inward brings the stage's dark edge into the frame and
    one thrown outward leaves it, as a real prism's copies do, so the frame's
    mean falls at its edges (the white slide alone loses 15% of its light to
    that) while no light is made or lost.
  */
  const sum = (t) => t.reduce((a, v) => a + v, 0);
  const split = [0, 1, 2].map((c) => sum(taken(img.prism0, W, BIG, c)) / sum(taken(img.bigPlain, img.bigWhite, BIG, c)));
  const kept = Math.max(...split.map((v) => Math.abs(v - 1)));
  check('turned 20° by the Prism Turn, the copies turn 20°; the light is kept: the five copies take from the white what the one square does, within 2%',
    turned < 0.2 && notStill > 19 && Math.abs(TURN20.prismAngle - 20 * deg) < 1e-12 && kept < 0.02,
    `worst ${f2(turned)}° off the turned facets (${f2(notStill)}° from the unturned); copies over the square ${split.map(f3).join('/')} (r/g/b)`);
}

// ── 4. The fast lens's falloff ───────────────────────────────────────
// The cat's-eye: the overlap of two equal circles whose centres part by 2s of a radius, as a share of one.
const lune = (s) => (s <= 0 ? 1 : s >= 1 ? 0 : (Math.acos(s) - s * Math.sqrt(1 - s * s)) * 2 / Math.PI);
{
  const w = 6;
  // A corner box's centre, in the stage's millimetres off the axis.
  const cxy = (w / 2) / S - 0.5, rMm = Math.hypot(cxy, cxy) * STAGE_MM, edgeMm = Math.hypot(0.5, 0.5) * STAGE_MM;
  const th = Math.atan(rMm / FAST.f);
  const ol = lune(FAST.vig * (Math.tan(th) / (edgeMm / FAST.f)));
  const want = Math.cos(th) ** FAST.cos * ol;
  const corner = (im) => (boxLin(im, S, 0, 0, w) + boxLin(im, S, S - w, 0, w) + boxLin(im, S, 0, S - w, w) + boxLin(im, S, S - w, S - w, w)) / 4;
  const centre = (im) => boxLin(im, S, S / 2 - w / 2, S / 2 - w / 2, w);
  const ratio = corner(img.fastWhite) / corner(img.white);
  const mid = Math.abs(centre(img.fastWhite) - centre(img.white)) / centre(img.white);
  check('the fast lens\'s corner falls to cos⁴θ times the cat\'s-eye overlap, within 3%, the centre untouched',
    Math.abs(ratio - want) / want < 0.03 && mid < 0.01,
    `corner ${f3(ratio)} vs cos⁴ ${f3(Math.cos(th) ** 4)} × overlap ${f3(ol)} = ${f3(want)}; centre ${pc(mid)} off`);
}

// ── 5. Where a lens puts the stage: the fisheye and the singlet ──────
/*
  The ideal picture of the off-axis square, worked out here from the law and
  the typed glass: each output pixel, at 4 by 4 points, traced back to the
  stage as the lens maps it (equidistant r = f·θ, or rectilinear r = f·tan θ
  through Brown–Conrady barrel r_d = r_u(1 + k1·r_u²)), and weighed by the
  light the lens lets through there (cos^n θ times the cat's-eye). Its
  centroid is where the square must land; the centroid of a warped, darkened
  square is not the law at the square's centre (0.6 px apart for the
  fisheye), so the picture is compared with the picture, not with a point.
*/
function ideal(glass, equidistant) {
  const SS = 4, sMm = STAGE_MM, edge = Math.hypot(0.5, 0.5) * sMm / glass.f;
  const qx = 0.5 + OFF[0], qy = 0.5 + OFF[1];
  let w = 0, x = 0, y = 0;
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    let cov = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const u = (px + (i + 0.5) / SS) / S - 0.5, v = (py + (j + 0.5) / SS) / S - 0.5;
      const nx = u * sMm / glass.f, ny = v * sMm / glass.f, rd = Math.hypot(nx, ny);
      let ru = rd;
      for (let k = 0; k < 30 && glass.k1; k++) ru -= (ru * (1 + glass.k1 * ru * ru) - rd) / (1 + 3 * glass.k1 * ru * ru);
      const th = equidistant ? ru : Math.atan(ru);
      const toRect = (rd > 1e-12 ? ru / rd : 1) * (equidistant && ru > 1e-9 ? Math.tan(ru) / ru : 1);
      const sx = 0.5 + nx * toRect * glass.f / sMm, sy = 0.5 + ny * toRect * glass.f / sMm;
      if (Math.abs(sx - qx) >= SQ / 2 || Math.abs(sy - qy) >= SQ / 2) continue;
      cov += (glass.cos ? Math.cos(th) ** glass.cos : 1) * lune(glass.vig * ru / edge);
    }
    if (!cov) continue;
    w += cov; x += cov * (px + 0.5 - S / 2); y += cov * (py + 0.5 - S / 2);
  }
  return [x / w, y / w];
}
const centroid = (im, ref) => {
  const t = taken(im, ref, S, 1);
  let w = 0, x = 0, y = 0;
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const v = t[py * S + px]; w += v; x += v * (px + 0.5 - S / 2); y += v * (py + 0.5 - S / 2); }
  return [x / w, y / w];
};
const xy = (p) => `(${f2(p[0])}, ${f2(p[1])})`;
const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
{
  const flat = centroid(img.side, img.white), flatWant = ideal({ f: 300, cos: 0, vig: 0, k1: 0 }, false);
  const fish = centroid(img.fishSide, img.fishWhite), fishWant = ideal(FISH, true);
  check('the dome fisheye is equidistant, r = f·θ: the off-axis square lands where the law\'s picture of it does, within a quarter pixel at 512, in x and y (no lens: where it lay)',
    off(fish, fishWant) < 0.25 && off(flat, flatWant) < 0.25 && off(fish, flat) > 10,
    `${xy(fish)} px vs ${xy(fishWant)}; without a lens ${xy(flat)} vs ${xy(flatWant)}`);
  const old = centroid(img.oldSide, img.oldWhite), oldWant = ideal(SINGLET, false);
  check('the vintage singlet\'s barrel (k1 −0.06 at f 280 mm) pulls the off-axis square in as Brown–Conrady does, within a quarter pixel',
    off(old, oldWant) < 0.25 && off(old, flat) > 1,
    `${xy(old)} px vs ${xy(oldWant)}; ${f2(off(old, flat))} px in from where it lay`);
}

{
  /*
    6. The camera lens's bloom is the lens's own glare on linear light
    (PLAN 38q-1): a share of each point's light is spread over the
    point-spread function's rings, so it moves light and makes none (an even
    field comes out as it went in), and it has no threshold (light under any
    knee spreads as light over it does). Classic keeps its old bloom, which
    adds the light past 0.268 on top: an even field brightens by a third and
    the dim slide does not move at all. Classic's two readings are the
    controls: a physical bloom that added light, or kept a knee, reads as
    Classic does.
  */
  const sum = (im) => { let t = 0; for (let k = 0; k < im.length; k++) if (k % 4 !== 3) t += lin(im[k]); return t; };
  const moved = (a, b) => { let t = 0; for (let k = 0; k < a.length; k++) if (k % 4 !== 3) t += Math.abs(lin(b[k]) - lin(a[k])); return t / sum(a); };
  const most = (im) => { let m = 0; for (let k = 0; k < im.length; k++) if (k % 4 !== 3) m = Math.max(m, lin(im[k])); return m; };
  const keep = (n) => sum(img[`${n}1`]) / sum(img[`${n}0`]);
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  check('38q-1: a physical camera lens\'s bloom keeps the light of an even field (within 0.5%), where Classic\'s adds to it (the control, over 20%)',
    Math.abs(keep('even_standard') - 1) < 0.005 && keep('even_classic') > 1.2,
    `even field through bloom 1: Standard ${keep('even_standard').toFixed(4)} of the light, Classic ${keep('even_classic').toFixed(4)}`);
  check('38q-1: no threshold: on a slide whose brightest pixel is under Classic\'s knee the physical bloom still spreads light (over 0.1% of it moved) and keeps it (within 0.5%); Classic\'s moves none (the control)',
    most(img.dim_classic0) < 0.268 && moved(img.dim_standard0, img.dim_standard1) > 0.001 && Math.abs(keep('dim_standard') - 1) < 0.005 && moved(img.dim_classic0, img.dim_classic1) === 0,
    `brightest ${most(img.dim_classic0).toFixed(3)} of the light; Standard moved ${pct(moved(img.dim_standard0, img.dim_standard1))} and kept ${keep('dim_standard').toFixed(4)}; Classic moved ${pct(moved(img.dim_classic0, img.dim_classic1))} (${moved(img.dim_classic0, img.dim_classic1).toExponential(1)} of the light: the bar is none)`);
}

// ── 7. Where the glare goes ──────────────────────────────────────────
glareChecks(glare, check);

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} lens type checks FAILED` : `\n${checks.length}/${checks.length} lens type checks passed`);
process.exit(failed ? 1 : 0);
