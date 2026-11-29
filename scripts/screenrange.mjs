#!/usr/bin/env node
/**
 * Which screens get the HDR, Display P3 canvas, and when a frame on one is
 * finished in standard range all the same (PLAN 52-3, src/lib/screenRange.ts).
 *
 *   npm run screenrange      (node only, a second)
 *
 * The mode is chosen by the screen's own report, never by whether the browser
 * accepts the canvas: the dev machine's browser accepts an extended half-float
 * P3 canvas on a panel that is P3 but not HDR. So the probe the choice reads
 * has no field for the browser's acceptance at all, and here:
 *
 *   1. a P3 screen without HDR (the dev machine), a plain one, a phone, a
 *      projector's window and `?screen=sdr` are SDR, an HDR one is HDR (P3
 *      when it is P3), and `?screen=hdr` is HDR anywhere (the lab's way in)
 *   2. a reported headroom is used, capped at SCREEN_TOP_MAX, and too little
 *      of it is SDR; with none reported HDR_HEADROOM is assumed
 *   3. a frame is direct only with no projector after it, no camera
 *      finishing a Classic frame itself, no draft render and no copy; and a
 *      hold is released only by the one that took it
 *   4. the app is wired to it (a read of the source): the painter asks the
 *      stage before the uniforms are packed and before the frame takes its
 *      texture, the stage follows the screen the window is on now, and
 *      gives the plate and the
 *      chain's finish what it said, the frame taps' copies, the recorder and
 *      the cast window each hold the frame SDR while they copy it, and the
 *      stage's format and configuration come from the choice
 *   5. grabFrame's read-back of a half-float frame, on padded rows built by
 *      hand: 8-bit levels clamped at white, each pixel from its own place
 */
import { readFileSync } from 'node:fs';
import {
  chooseScreenRange, holdSdr, sdrHeld, screenDirect, halfPixels, halfToFloat, HDR_HEADROOM, SCREEN_TOP_MAX, HDR_MIN_HEADROOM,
} from '../src/lib/screenRange.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const probe = (o) => ({ dynamicHigh: false, gamutP3: false, phone: false, cast: false, ask: 'auto', reported: null, ...o });

// ── 1. the screens ─────────────────────────────────────────────────────
{
  const table = [
    ['the dev machine: P3, not HDR', probe({ gamutP3: true }), false, false],
    ['a plain screen', probe({}), false, false],
    ['an HDR P3 screen', probe({ dynamicHigh: true, gamutP3: true }), true, true],
    ['an HDR screen in sRGB', probe({ dynamicHigh: true }), true, false],
    ['a phone with an HDR P3 screen', probe({ dynamicHigh: true, gamutP3: true, phone: true }), false, false],
    ["a projector's window on an HDR screen", probe({ dynamicHigh: true, gamutP3: true, cast: true }), false, false],
    ['?screen=sdr on an HDR screen', probe({ dynamicHigh: true, gamutP3: true, ask: 'sdr' }), false, false],
    ['?screen=hdr on a plain screen', probe({ ask: 'hdr' }), true, true],
  ];
  const wrong = table.filter(([, p, hdr, p3]) => { const r = chooseScreenRange(p); return r.hdr !== hdr || r.p3 !== p3 || (r.hdr ? r.headroom <= 1 : r.headroom !== 1); });
  check('a P3 screen without HDR, a plain one, a phone, a projector and ?screen=sdr stay SDR; an HDR screen is HDR, in P3 when it is P3', wrong.length === 0,
    wrong.map(([n]) => n).join(' · ') || `${table.length} screens; the dev machine: "${chooseScreenRange(table[0][1]).why}"`);
}

// ── 2. headroom ────────────────────────────────────────────────────────
{
  const hdr = (reported) => chooseScreenRange(probe({ dynamicHigh: true, gamutP3: true, reported }));
  const cases = [
    [null, true, HDR_HEADROOM],
    [3, true, 3],
    [16, true, SCREEN_TOP_MAX],
    [HDR_MIN_HEADROOM - 0.05, false, 1],
    [HDR_MIN_HEADROOM, true, HDR_MIN_HEADROOM],
    [NaN, true, HDR_HEADROOM],
  ];
  const wrong = cases.filter(([r, on, top]) => { const s = hdr(r); return s.hdr !== on || s.headroom !== top; });
  check(`reported headroom is used up to ${SCREEN_TOP_MAX}x, under ${HDR_MIN_HEADROOM}x is SDR, none reported assumes ${HDR_HEADROOM}x`, wrong.length === 0,
    wrong.map(([r]) => `reported ${r}: ${JSON.stringify(hdr(r))}`).join(' · ') || cases.map(([r]) => `${r} → ${hdr(r).headroom}`).join(', '));
}

// ── 3. direct frames and holds ─────────────────────────────────────────
{
  const base = { projector: false, camera: false, chain: false, draft: false, copied: false };
  const direct = (f) => screenDirect(f.projector, f.camera, f.chain, f.draft, f.copied);
  const table = [
    [base, true],
    [{ ...base, chain: true }, true],
    [{ ...base, camera: true, chain: true }, true],
    [{ ...base, camera: true }, false],
    [{ ...base, projector: true }, false],
    [{ ...base, draft: true }, false],
    [{ ...base, copied: true }, false],
  ];
  const wrong = table.filter(([f, want]) => direct(f) !== want);
  const was = sdrHeld();
  holdSdr('a', true); holdSdr('b', true); holdSdr('a', false);
  const stillHeld = sdrHeld();
  holdSdr('b', false);
  const free = !sdrHeld();
  holdSdr('a', false);
  check('a frame is direct only with nothing after the finish and nothing copying it; a hold ends only for the one that took it', wrong.length === 0 && !was && stillHeld && free,
    wrong.map(([f]) => JSON.stringify(f)).join(' · ') || `${table.length} cases; two holds, one let go: ${stillHeld ? 'still held' : 'free'}, both: ${free ? 'free' : 'held'}`);
}

// ── 4. wired ───────────────────────────────────────────────────────────
{
  const read = (p) => readFileSync(p, 'utf8');
  const draw = read('src/engine/frame/draw.ts'), stage = read('src/gpu/stage.ts'), taps = read('src/lib/frameTaps.ts');
  const rec = read('src/hooks/useRecorder.ts'), cast = read('src/hooks/useCastSession.ts'), post = read('src/gpu/post.ts');
  const phys = read('src/gpu/wgsl/physicalLight.ts');
  const miss = [];
  const ask = draw.indexOf('s.screenFor(screenDirect(!!out, !!cam, !!post, isDraftRef.current, frameCopiesWanted()));');
  const pack = draw.indexOf('fillPlateUniforms(plate.pack');
  if (ask < 0 || pack < 0 || ask > pack) miss.push('the painter asks the stage before packing');
  if (!/plate\.pack\.set\('screenTop', s\.screenTop\)\.set\('screenGamut', s\.screenGamut\)/.test(draw)) miss.push('the plate is told');
  if (!/screenTop: s\.screenTop,\s*screenGamut: s\.screenGamut,/.test(draw) || !/this\.pack\.set\('screenTop', view\.screenTop \?\? 1\)/.test(post)) miss.push("the chain's finish is told");
  if (!/return liveFrameWanted\('plate'\) \|\| tvFeedWanted\(\) \|\| ndiWanted\(\);/.test(taps)) miss.push("the frame taps' copies");
  for (const [name, src, key, state] of [['recorder', rec, 'recording', 'recording'], ['cast window', cast, 'cast', 'isCasting']]) {
    if (!src.includes(`useEffect(() => { holdSdr('${key}', ${state}); return () => holdSdr('${key}', false); }, [${state}]);`)) miss.push(`the ${name} holds`);
  }
  if (!/this\.format = screen\.hdr \? 'rgba16float' : navigator\.gpu\.getPreferredCanvasFormat\(\);/.test(stage) || !/const probe = probeScreen\(\);\s*let screen = chooseScreenRange\(probe\);/.test(stage)) miss.push("the stage's format is the choice's");
  if (!/const hdr = this\.screen\.hdr && direct && !sdrHeld\(\) && \(this\.rangeQuery === null \|\| this\.rangeQuery\.matches\);/.test(stage)) miss.push('the stage reads the holds and the screen it is on now');
  const frameAt = draw.indexOf('gpu.stage?.frame()');
  if (frameAt < 0 || ask > frameAt) miss.push('the stage is asked before the frame takes its texture');
  if (!/if \(top <= 1\.0 && U\.screenGamut < 0\.5\) \{ return finishFrame\(shownOf\(c\), uv, fragGl, markTex\); \}/.test(phys)) miss.push('the SDR finish is the old one');
  check('the painter, the finish, the copies and the stage are wired to the choice (a read of the source)', miss.length === 0, miss.join(' · ') || 'painter before the uniforms, plate and chain told, three taps, the recorder, the cast window, the stage');
}

// ── 5. a half-float frame read back ────────────────────────────────────
{
  /*
    grabFrame's conversion of an HDR screen's frame, on rows built by hand:
    three pixels a row, two rows, each row padded to 32 bytes (24 used), so
    a stride taken as the width rather than the row reads the padding.
    Each pixel's values differ, so a channel or pixel read from the wrong
    place shows. Halves from their bits: 0x3800 is 0.5, 0x4000 is 2,
    0x3400 is 0.25, 0x3c00 is 1, 0xbc00 is -1, 0x0000 is 0, 0x2c00 is 1/16.
  */
  const row = 32, width = 3, height = 2;
  const halves = [
    [[0x3800, 0x4000, 0x3400, 0x3c00], [0x0000, 0x3c00, 0xbc00, 0x3c00], [0x2c00, 0x3800, 0x3c00, 0x3c00]],
    [[0x3c00, 0x3c00, 0x3c00, 0x3c00], [0x3400, 0x2c00, 0x0000, 0x3c00], [0x4000, 0x3800, 0x3400, 0x3c00]],
  ];
  const buf = new Uint8Array(row * height).fill(0xff);
  const view = new DataView(buf.buffer);
  halves.forEach((r, y) => r.forEach((px, x) => px.forEach((h, c) => view.setUint16(y * row + (x * 4 + c) * 2, h, true))));
  const got = Array.from(halfPixels(buf, row, width, height));
  const want = halves.flat().flatMap((px) => px.map((h, c) => (c === 3 ? 255 : Math.round(Math.max(0, Math.min(1, halfToFloat(h))) * 255))));
  const known = [halfToFloat(0x3800), halfToFloat(0x4000), halfToFloat(0x3400), halfToFloat(0xbc00), halfToFloat(0x2c00)].join();
  check('a half-float frame reads back as 8-bit levels clamped at white, row by padded row', got.join() === want.join() && known === '0.5,2,0.25,-1,0.0625',
    `${got.slice(0, 12).join(',')} | ${got.slice(12).join(',')}; halves ${known}`);
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} screenrange checks passed`);
process.exit(failed ? 1 : 0);
