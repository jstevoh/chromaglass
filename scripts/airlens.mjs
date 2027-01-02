#!/usr/bin/env node
/**
 * An air bubble as a projector throws it, measured on the lab's plate.
 *
 *   npm run airlens      (any adapter that computes: scripts/lab.mjs)
 *
 * The research on bubbles and drops (bubbles-and-drops.md, in the project's
 * shared files, item 2) found that the bubbles were drawn as a camera with a
 * front light sees a soap bubble: a bright crescent, a white highlight, film
 * colour round the rim. A bubble between a projector's glasses is none of
 * that. It is a pocket of air with the liquid pushed out, and its curved
 * edge bends the lamp's light three times as hard as an oil drop does, out of
 * the projection lens: so a small one is a dark disc round a pin-point, a big
 * one, flattened into a pancake by the glasses, a clear window edged in a
 * band from half the gap. The macro closeup is still the camera (the owner's
 * "both", as for the drops: npm run droplens): the same bubble, seen by a
 * lens near enough to take the light the wall turns aside.
 *
 * Since 38h-18 the projector's bubble is the meniscus traced (a ray from the
 * lens back through a half-round wall of water, src/lib/bubbleOptics.ts),
 * and its band is half the real gap wide: a millimetre at rest, about a cell
 * of this grid, where it was the drops' tuned three. So the ball is now a
 * bubble under a cell (0.8, at 8x), and 2.5 cells is already a window, to
 * the projector and, since 38h-18e, to the closeup's camera too: one bubble,
 * one half gap, whichever lens looks at it. The camera's had been left at the
 * drops' tuned half gap, 3.2 times the air's own.
 *
 * Each question is asked of one bubble laid in the solver's own air field
 * (setBubbles, then two steps to stamp it and take the dye out under it), on
 * a plate of one grey, with the camera on the bubble. Where the bubble is in
 * the frame is found from the frame: every pixel that differs from the same
 * plate drawn with the bubbles' shading off. A field stamped upside down
 * (the orientation trap in wgsl/air.ts) puts that away from the frame's
 * middle, and the check stops rather than measuring the plate beside it.
 *
 * Brightness is read against the bubble's own middle, not the plain frame:
 * the plain frame has no liquid there, and no liquid is black on the dark
 * ground. The plate is drawn on the lamp ground (lampGround 1) because the
 * window is the plate itself, not a tint of the dye (scripts/bubblelook.mjs
 * holds that on both grounds): on the default black ground the window is
 * black and there is nothing lit to hold the lens against.
 */
import { openLab } from './lab.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

/*
  The predictions, from the law the shader is written from (PLAN 38h-18,
  src/lib/bubbleOptics.ts, the same numbers wgsl/bubbleOptics.ts is built
  from, so an edit there moves the shader and the check together). A ray
  from the lens traced back through the meniscus, a half-round wall half
  the gap wide (a ball's whole radius under half the gap): refracted twice
  at the air and the water, it leaves the stage tilted, and once the tilt
  is past the lens's aperture (BUBBLE_NA, the bulb's disc BUBBLE_BULB_FILL
  of it) the lamp is not there to be seen. Before 38h-18 this read a fixed
  core (AIR_CORE, X / sqrt(1 + X^2) of the curved part) and a band that
  left a tenth of the light (AIR_DARK) from plate.ts: one smoothstep where
  the law has a curve, and a band from the drops' tuned half gap, three
  times the real one.
*/
const LIB = 'node_modules/.cache/airlens-optics.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/bubbleOptics.ts'; export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';",
    resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: fileURLToPath(new URL(`../${LIB}`, import.meta.url)), logLevel: 'warning',
});
const O = await import(new URL(`../${LIB}`, import.meta.url).href);
const NW = O.N_WATER_RGB[1];
// As airHalfGap reads it (wgsl/bubbleOptics.ts): no gap in the view (a blank field) is the gap at rest.
const halfAt = (gap) => 0.5 * O.DISH_GAP_FIELD_UV * (gap > 0.001 ? gap : O.DISH_REST_GAP);
/*
  The brightness at tilt s against the middle's (s = 0), the green line:
  the lamp through the two faces and the aperture, times the dye's light
  through the liquid that shares the gap (through^share, through the dye
  column's own transmission, read from the frame as the liquid round the
  bubble over the window, the window's two faces put back).
*/
const profile = (s, ball, through) => {
  const at = (t) => O.meniscusLight(t, NW, 0, ball).lamp * Math.pow(through, O.meniscusRay(t, NW, ball).share);
  return at(s) / at(0);
};
// The tilt where that falls to half, by halving (it falls monotonically to the aperture's edge).
const halfTilt = (ball, through) => {
  let lo = 0, hi = 0.7;
  for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (profile(m, ball, through) > 0.5) lo = m; else hi = m; }
  return (lo + hi) / 2;
};
const T0 = O.meniscusRay(0, NW, 0).lamp;
/*
  The same for the closeup's camera, which takes the ray wherever the wall
  sends it (the light pad fills the water's whole critical cone, wgsl/
  closeupDepth.ts), so nothing of the aperture is in it: what is left is
  Fresnel's share at the two faces of the wall and the liquid beside the
  wall, as much of the gap as the pocket leaves (through^share). Good up to
  the tilt where the wall reflects everything (s = 1/n, 0.75).
*/
const camProfile = (s, ball, through) => {
  const at = (t) => (1 - O.fresnelOut(t, NW)) ** 2 * Math.pow(through, O.meniscusRay(t, NW, ball).share);
  return at(s) / at(0);
};
// Where, as a fraction of the laid radius, the brightness is half the middle's (dropFlat and dropBand in plate/view.ts).
const halfPoint = (R, rho, through) => {
  const flat = Math.min(0.95, Math.max(0, 1 - rho / R));
  return flat + halfTilt(Math.min(R / rho, 1), through) * (1 - flat);
};
// The research's anchor below is for a ball in clear water.
const CORE = halfTilt(1, 1);

/*
  Iridescence at its default, which every look has always had: the plate's
  bubble takes film colour only above it (plate.ts). Read from the defaults,
  and handed to every frame, so the check does not lean on what the lab
  happens to start from.
*/
const typesSrc = readFileSync(new URL('../src/types.ts', import.meta.url), 'utf8');
const IRID = Number((typesSrc.match(/\n  iridescence: ([0-9.]+),/) ?? [])[1]);
if (!Number.isFinite(IRID)) throw new Error('no default iridescence in types.ts');
const N = 192, S = 512, ZOOM = 3;
/*
  Line 9: how near the camera's wall has to be to the law's, as a share of the
  bubble's own middle, and the projector's against the liquid. The law puts
  the camera's wall 7 to 8 hundredths under the middle; a quarter of that also
  tells the right dye beside the wall from half of it or half as much again.

  CAM_TRAPPED: past the wall's critical tilt (0.75) all the light is turned
  back, so the ball's ring there is dark, whatever the dye. The line needs it:
  the solver's own hole in the dye, with no bubble drawn at all, has a wall
  near enough the law's brightness (0.93 and 0.94) to pass the first part, and
  no dark ring. THROUGH is what the lamp keeps through the grey plate, known
  from the dye laid: a law handed a wrong depth of dye is not asked.
*/
const CAM_NEAR = 0.02, CAM_TRAPPED = 0.3, THROUGH = [0.4, 0.7], PROJ_DARK = 0.7;
// Line 10: part way in, each view within this of its own (0.35 the projector's, 0.65 the camera's).
const FADE_NEAR = 0.05;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab();
try {
  const m = await page.evaluate(async ({ N, S, ZOOM, IRID, GAP_UV, REST }) => {
    const DIM = [0.6, 0.6, 0.6];
    // The closeup's own paint detail is laid over the whole frame, bubble or
    // none; what is asked is the bubble, so it is off in both views.
    // The lamp ground too: a bubble's clear middle is the plate there, not a
    // tint of the dye, so on the default black ground (dye is light on black)
    // the window is black and there is nothing lit to measure the lens against.
    // The lamp ground makes the window the lamp, as a projector shows it.
    const QUIET = { macroCells: 0, macroLacing: 0, macroDepth: 0, macroEdgeDetail: 0, macroRelief: 0, lampGround: 1 };
    const lum = (px, i) => 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
    /*
      One bubble of r cells at (x, y) on the grey plate, the glasses bowed by
      curve (0 at rest), photographed at 3x with the bubbles' shading on and
      off. The half gap under it comes back from the solver, as the plate
      reads it.
    */
    const shoot = async (x, y, r, { curve = 0, set = {}, cam = {} } = {}) => {
      await lab.create(N);
      /*
        One even grey, not the lattice of small discs this laid until 38h-18:
        the plate now reads the liquid past the grid's hole across the hole's
        ramp outside the rim too (bubbleColumn, three texels, 96 px at 8x),
        and over a lattice that read moves the discs, so the bubbles-off
        picture differed from the bubbles-on one far past the bubble and the
        box below found it 8 px off (x 209 to 319 round a 26 px ball).
      */
      // Half the lamp through it, about what the lattice let through: a darker
      // grey (1.2 laid evenly lets a seventh through) lifts every ratio to the
      // liquid by whatever small light the camera's wall adds over it.
      lab.dyeDisc(0.5, 0.5, 0.6, DIM, 0.4);
      lab.flush(); await lab.step(2);
      lab.solver().setBubbles(new Float32Array([x, y, r / N, 1]), 1, new Float32Array(4));
      await lab.step(2, { plateCurve: curve });
      const sq = await lab.squeeze();
      // No readback is an error, not a gap of nothing.
      if (!sq) throw new Error('no gap read back from the solver');
      const gap = sq.gap[Math.floor(y * sq.n) * sq.n + Math.floor(x * sq.n)];
      if (!(gap > 0.001)) throw new Error(`the gap under the bubble reads ${gap}`);
      const view = { zoom: ZOOM, macroAmount: 0, view: true, cx: x, cy: y, ...cam };
      // Bubbles at full strength: the bubble is composited at strength times
      // 0.7..1 (the film term), so at 0.8 a fifth to a quarter of the plate
      // shows through the band and the band measures 25% where it is drawn dark.
      const on = await lab.render(S, { ...QUIET, bubbleGlow: 0, bubbleTint: 0, iridescence: IRID, ...set }, { ...view, bubbles: 1 });
      // The off picture is handed the air field too (airField), because the
      // plate lays the air over the dye's relief (33b, plateSlope.ts holds it): flat dye
      // beside a bubble's hole. Without it the difference between the two is
      // the bubble's drawing plus that relief going flat, and the box found
      // below is lopsided by the dye's own light (the middle read 7 px off).
      // With it, the difference is only what the bubble pass draws.
      const off = await lab.render(S, { ...QUIET, bubbleGlow: 0, bubbleTint: 0, iridescence: IRID, ...set }, { ...view, bubbles: 0, airField: true });
      let x0 = S, x1 = -1, y0 = S, y1 = -1;
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
        const i = (yy * S + xx) * 4;
        if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) {
          x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy);
        }
      }
      if (x1 < 0) throw new Error(`no bubble in the frame at (${x}, ${y})`);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, found = Math.max(x1 - x0, y1 - y0) / 2;
      if (Math.abs(cx - S / 2) > 6 || Math.abs(cy - S / 2) > 6) throw new Error(`the bubble at (${x}, ${y}) is at (${cx}, ${cy}) px, not the frame's middle (it differs from x ${x0} to ${x1}, y ${y0} to ${y1})`);
      /*
        The middle's brightness: a disc a tenth of the radius round the centre,
        inside the smallest core asked about here (0.27).
      */
      const rad = r / N * S * 1.5 * (cam.zoom ?? ZOOM);
      let mid = 0, nm = 0;
      for (let yy = Math.floor(S / 2 - 0.1 * rad); yy <= Math.ceil(S / 2 + 0.1 * rad); yy++) {
        for (let xx = Math.floor(S / 2 - 0.1 * rad); xx <= Math.ceil(S / 2 + 0.1 * rad); xx++) {
          if (Math.hypot(xx - S / 2, yy - S / 2) > 0.1 * rad) continue;
          mid += lum(on, (yy * S + xx) * 4); nm++;
        }
      }
      mid /= nm;
      /*
        Where the brightness first falls under half the middle's, walking out
        a pixel at a time in each of the four directions and interpolating
        between the two pixels either side; the four averaged, so a centre a
        pixel off cancels. As a fraction of the laid radius.
      */
      const crossings = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => {
        let prev = null;
        for (let t = 0; t <= Math.ceil(rad) + 2; t++) {
          const f = lum(on, ((S / 2 + dy * t) * S + S / 2 + dx * t) * 4) / Math.max(1, mid);
          if (f < 0.5) return prev ? prev.t + (prev.f - 0.5) / (prev.f - f) : 0;
          prev = { t, f };
        }
        return Infinity;
      });
      const edge = crossings.reduce((a, b) => a + b, 0) / 4 / rad;
      /*
        Over a ring of radii lo to hi: the brightness's mean, median, brightest
        in a hundred and brightest, against the middle's; the mean colour; and
        the mean of each pixel's own chroma (its brightest channel less its
        dimmest), which a film whose hue changes across the window cannot
        average away to grey as the mean colour can.
      */
      const ring = (lo, hi, px = on) => {
        const ls = []; const c = [0, 0, 0]; let chroma = 0;
        for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
          const d = Math.hypot(xx - S / 2, yy - S / 2) / rad;
          if (d < lo || d > hi) continue;
          const i = (yy * S + xx) * 4;
          ls.push(lum(px, i));
          c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2];
          chroma += Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]);
        }
        const n = ls.length;
        if (n < 20) throw new Error(`only ${n} pixels from ${lo} to ${hi} of the radius`);
        ls.sort((a, b) => a - b);
        const k = Math.max(1, mid);
        return { mean: ls.reduce((a, b) => a + b, 0) / n / k, median: ls[Math.floor(n / 2)] / k, top: ls[Math.floor(0.99 * (n - 1))] / k,
          max: ls[n - 1] / k, rgb: c.map((v) => v / n), chroma: chroma / n };
      };
      // The liquid round it, from the frame without the bubbles' shading, in the same units as mid.
      const liquid = ring(1.4, 1.7, off).mean * Math.max(1, mid);
      /*
        The meniscus's ring from tilt a to b, as dropFlat and dropBand place
        it (plate/view.ts): the flat window ends half the gap in from the
        rim (the air's half gap, airHalfGap), a ball is curved throughout.
      */
      const rho = GAP_UV * (gap > 0.001 ? gap : REST), R = r / N;
      const flat = Math.min(0.95, Math.max(0, 1 - rho / R));
      const tilt = (a, b) => ring(flat + a * (1 - flat), flat + b * (1 - flat));
      return { gap, mid, rad, found, liquid, edge, crossings, ring, tilt, off };
    };
    const out = {};
    /*
      A ball: under the air's half gap (about a cell at rest on this grid),
      so curved from its middle to its rim, at 8x so its 26 px resolve the
      law. Its band is where the meniscus has tipped past the aperture's
      edge (tilt 0.4 to 0.55).
    */
    {
      const b = await shoot(0.5, 0.42, 0.8, { cam: { zoom: 8 } });
      out.ball = { gap: b.gap, mid: b.mid, rad: b.rad, found: b.found, liquid: b.liquid, edge: b.edge, band: b.tilt(0.4, 0.55).mean };
      // The same ball to the closeup's camera (line 9).
      const c = await shoot(0.5, 0.42, 0.8, { cam: { zoom: 8, macroAmount: 1 } });
      out.ballCam = { gap: c.gap, mid: c.mid, band: c.tilt(0.4, 0.55).mean, trapped: c.tilt(0.78, 0.88).mean, liquid: c.ring(1.6, 2.0).mean };
    }
    /*
      A small bubble, 2.5 cells: a pancake, the real half gap being a cell,
      in both views (the projector's since 38h-18, the camera's since
      38h-18e). It has one wall, so both are read on it, at tilt 0.4 to 0.55.
    */
    {
      const s = await shoot(0.5, 0.42, 2.5);
      // Each with the liquid well clear of it (1.6 to 2 radii), in the same units: line 9's reference.
      const at = (v) => ({ band: v.tilt(0.4, 0.55).mean, liquid: v.ring(1.6, 2.0).mean });
      out.small = { gap: s.gap, mid: s.mid, rad: s.rad, found: s.found, liquid: s.liquid, edge: s.edge, ...at(s) };
      const c = await shoot(0.5, 0.42, 2.5, { cam: { macroAmount: 1 } });
      out.smallCam = { gap: c.gap, mid: c.mid, ...at(c) };
      /*
        Part way into the closeup: the bubble changes view with the drops,
        over the middle fifth of the zoom's fade (dropCam, smoothstep 0.4 to
        0.6), not across the whole of it. At 0.35 of the way it is still the
        projector's, at 0.65 already the camera's.
      */
      out.early = at(await shoot(0.5, 0.42, 2.5, { cam: { macroAmount: 0.35 } }));
      out.late = at(await shoot(0.5, 0.42, 2.5, { cam: { macroAmount: 0.65 } }));
    }
    // A big one, 12 cells, a pancake: flat but for half the gap round its edge.
    {
      /*
        The window: how bright its middle fifth is against its outer part
        (0.4 to 0.6 of the radius), which a dome's shading darkens outward;
        and its brightest pixel in a hundred against the median, which a
        highlight lifts. Not the brightest pixel against the dimmest: the
        lab's plate is laid in a lattice of dye discs, and the liquid's hue
        the window carries is read from a ring round the bubble through
        where in it each point is, so the window has a grain of a few
        percent (measured, 151 to 164 against a middle of 157).
      */
      const win = (s) => { const w = s.ring(0, 0.6); return { dome: s.ring(0, 0.2).mean / s.ring(0.4, 0.6).mean, glint: w.top / w.median, peak: w.max / w.median, rgb: w.rgb, chroma: w.chroma, plateChroma: s.ring(0, 0.6, s.off).chroma }; };
      const s = await shoot(0.5, 0.5, 12);
      out.big = { gap: s.gap, mid: s.mid, rad: s.rad, found: s.found, liquid: s.liquid, edge: s.edge, ...win(s), band: s.tilt(0.4, 0.55).mean };
      out.bigCam = win(await shoot(0.5, 0.5, 12, { cam: { macroAmount: 1 } }));
      out.film = win(await shoot(0.5, 0.5, 12, { set: { iridescence: 1 } }));
      /*
        The glasses bowed apart in the middle (plateCurve +0.5), so the gap
        under the bubble is wider and its band should begin further in; and
        pressed together (-0.5), printed. Pressed, the band is a cell and a
        tenth wide, inside the air field's own antialiased rim (a texel and a
        half, wgsl/air.ts), where the coverage that weights where a point is
        falls steeply and pulls its reading inward: the band is drawn two or
        three pixels further out at 3x than the gap says (measured 0.929
        against 0.902). That is the field's resolution, not the optics, so
        the band's following the gap is asked where the field can resolve it.
      */
      const w = await shoot(0.5, 0.5, 12, { curve: 0.5 });
      out.wide = { gap: w.gap, edge: w.edge, mid: w.mid, liquid: w.liquid };
      const p = await shoot(0.5, 0.5, 12, { curve: -0.5 });
      out.press = { gap: p.gap, edge: p.edge, mid: p.mid, liquid: p.liquid };
    }
    return out;
  }, { N, S, ZOOM, IRID, GAP_UV: 0.5 * O.DISH_GAP_FIELD_UV, REST: O.DISH_REST_GAP });

  /*
    The dye's light through the liquid, per shot: the liquid round the bubble
    over the lamp, the big bubble's window with its two faces (T0) put back
    (a ball's middle has liquid above and below it, so it is not the lamp).
    A clear plate reads 1; this one's grey about a half.
  */
  const through = (v) => Math.min(1, Math.max(0.05, (v.liquid / Math.max(m.big.mid, 1)) * T0));
  const pred = (v, cells) => halfPoint(cells / N, halfAt(v.gap), through(v));
  // The band's mean against the middle, as the law has it over tilt 0.4 to 0.55.
  const bandPred = (v, cells) => {
    const ball = Math.min((cells / N) / halfAt(v.gap), 1);
    let sum = 0; for (let k = 0; k <= 30; k++) sum += profile(0.4 + 0.15 * k / 30, ball, through(v));
    return sum / 31;
  };
  console.log(`     a ball's light halves at tilt ${CORE.toFixed(3)} of its meniscus (aperture ${O.BUBBLE_NA}, water ${NW.toFixed(4)}); the half gap at rest ${(halfAt(0) * N).toFixed(2)} cells`);
  /*
    One anchor that does not move with the law's constants: the research's
    table (bubbles-and-drops.md, item 1) has the core of an air bubble in
    water at 0.06 to 0.22 of the radius for the bare lens (NA 0.05 to 0.2),
    and the effective aperture the drops use, 0.25, puts it a little past
    that. A core outside 0.15 to 0.35 is no longer air in water, whatever
    the constants say (an oil drop's is 0.71).
  */
  check('the aperture puts an air bubble\'s core where the research does', CORE > 0.15 && CORE < 0.35,
    `${CORE.toFixed(3)} of the curved part`);
  const predBall = pred(m.ball, 0.8), predS = pred(m.small, 2.5), predB = pred(m.big, 12);
  /*
    The frame finds each bubble at least the size it was laid, less three
    pixels. Until 38h-18 it was to three pixels either way; now the frame
    with the bubbles off shows the solver's hole, which runs past a rim the
    grid cannot draw (a ball under a cell cuts a hole of one and a half),
    and the bubbles-on frame covers that ramp with the liquid past it, so
    the difference reaches the hole's edge. Where the rim is is held by the
    lines below, to four and two hundredths of the radius against the law.
  */
  // And no wider than the hole's ramp past it (three texels, bubbleColumn's COLUMN_HOLE), so a skirt or halo drawn past the rim still fails.
  const cellPx = (b, cells) => b.rad / cells;
  const sized = [[m.ball, 0.8], [m.small, 2.5], [m.big, 12]].every(([b, cells]) => b.found >= b.rad - 3 && b.found <= b.rad + 3 * cellPx(b, cells) + 3);
  console.log(`     the bubbles found ${m.ball.found.toFixed(1)}, ${m.small.found.toFixed(1)} and ${m.big.found.toFixed(1)} px across their radius, laid ${m.ball.rad.toFixed(1)}, ${m.small.rad.toFixed(1)} and ${m.big.rad.toFixed(1)}`);
  /*
    How dark the band is, as well as where: what the law leaves there (none
    of the lamp once the meniscus has tipped past the aperture) within five
    hundredths of the middle. Where it begins barely depends on how dark it
    is, so a band half as dark would pass on position alone.
  */
  const bandOk = (v, cells) => Math.abs(v.band - bandPred(v, cells)) <= 0.05;
  /*
    Within four hundredths of the radius: a pixel of the ball's 26 at 8x, and
    of the small bubble's 29 at 3x. Each bubble is drawn from its own disc in
    the list (38h-15), so where in it a point is is exact; the pixel's four
    samples blur the curve by a quarter pixel either way.
  */
  check('projected, a ball under half the gap is a dark disc round a pin-point',
    sized && Math.abs(m.ball.edge - predBall) <= 0.04 && bandOk(m.ball, 0.8),
    `half as bright as its middle ${m.ball.edge.toFixed(3)} of the radius out (the law says ${predBall.toFixed(3)}); ${(100 * m.ball.band).toFixed(0)}% of its middle at tilt 0.4 to 0.55 (says ${(100 * bandPred(m.ball, 0.8)).toFixed(0)}%)`);
  check('and a small one past it is a window already',
    sized && Math.abs(m.small.edge - predS) <= 0.04 && bandOk(m.small, 2.5),
    `half as bright ${m.small.edge.toFixed(3)} of the radius out (the law says ${predS.toFixed(3)}); ${(100 * m.small.band).toFixed(0)}% at tilt 0.4 to 0.55 (says ${(100 * bandPred(m.small, 2.5)).toFixed(0)}%)`);
  /*
    Within two hundredths, about three pixels of the big bubble's 138: its
    band's inner edge is where a pancake's meniscus begins and the aperture's
    core ends in it, both from the gap the solver says is under it.
  */
  check('projected, a big bubble is a clear window edged in a band from half the gap',
    sized && Math.abs(m.big.edge - predB) <= 0.02 && bandOk(m.big, 12),
    `half as bright ${m.big.edge.toFixed(3)} of the radius out (half the gap, ${(halfAt(m.big.gap) * N).toFixed(2)} cells, and the law say ${predB.toFixed(3)}); ${(100 * m.big.band).toFixed(0)}% at tilt 0.4 to 0.55 (says ${(100 * bandPred(m.big, 12)).toFixed(0)}%)`);
  /*
    And clear: every figure above is against the bubble's own middle, which
    says nothing of how bright the middle is. The window is the lamp through
    air where the liquid was, so it is at least as bright as the liquid
    round it; and a ball's pin-point is the same lamp through what liquid
    shares the gap at its middle, within a fifth of what the law says.
  */
  // A ball's middle shares the gap with the liquid above and below it (1 - R/rho of it): the lamp through that much dye.
  const ballMid = Math.pow(through(m.ball), O.meniscusRay(0, NW, Math.min((0.8 / N) / halfAt(m.ball.gap), 1)).share);
  check('the window and the pin-point are the lamp, as bright as the liquid round them or brighter',
    m.big.mid >= m.big.liquid && Math.abs(m.ball.mid / m.big.mid / ballMid - 1) <= 0.2,
    `the big bubble's middle ${m.big.mid.toFixed(0)} against the liquid's ${m.big.liquid.toFixed(0)}; the ball's ${m.ball.mid.toFixed(0)}, ${(m.ball.mid / m.big.mid).toFixed(2)} of it (the law says ${ballMid.toFixed(2)})`);
  /*
    Flat across the window, to six tenths out: the lamp through a slab of
    air. Its middle within three percent of its outer part (a dome darkens
    outward); its brightest pixel in a hundred within six percent of the
    median, and its brightest within ten (the lab plate's grain tops out at
    1.045), so a highlight too small to move a hundredth of the window still
    shows. Since 38h-18 the plate is an even grey with no grain (measured
    1.002 and 1.004), so the bars are three and five hundredths. And as grey as the plate under it, at the default Iridescence: each
    pixel's brightest channel within four levels of its dimmest on average,
    more than the same pixels have without the bubble (the lamp ground's own
    warm white is nine levels apart; the bar was four when the ground was grey)
    (the film the camera's bubble wears at the default moved the window's
    mean channels twelve apart, 144,166,156). The camera's bubble, printed
    beside it, has a dome and a highlight.
  */
  check('and its window is flat: no highlight, no film colour, no dome',
    Math.abs(m.big.dome - 1) < 0.03 && m.big.glint < 1.03 && m.big.peak < 1.05 && m.big.chroma < m.big.plateChroma + 4,
    `middle ×${m.big.dome.toFixed(3)} its outer part, brightest in a hundred ×${m.big.glint.toFixed(3)} the median and brightest ×${m.big.peak.toFixed(3)} (the closeup's bubble: ×${m.bigCam.dome.toFixed(2)}, ×${m.bigCam.glint.toFixed(2)}, ×${m.bigCam.peak.toFixed(2)}); chroma ${m.big.chroma.toFixed(1)} a pixel against the plate's ${m.big.plateChroma.toFixed(1)} at Iridescence ${IRID}`);
  /*
    Iridescence asks for soap film. Turned up it must still colour the
    window on the plate, or the setting would do nothing at 1x: colour, a
    pixel's channels apart, not only a change of brightness.
  */
  const filmShift = Math.hypot(...m.film.rgb.map((v, i) => v - m.big.rgb[i]));
  check('but Iridescence turned up still lays film colour over it',
    filmShift > 8 && m.film.chroma > m.big.chroma + 8,
    `the window's mean colour moves ${filmShift.toFixed(1)} (${m.big.rgb.map((v) => v.toFixed(0)).join(',')} → ${m.film.rgb.map((v) => v.toFixed(0)).join(',')}), chroma ${m.big.chroma.toFixed(1)} → ${m.film.chroma.toFixed(1)} a pixel`);
  /*
    With the gap wider under it, the band's inner edge moves in by what the
    gap says, within a fifth; a band that ignored the gap stays put, and one
    that followed its square root moves about half as far.

    Pressed, only the direction and at least half the distance: the pressed
    band is inside the air field's antialiased rim (above), which reads it
    two or three pixels further out than the gap says. A band that could
    only widen, never narrow, stays put.
  */
  const predW = pred(m.wide, 12), predP = pred(m.press, 12);
  const shift = m.big.edge - m.wide.edge, predShift = predB - predW;
  check('a wider gap widens the band',
    m.wide.gap > 1.3 * m.big.gap && Math.abs(shift - predShift) <= 0.2 * predShift,
    `the glasses bowed from ${m.big.gap.toFixed(4)} to ${m.wide.gap.toFixed(4)} under it; the band's edge from ${m.big.edge.toFixed(3)} to ${m.wide.edge.toFixed(3)} of the radius, in by ${shift.toFixed(3)} (says ${predShift.toFixed(3)})`);
  const pshift = m.press.edge - m.big.edge, predPShift = predP - predB;
  check('and a narrower one narrows it',
    m.press.gap < 0.8 * m.big.gap && pshift >= 0.5 * predPShift,
    `pressed to ${m.press.gap.toFixed(4)}, the band's edge ${m.press.edge.toFixed(3)} of the radius, out by ${pshift.toFixed(3)} (the gap says ${predPShift.toFixed(3)}; the air field's rim reads it further)`);
  /*
    The camera's bubble is not the projector's (PLAN 33g, 38h-7). The
    projector's aperture darkens the wall from tilt 0.4 to 0.55 well below
    the liquid round it. The camera takes the light that same wall turns
    aside (closeupDepth.ts), so there it reads what the law leaves: Fresnel's
    share at two faces, and the dye of the liquid beside the wall, which at
    that tilt is an eighth of the gap (a ball has liquid over its middle too,
    a sixth of the gap here). Asked of the pancake and of the ball, each
    against its own middle, within CAM_NEAR.

    Until 38h-18e this asked for 0.85 to 1.05 of the liquid ROUND the bubble,
    over 0.4 to 0.55 of the radius. That was right for the bubble drawn then,
    whose half gap was 3.2 times the air's: 2.5 cells was a ball in it, with
    a deep column over the wall, and the wall read as dark as the liquid. With
    the real gap that stretch of the radius is the clear window, and even the
    wall has an eighth of the dye in front of it, so both are far brighter
    than the liquid (1.8 and 1.7 of it) and the old bar asks for a bubble that
    is not there. Read against the liquid the law and a cleared hole with no
    wall are 1.7 and 1.8, hard to part; against the middle they are 0.92 and
    1.00, and the bar sits at a quarter of that.
  */
  // tilt() and ring() read in units of the bubble's own middle, so `band` is already the wall against it.
  const rel = (v) => v.band / Math.max(v.liquid, 1e-3);
  const camPred = (v, cells) => {
    const ball = Math.min((cells / N) / halfAt(v.gap), 1), t = through({ liquid: v.liquid * v.mid });
    if (!(t > THROUGH[0] && t < THROUGH[1])) throw new Error(`the plate keeps ${t.toFixed(3)} of the lamp, not ${THROUGH.join(' to ')}: the law would be asked of another dye`);
    let sum = 0;
    for (let k = 0; k <= 30; k++) sum += camProfile(0.4 + 0.15 * k / 30, ball, t);
    return sum / 31;
  };
  const camSmall = camPred(m.smallCam, 2.5), camBall = camPred(m.ballCam, 0.8);
  check(`in the closeup the camera sees the lamp through the bubble's wall, as bright as the law says (within ${CAM_NEAR} of the middle), and dark where the wall traps it (a ball, under ${CAM_TRAPPED}), where the projector's aperture darkens the same wall (under ${PROJ_DARK} of the liquid)`,
    Math.abs(m.smallCam.band - camSmall) < CAM_NEAR && Math.abs(m.ballCam.band - camBall) < CAM_NEAR && m.ballCam.trapped < CAM_TRAPPED && rel(m.small) < PROJ_DARK,
    `at tilt 0.4 to 0.55 the camera ${m.smallCam.band.toFixed(3)} of the middle (the law ${camSmall.toFixed(3)}), a ball ${m.ballCam.band.toFixed(3)} (${camBall.toFixed(3)}), its trapped ring ${m.ballCam.trapped.toFixed(3)}; the plate keeps ${through({ liquid: m.ballCam.liquid * m.ballCam.mid }).toFixed(2)} of the lamp; ${rel(m.smallCam).toFixed(2)} of the liquid round it, projected ${rel(m.small).toFixed(2)}`);
  check('and the view changes over the middle of the zoom\'s fade, with the drops\'',
    Math.abs(rel(m.early) - rel(m.small)) < FADE_NEAR && Math.abs(rel(m.late) - rel(m.smallCam)) < FADE_NEAR,
    `${rel(m.early).toFixed(2)} of the liquid at 0.35 of the way (the projector's ${rel(m.small).toFixed(2)}), ${rel(m.late).toFixed(2)} at 0.65 (the camera's ${rel(m.smallCam).toFixed(2)}), each within ${FADE_NEAR}`);
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
