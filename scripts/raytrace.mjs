#!/usr/bin/env node
/**
 * The ray tracer holds to the laws (PLAN 52-13c).
 *
 *   npm run raytrace              everything (a Mac with ray tracing; under the Mac lock on the owner's)
 *   npm run raytrace -- --core    lines 0 to 0i only (with 10's page half), what a machine with no Metal can hold (it needs g++)
 *   npm run raytrace -- --bench   also print each tier's milliseconds on this Mac (a report, not a bar)
 *
 * The native Mac app's ray tracer (mac/Sources/ChromaGlassRay) draws bubbles and
 * drops as real shapes and follows light through them. A ray tracer is easy to get
 * plausibly wrong: a normal flipped, a medium not handed on at a surface, a share of
 * the light counted twice, and the picture is still a pretty bubble. So each line
 * asks the finished picture for a number the physics fixes, worked out here on the
 * CPU from src/lib/optics.ts by code that shares nothing with the tracer but the
 * laws themselves:
 *
 *   0. Resources/optics.msl is the shared optics' own text (scripts/opticsmsl.mjs),
 *      not a copy that has drifted.
 *   1. Metal returns the CPU's answer for every shared law, case for case, to 1e-4:
 *      the bar `npm run optics` holds the WGSL twin to.
 *   2. Still water over the lamp passes what Fresnel leaves after three faces (air
 *      to water, water to glass, glass to air), band by band: the tracer's
 *      bookkeeping of light, with nothing bent to hide behind.
 *   3. An air bubble under water is a diverging lens, so over a small lamp it is
 *      dark but for a bright core where the bend is still inside the lamp's cone.
 *      The core's radius is geometry: found here by walking one ray through a sphere
 *      with the CPU's Snell, found in the picture as where the brightness falls to
 *      half. And the wall outside the core is dark, and the water beside the bubble
 *      is as bright as line 2's.
 *   4. Colours part: blue bends more, so the core is smaller in blue than in red, by
 *      what Cauchy's index says. A tracer with one index for all light draws the
 *      same bubble and fails here.
 *   5. A bubble's dome mirrors a lamp in the colour Airy's sum gives its film: the
 *      inside of the picture's brightest patch against the CPU's filmRgb at the
 *      angle the CPU's own mirror finds, at two thicknesses of different colours,
 *      and the patch as many pixels as that mirror says. This is the line that
 *      found a path's end wiping the first surface's reflection: every dome was
 *      drawn without its lamp, and the picture was still a pretty bubble.
 *   6. The denoiser earns its milliseconds: 32 frames of one path a pixel through
 *      MetalFX are nearer the long-averaged reference than one raw frame, by half,
 *      and its very first frame, with no history to lean on, is already nearer
 *      than the raw frame it was given. A Mac with no denoiser fails this line
 *      unless it is told so (`-- --no-denoiser`): a line that quietly does not
 *      run reads as green. And what it adds up helps (52-13i, scripts/raydenoise.mjs):
 *      32 frames are no farther from the reference than its first one (6b; they were
 *      farther by half), they keep the edges a plain mean keeps (6c), and the frames
 *      look through as many places in a pixel as the scaler asks for (6d).
 *   0c. (runs anywhere) The page's reader (`decodeRayFields`, PLAN 52-13n) puts
 *      an off-centre drop of oil under its own cell and not under its
 *      reflections, and the comparison line 7 uses to hold the app's reading of
 *      an oil body to the page's agrees with the page's own scene and names each
 *      of eleven wrong ones (among them the grid mirrored or transposed).
 *   0d to 0m. (run anywhere) What the denoiser is told is right, read off the kernel's own
 *      text compiled for this machine (scripts/raycpu.mjs, 52-13i): it compiles, and
 *      its depth, normal, passed share and mirrored share are the geometry's and the
 *      law's (0d, 0f), a bubble under the water among them (0e); every sample of
 *      a frame looks where the frame says (0g); the colours of a sample share the
 *      rays they agree on without moving a bit of the picture (0h, 52-13h); and the
 *      two readings lines 6b, 6c and 11 lean on tell soft from noisy (0i).
 *      The same text then draws the foam: the walls between pressed bubbles (0j,
 *      52-13g-2), the liquid thread where three of them meet, over oil and through the
 *      water's level too (0k, 52-13o), and the glinting specks as the small round films
 *      they are (0l, 52-13o). 0m asks the question line 14 asks, of a thread drawn right
 *      and of threads drawn wrong, so that line is known to see them. The Mac's own
 *      half of the foam is lines 12 to 14, in scripts/raytraceCells.mjs.
 *   7. The app's own path draws the page's fields (PLAN 52-13d): a body of fields
 *      written by the page's encoder (src/lib/rays.ts) is read by the app's reader
 *      (RayFields.swift), laid out, lit, given its motion and finished to the BGRA
 *      bytes the projector is handed (`cgray-probe live`). Every bubble written is
 *      read back, the reader turns the liquid's travel into traced-pixel motion at
 *      the units and signs it states, the lamps light it as the physics says
 *      (bright field lights most of the picture and dark field little of it but
 *      not none: the rims), and the lamp seen through a red-absorbing wash is blue
 *      (the dye is in, and the bytes are in their order). Line 0b, anywhere: the
 *      body is as long as its header says, its values are where the app reads them,
 *      a bubble sits in the liquid by its size, and the finish's dials (52-13q) ride
 *      after the spheres without moving a byte before them.
 *   8. The finish is the plate's (PLAN 52-13q): over still, clear liquid in bright
 *      field the lamp is metered to the white and shown as the plate shows its own
 *      lamp, at the top under Classic (from below to 250: the clip cuts the noise
 *      above it), 224 at Light 1, scaled by the dimmer, the tail's
 *      dials read by the app's reader. Line 1 holds the curve itself to the plate's
 *      CPU twin (toneCurve), case for case.
 *   9. Dark field over still, clear liquid is black: no lamp, and no lamp's mirror
 *      image in the liquid, is in view (52-13w's ring was the ring over the dish,
 *      mirrored).
 *  10. The rays frame what the plate frames (PLAN 52-13l). Line 0b, anywhere: the
 *      view the page sends (`rayView`) is the plate shader's own map from the screen
 *      to the plate, `uvToFluid` (its camera: centre, Macro Zoom, turn) and
 *      `dishToPlate` (a spread dish), worked out here from the WGSL's text at points
 *      over the screen, and it rides in the header's four spare words, which a body
 *      without one leaves zero. On the Mac: a wash over the plate's upper part only,
 *      framed on its edge, fills the picture's top half and not its bottom; turned a
 *      quarter on the turntable it fills the side the plate shader's own sums say;
 *      the liquid's travel is turned and scaled into pixels by the same view; a
 *      camera that panned is motion of its own; and a framed view keeps its lamps,
 *      the bright field's white and dark field's black over clear liquid.
 *  11. The denoiser reads the motion it is told (PLAN 52-13p): bubbles moving a known
 *      step a frame are drawn where they have got to, across and up, nearer the
 *      reference there than when it is told no motion or the opposite one.
 *
 * What a first review found this check would have let through (2026-11-28), each
 * now closed: a NaN among Metal's answers was forgotten by the next finite one;
 * a run with no Mac under it printed "all 1 ok"; a Mac with no denoiser skipped
 * line 6 and still summed to green; line 6 set 32 denoised frames against one
 * raw frame and so could not tell a denoiser from a running mean (the first
 * frame is asked now, and the plain mean of the same 32 frames is printed
 * beside it for scale); a law's name the kernel did not know came back as 0;
 * and line 5 never said its two films ask for two colours.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { cases, mslSource, MSL_PATH } from './opticsmsl.mjs';
import { plateSource } from './plateSource.mjs';
import { rayCpuLines } from './raycpu.mjs';
import { cellLines } from './raytraceCells.mjs';
import { readingLines, stillLines, walkLines, movingLines } from './raydenoise.mjs';

const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok }); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const done = () => { const bad = checks.filter((c) => !c.ok).length; console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} ok`); process.exit(bad ? 1 : 0); };
const p3 = (v) => v.toPrecision(3);

check('0. optics.msl is the shared optics, rewritten and not retyped', readFileSync(MSL_PATH, 'utf8') === await mslSource(), MSL_PATH);

const raysLib = 'node_modules/.cache/raytrace-rays.mjs';
await build({ stdin: { contents: "export * from './src/lib/rays.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: raysLib, logLevel: 'warning' });
const RAYS = await import(`../${raysLib}`);
// Forty bubbles from 0.4 to 4 mm on a grid over the middle of the dish, a dye wash, and a slow stir:
// what line 7 draws, written by the page's own encoder.
// `wash(u, v)` says where the wash lies (line 10 lays it over part of the plate only), `bubbles` false leaves them out.
const fieldsBody = ({ clear = false, finish, view, wash = () => true, bubbles = !clear, travel = 0.002 } = {}) => {
  const n = bubbles ? 40 : 0, packed = new Float32Array(n * 4), side = 64;
  for (let i = 0; i < n; i++) { const r = (0.0004 + 0.0036 * (i / (n - 1))) / RAYS_DISH; packed.set([0.3 + 0.4 * ((i % 8) / 7), 0.35 + 0.3 * (Math.floor(i / 8) / 4), r, 1], i * 4); }
  const dye = new Float32Array(side * side * 4), vel = new Float32Array(side * side * 4);
  for (let i = 0; i < side * side; i++) {
    const u = ((i % side) + 0.5) / side, v = (Math.floor(i / side) + 0.5) / side;
    dye.set(clear || !wash(u, v) ? [0, 0, 0, 0] : [0.4, 0.2, 0.05, 0], i * 4); vel.set([0.5, -0.25, 0, 0], i * 4);
  }
  return RAYS.encodeRayFields({ frame: 1, lamp: 'dark', heights: null, dye: { side, data: dye }, vel: { side, data: vel }, travel, bubbles: { packed, count: n }, dyeStrength: 1, finish, view });
};
const RAYS_DISH = 0.2;
{
  const b = fieldsBody(), h = new DataView(b.buffer);
  const floats = h.getUint32(8, true) ** 2 + h.getUint32(12, true) ** 2 * 4 + h.getUint32(16, true) ** 2 * 2 + h.getUint32(20, true) * 8;
  // The values read back where the app reads them: one dye texel (absorbance through 2 mm, a metre's worth),
  // one motion pair (velocity times the travel), the first bubble's centre and radius in metres. The length
  // alone is the encoder agreeing with itself; these are what was written, at the offsets RayFields.swift takes.
  const f = new Float32Array(b.buffer, RAYS.RAY_FIELDS_HEADER), ds = h.getUint32(12, true), ms = h.getUint32(16, true);
  const mo = ds * ds * 4, so = mo + ms * ms * 2, near = (a, x) => Math.abs(a - x) <= 1e-6 * Math.max(1, Math.abs(x));
  const r0 = 0.0004, wrote = near(f[0], 0.4 / 0.002) && near(f[2], 0.05 / 0.002) && f[3] === 0 && near(f[mo], 0.5 * 0.002) && near(f[mo + 1], -0.25 * 0.002)
    && near(f[so], (0.3 - 0.5) * RAYS_DISH) && near(f[so + 1], (0.35 - 0.5) * RAYS_DISH) && near(f[so + 3], r0) && near(f[so + 2], RAYS.bubbleCentreZ(r0, 0.002));
  check('0b. the fields carry what was written where the app reads it', wrote, `dye ${p3(f[0])} /m (0.4 over 2 mm), motion ${p3(f[mo])}, ${p3(f[mo + 1])} uv, first bubble at ${p3(f[so])}, ${p3(f[so + 1])} m, radius ${p3(f[so + 3])} m`);
  const depth = 0.002, small = RAYS.bubbleCentreZ(0.0005, depth), big = RAYS.bubbleCentreZ(0.004, depth);
  check('0b. the fields\' body is as long as its header says, and a bubble sits in the liquid by its size',
    h.getUint32(0, true) === RAYS.RAY_FIELDS_MAGIC && b.byteLength === RAYS.RAY_FIELDS_HEADER + floats * 4 && small < depth && small + 0.0005 > depth && Math.abs(big - depth) < 1e-9,
    `${b.byteLength} bytes for ${floats} floats; a 0.5 mm bubble's centre ${(small * 1000).toFixed(2)} mm up in 2 mm of liquid (a cap above), a 4 mm one is half a dome, its centre on the waterline at ${(big * 1000).toFixed(1)} mm`);
}
{
  // The finish's tail (52-13q): after the spheres, where RayFields.swift looks once the body is read, the magic,
  // the dimmer and the knee as written; a body asked for none has none, so an older app's reading is unchanged.
  const plain = fieldsBody(), b = fieldsBody({ finish: { dimmer: 0.6, knee: 0.75 } }), t = new DataView(b.buffer, plain.byteLength);
  const wrote = b.byteLength === plain.byteLength + RAYS.RAY_FINISH_BYTES && t.getUint32(0, true) === RAYS.RAY_FINISH_MAGIC
    && Math.abs(t.getFloat32(4, true) - 0.6) < 1e-7 && Math.abs(t.getFloat32(8, true) - 0.75) < 1e-7 && b.subarray(0, plain.byteLength).every((x, i) => x === plain[i]);
  check('0b. the finish\'s dials ride after the spheres, and the body before them is the body without them', wrote,
    `${b.byteLength - plain.byteLength} bytes more; dimmer ${p3(t.getFloat32(4, true))}, knee ${p3(t.getFloat32(8, true))} read back`);
}
{
  // 10, the page's half (52-13l). The plate shader's own maps from the screen to layer 0's plate, read off
  // wgsl/plate.ts's text and written out here, not imported from rays.ts: `uvToFluid` (a screen pixel's offset from
  // the middle, turned by -rotation0, over 1.5 times the longer side over camZoom, plus camCenter) and, with the
  // dishes spread, `dishToPlate` (the lead dish's disc, its centre right of the middle, its radius opening from the
  // frame's diagonal to 0.98..0.66 of its height). `rayView` must give the same plate uv at every screen point as
  // centre + R(-turn) (offset in heights) × span, which is what the app's camera draws (RayView.plate).
  const plateText = plateSource();
  const sawShader = /p \/ \(scale \* 128\.0 \* U\.camZoom\) \+ U\.camCenter/.test(plateText) && /let scale = max\(U\.resolution\.x, U\.resolution\.y\) \* 1\.5 \/ 128\.0;/.test(plateText)
    && /vec2f\(0\.5 \+ 0\.144 \* sp \/ aspect, 0\.5 - 0\.02 \* sp\)/.test(plateText) && /mix\(0\.98, 0\.66, sp\)/.test(plateText);
  const turnBy = (t, x, y) => [Math.cos(-t) * x - Math.sin(-t) * y, Math.sin(-t) * x + Math.cos(-t) * y];
  const uvToFluid = (U, sx, sy) => {
    const [px, py] = turnBy(U.rotation, (sx - 0.5) * U.width, (sy - 0.5) * U.height), k = Math.max(U.width, U.height) * 1.5 * U.zoom;
    return [px / k + U.cx, py / k + U.cy];
  };
  const dishToPlate = (U, sx, sy) => {
    const sp = U.dishSpread, a = U.width / U.height, cen = [0.5 + 0.144 * sp / a, 0.5 - 0.02 * sp];
    const cover = Math.sqrt(a * a + 1) * 1.02, t = Math.min(1, sp / 0.1), open = t * t * (3 - 2 * t);
    const rad = cover + ((0.98 + (0.66 - 0.98) * sp) - cover) * open;
    const [dx, dy] = turnBy(U.rotation, (sx - cen[0]) * a / (rad * 0.5), (sy - cen[1]) / (rad * 0.5));
    return [0.5 + dx * 0.5, 0.5 + dy * 0.5];
  };
  const cases = [
    { width: 1920, height: 1080, cx: 0.5, cy: 0.5, zoom: 1, rotation: 0 },
    { width: 1920, height: 1080, cx: 0.37, cy: 0.61, zoom: 6.5, rotation: 0.83 },
    { width: 800, height: 1280, cx: 0.55, cy: 0.45, zoom: 2, rotation: -2.4 },
    { width: 1920, height: 1080, cx: 0.5, cy: 0.5, zoom: 1, rotation: 0.4, dishSpread: 0.05 },
    { width: 1600, height: 1000, cx: 0.5, cy: 0.5, zoom: 1, rotation: 1.9, dishSpread: 0.6 },
  ];
  let worst = 0;
  for (const U of cases) {
    const v = RAYS.rayView(U), a = U.width / U.height, shader = (U.dishSpread ?? 0) > 0.001 ? dishToPlate : uvToFluid;
    for (const [sx, sy] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1], [0.3, 0.8]]) {
      const want = shader(U, sx, sy), [ox, oy] = turnBy(v.turn, (sx - 0.5) * a * v.span, (sy - 0.5) * v.span);
      worst = Math.max(worst, Math.hypot(v.cx + ox - want[0], v.cy + oy - want[1]));
    }
  }
  const rest = RAYS.rayView(cases[0]);
  check('0b. the view sent is the plate shader\'s own map from the screen to the plate (its camera, its turn, a spread dish)', sawShader && worst < 1e-6 && Math.abs(rest.span - 1080 / (1920 * 1.5)) < 1e-9,
    `${cases.length} framings at 6 screen points each, worst ${worst.toExponential(1)} plate uv apart (bar 1e-6); at rest on 16:9 the picture's height is ${p3(rest.span)} of the dish${sawShader ? '' : '; the WGSL no longer reads as written here: rewrite this line from it'}`);
  // The four words: 28 the turn, 44 and 48 the centre, 52 the span; zero in a body with none, so an older reading is the whole dish.
  const view = { cx: 0.37, cy: 0.61, span: 0.25, turn: 0.83 }, b = fieldsBody({ view }), h = new DataView(b.buffer), plain = new DataView(fieldsBody().buffer);
  const near = (x, y) => Math.abs(x - y) < 1e-6;
  check('0b. the view rides in the header\'s four spare words, zero in a body without one',
    near(h.getFloat32(28, true), 0.83) && near(h.getFloat32(44, true), 0.37) && near(h.getFloat32(48, true), 0.61) && near(h.getFloat32(52, true), 0.25)
      && [28, 44, 48, 52].every((o) => plain.getUint32(o, true) === 0) && b.byteLength === plain.byteLength,
    `turn ${p3(h.getFloat32(28, true))}, centre ${p3(h.getFloat32(44, true))}, ${p3(h.getFloat32(48, true))}, span ${p3(h.getFloat32(52, true))}`);
}
// 0c. Oil on water as two surfaces (PLAN 52-13n). The page sends the oil as its own tail and says, through its own
// reader `decodeRayFields`, what scene those bytes are: the top (air over oil) and the oil's underside (oil over
// water), each medium with its Cauchy pair. The app's reader, RayFields.swift, has to make the same scene of the
// same bytes, and line 7 on the Mac asks `cgray-probe live` for the layers and media it built and holds them to the
// page's. `sameScene` is that comparison, written here so that it is itself held before a Mac is asked anything:
// a comparison that agreed with everything would pass an app that read the thickness as the top, which is the bug
// 52-13n was. So it is shown the page's own scene as a report (it must agree) and reports each wrong in one way an
// app could be wrong (it must name each). The report's shape is what the probe is to print:
// `layers: [{ side, above, below, heights: [metres, row by row] }]`, upper first, and `media: [[A, B, dye], ...]`.
//
// The drop and the dome are off the middle, off both axes and off both diagonals on purpose. The first body had
// them centred, as raycontract's line 3 has its drop, and a review's control showed what that lets through: a
// reader that mirrors the oil left to right, or top to bottom, or swaps rows for columns, builds the same scene of
// a centred round drop and every line passed. Here the drop's cell and its three reflections are four different
// cells, the oil is under one of them only, and the page's own reader is held to that (the cell is typed here,
// not read back from the reader) before the app's is held to the page's.
const OIL_SIDE = 64, OIL_DROP = [0.62, 0.41], OIL_THICK = 0.0004, OIL_CONTROL = 0.0012, OIL_DEPTH = 0.002;
const oilCell = (u, v) => Math.floor(v * OIL_SIDE) * OIL_SIDE + Math.floor(u * OIL_SIDE);
/** An oil body: `live` is the shape the app is sent while it plays (no heights, so a level top, and the finish's
 *  tail before the oil's, which a reader has to step past to find the oil); otherwise a domed top and no finish.
 *  `thick` is the drop's thickness: 0 is a grid with no oil in any cell, null no oil tail at all. */
const oilBody = ({ live = false, thick = OIL_THICK, lamp = 'dark' } = {}) => {
  const side = OIL_SIDE, depth = OIL_DEPTH, top = new Float32Array(side * side), oil = new Float32Array(side * side);
  const dye = new Float32Array(side * side * 4), vel = new Float32Array(side * side * 4);
  for (let i = 0; i < side * side; i++) {
    const u = ((i % side) + 0.5) / side, v = (Math.floor(i / side) + 0.5) / side;
    // A domed top (0.3 mm proud at its own off-centre crown) and a 0.4 mm drop of oil, none round it: the two
    // surfaces differ from each other and from a level one everywhere it matters.
    top[i] = depth + 0.0003 * Math.max(0, 1 - (Math.hypot(u - 0.44, v - 0.57) / 0.4) ** 2);
    oil[i] = Math.hypot(u - OIL_DROP[0], v - OIL_DROP[1]) < 0.12 ? thick ?? 0 : 0;
    dye.set([0.4, 0.2, 0.05, 0], i * 4);
  }
  return RAYS.encodeRayFields({ frame: 1, lamp, heights: live ? null : { side, data: top }, oil: thick === null ? null : { side, data: oil }, dye: { side, data: dye }, vel: { side, data: vel }, travel: 0, bubbles: { packed: new Float32Array(0), count: 0 }, dyeStrength: 2.2, dish: RAYS_DISH, depth, finish: live ? { dimmer: 0.6, knee: 0.75 } : undefined });
};
/** What is different between the scene a reader reports and the page's own reading of the same bytes; empty when they are the same scene. */
const sameScene = (report, scene) => {
  const off = [];
  if (!Array.isArray(report?.layers) || !Array.isArray(report?.media)) return ['the report names no layers or no media'];
  if (report.layers.length !== scene.layers.length) off.push(`${report.layers.length} layer(s) for the page's ${scene.layers.length}`);
  if (report.media.length !== scene.media.length) off.push(`${report.media.length} media for the page's ${scene.media.length}`);
  scene.layers.forEach((want, k) => {
    // A layer that is not there (JSON's null in its place, or a shorter list) is a difference, not a thing to step
    // over: stepped over, a report of the right length holding nothing agreed with every scene.
    const got = report.layers[k]; if (!got || typeof got !== 'object') { off.push(`layer ${k} is not in the report`); return; }
    if (got.side !== want.side || got.above !== want.above || got.below !== want.below) off.push(`layer ${k} is side ${got.side}, medium ${got.above} over ${got.below}, for the page's side ${want.side}, ${want.above} over ${want.below}`);
    else if (!Array.isArray(got.heights) || got.heights.length !== want.heights.length) off.push(`layer ${k} has ${got.heights?.length ?? 'no'} heights for the page's ${want.heights.length}`);
    else {
      // A height that is no number (NaN, or JSON's null for one) is the worst miss there is and ends the count:
      // left in a running maximum, the next good cell would have written over it and the line passed.
      let worst = 0; for (let i = 0; i < want.heights.length; i++) { const miss = Math.abs(got.heights[i] - want.heights[i]); if (!(typeof got.heights[i] === 'number' && miss >= 0)) { worst = NaN; break; } worst = Math.max(worst, miss); }
      if (!(worst < 1e-7)) off.push(`layer ${k} is up to ${worst.toExponential(2)} m off the page's (bar 1e-7)`);
    }
  });
  scene.media.forEach((want, k) => {
    const got = report.media[k];
    // Three numbers, each a number: JSON's null where air's B or dye should be would otherwise count as the 0 it is held to.
    if (!Array.isArray(got) || got.length < 3 || !got.slice(0, 3).every((x) => typeof x === 'number' && Number.isFinite(x))) { off.push(`medium ${k} is not three numbers in the report`); return; }
    // A to 1e-4 and B to 1 nm² are a tenth of raycontract's 1e-3 bar on the index at 450 nm; both sides are f32 of the same law.
    if (!(Math.abs(got[0] - want.a) < 1e-4 && Math.abs(got[1] - want.b) < 1 && Math.abs(got[2] - want.dye) < 1e-4)) off.push(`medium ${k} is A ${got[0]}, B ${got[1]}, dye ${got[2]} for the page's ${want.a}, ${want.b}, ${want.dye}`);
  });
  return off;
};
{
  const scene = RAYS.decodeRayFields(oilBody()), live = RAYS.decodeRayFields(oilBody({ live: true }));
  const asReport = (sc) => ({ layers: sc.layers.map((l) => ({ side: l.side, above: l.above, below: l.below, heights: Array.from(l.heights) })), media: sc.media.map((m) => [m.a, m.b, m.dye]) });
  const good = asReport(scene), liveGood = asReport(live), S = OIL_SIDE;
  // Where the oil is, typed here: the drop's own cell, and the three cells a reader that mirrored or transposed the
  // grid would put it in, where there is none. The page's reader is held to these four before anything else.
  const [du, dv] = OIL_DROP, spot = oilCell(du, dv), ghosts = [oilCell(1 - du, dv), oilCell(du, 1 - dv), oilCell(dv, du)];
  const thick = (sc, i) => sc.layers[0].heights[sc.layers[0].side === 1 ? 0 : i] - sc.layers[1]?.heights[i];
  const placed = (sc) => Math.abs(thick(sc, spot) - OIL_THICK) < 1e-7 && ghosts.every((g) => Math.abs(thick(sc, g)) < 1e-7);
  // The wrong apps: one that reads the body as it did before 52-13n (one surface, air over water); one that hangs
  // the underside a tenth of the drop too low; one that types its own oil (olive, 1.47 at 589 nm is A 1.4559: here
  // A is moved by 2e-3, twice the contract's bar on the index); one that puts the dye in the oil; one with a height
  // that is no number; three that turn the grid (left for right, top for bottom, rows for columns); two whose
  // lists are the right length and hold nothing; and, on the live body, one that stops at the finish's tail and
  // never finds the oil after it.
  const turned = (to) => { const r = structuredClone(good); for (const l of r.layers) { const src = l.heights.slice(); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) l.heights[y * S + x] = src[to(x, y)]; } return r; };
  const before = { layers: [good.layers[0]], media: [good.media[0], good.media[2]] };
  const low = structuredClone(good); low.layers[1].heights[spot] -= 0.00004;
  const otherOil = structuredClone(good); otherOil.media[1][0] += 0.002;
  const dyedOil = structuredClone(good); dyedOil.media[1][2] = 2.2;
  const nan = structuredClone(good); nan.layers[1].heights[spot] = NaN;
  const noLayer = structuredClone(good); noLayer.layers[1] = null;
  const noMedium = structuredClone(good); noMedium.media[0] = [1, null, null];
  const wrong = [before, low, otherOil, dyedOil, nan, turned((x, y) => y * S + (S - 1 - x)), turned((x, y) => (S - 1 - y) * S + x), turned((x, y) => x * S + y), noLayer, noMedium];
  const trips = wrong.map((r) => sameScene(r, scene));
  const stopped = sameScene({ layers: [liveGood.layers[0]], media: [liveGood.media[0], liveGood.media[2]] }, live);
  const two = (sc) => sc.layers.length === 2 && sc.media.length === 3;
  check('0c. the page\'s reader puts the oil under the drop\'s own cell and under none of its reflections, and the comparison line 7 holds the app to agrees with the page\'s own scene and names each wrong one (one surface, an underside 0.04 mm low, another oil, dye in the oil, a NaN height, the grid turned three ways, a null layer, a null medium, the live body read only as far as its finish)',
    two(scene) && two(live) && !!live.finish && placed(scene) && placed(live) && sameScene(good, scene).length === 0 && sameScene(liveGood, live).length === 0 && trips.every((t) => t.length > 0) && stopped.length > 0,
    `${scene.layers.length} layers and ${scene.media.length} media, and the live body's ${live.layers.length} and ${live.media.length} after its finish; the drop ${p3(thick(scene, spot) * 1000)} mm thick at its cell and ${ghosts.map((g) => p3(Math.abs(thick(scene, g)) * 1000)).join(', ')} mm at its reflections; the page's own reports differ in ${sameScene(good, scene).length} and ${sameScene(liveGood, live).length} ways; the wrong ones in ${trips.map((t) => t.length).join(', ')} and ${stopped.length} (${trips[1][0] ?? 'the low underside went unseen'})`);
}
// 0d to 0m. What the denoiser is told and how the foam is drawn, off the kernel's own text on this machine's processor.
const cpu = 'node_modules/.cache/raytrace-cpu.mjs';
await build({ stdin: { contents: "export * from './src/lib/optics.ts'; export { toneCurve } from './src/gpu/wgsl/physicalLight.ts'; export { computeFoamCells } from './src/lib/rayCells.ts'; export { packRaySpheres, FILM_TOP_NM, FILM_WATERLINE_NM, FILM_IOR } from './src/lib/rays.ts'; export { DISH_METRES } from './src/lib/turntable.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: cpu, logLevel: 'warning' });
const O = await import(`../${cpu}`);
{
  const drawn = rayCpuLines(check, O);
  if (drawn) readingLines(check, drawn);
}
if (process.argv.includes('--core')) {
  console.log(' note lines 1 to 14 need Metal ray tracing: run `npm run raytrace` on a Mac');
  done();
}
// Asked for everything on a machine that cannot draw it: that is a failure and not a short green run.
if (process.platform !== 'darwin') { check('lines 1 to 11 ran', false, 'they need Metal ray tracing and this is not a Mac; `npm run raytrace -- --core` is the part that runs anywhere'); done(); }

const B = O.bands(16);
const nOf = (c, nm) => O.cauchy(c.a, c.b, nm);

const tmp = 'node_modules/.cache/raytrace'; mkdirSync(tmp, { recursive: true });
execFileSync('swift', ['build', '--product', 'cgray-probe'], { cwd: 'mac', stdio: ['ignore', 'ignore', 'inherit'] });
const probe = (...a) => {
  const r = spawnSync('mac/.build/debug/cgray-probe', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) { check(`the probe ran (${a[0]})`, false, (r.stderr || '').slice(0, 600)); done(); }
  return JSON.parse(r.stdout);
};
/** Draw a scene on the reference tier, many frames averaged, and hand back its linear pixels. */
const picture = (name, scene, { tier = 'reference', frames = 48, size = [640, 400], mean = true, probe: more = [] } = {}) => {
  writeFileSync(`${tmp}/${name}.json`, JSON.stringify(scene));
  const info = probe('render', `${tmp}/${name}.json`, '--tier', tier, '--frames', String(frames), '--size', size.join('x'), '--f32', `${tmp}/${name}.f32`, '--png', `${tmp}/${name}.png`, ...(mean ? ['--mean'] : []), ...more);
  const b = readFileSync(`${tmp}/${name}.f32`);
  return { ...info, w: info.width, h: info.height, px: new Float32Array(b.buffer, b.byteOffset, b.length / 4) };
};
const WATER = [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 1];
const base = { plate: [0.02, 0.02], media: [[1, 0, 0], WATER], up: [0, 1, 0], aperture: 0, lightBlur: 1e-5 };
const lampBelow = (r, x = 0) => [x, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, r];

// 1. the laws, on Metal
{
  // The kernel (rayOpticsCases in trace.msl) switches on a law's place in this list, and answers a place it
  // does not know with -1e30, so a law added here and not there fails and does not read as a quiet zero.
  // optAiryBand and optFilmBandRgb are asked through filmReflect and filmRgb, which are sums of them;
  // optSpecular is lightAlong times filmRgb or fresnel, each asked here, and the tracer never calls it.
  const FN = ['fresnel', 'refract', 'cauchy', 'filmReflect', 'filmRgb', 'bandRgb', 'bandNm', 'lightAlong', 'beer', 'tone'];
  const cs = await cases();
  const flat = new Float32Array(cs.length * 24);
  cs.forEach((c, i) => {
    const k = FN.indexOf(c.fn);
    if (k < 0 || c.args.length > 23) throw new Error(`raytrace: the case ${c.fn} has no place in the kernel's list, or more arguments than a case holds`);
    flat[i * 24] = k; c.args.forEach((a, j) => { flat[i * 24 + 1 + j] = a; });
  });
  writeFileSync(`${tmp}/cases.f32`, Buffer.from(flat.buffer));
  const got = probe('optics', `${tmp}/cases.f32`);
  // An answer that is not a number is counted, not compared: a comparison with NaN is false either way round,
  // which is how the first form of this line let one through.
  let worst = 0, at = '', notNumbers = 0;
  const name = (c) => `${c.fn}(${c.args.map(p3).join(', ')})`;
  cs.forEach((c, i) => c.want.forEach((w, j) => {
    const g = got.out[i * 4 + j];
    if (!Number.isFinite(g) || !Number.isFinite(w)) { if (!notNumbers++) at = name(c); return; }
    const e = Math.abs(g - w) / Math.max(1, Math.abs(w)); if (e > worst && !notNumbers) { worst = e; at = name(c); } else if (e > worst) worst = e;
  }));
  const asked = new Set(cs.map((c) => c.fn));
  check(`1. Metal's answers are the CPU's for all ${cs.length} cases of the shared laws`,
    cs.length > 0 && FN.every((f) => asked.has(f)) && got.out.length === cs.length * 4 && notNumbers === 0 && worst < 1e-4,
    `worst ${worst.toExponential(1)} at ${at}, ${notNumbers} answers not numbers, ${asked.size} of ${FN.length} laws asked, ${got.out.length} answers for ${cs.length} cases, on ${got.device}`);
}

// 2. still water over the lamp
const through = B.nm.map((nm) => {
  const nw = nOf(O.CAUCHY_WATER, nm), ng = nOf(O.CAUCHY_GLASS, nm);
  const floor = (1 - O.fresnel(1, nw, ng)) * (1 - O.fresnel(1, ng, 1));
  // and what the floor sends back up, the surface sends down again (a fiftieth of it), and so on: a geometric sum
  return (1 - O.fresnel(1, 1, nw)) * floor / (1 - (1 - floor) * O.fresnel(1, nw, 1));
});
const flatWant = O.bandsToRgb(B, through);
const meanOf = (im, x0, x1, y0, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { for (let c = 0; c < 3; c++) s[c] += im.px[(y * im.w + x) * 4 + c]; n++; } return s.map((v) => v / n); };
{
  const im = picture('flat', { ...base, layers: [{ flat: 0.003, above: 0, below: 1 }], lights: [lampBelow(0.05)], eye: [0, 0, 1], target: [0, 0, 0], fovY: 0.004 });
  const got = meanOf(im, im.w / 4, im.w * 3 / 4, im.h / 4, im.h * 3 / 4);
  const err = Math.max(...got.map((v, c) => Math.abs(v - flatWant[c])));
  check('2. still water passes what Fresnel leaves after its three faces', err < 0.004, `picture ${got.map(p3)} against ${flatWant.map(p3)} (worst ${err.toExponential(1)}, bar 4e-3)`);
}

// 3 and 4. the bubble's bright core
const R = 0.001, CZ = 0.0015, DEPTH = 0.003, LAMP_R = 0.01, LAMP_Z = -0.1;
/** Where a ray straight down at distance b from the bubble's axis lands on the lamp's plane, by the CPU's Snell. Null if it never arrives. */
function landing(b, nm) {
  const nw = nOf(O.CAUCHY_WATER, nm);
  let o = [b, 0, CZ + Math.sqrt(R * R - b * b)], d = [0, 0, -1];
  const nrm = (p) => [p[0] / R, 0, (p[2] - CZ) / R];
  d = O.refract(d, nrm(o), nw, 1); if (!d) return null;
  const oc = [o[0], 0, o[2] - CZ], t = -2 * (oc[0] * d[0] + oc[2] * d[2]);
  o = [o[0] + t * d[0], 0, o[2] + t * d[2]];
  d = O.refract(d, nrm(o), 1, nw); if (!d || d[2] >= 0) return null;
  const tf = -o[2] / d[2]; o = [o[0] + tf * d[0], 0, 0];
  d = O.refract(d, [0, 0, 1], nw, 1); if (!d) return null;
  return o[0] + (LAMP_Z / d[2]) * d[0];
}
const coreAt = (nm) => { let lo = 0, hi = R * 0.74; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, x = landing(m, nm); if (x !== null && Math.abs(x) < LAMP_R) lo = m; else hi = m; } return lo; };
{
  const eyeZ = 1, wide = 0.004, close = 2 * Math.atan(0.25 * R / (eyeZ - CZ));
  const sceneAt = (fovY) => ({ ...base, layers: [{ flat: DEPTH, above: 0, below: 1 }], spheres: [[0, 0, CZ, R, 100, 100, 1.33, 0]], lights: [lampBelow(LAMP_R)], eye: [0, 0, eyeZ], target: [0, 0, 0], fovY });
  // Brightness against distance from the bubble's axis, in units of R (the camera is a metre up and its view
  // milliradians wide, so its rays are parallel to one part in 500). Rings with no pixel centre in them are left out.
  const profile = (im, fovY, maxR, bins) => {
    const mPerPx = 2 * Math.tan(fovY / 2) * (eyeZ - CZ) / im.h, sum = Array.from({ length: bins }, () => [0, 0, 0, 0]);
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const k = Math.floor(Math.hypot(x + 0.5 - im.w / 2, y + 0.5 - im.h / 2) * mPerPx / R / maxR * bins);
      if (k < bins) { for (let c = 0; c < 3; c++) sum[k][c] += im.px[(y * im.w + x) * 4 + c]; sum[k][3]++; }
    }
    return sum.map((s, k) => ({ r: (k + 0.5) * maxR / bins, v: s.slice(0, 3).map((x) => x / Math.max(1, s[3])), n: s[3] })).filter((b) => b.n > 0);
  };
  // The picture's channel is a sum over bands; its half-height is where the bands that still pass carry half the channel's weight.
  const cores = B.nm.map(coreAt);
  const wantHalf = (c) => { const total = B.rgb.reduce((a, w) => a + w[c], 0); let lo = 0, hi = R; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, pass = B.rgb.reduce((a, w, j) => a + (cores[j] > m ? w[c] : 0), 0); if (pass > total / 2) lo = m; else hi = m; } return lo / R; };
  const want = [0, 1, 2].map(wantHalf);
  const near = profile(picture('bubble-core', sceneAt(close), { frames: 96 }), close, 0.25, 160);
  const half = (c) => {
    const inner = near.filter((b) => b.r < want[c] * 0.4), top = inner.reduce((a, b) => a + b.v[c] * b.n, 0) / inner.reduce((a, b) => a + b.n, 0);
    for (let k = 1; k < near.length; k++) if (near[k].r > want[c] * 0.4 && near[k].v[c] < top / 2) { const a = near[k - 1], b = near[k]; return a.r + (b.r - a.r) * (a.v[c] - top / 2) / Math.max(1e-9, a.v[c] - b.v[c]); }
    return NaN;
  };
  const got = [0, 1, 2].map(half);
  const off = Math.abs(got[1] - want[1]);
  check("3. a bubble's bright core ends where Snell says the bend leaves the lamp", off < 0.015, `green core ${p3(got[1])} R in the picture, ${p3(want[1])} R by one ray on the CPU (apart ${p3(off)} R, bar 0.015)`);
  const far = profile(picture('bubble', sceneAt(wide), { frames: 48 }), wide, 1.5, 150);
  const ring = (a, b) => { const in_ = far.filter((x) => x.r >= a && x.r < b); return in_.reduce((s, x) => s + x.v[1] * x.n, 0) / in_.reduce((s, x) => s + x.n, 0); };
  const wall = ring(want[1] + 0.08, 0.92), beside = ring(1.15, 1.45);
  check("3. the bubble's wall is dark and the water beside it is line 2's", wall < 0.03 && Math.abs(beside - flatWant[1]) < 0.004, `wall ${p3(wall)} (bar 0.03), beside ${p3(beside)} against ${p3(flatWant[1])} (bar 4e-3)`);
  const split = got[0] - got[2], wantSplit = want[0] - want[2];
  check('4. blue bends more: the core is smaller in blue than in red, by Cauchy', wantSplit > 0.002 && split > wantSplit * 0.5 && split < wantSplit * 1.5, `red less blue ${p3(split)} R in the picture, ${p3(wantSplit)} R on the CPU (bar: within half of it)`);
}

// 5. the dome's mirror image of a lamp, in its film's colour
{
  // The two thicknesses are worth asking only if they ask for two colours: apart by ten times the bar
  // each is held to, so no one colour can pass for both.
  const a = O.filmRgb(150, Math.cos(20 * Math.PI / 180), 1, 1.33, 1), b = O.filmRgb(320, Math.cos(20 * Math.PI / 180), 1, 1.33, 1);
  const apart = Math.max(...a.map((v, c) => Math.abs(v - b[c]))) / Math.max(...a, ...b);
  check('5. the two films ask for two colours', apart > 0.1, `${a.map(p3)} against ${b.map(p3)} (apart ${p3(apart)} of the brightest, bar 0.1: ten times the 0.01 each is held to)`);
}
for (const nm of [150, 320]) {
  const tilt = 20 * Math.PI / 180, DOME = 0.005, H = 0.2, EYE = 0.3, FOV = 0.04;
  const lamp = { pos: [H * Math.tan(2 * tilt), 0, H], kind: 0, axis: [0, 0, 1], rIn: 0, radiance: [1, 1, 1], rOut: 0.02 };
  const im = picture(`film${nm}`, { ...base, layers: [], spheres: [[0, 0, 0, DOME, nm, nm, 1.33, 0]], lights: [[...lamp.pos, 0, 0, 0, 1, 0, 1, 1, 1, lamp.rOut]], eye: [0, 0, EYE], target: [0, 0, 0], fovY: FOV }, { frames: 32 });
  // Which pixels mirror the lamp, by the CPU: a ray through each pixel's middle to the sphere, turned about
  // the sphere's normal, and asked of the shared lightAlong. This is the patch's size and the angle the film
  // is met at, with nothing of the tracer's in it. The first form of this line guessed the size (over 200
  // pixels) and guessed wrong: the lamp's image in a 5 mm dome is about a hundred of these pixels.
  let cpuN = 0, cpuCos = 0;
  const hh = Math.tan(FOV / 2), hw = hh * im.w / im.h;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const d = [((x + 0.5) / im.w * 2 - 1) * hw, (1 - (y + 0.5) / im.h * 2) * hh, -1], l = Math.hypot(...d); for (let c = 0; c < 3; c++) d[c] /= l;
    const tc = EYE * -d[2], miss2 = EYE * EYE - tc * tc; if (miss2 >= DOME * DOME) continue;
    const t = tc - Math.sqrt(DOME * DOME - miss2), p = [t * d[0], t * d[1], EYE + t * d[2]], n = p.map((v) => v / DOME);
    const cosI = -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]), m = d.map((v, c) => v + 2 * cosI * n[c]);
    if (m[2] > 0 && O.lightAlong(lamp, p, m, 0)[0] > 0.5) { cpuN++; cpuCos += cosI; }
  }
  // The patch in the picture is every pixel over half the brightest (the twentieth brightest: one stray
  // pixel is not the patch). Its colour is read from its inside only, the pixels whose eight neighbours are
  // in it too: a pixel on the lamp's edge is part lamp and part dark, and the mean with those in it read
  // 6 to 9 percent low on a patch whose inside was right to a percent (the M4, 2026-11-28).
  const lum = (i) => im.px[i * 4] + im.px[i * 4 + 1] + im.px[i * 4 + 2], all = Array.from({ length: im.w * im.h }, (_, i) => lum(i)).sort((a, b) => b - a);
  const inPatch = (x, y) => x >= 0 && y >= 0 && x < im.w && y < im.h && lum(y * im.w + x) > all[20] * 0.5;
  const s = [0, 0, 0]; let n = 0, inside = 0;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    if (!inPatch(x, y)) continue;
    n++;
    let whole = true; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) whole = whole && inPatch(x + dx, y + dy);
    if (whole) { inside++; for (let c = 0; c < 3; c++) s[c] += im.px[(y * im.w + x) * 4 + c]; }
  }
  const got = s.map((v) => v / inside), want = O.filmRgb(nm, cpuCos / cpuN, 1, 1.33, 1);
  const err = Math.max(...got.map((v, c) => Math.abs(v - want[c]))) / Math.max(...want);
  check(`5. a ${nm} nm dome mirrors the lamp in Airy's colour`, cpuN > 50 && inside > 20 && Math.abs(n - cpuN) < 0.15 * cpuN && err < 0.01,
    `picture ${got.map(p3)} against ${want.map(p3)} inside the patch (${inside} pixels; apart ${p3(err)} of the brightest, bar 0.01); the patch is ${n} pixels, ${cpuN} by the CPU's mirror (bar: within 15%)`);
}

// 6. the denoiser against one path a pixel alone
{
  const scene = { ...base, layers: [{ flat: 0.002, above: 0, below: 1 }], lightBlur: 0.002, aperture: 0.004,
    spheres: [[0, 0, 0.0011, 0.001, 150, 700, 1.33, 0], [0.004, 0.001, 0.0018, 0.0015, 150, 700, 1.33, 0], [-0.004, -0.002, 0.0006, 0.0005, 150, 700, 1.33, 0], [0.001, -0.004, 0.0013, 0.0012, 150, 700, 1.33, 0]],
    lights: [lampBelow(0.008), [0, 0, 0.1, 1, 0, 0, 1, 0.02, 6, 6, 6, 0.03]], eye: [0, 0, 0.3], target: [0, 0, 0.002], fovY: 0.05, focus: 0.298 };
  const ref = picture('den-ref', scene, { frames: 256 });
  const one = picture('den-one', scene, { tier: 'still', frames: 1, mean: false });
  const den = picture('den-low', scene, { tier: 'low', frames: 32, mean: false });
  // Two more pictures say what the first line cannot. 32 frames against one would be passed by anything that
  // only averages, so the denoiser's first frame is asked too: it has no history, and what it gains over the
  // raw frame is its own work. And the `still` tier's running average of 32 frames, which keeps nine
  // tenths of what it had each frame, is printed for scale and not held to: on a plate that does not move
  // nothing beats averaging, which is why that tier exists; the denoiser is for the plate that moves, where there is nothing to average (line 11).
  const first = picture('den-first', scene, { tier: 'low', frames: 1, mean: false });
  const plain = picture('den-mean', scene, { tier: 'still', frames: 32, mean: false });
  const rmse = (a) => { let s = 0; for (let i = 0; i < a.px.length; i++) if (i % 4 < 3) s += (Math.min(a.px[i], 4) - Math.min(ref.px[i], 4)) ** 2; return Math.sqrt(s / (a.px.length * 0.75)); };
  if (!den.denoiser) {
    if (process.argv.includes('--no-denoiser')) console.log(` note 6. not run, as asked: ${den.device} has no MetalFX denoiser`);
    else check('6. the denoiser ran', false, `${den.device} has no MetalFX denoiser (macOS 26 and Apple silicon): say so with -- --no-denoiser to run the rest without it`);
  } else {
    check('6. 32 frames of one path a pixel through the denoiser are nearer the reference than one raw frame, by half', rmse(den) < 0.5 * rmse(one), `denoised ${p3(rmse(den))}, one raw frame ${p3(rmse(one))} (root mean square from 256 averaged reference frames; for scale, the still tier's running average of 32 frames ${p3(rmse(plain))})`);
    check('6. the denoiser\'s first frame, with no history, is nearer the reference than the raw frame', first.denoiser && rmse(first) < rmse(one), `first denoised frame ${p3(rmse(first))}, raw ${p3(rmse(one))}`);
    stillLines(check, { ref, one, den, first, plain });
    walkLines(check, ['low', 'high', 'max'].map((tier) => picture(`walk-${tier}`, scene, { tier, frames: 40, size: [160, 100], mean: false })));
    movingLines(check, { picture, base, lamp: lampBelow(0.02) });
  }
  // 7. The page's fields through the app's own path (52-13d).
  {
    const body = fieldsBody(), at = `${tmp}/fields-dark.bin`;
    writeFileSync(at, body);
    const bright = Buffer.from(body); new DataView(bright.buffer, bright.byteOffset).setUint32(24, 0, true);
    writeFileSync(`${tmp}/fields-bright.bin`, bright);
    const d = probe('live', at, '--tier', 'still', '--frames', '8', '--size', '640x400', '--png', `${tmp}/fields-dark.png`);
    const l = probe('live', `${tmp}/fields-bright.bin`, '--tier', 'still', '--frames', '8', '--size', '640x400', '--png', `${tmp}/fields-bright.png`);
    check('7. every bubble the page wrote is read back by the app', d.spheres === 40 && l.spheres === 40, `${d.spheres} and ${l.spheres} spheres of 40`);
    // The oil (52-13n): the same bytes, the same scene, on both bodies of line 0c (the domed top, and the shape
    // the app is sent live: no heights, the finish's tail before the oil's). The page's half landed first, and
    // this line was owed until RayFields.swift read the tail; it reads it now (52-13n-2), so the line always counts:
    // a probe that prints no layers, or prints them under another name, is red, as is an app that reads the oil any
    // other way than the page.
    {
      for (const [what, oilBytes] of [['under a domed top', oilBody()], ['as it is sent live, after the finish', oilBody({ live: true })]]) {
        const oilAt = `${tmp}/fields-oil.bin`; writeFileSync(oilAt, oilBytes);
        const o = probe('live', oilAt, '--tier', 'still', '--frames', '2', '--size', '640x400');
        const name = `7. the app makes of an oil body ${what} the scene the page's reader makes of it: the top and the oil's underside, air, oil and water (PLAN 52-13n)`;
        const off = sameScene(o, RAYS.decodeRayFields(oilBytes));
        check(name, off.length === 0, off.length ? off.slice(0, 3).join('; ') : `${o.layers.length} layers and ${o.media.length} media, each height within 1e-7 m`);
      }
      // A cell with no oil is one face, air over water (52-13n-3). The oil's underside is drawn over the whole dish,
      // so wherever there is no oil it lies in the top, and a ray that took the two for two faces met one, stepped
      // past the other (they are nearer than the shortest step a ray takes) and went on down through the water as if
      // it were oil: undyed, bent by the wrong index. So a grid with no oil in any cell has to be the picture a body
      // with no oil tail is, over the bright lamp and dyed, where a water taken for oil loses its colour. The paths
      // draw the same numbers in both, so it is held to one level of 255. The drop body is the control: the same
      // means have to see oil that is there, or two equal readings would say nothing. The control's drop is 1.2 mm of
      // the dish's 2, three times line 0c's: oil carries no dye, so what the means see is the dyed water it pushed
      // aside. The 0.4 mm drop pushes a fifth of it aside over a twentieth of the plate and moved the domed picture
      // 3.32 of 255 and the live one 1.99 (the same reading through that body's dimmer, 0.6), on the bar and not over
      // it; before the fix it read 65.4 and 32.3, nearly all of it the fault itself, in the drop body's bare cells.
      // Which is why the drop's body is held to one level too, over the picture's left half, where there is none of
      // the drop (it spans 0.50 to 0.74 of the dish across): bare cells beside oil are the ones a show has, a grid of
      // nothing is never sent, and without this the fault itself would have carried the control over its bar.
      for (const [what, live] of [['under a domed top', false], ['level, as it is sent live', true]]) {
        const drawn = (key, thick) => {
          const at = `${tmp}/fields-oil-${key}${live ? '-live' : ''}.bin`; writeFileSync(at, oilBody({ live, thick, lamp: 'bright' }));
          const r = probe('live', at, '--tier', 'still', '--frames', '8', '--size', '640x400', '--png', at.replace('.bin', '.png'));
          return { layers: r.layers?.length, seen: [...r.middle, r.meanR, r.meanB, ...r.halvesR], left: r.halvesR?.[0] };
        };
        const none = drawn('none', null), zero = drawn('zero', 0), drop = drawn('drop', OIL_CONTROL);
        const apart = (a) => Math.max(...a.seen.map((v, i) => Math.abs(v - none.seen[i]))), beside = Math.abs(drop.left - none.left);
        check(`7. a dish whose oil is nowhere, ${what}, is drawn as a dish with no oil: one face of air over water, not two in one place (PLAN 52-13n-3)`,
          none.layers === 1 && zero.layers === 2 && apart(zero) < 1 && apart(drop) > 2 && beside < 1,
          `at most ${p3(apart(zero))} of 255 apart in the middle, the means and the halves, to 1; a 1.2 mm drop of oil moves them ${p3(apart(drop))}, over 2, and the bare half beside it ${p3(beside)}, to 1 (middle ${none.seen.slice(0, 3).map(p3).join('/')} with none, ${zero.seen.slice(0, 3).map(p3).join('/')} with a grid of nothing)`);
      }
    }
    // The reader turns the liquid's travel into the denoiser's pixels: a uniform travel (du, dv) = (0.001, -0.0005)
    // in plate uv is, at the picture's centre, previous minus now, -du / aspect of the traced width across and dv of
    // its height down (the picture's top is +v). This holds the units and signs the reader states; whether MetalFX
    // reads them so is 52-13p's line, on a moving plate.
    const [tw, th] = d.traced, want = [-0.001 / (tw / th) * tw, -0.0005 * th];
    check('7. the reader turns the liquid\'s travel into traced-pixel motion', d.motionPixels > 1000 && Math.abs(d.centreMotion[0] - want[0]) < 1e-3 * Math.abs(want[0]) + 1e-4 && Math.abs(d.centreMotion[1] - want[1]) < 1e-3 * Math.abs(want[1]) + 1e-4,
      `centre ${d.centreMotion.map(p3).join(', ')} px for ${want.map(p3).join(', ')}; ${d.motionPixels} of ${tw * th} traced pixels moving`);
    check('7. bright field lights most of the picture and dark field little of it, but not none', l.lit > 0.6 && d.lit < 0.5 * l.lit && d.lit > 0.002 && l.mean > d.mean,
      `lit ${p3(l.lit)} bright, ${p3(d.lit)} dark; mean ${p3(l.mean)} and ${p3(d.mean)} of 255 (${tmp}/fields-*.png)`);
    // The wash absorbs red most (0.4, 0.2, 0.05 through the depth), so the lamp seen through it is blue. How blue is
    // predicted here, not guessed: in the dish (the picture's height, so 400 of its 640 columns) the finish is metered
    // on the lamp through clear liquid (52-13q), so what Fresnel leaves at the three faces cancels and the lamp through
    // the wash is Beer's exp(-absorbance) of the white; past the dish the lamp is seen whole, past the white, and the
    // plate's curve holds it at the white. Each is then encoded as the plate encodes, a power of 1/2.2. That says red
    // 229 and blue 251 of 255, blue 1.10 times red: the undyed margin squeezes Beer's 1.42 down to that. (Before
    // 52-13q the finish was exposure 0.9, a shoulder above 0.8 and sRGB, and this predicted 214 and 235; the first
    // bar, blue above 1.15 times red, was set without this sum and failed on the M4 at 1.09, 2026-11-29.)
    // A finish that swapped its bytes reads 0.91; a dye left out reads 1.00; so the measured ratio must be within
    // 0.03 of the prediction, and each channel within 3% of its own.
    {
      const tone = (x) => 255 * Math.min(1, x) ** (1 / 2.2);
      const share = 400 / 640, seen = (a) => share * tone(Math.exp(-a)) + (1 - share) * tone(1);
      const wantR = seen(0.4), wantB = seen(0.05), ratio = l.meanB / l.meanR;
      check('7. bright field through the wash is as blue as Beer and the finish say (the dye, and the bytes in their order)',
        Math.abs(ratio - wantB / wantR) < 0.03 && Math.abs(l.meanR / wantR - 1) < 0.03 && Math.abs(l.meanB / wantB - 1) < 0.03,
        `mean red ${p3(l.meanR)}, blue ${p3(l.meanB)} of 255 (predicted ${p3(wantR)} and ${p3(wantB)}); blue ${p3(ratio)} times red, predicted ${p3(wantB / wantR)}`);
    }
  }
  // 8. The finish is the plate's (52-13q), on still, clear liquid over the bright-field lamp, where the answer is known
  // without a tracer: the lamp seen through clear liquid is the lamp's white, 1, once metered. The plate shows that
  // white at 255 under Classic, at 224 at Light 1 (its curve's knee at half the lamp: toneCurve(1, 0.5) = 0.751,
  // to the power 1/2.2), and its dimmer scales the display value. A finish still on its old exposure shows 236; one
  // that skipped the meter 245 (0.935 of the white); sRGB's encode in place of the plate's moves 224 to 226 and the
  // dimmed 112 to 125. The tail is sent once and read by the app's own reader (the knee and dimmer it reports),
  // and the three others are the probe's overrides, which set the same two numbers the tail does.
  {
    const clearAt = `${tmp}/fields-clear.bin`, tailAt = `${tmp}/fields-clear-tail.bin`;
    const lampOf = (body) => { const c = Buffer.from(body); new DataView(c.buffer, c.byteOffset).setUint32(24, 0, true); return c; };
    writeFileSync(clearAt, lampOf(fieldsBody({ clear: true })));
    writeFileSync(tailAt, lampOf(fieldsBody({ clear: true, finish: { dimmer: 0.5, knee: 0.5 } })));
    const run = (at, ...o) => probe('live', at, '--tier', 'still', '--frames', '8', '--size', '640x400', ...o);
    const classic = run(clearAt, '--png', `${tmp}/fields-clear.png`), light1 = run(clearAt, '--knee', '0.5'), dim = run(clearAt, '--dimmer', '0.5'), tail = run(tailAt);
    const tone = (x, knee) => 255 * O.toneCurve([x, x, x], knee)[0] ** (1 / 2.2);
    // How each is held. At Light 1 the white is shown at 224, under the screen's top, so the paths' noise about it
    // averages out and the middle must be the plate's number to 2 levels. Under Classic the white IS the top: the
    // noise above it is cut at 255 and the noise below it is not, so the mean sits under 255 by about half the
    // noise's spread (252.1 on the M4, 2026-11-29, where Light 1 read 223.5 for 223.9 from the same paths). So Classic
    // is held from below at 250 (the owner's choice, 2026-11-29): above the unmetered 245 and the old finish's 236,
    // which is what it tells apart. The dimmer is held against the picture it dims, measured, not the ideal: 0.5 of
    // the Classic middle and of the Light 1 middle, to 1 level, so the clip is on both sides and only the dimmer's
    // own scale is asked.
    const mid = (r) => r.middle, worst = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    const rows = [
      ['Classic', mid(classic), Math.min(...mid(classic)) >= 250 && Math.max(...mid(classic)) <= 255, `for ${tone(1, 1).toFixed(1)}, from below to 250`],
      ['Light 1', mid(light1), worst(mid(light1), [0, 1, 2].map(() => tone(1, 0.5))) < 2, `for ${tone(1, 0.5).toFixed(1)}, to 2`],
      ['dimmer 0.5', mid(dim), worst(mid(dim), mid(classic).map((v) => 0.5 * v)) < 1, 'for half the Classic middle, to 1'],
      ['tail: dimmer 0.5 at Light 1', mid(tail), worst(mid(tail), mid(light1).map((v) => 0.5 * v)) < 1, 'for half the Light 1 middle, to 1'],
    ];
    check('8. the lamp through clear liquid is shown as the plate shows its lamp: metered to the white, the plate\'s curve and encode, its dimmer',
      rows.every((r) => r[2]) && tail.finish.tail && Math.abs(tail.finish.sentKnee - 0.5) < 1e-6 && Math.abs(tail.finish.sentDimmer - 0.5) < 1e-6 && !classic.finish.tail,
      rows.map((r) => `${r[0]} ${r[1].map((v) => v.toFixed(1)).join('/')} ${r[3]}`).join('; ') + `; the tail read as dimmer ${tail.finish.sentDimmer}, knee ${tail.finish.sentKnee}`);
    // 9. Dark field over still, clear liquid shows nothing: no surface bends the lamp's ring into the lens, and the
    // ring over the dish is placed past its own mirror image in the liquid (52-13w). Before, that image filled a band
    // half to seven tenths of the way to the view's corner with grain, most of the specks reelreader counted.
    const darkAt = `${tmp}/fields-clear-dark.bin`;
    writeFileSync(darkAt, fieldsBody({ clear: true }));
    const dk = run(darkAt, '--png', `${tmp}/fields-clear-dark.png`);
    check('9. dark field over still, clear liquid is black: neither the lamp\'s ring under the dish nor the one over it, nor its image in the liquid, is in view',
      dk.lit < 0.001 && dk.mean < 0.5, `lit ${p3(dk.lit)} of the picture, mean ${p3(dk.mean)} of 255 (bar under 0.001 and 0.5; ${tmp}/fields-clear-dark.png)`);
  }
  // 10. The rays frame what the plate frames (52-13l), on the app's own path. A wash over the plate's upper part only
  // (v above 0.6, the same red-absorbing wash as line 7), bright field, no bubbles, framed on the wash's edge a
  // quarter of the dish high. Unturned, the picture's top half is the wash and its bottom the clear lamp: the top's
  // red is Beer's exp(-0.4) of the white through the plate's encode, the bottom's the white, and left and right agree.
  // Turned a quarter, the wash is on the side the plate shader's own uvToFluid puts plate +v at rotation0 = pi/2
  // (the screen's left: p' = (cos p.x + sin p.y, -sin p.x + cos p.y) at -pi/2 takes (-1, 0) to (0, 1)), and top and
  // bottom agree. The liquid's travel (du, dv) = (0.001, -0.0005) at the middle is turned by the view and over its
  // span: previous minus now in traced pixels is R(turn)(-du, -dv) / span heights, +y down the rows.
  {
    const wash = (u, v) => v > 0.6, lampOf = (body) => { const c = Buffer.from(body); new DataView(c.buffer, c.byteOffset).setUint32(24, 0, true); return c; };
    const framed = (name, view, o = {}) => { const at = `${tmp}/fields-${name}.bin`; writeFileSync(at, lampOf(fieldsBody({ wash, bubbles: false, view, ...o }))); return at; };
    const run = (at, ...o) => probe('live', at, '--tier', 'still', '--frames', '8', '--size', '640x400', ...o);
    const upright = run(framed('framed', { cx: 0.5, cy: 0.6, span: 0.25, turn: 0 }), '--png', `${tmp}/fields-framed.png`);
    const turned = run(framed('framed-turned', { cx: 0.5, cy: 0.6, span: 0.25, turn: Math.PI / 2 }), '--png', `${tmp}/fields-framed-turned.png`);
    const tone = (x) => 255 * Math.min(1, x) ** (1 / 2.2), dyed = tone(Math.exp(-0.4));
    const [L, R, T, B] = upright.halvesR, [tl, tr, tt, tb] = turned.halvesR;
    const within = (x, y, f) => Math.abs(x / y - 1) < f;
    check('10. a wash over the plate\'s upper part, framed on its edge, fills the picture\'s top half; turned a quarter, the side the plate\'s turn puts it',
      within(T, dyed, 0.03) && B >= 245 && Math.abs(L - R) < 3 && within(tl, dyed, 0.03) && tr >= 245 && Math.abs(tt - tb) < 3,
      `unturned: top ${p3(T)}, bottom ${p3(B)}, left ${p3(L)}, right ${p3(R)} red of 255; turned: left ${p3(tl)}, right ${p3(tr)}, top ${p3(tt)}, bottom ${p3(tb)} (the wash ${p3(dyed)} by Beer and the encode, the clear lamp from 245; ${tmp}/fields-framed*.png)`);
    const [tw, th] = upright.traced, motionWant = (t) => { const [x, y] = [-0.001, 0.0005], c = Math.cos(t), s = Math.sin(t); return [(c * x - s * y) / 0.25 * th, -(s * x + c * y) / 0.25 * th]; };
    const close = (got, want) => got.every((g, i) => Math.abs(g - want[i]) < 1e-3 * Math.abs(want[i]) + 1e-4);
    check('10. the liquid\'s travel is turned and scaled into pixels by the same view', close(upright.centreMotion, motionWant(0)) && close(turned.centreMotion, motionWant(Math.PI / 2)),
      `centre ${upright.centreMotion.map(p3).join(', ')} px for ${motionWant(0).map(p3).join(', ')} unturned; ${turned.centreMotion.map(p3).join(', ')} for ${motionWant(Math.PI / 2).map(p3).join(', ')} turned (traced ${tw}x${th})`);
    // A camera that panned +0.02 of the dish across, over still liquid: what is at the middle now was 0.02 / 0.25
    // of a height right of it in the last picture, so previous minus now is +0.08 traced heights across, none down.
    const panned = run(framed('framed-pan', { cx: 0.52, cy: 0.6, span: 0.25, turn: 0 }, { travel: 0 }), '--previous', framed('framed-still', { cx: 0.5, cy: 0.6, span: 0.25, turn: 0 }, { travel: 0 }));
    check('10. a camera that panned is motion of its own', close(panned.centreMotion, [0.08 * th, 0]), `centre ${panned.centreMotion.map(p3).join(', ')} px for ${p3(0.08 * th)}, 0`);
    // The lamps follow the view (RayFields.lights, scaled about its middle): framed a tenth of the dish high and off
    // the middle, clear liquid in bright field is still the metered white (as line 8, from below to 250), and dark
    // field is still black (as line 9): no ring, nor its image in the liquid, has come into the narrower view.
    const tight = { cx: 0.3, cy: 0.62, span: 0.1, turn: 0.7 };
    const clearBright = run(framed('framed-clear', tight, { clear: true })), clearDark = probe('live', (() => { const at = `${tmp}/fields-framed-dark.bin`; writeFileSync(at, fieldsBody({ clear: true, view: tight })); return at; })(), '--tier', 'still', '--frames', '8', '--size', '640x400', '--png', `${tmp}/fields-framed-dark.png`);
    check('10. a framed view keeps its lamps: clear liquid is the white in bright field and black in dark field',
      Math.min(...clearBright.middle) >= 250 && clearBright.lit > 0.99 && clearDark.lit < 0.001 && clearDark.mean < 0.5 && Math.abs(clearDark.view[2] - 0.1) < 1e-6,
      `bright middle ${clearBright.middle.map((v) => v.toFixed(1)).join('/')}, lit ${p3(clearBright.lit)}; dark lit ${p3(clearDark.lit)}, mean ${p3(clearDark.mean)} of 255 (bars 250, 0.99, 0.001, 0.5)`);
  }
  if (process.argv.includes('--bench')) {
    const b = probe('bench', `${tmp}/den-ref.json`, '--size', '2560x1600');
    console.log(`\n each tier on ${b.device}, shown at ${b.shown} (GPU ms, medians of 60 frames):`);
    for (const t of b.tiers) console.log(`   ${t.tier.padEnd(10)} traced ${t.traced.padEnd(10)} mesh ${t.meshMs.toFixed(1).padStart(5)}  trace ${t.traceMs.toFixed(1).padStart(6)}  ${t.denoiser ? 'denoise' : 'average'} ${t.finishMs.toFixed(1).padStart(5)}  frame ${t.frameMs.toFixed(1).padStart(6)}`);
  }
}
// 12, 13. The foam cells' walls (52-13g-2), on the Mac.
cellLines({ check, probe, picture, RAYS, O, tmp, writeFileSync, DISH: RAYS_DISH });
done();
