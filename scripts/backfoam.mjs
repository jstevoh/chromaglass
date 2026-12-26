#!/usr/bin/env node
/**
 * The back foam: the back plate as the next layer down under Dark Field.
 *
 *   npm run backfoam      (any adapter that computes: scripts/lab.mjs)
 *   npm run backfoam -- --part=plate     A to D: the law's arithmetic, what must not move, the black cells
 *   npm run backfoam -- --part=law       E and F: the lens's law, from pictures
 *
 * In two parts because each lab steps a 384-cell plate 120 times, a quarter
 * of an hour each on a cloud machine, and three of them in one run were cut
 * off by the nightly's 30 minutes before the law had printed a line
 * (2026-12-25). The law steps one plate; what must not move steps two, the
 * shipped build and the control. With no part named, both run.
 *
 * PLAN 47b-11. The owner's macro foam films (2026-11-28) show, through every
 * black cell of the sharp foam, the next foam down as a softer net of
 * glowing borders. lib/backDepth.ts says why the two layers' lights add
 * under the ring and why the depth's softness is the projector lens's own
 * law (lib/projectorFocus.ts). Asked:
 *
 *   A. The law on the CPU: the dial's depth (0 level, 1 the rack's 75 mm),
 *      the back's distance from the plane in focus (its depth with the head
 *      sharp; 0 with Focus A racked Down by it), and its box is the box a
 *      projector's knob gives at the same distance.
 *   B. The looks: Foam Light has two plates, a depth, and lays its own back
 *      plate; Foam Cells is as it was (one plate, no depth).
 *   C. Nothing else moves, to the byte, against a control with the ring's
 *      branch, the focus pass's split and the wall's add put back: Foam
 *      Light on one plate, a two-plate plate under the bulb, and two
 *      projectors with B racked soft (each a picture, not black); and Foam
 *      Light as it ships differs, so the control is the plate without it.
 *   D. The back foam shows through the black cells: of the pixels near black
 *      on one plate, at least THROUGH of them lit with the back plate laid,
 *      under 5% in the control (two filters on one beam keep them black).
 *   E. The depth is the lens's law, not a blur: at Foam Light's depth the
 *      picture is the sharp front plus the back's light boxed by the lamp's
 *      bar at that depth (backBoxPx), within LAW of the error of either
 *      shortcut (the back drawn sharp, or the whole wall blurred), and the
 *      back's edges soften as it goes deeper; and the box that fits best is
 *      backBoxPx's within KFIT where the back is seen alone (inside the
 *      front's black cells). The fit leans small: a right plate reads 0.86 to
 *      0.88 of the law (2026-12-25), so a box a tenth too small fails and one
 *      must be about half as big again to fail the other way (47b-11j).
 *   F. Focus A racked Down by the depth swaps them: the front boxed, the back
 *      sharp, within LAW of the error of the unracked picture and of both
 *      layers boxed. The front is the one the racked head meets: its caustic
 *      is traced to the racked plane, not the glass (UNDER_LAMP, below).
 *      E and F are read from pictures taken under the picture's white
 *      (UNDER, and RACKED_UNDER for F, below), and ask first that none of them reaches it.
 *
 *      Under the Physical finish the back is seen through the front's own
 *      liquid, whose curved surface bends every ray on its way down (52-6,
 *      and since 2026-12-22 a dish curve on every look). So E and F trace
 *      the back's light through the surface the plate built, by Snell's law,
 *      a colour at a time, before they box it (throughFront, below).
 *
 * The back plate here is the lab's one plate drawn again turned (the lab's
 * `backPlate`, as `npm run focus` draws its second projector), which is a
 * foam of other cells in the same place; the app's own back lay (LAYS_BACK,
 * each plate on its own dice) is the Mac film's to show (docs/judging.md).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const THROUGH = 0.25, LAW = 0.75, KFIT = [0.8, 1.25], FIT_RMS = 0.06, ERODE = 6, N = 384, SIZE = 480, UNDER = 0.25, RACKED_UNDER = 0.1;
const PART = (process.argv.find((a) => a.startsWith('--part=')) ?? '--part=all').slice(7);
if (!['all', 'plate', 'law'].includes(PART)) { console.error(`backfoam: no part "${PART}" (plate, law, or none for both)`); process.exit(2); }
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A, B. The law and the looks ────────────────────────────────────
const lawsOut = 'node_modules/.cache/backfoam-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/backDepth.ts'; export { focusBoxPx, RACK_M } from './src/lib/projectorFocus.ts'; export { FOAM_CELLS, FOAM_LIGHT } from './src/presetsFoam.ts'; export { LAYS_BACK } from './src/presetPlate.ts'; export { toneCurve, toneKnee } from './src/gpu/wgsl/physicalLight.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
const DEPTH = L.FOAM_LIGHT.settings.backDepth;
const dz = L.backDz(DEPTH);
// Focus A's knob that racks the head down by the depth: its first half is the rack's real travel, 2k × RACK_M.
const RACK_KNOB = -dz / (2 * L.RACK_M);
if (PART !== 'law') {
  const knobB = dz / (2 * L.RACK_M);
  const a = new Float32Array(4), b = new Float32Array(4);
  L.backBoxPx(a, 0, DEPTH, 1000, 1);
  L.focusBoxPx(b, { projFocusB: knobB }, true, 1000, 1);
  const near = (x, y) => Math.abs(x - y) < 1e-9;
  check('the law: the dial 0 to 75 mm; the back its depth off the plane in focus, 0 with Focus A Down by it; its box a knob\'s at that distance',
    L.backDz(0) === 0 && near(L.backDz(1), L.RACK_M) && near(L.backFocusDz(0, dz), dz) && L.backFocusDz(RACK_KNOB, dz) < 1e-9
      && near(L.backFocusDz(-RACK_KNOB, dz), 2 * dz) && near(a[2], b[2]) && near(a[3], b[3]),
    `${(dz * 1000).toFixed(0)} mm: box ${a[2].toFixed(2)} × ${a[3].toFixed(2)} px a side on a 1000 px frame`);
  const s = L.FOAM_LIGHT.settings, c = L.FOAM_CELLS.settings;
  check('Foam Light lays its own back foam a layer down; Foam Cells is one plate as it was',
    s.layerCount === 2 && DEPTH > 0 && s.darkField > 0 && L.LAYS_BACK.has('foam-light') && c.layerCount === 1 && c.backDepth === undefined && !L.LAYS_BACK.has('foam-cells'),
    `Foam Light: two plates, Back Depth ${DEPTH} (${(dz * 1000).toFixed(0)} mm)`);
}

// ── C-F. The real solver and plate ─────────────────────────────────
const BEFORE = {
  name: 'before-backfoam',
  setup(b) {
    /*
      A swap whose file the build never loads changes nothing, and the
      control is then the shipped build, so a dial-0 hash held against it
      passes on anything. The plate pass split (#1206) moved plate.ts's
      shader into plate/*.ts and left exactly that: so every swap's file
      must be loaded, and the build fails naming the one that was not.
    */
    const wanted = [], loaded = new Set();
    b.onEnd(() => { const missed = wanted.filter((f) => !loaded.has(f)); if (missed.length) throw new Error(`backfoam: the control's swap matched no file the build loads: ${missed.join(', ')}`); });
    const swap = (filter, swaps) => { wanted.push(filter); b.onLoad({ filter }, async (a) => {
      loaded.add(filter);
      const { readFileSync } = await import('node:fs');
      let src = readFileSync(a.path, 'utf8');
      for (const [from, to] of swaps) {
        const n = src.split(from).length - 1;
        if (n < 1) throw new Error(`backfoam: the control found none of "${from.trim()}"`);
        src = src.split(from).join(to);
      }
      return { contents: src, loader: 'ts' };
    }); };
    swap(/src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]layer1\.ts$/, [['} else if (U.backRing > 0.5 && sharp1 && U.derivedOn > 0.5) {\n          wallB = backRingLight(near1, dyeNormal1) * filt1;\n          lit1 = wallAdd(lit1, wallB);\n        }', '}']]);
    swap(/src[\\/]gpu[\\/]wgsl[\\/]projectors\.ts$/, [['U.projA.w < 0.5 && U.backRing < 0.5', 'U.projA.w < 0.5']]);
    swap(/src[\\/]gpu[\\/]wgsl[\\/]focus\.ts$/, [['return U.projA.w > 0.5 || U.backRing > 0.5;', 'return U.projA.w > 0.5;']]);
    swap(/src[\\/]gpu[\\/]plate\.ts$/, [[" || this.pack.scalar('backRing') > 0.5", '']]);
    swap(/src[\\/]gpu[\\/]plateUniforms\.ts$/, [['const backRing = backRingOn(', 'const backRing = false && backRingOn(']]);
  },
};
/*
  E and F under the picture's white. The lens's law is a statement about
  light: the back's light boxed and added to the front's. A picture holds
  light only up to its white, and Foam Light as it ships is a bright azure
  ground: on the lab's plate half of the two-plate picture had a channel at
  the 8-bit top (49% of pixels, mostly blue), and every bit of E's and F's
  residual lay within five pixels of a clipped one (2026-12-17). A clipped
  pixel adds nothing more however much light the back brings, so a sum of
  layers cannot match it, and the law read 0.117 against 0.152 (E) on a lens
  that was right. Nothing in the plate can lift that: Classic's grade clamps
  at the lamp's white before the focus pass (gradeOut), and with that clamp
  lifted the picture's own 8 bits clip the blurred light instead (law 0.192,
  worse). So the law is read the way a photographer meters a lens, with the
  exposure stopped down until nothing in the frame is white: the composed
  picture's light scaled by UNDER before the grade, the same scale on every
  pixel of every picture the law reads, which leaves a sum of layers a sum.
  At 0.5 five per cent of the flat picture still clipped; at 0.35 none did,
  and E read 0.027 against 0.211, F 0.027 against 0.235 (0.25 the same), so
  the residual was the white and not the lens. A to D still read Foam Light
  as it ships, and the black cells E's fit uses are the shipped picture's.
  The owner chose to photograph E and F below white (2026-12-17).

  On 2026-12-25 it went from 0.35 to 0.25, and F's pictures to a tenth. F
  racks the projector's head, and since 52-8 the head's rack moves the plane
  the front's caustic is traced to (wallDz: a head off the liquid shows the
  light where it has gone on to focus). At Foam Light's depth that plane is
  near the liquid's own focus: the front's bright lines there carry several
  times the light they do on the glass, and at a quarter a hundred or so of
  the picture's 691,200 channels stood at white before the lens blurred them.
  A tenth keeps the brightest of them under it.

  The same finding changed F's model of the front. It took the front as it
  lies in focus and boxed it, which was the racked front when the caustic
  stood still; it read 0.249 (Light 0) and 0.206 (Light 1) of a plate that
  was right. The front it boxes now is the front as the racked head meets it:
  drawn sharp, its caustic traced to the racked plane, which no dial can ask
  for, so this build can hold the plane where the racked picture had it and
  leave the lens in focus. Taken from the plate, as E takes its front and its
  back, so what F tests is still the lens: that racking boxes the front by
  the law's box and brings the back sharp.

  One build draws every exposure, so the law steps its plate once and they
  are the same plate by construction. The saturation dial carries the switch:
  it is a plain number the plate hands to the grade and to nothing else, so
  each hundred on top of it means one stop of STOPS down, taken off again
  before the grade reads it.
*/
const STOPS = [1, UNDER, RACKED_UNDER];
const UNDER_LAMP = {
  name: 'under-white',
  setup(b) {
    const files = [
      [/src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]display\.ts$/, [['  outColor = gradeOut(outColor, U.saturation);',
        `  let checkStop = clamp(floor((U.saturation + 50.0) / 100.0), 0.0, ${STOPS.length - 1}.0);
  outColor = gradeOut(outColor * array<f32, ${STOPS.length}>(${STOPS.map((v) => v.toFixed(3)).join(', ')})[u32(checkStop)], U.saturation - 100.0 * checkStop);`]]],
      [/src[\\/]gpu[\\/]plateUniforms\.ts$/, [
        ['wallDz(lookFocus, contrast, rackA)', 'wallDz(lookFocus, contrast, (globalThis as any).__rackHeld ?? ((globalThis as any).__rackSeen = rackA))'],
        ['wallDz(lookFocus, contrast, rackB)', 'wallDz(lookFocus, contrast, (globalThis as any).__rackHeld ?? rackB)'],
      ]],
    ];
    const loaded = new Set();
    b.onEnd(() => { if (loaded.size !== files.length) throw new Error(`backfoam: the under-white build loaded ${loaded.size} of the ${files.length} files it swaps`); });
    for (const [filter, swaps] of files) b.onLoad({ filter }, async (a) => {
      loaded.add(filter);
      const { readFileSync } = await import('node:fs');
      let src = readFileSync(a.path, 'utf8');
      for (const [from, to] of swaps) {
        if (src.split(from).length !== 2) throw new Error(`backfoam: the under-white swap wants "${from.trim()}" once`);
        src = src.replace(from, to);
      }
      return { contents: src, loader: 'ts' };
    });
  },
};
const scene = async ({ N, SIZE, RACK_KNOB, dz, law }) => {
  await lab.create(N, N);
  /*
    Foam Light ships with Satellites up (47b-8), a population stepped on
    every draw: two pictures of the same plate then hold the specks in two
    places, and the law below, worked from one picture per layer, would read
    them as error. They sit on the front's top glass, measured by npm run
    satellites, and how they blur when the front is racked out is 47b-8d's.
    The back foam's depth is measured here as it was before them. And the
    back foam glows through the dark-field picture's black cells; Foam Optics
    (47b-12) draws over that picture, so it is off here (`npm run foamoptics`
    checks the optics), with Foam Cells' bloom and fringe, the finish this
    check's black-cell bars were set on.
  */
  const look = lab.look('foam-light');
  const { dyes } = look;
  const cells = lab.look('foam-cells').settings;
  const s = { ...look.settings, satellites: 0, foamOptics: 0, bloom: cells.bloom, chromaticAberration: cells.chromaticAberration };
  const seeds = lab.foamSeeds(7, dyes.length, N);
  lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
  lab.flush();
  const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, meniscus: s.meniscus };
  await lab.step(1, over, true); await lab.step(119, over);
  const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  const back = { ...plain, backPlate: true, backRotation: 2.0 };
  const px = async (set, cam) => new Uint8ClampedArray(await lab.render(SIZE, set, cam));
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const luma = (p) => { const l = new Float32Array(SIZE * SIZE); for (let i = 0; i < l.length; i++) l[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2]; return l; };
  const spread = (l) => { let m = 0; for (const v of l) m += v; m /= l.length; let d = 0; for (const v of l) d += (v - m) ** 2; return Math.sqrt(d / l.length); };
  const readLight = async (lm) => {
    const sl = { ...s, lightModel: lm };
    // The three that must not move, then Foam Light as it ships (the new path), which must.
    const held = [await px({ ...sl, layerCount: 1 }, plain), await px({ ...sl, darkField: 0 }, back), await px({ ...sl, darkField: 0, twoProjectors: 1, projFocusB: 0.4 }, back)];
    const shipped = await px({ ...sl, backDepth: 0 }, back);
    const hashes = held.map(hash), spreads = held.map((p) => spread(luma(p)));
    // Through the black cells, counted here so the control can be asked the same.
    const oneL = luma(held[0]), flatL = luma(shipped);
    let black = 0, lit = 0;
    for (let i = 0; i < oneL.length; i++) if (oneL[i] < 16) { black++; if (flatL[i] > 40) lit++; }
    const base = { hashes, spreads, shippedHash: hash(shipped), black: black / oneL.length, through: lit / Math.max(1, black) };
    return base;
  };
  /*
    The law's pictures. Handed back as the bytes they are (base64): a picture
    a layer a finish as arrays of numbers is over eleven million values, more
    than the page can return in one answer.
  */
  const b64 = (bytes) => { let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t); };
  const readLaw = async (lm) => {
    const stopped = (n) => ({ ...s, lightModel: lm, saturationBoost: (s.saturationBoost ?? 1.35) + 100 * n });
    const sl = { ...s, lightModel: lm }, su = stopped(1), sr = stopped(2);
    // The two "shipped" ones are this build at its first stop, which multiplies the light by one: the shipped exposure, not a second build.
    const pictures = {
      shippedOne: await px({ ...sl, layerCount: 1 }, plain), shippedFlat: await px({ ...sl, backDepth: 0 }, back),
      first: await px({ ...su, layerCount: 1 }, plain),
      flat: await px({ ...su, backDepth: 0 }, back), deep: await px({ ...su }, back),
      deeper: await px({ ...su, backDepth: Math.min(1, su.backDepth * 1.6) }, back),
      // F's own four, a stop further down: the plate racked and not, then its front and its flat pair in focus with the caustic held at the racked plane.
      unracked: await px({ ...sr }, back), racked: await px({ ...sr, projFocusA: RACK_KNOB }, back),
    };
    const rack = globalThis.__rackSeen;
    // The plane is taken from the plate, so it is held to the law here: racked down by the depth and nothing else, or a wrong rack would be copied into the model.
    if (!(Math.abs(rack + dz) < 1e-6)) throw new Error(`backfoam: the racked picture traced its caustic at a rack of ${rack}, not ${-dz}`);
    globalThis.__rackHeld = rack;
    try {
      pictures.rackedOne = await px({ ...sr, layerCount: 1 }, plain);
      pictures.rackedFlat = await px({ ...sr, backDepth: 0 }, back);
    } finally { globalThis.__rackHeld = undefined; }
    // The front again, after everything else: the same as the first to the byte says the plate stood still, and that the held rack was let go.
    pictures.one = await px({ ...su, layerCount: 1 }, plain);
    const out = {};
    for (const [k, p] of Object.entries(pictures)) out[k] = b64(p);
    // The front's own surface, as the Physical finish built it: a header, then four words a cell. Classic builds none and bends nothing.
    if (lm === 1) {
      await lab.render(SIZE, { ...sl, layerCount: 1 }, { ...plain, keepPlate: true });
      const surf = await lab.plateSurface();
      if (!surf) throw new Error('backfoam: the Physical finish built no plate surface');
      const words = Uint32Array.from(surf.slice(0, 4 * (1 + N * N)));
      out.surf = b64(new Uint8Array(words.buffer));
    }
    return out;
  };
  if (law) return { light0: await readLaw(0), light1: await readLaw(1) };
  return { light0: await readLight(0), light1: await readLight(1) };
};

const draw = async (law, opts) => {
  const { page, close } = await openLab(opts);
  try { return await page.evaluate(scene, { N, SIZE, RACK_KNOB, dz, law }); } finally { await close(); }
};
const out = PART === 'law' ? null : await draw(false);
const before = PART === 'law' ? null : await draw(false, { plugins: [BEFORE], tag: 'before-backfoam' });
const under = PART === 'plate' ? null : await draw(true, { plugins: [UNDER_LAMP], tag: 'under-backfoam' });

const backPairs = out ? [['Light 0', out.light0, before.light0], ['Light 1', out.light1, before.light1]] : [];
for (const [tag, out, before] of backPairs) {
  check(`[${tag}] nothing else moves, to the byte: Foam Light on one plate, two plates under the bulb, two projectors with B soft (each a picture, luma spread over 10)`,
    out.hashes.every((h, i) => h === before.hashes[i]) && out.spreads.every((d) => d > 10) && before.spreads.every((d) => d > 10),
    `${out.hashes.join(', ')} against ${before.hashes.join(', ')}; spreads ${out.spreads.map((d) => d.toFixed(0)).join(', ')}`);
  check(`[${tag}] and the control is the plate without the change: Foam Light as it ships differs between them`, out.shippedHash !== before.shippedHash,
    `${out.shippedHash} against ${before.shippedHash}`);

  // D: through the black cells, and not in the control, where two clear plates under the ring are two filters on one beam and the cells stay black.
  check(`[${tag}] the back foam glows through the black cells: at least ${THROUGH * 100}% of one plate's near-black lit, under 5% in the control`,
    out.black > 0.2 && out.through >= THROUGH && before.through < 0.05,
    `${(100 * out.black).toFixed(1)}% of the frame near black on one plate, ${(100 * out.through).toFixed(1)}% of it lit with the back laid (control ${(100 * before.through).toFixed(1)}%)`);
}

// E, F: the lens's law, worked on the CPU from the pictures the plate drew.
const W = SIZE;
const boxAlong = (src, h, axis) => {
  // A uniform box of half-width h pixels (the lamp's bar), sampled finely with linear taps, wrapping at the frame's edge (the edges are left out below).
  const n = Math.max(2, Math.ceil(h) + 1) * 4, dst = new Float32Array(src.length);
  for (let t = 0; t < n; t++) {
    const o = -h + (2 * h * t) / (n - 1), i0 = Math.floor(o), f = o - i0;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const at = (d) => { const xx = axis ? x : (x + d + W) % W, yy = axis ? (y + d + W) % W : y; return (yy * W + xx) * 3; };
      const a = at(i0), b = at(i0 + 1), q = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) dst[q + c] += src[a + c] * (1 - f) + src[b + c] * f;
    }
  }
  for (let i = 0; i < dst.length; i++) dst[i] /= n;
  return dst;
};
const box = (src, hx, hy) => boxAlong(boxAlong(src, hx, 0), hy, 1);
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const rel = (a, b) => { let e = 0, n = 0; const m = 20; for (let y = m; y < W - m; y++) for (let x = m; x < W - m; x++) for (let c = 0; c < 3; c++) { const q = (y * W + x) * 3 + c; e += (a[q] - b[q]) ** 2; n += b[q] ** 2; } return Math.sqrt(e / n); };
const grad = (a) => { let g = 0; for (let y = 0; y < W; y++) for (let x = 0; x + 1 < W; x++) for (let c = 0; c < 3; c++) g += Math.abs(a[(y * W + x + 1) * 3 + c] - a[(y * W + x) * 3 + c]); return g / (W * W * 3); };
/*
  The front as a lens. Under the Physical finish the plate's two layers are
  seen through the front's own liquid: dyed water under oil, each with a
  surface that slopes at every cell wall and, since 2026-12-22, a gentle dish
  over the whole plate. A ray from the projector's lens comes straight down,
  bends into the liquid, bends again from oil to water, leaves through the
  flat glass, and has moved sideways by its slope times the depth when it
  meets the back. So the back it finds is not the one straight below, by up to
  33 px of this picture near the frame's edge; and as each colour has its own
  refractive index, red, green and blue find slightly different places.

  The model here left that out, and under Light 1 the law read 0.138 (E), the
  best box missed by 0.206 rms and the racked picture by 0.304 while the lens
  was right (2026-12-25): with the back traced through the front first they
  read 0.036, 0.035 and 0.064. Classic sees the plate straight down and is
  left alone; tracing it there would be as wrong as leaving it out here.

  It is worked from the surface the plate built (its slopes and oil depth,
  read back from the lab) but not from the plate's own bending: Snell's law
  from the measured indices of water and of a light mineral oil at the red,
  green and blue lines, written here and shared with nothing in src, so a
  lens drawn wrong there still misses this one.
*/
const DISH_M = 0.2, N_WATER = [1.3315, 1.333, 1.3365], N_OIL = [1.4675, 1.47, 1.4765];
const half = (q) => { const e = (q >> 10) & 31, f = q & 1023, s = q & 0x8000 ? -1 : 1; return e === 0 ? s * f * 2 ** -24 : s * (1 + f / 1024) * 2 ** (e - 15); };
/** A ray going the way d, through a surface whose normal faces it, from one index to another (eta, their ratio); null when it is all reflected. */
const refract = (d, nx, ny, nz, eta) => {
  const c = -(d[0] * nx + d[1] * ny + d[2] * nz), k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null;
  const g = eta * c - Math.sqrt(k);
  return [eta * d[0] + g * nx, eta * d[1] + g * ny, eta * d[2] + g * nz];
};
/** The back's light `src` as it is met through the front `surf`, the back lying z metres below. */
const throughFront = (src, surf, z) => {
  const sx = new Float32Array(N * N), sy = new Float32Array(N * N), oilAt = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { const k = (1 + i) * 4; sx[i] = half(surf[k] & 65535); sy[i] = half(surf[k] >>> 16); oilAt[i] = half(surf[k + 3] >>> 16); }
  const clamp = (v, top) => Math.max(0, Math.min(top, v));
  const at = (a, x, y) => a[clamp(y, N - 1) * N + clamp(x, N - 1)];
  const cell = DISH_M / N, dst = new Float32Array(src.length);
  // The picture shows the middle two thirds of the dish (uvToFluid), so the dish is 1.5 pictures wide; its rows run up where the picture's run down.
  const pxPerM = (W * 1.5) / DISH_M;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const gx = (((x + 0.5) / W - 0.5) / 1.5 + 0.5) * N - 0.5, gy = N - 1 - ((((y + 0.5) / W - 0.5) / 1.5 + 0.5) * N - 0.5);
    const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
    const bi = (a) => (at(a, i, j) * (1 - fx) + at(a, i + 1, j) * fx) * (1 - fy) + (at(a, i, j + 1) * (1 - fx) + at(a, i + 1, j + 1) * fx) * fy;
    const a00 = at(oilAt, i, j), a10 = at(oilAt, i + 1, j), a01 = at(oilAt, i, j + 1), a11 = at(oilAt, i + 1, j + 1);
    // The top's slope is the liquid's; the oil's underside, where it meets the water, is that less the slope of the oil's own depth.
    const tx = bi(sx), ty = bi(sy), oil = bi(oilAt) > 1e-7;
    const ux = tx - ((a10 - a00) * (1 - fy) + (a11 - a01) * fy) / cell, uy = ty - ((a01 - a00) * (1 - fx) + (a11 - a10) * fx) / cell;
    const l = Math.hypot(tx, ty, 1), m = Math.hypot(ux, uy, 1);
    for (let c = 0; c < 3; c++) {
      let d = refract([0, 0, -1], -tx / l, -ty / l, 1 / l, 1 / (oil ? N_OIL[c] : N_WATER[c]));
      if (d && oil) d = refract(d, -ux / m, -uy / m, 1 / m, N_OIL[c] / N_WATER[c]);
      if (d) d = refract(d, 0, 0, 1, N_WATER[c]);
      const X = Math.max(0, Math.min(W - 1.001, x + (d ? (d[0] / -d[2]) * z * pxPerM : 0))), Y = Math.max(0, Math.min(W - 1.001, y - (d ? (d[1] / -d[2]) * z * pxPerM : 0)));
      const X0 = Math.floor(X), Y0 = Math.floor(Y), u = X - X0, v = Y - Y0, s = (xx, yy) => src[(yy * W + xx) * 3 + c];
      dst[(y * W + x) * 3 + c] = (s(X0, Y0) * (1 - u) + s(X0 + 1, Y0) * u) * (1 - v) + (s(X0, Y0 + 1) * (1 - u) + s(X0 + 1, Y0 + 1) * u) * v;
    }
  }
  return dst;
};
const bytes = (t) => new Uint8Array(Buffer.from(t, 'base64'));
const lumOf = (p) => { const l = new Float32Array(W * W); for (let i = 0; i < l.length; i++) l[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2]; return l; };
const linOf = (p) => { const l = new Float32Array(W * W * 3); for (let i = 0, j = 0; i < p.length; i += 4) for (let c = 0; c < 3; c++) l[j++] = Math.pow(p[i + c] / 255, 2.2); return l; };
/** How many of a picture's channels are at white: 250 of 255 or over. */
const whites = (p) => { let n = 0; for (let i = 0; i < p.length; i++) if ((i & 3) !== 3 && p[i] >= 250) n++; return n; };
/*
  A stopped-down pixel put back to full light and through the Physical
  finish's film curve, which rolls the lights over from half white. Classic's
  finish is straight up to white, so its under picture follows the shipped one
  as a line; the Physical one bends, and a straight line through a bend read
  0.9786 of a plate that was the same to the byte (2026-12-25). Through the
  finish the shipped picture went through it reads 0.9999.
*/
const refinish = (p, i) => { const c = L.toneCurve([0, 1, 2].map((k) => (p[i + k] / 255 / UNDER) ** 2.2), L.toneKnee(1)).map((v) => 255 * Math.min(1, v) ** (1 / 2.2)); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
const lawPairs = under ? [['Light 0', under.light0], ['Light 1', under.light1]] : [];
for (const [tag, coded] of lawPairs) {
  const pic = Object.fromEntries(Object.entries(coded).map(([k, t]) => [k, bytes(t)]));
  const surf = coded.surf ? new Uint32Array(pic.surf.buffer) : null;
  const shippedOneLum = lumOf(pic.shippedOne), shippedClip = whites(pic.shippedFlat) / (W * W * 3);
  // The premise first: no picture the law reads holds a channel at white (250 of 255 or over), or the sums below are read against a clipped wall again.
  // Its control is the same flat picture as it ships, drawn by the same page with the light not stopped down, which must clip (a hundredth of its channels or more: 14.9% at Light 0 and 1.8% at Light 1 on 2026-12-25): without it this line
  // could not tell "stopped down and nothing white" from "the swap did nothing and this scene never clipped". The final pixels are read after the
  // focus pass has boxed the back, so light that clipped before the box could average under 250 in deep, deeper, unracked and racked; flat and
  // rackedFlat (Back Depth 0, nothing boxed) carry the same light before the box and show Classic's clamp as 255, so they are what prove the
  // pre-blur light is under white: keep them in the set.
  const clipped = ['one', 'flat', 'deep', 'deeper', 'unracked', 'racked', 'rackedOne', 'rackedFlat'].map((k) => [k, whites(pic[k])]);
  check(`[${tag}] the law's pictures are under white: the light at ${UNDER} of the shipped (${RACKED_UNDER} for the racked set), no channel at 250 or over, where the flat picture as it ships clips a hundredth or more`,
    shippedClip >= 0.01 && clipped.every(([, f]) => f === 0),
    `as it ships flat ${(100 * shippedClip).toFixed(1)}%; channels at white under it: ${clipped.map(([k, c]) => `${k} ${c}`).join(', ')}`);
  // E's fit takes its black cells from the shipped picture and lays them on the stopped-down ones, so the under picture must be the shipped one
  // stopped down, not a dim speck, and the plate must not have moved between the page's first picture of it and its last. Asked here: the front's
  // stopped-down picture before all the others equals the one after them to the byte, and where the shipped front is mid-grey (40 to 200, nothing clipped, nothing in the
  // noise) the under one, through the finish the shipped one went through, follows it, correlation 0.98 or more, while as drawn it sits at a ratio
  // well under one and well over nothing.
  const uo = lumOf(pic.first);
  const same = pic.first.every((v, i) => v === pic.one[i]);
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; const ratios = [];
  for (let i = 0; i < uo.length; i++) { const x = shippedOneLum[i]; if (x < 40 || x > 200) continue; const y = surf ? refinish(pic.first, 4 * i) : uo[i]; n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; ratios.push(uo[i] / x); }
  const corr = (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  ratios.sort((a, b) => a - b); const mid = ratios[ratios.length >> 1];
  check(`[${tag}] the under pictures are the shipped plate stopped down: the same front to the byte twice, and mid-grey following the shipped at a ratio between 0.2 and 0.9`,
    same && n > 0.05 * uo.length && corr >= 0.98 && mid > 0.2 && mid < 0.9,
    `repeat ${same ? 'equal' : 'differs'}; ${(100 * n / uo.length).toFixed(1)}% mid-grey, correlation ${corr.toFixed(4)}, median ratio ${mid?.toFixed(3)}`);
  const one = linOf(pic.one), flat = linOf(pic.flat), deep = linOf(pic.deep), deeper = linOf(pic.deeper);
  // The back's light alone, and met through the front's liquid where the finish draws it bent.
  const straight = add(flat, one, -1), backLight = surf ? throughFront(straight, surf, dz) : straight;
  const b = new Float32Array(4); L.backBoxPx(b, 0, DEPTH, SIZE, 1);
  const lawAt = (k) => rel(add(one, box(backLight, k * b[2], k * b[3])), deep);
  const law = lawAt(1), sharp = rel(flat, deep), all = rel(box(flat, b[2], b[3]), deep);
  const g0 = grad(backLight), g1 = grad(add(deep, one, -1)), g2 = grad(add(deeper, one, -1));
  check(`[${tag}] the depth is the lens's law: the sharp front plus the back boxed by the lamp's bar, within ${LAW} of either shortcut's error, softer deeper`,
    law <= LAW * Math.min(sharp, all) && g0 > g1 && g1 > g2,
    `box ${b[2].toFixed(2)} × ${b[3].toFixed(2)} px: law ${law.toFixed(3)}, back sharp ${sharp.toFixed(3)}, wall blurred ${all.toFixed(3)}${surf ? ` (its rays not bent, ${rel(add(one, box(straight, b[2], b[3])), deep).toFixed(3)})` : ''}; the back's edges ${g0.toFixed(4)} → ${g1.toFixed(4)} → ${g2.toFixed(4)}`);
  /*
    And the box is the law's size, not just a blur: the box that fits best,
    swept over k times backBoxPx's, lies within KFIT of 1, so a pupil or a
    scale out by a quarter (both the shader and this model read backBoxPx)
    moves it out. Fitted where the back is seen alone: inside the front's
    black cells, ERODE pixels in from any front border. Over the whole frame
    the best fit leaned to 0.7, because there the front's light on the
    two-plate wall is the front times the back's filter, not the one-plate
    picture, and that sharp residual favours a smaller box; inside the black
    cells the front adds nothing and the fit lands on the law (k 1.0, 3%
    rms, in the first runs at 30 and 60 mm).
  */
  // The black cells of Foam Light as it ships, not of the dimmed picture, where a faint border would read as black.
  const oneL = shippedOneLum;
  let cellMask = oneL.map((v) => (v < 16 ? 1 : 0));
  for (let e = 0; e < ERODE; e++) {
    const m = cellMask;
    cellMask = m.map((v, q) => { const x = q % W, y = (q / W) | 0; return v && x > 0 && y > 0 && x < W - 1 && y < W - 1 && m[q - 1] && m[q + 1] && m[q - W] && m[q + W] ? 1 : 0; });
  }
  const inCells = (a, b2) => { let e = 0, n = 0; for (let q = 0; q < W * W; q++) { const x = q % W, y = (q / W) | 0; if (!cellMask[q] || x < 20 || y < 20 || x >= W - 20 || y >= W - 20) continue; for (let c = 0; c < 3; c++) { e += (a[q * 3 + c] - b2[q * 3 + c]) ** 2; n += b2[q * 3 + c] ** 2; } } return Math.sqrt(e / n); };
  const cellShare = cellMask.reduce((t, v) => t + v, 0) / (W * W);
  const cellLawAt = (k) => inCells(add(one, box(backLight, k * b[2], k * b[3])), deep);
  const ks = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2], es = ks.map(cellLawAt);
  let i = es.indexOf(Math.min(...es)), kBest = ks[i];
  if (i > 0 && i < ks.length - 1) {
    // A parabola through the least and its neighbours, in log k.
    const [x0, x1, x2] = [ks[i - 1], ks[i], ks[i + 1]].map(Math.log), [y0, y1, y2] = [es[i - 1], es[i], es[i + 1]];
    const d = (x0 - x1) * (x0 - x2) * (x1 - x2), A = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / d, B = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / d;
    if (A > 0) kBest = Math.exp(-B / (2 * A));
  }
  check(`[${tag}] the box is the law's size: inside the front's black cells the best fit within ${KFIT[0]} to ${KFIT[1]} of backBoxPx's, at most ${FIT_RMS} rms`,
    cellShare > 0.1 && kBest >= KFIT[0] && kBest <= KFIT[1] && Math.min(...es) <= FIT_RMS,
    `${(100 * cellShare).toFixed(1)}% of the frame inside the cells; best k ${kBest.toFixed(2)}; error at k ${ks.map((k, j) => `${k} ${es[j].toFixed(3)}`).join(', ')}`);
  // F, all in its own exposure: the front as the racked head meets it, boxed by the head's bar, and the back sharp.
  const [unrackedPic, racked, rackedOne, rackedFlat] = ['unracked', 'racked', 'rackedOne', 'rackedFlat'].map((k) => linOf(pic[k]));
  const rackedStraight = add(rackedFlat, rackedOne, -1), rackedBack = surf ? throughFront(rackedStraight, surf, dz) : rackedStraight;
  const a = new Float32Array(4); L.focusBoxPx(a, { projFocusA: RACK_KNOB }, false, SIZE, 1);
  const front = box(rackedOne, a[0], a[1]);
  const swapLaw = rel(add(front, rackedBack), racked), unracked = rel(unrackedPic, racked), bothSoft = rel(add(front, box(rackedBack, b[2], b[3])), racked);
  check(`[${tag}] Focus A racked Down by the depth swaps them: the front boxed and the back sharp, within ${LAW} of the unracked picture's error and of both layers soft`,
    swapLaw <= LAW * Math.min(unracked, bothSoft), `Focus A ${RACK_KNOB.toFixed(2)}: law ${swapLaw.toFixed(3)}, unracked ${unracked.toFixed(3)}, both soft ${bothSoft.toFixed(3)}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
