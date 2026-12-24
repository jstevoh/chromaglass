#!/usr/bin/env node
/**
 * A drop of soap sends its front out at a real Marangoni speed (PLAN 38c-1).
 *
 *   npm run soapfront -- --owed=front,slows,carry (as checks.json runs it until then)
 *
 * The phenomenon. Soap on clean water lowers the surface tension where it
 * sits, by some 35 mN/m at a full monolayer, and the clean surface around it
 * pulls: the surface itself runs outward, dragging the water under it, and
 * the soap rides out on that flow. A drop of dish soap on a dish of water
 * sends its front out at 0.1 to 0.3 m/s; the front slows as it spreads,
 * because the same tension drop is spread over a wider ring. Jensen (1995,
 * J. Fluid Mech. 293) writes the radius as a power of time: r ∝ t^(3/8)
 * for a fixed amount of soap on a deep layer, r ∝ t^(3/4) for a source that
 * keeps feeding it. Either way the front covers tens of millimetres in the
 * first half second, and its speed falls with time.
 *
 * What main does today, measured 2026-12-21 on SwiftShader (scripts/lab.mjs):
 * a burst of soap 20 laid as a disc of radius 0.025 of the plate (5 mm) at
 * 128² and 60 Hz has its front (below) at 6.3 mm at 0.1 s and 0.2 s, 7.8 at
 * 0.4 s, 9.4 at 0.8, 10.9 at 1.6 and 12.5 mm at 3.2 s: about 2 mm a second,
 * a hundred times under a real drop, and the same at 256² and at 30 Hz with
 * the soap kept to the last digit. That is the shortcut src/gpu/fluid/soap.ts
 * names: K is SOAP_SPREAD, 1.04e-4 m²/s, where h·Δσ/μ is about 0.07 on a
 * 2 mm gap, and the surface speed is capped at SOAP_FRONT, 15 mm/s, because
 * the spread is stepped explicitly and the real numbers would want hundreds
 * of substeps a frame. The way to the real speed (the plan item's words) is
 * an implicit self-spread, or the similarity solution laid ahead of the
 * explicit one, then the dye's carry on that flow.
 *
 * The front. The soap's surface cover θ = min(soap, 1) (the mix field's
 * channel 1) averaged over 64 rings about the plate's middle, out to half
 * the plate's width; the front is the outer edge of the outermost ring whose
 * mean θ is 0.05 or more, in millimetres of the 0.2 m plate. A ring's mean
 * rather than one cell, so a single stray cell of soap carried out by a
 * swirl does not move it; 0.05 rather than any trace, so the explicit
 * spread's own thin tail (a few thousandths) is not counted as the front.
 *
 * The lines:
 *
 *   F1. the reader's known answer: a splat of soap 1 lands as a dome,
 *       θ = 1 − d² (src/gpu/wgsl/fluid/splats.ts mixSplat), so laid with
 *       radius 0.15 (30 mm) and not stepped its 0.05 edge is at
 *       30·√0.95 = 29.2 mm, and at 58.5 mm for radius 0.3: each read within
 *       a ring (1.6 mm). Without it a reader that always printed a plausible
 *       radius would pass the owed lines.
 *   F2. the soap is kept: its total over the plate after 0.4 s is within 2%
 *       of what was laid (38c's line, held through the faster front).
 *   F3. the front is the same on two grids and at two step lengths (the soap
 *       read back on the solver's own N², so the 256² run is read at 256²): at 0.2
 *       and 0.4 s the front at 256² and at 30 Hz is within 15% (or one
 *       ring, 1.6 mm, whichever is larger) of 128² at 60 Hz. Green today
 *       and must stay green: a faster front that only one grid has is the
 *       grid's doing, not the soap's.
 *   F4. with Soap Bursts at 0 (surfactantFlow 0) and no bottle poured (so
 *       no pull at all, 38c-2) the front moves under 2 mm in 0.4 s: what
 *       moves it is the Marangoni pull, not a blur.
 *   F5. front (owed, 38c-1): the front reaches 40 mm or more by 0.4 s, is
 *       not past 80 mm at 0.1 s (no jump straight across the plate), and
 *       moves at 0.05 to 0.6 m/s between 0.1 and 0.2 s.
 *   F6. slows (owed, 38c-1): the front's speed between 0.2 and 0.4 s over
 *       its speed between 0.1 and 0.2 s is 0.45 to 0.9, the first speed
 *       above zero. Jensen's 3/8 law reads 0.65 and his 3/4 law 0.84; a
 *       front at a constant speed (a cap reached) reads 1.0 and fails.
 *
 *   F7  [carry] The front carries the water (38c-1): a ring of dye laid
 *       at 14–16 mm (lab.addDye) has its density-weighted mean radius moved
 *       out at least 5 mm by 0.4 s with Soap Bursts at 1, and under 1 mm
 *       with them at 0. A front that spreads only the soap's own field, not
 *       the water under it, passes F5 and F6 and fails here (main: the ring
 *       sits at 15.1 mm both ways).
 *
 * Owed lines print as owed while what they ask for is measured absent in
 * main's own way: the front under 15 mm at 0.4 s, where today it is 7.8.
 * Any other way of failing is red. The PR that builds the real front takes
 * the ids out of --owed in scripts/checks.json. It also moves line 4 of
 * `npm run soap` (its burst's second moment against the explicit cap's
 * 4·D_cap·t), which is written on the shortcut this line replaces.
 */
import { openLab } from './lab.mjs';

const IDS = ['front', 'slows', 'carry'];
const PLATE_MM = 200;
const RINGS = 64, COVER = 0.05;
const SOAP = 20, R_DROP = 0.025;
const TIMES = [0.1, 0.2, 0.4];
const KNOWN = [0.15, 0.3];
const KEPT = 0.02, SAME = 0.15, RING_MM = (0.5 / RINGS) * PLATE_MM, STILL_MM = 2;
const REACH_MM = 40, JUMP_MM = 80, V_LO = 0.05, V_HI = 0.6, SLOW_LO = 0.45, SLOW_HI = 0.9;
const ABSENT_MM = 15;
const RING_IN = 0.07, RING_OUT = 0.08, CARRY_MM = 5, CARRY_STILL_MM = 1;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = { front: false, slows: false, carry: false };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};
const f1 = (x) => x.toFixed(1);

const { page, close } = await openLab();
try {
  // The front in mm and the soap's mean over the plate, read on the solver's own N² ('gpu'), not
  // downsampled to the plate's 128², so F3's 256² run is really read at 256².
  const read = () => page.evaluate(async ([rings, cover, plateMm]) => {
    const m = await lab.solver().readField('mix', 'gpu'); const L = Math.round(Math.sqrt(m.length / 4));
    const sum = new Float64Array(rings), cnt = new Float64Array(rings); let tot = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const g = m[(i + j * L) * 4 + 1]; tot += g;
      const r = Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5); const b = Math.floor((r / 0.5) * rings);
      if (b < rings) { sum[b] += Math.min(g, 1); cnt[b]++; }
    }
    let f = 0; for (let b = 0; b < rings; b++) if (cnt[b] && sum[b] / cnt[b] >= cover) f = ((b + 1) / rings) * 0.5;
    return { mm: f * plateMm, tot: tot / (L * L), L };
  }, [RINGS, COVER, PLATE_MM]);

  // The dye's mean distance from the middle in mm, weighted by its density (lab.field is the plate's L²).
  const dyeR = () => page.evaluate(async (plateMm) => {
    const d = await lab.field('dye'); const L = Math.round(Math.sqrt(d.length / 4)); let w = 0, s = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = d[(i + j * L) * 4 + 3]; if (!(a > 0)) continue; w += a; s += a * Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5); }
    return w > 0 ? (s / w) * plateMm : NaN;
  }, PLATE_MM);

  // A drop at the middle, stepped to each of TIMES; returns the fronts and totals.
  const run = async (n, dt, flow, ring = false) => {
    const made = await page.evaluate((n) => lab.create(n, 128), n);
    if (ring) await page.evaluate(([L, a, b]) => {
      const d = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
        const r = Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5);
        if (r >= a && r < b) { const k = (i + j * L) * 4; d[k] = d[k + 1] = d[k + 2] = d[k + 3] = 1; }
      }
      lab.addDye(d); lab.flush();
    }, [made.L, RING_IN, RING_OUT]);
    // The run at Soap Bursts 0 is the control with no pull. Since 38c-2 (#1993, on the owner's answer
    // "Soap always spreads") a poured bottle pulls at 0.5 + 0.5 × the dial, so a bottle's drop at 0 spreads
    // as a real one does and F4 read 4.7 → 42.2 mm. The control tells the solver no bottle poured it
    // (soapPoured, cleared after the lay, as soap.mjs and liquidsgpu.mjs do), so its pull is the bare dial,
    // 0: the same soap field, laid the same way, with nothing pulling it.
    await page.evaluate(([s, r, forget]) => { lab.solver().addMix(0.5, 0.5, r, { soap: s }); if (forget) lab.solver().soapPoured = false; }, [SOAP, R_DROP, flow === 0]);
    const laid = { ...(await read()), dye: ring ? await dyeR() : NaN };
    let t = 0; const at = [];
    for (const T of TIMES) {
      const k = Math.round((T - t) / dt);
      await page.evaluate(([k, s, f]) => lab.step(k, { surfactantFlow: f, magnetSeconds: s }), [k, dt, flow]);
      t += k * dt;
      at.push({ t, ...(await read()), dye: ring ? await dyeR() : NaN });
    }
    return { laid, at };
  };

  // ── F1: the reader's known answer ──
  const known = [];
  for (const r of KNOWN) {
    const mm = r * PLATE_MM * Math.sqrt(1 - COVER);
    await page.evaluate(() => lab.create(128, 128));
    await page.evaluate((r) => lab.solver().addMix(0.5, 0.5, r, { soap: 1 }), r);
    known.push({ mm, got: (await read()).mm });
  }
  check(`F1. the reader's known answer: an unstepped dome of soap 1 reads its ${COVER} edge, r·√${1 - COVER}, within a ring (${f1(RING_MM)} mm)`,
    known.every((k) => Math.abs(k.got - k.mm) <= RING_MM), known.map((k) => `${f1(k.mm)} mm reads ${f1(k.got)}`).join(', '));

  const a = await run(128, 1 / 60, 1, true);
  const b = await run(256, 1 / 60, 1);
  const c = await run(128, 1 / 30, 1);
  const z = await run(128, 1 / 60, 0, true);
  const fr = (r) => r.at.map((x) => f1(x.mm)).join(' → ');

  // ── F2: kept ──
  const kept = Math.abs(a.at[2].tot / a.laid.tot - 1);
  check(`F2. the soap is kept: its total at 0.4 s within ${KEPT * 100}% of what was laid`, kept <= KEPT,
    `${a.laid.tot.toExponential(4)} → ${a.at[2].tot.toExponential(4)} (${(kept * 100).toFixed(3)}%)`);

  // ── F3: grid and step ──
  const near = (x, y) => Math.abs(x - y) <= Math.max(SAME * y, RING_MM);
  // The grids must really differ: the soap field read back is n² (a lab that ignored n would compare a run with itself).
  const grids = a.at[2].L === 128 && b.at[2].L === 256 && c.at[2].L === 128;
  const same = grids && [1, 2].every((k) => near(b.at[k].mm, a.at[k].mm) && near(c.at[k].mm, a.at[k].mm));
  check(`F3. the front is the same on two grids and two step lengths: the soap read back at 128² and 256², and at 0.2 and 0.4 s within ${SAME * 100}% (or a ring, ${f1(RING_MM)} mm) of 128² at 60 Hz`,
    same, `grids ${a.at[2].L}² / ${b.at[2].L}² / ${c.at[2].L}²; 128² 60 Hz ${fr(a)} mm, 256² ${fr(b)}, 30 Hz ${fr(c)}`);

  // ── F4: no pull, no front ──
  const still = z.at[2].mm - z.laid.mm;
  check(`F4. with Soap Bursts at 0 and no bottle poured the front moves under ${STILL_MM} mm in 0.4 s`, Math.abs(still) < STILL_MM,
    `${f1(z.laid.mm)} → ${f1(z.at[2].mm)} mm`);

  // ── F5, F6: the real front ──
  const [r1, r2, r4] = a.at.map((x) => x.mm);
  const v1 = (r2 - r1) / 1000 / (a.at[1].t - a.at[0].t), v2 = (r4 - r2) / 1000 / (a.at[2].t - a.at[1].t);
  absent.front = absent.slows = r4 < ABSENT_MM;
  owedCheck('front', `F5. the front at a real Marangoni speed (38c-1): ≥ ${REACH_MM} mm by 0.4 s, ≤ ${JUMP_MM} mm at 0.1 s, ${V_LO}–${V_HI} m/s between 0.1 and 0.2 s`,
    r4 >= REACH_MM && r1 <= JUMP_MM && v1 >= V_LO && v1 <= V_HI,
    `front ${f1(r1)} / ${f1(r2)} / ${f1(r4)} mm at 0.1 / 0.2 / 0.4 s, ${v1.toFixed(3)} m/s`);
  const ratio = v1 > 0 ? v2 / v1 : NaN;
  owedCheck('slows', `F6. the front slows as it spreads (Jensen 1995): speed over 0.2–0.4 s ÷ speed over 0.1–0.2 s in [${SLOW_LO}, ${SLOW_HI}], the first above 0`,
    v1 > 0 && ratio >= SLOW_LO && ratio <= SLOW_HI,
    `${v1.toFixed(3)} then ${v2.toFixed(3)} m/s, ratio ${Number.isFinite(ratio) ? ratio.toFixed(2) : 'none (no first speed)'}`);

  // ── F7: the front carries the water ──
  const moved = a.at[2].dye - a.laid.dye, still0 = z.at[2].dye - z.laid.dye;
  absent.carry = r4 < ABSENT_MM;
  owedCheck('carry', `F7. the front carries the water's colour with it (38c-1): a ring of dye laid at ${f1(RING_IN * PLATE_MM)}–${f1(RING_OUT * PLATE_MM)} mm moves out ≥ ${CARRY_MM} mm by 0.4 s, and under ${CARRY_STILL_MM} mm with Soap Bursts at 0 and no bottle poured`,
    moved >= CARRY_MM && Math.abs(still0) < CARRY_STILL_MM,
    `ring's mean radius ${f1(a.laid.dye)} → ${f1(a.at[2].dye)} mm (Soap Bursts 1), ${f1(z.laid.dye)} → ${f1(z.at[2].dye)} mm (0)`);
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
