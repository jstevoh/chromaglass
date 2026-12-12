#!/usr/bin/env node
/**
 * What the frame reads back from the solver, and when (PLAN.md 14ab-3, 14ab-9).
 *
 *   npm run framereads      (the lab: any adapter that computes, PW_WEBGPU=1 off a Mac)
 *
 * Read in the code on 2026-10-24 (14ab, and 14j before it): `syncFromGpu`
 * runs every frame for every layer, at the display's rate, and the solver's
 * `readbackAsync` under it asked the GPU for both fields every time, two
 * downsample dispatches, two 590 KB copies and two mappings, whether or not
 * the solver had stepped. A 120 Hz display stepping at sixty, or the governor
 * at thirty, read the same fields back on every other frame; a frozen plate
 * read the same plate back sixty times a second. And it handed back "fresh"
 * whenever its ring held anything, so the caller's loop over every cell (the
 * mirror, the means) ran on every frame on numbers it already had.
 *
 * Thick liquid's share (`speciesShare`, about once a second) went through
 * `readField`, which made a MAP_READ buffer and two 590 KB arrays a read.
 *
 * So this runs the real solver in the lab and plays the frame's side of it:
 * one `readbackAsync` a frame, the GPU let finish between frames as a
 * refresh would. The feature is "the fields are read back when the solver
 * has written them, and only then, and the mirror is the field":
 *   - thirty frames of a still plate ask for nothing and take nothing;
 *   - a plate stepping every other frame asks once for each step, no more;
 *   - what is taken is never the same readback twice;
 *   - a pour handed across on a still plate, with no step after it, is read
 *     back and the mirror holds it (`applyDeltas` writes the dye in its own
 *     submit; the review of 14ab-3 found it going round the count);
 *   - once settled, the mirror is the field read straight out (`readField`),
 *     number for number;
 *   - thick liquid's share is the share `readField` and the rim's square root
 *     gave, to the bit, and a read after the first makes no buffer;
 * and two controls that say the measure can see what it is looking for:
 *   - a clear on a still plate, with no step, is read back, and the mirror
 *     holds the empty plate (the counting sees a write that is not a step);
 *   - the counting sees a readback asked for (the first frame asks: twice,
 *     since until a ring has landed something it is asked again).
 *
 * And three lines owed until their builds, with their own controls
 * (scripts/framereads-owed.mjs, 2026-11-07): H2c-7's readback straight into
 * its ring, H2c-6's display with no aux target while the camera is off, and
 * H2c-9's pack only after a step, the last two on a plate kept across frames
 * (scripts/lab-plateframes.ts, loaded by scripts/framereads-entry.ts).
 */
import { openLab } from './lab.mjs';
import { owedLines } from './framereads-owed.mjs';

const N = Number(process.env.FRAMEREADS_GRID ?? 128);
const FRAMES = 30;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab({ entry: 'scripts/framereads-entry.ts' });
try {
  const r = await page.evaluate(async ({ n, frames }) => {
    const p = { thinGap: 1 };
    await lab.create(n);
    lab.dye(0.4, 0.45, 0.15, [1.2, 0.5, 0.3], 3);
    lab.flush();
    await lab.step(4, p);
    const s = lab.solver();
    const settle = async () => { await s.device.queue.onSubmittedWorkDone(); await new Promise((res) => setTimeout(res, 16)); };
    const taken = [];
    const frame = async () => {
      const before = s.rbDyeIssued;
      const fresh = s.readbackAsync();
      if (fresh) taken.push(s.rbDyeLanded);
      // And asked again at once, as a frame that comes round before the
      // mapping does: nothing has landed since, so nothing is to be taken.
      if (s.readbackAsync()) taken.push(s.rbDyeLanded);
      await settle();
      return { asked: s.rbDyeIssued - before, fresh: fresh ? 1 : 0 };
    };
    const run = async (k, between) => {
      const t = { asked: 0, fresh: 0, steps: 0 };
      for (let i = 0; i < k; i++) {
        if (between) t.steps += await between(i);
        const f = await frame();
        t.asked += f.asked; t.fresh += f.fresh;
      }
      return t;
    };
    // The step's own readbacks asked for and landed.
    const first = await frame();
    await run(4);

    const still = await run(frames);
    const meanDye = () => { const v = s.rbDyeView; let a = 0; for (let i = 3; i < v.length; i += 4) a += v[i]; return a / (v.length / 4); };
    // Writes that are not a step. A pour handed across (`applyDeltas` folds
    // it into the dye in its own submit), with no step after it: the mirror
    // must show it. Then the plate cleared at once.
    const beforePour = meanDye();
    lab.dye(0.6, 0.6, 0.12, [0.3, 0.6, 1.4], 3);
    lab.flush();
    const pour = await run(6);
    const afterPour = meanDye();
    s.clear();
    const clear = await run(6);
    const afterClear = meanDye();
    lab.dye(0.4, 0.45, 0.15, [1.2, 0.5, 0.3], 3);
    lab.flush();
    await lab.step(2, p);
    const stepping = await run(frames, async (i) => { if (i % 2) return 0; await lab.step(1, p); return 1; });
    await run(4);

    // The mirror against the field read straight out.
    const diff = async (view, which) => {
      const f = await s.readField(which);
      let most = 0;
      for (let i = 0; i < f.length; i++) most = Math.max(most, Math.abs(f[i] - view[i]));
      return most;
    };
    const dyeOff = await diff(s.rbDyeView, 'dye');
    const velOff = await diff(s.rbVelView, 'vel');
    const repeats = taken.length - new Set(taken).size;

    // 38w-26: `readField(which, 'gpu')` reads the solver's own N² grid whole, where the
    // plain read is the L² mirror's. The dye is the dye's format and the flow is half
    // floats, so both of readTextureRgba's roads are read; the two grids must agree on
    // the plate's mean, as a box filter's average keeps it. An optional field not on
    // the plate (the species, before any is laid) answers zeros at N².
    const mean = (f, c, abs) => { let a = 0; for (let i = c; i < f.length; i += 4) a += abs ? Math.abs(f[i]) : f[i]; return a / (f.length / 4); };
    const means = (f, abs) => [0, 1, 2, 3].map((c) => mean(f, c, abs));
    // Where the dye sits (its alpha's centroid, x and y, in plate units): a read flipped, turned or
    // with its rows out of order keeps every mean but moves this. The pours are off the middle.
    const centroid = (f) => { const n = Math.round(Math.sqrt(f.length / 4)); let w = 0, x = 0, y = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = f[(i + j * n) * 4 + 3]; w += a; x += a * (i + 0.5) / n; y += a * (j + 0.5) / n; } return [x / w, y / w]; };
    // A push and a step first, so the flow has both signs in x and y (at rest it is zero there).
    lab.vel(0.45, 0.55, 0.2, [3, -2, 0, 0]);
    lab.flush();
    await lab.step(1, p);
    const gDye = await s.readField('dye', 'gpu'), lDye = await s.readField('dye');
    const gVel = await s.readField('vel', 'gpu'), lVel = await s.readField('vel');
    const gBlank = await s.readField('species', 'gpu');
    const gpu = {
      N: s.N, L: s.L, dyeLen: gDye.length, velLen: gVel.length, blankLen: gBlank.length,
      blankMost: gBlank.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
      gDye: means(gDye), lDye: means(lDye), gVel: means(gVel, true), lVel: means(lVel, true),
      gSigned: means(gVel), lSigned: means(lVel), gAt: centroid(gDye), lAt: centroid(lDye),
      finite: gDye.every(Number.isFinite) && gVel.every(Number.isFinite),
    };

    // Thick liquid's share: the new read against the way it was read, on the same plate.
    lab.addSpecies(0.5, 0.5, 0.3, 50, 'glycerine', false);
    await lab.step(2, p);
    const sp = await s.readField('species');
    // The same field once laid, read whole: the blank's zeros above are the CPU's, so this is the GPU's.
    const spG = await s.readField('species', 'gpu');
    gpu.liveSp = { len: spG.length, g: mean(spG, 0), l: mean(sp, 0) };
    const L = Math.round(Math.sqrt(sp.length / 4));
    let sum = 0, cells = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      if (Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5) >= 0.5) continue;
      sum += sp[(i + j * L) * 4];
      cells++;
    }
    const was = sum / Math.max(1, cells);
    const make = s.device.createBuffer.bind(s.device);
    let made = 0;
    s.device.createBuffer = (...a) => { made++; return make(...a); };
    const shares = [];
    let madeFirst = 0;
    try {
      for (let k = 0; k < 3; k++) { shares.push(await s.speciesShare()); if (k === 0) madeFirst = made; }
    } finally { s.device.createBuffer = make; }
    return { gpu, first, still, pour, clear, afterClear, stepping, beforePour, afterPour, dyeOff, velOff, repeats, taken: taken.length, was, shares, madeFirst, madeAfter: made - madeFirst };
  }, { n: N, frames: FRAMES });

  console.log(`  ${N}² grid, thin gap; one readbackAsync a frame`);
  console.log(`  still plate, ${FRAMES} frames: ${r.still.asked} asked, ${r.still.fresh} taken`);
  console.log(`  a step every other frame, ${FRAMES} frames, ${r.stepping.steps} steps: ${r.stepping.asked} asked, ${r.stepping.fresh} taken`);
  console.log(`  thick liquid's share ${r.shares[0]} (was ${r.was}); buffers made: ${r.madeFirst} on the first read, ${r.madeAfter} on the two after`);

  check('control: the counting sees a readback asked for (the first frame asks)', r.first.asked >= 1, `${r.first.asked} asked`);
  check('a pour on a still plate, with no step, is read back and the mirror holds it', r.pour.asked >= 1 && r.pour.fresh >= 1 && r.afterPour > r.beforePour * 1.05,
    `${r.pour.asked} asked, ${r.pour.fresh} taken; mean dye ${r.beforePour.toFixed(4)} → ${r.afterPour.toFixed(4)}`);
  check('control: a clear on a still plate is read back, and the mirror holds it', r.clear.asked >= 1 && r.clear.fresh >= 1 && r.afterPour > 0.01 && r.afterClear < r.afterPour * 0.01,
    `${r.clear.asked} asked, ${r.clear.fresh} taken; mean dye ${r.afterPour.toFixed(4)} → ${r.afterClear.toFixed(4)}`);
  check('a still plate asks for nothing and takes nothing', r.still.asked === 0 && r.still.fresh === 0, `${r.still.asked} asked, ${r.still.fresh} taken in ${FRAMES} frames`);
  check('a plate stepping every other frame asks once a step', r.stepping.asked === r.stepping.steps, `${r.stepping.asked} asked for ${r.stepping.steps} steps`);
  check('no readback is taken twice', r.repeats === 0 && r.taken > 0, `${r.repeats} repeats in ${r.taken} taken`);
  check('settled, the mirror is the field read straight out', r.dyeOff === 0 && r.velOff === 0, `dye off by ${r.dyeOff}, flow by ${r.velOff}`);
  check('thick liquid\'s share is the share it was, to the bit', r.shares[0] > 0 && r.shares.every((v) => v === r.was), `${r.shares.join(', ')} against ${r.was}`);
  {
    const g = r.gpu, cells = g.N * g.N * 4;
    // A channel the plate holds nothing in agrees trivially; the line needs one that holds something.
    const agree = (a, b, tol) => a.every((v, c) => Math.abs(v - b[c]) <= tol * Math.max(Math.abs(b[c]), 1e-9) || (Math.abs(v) < 1e-9 && Math.abs(b[c]) < 1e-9)) && b.some((v) => Math.abs(v) > 1e-6);
    check('38w-26: readField(which, \'gpu\') reads the solver\'s own grid whole (the dye and the half-float flow), and it agrees with the mirror\'s mean',
      g.N !== g.L && g.dyeLen === cells && g.velLen === cells && g.finite && agree(g.gDye, g.lDye, 0.01) && agree(g.gVel, g.lVel, 0.02) && agree(g.gSigned, g.lSigned, 0.02)
        && Math.hypot(g.gAt[0] - g.lAt[0], g.gAt[1] - g.lAt[1]) < 0.5 / g.N && Math.abs(g.gAt[0] - g.gAt[1]) > 2 / g.N,
      `N ${g.N} against the mirror's L ${g.L}; ${g.dyeLen / 4} and ${g.velLen / 4} cells read (want ${cells / 4}); dye mean ${g.gDye.map((v) => v.toFixed(4)).join('/')} against ${g.lDye.map((v) => v.toFixed(4)).join('/')}, |flow| ${g.gVel.map((v) => v.toExponential(2)).join('/')} against ${g.lVel.map((v) => v.toExponential(2)).join('/')}, signed ${g.gSigned.map((v) => v.toExponential(2)).join('/')} against ${g.lSigned.map((v) => v.toExponential(2)).join('/')}; the dye at (${g.gAt.map((v) => v.toFixed(4))}) against (${g.lAt.map((v) => v.toFixed(4))})`);
    check('38w-26: an optional field not on the plate reads zeros at the solver\'s grid, and once laid reads the field from the GPU, as the mirror does',
      g.blankLen === cells && g.blankMost === 0 && g.liveSp.len === cells && g.liveSp.l > 1e-4 && Math.abs(g.liveSp.g / g.liveSp.l - 1) < 0.02,
      `${g.blankLen / 4} cells (want ${cells / 4}), largest ${g.blankMost}; laid, glycerine's mean ${g.liveSp.g.toFixed(5)} against the mirror's ${g.liveSp.l.toFixed(5)}`);
  }
  check('a share read after the first makes no buffer', r.madeAfter === 0, `${r.madeAfter} made`);

  /*
    The reads the frame carries (PLAN 46n). Once a frame has drawn a
    solver (\`armRide\`), its readback is only asked for by \`readbackAsync\`
    and encoded by the frame, in the stage's own encoder before the picture
    (\`frameRider\`), collected after the frame's submit; the flash guard's
    probe rides the same encoder after the picture. Played here as the
    stage plays it, an encoder labelled 'frame' handed to each rider and
    submitted by hand, with the queue's submits counted:
      - asked, the readback submits nothing and reserves nothing; carried,
        the frame's encoder copies it, it lands, it is taken, and the mirror
        is the field read straight out;
      - asked and not carried (no frame drawn), the next ask reads in a
        submit of its own, as before 46n, and that read lands too;
      - after \`forgetReadbacks\` (a render's start) a read goes at once in a
        submit of its own, with no frame between to carry it;
      - the probe carried by the frame makes no submit of its own and reads
        the luminance the probe's own measure reads of the same picture.
    Controls: the reads counted are there to count (the fallback's submit is
    seen), and the picture the probe reads is lit.
  */
  const ride = await page.evaluate(async () => {
    const p = { thinGap: 1 };
    const s = lab.solver();
    const d = s.device, q = d.queue;
    const settle = async () => { await q.onSubmittedWorkDone(); await new Promise((res) => setTimeout(res, 16)); };
    let subs = 0;
    const submit = q.submit.bind(q);
    q.submit = (b) => { subs++; return submit(b); };
    const off = async () => {
      let most = 0;
      for (const [view, which] of [[s.rbDyeView, 'dye'], [s.rbVelView, 'vel']]) {
        const f = await s.readField(which);
        for (let i = 0; i < f.length; i++) most = Math.max(most, Math.abs(f[i] - view[i]));
      }
      return most;
    };
    /*
      A mirror equal to the field says nothing if both are dark, or if the
      mirror is the read before this one and the field has not moved: so each
      read also says how bright the dye it read is and how far the mirror
      moved from the copy taken just before it was asked.
    */
    const peak = () => { let m = 0; const v = s.rbDyeView; for (let i = 0; i < v.length; i++) m = Math.max(m, Math.abs(v[i])); return m; };
    const moved = (was) => { let m = 0; const v = s.rbDyeView; for (let i = 0; i < v.length; i++) m = Math.max(m, Math.abs(v[i] - was[i])); return m; };
    try {
      for (let k = 0; k < 4; k++) { s.readbackAsync(); await settle(); }
      s.armRide();
      lab.dye(0.3, 0.6, 0.1, [0.2, 1.1, 0.4], 3);
      lab.flush();
      await lab.step(1, p);
      await settle();
      let n0 = subs;
      const issued0 = s.rbDyeIssued;
      const was0 = Float32Array.from(s.rbDyeView);
      s.readbackAsync();
      const ask = { subs: subs - n0, issued: s.rbDyeIssued - issued0 };
      const enc = d.createCommandEncoder({ label: 'frame' });
      s.frameRider.before(enc);
      submit([enc.finish()]);
      s.frameRider.submitted();
      const carried = s.rbDyeIssued - issued0;
      await settle();
      const fresh = s.readbackAsync();
      const carriedOff = await off();
      const carriedLit = peak(), carriedMoved = moved(was0);

      s.armRide();
      await lab.step(1, p);
      await settle();
      s.readbackAsync();
      const was1 = Float32Array.from(s.rbDyeView);
      n0 = subs;
      s.readbackAsync();
      const fallback = subs - n0;
      await settle();
      const fallbackFresh = s.readbackAsync();
      const fallbackOff = await off();
      const fallbackMoved = moved(was1);

      s.armRide();
      lab.forgetReadbacks();
      await lab.step(1, p);
      await settle();
      n0 = subs;
      s.readbackAsync();
      const forgot = subs - n0;
      await settle();
      const forgotFresh = s.readbackAsync();

      const tex = d.createTexture({ size: [64, 48], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
      /*
        Each frame paints its own colour, so the reading carried must be the
        last frame's picture, painted before the probe in the same encoder,
        not an earlier frame's or the texture as it was before the paint.
      */
      const tints = [0.15, 0.3, 0.5, 0.65, 0.8];
      const tinted = (e, t) => { const pass = e.beginRenderPass({ colorAttachments: [{ view: tex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: t, g: t * 0.56, b: t * 0.25, a: 1 } }] }); pass.end(); };
      const probe = lab.probe(d);
      const measured = async (t) => { const e0 = d.createCommandEncoder(); tinted(e0, t); submit([e0.finish()]); return probe.measureNow(tex); };
      const first = await measured(tints[0]);
      const want = await measured(tints[tints.length - 1]);
      const e1 = d.createCommandEncoder(); tinted(e1, 0); submit([e1.finish()]); await settle();
      n0 = subs;
      for (let k = 0; k < 5; k++) {
        const e = d.createCommandEncoder({ label: 'frame' });
        tinted(e, tints[k]);
        probe.arm(0, 1);
        probe.after(e, tex);
        submit([e.finish()]);
        probe.submitted();
        await settle();
      }
      const probeSubs = subs - n0;
      // The next frame's collect, unarmed: the ring hands a frame's reading back on the frame after it.
      probe.submitted();
      const got = probe.luminance;
      probe.dispose();
      tex.destroy();
      return { ask, carried, fresh, carriedOff, carriedLit, carriedMoved, fallback, fallbackFresh, fallbackOff, fallbackMoved, forgot, forgotFresh, first, want, got, probeSubs };
    } finally { q.submit = submit; }
  });
  check('46n: asked once a frame has drawn the solver, the readback submits nothing and reserves nothing; carried by the frame\'s encoder it lands, and the mirror is the field',
    ride.ask.subs === 0 && ride.ask.issued === 0 && ride.carried === 1 && ride.fresh && ride.carriedOff === 0 && ride.carriedLit > 0.05 && ride.carriedMoved > 0,
    `${ride.ask.subs} submits and ${ride.ask.issued} slots on the ask; ${ride.carried} copied by the frame, taken ${ride.fresh}, the mirror off by ${ride.carriedOff} (dye up to ${ride.carriedLit.toFixed(3)}, moved ${ride.carriedMoved.toExponential(2)} from the read before)`);
  check('46n: asked and not carried, the next ask reads in a submit of its own, and it lands (the counting sees a submit)',
    ride.fallback === 1 && ride.fallbackFresh && ride.fallbackOff === 0 && ride.fallbackMoved > 0,
    `${ride.fallback} submit, taken ${ride.fallbackFresh}, off by ${ride.fallbackOff}, moved ${ride.fallbackMoved.toExponential(2)} from the read before`);
  check('46n: after forgetReadbacks (a render\'s start) a read goes at once in a submit of its own, and lands',
    ride.forgot === 1 && ride.forgotFresh, `${ride.forgot} submit, taken ${ride.forgotFresh}`);
  check('46n: the flash guard\'s probe carried by the frame makes no submit of its own and reads what its own measure reads of the last frame\'s picture, each frame painting its own (lit)',
    ride.probeSubs === 0 && typeof ride.got === 'number' && ride.want > 0.1 && Math.abs(ride.want - ride.first) > 0.05 && Math.abs(ride.got - ride.want) < 1e-6,
    `${ride.probeSubs} submits; carried ${ride.got}, its own of the last frame ${ride.want} (of the first ${ride.first})`);

  // H2c-6, H2c-7 and H2c-9, owed until each ships (framereads-owed.mjs).
  await owedLines(page, check);
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
