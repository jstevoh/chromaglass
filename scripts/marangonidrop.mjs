#!/usr/bin/env node
/**
 * A drop on a thin layer: Marangoni spreading (PLAN 47g).
 *
 * What a real dish does. A drop of surfactant (or a low-tension liquid) put on
 * a thin layer of water pulls the surface outward from under it, because the
 * clean water around it has the higher tension. On deep water that pull only
 * slides the surface; on a layer a fraction of a millimetre deep the pull
 * drags the whole layer with it (the layer is thin enough that viscosity ties
 * its body to its surface), so the water is carried away from the drop and
 * piles up just ahead of the spreading front. Behind the front the layer is
 * thinned, sometimes nearly to the dish; ahead of it stands a raised rim that
 * moves out with the front. That is the picture in Jensen & Grotberg (J. Fluid
 * Mech. 240, 1992) and Gaver & Grotberg (1990): a thinned centre, a travelling
 * rim (a "shock" in the layer), and a front whose radius grows as t^(1/4) for a
 * fixed amount of surfactant on a layer of fixed depth. Gravity pulls the rim
 * back down once the film is spent, so the layer levels again.
 *
 * What the solver does (src/gpu/wgsl/fluid/layer.ts, src/gpu/fluid/layer.ts):
 * the layer's thickness H = h / h₀ is moved face by face by the lubrication
 * flux T = (h₀ dt / 2μ dx²) H² ΔΠ + (ρ g h₀³ dt / 3μ dx²) H³ ΔP, where
 * P = H − (σ / ρ g dx²) ∇²H is the layer's pressure head (its weight and its
 * surface's curvature, PLAN 47g-2) solved for the end of the step; the dye (a
 * column amount) goes with the water that carries it, and the film with the
 * surface, which moves at 3/2 the layer's mean speed.
 *
 *   c1. control   With Pool Depth 0 the layer is never made (readLayer is
 *                 null) and no hole opens at the drop (the centre keeps 95%
 *                 of its dye; RM-D's fixed-depth spread still runs there).
 *   c2. kept      Water and dye are conserved within 1e-5 (float rounding
 *                 is about 1e-8), and water did move: Σ|H − 1| / N² at
 *                 least 0.01 (0.051 measured), so the rim is water moved
 *                 from the centre, not water made, and a still layer fails.
 *   1.  thinned   The layer thins behind the front (H below 0.9) and a rim
 *                 stands ahead of it (H above 1.03), the thinnest ring inside
 *                 the rim and the rim at least two cells past the pour's
 *                 edge (a film that stayed put piles its rim at 0.047). The
 *                 thinnest ring is where the film's edge was, not the very
 *                 centre: under a full film Π is flat and pulls nothing, so
 *                 the water leaves first from where Π falls (measured
 *                 2026-12-21: centre H 0.79, ring 0.12 at 8 s).
 *   2.  carried   The colour goes with the water, ring by ring out past the
 *                 rim: each ring's dye over what was laid there is its H
 *                 within 0.05 (dye is a column amount on a uniformly dyed
 *                 layer), so the drop opens a pale hole and darkens a ring.
 *   3.  spreads   The rim moves out at every read, with an exponent
 *                 d ln r / d ln t between 0.1 and 0.4 over the last doubling
 *                 (a quarter for the similarity solution; the pour's own
 *                 radius r₀ holds it off that early on, so a band), and at
 *                 8 s stands at its measured 0.182 within two cells: a drag
 *                 at half strength reaches 0.149 and fails.
 *   4.  depth     A deeper layer spreads farther in the same time. With a
 *                 fixed amount of film the similarity solution has
 *                 r⁴ ∝ h₀ t, so twice the depth doubles r⁴ − r₀⁴; measured
 *                 2.48, and 2.31 with gravity's levelling cut, so most of the
 *                 excess is the rim not yet self-similar at 3 to 4 pour
 *                 radii and the rest the deeper rim's slump (gravity's
 *                 flux grows as h₀³). Bar 2 to 2.8.
 *  5.  app pour  The app's own bottles start it (PLAN 47g-9): milk and
 *                glycerine held for a second at Amount 0.1 through
 *                sim/pourLay.ts, as the sim's onDeposit pours them on an
 *                open dish (a stream every step). Milk thins the
 *                layer and runs a rim out past the pour, glycerine (a third
 *                of milk's spreading pressure) stands nearer, and at Pool
 *                Depth 0 no film is laid and no layer is made. Before
 *                47g-9 the open dish laid no film and readLayer stayed
 *                null.
 *  6.  levels    The layer levels at the rate its weight and its surface
 *                tension set together (PLAN 47g-2). A ripple one part in
 *                fifty high, laid with no film on the plate, has a known
 *                answer: the step is implicit, so a ripple of grid
 *                eigenvalue λ = 4 sin²(π / wavelength) keeps
 *                1 / (1 + kG λ (1 + ℓ² λ)) of its height each step, with
 *                kG = ρ g h₀³ dt / 3μ dx² and ℓ² = σ / ρ g dx² (3.0 cells²
 *                at 128: the capillary length, 2.7 mm, is 1.7 cells). At
 *                eight cells' wavelength the curvature term is 1.76 times
 *                the weight's, at thirty-two it is a ninth of it, so the two
 *                wavelengths weigh the two terms apart. Bar: every step's
 *                kept share within 2% of that answer at 1 mm and at 0.3 mm.
 *                Before 47g-2 the layer had no curvature term (and its
 *                gravity, explicit, had its face conductance capped at
 *                0.06 a sub-step): an
 *                eight-cell ripple kept 0.452 of its height a step at 1 mm
 *                where the answer is 0.316 (43% off), and 0.979 at 0.3 mm
 *                where it is 0.945. The thirty-two-cell ripple is the
 *                weight's own line (0.9457 against 0.9510 by weight alone):
 *                it holds the gravity term while the eight-cell ones hold
 *                the curvature's.
 *  7.  moves     The layer goes with the plate across a regrid (PLAN
 *                47g-3). Two crossed ripples at 1 mm, sixteen cells one way
 *                and sixty-four the other, are moved from 128 to 192 and
 *                back. The known answers: the new grid's H is the old one's
 *                area mean, cell by cell (worked here on the CPU with the
 *                overlap weights written out), so the water's volume does
 *                not move; and the carried layer goes on levelling at the
 *                new grid's own rate, the same formula as line 6 with 192's
 *                kG and ℓ² (0.7692 a step for the sixteen-cell ripple).
 *                Bars: 1e-5 on the area mean and on the mean H both ways,
 *                2% on the rate, the carried ripple at least a quarter of
 *                what was laid, and a regrid with nothing handed over
 *                leaves no layer. Before 47g-3 a move started the new grid
 *                at rest: this line read "the new grid has no layer".
 *
 *   npm run marangonidrop
 *
 * The lab alone (scripts/lab.mjs): SwiftShader, 128², the old plate (the lab's
 * BASE), a step of 1/20 s so eight seconds of plate time are 160 steps.
 */
import { openLab } from './lab.mjs';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const N = 128;
const STEP = 0.05;
const R0 = 0.04;
const TIMES = [1, 2, 4, 8];
const RIM_AT_8 = 0.182;
const MOVED_FLOOR = 0.01;

const { page, close } = await openLab();
try {
  /* A fresh plate dyed evenly, a drop at the centre, then step to each of
     TIMES and read the layer's radial profile, its sum, the dye's sum and the
     dye at the centre. Profiles are averaged in one-cell rings in the page so
     only a few hundred numbers come back. */
  const run = (depth, times, how = null) => page.evaluate(async ([N, STEP, R0, depth, times, how]) => {
    await lab.create(N, N);
    lab.dyeDisc(0.5, 0.5, 1, [1, 1, 1], 1);
    lab.flush();
    await lab.step(1, { magnetSeconds: STEP, layerDepth: depth });
    const dyeAt = async () => {
      const d = await lab.solver().readField('dye', 'gpu');
      const n = Math.round(Math.sqrt(d.length / 4));
      let sum = 0, centre = 0, cn = 0;
      const bins = new Float64Array(n), counts = new Float64Array(n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = d[(j * n + i) * 4 + 3];
        sum += a;
        const dx = i + 0.5 - n / 2, dy = j + 0.5 - n / 2;
        if (dx * dx + dy * dy <= 4) { centre += a; cn++; }
        const b = Math.floor(Math.sqrt(dx * dx + dy * dy));
        if (b < n) { bins[b] += a; counts[b]++; }
      }
      return { sum, centre: centre / cn, prof: Array.from(bins, (s, k) => (counts[k] ? s / counts[k] : 0)) };
    };
    const dye0 = await dyeAt();
    /* A held bottle, as the app pours one (sim/tools.ts layBottle): its
       dose every step for `how.steps` steps, each with the step's seconds,
       so pourShare takes the pour as stream over the pool's column. */
    let t = 0;
    if (how) {
      for (let k = 0; k < how.steps; k++) {
        lab.pourBottle(0.5, 0.5, R0, how.amount, how.bottle, depth, STEP);
        await lab.step(1, { magnetSeconds: STEP, layerDepth: depth });
      }
      t = how.steps * STEP;
    } else lab.solver().pourOilSpread(0.5, 0.5, R0);
    const film = lab.solver().pourFilmSeconds();
    const reads = [];
    for (const target of times) {
      const steps = Math.round((target - t) / STEP);
      await lab.step(steps, { magnetSeconds: STEP, layerDepth: depth });
      t += steps * STEP;
      const layer = await lab.solver().readLayer();
      const dye = await dyeAt();
      if (!layer) { reads.push({ t, layer: null, dye }); continue; }
      const { n, data } = layer;
      const bins = new Float64Array(n), counts = new Float64Array(n);
      let sumH = 0, moved = 0, hc = 0, hn = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const h = data[j * n + i];
        sumH += h;
        moved += Math.abs(h - 1);
        const dx = i + 0.5 - n / 2, dy = j + 0.5 - n / 2;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r <= 2) { hc += h; hn++; }
        const b = Math.floor(r);
        if (b < n) { bins[b] += h; counts[b]++; }
      }
      const prof = Array.from(bins, (s, k) => (counts[k] ? s / counts[k] : 1));
      reads.push({ t, n, meanH: sumH / (n * n), moved: moved / (n * n), hCentre: hc / hn, prof, dye });
    }
    return { dye0, film, reads };
  }, [N, STEP, R0, depth, times, how]);

  /* The rim: the radial profile's peak inside the plate's inscribed circle,
     with a parabola through the peak bin and its neighbours for a sub-cell
     radius, in plate units. */
  const rim = (read) => {
    const p = read.prof, lim = Math.floor(read.n / 2) - 2;
    let k = 1;
    for (let i = 1; i < lim; i++) if (p[i] > p[k]) k = i;
    const a = p[k - 1], b = p[k], c = p[k + 1];
    const den = a - 2 * b + c;
    const off = den < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den)) : 0;
    return { r: (k + 0.5 + off) / read.n, peak: b };
  };
  /* The thinnest ring: the profile's minimum and the radius it sits at. */
  const thin = (read) => {
    const p = read.prof, lim = Math.floor(read.n / 2) - 2;
    let k = 0;
    for (let i = 1; i < lim; i++) if (p[i] < p[k]) k = i;
    return { r: (k + 0.5) / read.n, h: p[k] };
  };

  /* The control. readLayer null says the layer's kernels never ran; the
     centre's dye says no hole opens without them. The dye's sum alone would
     say nothing (any transport that conserves dye keeps it), and RM-D's
     fixed-depth spread still moves dye at depth 0, so the bar is on the
     centre, where the layer's drag opens its hole. */
  const off = await run(0, [2]);
  const offCentre = off.reads[0].dye.centre / off.dye0.centre;
  check('c1. Pool Depth 0: no layer is made and no hole opens at the drop',
    off.reads[0].layer === null && offCentre >= 0.95,
    `readLayer ${off.reads[0].layer === null ? 'null' : 'made'}; centre dye ×${offCentre.toFixed(3)} of what was laid (bar ≥ 0.95)`);

  /* Conservation. The face fluxes are antisymmetric, so the sum holds by
     construction to float rounding (about 1e-8 measured); the bar is 1e-5,
     a thousand times that and well under the water that moves, and the
     second bar says water did move: Σ|H − 1| / N² is the share of the
     plate's water out of place, which a still layer would leave at 0. */
  const on = await run(0.3, TIMES);
  const last = on.reads[on.reads.length - 1];
  const worstH = Math.max(...on.reads.map((r) => Math.abs(r.meanH - 1)));
  const worstDye = Math.max(...on.reads.map((r) => Math.abs(r.dye.sum / on.dye0.sum - 1)));
  check('c2. the layer\'s water and the plate\'s dye are conserved while it spreads',
    on.reads.every((r) => r.prof) && worstH <= 1e-5 && worstDye <= 1e-5 && last.moved >= MOVED_FLOOR,
    `mean H off 1 by at most ${worstH.toExponential(2)}; dye off what was laid by at most ${worstDye.toExponential(2)} (bars 1e-5); water out of place Σ|H − 1|/N² ${last.moved.toFixed(4)} at ${last.t} s (bar ≥ ${MOVED_FLOOR})`);

  /* Thinned and raised, and in the right order: the thinnest ring inside
     the rim, and the rim at least two cells beyond the pour's own edge. A
     film that sat still over the layer would thin it at the pour's edge and
     pile a rim just outside it (r 0.047 measured with the film's carry cut),
     so the radii are bars, not only the heights. */
  const rims = on.reads.map(rim);
  const thins = on.reads.map(thin);
  const edge = R0 + 2 / N;
  check('1. the layer thins behind the front and a rim stands ahead of it (0.3 mm layer)',
    on.reads.every((_, i) => thins[i].h < 0.9 && rims[i].peak > 1.03 && thins[i].r < rims[i].r && rims[i].r >= edge),
    on.reads.map((r, i) => `t ${r.t.toFixed(0)} s: min H ${thins[i].h.toFixed(3)} at r ${thins[i].r.toFixed(3)}, rim H ${rims[i].peak.toFixed(3)} at r ${rims[i].r.toFixed(3)}`).join('; ') + ` (bars min < 0.9 inside the rim, rim > 1.03 at r ≥ ${edge.toFixed(3)})`);

  /* The colour goes with the water ring by ring, out to a few cells past the
     rim: on an evenly dyed layer the dye is a column amount, so its share of
     what was laid is the layer's H, in the pale hole and in the dark rim. */
  const rimBin = Math.floor(rims[rims.length - 1].r * last.n);
  let worstRing = 0, worstAt = 0;
  for (let k = 0; k <= rimBin + 4; k++) {
    const d = last.dye.prof[k] / on.dye0.prof[k], e = Math.abs(d - last.prof[k]);
    if (e > worstRing) { worstRing = e; worstAt = k; }
  }
  const ratio = last.dye.centre / on.dye0.centre;
  check('2. the colour goes with the water: the dye thins and piles where the layer does',
    ratio < 0.9 && worstRing <= 0.05,
    `centre dye ×${ratio.toFixed(3)}, H ${last.hCentre.toFixed(3)}; ring by ring to r ${((rimBin + 4.5) / last.n).toFixed(3)}, |dye share − H| at most ${worstRing.toFixed(3)} at r ${((worstAt + 0.5) / last.n).toFixed(3)} (bars centre < 0.9, every ring ≤ 0.05)`);

  /* The rate as well as the law. The exponent alone passes a half-strength
     drag (the rim at 8 s 0.149 with the Marangoni mobility halved, against
     0.182), so the rim at 8 s is pinned to its reading within two cells. */
  const a = rims[rims.length - 2], b = rims[rims.length - 1];
  const tA = on.reads[on.reads.length - 2].t, tB = last.t;
  const expo = Math.log(b.r / a.r) / Math.log(tB / tA);
  check('3. the rim moves out, as about t^(1/4) over the last doubling, at the measured rate',
    rims.every((r, i) => i === 0 || r.r > rims[i - 1].r) && expo >= 0.1 && expo <= 0.4 && Math.abs(b.r - RIM_AT_8) <= 2 / N,
    `rim r ${rims.map((r) => r.r.toFixed(3)).join(' → ')} at ${on.reads.map((r) => r.t.toFixed(0)).join(', ')} s; d ln r / d ln t ${expo.toFixed(3)} from ${tA} to ${tB} s (bar 0.1–0.4; similarity 0.25); at ${tB} s ${b.r.toFixed(3)} (bar ${RIM_AT_8} ± ${(2 / N).toFixed(3)})`);

  const shallow = await run(0.15, [4]);
  const rS = rim(shallow.reads[0]).r;
  const rD = rims[TIMES.indexOf(4)].r;
  const grow = (rD ** 4 - R0 ** 4) / (rS ** 4 - R0 ** 4);
  check('4. a deeper layer spreads farther in the same time',
    rD > rS && grow >= 2 && grow <= 2.8,
    `rim at 4 s: ${rS.toFixed(3)} on 0.15 mm, ${rD.toFixed(3)} on 0.3 mm; r⁴ − r₀⁴ ×${grow.toFixed(2)} (bar 2–2.8; 2 in the similarity solution)`);

  /* The app's own pour (PLAN 47g-9). Every line above starts the layer with
     the check's own pourOilSpread; the app's bottles reach the solver
     through sim/pourLay.ts, which until 47g-9 laid a pour's surfactant film
     only on a thin gap, so on an open dish milk did nothing to the pool.
     Each bottle is held for a second at Amount 0.1, a thin stream, every
     step with the step's seconds, as sim/tools.ts layBottle pours it: so the take is the stream over the pool's column and Pool
     Depth's millimetres reach the film's coverage. Milk's spreading
     pressure against water is 0.027 N/m (σ 45 mN/m), glycerine's 0.009
     (σ 63), so milk's rim must run out past the pour and glycerine's stand
     nearer it. At Pool Depth 0 the pour lays no film at all (its clock
     reads 0, so RM-D's old spread is not started either), no layer is made
     and the centre keeps its dye. The stream is thin because this line is
     about the film a pour starts and not about the liquid it brings: at the
     Dropper's own Amount 1 a second of milk is twice the pool under it, so
     once a pour adds its liquid (PLAN 47g-17, `npm run pourheap`) the drop
     stands as a heap over the hole, and the highest ring is the heap's and
     not the rim's. At 0.1 the bars below hold with and without that. */
  const HELD = { amount: 0.1, steps: Math.round(1 / STEP) };
  const milk = await run(0.3, [8], { bottle: 'milk', ...HELD });
  const gly = await run(0.3, [8], { bottle: 'glycerine', ...HELD });
  const dry = await run(0, [2], { bottle: 'milk', ...HELD });
  const made = (x) => !!x.reads[0].prof;
  const rM = made(milk) ? rim(milk.reads[0]) : null, tM = made(milk) ? thin(milk.reads[0]) : null;
  const rG = made(gly) ? rim(gly.reads[0]) : null;
  const dryCentre = dry.reads[0].dye.centre / dry.dye0.centre;
  const dryOk = dry.film === 0 && dry.reads[0].layer === null && dryCentre >= 0.95;
  const dryText = `Pool Depth 0: film ${dry.film.toFixed(1)} s, readLayer ${dry.reads[0].layer === null ? 'null' : 'made'}, centre dye ×${dryCentre.toFixed(3)}`;
  check('5. the app\'s own held pour starts the drop on an open dish: milk spreads, glycerine less, none at Pool Depth 0',
    !!rM && !!rG && tM.h < 0.9 && rM.peak > 1.03 && rM.r >= edge && rG.r < rM.r && dryOk,
    (rM && rG
      ? `milk at 8 s: min H ${tM.h.toFixed(3)}, rim H ${rM.peak.toFixed(3)} at r ${rM.r.toFixed(3)}; glycerine rim at r ${rG.r.toFixed(3)} (H ${rG.peak.toFixed(3)})`
      : `readLayer after milk ${made(milk) ? 'made' : 'null'}, after glycerine ${made(gly) ? 'made' : 'null'}: the app's pour laid no film on the open dish`)
      + `; ${dryText} (bars min < 0.9, rim > 1.03 at r ≥ ${edge.toFixed(3)}, glycerine's rim inside milk's; at 0 no film, no layer, centre ≥ 0.95)`);

  /* Levelling against its known answer (PLAN 47g-2). No film, no dye: only
     the layer's own weight and surface tension act on a ripple H = 1 + a
     cos(2π x / wavelength), which the grid's closed walls carry exactly (a
     whole number of waves across, cell centres at half steps, so the slope
     at each wall is zero). The numbers the answer is made from are written
     here and not read from the solver, so a wrong constant there fails:
     water's density and tension, g, the lab plate's 200 mm across N cells,
     and the layer's viscosity floor of 0.05 Pa·s (src/gpu/fluid/layer.ts:
     the pool's own thinGapViscosity is under it at the lab's gap). The
     ripple is read back by its own Fourier sum, so harmonics the H³
     conductance makes (second order in a) are not counted as height; what
     is left of H − 1 after the ripple is taken out is printed, and must
     stay under a tenth of the ripple laid. */
  const AMP = 0.02, LEVEL_STEPS = 4;
  const level = (depth, cells) => page.evaluate(async ([N, STEP, depth, cells, AMP, steps]) => {
    await lab.create(N, N);
    const wave = (i) => Math.cos((2 * Math.PI * (i + 0.5)) / cells);
    const laid = new Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) laid[j * N + i] = 1 + AMP * wave(i);
    lab.setLayer(laid, depth);
    const amps = [AMP];
    let drift = 0, rest = 0;
    for (let s = 0; s < steps; s++) {
      await lab.step(1, { magnetSeconds: STEP, layerDepth: depth });
      const layer = await lab.solver().readLayer();
      if (!layer) return null;
      let a = 0, sum = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = layer.data[j * N + i]; a += (h - 1) * wave(i); sum += h; }
      a *= 2 / (N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) rest = Math.max(rest, Math.abs(layer.data[j * N + i] - 1 - a * wave(i)));
      drift = Math.max(drift, Math.abs(sum / (N * N) - 1));
      amps.push(a);
    }
    return { amps, drift, rest };
  }, [N, STEP, depth, cells, AMP, LEVEL_STEPS]);
  const DX = 0.2 / N;
  const kept = (depthMm, cells) => {
    const kG = (1000 * 9.81 * (depthMm / 1000) ** 3 * STEP) / (3 * 0.05 * DX * DX);
    const l2 = 0.072 / (1000 * 9.81 * DX * DX);
    const lam = 4 * Math.sin(Math.PI / cells) ** 2;
    return { all: 1 / (1 + kG * lam * (1 + l2 * lam)), weight: 1 / (1 + kG * lam) };
  };
  const levels = [];
  for (const [depth, cells] of [[1, 8], [1, 32], [0.3, 8]]) {
    const got = await level(depth, cells);
    const want = kept(depth, cells);
    const shares = got ? got.amps.slice(1).map((a, i) => a / got.amps[i]) : [];
    const off = shares.length ? Math.max(...shares.map((s) => Math.abs(s / want.all - 1))) : Infinity;
    levels.push({ depth, cells, want, shares, off, drift: got ? got.drift : Infinity, rest: got ? got.rest : Infinity });
  }
  check('6. a ripple levels at the rate its weight and its surface tension set together',
    levels.every((l) => l.off <= 0.02 && l.drift <= 1e-5 && l.rest <= 0.1 * AMP),
    levels.map((l) => `${l.depth} mm, ${l.cells} cells: kept a step ${l.shares.map((s) => s.toFixed(4)).join(', ')} (answer ${l.want.all.toFixed(4)}; by weight alone ${l.want.weight.toFixed(4)}), off ≤ ${(l.off * 100).toFixed(2)}%, mean H off 1 by ≤ ${l.drift.toExponential(1)}, off the ripple ≤ ${l.rest.toExponential(1)}`).join('; ')
      + ` (bars 2%, 1e-5, ${(0.1 * AMP).toExponential(0)})`);

  /* 7. The layer goes with the plate across a regrid (PLAN 47g-3). The lab's
     regrid is the app's move: the old solver hands over, a new one at the
     other size takes it. The layer laid is two ripples, sixteen cells long
     across and sixty-four down, so a carry that turned or mirrored the plate
     would read wrong, and it is stepped twice first so what moves is a layer
     the solver has worked on. Three known answers. (a) Straight after the
     move, before any step, every new cell is the area mean of the old cells
     under it: worked out here from the old readback with the overlap
     weights written out, 128 to 192 (each new cell two thirds of an old one,
     so most straddle two) and back down. (b) The water's volume, mean H,
     is the same on both grids. (c) The carried layer goes on levelling at
     the new grid's own rate: the across ripple is twenty-four cells long at
     192, and line 6's formula with that grid's kG and ℓ² says what share
     it keeps a step. (d) What the steps after the move cannot tell, because
     every step is handed the depth again: straight after the move, before
     any step, the depth the plate is handed is the old solver's millimetre
     and the settle clock reads the old solver's remainder to the bit (a
     clock that has run two steps down from its 120 s, so neither a fresh
     layer's 120 nor an unset 0 passes for it). The control is the move with
     nothing handed over, which must leave no layer, so (a) cannot pass on a
     layer the new solver made for itself. */
  const MOVE_TO = 192, ACROSS = 16, DOWN = 64;
  const moved = await page.evaluate(async ([N, M, STEP, AMP, ACROSS, DOWN]) => {
    const pattern = (n, i, j) => 1 + AMP * Math.cos((2 * Math.PI * (i + 0.5) * N) / (ACROSS * n)) + 0.5 * AMP * Math.cos((2 * Math.PI * (j + 0.5) * N) / (DOWN * n));
    /* The area mean, in units of 1 / (from × to) of the plate: old cell x spans
       [x·to, (x+1)·to), new cell i spans [i·from, (i+1)·from). */
    const area = (data, from, to) => {
      const out = new Float64Array(to * to);
      const span = (i) => { const a = i * from, b = a + from, list = []; for (let x = Math.floor(a / to); x * to < b; x++) list.push([x, Math.min(b, (x + 1) * to) - Math.max(a, x * to)]); return list; };
      const spans = Array.from({ length: to }, (_, i) => span(i));
      for (let j = 0; j < to; j++) for (let i = 0; i < to; i++) {
        let sum = 0;
        for (const [y, wy] of spans[j]) for (const [x, wx] of spans[i]) sum += wx * wy * data[y * from + x];
        out[j * to + i] = sum / (from * from);
      }
      return out;
    };
    const mean = (d) => { let s = 0; for (let k = 0; k < d.length; k++) s += d[k]; return s / d.length; };
    const worst = (got, want) => { let w = 0; for (let k = 0; k < want.length; k++) w = Math.max(w, Math.abs(got[k] - want[k])); return w; };
    const ripple = (d, n) => { let a = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a += (d[j * n + i] - 1) * Math.cos((2 * Math.PI * (i + 0.5) * N) / (ACROSS * n)); return (2 * a) / (n * n); };
    const lay = async () => {
      await lab.create(N, N);
      const laid = new Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) laid[j * N + i] = pattern(N, i, j);
      lab.setLayer(laid, 1);
      await lab.step(2, { magnetSeconds: STEP, layerDepth: 1 });
      return (await lab.solver().readLayer()).data;
    };
    await lay();
    await lab.regrid(M, false);
    const bare = await lab.solver().readLayer();
    const before = await lay();
    const clock = lab.solver().layerSettle;
    const up = await lab.regrid(M);
    const depth = lab.solver().fields.layerMetres, clockAt = lab.solver().layerSettle;
    const at = await lab.solver().readLayer();
    if (!at) return { taken: up.taken, bare: !!bare, layer: false };
    const amps = [ripple(at.data, M)];
    for (let s = 0; s < 3; s++) {
      await lab.step(1, { magnetSeconds: STEP, layerDepth: 1 });
      amps.push(ripple((await lab.solver().readLayer()).data, M));
    }
    const fine = (await lab.solver().readLayer()).data;
    await lab.regrid(N);
    const back = await lab.solver().readLayer();
    /* Pool Depth turned to 0 while the layer is still settling: the plate is
       handed no layer on that step, and a move after it carries none. */
    await lay();
    await lab.step(1, { magnetSeconds: STEP, layerDepth: 0 });
    const offDepth = lab.solver().fields.layerMetres;
    await lab.regrid(M);
    const off = await lab.solver().readLayer();
    return {
      taken: up.taken, bare: !!bare, layer: true, n: at.n,
      up: worst(at.data, area(before, N, M)), upMean: Math.abs(mean(at.data) - mean(before)),
      swing: worst(at.data, new Float32Array(M * M).fill(1)),
      amps, depth, clock, clockAt, offDepth, off: !!off,
      down: back ? worst(back.data, area(fine, M, N)) : Infinity, downMean: back ? Math.abs(mean(back.data) - mean(fine)) : Infinity,
    };
  }, [N, MOVE_TO, STEP, AMP, ACROSS, DOWN]);
  const DXM = 0.2 / MOVE_TO;
  const kGm = (1000 * 9.81 * 1e-9 * STEP) / (3 * 0.05 * DXM * DXM);
  const l2m = 0.072 / (1000 * 9.81 * DXM * DXM);
  const lamM = 4 * Math.sin((Math.PI * N) / (ACROSS * MOVE_TO)) ** 2;
  const wantM = 1 / (1 + kGm * lamM * (1 + l2m * lamM));
  const sharesM = moved.layer ? moved.amps.slice(1).map((a, i) => a / moved.amps[i]) : [];
  const offM = sharesM.length ? Math.max(...sharesM.map((s) => Math.abs(s / wantM - 1))) : Infinity;
  check('7. the layer goes with the plate across a regrid, and goes on levelling at the new grid\'s rate',
    moved.taken && !moved.bare && moved.layer && moved.n === MOVE_TO && moved.swing >= 0.25 * AMP
      && moved.up <= 1e-5 && moved.upMean <= 1e-5 && moved.down <= 1e-5 && moved.downMean <= 1e-5 && offM <= 0.02
      && Math.abs(moved.depth - 0.001) <= 1e-9 && moved.clock > 0 && moved.clock < 120 && moved.clockAt === moved.clock
      && moved.offDepth === 0 && !moved.off,
    !moved.layer
      ? `${N} to ${MOVE_TO}: the new grid has no layer (taken ${moved.taken}; with nothing handed over ${moved.bare ? 'a layer' : 'none'})`
      : `${N} to ${MOVE_TO}: off the old layer's area mean by ≤ ${moved.up.toExponential(1)}, mean H moved ${moved.upMean.toExponential(1)}, the carried layer stands ≤ ${moved.swing.toFixed(4)} off rest;`
        + ` then kept a step ${sharesM.map((s) => s.toFixed(4)).join(', ')} (answer at ${MOVE_TO} ${wantM.toFixed(4)}), off ≤ ${(offM * 100).toFixed(2)}%;`
        + ` ${MOVE_TO} back to ${N}: off by ≤ ${moved.down.toExponential(1)}, mean H moved ${moved.downMean.toExponential(1)};`
        + ` the plate is handed ${(moved.depth * 1000).toFixed(3)} mm before any step and the settle clock reads ${Number(moved.clockAt).toFixed(2)} s (the old solver's ${Number(moved.clock).toFixed(2)});`
        + ` with nothing handed over ${moved.bare ? 'a layer' : 'no layer'}; with Pool Depth turned to 0 the plate is handed ${(moved.offDepth * 1000).toFixed(3)} mm and a move carries ${moved.off ? 'a layer' : 'no layer'} (bars 1e-5, 2%)`);
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
