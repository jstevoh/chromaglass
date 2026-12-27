#!/usr/bin/env node
/**
 * A bubble's outline is drawn at the screen's resolution, not the grid's.
 *
 *   npm run bubbleround      (the lab: any adapter that computes; in Measure's lab part)
 *
 * What was reported (2026-11-11): "the bubbles still look shitty and
 * pixelated. They look like a old computer drew them." In the lab every
 * bubble's outline on the plate was a polygon, one flat facet per texel of
 * the air field: the projector's bubble was as opaque as the field's
 * coverage, and a contour of a bilinearly filtered grid is a chain of
 * pieces with corners on the grid (PLAN 38h-15, wgsl/bubbleShape.ts). Now
 * the field names which bubble a texel is, and the plate draws its rim from
 * the bubble's own disc.
 *
 * Measured on bubbles of 1.5 to 6 cells, centred off the grid by fractions
 * of a texel, on the dark ground (the dye lit, a bubble's band and hole
 * black), zoomed so a cell is about eleven screen pixels: from each bubble's
 * laid centre, along RAYS angles, the radius where the picture crosses half
 * way from the bubble's black to the dye round it, read to a tenth of a pixel.
 *
 *   1. round: on the plate (the projector's view) every bubble's rim radius
 *      varies by no more than ROUND_PX over the angles, a pixel's antialiasing
 *      and the dither; and the control, the bubbles drawn from the field as
 *      they were (CONTROL below: the plate told no texel names a bubble, so it
 *      falls back to the field's drawing), varies by more than CONTROL_PX on
 *      the bubbles of 2.5 cells and more, so the bar is one the old outline
 *      failed rather than one no picture could miss
 *   2. where it is: the rim's mean radius is the laid radius to within
 *      PLACE_PX (the field's contour sat inside it, at a coverage of 0.02 to
 *      0.28 of a rim ramped over a texel and a half)
 *   3. neighbours keep their own rims: two bubbles laid GAP_CELLS apart,
 *      closer than the skirt (wgsl/air.ts, AIR_SKIRT, three texels) so every
 *      texel between them names one bubble or the other, each round and in
 *      place on the side facing the other. (Closer than about two cells the
 *      grid leaves no dye between them to see an edge against.)
 *
 *   4. no grid inside the rim (PLAN 38h-16, the owner 2026-12-06: "the
 *      bubbles are still pixelated around the edges"): a bubble of
 *      INSIDE_CELLS on Oil & Water's plate at its strength (0.51), the
 *      solver's hole cut at LAG of the radius and the bubble then drawn at
 *      its full radius with no clearing, a hole that lags its bubble as a
 *      moving one's does in the app; and the same bubble with its hole cut
 *      whole. On every circle from 0.3 to 0.95 of the radius round the laid
 *      centre, the picture varies by no more than INSIDE_LV levels (the
 *      meniscus's wedge is the same all round); and the control, the plate
 *      reading the grid's hole inside the rim as it did (CONTROL_HOLE), varies
 *      by more than INSIDE_CONTROL_LV on both, the hole's facets and the
 *      relief along them, so the bar is one the old picture failed. And the
 *      wedge is there: the ring at 0.9 of the radius, where the meniscus
 *      holds most of the gap's liquid, darker than the window at 0.4 by
 *      INSIDE_WEDGE_LV, so an inside drawn all air does not pass. (Brighter
 *      until 38h-19d, when Oil & Water's window was its black ground; it is
 *      the lamp now, as in black dye in a real show, and the wedge is where
 *      the bend walks the bulb off the lens, the band.)
 *
 *   5. no grid in the relief by a bubble (PLAN 38h-16b: the Air's film of
 *      PR 1285 kept a toothed ripple on each ring and a dark halo outside
 *      it): line 4's bubble laid in an oil body on Oil & Water's plate, Oil
 *      Bodies on, whose index makes the optical path's step at the grid's
 *      hole four times the water's. Round every circle on the ring (0.85 to
 *      0.97 of the radius, past what a perfectly round picture varies at the
 *      same pixels since 38h-18) and outside it (half a cell to three cells past
 *      the rim) the picture varies by no more than RELIEF_LV, and the darkest
 *      of the outer circles is under the liquid four cells out by no more
 *      than HALO_LV; and the control, the relief read off the grid's hole
 *      (CONTROL_RELIEF_HOLE), varies by more than RELIEF_CONTROL_LV with a halo
 *      over HALO_CONTROL_LV. That bar was 15 until 15g-8e (2026-12-11): the
 *      control's halo of 22.6 was partly oil the mix's carry wrongly left at
 *      the hole's edge; with the oil leaving with its liquid the hole alone
 *      gives 9.3, so the owner lowered the bar to 8 (the shader's own line
 *      went from 0.4 to 0.0).
 *
 *   6. no bead inside the pocket (PLAN 38h-19: the owner's Mac film of 38h-18
 *      had oil beads drawn on a pocket's window): Classic's plate (the lamp)
 *      with a pocket of INSIDE_CELLS and oil beads laid inside it and one
 *      across its rim, drawn with the beads and without. Inside the rim (to
 *      a pixel short of it) the two pictures differ by no more than
 *      BEAD_IN_LV in any channel, and the bead across the rim (at 45 degrees)
 *      still shows outside it (over BEAD_OUT_LV) while its mirror at 135,
 *      where none lies, does not (BEAD_IN_LV): an oil drop enters the pocket's
 *      meniscus and only its liquid side is seen. The control, the bead draw
 *      told nothing of the pocket (CONTROL_BEADS), differs inside by more
 *      than BEAD_CONTROL_LV, so the bar is one the old draw failed.
 *
 * Printed, not judged: each bubble's spread and mean, for the record. The
 * closeup's bubble is drawn from the same disc but is not measured here:
 * a ball narrower than the gap shows the camera the liquid above and below
 * it, so its rim has no one edge to cross, and it is judged by its pictures
 * (the look skill).
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256, SIZE = 640, ZOOM = 3, RAYS = 96;
const ROUND_PX = 1.5, CONTROL_PX = 2.5, PLACE_PX = 1.0, GAP_CELLS = 2.5;
// Line 4: measured 2026-12-06 at 4 to 14 levels on the shader, 74 to 195 on the control.
const INSIDE_CELLS = 8, LAG = 0.75, INSIDE_LV = 24, INSIDE_CONTROL_LV = 50, INSIDE_WEDGE_LV = 15;
// Line 5: measured 2026-12-07 at 1.9 (ring), 4.0 (outside) and a 4.9 halo on the shader; 28.5, 19.4 and 39.4 on the control.
/*
  The control's bars were 15 and 25 until 38h-18. The projected bubble used
  to paint its skirt, three texels outside the rim, over the plate's hole;
  now outside the rim the plate shows untouched, so what the control can
  show is only the plate's own read of the hole: measured 13.1 levels round
  a circle and a 22.6 halo, against the shader's 1.9 and 0.4.
*/
const RELIEF_LV = 8, RELIEF_CONTROL_LV = 10, HALO_LV = 12, HALO_CONTROL_LV = 8;
// Line 6: the beads inside the pocket (levels, any channel, 0-255).
const BEAD_IN_LV = 3, BEAD_OUT_LV = 12, BEAD_CONTROL_LV = 30;
// Cells across, and where in a texel each centre falls (so no bubble sits on the grid's symmetry).
const BUBS = [[1.5, 0.37, 0.21], [2.5, 0.63, 0.44], [4, 0.18, 0.71], [6, 0.52, 0.09]];

/*
  The control: no texel names a bubble of the list, so every bubble is drawn
  from the field, as all were before 38h-15. Its one line must be found once.

  Since 38h-16j it also draws the lamp as it was drawn before (LAMP_LINE):
  the bulb alone, its pupil share multiplied as a screen value. A bubble
  drawn from the field has no ring trapped past the critical angle, only the
  field's soft slope, and 38h-16j lifts that slope twice: the condenser's
  stray glow greys it from black to 0.15 of the lamp, and the pupil's share
  now goes onto the screen's curve before it multiplies, so a band passing
  half the light shows at 0.73 and not 0.5. Measured on this control, the
  rays with a rim to read (more than 40 levels from the band to the lit
  ring) fell from 42 of 96 to 13 on the 2.5 cell bubble with both, and to 31
  with the glow alone pinned out, below the third the line asks, so the
  control drew nothing it could call a polygon. Both are the lamp's, not the
  outline's; pinning them keeps the control what it was, the field's
  outline, and the bar where it was. The shader's own bubbles read 96 of 96
  rays with both on.
*/
const INDEX_LINE = 'fn airIndex(v: f32) -> i32 {\n';
const LAMP_LINE = '  var bulb = displayOf(lampW * lampPass(sinOut / DROP_NA));\n';
const CONTROL = {
  name: 'field-outline',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]bubbleOptics\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(LAMP_LINE).length - 1;
      if (found !== 1) throw new Error(`bubbleround: the control found ${found} of 1 "${LAMP_LINE.trim()}" in wgsl/bubbleOptics.ts`);
      return { contents: s.replace(LAMP_LINE, '  var bulb = lampW * pupilPass(sinOut / DROP_NA, vec3f(${f(BUBBLE_BULB_FILL)}));\n'), loader: 'ts' };
    });
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]bubbleShape\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(INDEX_LINE).length - 1;
      if (found !== 1) throw new Error(`bubbleround: the control found ${found} of 1 "${INDEX_LINE.trim()}" in wgsl/bubbleShape.ts`);
      return { contents: s.replace(INDEX_LINE, `${INDEX_LINE}  if (v > -1.0) { return -1; }\n`), loader: 'ts' };
    });
  },
};

/*
  Since 38h-16ck the plate is handed fields whose hole is filled
  (wgsl/airFill.ts), so a control that has the grid's hole read again must
  first leave the hole there: with the fill in, reading in place draws none.
*/
const FILL_LINE = '  if (n.x <= 1 || textureLoad(air, p, 0).a < 0.5) { return false; }\n';
const leaveHole = (b) => b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]airFill\.ts$/ }, async (a) => {
  const { readFileSync } = await import('node:fs');
  const s = readFileSync(a.path, 'utf8');
  const found = s.split(FILL_LINE).length - 1;
  if (found !== 1) throw new Error(`bubbleround: the hole's controls found ${found} of 1 "${FILL_LINE.trim()}" in wgsl/airFill.ts`);
  return { contents: s.replace(FILL_LINE, '  if (n.x > 0) { return false; }\n'), loader: 'ts' };
});

const HELD_LINE = 'const AIR_HELD: f32 = 1.0;';
const letGo = (b) => b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plateSlope\.ts$/ }, async (a) => {
  const { readFileSync } = await import('node:fs');
  const s = readFileSync(a.path, 'utf8');
  const found = s.split(HELD_LINE).length - 1;
  if (found !== 1) throw new Error(`bubbleround: line 5's control found ${found} of 1 "${HELD_LINE}" in wgsl/plateSlope.ts`);
  return { contents: s.replace(HELD_LINE, 'const AIR_HELD: f32 = 0.0;'), loader: 'ts' };
});

/*
  Line 4's control: the plate reads the grid's hole inside the rim, as it
  did before 38h-16 (bubbleColumn says no bubble anywhere).
*/
const COLUMN_LINE = 'fn bubbleColumn(fuv: vec2f, spx: f32, dropCam: f32) -> vec3f {\n';
const CONTROL_HOLE = {
  name: 'grid-hole',
  setup(b) {
    leaveHole(b);
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]bubbleShape\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(COLUMN_LINE).length - 1;
      if (found !== 1) throw new Error(`bubbleround: the hole's control found ${found} of 1 "${COLUMN_LINE.trim()}" in wgsl/bubbleShape.ts`);
      return { contents: s.replace(COLUMN_LINE, `${COLUMN_LINE}  if (spx > -1.0) { return vec3f(fuv, 1.0); }\n`), loader: 'ts' };
    });
  },
};

/*
  Line 5's control since 38h-18 takes the grid's hole back in both reads by
  a bubble, the relief and the colour. Since 38h-16ck it also leaves the hole
  unfilled (above) and unheld (plateSlope.ts, AIR_HELD at 0): the slopes now
  hold the oil's share under a bubble as they held its dye, and either alone
  hides the ghost the control is there to show. One plugin,
  since esbuild loads a file through the first plugin that takes it.
*/
const CONTROL_RELIEF_HOLE = {
  name: 'grid-relief-hole',
  setup(b) {
    leaveHole(b);
    letGo(b);
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]bubbleShape\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      let s = readFileSync(a.path, 'utf8');
      for (const line of [RELIEF_LINE, COLUMN_LINE]) {
        const found = s.split(line).length - 1;
        if (found !== 1) throw new Error(`bubbleround: line 5's control found ${found} of 1 "${line.trim()}" in wgsl/bubbleShape.ts`);
        s = s.replace(line, `${line}  if (spx > -1.0) { return vec3f(fuv, 1.0); }\n`);
      }
      return { contents: s, loader: 'ts' };
    });
  },
};

/*
  Line 4's control needs a second edit since 38h-18: the projector no longer
  reads the plate inside the rim at all (each supersample is the meniscus
  traced, wgsl/bubbleOptics.ts), so the grid's hole could not show there
  whatever bubbleColumn returned. The control puts the plate back as the
  bubble's picture inside the rim, so with CONTROL_HOLE beside it the frame
  shows the hole a draw reading the plate would show.
*/
const PROJECTOR_LINE = 'cp += projectorFilm(bubbleLight(sk, ball, liqUse, thrUse, bgColor, lampBg * wetTint) * hotSpot, filmC, filmP, iridP);';
const CONTROL_PLATE = {
  name: 'plate-inside',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]bubblesDrops\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(PROJECTOR_LINE).length - 1;
      if (found !== 1) throw new Error(`bubbleround: the plate's control found ${found} of 1 "${PROJECTOR_LINE}" in wgsl/plate/bubblesDrops.ts`);
      return { contents: s.replace(PROJECTOR_LINE, 'cp += outColor;'), loader: 'ts' };
    });
  },
};

/*
  Line 6's control: the bead draw as it was before 38h-19, told nothing of
  the pocket it lies in.
*/
const BEAD_LINE = 'let k = clamp(U.beads * 2.0, 0.0, 1.0) * inner * (1.0 - airCover);';
const CONTROL_BEADS = {
  name: 'beads-over-air',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]bubblesDrops\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(BEAD_LINE).length - 1;
      if (found !== 1) throw new Error(`bubbleround: the beads' control found ${found} of 1 "${BEAD_LINE}" in wgsl/plate/bubblesDrops.ts`);
      return { contents: s.replace(BEAD_LINE, 'let k = clamp(U.beads * 2.0, 0.0, 1.0) * inner;'), loader: 'ts' };
    });
  },
};

/*
  Line 6: a pocket on Classic's plate (the lamp), oil beads laid inside it
  and one across its rim, drawn with the beads and without. Returns the
  most any channel differs inside the rim (to a pixel short of it), and
  outside it round the bead across the rim.
*/
const beadsIn = (page) => page.evaluate(async ({ N, SIZE, ZOOM, INSIDE_CELLS }) => {
  const PER = SIZE * 1.5 * ZOOM;
  await lab.create(N, N);
  // Both bubble dials off, as for the lines above: Glow and Tint soften the window the control's beads are read on.
  /*
    Oil Beads stated too, at the 0.08 the bars below were set on. The app's
    default went to 0.07 with 38r-2c, and this line, which read the default,
    went with it: the control 35 levels to 30 against a bar of more than 30,
    the bead across the rim 15 to 13 against 12, on the old drawing of the
    drops and the new alike. The line asks whether a pocket hides the beads
    in it, not how many a look lays.
  */
  const s = { ...lab.look('classic').settings, bubbleGlow: 0, bubbleTint: 0, beads: 0.08 };
  lab.dyeDisc(0.5, 0.5, 0.45, [0.9, 0.25, 0.35], 1.3);
  lab.flush(); await lab.step(5);
  const u = (Math.floor(0.5 * N) + 0.37) / N, v = (Math.floor(0.5 * N) + 0.61) / N, R = INSIDE_CELLS;
  lab.solver().setBubbles(new Float32Array([u, v, R / N, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
  await lab.step(20, { bubbleClear: 1 });
  // Beads in cells from the pocket's centre: three inside, one across the rim on the right.
  const laid = [[-3, -2, 1.2], [2, 3, 1.0], [1, -4, 0.8], [R * Math.SQRT1_2, R * Math.SQRT1_2, 1.4]];
  const f = new lab.BeadField(N);
  for (const [dx, dy, r] of laid) f.beads.push({ x: u * N + dx, y: v * N + dy, r, age: 5, seed: 0.5 });
  f.dirty = true;
  const cam = { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.51 };
  const withB = new Uint8ClampedArray(await lab.render(SIZE, s, { ...cam, beadMask: f }));
  const without = new Uint8ClampedArray(await lab.render(SIZE, { ...s, beads: 0 }, cam));
  if (withB.length !== SIZE * SIZE * 4 || without.length !== withB.length) throw new Error('bubbleround: line 6 came back the wrong size');
  const cell = PER / N, cx = SIZE / 2 + (u - 0.5) * PER, cy = SIZE / 2 - (v - 0.5) * PER, Rp = R * cell;
  // The bead across the rim at 45 degrees up and right (cells, the bead list's y and the picture's run opposite ways), and its mirror at 135 where none lies.
  const ang = Math.PI / 4, bx = cx + R * Math.cos(ang) * cell, by = cy - R * Math.sin(ang) * cell, mx = cx - R * Math.cos(ang) * cell, br = 1.4 * cell;
  let inside = 0, outside = 0, mirror = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), k = 4 * (x + y * SIZE);
    const d = Math.max(Math.abs(withB[k] - without[k]), Math.abs(withB[k + 1] - without[k + 1]), Math.abs(withB[k + 2] - without[k + 2]));
    if (r < Rp - 1) inside = Math.max(inside, d);
    else if (r > Rp + 1 && Math.hypot(x + 0.5 - bx, y + 0.5 - by) < br) outside = Math.max(outside, d);
    else if (r > Rp + 1 && Math.hypot(x + 0.5 - mx, y + 0.5 - by) < br) mirror = Math.max(mirror, d);
  }
  return { inside, outside, mirror };
}, { N, SIZE, ZOOM, INSIDE_CELLS });

/*
  Line 5's control: the relief read at the point itself by a bubble, the
  grid's hole and all, as before 38h-16b (bubbleRelief says no bubble);
  CONTROL_RELIEF_HOLE above makes the edit.
*/
const RELIEF_LINE = 'fn bubbleRelief(fuv: vec2f, spx: f32, dropCam: f32) -> vec3f {\n';

/*
  Line 5: the same bubble, its hole cut at LAG of its radius, laid in an oil
  body on Oil & Water's plate with the look's oil (Oil Bodies, its tension),
  where the oil's index makes the optical path's step at the grid's hole
  the plate's relief reads. On the ring (0.85 to 0.97 of the radius) and
  outside the rim (half a cell to three cells past it) the most the picture
  varies round a circle; and the halo, the darkest of the circles outside
  the rim under the liquid four cells out.
*/
const relief = (page) => page.evaluate(async ({ N, SIZE, ZOOM, INSIDE_CELLS, LAG }) => {
  const PER = SIZE * 1.5 * ZOOM;
  await lab.create(N, N);
  const s = { ...lab.look('oil-and-water').settings, bubbleGlow: 0, bubbleTint: 0 };
  const DT = s.globalSpeed * 0.2;
  const over = { thinGap: 1, dt: DT, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate };
  if (!(s.oilBodies > 0.5 && s.oilTension > 0)) throw new Error(`bubbleround: Oil & Water lays no oil bodies (oilBodies ${s.oilBodies}, oilTension ${s.oilTension})`);
  // Teal water, an amber oil body of radius 0.2 round the middle, each with its own colour.
  const water = new Array(N * N * 4).fill(0), oil = new Array(N * N * 4).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4, rr = Math.hypot(x - 0.5, y - 0.5);
    if (rr > 0.45) continue;
    const [d, a] = rr < 0.2 ? [oil, [0.15, 0.6, 1.6]] : [water, [0.9, 0.25, 0.35]];
    for (let c = 0; c < 3; c++) d[k + c] = 1.3 * a[c];
    d[k + 3] = 1.3;
  }
  lab.solver().addMix(0.5, 0.5, 0.2, { oil: 1 });
  lab.addDye(water); lab.addOilDye(oil);
  lab.flush(DT); await lab.step(10, over, true);
  const mix = await lab.chemistry('mix');
  const mid = mix ? mix.data[(Math.floor(mix.n / 2) + Math.floor(mix.n / 2) * mix.n) * 4] : 0;
  if (!(mid > 0.9)) throw new Error(`bubbleround: line 5's bubble does not sit in oil (the mix ${mid} at the middle)`);
  const u = (Math.floor(0.5 * N) + 0.37) / N, v = (Math.floor(0.5 * N) + 0.61) / N;
  const lay = (r) => lab.solver().setBubbles(new Float32Array([u, v, r / N, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
  lay(INSIDE_CELLS * LAG);
  await lab.step(20, { ...over, bubbleClear: 1 });
  lay(INSIDE_CELLS);
  await lab.step(1, { ...over, bubbleClear: 0 });
  const p = new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.51 }));
  if (p.length !== SIZE * SIZE * 4) throw new Error(`bubbleround: a picture came back ${p.length} bytes`);
  const lum = (x, y) => {
    const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
    const at = (i, j) => { const k = 4 * (i + j * SIZE); return 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2]; };
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  const cell = PER / N, cx = SIZE / 2 + (u - 0.5) * PER, cy = SIZE / 2 - (v - 0.5) * PER, R = INSIDE_CELLS * cell;
  if (R + 5 * cell > SIZE / 2 - 4) throw new Error(`bubbleround: line 5's bubble and its surround (${(R + 5 * cell).toFixed(0)} px) do not fit a ${SIZE} px frame`);
  const circle = (rad) => { let a = Infinity, b = -Infinity, m = 0; for (let k = 0; k < 192; k++) { const t = (k / 192) * Math.PI * 2; const l = lum(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad); a = Math.min(a, l); b = Math.max(b, l); m += l / 192; } return { spread: b - a, mean: m }; };
  let ring = 0, out = 0, darkest = Infinity;
  /*
    Since 38h-18 the ring is the meniscus traced, a curve that climbs forty
    levels a pixel in places (half the real gap is 14 px here). Round a
    circle there the raster itself varies the read, whatever the bubble
    draws: measured 8.0 at 0.95 R, 1.5 at 0.87 R where the picture is flat.
    So the same circles are read on a perfectly round picture laid at the
    same pixel centres from this one's own profile (the mean round each
    circle, a tenth of a pixel apart), and what is judged is the spread
    past that one's; the raw spread is printed.
  */
  const lo = 0.8 * R, hi = R + 2, step = 0.1, prof = [];
  for (let d = lo - 2; d <= hi + 2; d += step) prof.push(circle(d).mean);
  const profAt = (d) => { const t = Math.min(prof.length - 1.001, Math.max(0, (d - (lo - 2)) / step)); const i = Math.floor(t); return prof[i] * (1 - (t - i)) + prof[i + 1] * (t - i); };
  const round = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) round[x + y * SIZE] = profAt(Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
  const lumR = (x, y) => {
    const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
    const at = (i, j) => round[i + j * SIZE];
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  const circleR = (rad) => { let a = Infinity, b = -Infinity; for (let k = 0; k < 192; k++) { const t = (k / 192) * Math.PI * 2; const l = lumR(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad); a = Math.min(a, l); b = Math.max(b, l); } return b - a; };
  let ringRaw = 0;
  for (let f = 0.85; f <= 0.971; f += 0.01) {
    const c = circle(f * R);
    ringRaw = Math.max(ringRaw, c.spread); ring = Math.max(ring, c.spread - circleR(f * R));
  }
  for (let d = 0.5; d <= 3.001; d += 0.1) { const c = circle(R + d * cell); out = Math.max(out, c.spread); darkest = Math.min(darkest, c.mean); }
  const liquid = circle(R + 4 * cell).mean;
  return { ring, ringRaw, out, halo: liquid - darkest, liquid };
}, { N, SIZE, ZOOM, INSIDE_CELLS, LAG });

/*
  Line 4: the most the picture varies round any circle inside the rim, for
  a hole cut at `lag` of the radius (1 whole) and then drawn at the full one.
*/
const inside = (page) => page.evaluate(async ({ N, SIZE, ZOOM, INSIDE_CELLS, LAG }) => {
  const PER = SIZE * 1.5 * ZOOM;
  const out = [];
  for (const lag of [LAG, 1]) {
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, 0.45, [0.9, 0.25, 0.35], 1.3);
    lab.flush(); await lab.step(10, { thinGap: 1 });
    // Off the grid's symmetry by a fraction of a texel, as line 1's.
    const u = (Math.floor(0.5 * N) + 0.37) / N, v = (Math.floor(0.5 * N) + 0.61) / N;
    const lay = (r) => lab.solver().setBubbles(new Float32Array([u, v, r / N, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
    lay(INSIDE_CELLS * lag);
    await lab.step(20, { bubbleClear: 1, thinGap: 1 });
    lay(INSIDE_CELLS);
    await lab.step(1, { bubbleClear: 0, thinGap: 1 });
    const s = { ...lab.look('oil-and-water').settings, bubbleGlow: 0, bubbleTint: 0 };
    const p = new Uint8ClampedArray(await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.51 }));
    if (p.length !== SIZE * SIZE * 4) throw new Error(`bubbleround: a picture came back ${p.length} bytes`);
    const lum = (x, y) => {
      const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
      const at = (i, j) => { const k = 4 * (i + j * SIZE); return 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2]; };
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
    const cx = SIZE / 2 + (u - 0.5) * PER, cy = SIZE / 2 - (v - 0.5) * PER, R = INSIDE_CELLS * PER / N;
    if (R > SIZE / 2 - 4) throw new Error(`bubbleround: line 4's bubble (${R.toFixed(0)} px) does not fit a ${SIZE} px frame`);
    let worst = 0, lo = Infinity, hi = 0;
    for (let f = 0.3; f <= 0.951; f += 0.01) {
      let a = Infinity, b = -Infinity;
      for (let k = 0; k < 192; k++) { const t = (k / 192) * Math.PI * 2; const l = lum(cx + Math.cos(t) * f * R, cy + Math.sin(t) * f * R); a = Math.min(a, l); b = Math.max(b, l); }
      worst = Math.max(worst, b - a); lo = Math.min(lo, a); hi = Math.max(hi, b);
    }
    // Outside the rim, the liquid: so a frame with no bubble drawn (all one level) is not a pass.
    let ring = 0;
    for (let k = 0; k < 48; k++) { const t = (k / 48) * Math.PI * 2; ring += lum(cx + Math.cos(t) * 1.3 * R, cy + Math.sin(t) * 1.3 * R) / 48; }
    // The wedge itself: the window's lamp at four tenths of the radius over the meniscus's band at nine tenths (an all-air inside passes the rest).
    const around = (f) => { let m = 0; for (let k = 0; k < 96; k++) { const t = (k / 96) * Math.PI * 2; m += lum(cx + Math.cos(t) * f * R, cy + Math.sin(t) * f * R) / 96; } return m; };
    out.push({ lag, worst, lo, ring, wedge: around(0.4) - around(0.9) });
  }
  return out;
}, { N, SIZE, ZOOM, INSIDE_CELLS, LAG });

const measure = (page, strict) => page.evaluate(async ({ N, SIZE, ZOOM, RAYS, BUBS, GAP_CELLS, strict }) => {
  const PER = SIZE * 1.5 * ZOOM; // screen pixels per plate uv (the frame shows 1/1.5 of the plate)
  const cell = PER / N;
  const PAST = [1, 1.5]; // cells outside a rim: the liquid ring of a bubble with room round it (rimOf)
  const lum = (p, x, y) => {
    // Bilinear, so a rim is read to a fraction of a pixel.
    const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
    const at = (i, j) => { const k = 4 * (Math.min(SIZE - 1, Math.max(0, i)) + Math.min(SIZE - 1, Math.max(0, j)) * SIZE); return 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2]; };
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  // Laid out in screen pixels round the frame's middle, then turned into plate uv on the grid.
  const place = (list) => list.map(([cells, fx, fy, sx, sy]) => {
    const u = 0.5 + sx / PER, v = 0.5 + sy / PER;
    // Snap the centre to a texel's corner, then put it the asked fraction in.
    const gu = (Math.floor(u * N) + fx) / N, gv = (Math.floor(v * N) + fy) / N;
    // The picture runs up the plate: a texture row read y-down lands in a canvas the other way (FLIP_Y).
    return { cells, u: gu, v: gv, px: SIZE / 2 + (gu - 0.5) * PER, py: SIZE / 2 - (gv - 0.5) * PER, rad: cells * cell };
  });
  /*
    The liquid a rim is read against is a ring just outside it, and since
    38h-16v that ring starts a whole cell out (PAST) for a bubble that has
    the room. It was 0.4 to 0.9 of a cell. The control is drawn from the
    field, and the field now holds all of a bubble's air instead of a third
    to three quarters of it, so the texels the rim crosses are fuller and
    the control's faceted dark band reaches up to a cell past the laid rim.
    The old ring lay inside that band: the control's own fault darkened the
    level it was compared with, and the rays with an edge to read fell from
    39 of 96 to 8 on the 2.5 cell bubble, so the plainer polygon was the one
    not found. No texel the rim crosses reaches past one cell, so a cell out
    is the liquid whatever the field holds. Read there the control is 8.8,
    11.3 and 11.6 px out of round on 64, 96 and 96 rays (bar 2.5), and the
    shader's own bubbles read every ray as before, 0.29 to 0.86 px (bar
    1.5). The search starts further out too, so the shader's line now also
    sees a smudge up to a cell outside a rim. The pair keeps the near ring:
    a neighbour 2.5 cells away has a skirt of its own out there.
  */
  const rimOf = (p, b, from = 0, to = Math.PI * 2, near = 0.4, far = 0.9) => {
    const radii = [];
    for (let k = 0; k < RAYS; k++) {
      const t = from + ((k + 0.5) / RAYS) * (to - from), dx = Math.cos(t), dy = Math.sin(t);
      const R = b.rad;
      let dark = Infinity, lit = 0, n = 0;
      // The darkest from 0.3 R to the rim: on the lamp ground (since 38h-18) the dark is the meniscus's band just inside the rim, the window bright.
      for (let r = 0.3 * R; r <= R; r += 0.25) dark = Math.min(dark, lum(p, b.px + dx * r, b.py + dy * r));
      for (let r = R + near * cell; r <= R + far * cell; r += 0.25) { lit += lum(p, b.px + dx * r, b.py + dy * r); n++; }
      lit /= n;
      const mid = (dark + lit) / 2;
      // The outermost crossing between 0.5 R and the lit ring.
      let edge = NaN;
      for (let r = R + near * cell; r >= 0.5 * R; r -= 0.05) {
        if (lum(p, b.px + dx * r, b.py + dy * r) < mid) {
          // Interpolated within the step it crossed in, never past it (a flat step used to throw the edge hundreds of pixels out).
          const frac = (mid - lum(p, b.px + dx * r, b.py + dy * r)) / Math.max(1e-3, lum(p, b.px + dx * (r + 0.05), b.py + dy * (r + 0.05)) - lum(p, b.px + dx * r, b.py + dy * r));
          edge = r + 0.05 * Math.min(1, Math.max(0, frac)); break;
        }
      }
      // No edge to read: on the shader a fault; on the control a bubble too faint to have a rim, which is a spread of its own.
      if (!(lit - dark > 40)) { if (strict) throw new Error(`bubbleround: the ${b.cells} cell bubble's ray ${k} goes from ${dark.toFixed(0)} to ${lit.toFixed(0)}, no edge to read`); edge = NaN; }
      radii.push(edge);
    }
    if (radii.some((r) => !Number.isFinite(r)) && strict) throw new Error(`bubbleround: the ${b.cells} cell bubble has a ray with no crossing`);
    /*
      The control's rays with an edge to read. On the lamp ground (since
      38h-18) the field's drawing is a faceted dark band that reaches past
      the laid rim on some rays, so the lit ring there is dark too and the
      ray has no edge; until then any such ray made the bubble a spread of
      Infinity, which on the lamp ground was every bubble, a control that
      measured nothing. Now the spread is of the rays that do cross, if at
      least a third of them do.
    */
    const read = radii.filter((r) => Number.isFinite(r));
    if (read.length < RAYS / 3) return { cells: b.cells, rad: b.rad, spread: Infinity, mean: NaN, read: read.length };
    const mean = read.reduce((s, r) => s + r, 0) / read.length;
    return { cells: b.cells, rad: b.rad, spread: Math.max(...read) - Math.min(...read), mean, read: read.length };
  };
  const scene = async (list, macroAmount) => {
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
    lab.flush(); await lab.step(10);
    const flat = list.flatMap((b) => [b.u, b.v, b.cells / N, 1]);
    const fing = list.flatMap((_, i) => [0, 0, ((i + 0.5) / list.length) * Math.PI * 2 * 0.999, 0.5]);
    lab.solver().setBubbles(new Float32Array(flat), list.length, new Float32Array(fing));
    await lab.step(2, { bubbleClear: 1 });
    const p = new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, bubbleGlow: 0, bubbleTint: 0 }, { zoom: ZOOM, macroAmount, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8 }));
    if (p.length !== SIZE * SIZE * 4) throw new Error(`bubbleround: a picture came back ${p.length} bytes`);
    return p;
  };
  // A row across the frame's middle, 30 px apart.
  let x = -SIZE / 2 + 40;
  const row = place(BUBS.map(([c, fx, fy]) => { const r = c * cell; x += r; const at = [c, fx, fy, x, 0]; x += r + 30; return at; }));
  if (x > SIZE / 2 - 10) throw new Error(`bubbleround: the row runs to ${x.toFixed(0)} px past the middle of a ${SIZE} px frame`);
  const plate = await scene(row, 0);
  // Two of 4 cells, GAP_CELLS apart: each read on the half facing the other.
  const apart = 8 + GAP_CELLS;
  const pair = place([[4, 0.5, 0.5, -apart / 2 * cell, 0], [4, 0.5, 0.5, apart / 2 * cell, 0]]);
  pair[1].u = pair[0].u + apart / N; pair[1].px = pair[0].px + apart * cell;
  const two = await scene(pair, 0);
  return {
    plate: row.map((b) => rimOf(plate, b, 0, Math.PI * 2, ...PAST)),
    pair: [rimOf(two, pair[0], -Math.PI / 2, Math.PI / 2), rimOf(two, pair[1], Math.PI / 2, Math.PI * 1.5)],
  };
}, { N, SIZE, ZOOM, RAYS, BUBS, GAP_CELLS, strict });

const plain = await openLab();
let now, then, holeNow, holeThen, reliefNow, reliefThen, beadsNow, beadsThen;
try { now = await measure(plain.page, true); holeNow = await inside(plain.page); reliefNow = await relief(plain.page); beadsNow = await beadsIn(plain.page); } finally { await plain.close(); }
const control = await openLab({ plugins: [CONTROL], tag: 'field-outline' });
try {
  if (control.js === plain.js) throw new Error('bubbleround: the control built the same bundle as the plain lab (its edit matched nothing)');
  then = await measure(control.page, false);
} finally { await control.close(); }

const flat = await openLab({ plugins: [CONTROL_RELIEF_HOLE], tag: 'grid-relief' });
try {
  if (flat.js === plain.js) throw new Error('bubbleround: the relief\'s control built the same bundle as the plain lab (its edit matched nothing)');
  reliefThen = await relief(flat.page);
} finally { await flat.close(); }

const hole = await openLab({ plugins: [CONTROL_HOLE, CONTROL_PLATE], tag: 'grid-hole' });
try {
  if (hole.js === plain.js) throw new Error('bubbleround: the hole\'s control built the same bundle as the plain lab (its edit matched nothing)');
  holeThen = await inside(hole.page);
} finally { await hole.close(); }

const over = await openLab({ plugins: [CONTROL_BEADS], tag: 'beads-over-air' });
try {
  if (over.js === plain.js) throw new Error('bubbleround: the beads\' control built the same bundle as the plain lab (its edit matched nothing)');
  beadsThen = await beadsIn(over.page);
} finally { await over.close(); }

const row = (r) => `${String(r.cells).padStart(4)} cells (${r.rad.toFixed(1)} px): spread ${r.spread.toFixed(2)} px, mean ${r.mean.toFixed(2)} px, ${r.read} of ${RAYS} rays read`;
for (const [name, m] of [['the shader', now], ['the control (drawn from the field)', then]]) {
  console.log(`   ${name}:`);
  for (const k of ['plate', 'pair']) for (const r of m[k]) console.log(`     ${k.padEnd(7)} ${row(r)}`);
}

for (const [name, m] of [['the shader', holeNow], ['the control (the grid\'s hole inside the rim)', holeThen]]) {
  console.log(`   inside the rim, ${name}:`);
  for (const r of m) console.log(`     hole cut at ${r.lag} of the radius: varies ${r.worst.toFixed(1)} levels round a circle (darkest ${r.lo.toFixed(0)}, the liquid round it ${r.ring.toFixed(0)}, the window at 0.4 R over the wedge at 0.9 R ${r.wedge.toFixed(1)})`);
}

const worst = (rs, f) => Math.max(...rs.map(f));
const sp = (r) => r.spread, off = (r) => Math.abs(r.mean - r.rad);
check(`round on the plate (worst spread ${worst(now.plate, sp).toFixed(2)} px ≤ ${ROUND_PX})`, worst(now.plate, sp) <= ROUND_PX);
const ctrlBig = then.plate.filter((r) => r.cells >= 2.5);
check(`the control is a polygon on the bubbles of 2.5 cells and more (least spread ${Math.min(...ctrlBig.map(sp)).toFixed(2)} px > ${CONTROL_PX}, each read on a third of its rays or more)`, ctrlBig.length >= 3 && ctrlBig.every((r) => Number.isFinite(r.spread)) && Math.min(...ctrlBig.map(sp)) > CONTROL_PX);
check(`at the laid radius on the plate (worst ${worst(now.plate, off).toFixed(2)} px off ≤ ${PLACE_PX})`, worst(now.plate, off) <= PLACE_PX);
check(`neighbours ${GAP_CELLS} cells apart keep their own rims (worst spread ${worst(now.pair, sp).toFixed(2)} px ≤ ${ROUND_PX}, worst ${worst(now.pair, off).toFixed(2)} px off ≤ ${PLACE_PX})`, worst(now.pair, sp) <= ROUND_PX && worst(now.pair, off) <= PLACE_PX);

const insideNow = Math.max(...holeNow.map((r) => r.worst)), insideThen = Math.min(...holeThen.map((r) => r.worst));
check(`no grid inside the rim (worst ${insideNow.toFixed(1)} levels round a circle ≤ ${INSIDE_LV}; the bubble drawn, its darkest ${Math.max(...holeNow.map((r) => r.lo)).toFixed(0)} under the liquid round it by 40 or more)`,
  insideNow <= INSIDE_LV && holeNow.every((r) => r.ring - r.lo >= 40));
check(`the meniscus holds its wedge of liquid (0.9 R darker than the lamp's window at 0.4 R by ${Math.min(...holeNow.map((r) => r.wedge)).toFixed(1)} levels ≥ ${INSIDE_WEDGE_LV})`, holeNow.every((r) => r.wedge >= INSIDE_WEDGE_LV));
check(`the control reads the grid's hole inside the rim (least ${insideThen.toFixed(1)} levels > ${INSIDE_CONTROL_LV})`, insideThen > INSIDE_CONTROL_LV);

for (const [name, r] of [['the shader', reliefNow], ['the control (the relief read off the grid\'s hole)', reliefThen]]) {
  console.log(`   by a bubble in oil, ${name}: the ring varies ${r.ring.toFixed(1)} levels round a circle, outside the rim ${r.out.toFixed(1)}, the halo ${r.halo.toFixed(1)} under the liquid four cells out (${r.liquid.toFixed(0)})`);
}
check(`in oil, no grid in the relief by a bubble (the ring ${reliefNow.ring.toFixed(1)} past a round picture's at the same pixels, raw ${reliefNow.ringRaw.toFixed(1)}, outside the rim ${reliefNow.out.toFixed(1)} levels round a circle ≤ ${RELIEF_LV}; the halo ${reliefNow.halo.toFixed(1)} ≤ ${HALO_LV})`,
  reliefNow.ring <= RELIEF_LV && reliefNow.out <= RELIEF_LV && reliefNow.halo <= HALO_LV);
check(`the control reads the grid's hole in the relief (worst ${Math.max(reliefThen.ring, reliefThen.out).toFixed(1)} levels > ${RELIEF_CONTROL_LV}, the halo ${reliefThen.halo.toFixed(1)} > ${HALO_CONTROL_LV})`,
  Math.max(reliefThen.ring, reliefThen.out) > RELIEF_CONTROL_LV && reliefThen.halo > HALO_CONTROL_LV);

console.log(`   beads by a pocket, the shader: inside the rim ${beadsNow.inside} levels from the picture with none, the bead across the rim ${beadsNow.outside} outside it; the control (beads told nothing of the pocket): inside ${beadsThen.inside}, outside ${beadsThen.outside}`);
check(`no bead inside the pocket (inside the rim ${beadsNow.inside} levels from no beads ≤ ${BEAD_IN_LV}; the bead across the rim shows outside it, ${beadsNow.outside} > ${BEAD_OUT_LV}, and its mirror where none lies does not, ${beadsNow.mirror} ≤ ${BEAD_IN_LV})`,
  beadsNow.inside <= BEAD_IN_LV && beadsNow.outside > BEAD_OUT_LV && beadsNow.mirror <= BEAD_IN_LV);
check(`the control draws beads on the pocket's window (inside ${beadsThen.inside} levels > ${BEAD_CONTROL_LV})`, beadsThen.inside > BEAD_CONTROL_LV);

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
