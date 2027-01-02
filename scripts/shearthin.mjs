/**
 * A liquid that thins the faster it is sheared (PLAN 53-17).
 *
 * WHAT WAS WRONG. Every liquid on the plate was Newtonian: its thickness was one
 * number whatever it was doing, so a push twice as hard moved it twice as
 * fast and no more. Paints, polymer inks and most of what a light-show
 * artist pours are not like that. Their long molecules lie down along the
 * flow once it is fast enough, and the liquid thins: Carreau's law,
 *
 *   mu(rate) = mu_inf + (mu_0 - mu_inf) * (1 + (lambda * rate)^2)^((n - 1) / 2),
 *
 * a Newtonian plateau below the rate 1 / lambda and a power law above it,
 * down to a floor where the solvent alone is left. In a thin gap that
 * changes the fingers themselves: where a finger's tip runs fast the liquid
 * ahead of it thins, so the tip runs faster still, and the finger narrows
 * and sheds side branches (Kondic, Shelley and Palffy-Muhoray, PRL 80, 1998;
 * Lindner, Bonn and Meunier, Phys. Fluids 12, 2000).
 *
 * WHAT IS BUILT. The thin gap's drag in each cell (hsPrep, src/gpu/wgsl/
 * thinGap.ts) is the liquid's viscosity over the gap squared. The Shear
 * Thinning dial (0 to 1, off by default) sets Carreau's index n = 1 - 0.9 *
 * dial; each cell reads its wall shear rate, 6 U / h for the gap's parabola,
 * from the velocity the step started with (lagged a step), eases a stored
 * share "taken off the viscosity" toward Carreau's value over
 * SHEAR_SETTLE_S, and multiplies the carrier's drag by what is left. The
 * law, its constants and why each is what it is: src/lib/rheology.ts; the
 * kernel's lines: src/gpu/wgsl/thinShear.ts.
 *
 * WHAT THIS MEASURES, on the lab's 128-cell plate with a pool of heavy
 * colour falling down an upright plate under its weight and a drip (the
 * pool and the pushes are thick.mjs's and forces.mjs's):
 *
 *  1. Dial 0 is the plate with no thinning in it. A second lab is built
 *     from sources whose thinning step is cut out of hsPrep (a build
 *     plugin, as beadround.mjs's), and the fields after thirty steps at
 *     dial 0 in the shipped lab are that lab's, bit for bit, at three
 *     pushes; the stored share is 0 in every cell. So no look moved. The
 *     first version compared dial 0 with the parameter left out, which the
 *     solver reads as the same number: a stray factor outside the dial's
 *     branch would have passed it. Both labs draw on the CPU rasteriser
 *     (two programs on one GPU may round the same sum differently), the
 *     two bundles' text must differ and only the shipped one may name the
 *     step's values, and the same fields at half dial must differ.
 *  2. Each cell follows Carreau's law. Three steps in (the pool gathering
 *     speed, the share well behind) and again twenty steps in (the share
 *     near its value), the stored share, the velocity and the gap are
 *     read; one more step is taken; every cell's new share must be the old
 *     one eased toward 1 - carreau(6 U / h, n, floor) by
 *     1 - exp(-step / 0.05 s), with U in metres a second from the dish's
 *     size. The law and its numbers are written out here, not read from
 *     the library the kernel is built from, and the library's are held
 *     equal to them. This is the line that says the stored share is the
 *     law and not something shaped like it: a wrong time constant, a wrong
 *     index, a wrong unit or a share that is not eased each reads many
 *     times the bar (the detail prints what three of those would read).
 *  3. The drag is what the share says. Line 2 reads the number the kernel
 *     stores, not what it does with it; a kernel that stored the right
 *     share and scaled the drag by something else passed the first version
 *     of this check (the drag's exponent multiplied by 0.7 left every line
 *     green). So the mobility hsPrep hands the pressure solve is read back
 *     (FluidCover.readGapMobility) after the same step taken twice from
 *     the same plate, once at the dial and once at 0, and in every cell
 *     thinned by over 5% the drag's ratio must be 1 - share, to one part
 *     in ten thousand.
 *  4. The Newtonian plateau. Glycerine under the same push moves a thousand
 *     times slower than the default liquid, well under the knee, and so at
 *     full dial it must move as the Newtonian liquid does. A bare power
 *     law, which is what "thinner when faster" looks like if the plateau is
 *     left off, has no such floor: it is infinitely thick at rest.
 *  5. It thins under a push, and more under a harder one. In the default
 *     liquid the pool falls faster at half dial and faster again at full,
 *     and the gain is larger under the harder push than the gentle one.
 *     That is what "the faster it is sheared" means, and its control is
 *     run beside it: a Newtonian liquid that is simply thinner (Thickness
 *     0.3) also falls faster, but by no more under the harder push. No
 *     gain passes the floor the solvent sets (the clear liquid over water:
 *     22 times here).
 *  6. The lagged update holds. Reading this step's viscosity from last
 *     step's speed is an explicit iteration, and one that can flip between
 *     thick-and-slow and thin-and-fast on alternate steps. At full dial
 *     under the hardest push, forty single steps: every value finite, the
 *     fastest cell bounded, and neither the pool's speed nor any cell's
 *     stored share alternating up and down step after step (counted cell
 *     by cell, since half the cells flipping one way and half the other
 *     would leave the pool's mean still). This shows the update that
 *     ships is calm; it does not show how much of that the easing buys.
 *  7. The carry's passes are counted. A thinner liquid flows faster, so the
 *     carry takes more passes to stay under its Courant bar. With the dial
 *     at 0 the count is the no-thinning lab's; at full dial under the
 *     hardest push it is more than that and bounded. No look in
 *     src/presets*.ts sets the dial and its default is 0, so every look's
 *     count is today's.
 *
 * WHAT IT CANNOT SEE. A finger's width and its side branches need a bigger
 * plate and a longer run than a software adapter can give in a check; that
 * reading, the frame's cost on Metal and a before-and-after film for the
 * owner's eyes are filed in docs/plan/needs/53-17-shear-thinning-metal.md.
 * The pool here does change shape as it thins (it spreads across the push
 * and splits into two lobes sooner), which the detail of line 5 prints as a
 * number without holding it to a bar.
 *
 * No canvas, so it runs on any adapter that computes: a Mac's Metal in CI, a
 * Linux box's software WebGPU anywhere else (PW_WEBGPU=1).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f = (x, d = 3) => Number(x).toFixed(d);

/*
  The control for line 1: the same lab built from sources whose thinning step
  is taken out of hsPrep. Everything of thinShear.ts's step goes; a phony
  read of the stored share and one of the law's uniform are left in its place
  so the kernel still uses both bindings and the bind group the solver builds
  still fits. If the filter or
  the heading matched nothing this would be the plain lab again, and two
  plain labs agree about anything, so line 1 also reads the two bundles'
  text: the plain one holds the step's own names and the control none.
*/
const STEP_HEAD = 'export const SHEAR_THIN_STEP = /* wgsl */ `';
const NO_THINNING = {
  name: 'no-thinning',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]thinShear\.ts$/ }, (at) => {
      const src = readFileSync(at.path, 'utf8');
      const found = src.split(STEP_HEAD).length - 1;
      if (found !== 1) throw new Error(`shearthin: found ${found} of 1 "${STEP_HEAD}" in wgsl/thinShear.ts`);
      return { contents: `${src.slice(0, src.indexOf(STEP_HEAD))}${STEP_HEAD}\n  _ = shearTaken[0]; _ = shearLaw.x;\`;\n`, loader: 'ts' };
    });
  },
};

const gpuErrors = [];
const listen = (page) => page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });

/*
  The pool every line uses, put on the page once so the plain lab and the
  control run the same text: a disc of heavy colour in the middle of an
  upright plate, the plate's mean density taken off so only the pool's own
  weight pulls (thick.mjs's pool). The gap's spring is off so the gap stays
  the flat 0.03 the lab makes it, and the shear rate is the speed's alone.
*/
const install = (page) => page.evaluate(() => {
  const N = 128, STEPS = 30;
  const start = async () => {
    await lab.create(N, N); lab.dyeDisc(0.5, 0.5, 0.08, [1, 0, 0], 1); lab.flush();
    const d0 = await lab.field('dye'); let mean = 0;
    for (let k = 0; k < N * N; k++) mean += d0[k * 4 + 3];
    return mean / (N * N);
  };
  const over = (mean, th, drip, dial) => ({ thinGap: 1, gapThickness: th, gapSpring: 0, drip, plateUpright: 1, meanDensity: mean, shearThinning: dial });
  /* The pool's colour-weighted velocity along the push, the fastest cell,
     and the pool's spread across the push over its spread along it. */
  const read = async () => {
    const v = await lab.field('vel'), d = await lab.field('dye');
    let w = 0, vy = 0, vmax = 0, mx = 0, my = 0, bad = 0;
    for (let k = 0; k < N * N; k++) {
      const a = d[k * 4 + 3], sp = Math.hypot(v[k * 4], v[k * 4 + 1]);
      if (!Number.isFinite(sp) || !Number.isFinite(a)) { bad++; continue; }
      w += a; vy += a * v[k * 4 + 1]; vmax = Math.max(vmax, sp); mx += a * (k % N); my += a * Math.floor(k / N);
    }
    mx /= w; my /= w; let sxx = 0, syy = 0;
    for (let k = 0; k < N * N; k++) { const a = d[k * 4 + 3]; if (!Number.isFinite(a)) continue; sxx += a * ((k % N) - mx) ** 2; syy += a * (Math.floor(k / N) - my) ** 2; }
    return { vy: vy / w, vmax, wide: Math.sqrt(sxx / syy), bad, v, d };
  };
  /* Two fields' bits as two 32-bit sums of different kinds (FNV-1a and a
     rotating add), so two labs' fields are compared bit for bit without
     carrying a hundred thousand floats out of each page. lab.field hands
     back a plain array of the plate's 32-bit floats, so they are packed
     again first (exact: each was a 32-bit float). The count of values
     summed leads the result and line 1 holds it to the plate's size: the
     first draft of this read the bits of an array that has none, summed
     nothing, and so found every pair of fields "the same". Its teeth (the
     half-dial fields must differ) are what caught that. */
  const bits = (f) => {
    const u = new Uint32Array(Float32Array.from(f).buffer); let h = 0x811c9dc5, g = 0;
    for (let k = 0; k < u.length; k++) { h = Math.imul(h ^ u[k], 0x01000193); g = (((g << 5) | (g >>> 27)) + u[k]) | 0; }
    return `${u.length}:${(h >>> 0).toString(16)}-${(g >>> 0).toString(16)}`;
  };
  const passes = async () => (await lab.carry())?.n ?? -1;
  window.pool = { N, STEPS, start, over, read, bits, passes };
});

/** Thirty steps at dial 0 under three pushes: the fields' bits, the pool's fall, the carry's passes, the stored share. */
const newtonian = (page) => page.evaluate(async () => {
  const { STEPS, start, over, read, bits, passes } = window.pool, runs = [];
  for (const drip of [0.05, 0.5, 2]) {
    const mean = await start(); await lab.step(STEPS, over(mean, 0.45, drip, 0));
    const x = await read(); const t = await lab.solver().readShearTaken(); let tmax = 0;
    for (let k = 0; k < t.data.length; k++) tmax = Math.max(tmax, Math.abs(t.data[k]));
    runs.push({ drip, vel: bits(x.v), dye: bits(x.d), vy: x.vy, vmax: x.vmax, wide: x.wide, n: await passes(), tmax, cells: t.data.length });
  }
  return { drew: lab.adapter(), runs };
});

const who = (d) => d ? `${d.vendor} ${d.architecture}`.trim() : 'no adapter';
const cpu = (d) => d?.architecture === 'swiftshader';

const main = await openLab();
const { page, close } = main;
listen(page);
let controlJs = '', control = null, plain = null;
try {
  await install(page);
  const base = await newtonian(page);
  /*
    Bit for bit is a claim about one compiler: a GPU's may fuse the same
    arithmetic differently in two programs whose text is the same where it
    matters (lab.mjs, `software`), so the two labs line 1 compares both draw
    on the CPU rasteriser. Off a Mac that is the lab every line already runs
    in; on a Mac's Metal a second plain lab is opened for the compare alone.
  */
  plain = base;
  if (!cpu(base.drew)) {
    const soft = await openLab({ software: true });
    try { listen(soft.page); await install(soft.page); plain = await newtonian(soft.page); } finally { await soft.close(); }
  }
  const ctl = await openLab({ software: true, plugins: [NO_THINNING], tag: 'no-thinning' });
  try { listen(ctl.page); controlJs = ctl.js; await install(ctl.page); control = await newtonian(ctl.page); } finally { await ctl.close(); }

  const r = await page.evaluate(async (base) => {
    const { N, STEPS, start, over, read, bits, passes } = window.pool, out = {};
    const S = lab.shear;

    // 5. The dial's gain at two pushes, and a thinner Newtonian liquid's.
    out.gain = [];
    for (const drip of [0.05, 0.5]) for (const dial of [0.5, 1]) {
      const mean = await start(); await lab.step(STEPS, over(mean, 0.45, drip, dial));
      const x = await read(); const b = base.find((s) => s.drip === drip);
      out.gain.push({ drip, dial, vy: x.vy, ratio: x.vy / b.vy, wide: x.wide, wide0: b.wide, n: await passes(), differs: bits(x.v) !== b.vel && bits(x.d) !== b.dye });
    }
    /* The control for "more under a harder push": a liquid that is simply
       thinner (Thickness 0.3 against 0.45, the dial at 0) also falls
       faster, but by no more under the harder push than the gentle one. */
    out.thinner = [];
    for (const drip of [0.05, 0.5]) {
      const mean = await start(); await lab.step(STEPS, over(mean, 0.3, drip, 0));
      const x = await read(); out.thinner.push({ drip, ratio: x.vy / base.find((s) => s.drip === drip).vy });
    }

    // 2 and 3. Each cell against Carreau's law, and the drag it then applied.
    /* Early (the pool still gathering speed, so the stored share is well
       behind Carreau's value and the easing is what is being read) and
       settled (the share near its value, so the law's own shape is).
       The law is written out here with its numbers as numbers (6 for the
       parabola's wall rate, 0.1 s for the liquid's time, 0.05 s for the
       easing, 0.9 of the dial for the index), not read from the library
       the kernel is built from: a constant changed there must be changed
       here too, by hand, and named. */
    const law = (rate, n, floor) => floor + (1 - floor) * (1 + (0.1 * rate) ** 2) ** ((n - 1) / 2);
    out.lib = { wall: S.SHEAR_WALL, time: S.SHEAR_TIME_S, settle: S.SHEAR_SETTLE_S, index: S.carreauIndex(0.5), off: Math.abs(S.carreau(40, 0.55, 0.045) - law(40, 0.55, 0.045)) };
    out.cell = [];
    for (const AT of [3, 20]) {
      const DIAL = 0.5, TH = 0.45;
      let mean = await start(); const o = over(mean, TH, 0.5, DIAL);
      await lab.step(AT, o);
      const before = await lab.solver().readShearTaken(); const v = await lab.field('vel'); const sq = await lab.squeeze();
      await lab.step(1, o);
      const after = await lab.solver().readShearTaken(); const thinned = await lab.solver().readGapMobility();
      const dish = lab.solver().dishMetres, disp = lab.stepDisplacement(N), secs = lab.stepSeconds;
      const floor = 1e-6 / lab.thinGapViscosity(TH), n = 1 - 0.9 * DIAL;
      const k = 1 - Math.exp(-secs / 0.05);
      /* The prediction, and three wrong kernels the bar must turn away: the
         share set outright instead of eased, the liquid's time ten times
         longer, and the gap's own height left out of the rate (the rate in
         field units, which is what a missed GAP_METRES would give). */
      const errs = { law: 0, unEased: 0, slowTime: 0, noGap: 0 }; let sum = 0, big = 0, top = 0, gmin = 1e9, gmax = 0;
      for (let c = 0; c < N * N; c++) {
        const U = Math.hypot(v[c * 4], v[c * 4 + 1]) * dish * disp / secs; const g = Math.max(sq.gap[c], 0.004);
        gmin = Math.min(gmin, g); gmax = Math.max(gmax, g);
        const rate = 6 * U / (g * S.GAP_FIELD_METRES);
        const b = before.data[c], a = after.data[c];
        const want = 1 - law(rate, n, floor);
        const e = Math.abs(b + (want - b) * k - a); errs.law = Math.max(errs.law, e); sum += e;
        errs.unEased = Math.max(errs.unEased, Math.abs(want - a));
        errs.slowTime = Math.max(errs.slowTime, Math.abs(b + (1 - law(rate * 10, n, floor) - b) * k - a));
        errs.noGap = Math.max(errs.noGap, Math.abs(b + (1 - law(rate * g, n, floor) - b) * k - a));
        if (a > 0.05) big++; top = Math.max(top, a);
      }
      /* The drag itself. The same run again, its last step taken with the
         dial at 0: that step skips the thinning and leaves the stored share
         where it was, so the two runs' last steps start from the same plate
         and differ in the Carreau factor alone. hsPrep's mobility is
         1 / (1 + drag) in this pool (flat gap, no air, no hand), so
         (1 / m - 1) at the dial over (1 / m - 1) at 0 is the factor the
         kernel really multiplied the drag by, and it must be what is left
         of the stored share: 1 - share, the pool being all carrier. The
         detail prints what a drag scaled by the share to the power 0.7
         would read, the mistake the first version of this check let by. */
      mean = await start(); await lab.step(AT, over(mean, TH, 0.5, DIAL)); await lab.step(1, over(mean, TH, 0.5, 0));
      const kept = await lab.solver().readShearTaken(); const whole = await lab.solver().readGapMobility();
      const drag = { worst: 0, cells: 0, least: 1, wrongPower: 0, moved: 0, m0: 0 };
      for (let c = 0; c < N * N; c++) {
        if (kept.data[c] !== before.data[c]) drag.moved++;
        const m1 = thinned.data[c], m0 = whole.data[c], t = after.data[c];
        if (!(t > 0.05) || !(m0 > 0) || !(m1 > 0)) continue;
        const got = (1 / m1 - 1) / (1 / m0 - 1);
        drag.worst = Math.max(drag.worst, Math.abs(got - (1 - t))); drag.cells++; drag.least = Math.min(drag.least, got); drag.m0 = m0;
        drag.wrongPower = Math.max(drag.wrongPower, Math.abs((1 - t) ** 0.7 - (1 - t)));
      }
      out.cell.push({ at: AT, errs, mean: sum / (N * N), big, top, gmin, gmax, n, k, floor, cells: N * N, drag });
    }

    // 4. Glycerine: under the knee, so Newtonian at any dial.
    {
      out.plateau = [];
      for (const dial of [0, 1]) {
        const mean = await start(); await lab.step(STEPS, over(mean, 1, 2, dial));
        const x = await read(); const t = await lab.solver().readShearTaken(); let top = 0;
        for (let k = 0; k < t.data.length; k++) top = Math.max(top, t.data[k]);
        out.plateau.push({ dial, vy: x.vy, top });
      }
    }

    // 6 and 7. Full dial, hardest push, forty single steps.
    {
      const mean = await start(); const o = over(mean, 0.45, 2, 1);
      const seq = [], shares = []; let nmax = 0, bad = 0, vmax = 0, tbad = 0;
      for (let i = 0; i < 40; i++) {
        await lab.step(1, o); const x = await read(); bad += x.bad; vmax = Math.max(vmax, x.vmax);
        nmax = Math.max(nmax, await passes()); seq.push(x.vy);
        if (i >= 19) shares.push((await lab.solver().readShearTaken()).data);
      }
      const t = shares[shares.length - 1];
      for (let k = 0; k < t.length; k++) if (!(t[k] >= 0 && t[k] <= 1)) tbad++;
      /* A flip between two states on alternate steps makes every step's
         change the opposite sign of the one before, and as large. The
         pool's mean could hide that (half the cells up while half go
         down), so it is counted cell by cell over the last twenty steps:
         of the changes in a cell's stored share that are large enough to
         be a change at all, how many reverse the one before by more than
         a hundredth of the viscosity, and the largest such reversal. The
         pool's own speed is weighed the same way, as it was. */
      let moves = 0, flips = 0, worst = 0;
      for (let c = 0; c < N * N; c++) for (let i = 2; i < shares.length; i++) {
        const a = shares[i - 1][c] - shares[i - 2][c], b = shares[i][c] - shares[i - 1][c];
        if (Math.abs(a) > 1e-4 || Math.abs(b) > 1e-4) moves++;
        if (a * b < 0) { const back = Math.min(Math.abs(a), Math.abs(b)); if (back > 0.01) flips++; worst = Math.max(worst, back); }
      }
      let turns = 0, swing = 0; const tail = seq.slice(-21);
      for (let i = 2; i < tail.length; i++) {
        const a = tail[i - 1] - tail[i - 2], b = tail[i] - tail[i - 1];
        if (a * b < 0) { turns++; swing += Math.min(Math.abs(a), Math.abs(b)); }
      }
      const speed = Math.abs(tail.reduce((s, x) => s + x, 0) / tail.length);
      out.hold = { bad, tbad, vmax, nmax, turns, of: tail.length - 2, swing: swing / (tail.length - 2) / speed, speed, first: seq[0], last: seq[seq.length - 1], moves, flips, worst };
    }
    return out;
  }, base.runs);

  // 1
  const same = base.runs;
  const thinNames = (js) => js.match(/shearWant|shearNow/g)?.length ?? 0;
  const pairs = plain.runs.map((x, i) => ({ drip: x.drip, vel: x.vel === control.runs[i].vel, dye: x.dye === control.runs[i].dye, n: x.n === control.runs[i].n }));
  const WORDS = `${128 * 128 * 4}:`;
  const summed = [...plain.runs, ...control.runs].every((x) => x.vel.startsWith(WORDS) && x.dye.startsWith(WORDS));
  const apart = new Set(plain.runs.flatMap((x) => [x.vel, x.dye])).size;
  const halfDiffers = r.gain.find((x) => x.drip === 0.5 && x.dial === 0.5).differs;
  check('dial 0 is the plate with the thinning taken out of the kernel, bit for bit, at three pushes, and nothing is stored',
    pairs.length === 3 && pairs.every((x) => x.vel && x.dye && x.n) && summed && apart === 6 && cpu(plain.drew) && cpu(control.drew)
      && main.js !== controlJs && thinNames(main.js) > 0 && thinNames(controlJs) === 0
      && same.every((x) => x.tmax === 0 && Math.abs(x.vy) > 0.05) && plain.runs.every((x) => x.tmax === 0) && halfDiffers,
    `velocity and colour after thirty steps, the shipped kernel against a lab built without the thinning step: ${pairs.map((x) => `drip ${x.drip} ${x.vel && x.dye ? 'the same bits' : 'DIFFERENT'}`).join(', ')} (${summed ? `${128 * 128 * 4} values summed in each field` : 'NOT every value summed'}, the six fields of the three pushes giving ${apart} different sums; pool falling at ${same.map((x) => f(Math.abs(x.vy))).join(', ')}; both on ${who(plain.drew)} and ${who(control.drew)}; the shipped bundle names the step's values ${thinNames(main.js)} times, the control ${thinNames(controlJs)}); stored share at most ${Math.max(...same.map((x) => x.tmax))} over ${same[0].cells} cells; the same fields at half dial ${halfDiffers ? 'differ' : 'DO NOT differ'}`);

  // 2
  const [early, c] = r.cell;
  const BAR = 0.02;
  check('each cell\'s thinning is Carreau\'s law at its wall shear rate, eased one step',
    r.cell.every((x) => x.errs.law < BAR && x.big >= 1000 && x.top > 0.2 && x.errs.slowTime > 5 * BAR && x.errs.noGap > 5 * BAR)
      && early.errs.unEased > 5 * BAR
      && r.lib.wall === 6 && r.lib.time === 0.1 && r.lib.settle === 0.05 && Math.abs(r.lib.index - 0.55) < 1e-12 && r.lib.off < 1e-12,
    `worst cell off by ${r.cell.map((x) => `${f(x.errs.law, 4)} at step ${x.at + 1}`).join(' and ')} of the share taken (bar ${BAR}; mean ${r.cell.map((x) => x.mean.toExponential(1)).join(', ')}) over ${c.cells} cells, ${r.cell.map((x) => x.big).join(' and ')} of them thinned by over 5% and the most by ${r.cell.map((x) => `${f(x.top * 100, 0)}%`).join(' and ')}; index ${f(c.n, 2)}, eased ${f(c.k)} a step, floor ${f(c.floor)}, gap ${f(c.gmin)} to ${f(c.gmax)}; the law written out here (6 U / h, 0.1 s, 0.05 s) and the library's agree to ${r.lib.off.toExponential(0)}. Wrong kernels would read: not eased ${r.cell.map((x) => f(x.errs.unEased)).join(' and ')}, the liquid's time ten times longer ${r.cell.map((x) => f(x.errs.slowTime)).join(' and ')}, the gap left out of the rate ${r.cell.map((x) => f(x.errs.noGap)).join(' and ')}`);

  // 3
  const DRAG_BAR = 1e-4;
  check('the drag the pressure solve was given is the Newtonian drag times what is left of the stored share',
    r.cell.every((x) => x.drag.worst < DRAG_BAR && x.drag.cells >= 1000 && x.drag.moved === 0 && x.drag.least < 0.8 && x.drag.wrongPower > 100 * DRAG_BAR),
    `(1 / mobility - 1) at half dial over the same step's at dial 0, against 1 - share: worst cell off by ${r.cell.map((x) => `${x.drag.worst.toExponential(1)} at step ${x.at + 1}`).join(' and ')} (bar ${DRAG_BAR}) over ${r.cell.map((x) => x.drag.cells).join(' and ')} cells thinned by over 5%, the drag cut to as little as ${r.cell.map((x) => f(x.drag.least, 2)).join(' and ')} of the Newtonian (mobility ${f(c.drag.m0)} there); the step at dial 0 moved ${r.cell.map((x) => x.drag.moved).join(' and ')} stored shares. A drag scaled by the share to the power 0.7 would read ${r.cell.map((x) => f(x.drag.wrongPower)).join(' and ')}`);

  // 4
  const [p0, p1] = r.plateau;
  const pr = p1.vy / p0.vy;
  check('glycerine, sheared under the knee, moves as a Newtonian liquid at full dial',
    Math.abs(pr - 1) < 0.03 && Math.abs(p0.vy) > 0.005 && p1.top < 0.05 && p1.top > 0,
    `the pool falls at ${f(Math.abs(p0.vy), 5)} Newtonian and ${f(Math.abs(p1.vy), 5)} at full dial, ${f(pr, 4)} times (bar within 3%); the most any cell thinned ${f(p1.top * 100, 2)}%, so the law ran and found the plateau`);

  // 5
  const g = (drip, dial) => r.gain.find((x) => x.drip === drip && x.dial === dial);
  const cap = 1 / c.floor;
  const hard05 = g(0.5, 0.5), hard1 = g(0.5, 1), soft05 = g(0.05, 0.5), soft1 = g(0.05, 1);
  const [thinSoft, thinHard] = r.thinner;
  check('the pool falls faster as the dial rises, and gains more under the harder push, as a thinner Newtonian liquid does not',
    hard05.ratio > 1.3 && hard1.ratio > hard05.ratio * 1.3 && soft05.ratio > 1.1 && soft1.ratio > soft05.ratio
      && hard05.ratio > soft05.ratio * 1.1 && hard1.ratio > soft1.ratio * 1.1
      && thinSoft.ratio > 1.5 && thinHard.ratio > 1.5 && thinHard.ratio < thinSoft.ratio * 1.03
      && hard1.ratio < cap && hard1.ratio < 8,
    `drip 0.5: ${f(hard05.ratio, 2)} times the Newtonian fall at half dial and ${f(hard1.ratio, 2)} at full; drip 0.05: ${f(soft05.ratio, 2)} and ${f(soft1.ratio, 2)}, so the harder push gains ${f(hard05.ratio / soft05.ratio, 2)} and ${f(hard1.ratio / soft1.ratio, 2)} times as much (bar 1.1); a Newtonian liquid of Thickness 0.3 gains ${f(thinSoft.ratio, 2)} under the gentle push and ${f(thinHard.ratio, 2)} under the hard one, ${f(thinHard.ratio / thinSoft.ratio, 2)} times (bar under 1.03); the solvent's floor allows ${f(cap, 1)}; the pool's width across the push over its length along it goes ${f(hard05.wide0, 2)}, ${f(hard05.wide, 2)}, ${f(hard1.wide, 2)} at dial 0, 0.5, 1`);

  // 6
  const h = r.hold;
  const hardest = same.find((x) => x.drip === 2);
  check('lagged a step and eased, full dial under the hardest push holds for forty steps, no cell flipping',
    h.bad === 0 && h.tbad === 0 && h.vmax < 8 && h.vmax > 1 && h.swing < 0.05
      && h.moves > 10000 && h.flips < 0.01 * h.moves && h.worst < 0.2,
    `no value not finite, every stored share in 0..1, fastest cell ${f(h.vmax, 2)} (bar 8; the Newtonian pool's after thirty steps is ${f(hardest.vmax, 2)}), the pool's fall ${f(Math.abs(h.first))} at step 1 and ${f(Math.abs(h.last))} at step 40; over the last twenty steps ${h.flips} of ${h.moves} changes in a cell's stored share reverse the one before by over 0.01 (${f(100 * h.flips / h.moves, 3)}%, bar 1%), the largest reversal ${f(h.worst)} (bar 0.2), and ${h.turns} of ${h.of} changes in the pool's speed reverse, by ${f(h.swing * 100, 2)}% of it (bar 5%)`);

  // 7. Windblown (presetsPaint.ts, that look's own file) has thinned under its brush since 21q; every other look is as it was.
  const presets = readdirSync(new URL('../src/', import.meta.url)).filter((n) => /^presets.*\.ts$/.test(n));
  const setters = presets.filter((n) => /shearThinning/.test(readFileSync(new URL(`../src/${n}`, import.meta.url), 'utf8')));
  const off = (readFileSync(new URL('../src/types.ts', import.meta.url), 'utf8').match(/^\s*shearThinning: (\S+?),/m) ?? [])[1];
  check('the carry\'s passes are counted: the kernel\'s own at dial 0, more as the liquid thins, and no look but Windblown sets the dial',
    same.every((x) => x.n >= 1) && pairs.every((x) => x.n) && h.nmax > hardest.n && h.nmax <= 12
      && presets.length >= 5 && setters.join() === 'presetsPaint.ts' && off === '0',
    `passes at dial 0: ${same.map((x) => `${x.n} at drip ${x.drip}`).join(', ')} (without the thinning step: ${control.runs.map((x) => x.n).join(', ')}); at half and full dial under drip 0.5: ${hard05.n} and ${hard1.n}; at full dial under drip 2: up to ${h.nmax} (more than dial 0's ${hardest.n}, bar 12); ${presets.length} preset files read, ${setters.join() || 'none'} set shearThinning; the default in src/types.ts is ${off}`);

  check('no GPU pass failed validation (a kernel that never ran would read as a Newtonian plate)', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));
} catch (e) {
  check('the lab ran', false, e.message.slice(0, 300));
}
await close();
const failed = checks.filter((c) => !c.ok);
console.log(failed.length ? `\n${failed.length} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
