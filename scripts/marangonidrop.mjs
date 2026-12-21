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
 * flux T = (h₀ dt / 2μ dx²) H² ΔΠ + (ρ g h₀³ dt / 3μ dx²) H³ ΔH, the dye (a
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
  const run = (depth, times) => page.evaluate(async ([N, STEP, R0, depth, times]) => {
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
    lab.solver().pourOilSpread(0.5, 0.5, R0);
    const reads = [];
    let t = 0;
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
    return { dye0, reads };
  }, [N, STEP, R0, depth, times]);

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
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
