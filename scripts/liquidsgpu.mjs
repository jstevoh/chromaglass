#!/usr/bin/env node
/**
 * Soap, glycerine, milk and silicone on the GPU plate, held to the stand-in's
 * scenes and bars (PLAN 15e).
 *
 *   npm run liquidsgpu      (the lab: any adapter that computes; PW_WEBGPU=1 in a cloud session)
 *
 * What was there: `npm run liquids` measures the liquids' own forces on a 96²
 * stand-in of plain arrays (scripts/liquidStandIn.mjs), and nothing measured
 * them on the solver the app draws. The app has not run the stand-in's code
 * on the GPU plate since the liquids got fields of their own there: every
 * pour goes to `WebGPUFluid.addLiquidDrop` (LiquidVisualizer's onDeposit),
 * `liquidPhase` stands aside (`gpuNative`), and the GPU carries soap, body,
 * repel, weight and polarity in two textures and pushes the flow with them
 * in `liquidForces` (wgsl/fluid.ts), the same constants as liquidPhase.ts.
 * So whether soap clears a disc on the plate the owner sees was unmeasured.
 *
 * This lays the stand-in's four scenes on the lab's GPU solver, on the plate
 * the looks use (Thin Gap at the default Thickness, 0.45), at the logical
 * grid of the stand-in (96 cells, so a pool of 22 cells is the same pool),
 * the same pools of dye in the same place, and the same pours, at the step
 * the app takes at the default Speed (the lab's dt, 0.004: the app's is
 * 0.2 × 0.0592 × 0.3 = 0.0036). Then it asks two things of each liquid:
 *
 *   The stand-in's bar. The very line liquids.mjs holds the stand-in to:
 *   glycerine moves under 0.7 of the plate's speed, milk's pool ends
 *   tighter than bare dye's, silicone's ring holds more dye than its middle.
 *
 *   The stand-in's size, within a factor of two. Each liquid's effect (one
 *   less the share of its reading it leaves: 0.98 for glycerine) on the GPU
 *   against the stand-in's. The two plates
 *   are not the same plate: the stand-in damps a hundredth a step and never
 *   projects, the GPU's thin gap drags and projects, so the same push can
 *   honestly move the dye some way further or less far. A factor of two
 *   allows that and still catches a liquid whose force arrives a fifth as
 *   strong, or not at all, which a bar alone can miss: a bar is a direction
 *   and a threshold, and a liquid a fifth as strong still moves a little.
 *
 *   Soap and silicone are no longer held to the stand-in's size (38c-2, the
 *   owner's answer "Soap always spreads", 2026-12-22). The stand-in's soap
 *   is a multiply that takes the dye under it away (it keeps none of what
 *   leaves its spot), and the GPU's soap is one soap now, the mix's
 *   surfactant, spread by the real Marangoni stage: it pushes the dye out
 *   and keeps all of it. Its push in half a second at this grid is a tenth
 *   of the stand-in's erasing (the spot keeps 93%, the stand-in's 44%), and
 *   how fast a soap front runs is soap.mjs's question, against the
 *   Couette-Poiseuille front speed (38c-1), not a stand-in's. So soap's
 *   lines here ask what the push is: the spot loses dye against a control
 *   of the same pour with the Marangoni stage left idle (the solver told no
 *   bottle was poured, at Surfactant Flow 0), the disc does not fill back
 *   in, and what left is still on the plate. Silicone's the same: its
 *   middle opens against the idle control, and keeps its dye.
 *
 * Each scene twice, because the app's GPU plate runs the liquids' forces
 * only inside the fold of the frame's deltas (foldDeltas), and the app folds
 * them only on a frame something was laid in (`dirty`: a hand, a drop, a
 * pour; LiquidVisualizer's step):
 *
 *   Every step: a fold before each step, with nothing else in it, as on a
 *   plate where something is laid every frame. The forces as they are when
 *   they run.
 *
 *   A still plate: the fold of the pour's own frame, then steps alone, as
 *   on a plate where nothing else is laid. What a drop of soap does on a
 *   quiet dish.
 *
 * And around them:
 *
 *   An empty plate is left alone: a stirred pool with no liquid poured,
 *   stepped with a fold every step and without, must end the same to a
 *   ten-thousandth of its densest cell (it reads exactly the same on
 *   SwiftShader). It says the rest of the fold (the dye's cap, the
 *   velocity's guard) moves nothing, so what "every step" changes is the
 *   liquid fields' doing. Which of their passes does it is the next line's
 *   question.
 *
 *   Moved, not erased: of the dye that left soap's spot or silicone's
 *   middle, how much is still on the plate. A push keeps it; soap's multiply
 *   on the dye under it took it away, and the spot's share cannot tell
 *   them apart. Until 38c-2 the answer was none (15e-5): soap's push in
 *   liquidForces was a pure gradient, which the plate's projection took
 *   away whole, so the bars were met by erasing. Since 38c-2 the soap is
 *   the mix's, moved by marangoniFlux in flux form, and all of it is kept
 *   (1.000 on both plates): these lines came out of OWED and gate.
 *
 *   Each pour landed: the liquid field's total after the pour is more than
 *   nothing (for soap, the mix's surfactant total, since 38c-2). A pour that never reached the field reads as a liquid with no
 *   force, which is the other failure this check exists to tell apart.
 *
 *   Glycerine's crawl is its own viscosity on a thin gap (PLAN 18d: the
 *   species field, `npm run thick`), so its pour is the app's: the bottle
 *   into the species, and its body into the liquid field, where on a thin
 *   gap liquidForces leaves it alone. The push is Rain Drip on the pool's
 *   colour (thick's way: a force on the pool alone), because a flow laid
 *   across a round dish is projected into a circulation and a pool that
 *   went with it would read its place in that circulation, not its
 *   thickness. Milk's pool is stirred by the turbulence (turbScale 1) where
 *   the stand-in drifts, for the same reason: a uniform drift is not a flow
 *   a closed dish can have. On the old plate (no thin gap) glycerine's
 *   thickness is the body's drag in liquidForces, measured once, every step.
 *
 * Two of the stand-in's lines are weaker than they read, and are held as
 * liquids.mjs holds them, with what they are worth said here. Silicone's
 * "more dye in the ring than the middle" passes on a plate where nothing
 * moved (the ring from 5 to 16 cells holds 306 to the middle's 67 before
 * the pour): "clears the middle" is the line that measures silicone, and the
 * plate's dye before and after is printed beside it (until 38c-2 the soap
 * in it thinned the dye it lay on, the deltaDye multiply, 15e-5; the ring
 * loses dye on the stand-in too, 306 to 262). And
 * milk's held edge is 0.4% of its spread on the stand-in, 1.2% on the GPU:
 * the GPU passes the bar and is three times the stand-in, so its "as strong
 * as" line is owed to 15e-4, milk's edge as a real one, not to a fix of the
 * GPU's push.
 *
 * Lines marked owed are measured and printed and do not fail the run: each
 * names the PLAN item that fixes it, and fails the run the day it passes,
 * so the fix promotes it to a gating line rather than leaving it owed. On
 * SwiftShader (2026-10-27) soap, milk and silicone did nothing on a still
 * plate (15e-1: their passes ran only in the fold of a frame's deltas;
 * shipped 2026-11-13, the step runs them itself, and the still plate's
 * lines gate, reading what the fold-every-step plate reads); soap and
 * silicone erase where they should push (15e-5); and where the passes run they arrive at about a fifth of
 * the stand-in's (15e-2): the GPU scales each by the solver's step, 0.004,
 * where the stand-in, and the app's CPU before the GPU had the liquids,
 * scaled them by the frame's 1/60 s. Folded with 1/60 in place of 0.004 (a
 * copy of this check, every fold's dt changed and nothing else) the same
 * soap leaves 50% at two seconds, the stand-in 54%, and both of the "every
 * step" lines owed to 15e-2 pass: soap at half a second by a hair (effect
 * 0.288 against the 0.280 a factor of two allows), silicone 0.826. They pass
 * by erasing faster. Since 38c-2 (one soap) soap and silicone push and keep
 * their dye, and their "moved" lines gate.
 *
 * And a poured liquid goes where the flow goes (PLAN 46t): 46g carries the
 * liquids' fields only once one is poured, and nothing asked that the field
 * then moves. A drop of body beside a disc of dye under one push, on each
 * of carryLiquids' three branches (the open plate, the open plate with Oil
 * Bodies, the thin gap), and the body's centre travels with the dye's.
 *
 * No canvas, so it runs on any adapter that computes: a Mac's Metal, a
 * Linux box's software WebGPU anywhere else (PW_WEBGPU=1).
 */
import { openLab } from './lab.mjs';
import { soapScene, glycerineScene, milkScene, siliconeScene } from './liquidStandIn.mjs';

/** Lines measured and owed by a PLAN item: printed, never failing, until they pass. */
const OWED = {
  'milk, a still plate: as strong as the stand-in': '15e-4',
  'milk, every step: as strong as the stand-in': '15e-4',
  /*
    Owed since 2026-11-27 (PLAN 18a-8's corner transport; the owner's call on
    PR #1005): milk's held edge had shrunk to 0.0002 of its spread on main
    (1.000 of bare dye's, a fiftieth of the stand-in's), smaller than the
    carry's own error, and the corner's sharper carry moved bare dye's spread
    by 0.5% and milk's by 0.45%, so the ratio reads 1.0008 and the effect
    -0.0008. The force is a shortcut (repel takes the outward flow off at the
    pool's edge, and the projection puts most of it back), and milk is a
    miscible emulsion that holds no edge at all (18d-7): what these lines are
    owed is 15e-4, milk's edge as a real one.

    Gating again since 2026-11-29 (PLAN 15e-2, #1100 re-carried): the liquids'
    passes now step by the step's real seconds, not Speed's dt, and soap at
    half a second reads 0.291 (bar: the stand-in's 0.560 over two, passing),
    silicone 0.827, and milk's pool 0.962 of bare dye's spread, on both the
    still plate and the stepped one. Their four 15e-2 lines and milk's three
    printed "passes now", so they came out of OWED and gate.
  */
  'glycerine on the old plate, every step: crawls where the plate flows': '15e-3',
};

const checks = [];
/*
  `clear`, for an owed line: the day it counts as passing, which may ask a
  margin past the bar so a reading that sits on it (milk on a still plate is
  exactly 1.000 of bare dye, its bar under 1) cannot flip "passes now" on
  one adapter's last bit. `value`, the line's reading: an owed line that
  reads NaN or nothing fails, so a scene that broke cannot hide as owed.
*/
const check = (name, ok, detail = '', { clear = ok, value = 0 } = {}) => {
  const owed = OWED[name];
  const broken = owed && !Number.isFinite(value);
  const failed = owed ? !!clear || broken : !ok;
  checks.push({ name, failed });
  const tag = owed && !broken ? (clear ? 'FAIL' : 'owed') : !owed && ok ? 'ok  ' : 'FAIL';
  const why = broken ? ' (an owed line that reads no number)'
    : owed ? (clear ? ` (passes now: take it out of OWED so it gates; PLAN ${owed})` : ` (PLAN ${owed})`) : '';
  console.log(` ${tag} ${name}${detail ? ` — ${detail}` : ''}${why}`);
};
/** The GPU's effect against the stand-in's: within a factor of two either way. */
const FACTOR = 2;
const agrees = (gpu, standIn) => gpu > standIn / FACTOR && gpu < standIn * FACTOR;
const f3 = (v) => v.toFixed(3);
/*
  How much of what left the spot is still on the plate: one when all of it
  was moved, nothing when the plate lost as much as the spot did. A push
  moves dye and keeps it; soap's multiply on the dye under it (the CPU's
  `mul`, the GPU's `deltaDye`) takes it away, and the spot's share alone
  cannot tell the two apart. Measured 2026-10-27 in two altered copies:
  with liquidForces made a no-op every soap and silicone line below read as
  it does (89.0%, 71.6%, 61.3%), and with the multiply made 1 the spot kept
  all of its dye. The stand-in's own soap is the multiply too: its spot loses
  exactly what its plate loses.
*/
const moved = (spot0, spot1, plate0, plate1) => {
  const lost = spot0 - spot1;
  return lost > 0 ? Math.max(0, lost - Math.max(0, plate0 - plate1)) / lost : 0;
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
let r;
try {
  r = await page.evaluate(async () => {
    const L = 96, N = 128;
    const THIN = { thinGap: 1, gapThickness: 0.45, gapSpring: 0 };
    /** Plate units of a stand-in cell's middle: cell i of 96 lies at (i + 0.5) / 96. */
    const at = (c) => (c + 0.5) / L;
    const dyeAt = (d, i, j) => d[(i + j * L) * 4 + 3];
    const within = (d, cx, cy, rad) => { let s = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot(i - cx, j - cy) <= rad) s += dyeAt(d, i, j); return s; };
    const total = (d) => { let s = 0; for (let k = 0; k < L * L; k++) s += d[k * 4 + 3]; return s; };
    /** A field's centre in cells, and its total, from `get(i, j)`'s positive values. */
    const centre = (get) => { let s = 0, x = 0, y = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = get(i, j); if (a <= 0) continue; s += a; x += a * i; y += a * j; } return { x: x / s, y: y / s, s }; };
    const TRAVEL_AT = 0.35, TRAVEL_STEPS = 30, TRAVEL_PUSH = 2.5;
    const spread = (d) => {
      let s = 0, mx = 0, my = 0;
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = dyeAt(d, i, j); if (a <= 0) continue; s += a; mx += a * i; my += a * j; }
      const cx = mx / s, cy = my / s;
      let w = 0;
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = dyeAt(d, i, j); if (a > 0) w += a * Math.hypot(i - cx, j - cy); }
      return w / s;
    };
    /** The stand-in's pool, cell for cell: 1 − d/r of density at cell (cx, cy), as liquidStandIn's `pool`. */
    const pool = (cx, cy, rad) => {
      const data = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
        const d = Math.hypot(i - cx, j - cy);
        if (d > rad) continue;
        const f = 1 - d / rad, k = (i + j * L) * 4;
        data[k] = f; data[k + 1] = 0.6 * f; data[k + 2] = 0.3 * f; data[k + 3] = f;
      }
      lab.addDye(data);
    };
    /*
      The GPU's own liquid fields, from the solver itself rather than the
      lab's API, so this check reaches no other check's page: `addLiquidDrop`
      is the solver's own call (the one the app's onDeposit makes), and its
      first liquid texture (soap, body, repel, weight) is read back through
      the same downsample `readField` reads the dye with.
    */
    const drop = (x, y, rad, what) => lab.solver().addLiquidDrop(x, y, rad, what, 1);
    const liquidField = async () => {
      const s = lab.solver(), device = s.device;
      s.simF[0] = s.N; s.simF[1] = s.L;
      device.queue.writeBuffer(s.sim, 0, s.simData);
      const enc = device.createCommandEncoder({ label: 'read liquids' });
      const pass = enc.beginComputePass();
      s.run(pass, 'downsample', s.readTarget, [s.liquids0.read], s.arg('none', [0, 0, 0, 0]), s.L);
      pass.end();
      const row = s.rbRow;
      const buf = device.createBuffer({ size: row * s.L, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      enc.copyTextureToBuffer({ texture: s.readTarget }, { buffer: buf, bytesPerRow: row }, [s.L, s.L]);
      device.queue.submit([enc.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const padded = new Float32Array(buf.getMappedRange().slice(0));
      buf.unmap(); buf.destroy();
      return (i, c) => padded[Math.floor(i / L) * (row / 4) + (i % L) * 4 + c];
    };
    /** The liquid field's total in one channel (0 soap, 1 body, 2 repel): did the pour land? */
    const landed = async (ch) => { const f = await liquidField(); let s = 0; for (let k = 0; k < L * L; k++) s += Math.abs(f(k, ch)); return s; };
    /*
      The soap a bottle pours, since 38c-2: one soap, the mix's surfactant
      (.g), which the Marangoni stage spreads. A soap pour writes nothing to
      liquids0's soap channel any more (it reads 0 on every plate), so "the
      pour landed" for soap and silicone reads the mix's .g total instead.
    */
    const soapLanded = async () => { const m = await lab.field('mix'); let s = 0; for (let k = 0; k < L * L; k++) s += Math.abs(m[k * 4 + 1]); return s; };
    /** `n` steps; with `every`, a fold of the (empty) deltas before each, as on a frame something was laid in. */
    const go = async (every, n, over = {}) => {
      if (!every) { await lab.step(n, { ...THIN, ...over }); return; }
      for (let k = 0; k < n; k++) { lab.flush(); await lab.step(1, { ...THIN, ...over }); }
    };
    const scenes = async (every) => {
      const out = {};
      // Soap: a pool of 22 cells, a spot of soap of 6 at its middle.
      {
        await lab.create(N, L);
        pool(48, 48, 22); lab.flush();
        const d0 = await lab.field('dye');
        drop(at(48), at(48), 6 / L, { soap: 1 });
        lab.flush();
        const soapLaid = await soapLanded();
        await go(every, 30);
        const d1 = await lab.field('dye');
        await go(every, 90);
        const d2 = await lab.field('dye');
        out.soap = { before: within(d0, 48, 48, 8), early: within(d1, 48, 48, 8), late: within(d2, 48, 48, 8), laid: soapLaid, left: await soapLanded(), dye0: total(d0), dye1: total(d1), dye2: total(d2) };
      }
      /*
        The control for soap and silicone: the same pour with the Marangoni
        stage idle. The pour lays the same surfactant; the solver is told no
        bottle was poured (`soapPoured`), so at Surfactant Flow 0 the stage
        does not run (soapStrength, gpu/fluid/soap.ts). What the spot loses
        here is what the plate does to it with no soap spreading.
      */
      const idle = async (rad, what, n, inner) => {
        await lab.create(N, L);
        pool(48, 48, rad); lab.flush();
        const d0 = await lab.field('dye');
        drop(at(48), at(48), what.r / L, what.pour);
        lab.solver().soapPoured = false;
        lab.flush();
        await go(every, n);
        const d1 = await lab.field('dye');
        return { before: within(d0, 48, 48, inner), after: within(d1, 48, 48, inner), laid: await soapLanded() };
      };
      out.soapIdle = await idle(22, { r: 6, pour: { soap: 1 } }, 30, 8);
      out.siliconeIdle = await idle(20, { r: 7, pour: { soap: 0.8, repel: 0.4 } }, 72, 5);
      // Glycerine: a flat pool of colour under Rain Drip, with the bottle poured on it and without.
      for (const g of [false, true]) {
        await lab.create(N, L);
        lab.dyeDisc(at(30), at(48), 10 / L, [1, 0, 0], 1);
        if (g) {
          lab.addSpecies(at(30), at(48), 10 / L, 50, 'glycerine');
          drop(at(30), at(48), 10 / L, { body: 1 });
        }
        lab.flush();
        const d = await lab.field('dye');
        const bodyLaid = g ? await landed(1) : 0;
        await go(every, 90, { drip: 0.5, plateUpright: 1, meanDensity: total(d) / (L * L) });
        const v = await lab.field('vel'), d2 = await lab.field('dye');
        let w = 0, vx = 0, vy = 0;
        for (let k = 0; k < L * L; k++) { const a = d2[k * 4 + 3]; w += a; vx += a * v[k * 4]; vy += a * v[k * 4 + 1]; }
        out[g ? 'glycerine' : 'plain'] = { speed: Math.hypot(vx, vy) / w, laid: bodyLaid, dye: w };
      }
      // Milk: a pool of 12 cells on a stirred plate, bare and with repel poured over all of it.
      for (const m of [false, true]) {
        await lab.create(N, L);
        pool(48, 48, 12); lab.flush();
        if (m) { drop(at(48), at(48), 12 / L, { repel: 1 }); lab.flush(); }
        const repelLaid = m ? await landed(2) : 0;
        await go(every, 120, { turbScale: 1 });
        out[m ? 'milk' : 'bare'] = { spread: spread(await lab.field('dye')), laid: repelLaid };
      }
      // Silicone: a pool of 20 cells, a spot of 7 at its middle.
      {
        await lab.create(N, L);
        pool(48, 48, 20); lab.flush();
        const d0 = await lab.field('dye');
        drop(at(48), at(48), 7 / L, { soap: 0.8, repel: 0.4 });
        lab.flush();
        const laid = await soapLanded();
        await go(every, 72);
        const d1 = await lab.field('dye');
        const before = within(d0, 48, 48, 5), after = within(d1, 48, 48, 5);
        out.silicone = { before, after, ring: within(d1, 48, 48, 16) - after, ringBefore: within(d0, 48, 48, 16) - before, laid, dye0: total(d0), dye1: total(d1) };
      }
      return out;
    };
    const every = await scenes(true);
    const still = await scenes(false);
    // The control: the fold alone changes nothing on a plate with no liquid.
    const empty = [];
    for (const e of [true, false]) {
      await lab.create(N, L);
      pool(48, 48, 12); lab.flush();
      await go(e, 60, { turbScale: 1 });
      empty.push(await lab.field('dye'));
    }
    let diff = 0, top = 0;
    for (let k = 0; k < empty[0].length; k++) { diff = Math.max(diff, Math.abs(empty[0][k] - empty[1][k])); top = Math.max(top, Math.abs(empty[1][k])); }
    // Glycerine on the old plate (no thin gap): its thickness is the body's drag, every step.
    const old = {};
    for (const g of [false, true]) {
      await lab.create(N, L);
      lab.dyeDisc(at(30), at(48), 10 / L, [1, 0, 0], 1);
      if (g) drop(at(30), at(48), 10 / L, { body: 1 });
      lab.flush();
      const d = await lab.field('dye');
      for (let k = 0; k < 90; k++) { lab.flush(); await lab.step(1, { thinGap: 0, drip: 0.5, plateUpright: 1, meanDensity: total(d) / (L * L) }); }
      const v = await lab.field('vel'), d2 = await lab.field('dye');
      let w = 0, vx = 0, vy = 0;
      for (let k = 0; k < L * L; k++) { const a = d2[k * 4 + 3]; w += a; vx += a * v[k * 4]; vy += a * v[k * 4 + 1]; }
      old[g ? 'glycerine' : 'plain'] = Math.hypot(vx, vy) / w;
    }
    /*
      PLAN 46t (2) and (3): the poured liquid goes where the flow goes. 46g
      carries the liquids' two fields only once one is poured, and `npm run
      encode` holds that the carry's passes are made and bind the liquids'
      textures; nothing asked that the field then moves. A drop of glycerine
      body and a disc of dye laid on the same spot, the same steady push
      across the middle of the plate every step (`lab.vel`, the push
      `npm run dispersion` uses), and after STEPS steps the body's centre
      against the dye's. The dye is the flow's tracer here: it rides the same
      forced velocity through its own carry, held by its own checks, so the
      two centres are two readings of one flow's travel, whatever the
      projection makes of the push in a round dish. Body, because it is the
      liquid with the least force of its own: none on a thin gap (liquidForces
      leaves it to the species' viscosity), a drag on the old plate that
      slows the dye under it as much as the body.
      Three plates, one for each branch of carryLiquids: the open plate
      (MacCormack, 'mac'), the open plate with Oil Bodies on over a pool of
      oil ('pressed', the branch the oil's colour takes, which encode's plate
      never reaches), and the thin gap ('thin', where every look opens).
      Measured 2026-12-14 on SwiftShader, 30 steps of 2.5: the dye travelled
      8.3, 8.6 and 9.9 cells and the body 8.5, 8.6 and 9.9; with the pressed
      branch skipped in an altered copy its body moved 0.00 cells.
    */
    const travel = {};
    for (const plate of ['open', 'pressed', 'thin']) {
      await lab.create(N, L);
      const over = plate === 'thin' ? THIN : plate === 'pressed' ? { thinGap: 0, oilTension: 0.9, oilBodies: 1 } : { thinGap: 0 };
      if (plate === 'pressed') lab.solver().addMix(0.5, 0.5, 0.45, { oil: 1 });
      lab.dyeDisc(TRAVEL_AT, 0.5, 6 / L, [1, 0, 0], 1);
      lab.flush();
      drop(TRAVEL_AT, 0.5, 6 / L, { body: 1 });
      lab.flush();
      const body = async () => { const f = await liquidField(); return centre((i, j) => f(i + j * L, 1)); };
      const dye = async () => { const d = await lab.field('dye'); return centre((i, j) => dyeAt(d, i, j)); };
      const b0 = await body(), d0 = await dye();
      for (let k = 0; k < TRAVEL_STEPS; k++) { lab.vel(0.5, 0.5, 0.45, [TRAVEL_PUSH, 0, 0, 0]); lab.flush(); await lab.step(1, over); }
      const b1 = await body(), d1 = await dye();
      travel[plate] = { dye: d1.x - d0.x, body: b1.x - b0.x, across: b1.y - b0.y, laid: b0.s, kept: b1.s };
    }
    return { every, still, empty: { diff, top }, old, travel, adapter: lab.adapter() };
  });
} finally { await close(); }

const sIn = { soap: soapScene(), glycerine: glycerineScene(), milk: milkScene(), silicone: siliconeScene() };
const std = {
  soapEarly: 1 - sIn.soap.early / sIn.soap.before,
  soapLate: 1 - sIn.soap.late / sIn.soap.before,
  glycerine: 1 - sIn.glycerine.thickSpeed / sIn.glycerine.plainSpeed,
  milk: 1 - sIn.milk.tight / sIn.milk.loose,
  silicone: 1 - sIn.silicone.after / sIn.silicone.before,
  soapMoved: moved(sIn.soap.before, sIn.soap.early, sIn.soap.plate0, sIn.soap.plate1),
  siliconeMoved: moved(sIn.silicone.before, sIn.silicone.after, sIn.silicone.plate0, sIn.silicone.plate1),
};
console.log(`  adapter: ${r.adapter?.vendor ?? '?'} ${r.adapter?.architecture ?? ''}`.trimEnd());
console.log(`  the stand-in's effects: soap ${f3(std.soapEarly)} at 0.5 s and ${f3(std.soapLate)} at 2 s, glycerine ${f3(std.glycerine)}, milk ${f3(std.milk)}, silicone ${f3(std.silicone)}`);

check('an empty plate: a fold every step changes nothing', r.empty.diff <= r.empty.top * 1e-4,
  `largest difference ${r.empty.diff.toExponential(2)} against its densest cell ${r.empty.top.toFixed(3)}`);

for (const [mode, m] of [['every step', r.every], ['a still plate', r.still]]) {
  const s = m.soap;
  const early = s.early / s.before, late = s.late / s.before;
  console.log(`  soap, ${mode}: dye within 8 cells ${s.before.toFixed(0)} → ${s.early.toFixed(0)} → ${s.late.toFixed(0)}; soap laid ${s.laid.toFixed(1)}, ${s.left.toFixed(1)} left at 2 s; the plate's dye ${s.dye0.toFixed(0)} → ${s.dye2.toFixed(0)}`);
  /*
    Since 38c-2 (the owner's answer "Soap always spreads", 2026-12-22): the
    spot's loss against the idle control, not against the stand-in's
    erasing. A push asks two things: the spot loses at least 2% of its dye
    (a twentieth of the cells' dye a 6-cell spot spans, well over a
    SwiftShader rounding), and ten times what the idle control loses, so a
    plate that moves the spot for its own reasons cannot pass it.
  */
  const si = m.soapIdle, idleLoss = 1 - si.after / si.before;
  console.log(`  soap, ${mode}: the idle control ${si.before.toFixed(0)} → ${si.after.toFixed(0)} at 0.5 s, ${si.laid.toFixed(1)} of soap laid`);
  check(`soap, ${mode}: the pour landed`, s.laid > 1 && si.laid > 1, `${s.laid.toFixed(1)} of soap in the mix (${si.laid.toFixed(1)} in the control's)`);
  check(`soap, ${mode}: drives dye out of the spot`, 1 - early > 0.02 && 1 - early > 10 * Math.max(0, idleLoss),
    `${f3(1 - early)} of it gone at 0.5 s against ${f3(idleLoss)} with the stage idle (asked over 0.02 and ten times the control; the stand-in's multiply erased ${f3(std.soapEarly)})`, { value: early });
  check(`soap, ${mode}: the disc stays open`, late < 1 && s.late <= s.early + 0.01 * s.before,
    `${(late * 100).toFixed(1)}% at 2 s, ${(early * 100).toFixed(1)}% at 0.5 s (asked not to fill back by more than 1%)`, { value: late });
  const kept = moved(s.before, s.early, s.dye0, s.dye1);
  check(`soap, ${mode}: moves the dye rather than erasing it`, kept > 0.5,
    `${f3(kept)} of what left the spot by 0.5 s is still on the plate (the stand-in ${f3(std.soapMoved)}; asked over half)`, { value: kept });

  const g = m.glycerine.speed / m.plain.speed;
  console.log(`  glycerine, ${mode}: the pool falls at ${m.plain.speed.toFixed(4)} as colour, ${m.glycerine.speed.toFixed(4)} as glycerine`);
  check(`glycerine, ${mode}: the pour landed`, m.glycerine.laid > 1, `${m.glycerine.laid.toFixed(1)} of body in the field`);
  check(`glycerine, ${mode}: crawls where the plate flows`, g < 0.7 && m.glycerine.dye > 0, `${f3(g)} of the colour's speed (the stand-in ${f3(sIn.glycerine.thickSpeed / sIn.glycerine.plainSpeed)}, bar 0.7)`);
  check(`glycerine, ${mode}: as strong as the stand-in`, agrees(1 - g, std.glycerine), `effect ${f3(1 - g)} against ${f3(std.glycerine)}`);

  const k = m.milk.spread / m.bare.spread;
  console.log(`  milk, ${mode}: spread about its centre ${m.bare.spread.toFixed(3)} bare, ${m.milk.spread.toFixed(3)} held`);
  check(`milk, ${mode}: the pour landed`, m.milk.laid > 1, `${m.milk.laid.toFixed(1)} of repel in the field`);
  // On a still plate it read exactly 1 and was owed to 15e-1; the forces run every step now, and it gates there as it does with a fold.
  check(`milk, ${mode}: keeps its pool tighter than bare dye`, k < 1, `${f3(k)} of bare dye's spread (the stand-in ${f3(sIn.milk.tight / sIn.milk.loose)})`);
  check(`milk, ${mode}: as strong as the stand-in`, agrees(1 - k, std.milk), `effect ${(1 - k).toFixed(4)} against ${std.milk.toFixed(4)}`, { value: k });

  const c = m.silicone;
  const mid = c.after / c.before;
  console.log(`  silicone, ${mode}: middle ${c.before.toFixed(0)} → ${c.after.toFixed(0)}, the ring ${c.ringBefore.toFixed(0)} → ${c.ring.toFixed(0)}; the plate's dye ${c.dye0.toFixed(0)} → ${c.dye1.toFixed(0)}`);
  // Since 38c-2, as soap's: the middle opens against the idle control, not against the stand-in's erasing.
  const ci = m.siliconeIdle, idleMid = 1 - ci.after / ci.before;
  console.log(`  silicone, ${mode}: the idle control's middle ${ci.before.toFixed(0)} → ${ci.after.toFixed(0)}`);
  check(`silicone, ${mode}: the pour landed`, c.laid > 1 && ci.laid > 1, `${c.laid.toFixed(1)} of soap in the mix (${ci.laid.toFixed(1)} in the control's)`);
  check(`silicone, ${mode}: opens the middle`, 1 - mid > 0.02 && 1 - mid > 10 * Math.max(0, idleMid),
    `${f3(1 - mid)} of it gone at 0.29 s against ${f3(idleMid)} with the stage idle (asked over 0.02 and ten times the control; the stand-in's multiply erased ${f3(std.silicone)})`, { value: mid });
  check(`silicone, ${mode}: and more dye in the ring than the middle`, c.ring > c.after, `${c.ring.toFixed(0)} against ${c.after.toFixed(0)}`);
  const keptC = moved(c.before, c.after, c.dye0, c.dye1);
  check(`silicone, ${mode}: moves the dye rather than erasing it`, keptC > 0.5,
    `${f3(keptC)} of what left the middle is still on the plate (the stand-in ${f3(std.siliconeMoved)}; asked over half)`, { value: keptC });
}

/*
  15e-1's own claim, asked of milk as a size: its held edge on a still plate
  is the fold-every-step plate's. "Tighter than bare dye" alone is a whether,
  and milk's effect is small (15e-4), so the line that took the place of its
  owed one says how much: the two plates' held spread within a fiftieth of
  the effect, where a still plate whose forces never ran reads none of it.
*/
{
  const eff = (m) => 1 - m.milk.spread / m.bare.spread;
  const e = eff(r.every), s = eff(r.still);
  check('milk, a still plate: holds its pool as much as with a fold every step', e > 0 && Math.abs(s - e) <= e * 0.02,
    `effect ${s.toFixed(5)} still, ${e.toFixed(5)} with a fold every step (within a fiftieth)`);
}

const og = r.old.glycerine / r.old.plain;
check('glycerine on the old plate, every step: crawls where the plate flows', og < 0.7,
  `${og.toFixed(4)} of the colour's speed (${r.old.glycerine.toFixed(5)} against ${r.old.plain.toFixed(5)})`, { value: og });
/*
  PLAN 46t (2), (3): the body's centre travels as far as the dye's, within
  TRAVEL_SHARE of the dye's travel, on each branch of carryLiquids; and the
  flow ran (the dye moved TRAVEL_FLOOR cells or more) and the pour landed
  (its total over TRAVEL_LAID), so a still plate or a pour that never reached the
  field cannot pass as "both stayed put".
*/
// TRAVEL_LAID: the drop lays 33.9 in the downsampled field (2026-12-14); a pour that mostly missed is not a pour.
const TRAVEL_SHARE = 0.3, TRAVEL_FLOOR = 4, TRAVEL_LAID = 15;
for (const [plate, said] of [['open', 'the open plate (MacCormack)'], ['pressed', 'the open plate with Oil Bodies (the pressed carry)'], ['thin', 'the thin gap']]) {
  const t = r.travel[plate];
  check(`a poured liquid travels as far as the flow on ${said}`,
    t.laid > TRAVEL_LAID && t.dye >= TRAVEL_FLOOR && Math.abs(t.body - t.dye) <= TRAVEL_SHARE * t.dye,
    `its centre moved ${t.body.toFixed(2)} cells against the dye's ${t.dye.toFixed(2)} (within ${TRAVEL_SHARE * 100}%, the dye at least ${TRAVEL_FLOOR}), ${t.across.toFixed(2)} across; ${t.laid.toFixed(1)} of body laid, ${t.kept.toFixed(1)} after`,
    { value: t.body });
}
check('no GPU errors', gpuErrors.length === 0, gpuErrors[0] ?? '');

const failed = checks.filter((c) => c.failed);
const owed = checks.filter((c) => OWED[c.name]).length;
console.log(`\n${checks.length - owed - failed.filter((c) => !OWED[c.name]).length}/${checks.length - owed} gating checks passed, ${owed} owed (PLAN 15e-2 to 15e-5)${failed.length ? `, ${failed.length} failed` : ''}`);
process.exit(failed.length ? 1 : 0);
