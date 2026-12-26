#!/usr/bin/env node
/**
 * The closeup shows the plate the solver made, and nothing drawn over it moves
 * or lights it.
 *
 *   npm run stillcloseup      (the lab: any adapter that computes)
 *
 * What was reported (the owner, 2026-11-13): "the drops in macro still have
 * jagged edges", and, the same day, a review asked of the whole picture: is
 * what it shows the physics, or a drawing of it. In the closeup four things
 * were drawings (PLAN 38u-1 to 38u-3):
 *
 *   - Edge Detail read the plate through two octaves of value noise that
 *     drifted on the clock and swelled on the beat, so an edge that surface
 *     tension holds smooth was ragged, and crawled while the plate was still
 *     (by a tenth of a cell at 6x: nothing on a soft pool, 0.05%, and plain
 *     on an edge, so line 1's plate is hard-edged discs);
 *   - Depth / Focus, besides the camera's depth of field, laid a paper's
 *     fibre on the ground, threw the dye's shadow down and to the right onto
 *     it as a lamp above the plate would, and brightened thick dye over thin;
 *   - the bubble's film swayed its colour on a sine of the time.
 *
 * Asked here of the feature, not of those four lines of shader: whatever is
 * drawn, a closeup must hold these.
 *
 *   1. A still plate is a still picture. The same plate, not stepped, drawn
 *      at two times ten seconds apart, differs by under STILL of the frame's
 *      mean, on the defaults and on the closeup looks that set no clocked
 *      device (Macro Bead, Cell Bloom). What is still drawn on the clock is
 *      named in OWED and printed, not judged: Lacing Run's Macro Lacing,
 *      Paint Cells' clumping, Thin Film's drift (PLAN 38u-9), so each number
 *      is on record until it goes.
 *      1c, the control: the same plate stirred and stepped differs by over
 *      CONTROL times STILL, so the measure sees motion when there is some.
 *      1d: the lab's clock reaches the plate at all (the most an owed device
 *      moved is over CONTROL times STILL), or line 1 would pass on a clock
 *      the lab had stopped handing over.
 *   2. A still bubble keeps its colours. A pocket of air in dye at full
 *      Iridescence, drawn at three times four seconds apart (the sway's
 *      period was 15.7 s, so one pair is always apart), differs by under
 *      STILL inside the pocket. 2c: the pocket is in the picture (it differs
 *      from the same frame with the bubbles off by over CONTROL times STILL).
 *   3. No lamp above the plate. Round a round pool on the lit ground, the
 *      band just outside its edge is as bright on one side as on the other:
 *      the mean of opposite quarters along each diagonal differ by under
 *      KEY, and the pool is where the band was put (its own mean under POOL
 *      of the band's). 3c, the control: a small faint pool laid in one
 *      quarter reads over KEY_CONTROL times KEY, so a shadow there is seen.
 *   4. Depth / Focus is the camera's focus and nothing else. Where the
 *      camera is in focus (the middle of the frame, inside FOCUS_R of its
 *      height) the dial at 1 and at 0 draw the same picture to within STILL,
 *      on the lit ground and (4b) on the dark one.
 *      4c: outside SOFT_R the two differ by over CONTROL times STILL, so the
 *      dial is live and the middle is not equal because nothing is.
 *   5. With a camera lens picked, Depth / Focus is that lens's depth of field
 *      (PLAN 38q-2): each layer is spread over the thin lens's disc for how
 *      far it lies off the focal plane, as light. Two plates, the front one
 *      on the focal plane and the back one a Back Depth of 0.05 (3.75 mm)
 *      under it, the macro lens at 6x, on the lamp and on the dark ground.
 *      5a, the law, in node: the lens's magnification and the back plate's
 *      depth are the figures typed here; the disc the plate is handed is the
 *      thin lens's typed here, the layer in focus gets none; Focus, the
 *      f-number dial and the way into the closeup each move both layers'
 *      discs as the typed law says; and Classic, the plate view and the
 *      camera pass are left to their own picture.
 *      5:  at Depth 0 the lens draws Classic's picture, to within STILL.
 *      5b: the layer on the focal plane is the same picture at f/2.8 and at
 *      f/1.4 as at Depth 0, to within STILL.
 *      5c: the layer under it changes by over CONTROL times STILL.
 *      5d, the known answer: the blurred back layer is fitted against the
 *      sharp picture's own mean of light over a disc, at seven radii from
 *      half to twice the law's. The least error is at the law's radius, and
 *      what is left there is under FIT of what the blur changed. No pixel of
 *      the reference is at the screen's white.
 *      5e: that error is under LIGHT of the best the mean of display values
 *      reaches at any of the seven radii, so the blur is of light.
 *      5f: the other stop's disc (half or twice the radius) fits over WIDER
 *      times worse, so opening the lens two stops doubles the disc.
 *      5g: with Focus at the top of the gap the front layer is a millimetre
 *      off the focal plane and is blurred too, by its own smaller disc: its
 *      patch changes by over CONTROL times STILL, the least error of the
 *      seven radii is at the law's, a disc twice as wide fits over WIDER
 *      times worse, and what is left is under FRONT_FIT of the change.
 *      Without it the front layer's half of the uniform is never anything
 *      but zero in a picture.
 *
 * Measured, the lab on software WebGPU, before (main, 2026-11-13) and after:
 *   1   0.381% / 0.117% / 0.366% / 0.276%  ->  0.000% on all four
 *   2   2.049%  ->  0.000%          3   20.171%  ->  0.004%
 *   4   27.052% ->  0.000%          4b  15.043%  ->  0.000%
 *   owed: Lacing Run 3.2%, Paint Cells at 1 3.2%, Thin Film at 1 1.6%
 * The controls read 11.4% (1c), 3.2% (1d), 31.9% (2c), 12.6% (3c), 12.0% (4c).
 * KEY is 0.5%: a shadow at a fortieth of the old one's strength is over it.
 * STILL is 0.02%: two draws of one plate come back byte for byte the same
 * (the dither is the pixel's, not the clock's), and the least the warp moved
 * was six times the bar. CONTROL times STILL is 1%.
 * Line 5 (2026-12-25), levels of 255 over the back layer's patch, the lamp
 * then the dark ground; before it the lens changed nothing in the closeup:
 *   f/2.8, a disc of 7.15 px   0.99 of a change of 2.94    1.26 of 3.64
 *   f/1.4, a disc of 14.31 px  2.50 of 10.69               3.48 of 12.06
 *   the mean of light over the best mean of display values: 0.55, 0.41, 0.57, 0.47
 *   the other stop's disc: 6.9, 3.2, 6.2 and 2.6 times worse
 * Next to the law's radius the error is 1.19 and 1.26 at 0.85 and 1.15 of it
 * (f/2.8 on the lamp), so the fit places the radius to within that step.
 *   signed, the picture over the mean of light: +0.30, +1.85, +0.63, +2.81
 *   5g, the front layer a millimetre off, a disc of 3.82 px at f/1.4:
 *   0.49 of a change of 0.88 (lamp), 0.56 of 1.11 (dark); twice the disc
 *   4.9 and 5.1 times worse
 * Line 5 adds six renders of two plates to each of two scenes: the whole
 * check took 2 min 46 s in the cloud lab, of its 8 minutes.
 *
 * Shortcuts, named. Line 1 holds the lab's clock and the solver, not the
 * app's loop: a clock that reaches the plate by a uniform the lab does not
 * set (the beat's phase, the cell clock) is not asked; `steadycam` and
 * `cellride` hold those. Line 3 asks of one pool at the plate's middle, where
 * the lamp's own fall-off is the same on every side. Line 5 holds the
 * shader's blur against the sharp picture blurred here, so what is left
 * (a quarter to a third of the change) is the shader's eight to sixteen taps
 * for a whole disc, and the layer's own shading and its place over the ground,
 * which the plate works out after the mean and not for each tap (PLAN
 * 38q-2d): on the dark ground the blurred layer reads 2 to 3 levels brighter
 * than the mean of light. It asks of one lens, one zoom and one Back Depth;
 * the explicit f-number and the way in are held in 5a's function and not
 * drawn, and Focus is drawn at the middle and the top of the gap only. 5d
 * places the blur's width, not its shape: a review on 2026-12-25 blurred the
 * sharp picture here with a Gaussian, a thin ring, a square and a cross of
 * four taps of the disc's spread, and each passed 5d to 5f, so a dot on its
 * own read for a flat face and an edge is owed (PLAN 38q-2l). The error is a
 * mean of absolute differences, so a brightness that is off by less than FIT
 * of the change passes; 5d prints the signed mean beside it. And the lab
 * fills the plate's uniforms itself: that the app's frame hands the plate
 * its camera lens is not asked here (PLAN 38q-2m).
 */
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256, SIZE = 384, ZOOM = 6;
const STILL = 0.0002, CONTROL = 50, KEY = 0.005, KEY_CONTROL = 5, POOL = 0.7;
/** The camera's depth of field begins at 0.30 of the frame's height (plate.ts, `dof`, in DISPLAY_MAIN): inside FOCUS_R it is in focus, outside SOFT_R it is not. */
const FOCUS_R = 0.25, SOFT_R = 0.42;
const LOOKS = ['macro-bead', 'cell-bloom', 'lace-run'];
/**
 * What the closeup still draws on the clock, by the plan item that ends it:
 * printed, not judged still, and together they are line 1d's control (the
 * lab's clock reaches the plate). When the last of them is fixed, 1d needs
 * another clocked device that is meant to be one (the Lumia projector).
 */
const OWED = [
  { name: 'Paint Cells at 1', set: { macroCells: 1 }, item: '38u-9' },
  { name: 'Thin Film at 1', set: { thinFilm: 1 }, item: '38u-9' },
];

/**
 * Line 5's lens, its scene and its bars. The answer is typed here from the
 * thin lens and not read back from the code that draws it: a sheet dz off the
 * focal plane of a lens at magnification m and f-number N spreads over a
 * circle of confusion of diameter dz * m / (N * (1 + m)) on the subject, so a
 * radius of half that, over the 0.2 m dish for plate widths. The macro lens is
 * f/2.8 with Depth at 0.5 (its own stop) and f/1.4 with Depth at 1, as the
 * dial is written (`closeupStop`). The magnification and the back plate's
 * depth are typed here too, and 5a holds the library's against them
 * (`effectiveMagnification`, `backDz`), so a slip there cannot move the
 * shader and its reference together: a 36 mm sensor's width takes in 1.5
 * plate widths over the zoom, so at 6x on a 0.2 m dish m = 0.036 * 1.5 * 6 /
 * 0.2 = 1.62; Back Depth 1 is 75 mm, so 0.05 is 3.75 mm. The gap is 2 mm and
 * the front layer sits at its middle, so with Focus at the middle the front
 * layer is on the focal plane and the back one a whole Back Depth under it,
 * and with Focus at the top both are a millimetre further off.
 */
const lensOut = 'node_modules/.cache/stillcloseup-lens.mjs';
await build({
  stdin: { contents: "export * from './src/lib/closeupLens.ts'; export * from './src/lib/lens.ts'; export * from './src/lib/backDepth.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lensOut, logLevel: 'warning',
});
const CL = await import(`../${lensOut}`);
const LENS_ID = 'macro_1_1', BACK = 0.05, DISH_M = 0.2;
const STOPS = [{ depth: 0.5, stop: 2.8 }, { depth: 1, stop: 1.4 }];
const LENS_M = (0.036 * 1.5 * ZOOM) / DISH_M, BACK_DZ_M = BACK * 0.075, GAP_M = 0.002;
/** The thin lens's disc, in plate widths, for a sheet `dz` metres off the focal plane at f/`stop`. */
const discUv = (dz, stop) => (0.5 * Math.abs(dz) * LENS_M) / (stop * (1 + LENS_M)) / DISH_M;
const lawUv = (stop) => discUv(BACK_DZ_M, stop);
/** 5g: Focus at the top of the gap, the lens two stops open: the front layer half a gap off the focal plane. */
const FRONT = { focus: 1, depth: 1, stop: 1.4 };
const PX_PER_UV = SIZE * 1.5 * ZOOM;
/**
 * The discs the blurred picture is fitted against, as multiples of the law's
 * radius. 0.5 and 2 are the other stop's disc, for 5f.
 */
const FACTORS = [0.5, 0.7, 0.85, 1, 1.15, 1.3, 2];
/** 5d: the error left at the law's radius, as a share of what the blur changed. Measured 0.23 to 0.35. */
const FIT = 0.5;
/** 5e: the error against the mean of light, as a share of the best mean of display values at any scanned radius. Measured 0.41 to 0.57; a first try that averaged the lamp's filter as display values read 4.6 on the lamp at f/1.4. */
const LIGHT = 0.75;
/** 5f: how much worse the other stop's disc fits than the stop's own. Measured 2.6 to 6.9 times. */
const WIDER = 2;
/**
 * 5g: the error left at the law's radius over the front layer's patch, as a
 * share of what the blur changed. Measured 0.56 and 0.50: the front layer is
 * never more than half the 2 mm gap off the focal plane, so its widest disc
 * here is 3.8 px, 0.28 of a grid cell (13.5 px), and the change is about one
 * level of 255, so more of it is left than at the back plate's discs (0.23
 * to 0.35, FIT). What places the radius is the scan: the least error is at
 * the law's radius and a disc twice as wide fits over WIDER times worse
 * (measured 4.9 and 5.1 times).
 */
const FRONT_FIT = 0.75;
const LENS = {
  id: LENS_ID, back: BACK, off: 0.03, roi: 45, front: 80, factors: FACTORS,
  stops: STOPS.map((s) => ({ ...s, px: lawUv(s.stop) * PX_PER_UV })),
  frontCase: { ...FRONT, px: discUv(0.5 * GAP_M, FRONT.stop) * PX_PER_UV },
  // Each ground has the patch that keeps its sharp picture under white, since
  // a clipped pixel is no reference (5d counts them): on the lamp, dye that
  // takes some of every colour (a blob with a colour past 1 passes the whole
  // lamp there and reads 255); on the dark ground, dense dye, because thin dye
  // in the closeup is brighter than the screen's white. `blob` is the least
  // of a blob's colour and its spread.
  scenes: [
    { name: 'the lit ground', ground: 1, field: [0.45, 0.3, 0.2, 0.7], blob: [0.15, 0.6] },
    { name: 'the dark ground', ground: 0, field: [0.9, 0.7, 0.5, 1.0], blob: [0.3, 1.0] },
  ],
};

const { page, close } = await openLab();
let out;
try {
  out = await page.evaluate(async ({ N, SIZE, ZOOM, LOOKS, OWED, FOCUS_R, SOFT_R, LENS }) => {
    const P = SIZE * SIZE;
    const shot = async (set, cam) => {
      const p = new Uint8ClampedArray(await lab.render(SIZE, set, { zoom: ZOOM, macroAmount: 1, cx: 0.5, cy: 0.5, ...cam }));
      if (p.length !== P * 4) throw new Error(`stillcloseup: a picture came back ${p.length} bytes, not ${P * 4}`);
      return p;
    };
    // Mean |a − b| over a mask, as a share of a's mean there, and a's mean (0..255).
    const share = (a, b, inMask = () => true) => {
      let d = 0, m = 0, n = 0;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (!inMask((x + 0.5) / SIZE - 0.5, (y + 0.5) / SIZE - 0.5)) continue;
        const k = 4 * (y * SIZE + x);
        for (let c = 0; c < 3; c++) { d += Math.abs(a[k + c] - b[k + c]); m += a[k + c]; }
        n += 3;
      }
      return { share: d / Math.max(m, 1e-9), mean: m / Math.max(n, 1), n: n / 3 };
    };
    const known = lab.lookIds();
    const missing = [...LOOKS, ...OWED.filter((o) => o.look).map((o) => o.look)].filter((id) => !known.includes(id));
    if (missing.length) throw new Error(`stillcloseup: no look ${missing.join(', ')}`);

    // ── Small hard discs: lines 1 and 4 ───────────────────────────────
    // Something sharp everywhere in the frame. A warp of a tenth of a cell
    // moves a smooth pool's picture by nothing that can be measured (0.05% on
    // a stirred plate of soft pools, with the warp on); it shows on an edge,
    // which is where the owner saw it. The discs also give a defocus
    // something to soften, and a middle that is not equal for being empty.
    await lab.create(N);
    let s = 4242; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const span = 1 / (1.5 * ZOOM);                // the frame, plate widths
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      lab.dyeDisc(0.5 + i * span / 8, 0.5 + j * span / 8, span / 40, [0.2 + 1.2 * r(), 0.2 + 1.2 * r(), 0.2 + 1.2 * r()], 1.5);
    }
    lab.flush(); await lab.step(2);
    const cases = [{ name: 'defaults', set: {} }, { name: 'defaults on the lamp', set: { lampGround: 1 } },
      ...LOOKS.map((id) => ({ name: id, set: lab.look(id).settings })),
      ...OWED.map((o) => ({ name: o.name, set: o.look ? lab.look(o.look).settings : o.set, owed: o.item }))];
    const still = [];
    let first = null;
    for (const c of cases) {
      const set = { ...c.set, macroMode: true };
      const a = await shot(set, { time: 3 }), b = await shot(set, { time: 13 });
      if (!first) first = a;
      still.push({ name: c.name, owed: c.owed ?? null, ...share(a, b) });
    }
    // Line 4, on the lamp: the dial at 1 and at 0, in focus and out of it.
    const lit = { macroMode: true, lampGround: 1 };
    const sharp = await shot({ ...lit, macroDepth: 0 }, { time: 3 });
    const deep = await shot({ ...lit, macroDepth: 1 }, { time: 3 });
    const focus = share(sharp, deep, (x, y) => Math.hypot(x, y) < FOCUS_R);
    const soft = share(sharp, deep, (x, y) => Math.hypot(x, y) > SOFT_R);
    // And on the dark ground, where the dome shading was drawn too.
    const focusDark = share(await shot({ macroMode: true, macroDepth: 0 }, { time: 3 }), await shot({ macroMode: true, macroDepth: 1 }, { time: 3 }), (x, y) => Math.hypot(x, y) < FOCUS_R);
    // 1c: the same plate, stirred and stepped.
    for (let i = 0; i < 6; i++) lab.vel(0.47 + 0.06 * r(), 0.47 + 0.06 * r(), 0.08, [(r() - 0.5) * 0.2, (r() - 0.5) * 0.2, 0, 0]);
    lab.flush(); await lab.step(40);
    const moved = share(first, await shot({ macroMode: true }, { time: 3 }));

    // ── A pocket of air in dye: line 2 ────────────────────────────────
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, 0.33, [0.2, 1.3, 0.7], 1.3);
    lab.flush(); await lab.step(10);
    const R = 10 / N;                             // the pocket, plate widths
    lab.solver().setBubbles(new Float32Array([0.5, 0.5, R, 1]), 1, 0.25, new Float32Array([0, 0, 1.0, 0]));
    await lab.step(2, { bubbleClear: 1 });
    const air = { macroMode: true, iridescence: 1 };
    const inPocket = (x, y) => Math.hypot(x, y) < 1.15 * R * 1.5 * ZOOM;   // the frame shows 1/(1.5 zoom) of the plate; 1.15 radii takes in the whole rim
    const t = [];
    for (const time of [3, 7, 11]) t.push(await shot(air, { time, bubbles: 0.8 }));
    const bare = await shot(air, { time: 3, bubbles: 0 });
    const sway = Math.max(share(t[0], t[1], inPocket).share, share(t[1], t[2], inPocket).share, share(t[0], t[2], inPocket).share);
    const pocket = share(t[0], bare, inPocket);

    // ── One round pool on the lit ground: line 3 ──────────────────────
    const ring = async (second) => {
      await lab.create(N);
      const PR = 0.03;                            // the pool, plate widths: 0.27 of the frame at 6x
      lab.dyeDisc(0.5, 0.5, PR, [1.4, 1.0, 0.3], 1.5);
      // The control's second pool, in the quarter toward +x, +y of the plate.
      // Small and faint, the size of the shadow the line is for, not a whole pool.
      if (second) lab.dyeDisc(0.5 + PR * 0.8, 0.5 + PR * 0.8, PR * 0.2, [1.4, 1.0, 0.3], 0.4);
      lab.flush(); await lab.step(4);
      const p = await shot({ macroMode: true, lampGround: 1 }, { time: 3 });
      const rf = PR * 1.5 * ZOOM;                 // the pool's radius, frame heights
      // Four quarters of the band from 1.0 to 1.22 radii, centred on the diagonals.
      // From the edge itself: the old shadow's nearer throw ended 0.011 of the
      // frame out, and the pool's own soft edge is round, so it cancels.
      const q = [0, 0, 0, 0], n = [0, 0, 0, 0];
      let inside = 0, insideN = 0;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const dx = (x + 0.5) / SIZE - 0.5, dy = (y + 0.5) / SIZE - 0.5, d = Math.hypot(dx, dy);
        const k = 4 * (y * SIZE + x);
        if (d < rf * 0.8) { inside += 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]; insideN++; }
        if (d < rf * 1.0 || d > rf * 1.22) continue;
        const i = (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0);
        q[i] += 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]; n[i]++;
      }
      const m = q.map((v, i) => v / Math.max(n[i], 1));
      const mean = (m[0] + m[1] + m[2] + m[3]) / 4;
      // Opposite quarters: 0 against 3, 1 against 2.
      // pool: the pool's own mean against the band's, so the band is known to lie just outside an edge.
      return { key: Math.max(Math.abs(m[0] - m[3]), Math.abs(m[1] - m[2])) / Math.max(mean, 1e-9), mean, n: Math.min(...n), pool: inside / Math.max(insideN, 1) / Math.max(mean, 1e-9) };
    };
    const key = await ring(false), keyControl = await ring(true);

    // ── Two plates, one off the focal plane: line 5 ───────────────────
    // A patch of dye with small dense blobs in it, so there is detail of a
    // cell or two for a disc to average. The back plate is the same plate
    // turned half round, so the patch laid left of the middle is seen twice:
    // on the front layer where it was laid, in focus, and on the back layer
    // right of the middle, a Back Depth under the focal plane. Everything the
    // closeup draws over the dye is off, so the picture is the dye's.
    const LIN = new Float32Array(256);
    for (let i = 0; i < 256; i++) LIN[i] = Math.pow(i / 255, 2.2);
    const lens = async (scene) => {
      await lab.create(N);
      let q = 99; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
      const X = 0.5 - LENS.off;
      lab.dyeDisc(X, 0.5, 0.026, scene.field.slice(0, 3), scene.field[3]);
      for (let i = 0; i < 7; i++) {
        const a = rnd() * 6.283, d = 0.016 * Math.sqrt(rnd());
        lab.dyeDisc(X + d * Math.cos(a), 0.5 + d * Math.sin(a), 0.004 + 0.003 * rnd(), [0, 1, 2].map(() => scene.blob[0] + scene.blob[1] * rnd()), 1.5);
      }
      lab.flush(); await lab.step(2);
      const set = {
        saturationBoost: 1, granulation: 0, boundaryContrast: 0, edgeRelief: 0, beads: 0, lacing: 0, cells: 0, glossiness: 0,
        microDroplets: 0, thinFilm: 0, lampWarmth: 0, dishVignette: 0, lampHotspot: 0, lightModel: 0,
        lampGround: scene.ground, macroMode: true, backDepth: LENS.back, layerCount: 2, projectorFocus: 0.5,
      };
      const cam = { time: 3, backPlate: true, backRotation: Math.PI };
      const withLens = { ...cam, cameraLens: LENS.id };
      const sharp = await shot({ ...set, macroDepth: 0 }, withLens);
      const classic = await shot({ ...set, macroDepth: 0 }, cam);
      // The patch's middle on each layer, frame heights from the centre, and pixels.
      const offF = LENS.off * 1.5 * ZOOM, cx = SIZE / 2 + offF * SIZE, cy = SIZE / 2;
      const inBack = (x, y) => Math.hypot(x - offF, y) < LENS.roi / SIZE;
      const inFront = (x, y) => Math.hypot(x + offF, y) < LENS.front / SIZE;
      const reach = LENS.roi + Math.max(...LENS.stops.map((st) => st.px)) * Math.max(...LENS.factors) + 1;
      if (cx + reach >= SIZE || cx - reach < SIZE / 2) throw new Error(`stillcloseup: line 5's discs reach ${reach.toFixed(1)} px from ${cx.toFixed(1)}, out of the back layer's patch`);
      // White in the sharp picture where the discs read it: a clipped pixel
      // is less light than the plate sent, and the shader averages the light.
      let clipped = 0;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) >= reach) continue;
        const k = 4 * (y * SIZE + x);
        if (Math.max(sharp[k], sharp[k + 1], sharp[k + 2]) >= 254) clipped++;
      }
      // The blurred picture against the sharp one's mean over a disc of R
      // pixels, in levels of 255 over the back layer's patch: the mean of
      // light (each pixel decoded by the 2.2 curve, averaged, encoded) and
      // the mean of the display values as they are.
      const fit = (b, R, mx = cx) => {
        const offs = [], w = Math.ceil(R);
        for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++) if (dx * dx + dy * dy <= R * R) offs.push(4 * (dy * SIZE + dx));
        let lin = 0, disp = 0, bias = 0, n = 0;
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
          if (Math.hypot(x + 0.5 - mx, y + 0.5 - cy) >= LENS.roi) continue;
          const k = 4 * (y * SIZE + x);
          for (let c = 0; c < 3; c++) {
            let a = 0, v = 0;
            for (const o of offs) { const p = sharp[k + o + c]; a += LIN[p]; v += p; }
            const d = b[k + c] - 255 * Math.pow(a / offs.length, 1 / 2.2);
            lin += Math.abs(d);
            bias += d;
            disp += Math.abs(b[k + c] - v / offs.length);
            n++;
          }
        }
        return { lin: lin / n, disp: disp / n, bias: bias / n, taps: offs.length };
      };
      const stops = [];
      for (const st of LENS.stops) {
        const b = await shot({ ...set, macroDepth: st.depth }, withLens);
        const back = share(sharp, b, inBack);
        stops.push({
          stop: st.stop, px: st.px, front: share(sharp, b, inFront), back,
          change: back.share * back.mean,
          fit: LENS.factors.map((f) => ({ f, ...fit(b, st.px * f) })),
        });
      }
      // 5g: the same plate with Focus at the top of the gap, read over the
      // front layer's patch (the same dye, left of the middle, unturned),
      // against the sharp picture's mean of light over the front layer's disc.
      const fc = LENS.frontCase, fx = SIZE / 2 - offF * SIZE;
      const fReach = LENS.roi + fc.px * Math.max(...LENS.factors) + 1;
      let fClipped = 0;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (Math.hypot(x + 0.5 - fx, y + 0.5 - cy) >= fReach) continue;
        const k = 4 * (y * SIZE + x);
        if (Math.max(sharp[k], sharp[k + 1], sharp[k + 2]) >= 254) fClipped++;
      }
      const fb = await shot({ ...set, macroDepth: fc.depth, projectorFocus: fc.focus }, withLens);
      const inRoi = (x, y) => Math.hypot(x + offF, y) < LENS.roi / SIZE;
      const fs = share(sharp, fb, inRoi);
      const frontOut = { px: fc.px, share: fs.share, n: fs.n, change: fs.share * fs.mean, clipped: fClipped, fit: LENS.factors.map((f) => ({ f, ...fit(fb, fc.px * f, fx) })) };
      return { name: scene.name, classic: share(classic, sharp), clipped, stops, frontOut };
    };
    const lensScenes = [];
    for (const scene of LENS.scenes) lensScenes.push(await lens(scene));
    return { adapter: lab.adapter(), still, moved, focus, focusDark, soft, sway, pocket, key, keyControl, lensScenes };
  }, { N, SIZE, ZOOM, LOOKS, OWED, FOCUS_R, SOFT_R, LENS });
} finally {
  await close();
}

const pc = (v) => `${(100 * v).toFixed(3)}%`;
console.log(`\nstillcloseup: ${JSON.stringify(out.adapter)}\n`);
for (const s of out.still) {
  if (s.owed) { console.log(` owed ${s.name}: ${pc(s.share)} of the frame moved with the clock alone (PLAN ${s.owed})`); continue; }
  check(`1. a still plate is a still picture: ${s.name}`, s.mean > 8 && s.share <= STILL, `${pc(s.share)} of the frame's mean changed in 10 s of the clock (≤ ${pc(STILL)}; mean ${s.mean.toFixed(1)})`);
}
const clocked = Math.max(0, ...out.still.filter((s) => s.owed).map((s) => s.share));
check('1d. the lab\'s clock reaches the plate', clocked > CONTROL * STILL, `${pc(clocked)}, the most a device still drawn on the clock moved (> ${pc(CONTROL * STILL)})`);
check('1c. the measure sees a plate that moved', out.moved.share > CONTROL * STILL, `${pc(out.moved.share)} after a stir and 40 steps (> ${pc(CONTROL * STILL)})`);
check('2. a still bubble keeps its colours', out.sway <= STILL, `${pc(out.sway)} inside the pocket, the worst of three times (≤ ${pc(STILL)})`);
check('2c. the pocket is in the picture', out.pocket.share > CONTROL * STILL && out.pocket.n > 200, `${pc(out.pocket.share)} against the same frame with no bubbles, over ${out.pocket.n} px (> ${pc(CONTROL * STILL)})`);
check('3. no lamp above the plate: the ground round a pool is as bright on every side', out.key.mean > 8 && out.key.n > 200 && out.key.pool < POOL && out.key.key <= KEY, `opposite quarters differ by ${pc(out.key.key)} (≤ ${pc(KEY)}; mean ${out.key.mean.toFixed(1)}, ${out.key.n} px a quarter, the pool at ${out.key.pool.toFixed(2)} of the band < ${POOL})`);
check('3c. a dark quarter would be seen', out.keyControl.key > KEY_CONTROL * KEY, `${pc(out.keyControl.key)} with a small faint pool in one quarter (> ${pc(KEY_CONTROL * KEY)})`);
check('4. Depth / Focus changes nothing where the camera is in focus', out.focus.mean > 8 && out.focus.share <= STILL, `${pc(out.focus.share)} of the middle's mean between the dial at 0 and at 1 (≤ ${pc(STILL)}; ${out.focus.n} px)`);
check('4b. nor on the dark ground', out.focusDark.mean > 8 && out.focusDark.share <= STILL, `${pc(out.focusDark.share)} (≤ ${pc(STILL)}; mean ${out.focusDark.mean.toFixed(1)})`);
check('4c. and softens the surround', out.soft.share > CONTROL * STILL, `${pc(out.soft.share)} outside ${SOFT_R} of the frame (> ${pc(CONTROL * STILL)})`);

// Line 5's law, before its pictures: the uniform the plate is given is the
// typed thin lens's, the layer on the focal plane is left alone, and the lens
// stands down for Classic, out of the closeup and under the camera pass.
{
  const u = [9, 9, 9, 9];
  const at = (over) => CL.closeupLensUniforms(u, { lens: LENS_ID, macroAmount: 1, zoom: ZOOM, depth: 0.5, backDzM: CL.backDz(BACK), grid: N, focus: 0.5, ...over });
  const libM = CL.effectiveMagnification(CL.resolveLensSpec(LENS_ID), ZOOM), libDz = CL.backDz(BACK);
  check('5a. the lens\'s magnification and the back plate\'s depth are the ones typed here', Math.abs(libM - LENS_M) <= 1e-9 && Math.abs(libDz - BACK_DZ_M) <= 1e-12 && CL.resolveLensSpec(LENS_ID).fNumber === STOPS[0].stop,
    `m ${libM.toFixed(4)} for ${LENS_M.toFixed(4)}, ${(libDz * 1000).toFixed(3)} mm for ${(BACK_DZ_M * 1000).toFixed(3)}, the lens's own stop f/${CL.resolveLensSpec(LENS_ID).fNumber}`);
  const law = STOPS.map((s) => { const on = at({ depth: s.depth }); return { on, front: u[0] + u[2], back: u[1], taps: u[3], want: lawUv(s.stop) }; });
  const lawOk = law.every((l) => l.on && l.front === 0 && l.taps >= 8 && Math.abs(l.back - l.want) <= 1e-9 * l.want);
  check('5a. the back plate\'s disc is the thin lens\'s, and the plate in focus has none', lawOk && law[1].want > 1.99 * law[0].want,
    law.map((l, i) => `f/${STOPS[i].stop}: ${(l.back * PX_PER_UV).toFixed(3)} px for ${(l.want * PX_PER_UV).toFixed(3)}, ${l.taps} taps, front ${l.front}`).join('; '));
  const off = [['Classic', { lens: 'classic' }], ['no lens picked', { lens: undefined }], ['the plate view', { macroAmount: 0 }], ['the camera pass', { cameraOn: true }]]
    .map(([name, over]) => ({ name, on: at(over), sum: u[0] + u[1] + u[2] + u[3] }));
  check('5a. Classic, the plate view and the camera pass keep their own picture', off.every((o) => !o.on && o.sum === 0),
    off.map((o) => `${o.name}: ${o.on ? 'the lens' : 'left alone'}`).join(', '));
  // The law's other inputs, each against the disc typed for it: Focus at the
  // top and the foot of the gap (the front layer half a gap off the focal
  // plane, the back one that much further or nearer), the f-number dial over
  // the Depth dial, and half way into the closeup.
  const near = (got, want) => Math.abs(got - want) <= 1e-9 * want;
  const dials = [
    ['Focus at the top', { focus: 1 }, discUv(0.5 * GAP_M, 2.8), discUv(BACK_DZ_M + 0.5 * GAP_M, 2.8)],
    ['Focus at the foot', { focus: 0 }, discUv(0.5 * GAP_M, 2.8), discUv(BACK_DZ_M - 0.5 * GAP_M, 2.8)],
    ['the f-number dial at 4 with Depth at 1', { fNumber: 4, depth: 1 }, 0, discUv(BACK_DZ_M, 4)],
    ['half way in', { macroAmount: 0.5 }, 0, 0.5 * lawUv(2.8)],
    ['half way in, Focus at the top, the dial at 2', { macroAmount: 0.5, focus: 1, fNumber: 2 }, 0.5 * discUv(0.5 * GAP_M, 2), 0.5 * discUv(BACK_DZ_M + 0.5 * GAP_M, 2)],
  ].map(([name, over, front, back]) => { const on = at(over); return { name, front, back, on, got: [...u] }; });
  check('5a. Focus, the f-number dial and the way in move each plate\'s disc by the law',
    dials.every((d) => d.on && (d.front ? near(d.got[0], d.front) && d.got[2] >= 8 : d.got[0] === 0 && d.got[2] === 0) && near(d.got[1], d.back) && d.got[3] >= 8)
      && new Set(dials.map((d) => d.back.toFixed(9))).size === dials.length,
    dials.map((d) => `${d.name}: front ${(d.got[0] * PX_PER_UV).toFixed(3)} px for ${(d.front * PX_PER_UV).toFixed(3)}, back ${(d.got[1] * PX_PER_UV).toFixed(3)} for ${(d.back * PX_PER_UV).toFixed(3)}`).join('; '));
  const flat = at({ depth: 0 });
  check('5a. Depth at 0 is a lens with no depth of field', flat && u[0] + u[1] + u[2] + u[3] === 0, `in charge ${flat}, discs ${u.join(' ')}`);
}
const lv = (v) => v.toFixed(2);
for (const sc of out.lensScenes) {
  const on = `on ${sc.name}`;
  check(`5. a lens picked changes nothing at Depth 0, ${on}`, sc.classic.mean > 8 && sc.classic.share <= STILL, `${pc(sc.classic.share)} of the frame against Classic's (≤ ${pc(STILL)}; mean ${sc.classic.mean.toFixed(1)})`);
  const front = sc.stops.reduce((a, b) => (b.front.share > a.front.share ? b : a));
  check(`5b. the plate on the focal plane stays sharp at every stop, ${on}`, front.front.mean > 8 && front.front.n > 2000 && front.front.share <= STILL, `${pc(front.front.share)} of the front layer's patch at the worst stop (≤ ${pc(STILL)}; ${front.front.n} px, mean ${front.front.mean.toFixed(1)})`);
  check(`5c. the plate under it is out of focus, ${on}`, sc.stops.every((st) => st.back.n > 2000 && st.back.share > CONTROL * STILL), sc.stops.map((st) => `f/${st.stop}: ${pc(st.back.share)} of the back layer's patch`).join(', ') + ` (> ${pc(CONTROL * STILL)})`);
  for (const st of sc.stops) {
    const own = st.fit.find((f) => f.f === 1);
    const best = st.fit.reduce((a, b) => (b.lin < a.lin ? b : a));
    const disp = st.fit.reduce((a, b) => (b.disp < a.disp ? b : a));
    const other = st.fit.find((f) => f.f === (st.stop === STOPS[0].stop ? 2 : 0.5));
    const at = `at f/${st.stop}, ${on}`;
    check(`5d. the blur is as wide as the thin lens's disc, ${st.px.toFixed(2)} px, ${at}`, sc.clipped === 0 && best.f === 1 && own.lin < FIT * st.change,
      `least error at ${best.f} of the law's radius (${st.fit.map((f) => `${f.f}: ${lv(f.lin)}`).join(', ')} levels of 255); ${lv(own.lin)} left of a change of ${lv(st.change)} (< ${FIT} of it), its signed mean ${own.bias >= 0 ? '+' : ''}${lv(own.bias)}; ${sc.clipped} clipped px in the reference`);
    check(`5e. and a mean of light, not of display values, ${at}`, own.lin < LIGHT * disp.disp,
      `${lv(own.lin)} against the mean of light, ${lv(disp.disp)} against the best mean of display values (a disc of ${disp.f}; < ${LIGHT} of it)`);
    check(`5f. and the other stop's disc does not fit, ${at}`, other.lin > WIDER * own.lin,
      `${lv(other.lin)} against a disc of ${other.f} of its own, ${lv(own.lin)} against its own (> ${WIDER} times)`);
  }
  const fo = sc.frontOut, fOwn = fo.fit.find((f) => f.f === 1), fTwice = fo.fit.find((f) => f.f === 2), fBest = fo.fit.reduce((a, b) => (b.lin < a.lin ? b : a));
  check(`5g. with Focus at the top of the gap the front plate is blurred by its own disc, ${fo.px.toFixed(2)} px at f/${FRONT.stop}, ${on}`,
    fo.clipped === 0 && fo.n > 2000 && fo.share > CONTROL * STILL && fBest.f === 1 && fTwice.lin > WIDER * fOwn.lin && fOwn.lin < FRONT_FIT * fo.change,
    `${pc(fo.share)} of the front layer's patch changed (> ${pc(CONTROL * STILL)}); least error at ${fBest.f} of the law's radius (${fo.fit.map((f) => `${f.f}: ${lv(f.lin)}`).join(', ')}), twice the disc ${(fTwice.lin / fOwn.lin).toFixed(1)} times worse (> ${WIDER}); ${lv(fOwn.lin)} left of a change of ${lv(fo.change)} (< ${FRONT_FIT} of it), its signed mean ${fOwn.bias >= 0 ? '+' : ''}${lv(fOwn.bias)}; ${fo.clipped} clipped px in the reference`);
}

const bad = checks.filter((c) => !c.ok);
console.log(`\n${bad.length ? `${bad.length} FAILED` : `all ${checks.length} ok`}`);
process.exit(bad.length ? 1 : 0);
