/**
 * Cut Gels under the Camera lens (PLAN 59-20e): `npm run gelslens`.
 *
 * Gels lie on the projector's glass stage with the liquid, so the Camera
 * setting's lens (`cam.draw`) sees through them: its DoF blur, bloom,
 * refraction and grain act on the cut edges just as they do on the liquid.
 *
 * Runs the app's own `makeDraw` (src/engine/frame/draw.ts) with the real
 * `WebGPUCamera`, `WebGPUPostChain` and `GelPass` over a deterministic flat
 * lit plate (scripts/gelslens-entry.ts), checking:
 *  (a) On Classic and Physical, for all three kinds (`gels`, `tiles`, `card`),
 *      `cam.scene` (what `cam.draw` reads) and `camOut` (what `cam.draw` writes,
 *      before `post.gels` or `post.finish`) change colour right where the gel
 *      lies. On main this fails at 0.0% because `post.gels` runs after `cam.draw`.
 *  (b) Optical proof on sharp Black Card hole edges (`cutLift: 0`):
 *      - Bloom spills bright liquid light across the card just outside a hole.
 *      - DoF aperture blur softens the hole edge into the card side.
 *      - Sensor grain moves deep card pixels between two `view.time` frames.
 *  (c) No gel (`cutGels: 0`) leaves `cam.sceneAlt`/`cam.gelPass` unallocated
 *      and produces bytes identical to skipping the gel pass (and to main's
 *      saved baseline bytes when `GELSLENS_COMPARE` is set).
 *  (d) Without Camera (`camera: 0`), `cutGels: 1` still draws through `post.gels`.
 *  (e) On `bgra8unorm` (Metal's swap format), Classic `camera: 1, cutGels: 1`
 *      runs cleanly with zero validation errors and gels present in `camOut`.
 *
 * Env:
 *  - `GELSLENS_SAVE=<path>`: write the `cutGels: 0` baseline JSON (sha256 + base64).
 *  - `GELSLENS_COMPARE=<path>`: compare `cutGels: 0` frames byte-for-byte against `<path>`.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { CUT_FLOATS, CUT_MAX, CUT_UNIFORMS, CUT_DEFAULTS, P_BOX, P_DISC, P_HALF, P_QUARTER, P_TRIANGLE, P_RING, fillGels } from '../src/lib/cutGels.ts';
import { openLab } from './lab.mjs';

const W = 640;
const H = 360;
const TURN = 4.9;
const PLATE_RGB = [0.9, 0.85, 0.8];

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const b64 = (s) => Buffer.from(s, 'base64');
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const pct = (v) => `${(100 * v).toFixed(1)}%`;

function halfToFloat(h) {
  const s = (h & 0x8000) ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const f = h & 0x3ff;
  if (e === 0) return s * 2 ** -14 * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}

/** Pixel RGB readback in logical [R, G, B] order, scaled 0..255 for 8-bit or linear float for rgba16float. */
function readRgb(buf, format, idx) {
  if (format === 'rgba16float') {
    const o = idx * 8;
    return [halfToFloat(buf.readUInt16LE(o)), halfToFloat(buf.readUInt16LE(o + 2)), halfToFloat(buf.readUInt16LE(o + 4))];
  }
  const o = idx * 4;
  if (format === 'bgra8unorm') return [buf[o + 2], buf[o + 1], buf[o]];
  return [buf[o], buf[o + 1], buf[o + 2]];
}

const list = new Float32Array(CUT_MAX * CUT_FLOATS);
const uni = new Float32Array(CUT_UNIFORMS);
const fill = (s, t = TURN, w = W, h = H) => {
  list.fill(NaN);
  const n = fillGels(list, uni, { ...CUT_DEFAULTS, cutGels: 1, ...s }, t, w, h);
  return { n, list: list.slice(0, n * CUT_FLOATS) };
};

/** Signed distance inside (> 0) or outside (< 0) piece `o`, matching wgsl/cutGels.ts. */
function inside(f, o, x, y) {
  const [cx, cy, w, h, a, kind, ring] = f.list.subarray(o, o + 7);
  const dx = x - cx, dy = y - cy;
  const px = Math.cos(a) * dx + Math.sin(a) * dy;
  const py = Math.cos(a) * dy - Math.sin(a) * dx;
  const r = Math.hypot(px, py);
  if (kind === P_BOX) return Math.min(w - Math.abs(px), h - Math.abs(py));
  if (kind === P_DISC) return w - r;
  if (kind === P_RING) return ring - Math.abs(r - w);
  if (kind === P_HALF) return Math.min(w - Math.hypot(px, py + h / 2), py + h / 2);
  if (kind === P_QUARTER) return Math.min(2 * w - Math.hypot(px + w, py + h), px + w, py + h);
  if (kind === P_TRIANGLE) return Math.min(py + h, ((h - py) * w - Math.abs(px) * 2 * h) / Math.hypot(w, 2 * h));
  return NaN;
}

/**
 * Signed distance to the nearest piece boundary at pixel (x, y) on a FLIP_Y=-1
 * texture: row 0 is bottom (y = -hy), matching `plate.draw` and `GEL_PIECES_WGSL`.
 */
function pieceStats(f, x, y, w = W, h = H) {
  const hx = w / h / 2;
  const ux = ((x + 0.5) / w) * 2 * hx - hx;
  const uy = ((y + 0.5) / h) - 0.5;
  let over = 0;
  let maxD = -Infinity;
  let minEdge = Infinity;
  for (let o = 0; o < f.n * CUT_FLOATS; o += CUT_FLOATS) {
    const d = inside(f, o, ux, uy);
    if (d > maxD) maxD = d;
    if (Math.abs(d) < minEdge) minEdge = Math.abs(d);
    if (d > 0) over++;
  }
  return { over, maxD, minEdge };
}

function diffInside(f, aBuf, aFmt, bBuf, bFmt, eps, wantOver = true) {
  let total = 0;
  let changed = 0;
  let sumDelta = 0;
  for (let y = 2; y < H - 2; y += 3) {
    for (let x = 2; x < W - 2; x += 3) {
      const st = pieceStats(f, x, y);
      // Skip pixels near cut edges so edge AA does not blur the interior reading.
      if (st.minEdge < 0.015) continue;
      if (wantOver ? st.over === 0 : st.over > 0) continue;
      const idx = y * W + x;
      const a = readRgb(aBuf, aFmt, idx);
      const b = readRgb(bBuf, bFmt, idx);
      const d = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
      total++;
      sumDelta += d;
      if (d > eps) changed++;
    }
  }
  return { total, changed, frac: total ? changed / total : 0, meanDelta: total ? sumDelta / total : 0 };
}

function byteDiff(a, b) {
  if (a.length !== b.length) return { bytes: Math.max(a.length, b.length), max: 255 };
  let bytes = 0;
  let max = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d) { bytes++; if (d > max) max = d; }
  }
  return { bytes, max };
}

const lab = await openLab({ entry: 'scripts/gelslens-entry.ts' });
try {
  const looks = await lab.page.evaluate(() => window.gelsLensLab.looks());
  const byId = Object.fromEntries(looks.map((l) => [l.id, l.settings]));
  const shot = (spec) => lab.page.evaluate((s) => window.gelsLensLab.shot(s), { width: W, height: H, turn: TURN, plateRgb: PLATE_RGB, ...spec });
  const allErrors = [];
  const trackErrors = (label, r) => {
    for (const e of r.errors) allErrors.push(`${label}: ${e}`);
    return r;
  };

  // ── (a) Classic & Physical: cam.scene and camOut change where the gel lies ──
  const CAM_BASE = { camera: 1, bloom: 0, aperture: 0, refraction: 0, chromaticAberration: 0, focus: 0.85 };
  const modes = [
    { name: 'Classic', lightModel: 0, epsScene: 2, epsOut: 0.008 },
    { name: 'Physical', lightModel: 1, epsScene: 0.01, epsOut: 0.01 },
  ];
  const gelLooks = ['cut-gels', 'gel-tiles', 'black-card'];

  const baselines = {};
  for (const m of modes) {
    const noGel = trackErrors(`${m.name} no-gel`, await shot({ settings: { ...CAM_BASE, lightModel: m.lightModel, cutGels: 0 } }));
    const noGelSkip = trackErrors(`${m.name} no-gel-skip`, await shot({ settings: { ...CAM_BASE, lightModel: m.lightModel, cutGels: 0 }, skipGels: true }));
    const noGelBuf = b64(noGel.final);
    const noGelSkipBuf = b64(noGelSkip.final);
    baselines[`${m.name}-cam`] = { sha256: sha(noGelBuf), b64: noGel.final };
    const noGelDiff = byteDiff(noGelBuf, noGelSkipBuf);
    check(
      `(c) ${m.name} camera with no gel leaves gel pass unallocated and matches skipped-gels byte for byte`,
      !noGel.camAllocatedGels && noGelDiff.bytes === 0,
      `allocated ${noGel.camAllocatedGels}, diff ${noGelDiff.bytes} bytes (max ${noGelDiff.max}), sha256 ${sha(noGelBuf).slice(0, 12)}`,
    );

    const noGelChain = trackErrors(`${m.name} no-gel-chain`, await shot({ settings: { ...CAM_BASE, lightModel: m.lightModel, cutGels: 0 }, postForce: true }));
    const noGelScene = b64(noGelChain.scene);
    const noGelCamOut = b64(noGelChain.camOut);
    for (const id of gelLooks) {
      const s = { ...byId[id], ...CAM_BASE, lightModel: m.lightModel, cutLiquid: 1, cutLift: 0 };
      const withGel = trackErrors(`${m.name} ${id}`, await shot({ settings: s }));
      const f = fill(s);
      // For black card, the card covers where over === 0; for gels/tiles, the pieces cover where over > 0.
      const wantOver = s.cutKind !== 'card';
      const sc = diffInside(f, b64(withGel.scene), withGel.sceneFormat, noGelScene, noGelChain.sceneFormat, m.epsScene, wantOver);
      const co = diffInside(f, b64(withGel.camOut), withGel.camOutFormat, noGelCamOut, noGelChain.camOutFormat, m.epsOut, wantOver);
      const fmtDelta = (v, fmt) => (fmt === 'rgba16float' ? v.toFixed(4) : v.toFixed(1));
      check(
        `(a) ${m.name} ${id}: cam.scene and cam.draw output change colour where the ${wantOver ? 'gel' : 'card'} lies`,
        sc.total > 500 && co.total > 500 && sc.frac > 0.9 && co.frac > 0.9 && co.meanDelta > (withGel.camOutFormat === 'rgba16float' ? 0.05 : 8),
        `scene ${pct(sc.frac)} of ${sc.total} (mean Δ ${fmtDelta(sc.meanDelta, withGel.sceneFormat)}), camOut ${pct(co.frac)} of ${co.total} (mean Δ ${fmtDelta(co.meanDelta, withGel.camOutFormat)})`,
      );
    }
  }

  // Also test no-gel byte-equality when the post chain IS active (stock: 0.6).
  const stockNoGel = trackErrors('Classic stock no-gel', await shot({ settings: { ...CAM_BASE, stock: 0.6, cutGels: 0 } }));
  const stockNoGelSkip = trackErrors('Classic stock no-gel-skip', await shot({ settings: { ...CAM_BASE, stock: 0.6, cutGels: 0 }, skipGels: true }));
  baselines['Classic-cam-stock'] = { sha256: sha(b64(stockNoGel.final)), b64: stockNoGel.final };
  const stockDiff = byteDiff(b64(stockNoGel.final), b64(stockNoGelSkip.final));
  check(
    '(c) Classic camera + stock with no gel matches skipped-gels byte for byte',
    !stockNoGel.camAllocatedGels && stockDiff.bytes === 0,
    `allocated ${stockNoGel.camAllocatedGels}, diff ${stockDiff.bytes} bytes, sha256 ${baselines['Classic-cam-stock'].sha256.slice(0, 12)}`,
  );

  if (process.env.GELSLENS_SAVE) {
    writeFileSync(process.env.GELSLENS_SAVE, JSON.stringify(baselines));
    console.log(`saved baseline no-gel frames to ${process.env.GELSLENS_SAVE}`);
  }
  if (process.env.GELSLENS_COMPARE) {
    const saved = JSON.parse(readFileSync(process.env.GELSLENS_COMPARE, 'utf8'));
    const parts = [];
    let ok = true;
    for (const [k, v] of Object.entries(saved)) {
      const d = byteDiff(b64(baselines[k].b64), b64(v.b64));
      ok &&= d.bytes === 0;
      parts.push(`${k}: ${d.bytes} diff bytes`);
    }
    check('(c) no-gel output is byte-equal to main baseline', ok, parts.join(', '));
  }

  // ── (b) Optical effects hit sharp cut Black Card hole edges ──
  const CARD_BASE = { ...byId['black-card'], ...CAM_BASE, lightModel: 0, cutLiquid: 1, cutLift: 0 };
  const cardF = fill(CARD_BASE);
  // One pixel in piece-unit space (`short = H`).
  const pxUnit = 1 / H;

  const cardPlain = trackErrors('card plain', await shot({ settings: CARD_BASE }));
  const cardBloom = trackErrors('card bloom', await shot({ settings: { ...CARD_BASE, bloom: 1 } }));
  const cardBlur = trackErrors('card blur', await shot({ settings: { ...CARD_BASE, aperture: 1, focus: 0 }, auxHeight: 0.85 }));
  const cardT2 = trackErrors('card time 2', await shot({ settings: { ...CARD_BASE, time: 2 }, time: 2 }));

  const plainBuf = b64(cardPlain.final);
  const bloomBuf = b64(cardBloom.final);
  const blurBuf = b64(cardBlur.final);
  const t2Buf = b64(cardT2.final);

  // Near-edge card band: just outside a hole (`-10 px < maxD < -2.5 px`).
  let bloomN = 0, bloomSum = 0, bloomMax = 0;
  let blurN = 0, blurSum = 0, blurMax = 0;
  let grainN = 0, grainMoved = 0, grainSum = 0;
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const st = pieceStats(cardF, x, y);
      if (st.over > 0) continue; // only black card pixels
      const idx = y * W + x;
      const p = readRgb(plainBuf, cardPlain.format, idx);
      if (st.maxD < -2.5 * pxUnit && st.maxD > -10 * pxUnit) {
        const bl = readRgb(bloomBuf, cardBloom.format, idx);
        const dl = (bl[0] - p[0] + bl[1] - p[1] + bl[2] - p[2]) / 3;
        bloomN++; bloomSum += dl; if (dl > bloomMax) bloomMax = dl;
      }
      if (st.maxD < -1.5 * pxUnit && st.maxD > -6 * pxUnit) {
        const br = readRgb(blurBuf, cardBlur.format, idx);
        const dl = Math.max(Math.abs(br[0] - p[0]), Math.abs(br[1] - p[1]), Math.abs(br[2] - p[2]));
        blurN++; blurSum += dl; if (dl > blurMax) blurMax = dl;
      }
      if (st.maxD < -25 * pxUnit && (x + y) % 3 === 0) {
        const t2 = readRgb(t2Buf, cardT2.format, idx);
        const dl = Math.max(Math.abs(t2[0] - p[0]), Math.abs(t2[1] - p[1]), Math.abs(t2[2] - p[2]));
        grainN++; grainSum += dl; if (dl > 0) grainMoved++;
      }
    }
  }
  const bloomMean = bloomN ? bloomSum / bloomN : 0;
  const blurMean = blurN ? blurSum / blurN : 0;
  const grainFrac = grainN ? grainMoved / grainN : 0;
  const grainMean = grainN ? grainSum / grainN : 0;
  check(
    '(b) camera bloom spills across sharp Black Card hole edges',
    bloomN > 100 && bloomMean > 5 && bloomMax > 15,
    `near-edge card (${bloomN} px): mean lift ${bloomMean.toFixed(2)}/255, max ${bloomMax.toFixed(1)}/255`,
  );
  check(
    '(b) camera DoF aperture blur softens sharp Black Card hole edges',
    blurN > 100 && blurMean > 5 && blurMax > 20,
    `near-edge card (${blurN} px): mean Δ ${blurMean.toFixed(2)}/255, max ${blurMax.toFixed(1)}/255`,
  );
  check(
    '(b) camera sensor grain moves deep Black Card pixels across frames',
    grainN > 500 && grainFrac > 0.25 && grainMean > 0.25,
    `deep card (${grainN} px): ${pct(grainFrac)} moved between time 1 and 2, mean Δ ${grainMean.toFixed(2)}/255`,
  );

  // ── (d) Without Camera, gels still draw through post.gels ──
  const noCamOff = trackErrors('no-cam off', await shot({ settings: { ...byId['cut-gels'], camera: 0, cutGels: 0, cutLiquid: 1, cutLift: 0 } }));
  const noCamOn = trackErrors('no-cam on', await shot({ settings: { ...byId['cut-gels'], camera: 0, cutGels: 1, cutLiquid: 1, cutLift: 0 } }));
  const noCamStats = diffInside(fill({ ...byId['cut-gels'], cutLiquid: 1, cutLift: 0 }), b64(noCamOn.final), noCamOn.format, b64(noCamOff.final), noCamOff.format, 2, true);
  check(
    '(d) without Camera, gels still draw through the post chain',
    noCamStats.total > 500 && noCamStats.frac > 0.9 && noCamStats.meanDelta > 8,
    `${pct(noCamStats.frac)} of ${noCamStats.total} gel px changed (mean Δ ${noCamStats.meanDelta.toFixed(1)}/255)`,
  );

  // ── (e) bgra8unorm (Metal swap format) under Camera ──
  const bgraOff = trackErrors('bgra no-gel', await shot({ format: 'bgra8unorm', settings: { ...CAM_BASE, lightModel: 0, cutGels: 0 }, postForce: true }));
  const bgraOn = trackErrors('bgra cut-gels', await shot({ format: 'bgra8unorm', settings: { ...byId['cut-gels'], ...CAM_BASE, lightModel: 0, cutLiquid: 1, cutLift: 0 } }));
  const bgraStats = diffInside(fill({ ...byId['cut-gels'], cutLiquid: 1, cutLift: 0 }), b64(bgraOn.camOut), bgraOn.camOutFormat, b64(bgraOff.camOut), bgraOff.camOutFormat, 0.008, true);
  check(
    '(e) bgra8unorm stage format draws gels onto cam.scene cleanly before cam.draw',
    bgraOn.errors.length === 0 && bgraStats.total > 500 && bgraStats.frac > 0.9 && bgraStats.meanDelta > 0.05,
    `camOut ${pct(bgraStats.frac)} of ${bgraStats.total} (mean Δ ${bgraStats.meanDelta.toFixed(4)}), errors ${bgraOn.errors.length}`,
  );

  check('no WebGPU validation or uncaptured errors', allErrors.length === 0, allErrors.join(' | ').slice(0, 300));
} finally {
  await lab.close();
}

const bad = checks.filter((ok) => !ok).length;
console.log(`${checks.length - bad}/${checks.length} gels under camera lens checks pass`);
process.exit(bad ? 1 : 0);
