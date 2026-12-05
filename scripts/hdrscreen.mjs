#!/usr/bin/env node
/**
 * The finish for an HDR, Display P3 screen, and the stage that chooses it (PLAN 52-3).
 *
 *   npm run hdrscreen      (the lab's adapter: any that computes, a cloud session too; under a minute)
 *
 * What was asked: Light (52-2) carries unclipped light to one filmic finish,
 * and on an ordinary screen that finish has to put the lamp's white under the
 * screen's to make room for highlights. A screen with headroom can show light
 * above its white instead. The canvas for it (half float, extended range,
 * Display P3) is to be chosen by the screen's own report, not by whether the
 * browser accepts it, because the dev machine's browser accepts it on a panel
 * that is not HDR (src/lib/screenRange.ts has the why).
 *
 * Asked of the finish's own text (FINISH_WGSL, the picture's last pass in every
 * pipeline that finishes a frame), run in a compute shader on the adapter:
 *
 *   1. with the screen's fields unset (0, 0) or at SDR's (1, 0) the finish is
 *      the old finish bit for bit, on Classic, Physical and after a stock:
 *      every SDR screen, and every pass that never sets them, draws today's
 *      picture
 *   2. the curve toward a top above white is its CPU twin's, and on the twin:
 *      under SDR's knee the light shown is the same on both screens (the body
 *      of a look does not move), the shoulder never falls and never passes
 *      the top, eight lamps meet the top, and at Light 1 with two stops the
 *      lamp's own white is shown at the screen's white instead of under it
 *   3. sRGB's primaries into Display P3's: the twin's matrix, a grey stays the
 *      same grey, and sRGB's red is P3's (0.8225, 0.0332, 0.0171) in light
 *   4. the whole finish on an HDR P3 screen is the twin's curve, encoded,
 *      put in P3 and dithered, a highlight goes above white, and Classic is
 *      still cut at white
 *
 * and of the stage itself, started on a canvas in the lab's page:
 *
 *   5. this page's screen reports standard range, the browser accepts an
 *      extended half-float P3 canvas all the same (line 6 is that canvas),
 *      and the stage chooses SDR: the choice is the screen's (on a screen
 *      that reports HDR, the line asks for HDR instead)
 *   6. asked for HDR (`?screen=hdr`) the canvas is half float, shown extended
 *      and in P3 while a frame is direct, in standard sRGB while something
 *      copies it or the frame is not direct, extended again after, and
 *      grabFrame's read-back of a half-float frame is the 8-bit picture
 *      clamped at white (a texture of the canvas's format: a canvas's own
 *      frame cannot be read back in a headless SwiftShader, see the entry;
 *      `npm run screenrange` holds the conversion's rows and stride)
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f32 = (v) => Math.fround(v);
let seed = 52003;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const { page, close } = await openLab({ entry: 'scripts/hdrscreen-entry.ts' });
try {
  const K = await page.evaluate(() => window.screenFns.constants);
  const run = (cases, u) => page.evaluate(([c, uu]) => window.screenFns.run(c, uu), [cases, u]);
  const twinTo = (cases, light, top) => page.evaluate(([c, l, t]) => window.screenFns.twinTo(c, l, t), [cases, light, top]);
  const twin = (cases, light) => page.evaluate(([c, l]) => window.screenFns.twin(c, l), [cases, light]);

  // Colours of light from dark to sixteen lamps, some saturated, some grey, some past the lamp in one channel only.
  const colours = [];
  for (let i = 0; i < 96; i++) {
    const m = i < 32 ? rnd() * 0.9 : i < 64 ? 0.9 + rnd() * 3 : 4 + rnd() * 12;
    const kind = i % 3;
    colours.push(kind === 0 ? [m, m, m] : kind === 1 ? [m, m * rnd(), m * rnd() * 0.3] : [m * rnd(), m * rnd(), m]);
  }
  const at = (op) => colours.map((c) => [...c, op]);
  const sameBits = (a, b) => a.every((r, i) => r.every((v, j) => Object.is(f32(v), f32(b[i][j]))));

  // ── 1. SDR is the old finish, bit for bit ───────────────────────────
  {
    let bad = 0, asked = 0;
    for (const lightModel of [0, 0.5, 1, -1]) {
      const old = await run(at(4), { lightModel, screenTop: 0, screenGamut: 0 });
      for (const [screenTop, screenGamut] of [[0, 0], [1, 0], [0.5, 0]]) {
        const now = await run(at(3), { lightModel, screenTop, screenGamut });
        asked++;
        if (!sameBits(now, old)) bad++;
      }
    }
    check('with the screen unset or SDR, the finish lays the old finish bit for bit (Classic, Light 0.5 and 1, after a stock)', bad === 0, `${asked - bad} of ${asked} runs of ${colours.length} colours the same bits`);
  }

  // ── 2. the curve toward a top ───────────────────────────────────────
  {
    let worst = 0;
    for (const light of [0.5, 1]) {
      for (const top of [2, K.SCREEN_TOP_MAX]) {
        const gpu = await run(at(0), { lightModel: light, screenTop: top, screenGamut: 0 });
        const cpu = await twinTo(colours, light, top);
        gpu.forEach((r, i) => r.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - cpu[i][j]) / Math.max(1, cpu[i][j])); }));
      }
    }
    check("the shader's curve toward a top above white is the CPU twin's", worst < 2e-5, `worst ${worst.toExponential(2)} of the value, Light 0.5 and 1, tops 2 and ${K.SCREEN_TOP_MAX}`);

    // On the twin, densely: the body, the shoulder, the top and the lamp.
    const xs = Array.from({ length: 400 }, (_, i) => [0.04 * i, 0.04 * i, 0.04 * i]);
    const miss = [];
    for (const light of [0.01, 0.5, 1]) {
      const sdr = await twin(xs, light);
      const knee = 1 - 0.5 * light;
      for (const top of [1.5, 2, K.SCREEN_TOP_MAX]) {
        const hdr = await twinTo(xs, light, top);
        const ys = hdr.map((r) => r[0]);
        for (let i = 0; i < xs.length; i++) {
          if (xs[i][0] <= knee && ys[i] !== sdr[i][0]) { miss.push(`body moved at ${xs[i][0].toFixed(2)} (light ${light}, top ${top})`); break; }
        }
        for (let i = 1; i < ys.length; i++) if (ys[i] < ys[i - 1] - 1e-12) { miss.push(`falls at ${xs[i][0].toFixed(2)} (light ${light}, top ${top})`); break; }
        if (Math.max(...ys) > top + 1e-9) miss.push(`passes the top (light ${light}, top ${top})`);
        const [w] = await twinTo([[K.TONE_WHITE, K.TONE_WHITE, K.TONE_WHITE]], light, top);
        if (Math.abs(w[0] - top) > 1e-9) miss.push(`${K.TONE_WHITE} lamps shown at ${w[0].toFixed(4)}, not the top ${top}`);
      }
    }
    const [lampSdr] = await twin([[1, 1, 1]], 1);
    const [lampHdr] = await twinTo([[1, 1, 1]], 1, 2);
    if (lampHdr[0] !== 1) miss.push(`the lamp at Light 1, two stops, shown at ${lampHdr[0]}`);
    check('toward a top: the body of a look is the SDR picture, the shoulder rises to the top and meets it at eight lamps, and the lamp sits at the screen\'s white', miss.length === 0,
      miss.join(' · ') || `the lamp at Light 1 shown at ${lampSdr[0].toFixed(3)} of white on SDR and ${lampHdr[0].toFixed(3)} with two stops; tops 1.5, 2 and ${K.SCREEN_TOP_MAX} at Light 0.01, 0.5 and 1`);
  }

  // ── 3. sRGB into Display P3 ─────────────────────────────────────────
  {
    /*
      The matrix from the primaries themselves, not from the constant: each
      space's RGB to XYZ from its xy primaries and D65, then P3's inverse
      times sRGB's. If the constant in the twin and the shader were wrong
      the same way, this is where it shows.
    */
    const rgbToXyz = (p) => {
      const W = [0.3127 / 0.329, 1, (1 - 0.3127 - 0.329) / 0.329];
      const cols = p.map(([x, y]) => [x / y, 1, (1 - x - y) / y]);
      const M = [0, 1, 2].map((r) => cols.map((c) => c[r]));
      const S = solve(M, W);
      return M.map((row) => row.map((v, j) => v * S[j]));
    };
    const solve = (A, b) => { const inv = invert(A); return inv.map((row) => row.reduce((a, v, j) => a + v * b[j], 0)); };
    const invert = (m) => {
      const [[a, b, c], [d, e, f], [g, h, i]] = m;
      const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
      return [[A, -(b * i - c * h), b * f - c * e], [B, a * i - c * g, -(a * f - c * d)], [C, -(a * h - b * g), a * e - b * d]].map((r) => r.map((v) => v / det));
    };
    const mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
    const srgb = rgbToXyz([[0.64, 0.33], [0.3, 0.6], [0.15, 0.06]]);
    const p3 = rgbToXyz([[0.68, 0.32], [0.265, 0.69], [0.15, 0.06]]);
    const want = mul(invert(p3), srgb);
    let off = 0;
    want.forEach((r, i) => r.forEach((v, j) => { off = Math.max(off, Math.abs(v - K.P3_FROM_SRGB[i][j])); }));

    const greys = [[0.2, 0.2, 0.2], [0.5, 0.5, 0.5], [1, 1, 1], [1.37, 1.37, 1.37]];
    const cases = [[1, 0, 0], [0, 1, 0], [0, 0, 1], ...greys, ...colours.slice(0, 32).map((c) => c.map((v) => Math.min(1, v)))];
    const gpu = await run(cases.map((c) => [...c, 2]), { lightModel: 0, screenTop: 2, screenGamut: 1 });
    const enc = (v) => Math.pow(Math.max(0, v), 1 / 2.2), dec = (v) => Math.pow(Math.max(0, v), 2.2);
    let worst = 0;
    cases.forEach((c, i) => {
      const l = c.map(dec);
      const p = K.P3_FROM_SRGB.map((row) => enc(row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
      p.forEach((v, j) => { worst = Math.max(worst, Math.abs(gpu[i][j] - v)); });
    });
    const greyOff = Math.max(...greys.map((g, k) => Math.max(...gpu[3 + k].map((v) => Math.abs(v - g[0])))));
    const red = gpu[0].map(dec);
    check("sRGB's primaries into Display P3's: the matrix from the primaries, the shader its twin, a grey kept", off < 2e-6 && worst < 2e-5 && greyOff < 2e-5,
      `the matrix off by ${off.toExponential(1)}; the shader off its twin by ${worst.toExponential(1)}; greys by ${greyOff.toExponential(1)}; sRGB red is P3 (${red.map((v) => v.toFixed(4)).join(', ')}) in light`);
  }

  // ── 4. the whole finish on an HDR P3 screen ─────────────────────────
  {
    const top = 2;
    const dth = await page.evaluate((n) => window.screenFns.dither(n), colours.length);
    const miss = [];
    let worst = 0, above = 0, classicTop = 0;
    for (const lightModel of [0, 1]) {
      const gpu = await run(at(3), { lightModel, screenTop: top, screenGamut: 1 });
      const toned = lightModel > 0 ? await twinTo(colours, lightModel, top) : null;
      const enc = (v) => Math.pow(Math.max(0, v), 1 / 2.2), dec = (v) => Math.pow(Math.max(0, v), 2.2);
      colours.forEach((c, i) => {
        // Classic's colours are display values; Physical's light. Either way the finish shows display values, then P3, then the dither.
        const shown = lightModel > 0 ? toned[i].map(enc) : c.map((v) => Math.min(1, v));
        const l = shown.map(dec);
        const p = K.P3_FROM_SRGB.map((row) => enc(row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
        const lit = Math.max(...p) >= 1 / 255 ? 1 : 0;
        p.forEach((v, j) => {
          const want = v + (dth[i] * lit) / 255;
          worst = Math.max(worst, Math.abs(gpu[i][j] - want) / Math.max(1, want));
        });
        if (lightModel > 0 && Math.max(...gpu[i]) > 1 + 2 / 255) above++;
        if (lightModel === 0) classicTop = Math.max(classicTop, ...gpu[i]);
      });
    }
    if (worst > 3e-5) miss.push(`off its twin by ${worst.toExponential(2)}`);
    if (above < 20) miss.push(`only ${above} highlights above white`);
    if (classicTop > 1 + 1.01 / 255) miss.push(`Classic reached ${classicTop.toFixed(4)}`);
    check('the finish on an HDR P3 screen: the curve to its top, encoded, in P3 and dithered; highlights above white, Classic cut at white', miss.length === 0,
      miss.join(' · ') || `off its twin by ${worst.toExponential(1)}; ${above} of ${colours.length} colours shown above white at Light 1 (top ${top}, ${Math.pow(top, 1 / 2.2).toFixed(3)} encoded); Classic's highest ${classicTop.toFixed(4)}`);
  }

  // ── 5. the screen chooses, not the browser ──────────────────────────
  const stage = (query, colour) => page.evaluate(([q, c]) => window.screenFns.stage(q, c), [query, colour]);
  const mq = await page.evaluate(() => ({ high: matchMedia('(dynamic-range: high)').matches, p3: matchMedia('(color-gamut: p3)').matches }));
  const plain = await stage('', [0.5, 0.5, 0.5]);
  const forced = await stage('?screen=hdr', [0.5, 2, 0.25]);
  const sdrAsked = await stage('?screen=sdr', [0.5, 0.5, 0.5]);
  {
    const accepted = forced.screen?.hdr === true;
    /*
      The choice follows the screen's report: on the lab's headless screen,
      standard range, so SDR although the browser keeps the extended canvas
      (the case this is about). Run headed on an HDR screen the same line
      asks for HDR there instead, so the check is of the feature and not of
      the machine it runs on.
    */
    const sdrOk = plain.screen && plain.screen.hdr === false && plain.format !== 'rgba16float' && plain.steps.every((s) => !s.hdrNow && s.top === 1 && s.gamut === 0);
    const hdrOk = plain.screen && plain.screen.hdr === true && plain.format === 'rgba16float';
    const ok = (mq.high ? hdrOk : sdrOk && accepted) && sdrAsked.screen?.hdr === false;
    check(mq.high ? 'this screen reports HDR: the stage chooses HDR' : 'this screen reports standard range and the browser accepts an extended P3 canvas anyway: the stage chooses SDR', ok,
      `dynamic-range: high ${mq.high}, color-gamut: p3 ${mq.p3}; the browser ${accepted ? 'keeps' : 'does not keep'} an extended canvas (line 6); chosen: "${plain.screen?.why}", ${plain.format}; ?screen=sdr: "${sdrAsked.screen?.why}"`);
  }

  // ── 6. the stage on an HDR screen ───────────────────────────────────
  {
    const s = forced;
    const miss = [];
    if (s.failure) miss.push(`no stage: ${JSON.stringify(s.failure)}`);
    else {
      if (s.format !== 'rgba16float') miss.push(`format ${s.format}`);
      const [direct, held, notDirect, again] = s.steps;
      const ext = (st) => st.conf && st.conf.toneMapping === 'extended' && st.conf.colorSpace === 'display-p3';
      const std = (st) => st.conf && st.conf.toneMapping === 'standard' && st.conf.colorSpace === 'srgb';
      if (!(direct.hdrNow && direct.top === 2 && direct.gamut === 1 && ext(direct))) miss.push(`direct: ${JSON.stringify(direct)}`);
      if (!(!held.hdrNow && held.top === 1 && held.gamut === 0 && std(held))) miss.push(`held: ${JSON.stringify(held)}`);
      if (!(!notDirect.hdrNow && std(notDirect))) miss.push(`not direct: ${JSON.stringify(notDirect)}`);
      if (!(again.hdrNow && ext(again))) miss.push(`again: ${JSON.stringify(again)}`);
      if (!s.first || s.first.toneMapping !== 'standard') miss.push(`configured at the start as ${JSON.stringify(s.first)}`);
      if (s.pixel.join() !== '128,255,64,255') miss.push(`read back ${s.pixel.join(',')} from a clear of 0.5, 2, 0.25`);
    }
    check('asked for HDR, the canvas is half float, extended and P3 while direct, standard sRGB while copied or not direct, and reads back clamped at white', miss.length === 0,
      miss.join(' · ') || `"${s.screen.why}"; direct ${s.steps[0].conf.colorSpace} ${s.steps[0].conf.toneMapping}, held ${s.steps[1].conf.colorSpace} ${s.steps[1].conf.toneMapping}; a clear of (0.5, 2, 0.25) read ${s.pixel.join(', ')}`);
  }

  // ── 7. the Metal projector's 8-bit copy of a half-float frame ───────
  /*
    13-native-1f: on a screen with headroom the show's canvas is half float
    (line 6), held to standard sRGB while the Metal projector is open (it is
    a cast), and the wall takes BGRA bytes. Until this line the copy refused
    every such frame and the wall stayed empty (the Air, 2026-12-04: drawn
    596, sent 0). The texels are exact half floats chosen to cover what the
    clamp must do: zero, a quarter, a half, white, two (above white, cut),
    a negative (cut to black), a level between bytes (0.3), and an alpha
    that is not 1 (the wall's picture is opaque). Each byte is held to the
    CPU's clamp-and-round of that texel (halfPixels' rule, screenRange.ts),
    in B, G, R, A order, at its own place: a flip, a swap of red and blue or
    a shifted row is a miss. Then the same texels a column narrower.
  */
  {
    const H = { 0: 0x0000, 0.25: 0x3400, 0.3: 0x34cd, 0.5: 0x3800, 1: 0x3c00, 2: 0x4000, '-0.25': 0xb400 };
    const vals = [0, 0.25, 0.3, 0.5, 1, 2, '-0.25'];
    const W = 8, Hh = 4;
    const halves = [];
    const want = [];
    const toByte = (h) => {
      // The half float's own value, as halfToFloat reads it, clamped and rounded as halfPixels rounds.
      const e = (h >> 10) & 0x1f, m = h & 0x3ff, sgn = h & 0x8000 ? -1 : 1;
      const v = e === 0 ? sgn * m * 2 ** -24 : sgn * (1 + m / 1024) * 2 ** (e - 15);
      return Math.round(Math.max(0, Math.min(1, v)) * 255);
    };
    for (let y = 0; y < Hh; y++) {
      for (let x = 0; x < W; x++) {
        const r = H[vals[x % vals.length]], g = H[vals[(x + y + 2) % vals.length]], b = H[vals[(3 * y + x + 5) % vals.length]];
        const a = H[0.5];
        halves.push(r, g, b, a);
        want.push([toByte(b), toByte(g), toByte(r), 255]);
      }
    }
    const got = await page.evaluate(([h, w, hh]) => window.screenFns.metalBgra(h, w, hh), [halves, W, Hh]);
    const miss = [];
    let worst = 0;
    const hold = (res, w, label) => {
      if (res.format !== 'bgra8unorm' || res.width !== w || res.height !== Hh) miss.push(`${label}: ${res.format} ${res.width}x${res.height}`);
      for (let y = 0; y < Hh; y++) {
        for (let x = 0; x < w; x++) {
          const exp = want[y * W + x];
          const px = res.bytes.slice((y * w + x) * 4, (y * w + x) * 4 + 4);
          for (let j = 0; j < 4; j++) {
            // One level either way at an exact half between bytes (0.5 is 127.5): the GPU's round may break the tie either way.
            const d = Math.abs(px[j] - exp[j]);
            worst = Math.max(worst, d);
            if (d > 1) miss.push(`${label} (${x}, ${y})[${'BGRA'[j]}] ${px[j]} not ${exp[j]}`);
          }
        }
      }
    };
    hold(got.first, W, `${W}x${Hh}`);
    hold(got.second, W - 1, `${W - 1}x${Hh}`);
    check('the Metal projector\'s copy of a half-float frame: BGRA bytes, clamped at white and black, opaque, each texel in its place, at two sizes', miss.length === 0,
      miss.slice(0, 6).join(' · ') || `${W}x${Hh} and ${W - 1}x${Hh} texels of 0, 0.25, 0.3, 0.5, 1, 2 and -0.25 (alpha 0.5) all within ${worst} level of the CPU's clamp, in B, G, R, A order`);
  }
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} hdrscreen checks passed`);
process.exit(failed ? 1 : 0);
