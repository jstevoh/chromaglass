#!/usr/bin/env node
/**
 * The wall's real shape and dome mapping (PLAN 8-draw-d; pointerPlate.ts,
 * engine/pointer.ts, DrawScreen.tsx).
 *
 *   npm run wallshape              # builds, then runs against dist/ and real show server; no GPU
 *
 * Verifies:
 *   1. Default 16:9 (1280×720) Classic lens: Draw opens at 16:9 before any
 *      picture, and wallToPlate / plateAt match rectilinear uvToFluid
 *      unchanged (0.00% diff).
 *   2. 4:3 wall (960×720): Draw resizes to 4:3 once a 4:3 picture arrives,
 *      says "wall 4:3", and drawn taps sent over the relay (marked `wall`)
 *      mapped through the real `attachPagePointer().wallPoint` land within
 *      1% of where the wall mapping puts them (unturned and turned 1 rad).
 *   3. Dome wall (lensType 3 = dome_fisheye, equidistant r = f·θ, and custom
 *      equidistant own lens): Draw marks the dome frame (data-shape="dome",
 *      label includes "dome", circular frame on 1:1 domemaster and dome guide
 *      on 4:3), and drawn points on 16:9, 4:3 and 1:1 walls land within 1%
 *      of where the projector lens pass (src/gpu/wgsl/projectorLens.ts) plus
 *      uvToFluid places them — unturned, turned 1 rad, and via plateAt on the
 *      canvas itself.
 *   4. Vintage singlet barrel distortion (k1 = -0.06): wallPoint matches
 *      Brown–Conrady inverse + uvToFluid within 1%.
 *   5. Non-projector paths stay rectilinear unchanged: camera lens on the
 *      projected show, renderStyle "photo", camera > 0, tank > 0, and Fast
 *      rectilinear lens.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import { build } from 'esbuild';
import { launchChromium, port } from './chromium.mjs';
import { DEFAULT_SETTINGS } from '../src/types.ts';

const NODE_ONLY = process.argv.includes('--node');
const PORT = port(4203, 'WALLSHAPE_PORT');
const KEY = '4321';
const BASE = `http://localhost:${PORT}`;

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const near = (a, b, tol = 0.01) => typeof a === 'number' && Number.isFinite(a) && Math.abs(a - b) <= tol;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

// Independent optics law typed straight from src/gpu/wgsl/projectorLens.ts
// and src/gpu/wgsl/plate/lighting.ts (uvToFluid), matching scripts/lenstypes.mjs.
const STAGE_MM = 285;
const PLATE_SPAN = 1.5;
const DOME_F_MM = 120;
const SINGLET_F_MM = 280;
const SINGLET_K1 = -0.06;

function lensWallToScene(u, v, w, h, { fMm, equidistant, k1 = 0, k2 = 0 }) {
  const aspect = w / Math.max(1, h);
  const sensorMmPerRad = STAGE_MM / Math.max(aspect, 1);
  const radX = (u - 0.5) * aspect;
  const radY = v - 0.5;
  const px = (radX * sensorMmPerRad) / fMm;
  const py = (radY * sensorMmPerRad) / fMm;
  const rd = Math.hypot(px, py);
  let ux = px;
  let uy = py;
  if (rd >= 1e-6 && (k1 !== 0 || k2 !== 0)) {
    let ru = rd;
    for (let i = 0; i < 30; i++) {
      const r2 = ru * ru;
      const r4 = r2 * r2;
      const g = ru * (1 + k1 * r2 + k2 * r4) - rd;
      const gp = Math.max(0.1, 1 + 3 * k1 * r2 + 5 * k2 * r4);
      ru = Math.max(0, ru - g / gp);
    }
    const s = ru / rd;
    ux *= s;
    uy *= s;
  }
  const ru = Math.hypot(ux, uy);
  let rx = ux;
  let ry = uy;
  if (equidistant && ru > 1e-5) {
    const theta = Math.min(ru, 1.55);
    const s = Math.tan(theta) / ru;
    rx *= s;
    ry *= s;
  }
  const back = fMm / sensorMmPerRad;
  return { u: (rx * back) / aspect + 0.5, v: ry * back + 0.5 };
}

function uvToFluidLaw(u, v, w, h, turn = 0, cx = 0.5, cy = 0.5, zoom = 1) {
  const px = (u - 0.5) * w;
  const py = (v - 0.5) * h;
  const c = Math.cos(-turn);
  const s = Math.sin(-turn);
  const rx = c * px - s * py;
  const ry = s * px + c * py;
  const scale = Math.max(w, h) * PLATE_SPAN * zoom;
  return { x: rx / scale + cx, y: ry / scale + cy };
}

function expectedPlate(u, v, w, h, lens = null, turn = 0, cx = 0.5, cy = 0.5, zoom = 1) {
  const s = lens ? lensWallToScene(u, v, w, h, lens) : { u, v };
  return uvToFluidLaw(s.u, s.v, w, h, turn, cx, cy, zoom);
}

// Express error both in plate UV and wall fraction (the tighter bar is wall fraction = plate * PLATE_SPAN * zoom).
function errOf(got, want, zoom = 1) {
  const plateErr = Math.hypot(got.x - want.x, got.y - want.y);
  const wallErr = plateErr * PLATE_SPAN * zoom;
  return { plateErr, wallErr };
}

if (NODE_ONLY) {
  const out = 'node_modules/.cache/wallshape-node.mjs';
  await build({
    stdin: {
      contents: [
        "export { attachPagePointer } from './src/engine/pointer.ts';",
        "export { encodeOwnLens } from './src/lib/lensFile.ts';",
        "export { DEFAULT_SETTINGS } from './src/types.ts';",
        "export { LENS_TYPE_IDS } from './src/lib/lensUi.ts';",
      ].join('\n'),
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
  });
  const WS = await import(`../${out}`);
  globalThis.DOMRect ??= class DOMRect {
    constructor(x = 0, y = 0, w = 0, h = 0) { this.x = x; this.y = y; this.left = x; this.top = y; this.width = w; this.height = h; this.right = x + w; this.bottom = y + h; }
  };
  globalThis.window ??= { addEventListener() {}, removeEventListener() {}, clearInterval() {}, setInterval() { return 0; } };
  globalThis.performance ??= { now: () => 0 };
  const size = { width: 1280, height: 720 };
  let settings = { ...WS.DEFAULT_SETTINGS };
  let turn = 0;
  const fakeCanvas = {
    get width() { return size.width; },
    get height() { return size.height; },
    getBoundingClientRect: () => new DOMRect(0, 0, size.width, size.height),
    addEventListener() {},
    removeEventListener() {},
  };
  const ptr = WS.attachPagePointer(fakeCanvas, {
    shot: () => ({ cx: 0.5, cy: 0.5, zoom: 1 }),
    turn: () => turn,
    layer1View: () => ({ zoom: 1, dx: 0, dy: 0 }),
    settings: () => settings,
    layer: () => 0,
    tool: () => 'drop',
    size: () => size,
    boxed: () => false,
    aim: () => undefined,
    pinchZoom: () => undefined,
  }, { hand() {}, lend() {}, cover() {} }, {
    pinchRef: { current: null },
    aimDragRef: { current: null },
    aimProbeRef: { current: { downs: 0, altDowns: 0, aims: 0, zoom: 1, hasAim: false } },
  });
  const mapAt = (w, h, patch, t, u, v) => {
    size.width = w; size.height = h;
    settings = { ...WS.DEFAULT_SETTINGS, ...patch };
    turn = t;
    return { wall: ptr.wallPoint(u, v, 0, true, false), plate: ptr.plateAt(u * w, (1 - v) * h) };
  };
  const DOME_IDX = WS.LENS_TYPE_IDS.indexOf('dome_fisheye');
  const SINGLET_IDX = WS.LENS_TYPE_IDS.indexOf('vintage_singlet');
  const FAST_IDX = WS.LENS_TYPE_IDS.indexOf('fast');
  const MACRO_IDX = WS.LENS_TYPE_IDS.indexOf('macro_1_1');
  const domeLens = { fMm: DOME_F_MM, equidistant: true };
  let worst = 0;
  for (const [u, v] of [[0.5, 0.5], [0.25, 0.75], [0.8, 0.5], [0.8, 0.8], [0.15, 0.2]]) {
    const got = mapAt(1280, 720, { lensType: 0 }, 0, u, v);
    const want = expectedPlate(u, v, 1280, 720, null, 0);
    worst = Math.max(worst, errOf(got.wall, want).wallErr, errOf(got.plate, want).wallErr);
  }
  check('default 16:9 Classic wall mapping unchanged (0.00% diff)', worst < 1e-6, `worst ${(worst * 100).toFixed(4)}%`);
  worst = 0;
  for (const t of [0, 1.0]) for (const [u, v] of [[0.5, 0.5], [0.25, 0.75], [0.8, 0.5], [0.8, 0.8]]) {
    const got = mapAt(960, 720, { lensType: 0 }, t, u, v);
    const want = expectedPlate(u, v, 960, 720, null, t);
    worst = Math.max(worst, errOf(got.wall, want).wallErr, errOf(got.plate, want).wallErr);
  }
  check('4:3 Classic wall mapping lands within 1% (unturned and turned 1 rad)', worst < 0.01, `worst ${(worst * 100).toFixed(4)}%`);
  for (const [label, w, h, pts] of [
    ['16:9 dome', 1280, 720, [[0.5, 0.5], [0.75, 0.5], [0.8, 0.5], [0.75, 0.75], [0.8, 0.8], [0.85, 0.5]]],
    ['4:3 dome', 960, 720, [[0.5, 0.5], [0.75, 0.5], [0.8, 0.5], [0.75, 0.75], [0.8, 0.8], [0.5, 0.8]]],
    ['1:1 dome', 720, 720, [[0.5, 0.5], [0.75, 0.5], [0.8, 0.5], [0.75, 0.75], [0.8, 0.8], [0.5, 0.8]]],
  ]) {
    let worstWall = 0, worstPlate = 0, worstDetail = '';
    for (const t of [0, 1.0]) for (const [u, v] of pts) {
      const got = mapAt(w, h, { lensType: DOME_IDX }, t, u, v);
      const want = expectedPlate(u, v, w, h, domeLens, t);
      const ew = errOf(got.wall, want).wallErr, ep = errOf(got.plate, want).wallErr;
      if (ew > worstWall) { worstWall = ew; worstDetail = `(${u},${v}) turn=${t}: got (${got.wall.x.toFixed(4)},${got.wall.y.toFixed(4)}) vs want (${want.x.toFixed(4)},${want.y.toFixed(4)})`; }
      worstPlate = Math.max(worstPlate, ep);
    }
    check(`${label}: wallPoint and plateAt land within 1% of equidistant fisheye`, worstWall < 0.01 && worstPlate < 0.01,
      `wallPoint ${(worstWall * 100).toFixed(2)}%, plateAt ${(worstPlate * 100).toFixed(2)}% (wall frac) — ${worstDetail}`);
  }
  const ownDome = WS.encodeOwnLens({
    id: 'own-dome-test', name: 'Test Dome', description: '', from: 'dome_fisheye', actsOn: 'projector',
    mapping: 'equidistant', lampImageMm: [32, 16], focalLengthMm: 140, fNumber: 2.8,
    k1: 0, k2: 0, pupilVignette: 0.1, cos4Power: 1, abbeV: 58, dispersionScale: 0,
    bladeCount: 0, anamorphicSqueeze: 1, petzvalRadiusMm: 0,
    prismFacets: 0, prismApexDeg: 0, prismIndex: 1.5168, prismAbbeV: 64.17, prismCenterWeight: 0,
  });
  const eOwn = errOf(mapAt(720, 720, { lensType: 0, lensOwn: ownDome }, 0, 0.8, 0.8).wall, expectedPlate(0.8, 0.8, 720, 720, { fMm: 140, equidistant: true }, 0)).wallErr;
  check('own equidistant projector lens (lensOwn) lands within 1%', eOwn < 0.01, `err ${(eOwn * 100).toFixed(2)}%`);
  const eS = errOf(mapAt(1280, 720, { lensType: SINGLET_IDX }, 0, 0.85, 0.8).wall, expectedPlate(0.85, 0.8, 1280, 720, { fMm: SINGLET_F_MM, equidistant: false, k1: SINGLET_K1 }, 0)).wallErr;
  check('vintage singlet barrel distortion (k1 = -0.06) lands within 1%', eS < 0.01, `err ${(eS * 100).toFixed(2)}%`);
  const wantRect = expectedPlate(0.8, 0.8, 960, 720, null, 0);
  const notes = [];
  worst = 0;
  for (const [label, patch] of [
    ['camera lens on projected show', { lensType: MACRO_IDX }],
    ['photo renderStyle', { lensType: DOME_IDX, renderStyle: 'photo' }],
    ['camera pass active', { lensType: DOME_IDX, camera: 0.5 }],
    ['tank side view active', { lensType: DOME_IDX, tank: 1 }],
    ['Fast rectilinear lens', { lensType: FAST_IDX }],
  ]) {
    const e = errOf(mapAt(960, 720, patch, 0, 0.8, 0.8).wall, wantRect).wallErr;
    worst = Math.max(worst, e);
    notes.push(`${label} ${(e * 100).toFixed(2)}%`);
  }
  check('non-projector paths keep rectilinear mapping unchanged', worst < 1e-6, notes.join(', '));
  console.log(`\n${total - failed}/${total} checks passed`);
  process.exit(failed ? 1 : 0);
}

const server = spawn(process.execPath, ['server/remote-server.js'], {
  env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' },
  stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
  let said = '';
  server.stdout.on('data', d => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', d => { said += String(d); });
  server.on('exit', c => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
});

const browser = await launchChromium(chromium, { headless: true });
const errors = [];

const bundle = (await build({
  stdin: {
    contents: [
      "export { attachPagePointer } from './src/engine/pointer.ts';",
      "export { PadPictureSender } from './src/lib/padPicture.ts';",
      "export { encodeOwnLens } from './src/lib/lensFile.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { LENS_TYPE_IDS } from './src/lib/lensUi.ts';",
    ].join('\n'),
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true, format: 'iife', globalName: 'WS', write: false, logLevel: 'silent',
})).outputFiles[0].text;

const DISPLAY_KEY = (await (await fetch(`http://127.0.0.1:${PORT}/remote-info.json`)).json()).displayKey;

try {
  // ── Part A: Real attachPagePointer().wallPoint & plateAt ───────────
  const wallPage = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  wallPage.on('pageerror', e => errors.push(`wall: ${e.message}`));
  await wallPage.goto(`${BASE}/remote-info.json`);
  await wallPage.addScriptTag({ content: bundle });

  await wallPage.evaluate(({ url, key }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    Object.assign(canvas.style, { width: '1280px', height: '720px', position: 'fixed', left: '0', top: '0' });
    (document.body ?? document.documentElement).append(canvas);
    window.__canvas = canvas;
    window.__size = { width: 1280, height: 720 };
    window.__settings = { ...window.WS.DEFAULT_SETTINGS };
    window.__turn = 0;
    window.__shot = { cx: 0.5, cy: 0.5, zoom: 1 };
    const sink = { hand: () => {}, lend: () => {}, cover: () => {} };
    const boxes = {
      pinchRef: { current: null },
      aimDragRef: { current: null },
      aimProbeRef: { current: { downs: 0, altDowns: 0, aims: 0, zoom: 1, hasAim: false } },
    };
    const ptr = window.WS.attachPagePointer(canvas, {
      shot: () => window.__shot,
      turn: () => window.__turn,
      layer1View: () => ({ zoom: 1, dx: 0, dy: 0 }),
      settings: () => window.__settings,
      layer: () => 0,
      tool: () => 'drop',
      size: () => window.__size,
      boxed: () => false,
      aim: () => undefined,
      pinchZoom: () => undefined,
    }, sink, boxes);
    window.__ptr = ptr;
    window.__mapWall = (w, h, patch, turn, u, v, reach = false) => {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      window.__size = { width: w, height: h };
      window.__settings = { ...window.WS.DEFAULT_SETTINGS, ...patch };
      window.__turn = turn;
      return {
        wall: ptr.wallPoint(u, v, 0, true, reach),
        plate: ptr.plateAt(u * w, (1 - v) * h),
      };
    };

    const ws = new WebSocket(url);
    window.__ws = ws;
    window.__asked = 0;
    const sender = new window.WS.PadPictureSender((m) => ws.send(JSON.stringify(m)));
    window.__sender = sender;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', role: 'display', key }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === 'pad-picture') { window.__asked++; sender.want(m.width); }
    };
    window.__picSize = null;
    const pic = document.createElement('canvas');
    const paint = () => {
      const ctx = pic.getContext('2d');
      ctx.fillStyle = '#223344';
      ctx.fillRect(0, 0, pic.width, pic.height);
      ctx.fillStyle = '#ff6600';
      ctx.fillRect(pic.width * 0.25, pic.height * 0.25, pic.width * 0.5, pic.height * 0.5);
    };
    const loop = () => {
      if (window.__picSize) {
        const [pw, ph] = window.__picSize;
        if (pic.width !== pw || pic.height !== ph) { pic.width = pw; pic.height = ph; }
        paint();
        sender.tap(pic);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, { url: `ws://localhost:${PORT}/remote-ws`, key: DISPLAY_KEY });

  const idx = (id) => wallPage.evaluate((id) => window.WS.LENS_TYPE_IDS.indexOf(id), id);
  const DOME_IDX = await idx('dome_fisheye');
  const SINGLET_IDX = await idx('vintage_singlet');
  const FAST_IDX = await idx('fast');
  const MACRO_IDX = await idx('macro_1_1');

  const mapAt = (w, h, patch, turn, u, v, reach = false) =>
    wallPage.evaluate((a) => window.__mapWall(...a), [w, h, patch, turn, u, v, reach]);

  // 1. Default 16:9 Classic unchanged.
  {
    const pts = [[0.5, 0.5], [0.25, 0.75], [0.8, 0.5], [0.8, 0.8], [0.15, 0.2]];
    let worst = 0;
    for (const [u, v] of pts) {
      const got = await mapAt(1280, 720, { lensType: 0 }, 0, u, v);
      const want = expectedPlate(u, v, 1280, 720, null, 0);
      worst = Math.max(worst, errOf(got.wall, want).wallErr, errOf(got.plate, want).wallErr);
    }
    check('default 16:9 Classic wall mapping unchanged (0.00% diff)', worst < 1e-6, `worst ${(worst * 100).toFixed(4)}%`);
  }

  // 2. 4:3 Classic (unturned and turned 1 rad).
  {
    const pts = [[0.5, 0.5], [0.25, 0.75], [0.8, 0.5], [0.8, 0.8]];
    let worst = 0;
    for (const turn of [0, 1.0]) {
      for (const [u, v] of pts) {
        const got = await mapAt(960, 720, { lensType: 0 }, turn, u, v);
        const want = expectedPlate(u, v, 960, 720, null, turn);
        worst = Math.max(worst, errOf(got.wall, want).wallErr, errOf(got.plate, want).wallErr);
      }
    }
    check('4:3 Classic wall mapping lands within 1% (unturned and turned 1 rad)', worst < 0.01, `worst ${(worst * 100).toFixed(4)}%`);
  }

  // 3. Dome fisheye across 16:9, 4:3, and 1:1 (both wallPoint and plateAt, unturned and turned 1 rad).
  const domeLens = { fMm: DOME_F_MM, equidistant: true };
  for (const [label, w, h, pts] of [
    ['16:9 dome', 1280, 720, [[0.5, 0.5], [0.75, 0.5], [0.8, 0.5], [0.75, 0.75], [0.8, 0.8], [0.85, 0.5]]],
    ['4:3 dome', 960, 720, [[0.5, 0.5], [0.75, 0.5], [0.8, 0.5], [0.75, 0.75], [0.8, 0.8], [0.5, 0.8]]],
    ['1:1 dome', 720, 720, [[0.5, 0.5], [0.75, 0.5], [0.8, 0.5], [0.75, 0.75], [0.8, 0.8], [0.5, 0.8]]],
  ]) {
    let worstWall = 0;
    let worstPlate = 0;
    let worstDetail = '';
    for (const turn of [0, 1.0]) {
      for (const [u, v] of pts) {
        const got = await mapAt(w, h, { lensType: DOME_IDX }, turn, u, v);
        const want = expectedPlate(u, v, w, h, domeLens, turn);
        const ew = errOf(got.wall, want).wallErr;
        const ep = errOf(got.plate, want).wallErr;
        if (ew > worstWall) {
          worstWall = ew;
          worstDetail = `(${u},${v}) turn=${turn}: got (${got.wall.x.toFixed(4)},${got.wall.y.toFixed(4)}) vs want (${want.x.toFixed(4)},${want.y.toFixed(4)})`;
        }
        worstPlate = Math.max(worstPlate, ep);
      }
    }
    check(`${label}: wallPoint and plateAt land within 1% of equidistant fisheye`,
      worstWall < 0.01 && worstPlate < 0.01,
      `wallPoint ${(worstWall * 100).toFixed(2)}%, plateAt ${(worstPlate * 100).toFixed(2)}% (wall frac) — ${worstDetail}`);
  }

  // 4. Custom own equidistant dome lens (lensOwn) and vintage singlet barrel distortion (k1 = -0.06).
  {
    const ownDome = await wallPage.evaluate(() => window.WS.encodeOwnLens({
      id: 'own-dome-test', name: 'Test Dome', description: '', from: 'dome_fisheye', actsOn: 'projector',
      mapping: 'equidistant', lampImageMm: [32, 16], focalLengthMm: 140, fNumber: 2.8,
      k1: 0, k2: 0, pupilVignette: 0.1, cos4Power: 1, abbeV: 58, dispersionScale: 0,
      bladeCount: 0, anamorphicSqueeze: 1, petzvalRadiusMm: 0,
      prismFacets: 0, prismApexDeg: 0, prismIndex: 1.5168, prismAbbeV: 64.17, prismCenterWeight: 0,
    }));
    const got = await mapAt(720, 720, { lensType: 0, lensOwn: ownDome }, 0, 0.8, 0.8);
    const want = expectedPlate(0.8, 0.8, 720, 720, { fMm: 140, equidistant: true }, 0);
    const e = errOf(got.wall, want).wallErr;
    check('own equidistant projector lens (lensOwn) lands within 1%', e < 0.01, `err ${(e * 100).toFixed(2)}%`);

    const gotS = await mapAt(1280, 720, { lensType: SINGLET_IDX }, 0, 0.85, 0.8);
    const wantS = expectedPlate(0.85, 0.8, 1280, 720, { fMm: SINGLET_F_MM, equidistant: false, k1: SINGLET_K1 }, 0);
    const eS = errOf(gotS.wall, wantS).wallErr;
    check('vintage singlet barrel distortion (k1 = -0.06) lands within 1%', eS < 0.01, `err ${(eS * 100).toFixed(2)}%`);
  }

  // 5. Non-projector paths stay rectilinear unchanged.
  {
    const want = expectedPlate(0.8, 0.8, 960, 720, null, 0);
    const cases = [
      ['camera lens on projected show', { lensType: MACRO_IDX }],
      ['photo renderStyle', { lensType: DOME_IDX, renderStyle: 'photo' }],
      ['camera pass active', { lensType: DOME_IDX, camera: 0.5 }],
      ['tank side view active', { lensType: DOME_IDX, tank: 1 }],
      ['Fast rectilinear lens', { lensType: FAST_IDX }],
    ];
    let worst = 0;
    const notes = [];
    for (const [label, patch] of cases) {
      const got = await mapAt(960, 720, patch, 0, 0.8, 0.8);
      const e = errOf(got.wall, want).wallErr;
      worst = Math.max(worst, e);
      notes.push(`${label} ${(e * 100).toFixed(2)}%`);
    }
    check('non-projector paths keep rectilinear mapping unchanged', worst < 1e-6, notes.join(', '));
  }

  // ── Part B: Real DrawScreen over the relay ─────────────────────────
  const heard = [];
  const laptop = new WebSocket(`ws://127.0.0.1:${PORT}/remote-ws`);
  let snapshot = { settings: { ...DEFAULT_SETTINGS, layerCount: 1, lensType: 0 }, activePresetId: 'classic', isActive: true, isAutomated: false, overlaysVisible: true, blackout: false };
  const sendState = () => laptop.send(JSON.stringify({ type: 'state', state: snapshot }));
  await new Promise((resolve, reject) => { laptop.once('open', resolve); laptop.once('error', reject); });
  laptop.send(JSON.stringify({ type: 'hello', role: 'display', key: DISPLAY_KEY }));
  sendState();
  laptop.on('message', (raw) => {
    const m = JSON.parse(String(raw));
    if (m.type === 'request-state') sendState();
    else heard.push(m);
  });
  const setState = (patch) => {
    snapshot = { ...snapshot, ...patch, settings: { ...snapshot.settings, ...(patch.settings ?? {}) } };
    sendState();
  };

  async function openRemote(vw, vh) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15_000);
    page.on('pageerror', e => errors.push(`remote ${vw}×${vh}: ${e.message}`));
    const cdp = await ctx.newCDPSession(page);
    const tapAt = async (x, y) => {
      const pt = [{ x, y, id: 0, radiusX: 4, radiusY: 4, force: 0.5 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
    for (let t = 0; t < 10_000; t += 200) {
      if (await page.locator('[data-testid="remote-draw"][data-linked="true"]').count()) break;
      await wait(200);
    }
    return { ctx, page, tapAt, box: () => page.getByTestId('draw-wall').boundingBox() };
  }

  for (const [label, vw, vh] of [['phone', 390, 844], ['iPad', 1180, 820]]) {
    await wallPage.evaluate(() => { window.__picSize = null; });
    setState({ settings: { lensType: 0 } });
    const d = await openRemote(vw, vh);
    const { page } = d;

    // Default 16:9 before any picture.
    const b0 = await d.box();
    const shape0 = await page.getByTestId('draw-wall').getAttribute('data-shape');
    check(`${label}: default before first picture is 16:9 rect`,
      near(b0.width / b0.height, 16 / 9, 0.02) && (await page.getByTestId('draw-wall').innerText()).includes('wall 16:9') && shape0 !== 'dome',
      `${b0.width.toFixed(0)}×${b0.height.toFixed(0)}, shape=${shape0}`);

    // 4:3 picture.
    await wallPage.evaluate(() => { window.__picSize = [960, 720]; });
    for (let t = 0; t < 10_000; t += 150) {
      if ((await page.getByTestId('draw-wall').innerText()).includes('wall 4:3')) break;
      await wait(150);
    }
    const b43 = await d.box();
    const tapU = 0.75, tapV = 0.75;
    let n = heard.length;
    await d.tapAt(b43.x + tapU * b43.width, b43.y + (1 - tapV) * b43.height);
    await wait(300);
    const d43 = heard.slice(n).find(m => m.type === 'drop');
    const mapped43 = d43 ? (await mapAt(960, 720, { lensType: 0 }, 0, d43.x, d43.y)).wall : null;
    const want43 = expectedPlate(tapU, tapV, 960, 720, null, 0);
    const err43 = mapped43 ? errOf(mapped43, want43).wallErr : Infinity;
    check(`${label}: 4:3 picture gives 4:3 frame and tap at (${tapU},${tapV}) lands within 1%`,
      near(b43.width / b43.height, 4 / 3, 0.02) && d43?.wall === true && err43 < 0.01,
      `${b43.width.toFixed(0)}×${b43.height.toFixed(0)}, msg=${d43 ? `${d43.x.toFixed(3)},${d43.y.toFixed(3)}` : 'none'}, err ${(err43 * 100).toFixed(2)}%`);

    // 4:3 dome.
    setState({ settings: { lensType: DOME_IDX } });
    await wait(400);
    const shapeDome43 = await page.getByTestId('draw-wall').getAttribute('data-shape');
    const textDome43 = await page.getByTestId('draw-wall').innerText();
    const guide43 = await page.getByTestId('draw-dome-guide').count();
    n = heard.length;
    await d.tapAt(b43.x + 0.8 * b43.width, b43.y + (1 - 0.8) * b43.height);
    await wait(300);
    const dd43 = heard.slice(n).find(m => m.type === 'drop');
    const mappedD43 = dd43 ? (await mapAt(960, 720, { lensType: DOME_IDX }, 0, dd43.x, dd43.y)).wall : null;
    const wantD43 = expectedPlate(0.8, 0.8, 960, 720, domeLens, 0);
    const errD43 = mappedD43 ? errOf(mappedD43, wantD43).wallErr : Infinity;
    check(`${label}: 4:3 dome shows dome frame and tap at (0.8,0.8) lands within 1%`,
      shapeDome43 === 'dome' && textDome43.includes('wall 4:3') && textDome43.includes('dome') && guide43 === 1 && errD43 < 0.01,
      `shape=${shapeDome43}, guide=${guide43}, text="${textDome43.trim()}", err ${(errD43 * 100).toFixed(2)}%`);

    // 1:1 domemaster dome.
    await wallPage.evaluate(() => { window.__picSize = [720, 720]; });
    for (let t = 0; t < 10_000; t += 150) {
      if ((await page.getByTestId('draw-wall').innerText()).includes('wall 1:1')) break;
      await wait(150);
    }
    const b11 = await d.box();
    const radius11 = await page.getByTestId('draw-wall').evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    const shapeDome11 = await page.getByTestId('draw-wall').getAttribute('data-shape');
    const textDome11 = await page.getByTestId('draw-wall').innerText();
    n = heard.length;
    await d.tapAt(b11.x + 0.8 * b11.width, b11.y + (1 - 0.8) * b11.height);
    await wait(300);
    const dd11 = heard.slice(n).find(m => m.type === 'drop');
    const mappedD11 = dd11 ? (await mapAt(720, 720, { lensType: DOME_IDX }, 0, dd11.x, dd11.y)).wall : null;
    const wantD11 = expectedPlate(0.8, 0.8, 720, 720, domeLens, 0);
    const errD11 = mappedD11 ? errOf(mappedD11, wantD11).wallErr : Infinity;
    check(`${label}: 1:1 dome is a circular dome frame and tap at (0.8,0.8) lands within 1%`,
      near(b11.width / b11.height, 1, 0.02) && shapeDome11 === 'dome' && textDome11.includes('dome') && radius11 >= b11.width * 0.45 && errD11 < 0.01,
      `${b11.width.toFixed(0)}×${b11.height.toFixed(0)}, r=${radius11.toFixed(0)}, shape=${shapeDome11}, text="${textDome11.trim()}", err ${(errD11 * 100).toFixed(2)}%`);

    await d.ctx.close();
  }

  laptop.close();
} catch (e) {
  check('ran to the end', false, String(e?.stack ?? e).slice(0, 400));
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
stop();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
