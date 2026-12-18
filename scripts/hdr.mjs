#!/usr/bin/env node
/**
 * The Physical light path: unclipped light to one filmic finish (PLAN 52-2).
 *
 *   npm run hdr      (the lab's adapter: any that computes, a cloud session too; about two minutes)
 *
 * What was reported (the owner, 2026-11-28): the looks read as "cartoon
 * versus photograph". Under every look the audit found one cause: the picture
 * is held in display values and the display pass ends in a clamp, so light
 * brighter than the lamp's white (a glint, a caustic's focus, a saturated
 * colour pushed by the grade) is a flat patch of the canvas's brightest value
 * with a hard edge, and the camera's bloom, the film stock's shoulder and the
 * finish never see more than 1. With Light above 0 (settings.lightModel, a
 * dial; the lines below are at 1 unless they say otherwise) the passes hand
 * each other unclipped light in half floats and the finish alone turns it
 * into a picture (src/gpu/wgsl/physicalLight.ts).
 *
 * Asked here, first of the functions themselves, run in a compute shader on
 * the adapter (so the numbers are the GPU's, not a JS copy of them):
 *
 *   1. on Classic the path's functions are nothing at all: the picture is
 *      handed on bit for bit and the finish shows it bit for bit, so a look
 *      at Light 0 is drawn by the arithmetic it was drawn by before
 *   2. on Physical, under the knee the light shown is the light, bit for bit
 *   3. the shader's curve is the CPU twin's, over colours up to sixteen lamps
 *   4. the shoulder: no corner at the knee, never falls as the light rises,
 *      never passes the screen's white, and meets it at TONE_WHITE lamps
 *   5. a colour at or under the lamp keeps its hue and its saturation
 *      exactly (a dye is the lamp filtered, and a curve must not wash a
 *      light show out); past the lamp it keeps its hue and goes steadily to
 *      white, where a clamp turns a hot orange yellow
 *   6. the brightest channel shown is the shoulder of the brightest channel,
 *      whatever the colour: one exposure for every dye
 *  6c. the finish's dither is drawn from an integer hash that is the same
 *      number in any shader program as on the CPU, bit for bit, and is
 *      still a triangle a level wide (two programs that finish one picture
 *      must dither it the same, which line 9 then holds to a level)
 *  6b. Light is a dial that places the knee: along it the shader is the
 *      twin, light under the knee is untouched, the lamp's white is shown
 *      lower the further it goes (to 224 at 1), and the finish after a film
 *      stock only encodes
 *
 * and then of the real plate and the passes after it, drawn by the lab:
 *
 *   7. where Classic's picture is under the knee, Physical draws the same
 *      picture within a level of 255: the body of a look does not move
 *   8. where the plate is brighter than the lamp, Classic's pixels are one
 *      flat value and Physical's are not: a highlight has a shape
 *   9. handed through the chain's half floats (no camera, no stock) the
 *      finish lays the picture the plate's own finish lays, within a level:
 *      the hand-off loses nothing
 *  10. through the camera, a highlight brighter than the lamp spreads more
 *      bloom than the lamp's white does (it spread the same from Classic's
 *      clamped 8-bit scene), and the camera's picture is not cut at white
 *  11. through the film stock, the same highlight rides the stock's shoulder
 *      instead of arriving at it already cut
 *  12. the shaders on the path are wired to it (a read of the source: the
 *      display ends in pictureOut(sceneOf(...)), and the lens, focus, camera,
 *      stock and finish read light with lightIn or physicalOn), and the
 *      painter and the lab make the path's two decisions (the camera asks
 *      for the chain; the scene is then half floats) with one piece of code
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { plateSource } from './plateSource.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f3 = (v) => v.toFixed(3);
const f32 = (v) => Math.fround(v);
/** Hue in degrees, on the opponent axes; null for a grey. */
const hue = (c) => {
  const a = c[0] - 0.5 * (c[1] + c[2]), b = (Math.sqrt(3) / 2) * (c[1] - c[2]);
  return Math.hypot(a, b) < 1e-4 ? null : (Math.atan2(b, a) * 180) / Math.PI;
};
const turn = (h0, h1) => (h0 === null || h1 === null ? 0 : Math.abs(((h1 - h0 + 540) % 360) - 180));

// Seeded, so the cases are the same every run.
let seed = 52002;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const { page, close } = await openLab({ entry: 'scripts/hdr-entry.ts' });
try {
  const K = await page.evaluate(() => window.toneFns.constants);
  const run = (cases, model) => page.evaluate(([c, m]) => window.toneFns.run(c, m), [cases, model]);

  // ── 1. Classic is untouched ──────────────────────────────────────────
  {
    const cols = Array.from({ length: 32 }, () => [rnd() * 1.4 - 0.1, rnd() * 1.4 - 0.1, rnd() * 1.4 - 0.1]);
    const shown = await run(cols.map((c) => [...c, 1]), 0);
    const scene = await run(cols.map((c) => [...c, 3]), 0);
    let bad = 0;
    cols.forEach((c, i) => { for (let k = 0; k < 3; k++) { if (shown[i][k] !== f32(c[k])) bad++; if (scene[i][k] !== f32(c[k])) bad++; } });
    check('on Classic the picture is handed on and shown bit for bit: Light 0 is the arithmetic it was', bad === 0, `${bad} of ${cols.length * 6} values moved`);
  }

  // ── 2. Under the knee ────────────────────────────────────────────────
  {
    const cols = Array.from({ length: 64 }, () => [rnd() * K.TONE_KNEE, rnd() * K.TONE_KNEE, rnd() * K.TONE_KNEE]);
    const got = await run(cols.map((c) => [...c, 0]), 1);
    let bad = 0;
    cols.forEach((c, i) => { for (let k = 0; k < 3; k++) if (got[i][k] !== f32(c[k])) bad++; });
    check(`on Physical, light under the knee (${K.TONE_KNEE} of the lamp) is shown as it is, bit for bit`, bad === 0, `${bad} of ${cols.length * 3} channels moved`);
  }

  // ── 3. The twin ──────────────────────────────────────────────────────
  {
    const cols = Array.from({ length: 96 }, (_, i) => { const top = i < 48 ? 2 : 16; return [rnd() * top, rnd() * top, rnd() * top]; });
    const got = await run(cols.map((c) => [...c, 0]), 1);
    const want = await page.evaluate((c) => window.toneFns.twin(c), cols);
    let worst = 0;
    got.forEach((g, i) => g.forEach((v, k) => { worst = Math.max(worst, Math.abs(v - want[i][k])); }));
    check("the shader's curve is the CPU twin's, over colours up to sixteen lamps", worst < 2e-4, `the largest gap ${worst.toExponential(1)}`);
  }

  // ── 4. The shoulder ──────────────────────────────────────────────────
  {
    const n = 400;
    const xs = Array.from({ length: n }, (_, i) => (i / (n - 1)) * K.TONE_WHITE * 1.5);
    const got = (await run(xs.map((x) => [x, x, x, 0]), 1)).map((g) => g[0]);
    let falls = 0, top = 0;
    for (let i = 1; i < n; i++) { if (got[i] < got[i - 1] - 1e-6) falls++; top = Math.max(top, got[i]); }
    const e = 1e-3;
    const [lo, hi, lamp, white] = (await run([[K.TONE_KNEE - e, K.TONE_KNEE - e, K.TONE_KNEE - e, 0], [K.TONE_KNEE + e, K.TONE_KNEE + e, K.TONE_KNEE + e, 0], [1, 1, 1, 0], [K.TONE_WHITE, K.TONE_WHITE, K.TONE_WHITE, 0]], 1)).map((g) => g[0]);
    const slope = (hi - lo) / (2 * e);
    check('the shoulder has no corner at the knee, never falls, never passes white, and meets it at TONE_WHITE lamps',
      Math.abs(slope - 1) < 0.02 && falls === 0 && top <= 1 + 1e-6 && white > 0.999 && lamp > K.TONE_KNEE && lamp < 1,
      `slope across the knee ${f3(slope)}, ${falls} falls in ${n}, the most ${f3(top)}; the lamp's white is shown at ${f3(lamp)} (${Math.round(255 * lamp ** (1 / 2.2))} of 255), ${K.TONE_WHITE} lamps at ${f3(white)}`);
  }

  // ── 5. Hue and saturation ────────────────────────────────────────────
  {
    const sat = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(...c, 1e-6);
    // Dyes: the lamp filtered, the brightest channel from the knee up to the lamp.
    const dyes = Array.from({ length: 48 }, () => { const c = [rnd(), rnd(), rnd()]; const m = Math.max(...c), to = K.TONE_KNEE + rnd() * (1 - K.TONE_KNEE); return c.map((v) => (v / m) * to); });
    const shown = await run(dyes.map((c) => [...c, 0]), 1);
    let dyeTurn = 0, dyeSat = 0;
    shown.forEach((g, i) => { dyeTurn = Math.max(dyeTurn, turn(hue(dyes[i]), hue(g))); dyeSat = Math.max(dyeSat, Math.abs(sat(g) - sat(dyes[i]))); });
    const orange = [1, 0.5, 0.1];
    const gains = [1, 1.5, 2, 3, 4, 6, 8, 64];
    const got = await run(gains.map((g) => [...orange.map((v) => v * g), 0]), 1);
    const h0 = hue(orange);
    const turns = got.map((c) => turn(h0, hue(c)));
    const sats = got.map(sat);
    let satRises = 0;
    for (let i = 1; i < sats.length; i++) if (sats[i] > sats[i - 1] + 1e-4) satRises++;
    const clipTurn = turn(h0, hue(orange.map((v) => Math.min(1, v * 4))));
    const last = got[got.length - 1];
    check('a dye at or under the lamp keeps its hue and saturation; past the lamp a colour keeps its hue and goes to white, where a clamp turns orange yellow',
      dyeTurn < 0.05 && dyeSat < 1e-4 && Math.abs(sats[0] - sat(orange)) < 1e-4 && Math.max(...turns) < 0.5 && satRises === 0 && sats[2] < sats[0] - 0.02 && Math.min(...last) > 0.995 && clipTurn > 10,
      `48 dyes: hue ${dyeTurn.toFixed(3)}°, saturation ${dyeSat.toExponential(1)} off at most; an orange from 1 to 64 lamps turns ${Math.max(...turns).toFixed(2)}° at most (a clamp at 4 lamps: ${clipTurn.toFixed(1)}°), saturation ${sats.map((v) => v.toFixed(2)).join(' ')}`);
  }

  // ── 6. One exposure ──────────────────────────────────────────────────
  {
    const cols = Array.from({ length: 48 }, () => { const g = 0.3 + rnd() * 6; return [rnd() * g, rnd() * g, rnd() * g]; });
    const got = await run(cols.map((c) => [...c, 0]), 1);
    const want = await page.evaluate((ms) => window.toneFns.shoulder(ms), cols.map((c) => Math.max(...c)));
    let worst = 0;
    got.forEach((g, i) => { worst = Math.max(worst, Math.abs(Math.max(...g) - (Math.max(...cols[i]) <= K.TONE_KNEE ? Math.max(...cols[i]) : want[i]))); });
    check('the brightest channel shown is the shoulder of the brightest channel, whatever the colour', worst < 5e-4, `the largest gap ${worst.toExponential(1)} over ${cols.length} colours`);
  }

  // ── 6b. The dial ─────────────────────────────────────────────────────
  /*
    Light is a dial, not a switch (the first look drawn both ways was mostly
    bare lamp, with nothing brighter, and at full it only went 31 levels
    grey). What the dial is promised to do, at five places on it: the curve
    on the adapter is the twin's with the knee the dial asks for; light
    under that knee comes back bit for bit, so the body of a look is one
    picture at every setting; the lamp's white is shown lower the further
    the dial goes, from within three levels of the screen's top at 0.05 to
    the 224 of line 4 at 1; and eight lamps still meet white. Last, the
    finish after a film stock is told the dial negative, which must only
    encode: the curve was the stock's, and a second one is the double
    shoulder that capped the stock's whites at 224 when this was written.
  */
  {
    const dial = [0.05, 0.25, 0.5, 0.75, 1];
    const cols = Array.from({ length: 48 }, (_, i) => { const top = i < 24 ? 2 : 16; return [rnd() * top, rnd() * top, rnd() * top]; });
    let worst = 0, moved = 0, whiteLow = 1;
    const lamps = [];
    for (const light of dial) {
      const knee = await page.evaluate((l) => window.toneFns.knee(l), light);
      const got = await run(cols.map((c) => [...c, 0]), light);
      const want = await page.evaluate(([c, l]) => window.toneFns.twin(c, l), [cols, light]);
      got.forEach((g, i) => g.forEach((v, k) => { worst = Math.max(worst, Math.abs(v - want[i][k])); }));
      const body = Array.from({ length: 32 }, () => [rnd() * knee, rnd() * knee, rnd() * knee]);
      const kept = await run(body.map((c) => [...c, 0]), light);
      body.forEach((c, i) => { for (let k = 0; k < 3; k++) if (kept[i][k] !== f32(c[k])) moved++; });
      const [lamp, white] = (await run([[1, 1, 1, 0], [K.TONE_WHITE, K.TONE_WHITE, K.TONE_WHITE, 0]], light)).map((g) => g[0]);
      lamps.push(Math.round(255 * lamp ** (1 / 2.2)));
      whiteLow = Math.min(whiteLow, white);
    }
    let rises = 0;
    for (let i = 1; i < lamps.length; i++) if (lamps[i] >= lamps[i - 1]) rises++;
    const toned = cols.slice(0, 24).map((c) => c.map((v) => Math.min(1, v)));
    const after = await run(toned.map((c) => [...c, 1]), -0.5);
    let encodeGap = 0;
    after.forEach((g, i) => g.forEach((v, k) => { encodeGap = Math.max(encodeGap, Math.abs(v - toned[i][k] ** (1 / 2.2))); }));
    check('the Light dial places the knee: the twin holds along it, light under the knee is untouched, the lamp\'s white sits lower the further it goes, and after a film stock the finish only encodes',
      worst < 2e-4 && moved === 0 && rises === 0 && lamps[0] >= 252 && lamps[0] < 255 && lamps[lamps.length - 1] === Math.round(255 * 0.75 ** (1 / 2.2)) && whiteLow > 0.999 && encodeGap < 2e-4,
      `Light ${dial.join(', ')}: the lamp's white at ${lamps.join(', ')} of 255; the largest gap from the twin ${worst.toExponential(1)}; ${moved} of ${dial.length * 96} channels under the knee moved; ${K.TONE_WHITE} lamps at ${f3(whiteLow)} at least; told the curve is taken, the finish is ${encodeGap.toExponential(1)} from the bare encode`);
  }

  // ── 6c. The dither ───────────────────────────────────────────────────
  /*
    The finish's dither is drawn from a hash of the pixel, and the same
    picture finished by two shader programs has to be dithered the same
    (line 9 holds two such pictures to a level). In floats it was not: on
    the owner's Mac the lens pass's program and the post chain's drew
    different dither at a quarter of the channels, because a compiler may
    fuse the hash's first multiply into its fract in one program and not in
    another (wgsl/ditherHash.ts has the measurements). The hash is in
    integers now, where there is nothing to round. Asked here of a third
    program, this compute shader: over a field of pixels, near the corner
    and far out where a float hash was worst, both of ditherOut's hashes are
    the CPU twin's numbers bit for bit. And that it is still a dither: the
    two summed less one have no mean and a triangle's spread (a variance of
    a sixth), so the noise is a level wide either way as it was.
  */
  {
    const pixels = [];
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) pixels.push([x, y]);
    for (let k = 0; k < 2048; k++) pixels.push([Math.floor(rnd() * 8192), Math.floor(rnd() * 8192)]);
    const got = await run(pixels.map(([x, y]) => [x + 0.5, y + 0.5, 0, 4]), 0);
    const want = await page.evaluate((p) => window.toneFns.dither(p), pixels);
    let off = 0, sum = 0, sq = 0;
    got.forEach((g, i) => {
      if (g[0] !== want[i][0] || g[1] !== want[i][1]) off++;
      const d = g[0] + g[1] - 1; sum += d; sq += d * d;
    });
    const mean = sum / pixels.length, variance = sq / pixels.length - mean * mean;
    check("the dither's hash is the same number in a third shader program as on the CPU, bit for bit, and still a triangle a level wide",
      off === 0 && Math.abs(mean) < 0.02 && Math.abs(variance - 1 / 6) < 0.012,
      `${off} of ${pixels.length} pixels off the twin, out to column and row 8191; the dither's mean ${mean.toFixed(4)} of a level, its variance ${variance.toFixed(4)} (a triangle's is 0.1667)`);
  }

  // ── The plate ────────────────────────────────────────────────────────
  /*
    One plate for lines 7 to 11: three dyes at different depths with bare
    glass round them, stirred so the dye has relief, on a lamp ground. Its
    light past the lamp comes two ways, both drawn by the lab's software
    adapter in seconds. The side lamp's (PLAN 47d-1) is reflected off the
    walls of that relief by Fresnel in the lens pass, after the display; the
    thin film's sheen is laid by the display itself, before its grade. The
    difference matters to what Classic does with each. The display's own
    light is cut by its grade's clamp whatever follows. The lens pass's is
    added after that clamp, so it is cut only where it is written to 8 bits:
    on the canvas, and in the camera's scene, but not in the post chain's
    half floats, where Classic's film stock has always been handed it whole.
    So the camera is asked about the side lamp (line 10) and the film stock
    about the thin film (line 11): each about a highlight Classic really cut
    on its way there.
  */
  const S = 160;
  const shots = await page.evaluate(async (S) => {
    await lab.create(128);
    lab.dyeDisc(0.5, 0.5, 0.32, [0.9, 0.25, 0.1], 0.9);
    lab.dyeDisc(0.38, 0.42, 0.16, [0.1, 0.35, 0.9], 1.4);
    lab.dyeDisc(0.62, 0.6, 0.12, [0.95, 0.8, 0.1], 0.6);
    lab.vel(0.5, 0.5, 0.25, [3, 1.5, 0, 0]);
    lab.flush();
    await lab.step(12);
    const base = { lampGround: 1, stockGrain: 0, stockWeave: 0, stockGate: 0 };
    const lens = { camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0 };
    /*
      The side lamp at a fifth of a percent, for the thin film's two shots,
      the same on both paths: just past the dial's threshold (0.001), about a
      hundredth of a lamp where a wall faces it squarely, which is nothing to
      a highlight past the lamp. It
      turns the lens pass on, under which the display draws lean, built for
      this plate's settings. Into the chain's picture with no lens pass the
      plate draws its whole display, and compiling that one kills a software
      adapter outright (device lost, on main too when this was written; PLAN
      47z-1f has since made it build there again, and the lean draw is still
      the quick one), which would leave this line to the Mac alone.
    */
    const LENS_ON = 0.002;
    const R = async (over, cam = {}) => Array.from(await lab.render(S, { ...base, ...over }, cam));
    const out = {};
    /*
      The tone path alone: under Light 1 the plate also runs each layer's
      surface and bends the lens's rays through it (PLAN 52-4, 52-6), which
      moves the body of a look by geometry, not by tone, and is measured by
      npm run surface. Held off here, Light 1's geometry is Classic's to the
      byte (that check's line (c)), so lines 7 to 11 see the finish and
      nothing else.
    */
    lab.holdSurface(true);
    for (const m of [0, 1]) {
      out[`painted${m}`] = await R({ lampGround: 0, lightModel: m });
      out[`lamp${m}`] = await R({ lightModel: m });
      out[`side${m}`] = await R({ sideLight: 1, lightModel: m });
      out[`chain${m}`] = await R({ sideLight: 1, lightModel: m }, { chain: true });
      out[`cam${m}`] = await R({ sideLight: 1, lightModel: m, ...lens, bloom: 0 }, { chain: { sensor: false, falloff: false, grain: false } });
      out[`bloom${m}`] = await R({ sideLight: 1, lightModel: m, ...lens, bloom: 1 }, { chain: { sensor: false, falloff: false, grain: false } });
      // With the lens's fall-off in, as the app draws it: line 10's highlights past the lamp are read here.
      if (m === 1) out.lit1 = await R({ sideLight: 1, lightModel: m, ...lens, bloom: 0 }, { chain: { sensor: false } });
      out[`film${m}`] = await R({ thinFilm: 1, sideLight: LENS_ON, lightModel: m });
      out[`stock${m}`] = await R({ thinFilm: 1, sideLight: LENS_ON, lightModel: m, stock: 1 }, { chain: true });
    }
    lab.holdSurface(false);
    return out;
  }, S);
  const top = (p, i) => Math.max(p[i], p[i + 1], p[i + 2]);
  const KNEE_LEVEL = Math.floor(255 * K.TONE_KNEE ** (1 / 2.2)) - 2;   // a dither's width under the knee
  const LAMP_LEVEL = Math.round(255 * (await page.evaluate(() => window.toneFns.shoulder([1])))[0] ** (1 / 2.2));
  const px = Array.from({ length: S * S }, (_, i) => i * 4);

  // ── 7. The body does not move ────────────────────────────────────────
  {
    let under = 0, off = 0, worst = 0;
    for (const name of ['painted', 'lamp', 'side']) {
      const a = shots[`${name}0`], b = shots[`${name}1`];
      for (const i of px) {
        if (top(a, i) >= KNEE_LEVEL) continue;
        under++;
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        worst = Math.max(worst, d);
        if (d > 1) off++;
      }
    }
    check("where Classic's picture is under the knee, Physical draws the same picture within a level: the body of a look does not move",
      under > 8000 && off === 0, `${off} of ${under} pixels over three plates (painted, lamp ground, side lamp) more than a level off, the most ${worst}`);
  }

  // The pixels Classic cut: at the canvas's top on their brightest channel.
  const hot = px.filter((i) => top(shots.side0, i) >= 254);

  // ── 8. A highlight has a shape ───────────────────────────────────────
  {
    const flat = new Set(hot.map((i) => top(shots.side0, i)));
    const shaped = hot.map((i) => top(shots.side1, i));
    const levels = new Set(shaped);
    const past = shaped.filter((v) => v > LAMP_LEVEL + 2).length;
    check("where the plate is brighter than the lamp, Classic's pixels are one flat value and Physical's are not: a highlight has a shape",
      hot.length >= 100 && flat.size <= 2 && levels.size >= 12 && past >= 40 && Math.max(...shaped) < 255,
      `${hot.length} pixels cut on Classic at ${[...flat].sort().join(' and ')}; on Physical they take ${levels.size} levels from ${Math.min(...shaped)} to ${Math.max(...shaped)}, ${past} of them past the lamp's own ${LAMP_LEVEL}`);
  }

  // ── 9. The hand-off loses nothing ────────────────────────────────────
  {
    const worst = (a, b) => { let w = 0; for (let i = 0; i < a.length; i++) w = Math.max(w, Math.abs(a[i] - b[i])); return w; };
    const wp = worst(shots.side1, shots.chain1), wc = worst(shots.side0, shots.chain0);
    check("through the chain's half floats the finish lays the picture the plate's own finish lays, within a level, on both paths",
      wp <= 1 && wc <= 1, `the most a channel moves: ${wp} on Physical, ${wc} on Classic`);
  }

  // ── 10. The camera ───────────────────────────────────────────────────
  {
    /*
      The bloom is light added round a highlight, so it is read where it
      lands and not where it comes from: on pixels within five of a cut one
      (the bloom's reach at this size) that are not themselves cut and are
      under the knee on both pictures, where Physical's finish shows the
      light as it is. Each is decoded to light and the camera without bloom
      taken off the camera with it. Classic's camera lays its own roll-off
      (ACES, on display values) over what it adds, which would put the two
      sums in different units, so both are drawn with it out (the lab's
      `sensor: false`, a control the app never draws); `same` says the two
      pictures without bloom then agree where the sum is taken, so the
      difference in the sums is the bloom's alone. The lens's fall-off is
      out of both as well (`falloff: false`): since PLAN 52-9e the Classic
      camera falls off by cos⁴θ under Physical and by its old curve under
      Light Classic, which put the pictures under the bloom 1.71 levels apart
      (main had 0.41, one curve on both) though the bloom had not moved.
      The fall-off multiplies the light after the bloom is added, so taking
      it out of both leaves each bloom whole, where with it in, Physical's
      darker corners shrank its own sum. The camera's grain is out of both too
      (\`grain: false\`): since PLAN 52-10 Physical's is a sensor's shot and
      read noise in light and Classic's a hash on the display value, two
      draws that no longer agree pixel for pixel, which put the pictures
      under the bloom 4.15 levels apart where they were within one (the
      #1578 review: both cameras without grain here). The bloom adds light,
      not noise, so it is read the same without either. Whether a highlight is still past
      the lamp is read with the fall-off in (`lit1`), the picture the app
      draws, so that half asks what it asked before.
    */
    const lin = (v) => (v / 255) ** 2.2;
    const cut = new Set(hot);
    const near = px.filter((i) => {
      if (cut.has(i)) return false;
      const x = (i / 4) % S, y = Math.floor(i / 4 / S);
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < S && yy >= 0 && yy < S && cut.has((yy * S + xx) * 4)) return true;
      }
      return false;
    }).filter((i) => top(shots.bloom0, i) < KNEE_LEVEL && top(shots.bloom1, i) < KNEE_LEVEL);
    let g0 = 0, g1 = 0, same = 0;
    for (const i of near) for (let k = 0; k < 3; k++) {
      g0 += lin(shots.bloom0[i + k]) - lin(shots.cam0[i + k]);
      g1 += lin(shots.bloom1[i + k]) - lin(shots.cam1[i + k]);
      same += Math.abs(shots.cam0[i + k] - shots.cam1[i + k]);
    }
    same /= Math.max(1, near.length * 3);
    const kept = hot.map((i) => top(shots.lit1, i));
    const past = kept.filter((v) => v > LAMP_LEVEL + 2).length;
    check("through the camera a highlight is still brighter than the lamp, and spreads more bloom than Classic's 8-bit scene could",
      near.length >= 100 && same < 1 && g0 > 0 && g1 > 1.5 * g0 && past >= 30,
      `bloom landed on ${near.length} pixels beside the highlights: ${g1.toFixed(1)} of light on Physical against ${g0.toFixed(1)} on Classic (${(g1 / g0).toFixed(2)} times; without bloom the two differ by ${same.toFixed(2)} of a level there); after the camera ${past} of the ${hot.length} cut pixels are past the lamp's ${LAMP_LEVEL}, up to ${Math.max(...kept)}`);
  }

  // ── 11. The film stock ───────────────────────────────────────────────
  {
    /*
      The thin film's sheen, which the display's clamp cuts on Classic before
      the stock sees it: every cut pixel then lands on one point of the
      stock's shoulder, and on Physical the brighter ride further up it.
      Asked of the cut pixels Physical shows at two lamps and more: each is
      brighter through the stock on Physical than on Classic.
    */
    const sum = (p, i) => p[i] + p[i + 1] + p[i + 2];
    const TWO = Math.round(255 * (await page.evaluate(() => window.toneFns.shoulder([2])))[0] ** (1 / 2.2));
    const sheen = px.filter((i) => top(shots.film0, i) >= 254);
    const bright = sheen.filter((i) => top(shots.film1, i) >= TWO);
    let gain = 0, not = 0;
    for (const i of bright) { const d = (sum(shots.stock1, i) - sum(shots.stock0, i)) / 3; gain += d; if (d < 1) not++; }
    gain /= Math.max(1, bright.length);
    check("through the film stock a highlight past the lamp rides the stock's shoulder instead of arriving already cut",
      bright.length >= 30 && not <= bright.length * 0.05 && gain >= 4,
      `${sheen.length} pixels of thin film cut on Classic, ${bright.length} of them at two lamps or more on Physical (level ${TWO}): through the stock those are ${gain.toFixed(1)} levels brighter on Physical on average (${not} not brighter)`);
  }

  // ── What it costs ────────────────────────────────────────────────────
  /*
    Not a check, a number for the pull request: the display's draw at
    1080 x 1080 on this adapter, Classic and Physical, as the time 24 more
    draws add to a render (the lab's `repeat`, so the readback is not in
    it). Only on a real GPU (a Mac, or HDR_COST=1): a software adapter's
    seconds a draw say nothing about a frame.
  */
  if (process.platform === 'darwin' || process.env.HDR_COST) {
    const cost = await page.evaluate(async () => {
      const time = async (m, repeat) => { const t = performance.now(); await lab.render(1080, { lampGround: 1, thinFilm: 1, lightModel: m }, { repeat }); return performance.now() - t; };
      const out = [];
      for (const m of [0, 1]) {
        await time(m, 1);   // the pipeline's build, not timed
        const runs = [];
        for (let k = 0; k < 5; k++) { const one = await time(m, 1), many = await time(m, 25); runs.push((many - one) / 24); }
        runs.sort((a, b) => a - b);
        out.push(runs[2]);
      }
      return out;
    });
    console.log(` note the display's draw at 1080 x 1080 (median of 5): Classic ${cost[0].toFixed(2)} ms, Physical ${cost[1].toFixed(2)} ms`);
  }
} finally {
  await close();
}

// ── 12. Wired ────────────────────────────────────────────────────────
{
  const read = (f) => readFileSync(`src/gpu/wgsl/${f}.ts`, 'utf8');
  const plate = plateSource(), glint = read('glint'), focus = read('focus'), camera = read('camera'), post = read('post');
  const miss = [];
  if (!/result\.color = pictureOut\(sceneOf\(outColor\), U\.finishInMain,/.test(plate)) miss.push('the display does not end in pictureOut(sceneOf(...))');
  if (!/outColor = gradeOut\(outColor, U\.saturation\)/.test(plate) || /outColor = saturate3\(/.test(plate)) miss.push("the display's grade is not gradeOut");
  for (const [name, src] of [['glint', glint], ['focus', focus]]) {
    if (!/fn toLinear\(c: vec3f\) -> vec3f \{ return lightIn\(c\); \}/.test(src) || !/fn toDisplay\(c: vec3f\) -> vec3f \{ return lightOut\(c\); \}/.test(src)) miss.push(`${name}'s toLinear and toDisplay`);
    // The focus pass ends twice (its columns and its compose), the lens pass once: every end, not any one of them.
    const ends = (src.match(/return pictureOut\(shown, U\.lensFinish,/g) ?? []).length;
    if (ends !== (name === 'focus' ? 2 : 1)) miss.push(`${name}'s end${name === 'focus' ? 's' : ''} (${ends})`);
  }
  /*
    The camera on Physical takes the light under the lens's fall-off and
    hands its sensor's reading on in light, uncut (PLAN 52-10: the reading is
    a photon count and read noise in light, \`sensed\`), with no hash laid
    on a display value anywhere in that branch: the old grain, \`hash(\` on
    \`physDisplay\`'s value, was what 52-10 took out.
  */
  const physCam = camera.match(/if \(physicalOn\(\)\) \{\s*let lin = max\(col \* pow\(max\(vig, 0\.0\), 2\.2\), vec3f\(0\.0\)\);[\s\S]*?return vec4f\(mix\(max\(tex2\(scene, uv\)\.rgb, vec3f\(0\.0\)\), sensed, U\.amount\), 1\.0\);\s*\}/);
  // The frame alone would pass a branch cut to \`var sensed = lin;\`, or a display
  // hash moved into the sensor's own function: so the three channels must be
  // read through \`sensorChannel\`, and its body must count photons (Poisson)
  // and carry no display hash either.
  const sensorFn = camera.match(/fn sensorChannel\([^)]*\) -> f32 \{[\s\S]*?\n\}/);
  if (!physCam || /hash\(|physDisplay\(/.test(physCam[0])
    || !/sensed = vec3f\(\s*sensorChannel\(lin\.r,[^)]*\),\s*sensorChannel\(lin\.g,[^)]*\),\s*sensorChannel\(lin\.b,/.test(physCam[0])
    || !sensorFn || /hash\(|physDisplay\(/.test(sensorFn[0]) || !/sensorPoisson\(mu,/.test(sensorFn[0])) miss.push("the camera's sensor");
  if (!/if \(physicalOn\(\)\) \{ c = physDisplay\(c \* /.test(post) || !/if \(physicalOn\(\)\) \{ return vec4f\(mix\(tonedOf\(plain\), physLight\(c\), amt\), 1\.0\); \}/.test(post)) miss.push('the film stock');
  if (!/return pictureOut\(tex2\(picture, in\.uv\)\.rgb, 1,/.test(post)) miss.push('the finish');
  /*
    The lab draws lines 9 to 11 through its own copy of the painter's chain,
    so two things the painter decides could go wrong in the app with every
    line above still green: that the camera on Physical asks for the chain
    (without it the frame is finished with no curve), and that the scene it
    reads is then the chain's half floats (8 bits cut the light at the lamp).
    Both are functions the painter and the lab call (lib/lightModel.ts);
    here their whole truth table, and a read that the two call them.
  */
  const { cameraNeedsChain, sceneFormat } = await import('../src/lib/lightModel.ts');
  const table = [
    cameraNeedsChain(false, 1) === false, cameraNeedsChain(true, 0) === false, cameraNeedsChain(true, 1) === true, cameraNeedsChain(false, 0) === false,
    sceneFormat(false, true, 'stage', 'half') === 'stage', sceneFormat(true, true, 'stage', 'half') === 'half',
    sceneFormat(false, false, 'stage', 'half') === 'half', sceneFormat(true, false, 'stage', 'half') === 'half',
    sceneFormat(false, false, 'stage', undefined) === 'stage', sceneFormat(false, true, 'stage', undefined) === 'stage',
  ];
  if (table.includes(false)) miss.push(`the painter's decisions (case ${table.indexOf(false) + 1} of ${table.length})`);
  const painter = readFileSync('src/engine/frame/draw.ts', 'utf8'), labEntry = readFileSync('scripts/lab-entry.ts', 'utf8');
  if (!/wantPost = [^;]*\|\| cameraNeedsChain\(physical, camAmt\);/.test(painter) || !/plateFormat = sceneFormat\(physical, !!cam, stageFormat, post\?\.pictureFormat\);/.test(painter)) miss.push('the painter does not call them');
  if (!/plateFormat = sceneFormat<GPUTextureFormat>\(physical, !!camera, 'rgba8unorm', post\.pictureFormat\);/.test(labEntry)) miss.push('the lab does not call sceneFormat');
  check('the shaders on the path are wired to it, and the painter and the lab make its two decisions with one piece of code (a read of the source)', miss.length === 0, miss.join(' · ') || `the display, the lens pass, the focus passes, the camera, the film stock, the finish; ${table.length} cases of the painter's decisions`);
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} hdr checks passed`);
process.exit(failed ? 1 : 0);
