#!/usr/bin/env node
/**
 * What the page hands the rays is the scene the physics has (PLAN 52-13j, 52-13n, 52-13l-2).
 *
 *   npm run raycontract                              (every line; red on main until all three are built)
 *   npm run raycontract -- --owed=specks,oil,wall    (as checks.json runs it until then)
 *
 * The native Mac app's ray tracer (mac/Sources/ChromaGlassRay) draws whatever
 * scene the page hands it in the fields (src/lib/rays.ts, `encodeRayFields`;
 * the app's reader is RayFields.swift). `npm run raytrace` holds the tracer to
 * the laws and, on a Mac, the app's reader to the page's bytes. What it cannot
 * say is whether the scene handed over is the plate's physics: a tracer drawing
 * exactly what it is given draws a wrong scene faithfully. Three things the
 * plate has are missing from the scene or wrong in it, each found by 52-13d's
 * thread and each a plan item with no check until this one. They are the
 * page's half of the work, held here in node (seconds, any machine); what the
 * app does with them is the Mac's to show (`npm run raytrace`, Claude's).
 *
 *   A. [specks] The foam's satellite bubbles as spheres (52-13j). The solver's
 *      specks of air (lib/satellites.ts, 47b-8) live in a GPU buffer of
 *      SATELLITE_MAX, two vec4 a speck (gpu/wgsl/satellites.ts's `Sat`: x, y
 *      in plate uv, the radius in metres, its age; its generation, alive,
 *      contact, fading). The scene has the bubble list's spheres and none of
 *      these, and reelreader reads the rays' picture as having no small detail
 *      (0 specks a frame for the owner's film's 449). A speck is a small sphere
 *      of air like any bubble, so it sits as one does (`bubbleCentreZ`, the
 *      page's one rule for how a sphere of air rides a liquid of that depth),
 *      at its own radius in metres (it is a radius already, not a share of the
 *      dish as a bubble's is), and only the live ones are there.
 *      The input, as a build must take it: `satellites`, the buffer read back
 *      whole (Float32Array, eight floats a speck), in `encodeRayFields`'s input.
 *
 *   B. [oil] Oil on water as two surfaces (52-13n). The plate's Physical
 *      surface (gpu/wgsl/plateSurface.ts, 52-4) reads the solver's
 *      SurfaceHeight as the oil's layer under the top, metres thick, and lays
 *      two interfaces: air over oil at the top, oil over water that thickness
 *      below it, each medium with its own Cauchy index (water 1.324 + 3046/λ²,
 *      oil held to the house oil's 1.47 at 589 nm with 4900/λ² of dispersion).
 *      The rays' live fields send the same field as the liquid's top
 *      (`raysFrame` in src/engine/frame/rays.ts, `heights: sh`): with a drop of
 *      oil 0.4 mm thick in the middle of the dish, the liquid is drawn 0.4 mm
 *      deep there and 0 m deep everywhere else, all water. The tracer holds two
 *      layers (RayScene.layers, the upper first, each with the media above and
 *      below it, and RayScene.media, Cauchy's a and b with the share of the dye
 *      each carries); the page has to hand it both and the media.
 *
 *   C. [wall] The dish's round wall (52-13l-2). The plate draws the lead dish
 *      as a disc (wgsl plate layer0's `dishToPlate`: the edge at plate uv 0.5
 *      from the middle), and under Dish Spread the stage round it is in view;
 *      the rays' scene is a square plate the dish's width across
 *      (RayScene.plate), so past the disc they draw liquid and dye where the
 *      plate draws the stage. The dish's edge is a real wall, glass, from the
 *      floor up past the liquid's top (52-13t's ring of grain is the same
 *      wall), at the disc's radius: the solver's own rim (lib/satellites.ts's
 *      DISH_RIM, 0.495 of the plate) to the drawn disc's 0.5.
 *
 * B and C add to what the bytes carry, and their layout is the build's to
 * choose with RayFields.swift. So this check reads them through the page's own
 * reader of the bytes, which a build exports beside the encoder as the
 * Swift reader's twin:
 *
 *   decodeRayFields(bytes: Uint8Array) -> {
 *     dish, depth,                                    metres
 *     spheres: [{ x, y, z, r, inside }],              metres; inside 0 is air
 *     media:   [{ a, b, dye }],                       Cauchy a, b in nm²; 0 is air
 *     layers:  [{ side, heights, above, below }],     the upper first; heights metres, side² of them
 *     wall:    { radius, height, medium } | null,     metres; medium an index into media
 *   }
 *
 * It reads bytes only, so what it returns is what crossed: each body is
 * decoded from a copy after another body has been encoded (a reader that
 * hands back the encoder's last input from its own state reads the wrong
 * one), and on every body its dish, depth and spheres are held to this
 * check's own reader of the layout written in rays.ts's comment (line 7), so
 * a decoder that drops or moves today's fields is seen too. Its agreement
 * with RayFields.swift is NOT held here and not yet anywhere: `npm run
 * raytrace` 7 feeds the Mac's reader a body and counts its bubbles, motion
 * and lamps, never layers, media or a wall. Owed on the Mac with the build:
 * raytrace feeds this check's line 3 and 5 bodies to `cgray-probe live` and
 * compares Swift's layers, media, wall and sphere count with
 * `decodeRayFields`. Line 8 is its tripwire: once the page has a reader,
 * raytrace.mjs has to name it.
 *
 * The live specks. The buffer is the glint pass's (gpu/glint.ts holds it, not
 * the solver), so the frame hands `raysFrame` a read of it as a fifth argument,
 * `specks: () => Promise<Float32Array | null>`, the buffer read back whole as
 * the lab's `satellites` read does; line 4 calls it so.
 *
 * Not held: which medium carries the dye besides the water. The solver's dye
 * is one field, and a show's oil colours are oil-soluble dyes in the oil; how
 * the one field splits between the two layers is the build's to argue in its
 * item, so only the water's share (the page's dyeStrength) is held.
 *
 *   0. the control: the bubble list's spheres are read back from the bytes
 *      where the bubbles were written, a share of the dish × the dish, sat by
 *      `bubbleCentreZ`, filled with air; a body with no satellites handed over
 *      is the body it was (held always: what the satellites are added to)
 *   1. [specks] each live speck of the buffer is a sphere at its place on the
 *      plate in metres, its own radius in metres, sat by `bubbleCentreZ`, air
 *      inside; a dead speck (alive 0) is none; the bubbles still come first;
 *      in a 0.2 m dish 2 mm deep and in a 0.25 m one 3 mm deep (the body's
 *      dish and depth, not the house's constants)
 *   2. [specks] a full plate is a body the app takes: MAX_BUBBLES bubbles and
 *      SATELLITE_MAX live specks are every one of them, under the tracer's
 *      maxSpheres (RayRenderer.swift, read from its text: RayFields.swift
 *      refuses a whole body with more)
 *   3. [oil] an oil layer handed to the encoder (`oil`, metres thick, a square
 *      grid) comes back as two layers: the top as it was handed (a dome here,
 *      so a lower layer laid from the level depth misses), air above it and oil
 *      below; the oil's underside the layer's thickness under the top (held
 *      between the floor and the top), oil above it and water below; each
 *      medium's index the law's at 450, 589 and 650 nm to 1e-3; the water
 *      carries the dye at the strength the page chose
 *   4. [oil] the live fields: `raysFrame` on a solver whose SurfaceHeight is a
 *      0.4 mm oil drop (a stand-in solver, as the frame calls it) sends a level
 *      top at the dish's depth and the drop's underside 0.4 mm under it, not
 *      the drop as the liquid's top; [specks] and the same call, handed the
 *      six specks' buffer as its fifth argument, sends the four live ones
 *      after the frame's three bubbles. Held always: the call sends a body
 *   5. [wall] every body has the dish's wall: round about the dish's middle at
 *      the disc's radius (0.495 to 0.5025 of the dish), glass (BK7's Cauchy fit,
 *      n 1.5167 at 589 nm, to 2e-3), from the floor up past the liquid's top;
 *      whole, framed and spread alike (the wall is there whether or not the
 *      view shows it)
 *   6. the need, held always: under Dish Spread the view the page sends is
 *      taller than the dish (`rayView`, the plate's own `dishToPlate`), so the
 *      stage round the wall is in the picture
 *   7. held always once rays.ts exports `decodeRayFields`: it reads every body
 *      it is handed here without throwing, and its dish, depth and spheres are
 *      this check's own reading of the same bytes
 *   8. held always once it exists: scripts/raytrace.mjs names it (the Mac's
 *      line above, owed with the build)
 * And held always: RayRenderer.swift's maxSpheres is read (line 2's bar).
 *
 * (D) Foam cells as clipped spheres, PLAN 52-13g: lines 9 to 13b, written and
 * argued in scripts/raycontractCells.mjs (this file is near the size where
 * new code goes beside it), run from here on this check's own helpers.
 *
 *   9. the control, held always: pressed bubbles reach the body as whole
 *      spheres that cross (the old path the cells replace), where they were
 *      written; a bubble apart crosses none; the raft's seven cross as twelve
 *      pairs and six threes
 *  9b. the control for 11b and 13: three unequal bubbles in mutual touch sit
 *      at three heights and cross as three pairs and one three, no wall half
 *      way between its centres, the line the three walls share leaning and
 *      inside all three; a bubble wholly inside another crosses nothing
 *  9c. the control for 12b and 13b: the raft's bytes with one sphere moved
 *      0.6 mm in them read back moved, still crossing as before, its wall
 *      with the middle somewhere else
 *  10. [cells] two pressed pairs (equal, and a 4 mm bubble against a 1.6 mm
 *      one at another height) and a bubble apart: each pressed sphere carries
 *      exactly one plane, its normal along the line of centres to 1e-5, its
 *      offset the meeting circle's to 2e-7 m, the same film from both sides;
 *      the bubble apart carries none
 *  11. [cells] a raft, one bubble with six equal neighbours 1.5 radii away:
 *      the middle carries six planes each half the spacing out, each outer one
 *      three, twenty-four in all, to the same bars
 *  11b. [cells] the unequal three: two planes on each, on its own meeting
 *      circles (a plane half way between the centres is off by up to 1.3 mm);
 *      the bubble inside another and the one round it carry none
 *  12. [cells] the live path: `raysFrame` handed the pressed pairs as its
 *      view's bubbles sends the same walls. Held always: it sends their five
 *      spheres
 *  12b. [cells] the walls cross in the bytes: read from line 9c's moved
 *      bytes, the walls are still the raft's as it was encoded. A reader that
 *      works the walls out from the spheres it reads puts them where the moved
 *      sphere asks (0.3 mm and 6° off), and the Mac's tracer, which reads only
 *      the bytes, would have been sent none
 *  13. [borders] the raft has six borders and the unequal three one, one per
 *      three cells in mutual touch, each on the line its three walls share (to
 *      2e-7 m), along it (to 1e-6), its point inside all three cells, with a
 *      radius above nothing and under its cells'; the pairs have none
 *  13b. [borders] and the borders cross in the bytes, as 12b's walls do
 * Lines 9 to 13b print before 7 and 8, which sum up every body read.
 *
 * Owed lines print as owed while what they ask for is measured absent: no
 * speck reaches the body (A); the live fields send the oil's layer as the
 * liquid's top, or the page has no reader that returns two layers (B); the
 * page's reader returns no wall (C); no sphere the reader returns carries a
 * plane, or no scene a border (D). The PR that builds one takes its id out
 * of --owed in scripts/checks.json and never edits a line or a bar.
 *
 * Numbers typed here from the laws, not read from the files under test:
 * Cauchy's water 1.324 + 3046/λ² (n_D 1.3328, the fit lib/optics.ts cites),
 * the house oil 1.47 at 589 nm with b 4900 nm², BK7 n_d 1.5168 (Schott) with
 * b 4200. A build that reads more of the solver than the dye, the velocity and
 * SurfaceHeight in `raysFrame` adds it to the stand-in solver of line 4 (an
 * unknown read throws there, and the line says so).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { cellLines } from './raycontractCells.mjs';

const IDS = ['specks', 'oil', 'wall', 'cells', 'borders'];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/* Each id's absence is measured below, from what the bytes carry, before its lines are judged. */
const absent = { specks: false, oil: false, wall: false, cells: false, borders: false };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};
const p3 = (v) => (Number.isFinite(v) ? Number(v).toPrecision(3) : String(v));

mkdirSync('node_modules/.cache', { recursive: true });
const bundle = async (out, opts) => {
  const r = await build({ bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'warning', ...opts });
  writeFileSync(out, r.outputFiles[0].text);
  return import(`../${out}?${Date.now()}`);
};
const L = await bundle('node_modules/.cache/raycontract-lib.mjs', {
  stdin: {
    contents: [
      "export * from './src/lib/rays.ts';",
      "export { SATELLITE_MAX } from './src/lib/satellites.ts';",
      "export { MAX_BUBBLES } from './src/lib/bubbles.ts';",
    ].join('\n'),
    resolveDir: '.', loader: 'ts',
  },
});
/*
  The frame's own step, with the two things a node process has not got
  stood in: the solver's class (so a stand-in passes its `instanceof`) and
  the Metal projector's bridge (open, drawing). Everything else is the file.
*/
const F = await bundle('node_modules/.cache/raycontract-frame.mjs', {
  entryPoints: ['src/engine/frame/rays.ts'],
  plugins: [{
    name: 'stand-ins',
    setup(b) {
      b.onResolve({ filter: /\/gpu\/fluid$/ }, () => ({ path: 'fluid', namespace: 'stand-in' }));
      b.onResolve({ filter: /\/lib\/metalProjector$/ }, () => ({ path: 'metal', namespace: 'stand-in' }));
      b.onLoad({ filter: /^fluid$/, namespace: 'stand-in' }, () => ({ loader: 'js', contents: 'export class WebGPUFluid {}\nglobalThis.__raycontractFluid = WebGPUFluid;' }));
      b.onLoad({ filter: /^metal$/, namespace: 'stand-in' }, () => ({ loader: 'js', contents: 'export const metalProjectorState = () => ({ open: true });\nexport const metalRaysDrawing = () => true;\nexport const askMetalRays = () => {};' }));
    },
  }],
});
const MAX_SPHERES = Number(/static let maxSpheres\s*=\s*(\d+)/.exec(readFileSync('mac/Sources/ChromaGlassRay/RayRenderer.swift', 'utf8'))?.[1] ?? NaN);
const decode = typeof L.decodeRayFields === 'function' ? L.decodeRayFields : null;
const DISH = 0.2, DEPTH = 0.002, SIDE = 64;
let SPECKS = null, LIVE = [];

/* This check's own reader of the bytes, from the layout written in rays.ts's comment over `encodeRayFields`. */
function readBody(bytes) {
  const h = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hs = h.getUint32(8, true), ds = h.getUint32(12, true), ms = h.getUint32(16, true), n = h.getUint32(20, true);
  const f = new Float32Array(bytes.buffer, bytes.byteOffset + L.RAY_FIELDS_HEADER, hs * hs + ds * ds * 4 + ms * ms * 2 + n * 8);
  let o = 0;
  const heights = hs ? f.slice(o, o + hs * hs) : null; o += hs * hs;
  o += ds * ds * 4 + ms * ms * 2;
  const spheres = [];
  for (let i = 0; i < n; i++, o += 8) spheres.push({ x: f[o], y: f[o + 1], z: f[o + 2], r: f[o + 3], ior: f[o + 6], inside: f[o + 7] });
  return { magic: h.getUint32(0, true), hs, heights, dish: h.getFloat32(32, true), depth: h.getFloat32(36, true), spheres };
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* Three bubbles, a stand-in for the list the plate is handed: x, y in plate uv, r a share of the dish, a spare. */
const BUBBLES = [[0.42, 0.47, 0.004], [0.55, 0.6, 0.011], [0.3, 0.62, 0.02]];
const bubbles = (list = BUBBLES) => ({ packed: new Float32Array(list.flatMap((b) => [...b, 1])), count: list.length });
const clearDye = (side = 8) => ({ side, data: new Float32Array(side * side * 4) });
const encode = (extra = {}) => L.encodeRayFields({ frame: 1, lamp: 'bright', heights: null, dye: clearDye(), vel: null, travel: 0, bubbles: bubbles(), dyeStrength: 1, ...extra });
const sphereOk = (s, x, y, r, dish = DISH, depth = DEPTH) => near(s.x, (x - 0.5) * dish, 1e-6) && near(s.y, (y - 0.5) * dish, 1e-6) && near(s.r, r, 1e-7) && near(s.z, L.bubbleCentreZ(r, depth), 1e-7) && s.inside === 0;
check('RayRenderer.swift\'s maxSpheres is read (line 2\'s bar)', Number.isFinite(MAX_SPHERES), String(MAX_SPHERES));

/* ── 0. the control ─────────────────────────────────────────────────── */
{
  const plain = encode(), b = readBody(plain);
  const at = BUBBLES.every(([x, y, r], i) => b.spheres[i] && sphereOk(b.spheres[i], x, y, r * DISH));
  const none = encode({ satellites: new Float32Array(0) });
  const same = none.byteLength === plain.byteLength && none.every((v, i) => v === plain[i]);
  check('0. the control: the bubble list\'s spheres are read back where they were written (a share of the dish × the dish, sat by bubbleCentreZ, air inside), and a body handed no specks is the body it was',
    b.magic === L.RAY_FIELDS_MAGIC && b.spheres.length === BUBBLES.length && at && same,
    `${b.spheres.length} spheres of ${BUBBLES.length}; first at ${p3(b.spheres[0]?.x)}, ${p3(b.spheres[0]?.y)}, ${p3(b.spheres[0]?.z)} m, r ${p3(b.spheres[0]?.r)} m; with an empty speck buffer ${same ? 'the same bytes' : 'other bytes'}`);
}

/* ── 1, 2. the satellites (52-13j) ──────────────────────────────────── */
{
  // Six specks as the buffer holds them (gpu/wgsl/satellites.ts `Sat`): four alive (one still fading in), two dead.
  const specks = [
    { x: 0.31, y: 0.44, a: 220e-6, alive: 1, fading: 0 },
    { x: 0.52, y: 0.38, a: 410e-6, alive: 1, fading: 0 },
    { x: 0.66, y: 0.71, a: 690e-6, alive: 1, fading: 1 },
    { x: 0.45, y: 0.55, a: 300e-6, alive: 0, fading: 0 },
    { x: 0.6, y: 0.25, a: 520e-6, alive: 1, fading: 0 },
    { x: 0.2, y: 0.8, a: 0, alive: 0, fading: 0 },
  ];
  const buf = new Float32Array(specks.length * 8);
  specks.forEach((s, i) => buf.set([s.x, s.y, s.a, 1.2, 3, s.alive, 0.4, s.fading], i * 8));
  SPECKS = buf;
  const live = specks.filter((s) => s.alive);
  LIVE = live;
  const arm = (dish, depth) => {
    const b = readBody(encode({ satellites: buf, dish, depth }));
    const extra = b.spheres.slice(BUBBLES.length);
    const found = live.filter((s) => extra.some((q) => sphereOk(q, s.x, s.y, s.a, dish, depth)));
    const bubblesFirst = BUBBLES.every(([x, y, r], i) => b.spheres[i] && sphereOk(b.spheres[i], x, y, r * dish, dish, depth));
    const sharedR = extra.find((q) => near(q.r, live[0].a * dish, 1e-9));
    return { n: b.spheres.length, ok: extra.length === live.length && found.length === live.length && bubblesFirst, found: found.length, sharedR, none: b.spheres.length === BUBBLES.length };
  };
  const a = arm(DISH, DEPTH), w = arm(0.25, 0.003);
  absent.specks = a.none && w.none;
  owedCheck('specks', '1. each live speck of the satellites\' buffer is a sphere of air at its place in metres, its own radius in metres, sat by bubbleCentreZ; a dead one is none; the bubbles come first; in a 0.2 m dish 2 mm deep and a 0.25 m one 3 mm deep',
    a.ok && w.ok,
    `${a.n} spheres for ${BUBBLES.length} bubbles and ${live.length} live specks of ${specks.length}; ${a.found} specks where the buffer puts them in the 0.2 m dish, ${w.found} in the 0.25 m one${a.sharedR || w.sharedR ? ' (one has its radius taken as a share of the dish)' : ''}`);

  const big = Array.from({ length: L.MAX_BUBBLES }, (_, i) => [0.2 + 0.6 * ((i % 12) / 11), 0.2 + 0.6 * (Math.floor(i / 12) / 11), 0.003]);
  const all = new Float32Array(L.SATELLITE_MAX * 8);
  for (let i = 0; i < L.SATELLITE_MAX; i++) all.set([0.1 + 0.8 * ((i % 91) / 90), 0.1 + 0.8 * (Math.floor(i / 91) / 90), 200e-6 + 500e-6 * ((i * 37) % 101) / 100, 2, 1, 1, 0, 0], i * 8);
  const full = readBody(encode({ bubbles: bubbles(big), satellites: all }));
  const want = L.MAX_BUBBLES + L.SATELLITE_MAX;
  owedCheck('specks', `2. a full plate is a body the app takes: ${L.MAX_BUBBLES} bubbles and ${L.SATELLITE_MAX} live specks are all there, under the tracer's ${MAX_SPHERES} spheres`,
    Number.isFinite(MAX_SPHERES) && want <= MAX_SPHERES && full.spheres.length === want,
    `${full.spheres.length} spheres of ${want}; RayRenderer.maxSpheres ${MAX_SPHERES} (RayFields.swift refuses a whole body past it)`);
}

/* ── 3, 4. oil on water (52-13n) ────────────────────────────────────── */
// The law's indices, typed: Cauchy's n = a + b/λ², λ in nm.
const N_WATER = (nm) => 1.324 + 3046 / (nm * nm);
const N_OIL = (nm) => 1.47 + 4900 * (1 / (nm * nm) - 1 / (589 * 589));
const N_GLASS = (nm) => 1.5168 + 4200 * (1 / (nm * nm) - 1 / (587.6 * 587.6));
const nOf = (m, nm) => m.a + m.b / (nm * nm);
const LINES = [450, 589, 650];
const indexMiss = (m, law) => (m ? Math.max(...LINES.map((nm) => Math.abs(nOf(m, nm) - law(nm)))) : Infinity);
// A 0.4 mm oil drop of 0.15 of the dish's radius in the middle, nothing round it; a dome of a top, 2 mm at the rim to 2.3 in the middle.
const OIL_T = 0.0004;
const grid = (fn) => { const d = new Float32Array(SIDE * SIDE); for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) d[j * SIDE + i] = fn((i + 0.5) / SIDE - 0.5, (j + 0.5) / SIDE - 0.5); return d; };
const oilT = grid((x, y) => (Math.hypot(x, y) < 0.15 ? OIL_T : 0));
const dome = grid((x, y) => DEPTH + 0.0003 * Math.max(0, 1 - (Math.hypot(x, y) / 0.5) ** 2));
/* Cells well inside the drop and well outside it, where a layer's height is what the law says without an edge's sampling to argue over. */
const cells = []; for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const r = Math.hypot((i + 0.5) / SIDE - 0.5, (j + 0.5) / SIDE - 0.5); if (r < 0.11 || (r > 0.2 && r < 0.45)) cells.push([i, j]); }
const layerAtUV = (ly, i, j) => { const s = ly.side; return ly.heights[Math.min(s - 1, Math.floor(((j + 0.5) / SIDE) * s)) * s + Math.min(s - 1, Math.floor(((i + 0.5) / SIDE) * s))]; };
/* How two layers stand against the top and the drop that made them: the worst miss over the cells, metres, and what each medium is. */
function twoLayers(scene, top) {
  const out = { layers: scene?.layers?.length ?? 0, topMiss: Infinity, underMiss: Infinity, media: '', ok: false };
  if (!scene || out.layers < 2) return out;
  const [up, lo] = scene.layers, m = scene.media ?? [];
  let tMiss = 0, uMiss = 0;
  for (const [i, j] of cells) {
    const k = j * SIDE + i, t = Math.min(oilT[k], top[k]);
    tMiss = Math.max(tMiss, Math.abs(layerAtUV(up, i, j) - top[k]));
    uMiss = Math.max(uMiss, Math.abs(layerAtUV(lo, i, j) - Math.max(0, top[k] - t)));
  }
  const air = m[up.above], oil = m[up.below], water = m[lo.below];
  const airOk = air && near(air.a, 1, 1e-6) && near(air.b, 0, 1e-6);
  const oilMiss = indexMiss(oil, N_OIL), waterMiss = indexMiss(water, N_WATER);
  out.topMiss = tMiss; out.underMiss = uMiss;
  out.media = `air ${airOk ? 'over' : 'NOT over'} the top; oil's index off the law by ${p3(oilMiss)}, water's by ${p3(waterMiss)}`;
  out.dye = water?.dye;
  out.ok = tMiss < 1e-7 && uMiss < 1e-7 && airOk && lo.above === up.below && oilMiss < 1e-3 && waterMiss < 1e-3;
  return out;
}
let decodeErr = '';
const decodeErrs = [], disagree = [];
/* The page's reader on a copy of `bytes`, read after another body was encoded; its dish, depth and spheres against this check's own reading. */
const tryDecode = (bytes, what) => {
  if (!decode) return null;
  const copy = Uint8Array.from(bytes);
  encode({ satellites: SPECKS, dish: 0.3, depth: 0.001 });
  let s;
  try { s = decode(copy); } catch (e) { decodeErr = String(e?.message ?? e); decodeErrs.push(`${what}: ${decodeErr}`); return null; }
  const mine = readBody(bytes), sp = s?.spheres ?? [];
  const same = s && near(s.dish, mine.dish, 1e-7) && near(s.depth, mine.depth, 1e-7) && sp.length === mine.spheres.length
    && mine.spheres.every((q, i) => ['x', 'y', 'z', 'r'].every((k) => near(sp[i][k], q[k], 1e-9)) && sp[i].inside === q.inside);
  if (!same) disagree.push(what);
  return s;
};
{
  const s = tryDecode(encode({ heights: { side: SIDE, data: dome }, oil: { side: SIDE, data: oilT }, dyeStrength: 2.2 }), 'line 3');
  const got = twoLayers(s, dome);
  absent.oil = !decode || (!!s && got.layers < 2);
  owedCheck('oil', '3. an oil layer handed over comes back as two surfaces: the top as handed (air over oil), the oil\'s underside its thickness under it (oil over water), each medium\'s index Cauchy\'s at 450, 589 and 650 nm to 1e-3, the dye in the water',
    got.ok && near(got.dye, 2.2, 1e-6),
    !decode ? 'rays.ts exports no decodeRayFields, the page\'s reader of the bytes' : !s ? `decodeRayFields threw: ${decodeErr}` :
      `${got.layers} layer(s)${got.layers >= 2 ? `; top off by ${p3(got.topMiss)} m, underside off by ${p3(got.underMiss)} m (bar 1e-7); ${got.media}; the water carries ${p3(got.dye)} of the dye (2.2 handed)` : ''}`);
}
{
  // The live step, on a stand-in solver whose SurfaceHeight is the drop (as gpu/fluid/reads.ts hands it back), and whose dye and velocity are still.
  const Fluid = globalThis.__raycontractFluid;
  const solver = Object.assign(Object.create(Fluid.prototype), {
    readField: async () => new Float32Array(SIDE * SIDE * 4),
    readSurfaceHeight: async () => ({ n: SIDE, data: oilT.slice() }),
  });
  let sent = null;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => { sent = init?.body; return { ok: true }; };
  const view = { settings: { rays: 2, raysLamp: 0 }, cellClock: 0, bubbles: { count: BUBBLES.length }, bubblePack: bubbles() };
  try {
    F.raysFrame(view, [{ gpu: solver }], 1, undefined, async () => SPECKS.slice());
    for (let t = 0; t < 100 && !sent; t++) await new Promise((r) => setTimeout(r, 5));
  } finally { globalThis.fetch = realFetch; }
  const bytes = sent ? new Uint8Array(sent.buffer ?? sent, sent.byteOffset ?? 0, sent.byteLength) : null;
  const mine = bytes ? readBody(bytes) : null;
  // What main does: the drop's field sent as the one surface, so the liquid stands 0.4 mm deep in the drop and at the glass round it.
  const dropAsTop = !!mine?.heights && mine.hs === SIDE && mine.heights.every((v, k) => near(v, oilT[k], 1e-9));
  if (dropAsTop) absent.oil = true;
  const level = new Float32Array(SIDE * SIDE).fill(DEPTH);
  check('4. held: raysFrame on the stand-in solver sends a body', !!bytes, bytes ? `${bytes.byteLength} bytes` : `nothing sent (a read the stand-in solver has not got?): ${F.rayStats ? `${F.rayStats.errors} error(s)` : ''}`);
  const got = twoLayers(bytes ? tryDecode(bytes, 'line 4') : null, level);
  owedCheck('oil', '4. the live fields of a dish with an oil drop on it (raysFrame, its SurfaceHeight the drop\'s 0.4 mm) are a level top at the dish\'s depth and the drop\'s underside 0.4 mm under it, not the drop as the liquid\'s top',
    !!bytes && !dropAsTop && got.ok,
    !bytes ? `raysFrame sent nothing (a read the stand-in solver has not got?): ${F.rayStats ? `${F.rayStats.errors} error(s)` : ''}`
      : dropAsTop ? `the drop's layer is sent as the liquid's top: the liquid is ${p3(OIL_T * 1000)} mm deep in the drop and 0 m deep round it, all water`
        : `${got.layers} layer(s); top off by ${p3(got.topMiss)} m, underside off by ${p3(got.underMiss)} m; ${got.media || (decode ? '' : 'no decodeRayFields')}`);
  // The live specks: the frame's three bubbles first, then the buffer's four live ones where line 1 puts them.
  const sp = mine?.spheres ?? [];
  const firstOk = BUBBLES.every(([x, y, r], i) => sp[i] && sphereOk(sp[i], x, y, r * DISH));
  const liveFound = LIVE.filter((q) => sp.slice(BUBBLES.length).some((o) => sphereOk(o, q.x, q.y, q.a)));
  if (sp.length > BUBBLES.length) absent.specks = false;
  owedCheck('specks', '4. and the same live call, handed the six specks\' buffer as its fifth argument, sends the four live ones after the frame\'s three bubbles',
    !!bytes && firstOk && sp.length === BUBBLES.length + LIVE.length && liveFound.length === LIVE.length,
    `${sp.length} spheres sent, ${liveFound.length} of ${LIVE.length} live specks where the buffer puts them`);
}

/* ── 5, 6. the dish's wall (52-13l-2) ───────────────────────────────── */
{
  const views = {
    whole: undefined,
    framed: L.rayView({ width: 1920, height: 1080, cx: 0.62, cy: 0.4, zoom: 2.5, rotation: 0.4 }),
    spread: L.rayView({ width: 1920, height: 1080, cx: 0.5, cy: 0.5, zoom: 1, rotation: 0, dishSpread: 1 }),
  };
  const misses = [];
  let anyWall = false;
  for (const [name, view] of Object.entries(views)) {
    const s = tryDecode(encode({ view, heights: { side: SIDE, data: dome } }), `line 5 ${name}`);
    const w = s?.wall, glass = w && s.media?.[w.medium];
    if (w) anyWall = true;
    const gMiss = indexMiss(glass, N_GLASS);
    const ok = !!w && w.radius >= 0.495 * DISH && w.radius <= 0.5025 * DISH && w.height >= DEPTH + 0.0003 && gMiss < 2e-3;
    if (!ok) misses.push(`${name}: ${!decode ? 'no decodeRayFields' : !s ? `threw ${decodeErr}` : !w ? 'no wall' : `radius ${p3(w.radius)} m, ${p3(w.height)} m high, glass off the law by ${p3(gMiss)}`}`);
  }
  absent.wall = !decode || (decodeErrs.length === 0 && !anyWall);
  owedCheck('wall', `5. every body has the dish's round wall: at the disc's radius (${p3(0.495 * DISH)} to ${p3(0.5025 * DISH)} m), glass (Cauchy, n 1.5167 at 589 nm, to 2e-3), from the floor up past the liquid's top; whole, framed and spread`,
    misses.length === 0, misses.length ? misses.join('; ') : 'all three');
  const tall = views.spread.span;
  check('6. the need, held: under Dish Spread the view the page sends is taller than the dish, so the stage round its wall is in the picture',
    tall > 1.2, `the picture ${p3(tall)} dishes tall (span), the dish 1`);
}

/* ── 9–13b. foam cells as clipped spheres (52-13g), in raycontractCells.mjs ── */
await cellLines({ L, F, SIDE, DISH, check, owedCheck, absent, decode, decodeErrs, lastDecodeErr: () => decodeErr, encode, readBody, tryDecode, bubbles, sphereOk, near, p3 });

if (decode) {
  check('7. held: the page\'s reader reads every body handed it, and its dish, depth and spheres are this check\'s own reading of the same bytes',
    decodeErrs.length === 0 && disagree.length === 0, decodeErrs.length ? `threw on ${decodeErrs.join('; ')}` : disagree.length ? `read otherwise on ${disagree.join(', ')}` : 'every body');
  check('8. held: scripts/raytrace.mjs names decodeRayFields (the Mac\'s reader held to the page\'s, owed with the build)',
    /decodeRayFields/.test(readFileSync('scripts/raytrace.mjs', 'utf8')), 'grep of scripts/raytrace.mjs');
}
const bad = checks.filter((c) => !c).length;
console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} ok${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(bad ? 1 : 0);
