#!/usr/bin/env node
/**
 * Own Lens Types (PLAN 31f-5): the `*.lenses.json` file Pro makes lenses in,
 * held to what the plan asks of it, without a browser.
 *
 * What the plan's measure line asks, and where each is checked:
 *  - a file round-trips: write → read gives back every number, and the same
 *    file read twice replaces rather than duplicates;
 *  - out of range is held to range, with a warning that names the field,
 *    never refused;
 *  - a field left out reads as Classic overhead's value;
 *  - Free and Home cannot save or import, Pro can.
 *
 * And what makes an own lens a lens rather than a picture of one: a lens
 * started from a built-in, drawn through `toLensSpec`, gives the plate, the
 * projector pass and the camera the very uniforms the built-in gives, number
 * for number. So the designer's "start from Vintage singlet" is Vintage
 * singlet until a number moves, and every number then goes through the same
 * optics (lib/lens.ts) the datasheet types do. A check that compared an own
 * lens with itself would pass on any arithmetic; these compare it with the
 * built-ins, whose numbers `npm run lenstypes` already holds to their glass.
 *
 * Last, the setting a show carries (`lensOwn`): it survives sanitizePatch
 * at its real length (the generic string cap is 64), a junk value is
 * dropped, and the frame's decode keeps one object for one string.
 *
 *   npm run lensfile
 */
import { build } from 'esbuild';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const out = 'node_modules/.cache/lensfile.mjs';
await build({
  stdin: {
    contents: [
      "export * from './src/lib/lensFile.ts';",
      "export { LENS_SPECS, PROJECTOR_LENS_SPECS, CAMERA_LENS_SPECS, lensToPlateUniforms, lensToProjectorUniforms, emptyProjectorLensUniforms, lensToCameraUniforms, resolveProjectorLensSpec, resolveLensSpec } from './src/lib/lens.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { sanitizePatch } from './src/lib/sanitizeSettings.ts';",
    ].join('\n'),
    resolveDir: '.',
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const L = await import(`../${out}`);

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
/** Every numeric leaf of two uniform structs equal; returns the first that is not. */
function sameNumbers(a, b, path = '') {
  if (typeof a === 'number' || typeof b === 'number') return near(a, b) ? null : `${path}: ${a} vs ${b}`;
  if (a && typeof a === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b ?? {})])) {
      if (k === 'id' || k === 'label' || k === 'source') continue;
      const d = sameNumbers(a[k], b?.[k], path ? `${path}.${k}` : k);
      if (d) return d;
    }
    return null;
  }
  return a === b ? null : `${path}: ${a} vs ${b}`;
}

// ---- 1. A file round-trips ----------------------------------------------

{
  const shelf = [
    L.lensFromBuiltIn('vintage_singlet', 'Soft crown'),
    L.lensFromBuiltIn('prism', 'Six wedges'),
    L.lensFromBuiltIn('tilt_shift', 'Sharp band'),
  ];
  shelf[1].prismFacets = 6;
  shelf[1].prismApexDeg = 14.5;
  shelf[2].tiltDeg = -7.3;
  const text = L.writeLensFile(shelf);
  const parsed = JSON.parse(text);
  check('the file says what it is', parsed.format === 'chromaglass.lenses' && parsed.version === 1 && parsed.lenses.length === 3,
    `format "${parsed.format}", version ${parsed.version}, ${parsed.lenses.length} lenses`);
  const back = L.readLensFile(text, []);
  // Compared through toLensSpec, which carries every field the plate reads, not
  // through lensToSpec: lensToSpec is also the writer, so a number it dropped
  // would be missing from both sides and the reader would quietly fill it from
  // Classic (the review of this harness made exactly that mutant and it passed).
  const diff = shelf.map((l, i) => sameNumbers(L.toLensSpec(l), L.toLensSpec(back.lenses[i]))).find(Boolean);
  check('write then read gives back every number', !diff && back.warnings.length === 0, diff ?? `${back.warnings.length} warnings`);
  const b = back.lenses;
  check('the numbers edited above come back as set, not as the built-in\'s',
    b[1].prismFacets === 6 && b[1].prismApexDeg === 14.5 && b[2].tiltDeg === -7.3,
    `${b[1].prismFacets} facets, apex ${b[1].prismApexDeg}, tilt ${b[2].tiltDeg}`);
  check('ids survive a round trip', back.lenses.every((l, i) => l.id === shelf[i].id), back.lenses.map((l) => l.id).join(', '));
  const again = L.importLensFile(text, shelf, 'pro');
  check('the same file loaded twice replaces, never duplicates', again.shelf.length === 3 && again.replaces.length === 3,
    `shelf ${again.shelf.length}, replaces ${again.replaces.length}`);
  const twin = L.importLensFile(L.writeLensFile([{ ...shelf[0], id: 'own-elsewhere' }]), shelf, 'pro');
  check('a lens with a new id joins the shelf beside one of the same name', twin.shelf.length === 4 && twin.shelf[3].name === 'Soft crown',
    twin.shelf.map((l) => l.id).join(', '));
  const one = L.readLensFile(JSON.stringify({ name: 'Bare' }), []);
  const arr = L.readLensFile(JSON.stringify([{ name: 'A' }, { name: 'A' }]), []);
  check('a bare lens and a bare array read too; two of one name get two ids', one.lenses.length === 1 && arr.lenses[0].id !== arr.lenses[1].id,
    `${arr.lenses[0].id}, ${arr.lenses[1].id}`);
}

// ---- 2. Out of range is held, not refused --------------------------------

{
  const r = L.readLensFile(JSON.stringify({ lenses: [{
    name: 'Past nature', fNumber: 0.2, focalLengthMm: 5000, abbeV: 3, bladeCount: 6.6, prismFacets: 30,
    petzvalRadiusMm: 4, k1: -2, lampImageMm: [900, -4], mapping: 'stereographic', colour: 'blue',
  }] }), []);
  const l = r.lenses[0];
  const held = l.fNumber === 0.7 && l.focalLengthMm === 1000 && l.abbeV === 15 && l.bladeCount === 7 && l.prismFacets === 8
    && l.petzvalRadiusMm === 20 && l.k1 === -0.3 && l.lampImageMm[0] === 300 && l.lampImageMm[1] === 0 && l.mapping === 'rectilinear';
  check('every out-of-range number is held to its range', held,
    `f/${l.fNumber} ${l.focalLengthMm} mm V=${l.abbeV} blades ${l.bladeCount} facets ${l.prismFacets} R=${l.petzvalRadiusMm} k1=${l.k1} lamp [${l.lampImageMm}] ${l.mapping}`);
  const named = ['f-number', 'Focal length', 'Abbe number', 'Iris blades', 'Prism facets', 'Petzval radius', 'Distortion k1', 'lampImageMm', 'mapping', '"colour"'];
  const missed = named.filter((n) => !r.warnings.some((w) => w.includes(n)));
  check('each hold says which field and what it was held to', missed.length === 0 && r.warnings.some((w) => w.includes('held to 0.7')),
    missed.length ? `no warning for ${missed.join(', ')}` : `${r.warnings.length} warnings, e.g. "${r.warnings[0]}"`);
  const prism = L.toLensSpec(l);
  check('the held facet count is one the shader draws (its loop stops at 8)', prism.prismFacets <= 8, `${prism.prismFacets}`);
  const d = L.ownLensPupilMm({ ...l, lampImageMm: [0, 0] });
  check('a long fast lens\'s pupil is held to 300 mm, not f/N', d[0] === 300 && d[1] === 300, `D = ${d.join(' x ')} mm against f/N = ${(1000 / 0.7).toFixed(0)}`);
}

// ---- 3. A field left out reads as Classic overhead ----------------------

{
  const l = L.readLensFile(JSON.stringify({ name: 'Only a name' }), []).lenses[0];
  const c = L.PROJECTOR_LENS_SPECS.classic;
  const keys = ['focalLengthMm', 'fNumber', 'k1', 'k2', 'pupilVignette', 'cos4Power', 'abbeV', 'dispersionScale', 'bladeCount', 'anamorphicSqueeze', 'petzvalRadiusMm'];
  const off = keys.filter((k) => l[k] !== c[k]);
  check('a lens with only a name has Classic overhead\'s numbers', off.length === 0 && l.mapping === c.mapping && l.actsOn === 'projector',
    off.length ? off.map((k) => `${k} ${l[k]} vs ${c[k]}`).join(', ') : `${c.focalLengthMm} mm f/${c.fNumber}, V=${c.abbeV}`);
  check('…and Classic overhead\'s 32 x 16 mm lamp image, so its blur is the same flat oval', l.lampImageMm[0] === c.pupilMm[0] && l.lampImageMm[1] === c.pupilMm[1]
    && L.ownLensPupilMm(l)[0] === c.pupilMm[0] && L.ownLensPupilMm(l)[1] === c.pupilMm[1], `pupil ${L.ownLensPupilMm(l).join(' x ')} mm`);
  check('…and nothing Classic overhead lacks: no prism, no tilt, no close focus', l.prismFacets === 0 && l.tiltDeg === 0 && l.minMagnification === 0);
}

// ---- 4. An own lens draws through the built-ins' optics -----------------

{
  const fs = L.DEFAULT_SETTINGS;
  const plate = (lens) => {
    const box = new Float32Array(8);
    // Out of focus (projFocusA 0.6), so the focus box is not all zeros and counts.
    const u = L.lensToPlateUniforms(box, { lens, focusSettings: { ...fs, projFocusA: 0.6 }, twoProjectors: false, longPx: 1920, zoom: 1 });
    return { ...u, box: Array.from(box) };
  };
  const proj = (lens) => L.lensToProjectorUniforms(L.emptyProjectorLensUniforms(), {
    lens, dials: { fNumber: undefined, distortion: 1, dispersion: 1, prismAngle: 0.3 }, projectedShow: true, finishMode: 0,
  }, 1920, 1080);
  for (const id of ['fast', 'dome_fisheye', 'vintage_singlet', 'prism']) {
    const own = L.toLensSpec(L.lensFromBuiltIn(id));
    // An unknown id falls back to `fast` in the resolver, so a field toLensSpec
    // left out would show through on that row: every field the built-in has
    // must be written on the own lens too.
    const missing = Object.keys(L.PROJECTOR_LENS_SPECS[id]).filter((k) => !(k in own));
    const d = (missing.length ? `own lens lacks ${missing.join(', ')}` : undefined)
      ?? sameNumbers(proj(own), proj(id)) ?? sameNumbers(plate(own), plate(id));
    check(`an own lens started from ${id} draws the projector's ${id}, number for number`, !d, d ?? 'plate focus and projector pass equal');
  }
  const cam = (spec, id) => L.lensToCameraUniforms({
    time: 1, amount: 1, refraction: 0.3, chromatic: 0.2, focus: 0.4, aperture: 0.5, dither: 1, bloom: 0.2,
    lensType: spec ? 'classic' : id, lensSpec: spec ?? undefined,
  }, 1920, 1080);
  for (const id of ['standard', 'macro_1_1', 'petzval_swirl', 'anamorphic_2x', 'tilt_shift']) {
    const own = L.toLensSpec(L.lensFromBuiltIn(id));
    const missing = Object.keys(L.LENS_SPECS[id]).filter((k) => !(k in own));
    const d = (missing.length ? `own lens lacks ${missing.join(', ')}` : undefined) ?? sameNumbers(cam(own), cam(null, id));
    check(`an own lens started from ${id} draws the camera's ${id}, number for number`, !d, d ?? 'camera uniforms equal');
  }
  // A changed number reaches the picture: a slower stop shrinks the projector's blur box.
  const slow = L.lensFromBuiltIn('fast');
  const slowed = { ...slow, fNumber: slow.fNumber * 2 };
  const a = plate(L.toLensSpec(slow)).box, b = plate(L.toLensSpec(slowed)).box;
  const fs2 = { ...fs, projFocusA: 0.6 };
  const aa = new Float32Array(8), bb = new Float32Array(8);
  L.lensToPlateUniforms(aa, { lens: L.toLensSpec(slow), focusSettings: fs2, twoProjectors: false, longPx: 1920, zoom: 1 });
  L.lensToPlateUniforms(bb, { lens: L.toLensSpec(slowed), focusSettings: fs2, twoProjectors: false, longPx: 1920, zoom: 1 });
  const ra = Math.hypot(aa[0], aa[1]), rb = Math.hypot(bb[0], bb[1]);
  check('one stop slower, twice the f-number, halves the out-of-focus blur', ra > 0 && near(rb / ra, 0.5, 1e-3),
    `blur ${ra.toFixed(3)} → ${rb.toFixed(3)} px (ratio ${(rb / ra).toFixed(3)}); in focus both ${a[0]}, ${b[0]}`);
  const crown = L.lensFromBuiltIn('vintage_singlet');
  const flint = { ...crown, abbeV: 26 };
  const pc = proj(L.toLensSpec(crown)).caScale, pf = proj(L.toLensSpec(flint)).caScale;
  check('flint glass (V 26) splits colour further than crown (V 64)', pf > pc && near(pf / pc, crown.abbeV / 26, 1e-6),
    `lateral colour ${pc.toExponential(3)} → ${pf.toExponential(3)}, ratio ${(pf / pc).toFixed(3)} = V ratio ${(crown.abbeV / 26).toFixed(3)}`);
}

// ---- 5. The gate --------------------------------------------------------

{
  const lens = L.lensFromBuiltIn('fast');
  const file = L.writeLensFile([lens]);
  for (const tier of ['free', 'home']) {
    let saveMsg = '', loadMsg = '';
    try { L.shelveLens([], lens, tier); } catch (e) { saveMsg = e.message; }
    try { L.importLensFile(file, [], tier); } catch (e) { loadMsg = e.message; }
    check(`${tier} cannot save or load a lens, and is told it is Pro`, /Pro/.test(saveMsg) && /Pro/.test(loadMsg) && !L.mayMakeOwnLens(tier),
      `"${saveMsg}" / "${loadMsg}"`);
  }
  const shelf = L.shelveLens([], lens, 'pro');
  const loaded = L.importLensFile(file, [], 'pro');
  check('Pro saves and loads', shelf.length === 1 && loaded.shelf.length === 1 && L.mayMakeOwnLens('pro'));
  const full = Array.from({ length: L.OWN_LENS_MAX }, (_, i) => ({ ...lens, id: `own-l${i}` }));
  let fullMsg = '';
  try { L.shelveLens(full, { ...lens, id: 'own-one-more' }, 'pro'); } catch (e) { fullMsg = e.message; }
  check('a full shelf says so rather than dropping a lens', /remove one/.test(fullMsg), `"${fullMsg}"`);
}

// ---- 6. Files that are not lens files say why ---------------------------

{
  const why = (text) => { try { L.readLensFile(text, []); return ''; } catch (e) { return e.message; } };
  const cases = [
    ['not JSON', '{ lenses: ', /not JSON/],
    ['an empty list', '{"format":"chromaglass.lenses","lenses":[]}', /no lenses/],
    ['a liquids file', '{"format":"chromaglass.liquids","liquids":[]}', /no lenses in it/],
    ['a lens with no name', '{"lenses":[{"fNumber":2}]}', /has no "name"/],
    ['too many', JSON.stringify({ lenses: Array.from({ length: 65 }, (_, i) => ({ name: `L${i}` })) }), /more than a shelf/],
  ];
  for (const [what, text, re] of cases) {
    const m = why(text);
    check(`${what} is refused with a reason`, re.test(m), `"${m}"`);
  }
  const other = L.readLensFile('{"format":"someone.else","lenses":[{"name":"x"}]}', []);
  check('another format\'s lens list reads, with a warning', other.lenses.length === 1 && other.warnings.some((w) => /format/.test(w)));
}

// ---- 7. The setting a show carries --------------------------------------

{
  const lens = L.lensFromBuiltIn('prism', 'Wide fan');
  lens.prismFacets = 8;
  lens.description = 'eight F2 wedges at a steep apex, for the encore';
  const enc = L.encodeOwnLens(lens);
  const s = L.sanitizePatch({ lensOwn: enc, lensType: 2 });
  check('lensOwn survives sanitizePatch at its real length', enc.length > 64 && s.lensOwn === enc, `${enc.length} characters (the generic string cap is 64)`);
  check('lensOwn is under its cap with every field written', enc.length <= L.OWN_LENS_SETTING_MAX, `${enc.length} of ${L.OWN_LENS_SETTING_MAX}`);
  const junk = L.sanitizePatch({ lensOwn: 'classic' });
  const huge = L.sanitizePatch({ lensOwn: '{' + 'x'.repeat(3000) });
  check('a lensOwn that is not a lens entry, or too long, is dropped', junk.lensOwn === undefined && huge.lensOwn === undefined);
  check('the default is no own lens, so every saved show draws as before', L.DEFAULT_SETTINGS.lensOwn === '');
  const a = L.decodeOwnLens(enc), b = L.decodeOwnLens(enc);
  const sa = L.ownLensSpecFor(enc), sb = L.ownLensSpecFor(enc);
  check('the frame\'s decode makes one lens and one spec for one string', a === b && sa === sb && a.prismFacets === 8 && sa.prismFacets === 8);
  check('an unreadable lensOwn draws the built-in (null), never throws', L.decodeOwnLens('{"nope"') === null && L.ownLensSpecFor('{}') === null && L.ownLensSpecFor('') === null);
  const shelf = [lens];
  const pick = L.lensPickPatch(L.OWN_PICK + lens.id, shelf);
  const back = L.lensPickPatch('3', shelf, enc);
  check('picking an own lens sets lensOwn; picking a built-in clears it', pick?.lensOwn === enc && back?.lensType === 3 && back.lensOwn === '',
    JSON.stringify(back));
  check('the picker shows the lens the show is drawing', L.lensPickValue({ lensType: 0, lensOwn: enc }) === L.OWN_PICK + lens.id
    && L.lensPickValue({ lensType: 4, lensOwn: '' }) === '4');
  const visiting = L.ownLensOptions([], enc);
  check('a lens that came in a preset is listed though the shelf lacks it', visiting.length === 1 && /from the show/.test(visiting[0].label) && visiting[0].isPrism,
    visiting.map((o) => o.label).join(', '));
  check('the prism dial acts on an own prism lens, the dials on any own lens',
    L.lensPrismActive({ lensType: 0, lensOwn: enc }, () => false) && L.lensDialsActive({ lensType: 0, lensOwn: enc }, () => true));
  // The Lens Type button (a learned pad): with an own lens on, a press must
  // change what the plate draws, so it puts the lens away rather than step
  // a lensType that nothing is drawing.
  const away = L.nextLensPick({ lensType: 2, lensOwn: enc });
  const step = L.nextLensPick({ lensType: 2, lensOwn: '' });
  check('the Lens Type button puts an own lens away, then steps the built-ins',
    away.lensType === 2 && away.lensOwn === '' && step.lensType === 3 && step.lensOwn === '',
    JSON.stringify({ away, step }));
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\n${passed}/${checks.length} checks passed`);
if (passed !== checks.length) process.exit(1);
