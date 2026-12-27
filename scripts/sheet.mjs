#!/usr/bin/env node
/**
 * `npm run sheet`: Beat Squeeze's rhythm sheet, solved (PLAN 27f-4, lib/sheet.ts).
 *
 *   npm run sheet            (the solve in node; the plate in the lab: any adapter that computes)
 *   SHEET_NODE=1 npm run sheet   (the node half only)
 *
 * What was asked: 27f-3 laid the kick's dent as a stamp (a clamped bowl
 * 2.28 bending lengths across, given back by a cosine over a third of a
 * second), and PLAN 27f-4 asked for the sheet solved rather than stamped:
 * w_t = (h³/12μ)∇²(D∇⁴w − F), exactly, per Fourier mode, with the ring the
 * dent lifts round itself and the release at the sheet's own pace.
 *
 * The sheet floats on the layer, so its weight is in it as well as its
 * bending: w_t = M∇²(D∇⁴w + ρg w − F), the dish's rim holding it at rest at
 * the open air's pressure. Every claim here is the equation's, and each is
 * asked against something the solve does not compute itself:
 *
 *   Node (the solve against the theory):
 *   1. Held, the dent is the floating sheet's: the solve's profile against
 *      the Hankel integral of the same equation (with the finger's Gaussian),
 *      worked out here by quadrature, within 2% of its depth out to 60 mm in
 *      water, the default oil and glycerine; and the thicker the liquid, the
 *      narrower its dent and the higher its ring.
 *   2. Exact per mode: a hold stepped once, in nine steps or in uneven
 *      steps that end inside the hold comes out the same to 1e-9.
 *   3. The rim: the sheet at rest on every edge, and kicked twice a second
 *      for two minutes the dish's mean gap stays near rest (without the
 *      weight and the rim it sank by over half a dent).
 *   4. The press's reach (dentRadius, by quadrature) is the grid's solve's.
 *   5. Let go, the dent is given back at the theory's pace while it is the
 *      finger's, and as the dish's slowest mode once it is the rim's; the
 *      thicker the liquid, the slower.
 *   6. As much pushed out as the stamp: the held dent's volume within its
 *      reach is the stamped bowl's (stampedVolume), its middle capped at
 *      SHEET_DEEPEST.
 *   7. The ring opens the gap: the sheet lays openings past rest round its dent.
 *   8. The plate's spring, taken on the sheet against the film's suction
 *      (PLAN 38l, squeezeUpdate's law): let go, a step with a spring s keeps
 *      (1 − s)^((h/h_s)³) of the dent, h = rest − dent and h_s = STEFAN_FILM
 *      of rest, cell for cell on the dent the plate holds and node for node
 *      on the sheet's own solve; and a sheet left alone goes quiet (stops
 *      being stepped) within two frames of when the dish's modes, each
 *      decaying at its own rate and the spring's at rest, say.
 *
 *   Lab (the solved sheet laid on a thin gap through its own channel):
 *   9.  The plate's gap is the solve's: rest minus the sheet's dent, cell for
 *       cell, held, letting go and after a dozen kicks, to 1% of a dent's depth.
 *   10. The ring stands past rest on the plate; the same change laid as a
 *       press is cut at rest (squeezeUpdate's ceiling), which is why the
 *       sheet has its own channel.
 *   11. No ratchet: a dozen kicks and the sheet let go, with no spring, the
 *       gap's mean over the dish is back to rest within 1% of a dent's depth;
 *       and on the domes (Plate Shape −1 and −0.5), read against their own
 *       rest, the gap the solve's cell for cell kicking and every cell back.
 *   13. The sheet leaves every other press its return: what a hand press's
 *       disc does after the hand (the glass coming back up at Stefan's rate
 *       from the dent it left) is the same with a kick's sheet live elsewhere.
 *   12. The far plate's liquid stays quieter: under an off-centre kick held, the liquid's
 *       speed far from the dent (past 4ℓ) is under half what the stamped
 *       bowl drives there, the same liquid pushed out, which the stamp sent
 *       all at once through the whole film to the rim.
 *
 * And any GPU validation error fails the run.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { DISH_GAP_METRES } from '../src/lib/turntable.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  Owed lines (PLAN 38r-11c): `--owed=<id>` marks a line the plan has asked for and nothing yet
  builds, as checks.json runs it until then. An owed line is excused only while what it is owed
  for is measured absent, and prints as owed; the PR that builds 38r-11b takes its id out of
  --owed in scripts/checks.json. If an owed line passes it fails (take the id out), and if it
  misses with its cause gone it fails too (built, and misses). Decided from the exact old
  literal in the source, never from a miss alone, so a regression cannot hide as "owed".
*/
const owedFlag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(owedFlag ? owedFlag.slice('--owed='.length).split(',').filter(Boolean) : []);
const OWED_IDS = ['hold2'];
const owedLines = [];
const unknownOwed = [...owed].filter((id) => !OWED_IDS.includes(id));
const owedCheck = (id, name, ok, detail, absent) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed ${name} — ${detail}`);
  return owedLines.push(name);
};
if (unknownOwed.length) check('every id in --owed is a line of this check', false, `unknown: ${unknownOwed.join(', ')} (known: ${OWED_IDS.join(', ')})`);

const out = 'node_modules/.cache/sheet-lib.mjs';
await build({ stdin: { contents: "export * from './src/lib/sheet.ts'; export { dentRadius, kickDepth, kickPress, KICK_HOLD, SHEET_D } from './src/lib/squish.ts'; export { thicknessViscosity } from './src/lib/turntable.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
const { RhythmSheet, stampedDepth, stampedVolume, SHEET_DEEPEST, FINGER_SIGMA, SHEET_QUIET, STEFAN_FILM, SHEET_D, dentRadius, kickDepth, kickPress, KICK_HOLD, thicknessViscosity } = await import(`../${out}`);

const T = KICK_HOLD;
/*
  The film's own clock. The sheet drains by lubrication, every mode at
  λ = M k² (D k⁴ + ρg) with M = h₀³/12μ, so a gap three times thinner runs
  every mode of it 27 times slower and nothing else: the same dent, given
  back over 27 times the seconds. The times below that are the film's (a
  wait for the rim, the pace a liquid is compared at, how often a test
  kicks) were first asked on the 6 mm gap, and are asked here at the same
  M·t, SLOW times their seconds. The times that are the show's and not the
  film's stay in seconds: the kick's hold (KICK_HOLD), a step of the app
  (1/60) and the plate's spring per step. PLAN 38r part 2 made the gap 2 mm
  and the owner chose the sheet's real pace on it (2026-10-31).
*/
const SLOW = (0.006 / DISH_GAP_METRES) ** 3;
const LIQUIDS = { water: thicknessViscosity(0), 'the default oil': thicknessViscosity(0.45), glycerine: thicknessViscosity(1) };
const AMOUNT = { def: kickDepth(0.5, 0.7, 1) * kickPress(thicknessViscosity(0.45), 0).share, full: kickDepth(1, 1, 1) * kickPress(thicknessViscosity(0.45), 0).share };

/** A sheet on `nu`, pressed at the middle to `depth` and stepped `dt` at a time for `seconds`. */
const held = (nu, depth = stampedDepth(AMOUNT.def), steps = [T]) => {
  const s = new RhythmSheet(); s.setLiquid(nu);
  s.press(0.5, 0.5, depth, T);
  const buf = new Float32Array(64 * 64);
  for (const dt of steps) s.step(64, dt, 0, buf);
  return s;
};
const zeroOf = (prof, spacing) => { for (let k = 1; k < prof.length; k++) if (prof[k] < 0) return (k - 1 + prof[k - 1] / (prof[k - 1] - prof[k])) * spacing; return NaN; };

/*
  The theory, worked out here and not by the solve: the unbounded sheet's dent at radius r and time t,
  ∫ G(k) A(k, t) / (Dk⁴ + ρg) J₀(kr) k dk / 2π, G the finger's Gaussian, A the held gain 1 − e^(−λt)
  while the finger is down and (1 − e^(−λT)) e^(−λ(t−T)) after, λ = M k² (Dk⁴ + ρg). J₀ from its
  integral, not a fit, so the two share nothing but the equation.
*/
const J0 = (x) => { let v = 0; const m = 48; for (let k = 0; k < m; k++) v += Math.cos(x * Math.sin(((k + 0.5) / m) * Math.PI)); return v / m; };
const theory = (nu, rs, t) => {
  const M = DISH_GAP_METRES ** 3 / (12 * 1000 * nu), rhoG = 9810, dk = 0.5, top = 8 / FINGER_SIGMA;
  return rs.map((r) => {
    let v = 0;
    for (let k = dk / 2; k < top; k += dk) {
      const S = SHEET_D * k ** 4 + rhoG, lam = M * k * k * S;
      const A = t <= T ? -Math.expm1(-lam * t) : -Math.expm1(-lam * T) * Math.exp(-lam * (t - T));
      v += Math.exp(-0.5 * (FINGER_SIGMA * k) ** 2) * (A / S) * J0(k * r) * k * dk;
    }
    return v;
  });
};
const MM = Array.from({ length: 31 }, (_, k) => k * 0.002);   // 0 to 60 mm from the finger
const solveAt = (s) => s.profile(0.5, 0.5, MM.length, 0.002 / 0.2);

// ── 1. The held dent against the theory ───────────────────────────────
{
  const rows = Object.entries(LIQUIDS).map(([name, nu]) => {
    const s = held(nu), got = solveAt(s), want = theory(nu, MM, T);
    const worst = Math.max(...MM.map((_, k) => Math.abs(got[k] / got[0] - want[k] / want[0])));
    // The dent's own shape, on a finer line: where it crosses zero and the ring it lifts.
    const fine = s.profile(0.5, 0.5, 200, 0.0005 / 0.2);
    let ring = 0, at = 0;
    fine.forEach((v, k) => { if (v < ring) { ring = v; at = k * 0.5; } });
    return { name, worst, zero: zeroOf(fine, 0.5), ring: -ring / fine[0], at };
  });
  check('held, the dent is the floating sheet\'s: the solve against the theory\'s integral within 2% of its depth out to 60 mm, in water, oil and glycerine',
    rows.every((r) => r.worst < 0.02), rows.map((r) => `${r.name} ${(100 * r.worst).toFixed(2)}%`).join(', '));
  const [w, o, g] = rows;
  check('the thicker the liquid, the narrower its dent and the higher its ring (the weight wins in a thin one, the bending in a thick one)',
    w.zero > o.zero && o.zero > g.zero && w.ring < o.ring && o.ring < g.ring && g.ring > 0.1,
    rows.map((r) => `${r.name} ${r.zero.toFixed(0)} mm to its zero, a ring of ${(100 * r.ring).toFixed(1)}% at ${r.at.toFixed(0)} mm`).join('; '));
}
// ── 2. Exact per mode ──────────────────────────────────────────────────
{
  const nu = LIQUIDS['the default oil'];
  const a = held(nu, 0.008, [T]).profile(0.5, 0.5, 40, 0.005);
  const b = held(nu, 0.008, Array(9).fill(T / 9)).profile(0.5, 0.5, 40, 0.005);
  // Uneven steps, one ending past the lift: the load is split at its end.
  const c = held(nu, 0.008, [0.04, 0.1, 0.05, 0.11]).profile(0.5, 0.5, 40, 0.005);
  const d = held(nu, 0.008, [T, 0.15]).profile(0.5, 0.5, 40, 0.005);
  const dif = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k]))) / Math.abs(p[0]);
  check('exact per mode: a hold in one step, in nine, or in uneven steps ending inside it, the same to 1e-9', dif(a, b) < 1e-9 && dif(c, d) < 1e-9,
    `one against nine ${dif(a, b).toExponential(1)}, uneven against even ${dif(c, d).toExponential(1)}`);
}
// ── 3. The rim ─────────────────────────────────────────────────────────
{
  // A finger a twentieth of the plate in from the rim: the sheet at rest on every edge.
  const s = new RhythmSheet(); s.setLiquid(LIQUIDS.water);
  s.press(0.05, 0.3, 0.008, T);
  s.step(64, T, 0, new Float32Array(64 * 64));
  let edge = 0;
  for (let k = 0; k <= 50; k++) { const u = k / 50; for (const [x, y] of [[0, u], [1, u], [u, 0], [u, 1]]) edge = Math.max(edge, Math.abs(s.depthAt(x, y))); }
  const mid = s.depthAt(0.05, 0.3);
  // Kicked twice a second for two minutes about the middle half: the dish's mean gap, against a dent's depth.
  /*
    Twice a second and for two minutes on the 6 mm film's clock (SLOW): each
    kick's dent gets the same share of its way back to the rim before the
    next, so the bar asks what it asked of the solve, that the rim lets the
    liquid back. The sheet is stepped exactly per mode, so a step of SLOW
    sixtieths is the sixty it stands for. At the app's own twice a second the
    2 mm film has a 27th of the time to give each dent back and the dents
    stand on each other: that is printed, not judged.
  */
  const kicked = (nu, dt = SLOW / 60) => {
    const k = new RhythmSheet(); k.setLiquid(nu);
    const L = 96, R = kickPress(nu, 0).radii[0] / 128, buf = new Float32Array(L * L);
    let d = 0;
    let seed = 3; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) - 0.5;
    let worst = 0;
    for (let n = 0; n < 60 * 120; n++) {
      // As the app presses a kick (pressVolume), d the middle the last one reached.
      if (n % 30 === 0) d = k.pressVolume(0.5 + rnd() * 0.5, 0.5 + rnd() * 0.5, stampedVolume(AMOUNT.def, R), R, T);
      k.step(L, dt, 0, buf);
      if (n % 300 === 299 && n > 60 * 20) {
        const h = k.heldNow(); let m = 0, c = 0;
        for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { if (Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5) > 0.47) continue; m += h[i + j * L]; c++; }
        worst = Math.max(worst, m / c / d);
      }
    }
    return worst;
  };
  const oil = kicked(LIQUIDS['the default oil']), gly = kicked(LIQUIDS.glycerine), show = kicked(LIQUIDS['the default oil'], 1 / 60);
  check('the rim holds the sheet at rest and lets the liquid out and back: on every edge under a millionth of a dent by the rim, and kicked twice a second for two minutes of the film\'s clock the dish\'s mean gap within 2% of a dent of rest on the default oil, 10% in glycerine',
    edge < 1e-6 * mid && oil < 0.02 && gly < 0.1, `edge ${(edge / mid).toExponential(1)} of the dent; mean gap at most ${(100 * oil).toFixed(1)}% of a dent down on oil, ${(100 * gly).toFixed(1)}% in glycerine (no spring); at the app's own twice a second ${(100 * show).toFixed(1)}% on oil (printed, not judged)`);
}
// ── 4. The reach ───────────────────────────────────────────────────────
{
  const got = Object.entries(LIQUIDS).map(([name, nu]) => {
    const s = held(nu);
    const z = zeroOf(s.profile(0.5, 0.5, 400, 0.0005 / 0.2), 0.0005 / 0.2);
    return { name, z, want: dentRadius(nu) };
  });
  check('the press\'s reach (dentRadius, by quadrature) is the solve\'s: its zero within 5% in water, oil and glycerine, never the glass\'s dish',
    got.every((g) => Math.abs(g.z / g.want - 1) < 0.05) && got[0].want < 0.4,
    got.map((g) => `${g.name} ${(128 * g.z).toFixed(1)} cells of 128 (dentRadius ${(128 * g.want).toFixed(1)})`).join(', '));
}
// ── 5. The release's pace ──────────────────────────────────────────────
{
  // The middle after the lift, a frame, four, twelve and sixty of them, against the theory's, as shares of its held depth.
  const after = [1, 4, 12, 60].map((f) => f / 60);
  const rows = Object.entries(LIQUIDS).map(([name, nu]) => {
    const s = held(nu), d0 = s.depthAt(0.5, 0.5), want0 = theory(nu, [0], T)[0], out = { name, got: [], want: [] };
    let t = 0;
    for (const a of after) {
      while (t < a - 1e-9) { s.step(64, 1 / 60, 0, new Float32Array(64 * 64)); t += 1 / 60; }
      out.got.push(s.live ? s.depthAt(0.5, 0.5) / d0 : 0);
      out.want.push(theory(nu, [0], T + a)[0] / want0);
    }
    return out;
  });
  /*
    The theory is the unbounded sheet's; the plate's has a rim 10 cm from the finger. Asked while the
    levelling's reach, √(4 Mρg t), is inside 12 cm of the finger: water's only for the first frame
    (its weight levels 6 mm of it at 0.18 m²/s), the default oil's for twelve, glycerine's for all
    sixty. Past that the rim sets the pace, which is asked next.
  */
  const reach = (nu, t) => Math.sqrt(4 * (DISH_GAP_METRES ** 3 / (12 * 1000 * nu)) * 9810 * t);
  const asked = rows.flatMap((r, i) => r.got.map((v, k) => ({ d: Math.abs(v - r.want[k]), ok: reach(Object.values(LIQUIDS)[i], after[k]) < 0.12 }))).filter((x) => x.ok);
  const worst = Math.max(...asked.map((x) => x.d));
  check('let go, the dent is given back at the theory\'s pace: its middle within 1% of its depth of the theory\'s at 1, 4, 12 and 60 frames after the lift, while the dent is still the finger\'s and not the rim\'s',
    worst < 0.01 && asked.length >= 8, `${asked.length} asked; ${rows.map((r) => `${r.name} ${r.got.map((v) => v.toFixed(3)).join('/')} (${r.want.map((v) => v.toFixed(3)).join('/')})`).join('; ')}`);
  // And once the rim sets it, the dish's own slowest mode, sin(πx/W) sin(πy/W): water's middle a frame apart as e^(−λ₁/60).
  {
    const s = held(LIQUIDS.water), buf = new Float32Array(64 * 64), W = 0.2;
    // Two frames on the 6 mm film's clock (SLOW): the next mode of the dish's (3, 1) at e^(−4λ₁t), e^(−12), of its share.
    s.step(64, (2 * SLOW) / 60, 0, buf);
    const a = s.depthAt(0.5, 0.5);
    s.step(64, 1 / 60, 0, buf);
    const b = s.depthAt(0.5, 0.5);
    const k2 = 2 * (Math.PI / W) ** 2, lam = (DISH_GAP_METRES ** 3 / (12 * 1000 * LIQUIDS.water)) * k2 * (SHEET_D * k2 * k2 + 9810);
    const want = Math.exp(-lam / 60);
    check('and once water\'s dent has reached the rim it goes as the dish\'s slowest mode: its middle a frame apart within 5% of e^(−λ₁/60)', Math.abs(b / a / want - 1) < 0.05,
      `${(b / a).toFixed(3)} a frame against ${want.toFixed(3)} (λ₁ ${lam.toFixed(0)} a second)`);
  }
  /*
    Asked a beat at 80 bpm after the lift, three quarters of a second: the
    longest a set leaves between kicks, so this is whether one kick's dent is
    gone before the next. It was asked at a fifth of a second (twelve frames)
    on the 6 mm gap, where water's levelled in a frame. On the 2 mm one the
    film drains 27 times slower; the hold is the show's 0.18 s and not the
    film's, so the dent a kick leaves is narrower too and SLOW times a fifth
    (5.4 s) is no longer the same dent's same moment: there glycerine had
    given back all but 4.3%. Read on the 2 mm film: at a fifth water 4.7%,
    the default oil 20.8%, glycerine 34.1%; at half a second 1.6/10.0/21.2;
    at three quarters 0.7/6.8/16.8; at a second 0.3/5.1/14.0.
  */
  const BEAT = 60 / 80;
  const fifth = Object.values(LIQUIDS).map((nu) => {
    const s = held(nu), d0 = s.depthAt(0.5, 0.5), buf = new Float32Array(64 * 64);
    s.step(64, BEAT, 0, buf);
    return s.live ? s.depthAt(0.5, 0.5) / d0 : 0;
  });
  const [w, o, g] = fifth.map((v) => ({ got: [0, 0, v] }));
  check('and the thicker the liquid the slower: a beat at 80 bpm after the lift water keeps under 1% of its dent, the default oil under 10%, glycerine over 15%',
    w.got[2] < 0.01 && o.got[2] < 0.1 && g.got[2] > 0.15 && w.got[2] < o.got[2] && o.got[2] < g.got[2],
    Object.keys(LIQUIDS).map((name, i) => `${name} ${(100 * fifth[i]).toFixed(1)}%`).join(', '));
}
// ── 6. As much pushed out as the stamp ─────────────────────────────────
{
  /*
    A kick presses as hard as pushes out from under the sheet, within the dent's reach, the liquid
    the stamped bowl closed there (stampedVolume, the bowl closed as the shader's Stefan film closes
    it), so the dial moves the colour as it did; but never past SHEET_DEEPEST at its middle. Asked
    on the app's 192 plate, the held dent summed over the reach.
  */
  const L = 192, rows = [];
  for (const [name, nu] of Object.entries(LIQUIDS)) for (const [k, a] of Object.entries(AMOUNT)) {
    const s = new RhythmSheet(); s.setLiquid(nu);
    const R = kickPress(nu, 0).radii[0] / 128, want = stampedVolume(a, R);
    const mid = s.pressVolume(0.5, 0.5, want, R, T);
    s.step(L, T, 0, new Float32Array(L * L));
    const h = s.heldNow(); let got = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5) < R) got += h[i + j * L] / (L * L);
    rows.push({ name, k, want, got, mid, depth: s.depthAt(0.5, 0.5) });
  }
  const capped = (r) => Math.abs(r.mid / SHEET_DEEPEST - 1) < 1e-9;
  check('pressed out as much as the stamp closed: the held dent\'s volume within its reach is stampedVolume to 2%, or its middle is at SHEET_DEEPEST and short of it; the default never capped',
    rows.every((r) => (capped(r) ? r.got < r.want : Math.abs(r.got / r.want - 1) < 0.02) && Math.abs(r.depth / r.mid - 1) < 1e-6) && rows.filter((r) => r.k === 'def').every((r) => !capped(r)),
    rows.map((r) => `${r.name} ${r.k} ${(100 * r.mid / 0.03).toFixed(0)}% of the gap${capped(r) ? ` (capped, ${(100 * r.got / r.want).toFixed(0)}% of the volume)` : ` (${(100 * r.got / r.want).toFixed(1)}% of the volume)`}`).join(', '));
}
// ── 6b. And so on the app's spring (PLAN 38r-11) ───────────────────────
{
  /*
    §6 asks the held dent's volume one step after the press with no spring, and so let 38l-2's drift
    through: on the app's spring (Classic's glass, 0.00048 a 60th of a second) the suction pulled the
    pressed dent shut under a finger still pressing, and nothing asked it. This row asks the same
    volume after nine steps at that spring, the finger held down throughout (a kick's hold is longer
    than nine 60ths), read with volumeWithin over the dent's reach.

    The bar is 3%, not the 2% §6 keeps. It was written at 3% for a named shortcut: 38r-11's hold
    kept the sheet from the spring only under the fingertip's own Gaussian (FINGER_SIGMA, 5 mm),
    while the dent reaches 25 mm, so the suction still pulled at its shoulders and the default oil's
    default kick read 97.48% of the stamp (water 98.25%, glycerine 100.37%, its full kick 101.65%).
    38r-11b (src/lib/sheetHold.ts) spreads the press's load through the sheet's stiffness, as a real
    plate under a finger carries it, and the same four rows read 100.32%, 100.13%, 102.47% and
    102.47%. The bar against the stamp stays 3% all the same, because the stamp is not what a
    perfect hold keeps: with no spring at all glycerine's dent settles to 102.47% of it in the same
    nine steps, so 2% against the stamp would fail a hold that is exact. The 2% is 6c's, read
    against the dent's own volume with no spring. With no hold at all (the keep let go while the
    finger presses, src/lib/sheet.ts's hasHold false) the default oil read 96.54% and failed when
    38r-11 was built.
    Capped rows (the middle at SHEET_DEEPEST) stay short of the stamp and hold their own volume,
    read one step after the press with no spring as §6 reads it, to the same 3%: a capped dent the
    spring pulled shut would otherwise pass on "short of the stamp" alone.
  */
  const L = 192, SP = 0.00048, rows = [];
  for (const [name, nu] of Object.entries(LIQUIDS)) for (const [k, a] of Object.entries(AMOUNT)) {
    const s = new RhythmSheet(); s.setLiquid(nu);
    const R = kickPress(nu, 0).radii[0] / 128, want = stampedVolume(a, R);
    const mid = s.pressVolume(0.5, 0.5, want, R, T);
    const buf = new Float32Array(L * L);
    for (let n = 0; n < 9; n++) s.step(L, 1 / 60, SP, buf);
    // A capped dent's own volume, one step after the press with no spring (§6's reading): the
    // spring must not pull it shut either, so it is held to that to the same 3%.
    const c = new RhythmSheet(); c.setLiquid(nu); c.pressVolume(0.5, 0.5, want, R, T); c.step(L, T, 0, new Float32Array(L * L));
    rows.push({ name, k, want, got: s.volumeWithin(0.5, 0.5, R), own: c.volumeWithin(0.5, 0.5, R), capped: Math.abs(mid / SHEET_DEEPEST - 1) < 1e-9 });
  }
  check('and held so on the app\'s spring: nine steps at 0.00048 with the finger down, the dent\'s volume within its reach is the stamp\'s to 3% (6c holds 2%, against the same dent with no spring), or capped and its own unsprung volume\'s to 3%',
    rows.every((r) => (r.capped ? r.got < r.want && Math.abs(r.got / r.own - 1) < 0.03 : Math.abs(r.got / r.want - 1) < 0.03)) && rows.some((r) => !r.capped),
    rows.map((r) => `${r.name} ${r.k} ${(100 * r.got / r.want).toFixed(2)}%${r.capped ? ` (capped, ${(100 * r.got / r.own).toFixed(2)}% of its own)` : ''}`).join(', '));
}
// ── 6c. The held dent keeps its own volume on the app's spring (PLAN 38r-11c, owed until 38r-11b) ──
{
  /*
    6b held the sprung dent's volume to 3% of the stamp only because 38r-11's hold
    (src/lib/sheet.ts's call of sheetUnheldWeights with FINGER_SIGMA) kept the sheet from the spring
    under the fingertip's own 5 mm Gaussian while the dent reaches 25 mm, so the default oil read
    97.48% of the stamp (2.52% short). This line is the 2% §6 keeps, written first and beside 6b
    rather than in its place, so nothing was loosened while it was owed. On that hold it read the
    default oil's default kick at 97.18% of its own and glycerine's at 97.95%; 38r-11b (the press's
    load spread through the sheet's stiffness, src/lib/sheetHold.ts) reads 100.00% on all six rows,
    so scripts/checks.json no longer passes --owed=hold2 and this is a plain bar.

    It is read against the dent's own volume, not the stamp's: the same nine steps with no spring at
    all (the finger down, nothing pulling) are what a perfect hold keeps, and a dent with no spring
    already settles 2.5% past the stamp in glycerine (102.47%), so a bar against the stamp would
    fail a hold that was exact. A perfect hold reads 100% of its own on every row; the 2% is what
    §6 allows. Absent only while both hold: the call above still weights the hold by
    FINGER_SIGMA (the exact old literal) and the default oil's default kick is still out of bar,
    with no row worse than main's band, so a worse regression is red, not owed.
  */
  const L = 192, SP = 0.00048, rows = [];
  for (const [name, nu] of Object.entries(LIQUIDS)) for (const [k, a] of Object.entries(AMOUNT)) {
    const R = kickPress(nu, 0).radii[0] / 128, want = stampedVolume(a, R);
    const run = (spring) => {
      const s = new RhythmSheet(); s.setLiquid(nu);
      s.pressVolume(0.5, 0.5, want, R, T);
      const buf = new Float32Array(L * L);
      for (let n = 0; n < 9; n++) s.step(L, 1 / 60, spring, buf);
      return s.volumeWithin(0.5, 0.5, R);
    };
    rows.push({ name, k, got: run(SP), free: run(0) });
  }
  const miss = rows.filter((r) => !(Math.abs(r.got / r.free - 1) < 0.02));
  // The reading on 38r-11's hold: the default oil's default kick 97.18% of its own and glycerine's default
  // 97.95%, the two rows out of bar; every row stays between 95.5% and 102%, so a worse hold, or
  // one that overshoots, is red and not owed.
  const mainsMiss = miss.some((r) => r.name === 'the default oil' && r.k === 'def') && rows.every((r) => r.got / r.free > 0.955 && r.got / r.free < 1.02);
  const shortcut = /sheetUnheldWeights\([^)]*FINGER_SIGMA/.test(readFileSync('src/lib/sheet.ts', 'utf8'));
  owedCheck('hold2', 'and held so on the app\'s spring at 2%: nine steps at 0.00048 with the finger down keep the dent\'s volume within its reach to 2% of the same nine steps with no spring (38r-11b spreads the load)',
    miss.length === 0,
    rows.map((r) => `${r.name} ${r.k} ${(100 * r.got / r.free).toFixed(2)}%`).join(', '), shortcut && mainsMiss);
}
// ── 6d. Two fingers down at once, off the middle (PLAN 38r-11c) ────────
{
  /*
    6c presses once, at the middle of the plate, and that is the one place a wrong hold can hide:
    there every even mode of the plate is zero and x reads the same as y, and with one press down
    there is no second load for the hold to keep beside the first. A skeptic pass on 38r-11b's
    hold (src/lib/sheetHold.ts) planted three faults that left 6c at 100.00% on all six rows: the
    hold kept for the newest press alone, so a second finger let the first one's dent go; every
    even x mode dropped from the held sum; and the hold summed at the mirrored place (x and y
    swapped), which only 8b's water row caught, and only once its bar was seven tenths.

    So this row holds two fingers down together, neither at the middle nor on the diagonal: the
    first at (0.30, 0.42), three steps, then the second at (0.70, 0.55), six more, all nine inside
    the first one's hold as in 6c (a kick's hold is nine 60ths). Each dent is read within its own
    reach against the same nine steps with no spring, to the 2% §6 keeps, at the default kick in
    the three liquids. 38r-11b reads 100.00% on all six. With the newest press alone held the
    first dent reads 96.97%, 96.61% and 96.03%; with the even x modes dropped glycerine's two
    dents read 97.47% and 97.36%; with the hold mirrored the default oil's read 96.57% and 96.00%
    and glycerine's 94.67% and 96.45%.
  */
  const L = 192, SP = 0.00048, A = [0.3, 0.42], B = [0.7, 0.55], rows = [];
  for (const [name, nu] of Object.entries(LIQUIDS)) {
    const R = kickPress(nu, 0).radii[0] / 128, want = stampedVolume(AMOUNT.def, R);
    const run = (spring) => {
      const s = new RhythmSheet(); s.setLiquid(nu);
      const buf = new Float32Array(L * L);
      s.pressVolume(A[0], A[1], want, R, T);
      for (let n = 0; n < 3; n++) s.step(L, 1 / 60, spring, buf);
      s.pressVolume(B[0], B[1], want, R, T);
      for (let n = 0; n < 6; n++) s.step(L, 1 / 60, spring, buf);
      return [s.volumeWithin(A[0], A[1], R), s.volumeWithin(B[0], B[1], R)];
    };
    const got = run(SP), free = run(0);
    rows.push({ name, first: got[0] / free[0], second: got[1] / free[1] });
  }
  check('and held so under two fingers at once, off the middle: a press at (0.30, 0.42), three steps, another at (0.70, 0.55), six more at 0.00048, and each dent keeps its volume within its reach to 2% of the same steps with no spring',
    rows.every((r) => Math.abs(r.first - 1) < 0.02 && Math.abs(r.second - 1) < 0.02),
    rows.map((r) => `${r.name} first ${(100 * r.first).toFixed(2)}%, second ${(100 * r.second).toFixed(2)}%`).join(', '));
}
// ── 6e. A finger lifted inside a step (PLAN 38r-11c) ───────────────────
{
  /*
    Every row above steps at a 60th, and a kick's hold is nine of those, so the finger always
    lifts on a step's edge, and the part of src/lib/sheetHold.ts that handles a lift inside a step
    (the press held for its share of the step, then let go for the rest of it) never ran in this
    check: planted, a hold that treats the lifting step as held throughout left every line green.
    The app's step is not always a 60th (a plate at thirty steps a second lifts halfway through
    its fifth), so that path is live.

    This row steps at a 50th: seven steps are 0.14 s, and the eighth crosses the lift at 0.15 s.
    It asks that taking the eighth step whole leaves the dent that cutting it at the lift leaves:
    the held piece, then the released piece, each on the spring's share for its own length
    (1 − (1 − s)^(d/D), so the two pieces' shares compose to the whole step's). Nothing else
    differs between the two runs, so what is left is how one step treats the lift inside it.
    38r-11b reads 100.018%, 100.026% and 100.031% of the cut step (water, the default oil,
    glycerine); the planted fault reads 100.753%, 100.664% and 100.643%. The bar is 0.2%.
  */
  const L = 192, SP = 0.00048, D = 1 / 50, N = 7, at = [0.3, 0.42], rows = [];
  for (const [name, nu] of Object.entries(LIQUIDS)) {
    const R = kickPress(nu, 0).radii[0] / 128, want = stampedVolume(AMOUNT.def, R);
    const run = (cut) => {
      const s = new RhythmSheet(); s.setLiquid(nu);
      const buf = new Float32Array(L * L);
      s.pressVolume(at[0], at[1], want, R, T);
      for (let n = 0; n < N; n++) s.step(L, D, SP, buf);
      const held = T - N * D;
      if (cut) for (const d of [held, D - held]) s.step(L, d, 1 - (1 - SP) ** (d / D), buf);
      else s.step(L, D, SP, buf);
      return s.volumeWithin(at[0], at[1], R);
    };
    rows.push({ name, whole: run(false), cut: run(true) });
  }
  check('a finger lifted inside a step leaves what the step cut at the lift leaves: at a 50th of a second the eighth step crosses the lift at 0.15 s, and the dent\'s volume within its reach is within 0.2% of seven steps, the held piece, then the released piece',
    rows.every((r) => r.cut > 0 && Math.abs(r.whole / r.cut - 1) < 0.002),
    rows.map((r) => `${r.name} ${(100 * r.whole / r.cut).toFixed(3)}%`).join(', '));
}
// ── 7. The ring opens the gap ──────────────────────────────────────────
{
  const s = new RhythmSheet(); s.setLiquid(LIQUIDS['the default oil']);
  const depth = stampedDepth(AMOUNT.def);
  s.press(0.5, 0.5, depth, T);
  const L = 192, sum = new Float32Array(L * L);
  for (let k = 0; k < 9; k++) s.step(L, 1 / 60, 0, sum);
  let open = 0;
  for (const g of sum) open = Math.max(open, g);
  check('the ring opens the gap: on the default oil the sheet lays openings past rest round its dent, at least a twentieth of its depth', open > 0.05 * depth,
    `${(open / depth * 100).toFixed(1)}% of the dent's depth`);
}
// ── 8. The spring ──────────────────────────────────────────────────────
{
  /*
    Before 38l the spring was one share everywhere, and the line asked that n steps of it left the
    laid dent (1 − s)^n of the springless one. Against the suction the share goes with the gap
    cubed, so a step no longer commutes with the solve and the line asks the law itself, one step
    from the same state: the dent the plate holds, cell for cell on its 64 grid, and the solve's own
    state, read at every one of the sheet's nodes on the plate (plate fractions i/64), each
    the springless one times the law's share at the gap there. The shares run from the ring's,
    past rest, to the dent's middle's (printed), and must differ: one share everywhere fails.
  */
  const nu = LIQUIDS['the default oil'], L = 64, sp = 0.01;
  // And on a dome (Plate Shape −0.5), each cell's share read at its own rest, as the shader lays it (squeezeUpdate).
  const restAt = (x, y, curve) => Math.max(0.004, Math.min(0.06, 0.03 * (1 - curve * (Math.min(1, ((x - 0.5) ** 2 + (y - 0.5) ** 2) * 4) - 0.5) * 2)));
  const share = (d, rest) => (1 - sp) ** ((Math.min(2, Math.max(0.004, rest - d) / rest) / STEFAN_FILM) ** 3);
  let worst = 0, worstNode = 0, least = 1, most = 0;
  for (const curve of [0, -0.5]) {
    const a = new RhythmSheet(), b = new RhythmSheet();
    a.setLiquid(nu); b.setLiquid(nu);
    // Off the middle, so a rest or a node read at its mirror about the middle is not the same rest (the check-skeptic review).
    a.press(0.37, 0.58, 0.008, T); b.press(0.37, 0.58, 0.008, T);
    // Let go first: while the finger presses, the spring takes each step's load for fewer steps than the first's.
    a.step(L, T, 0, new Float32Array(L * L), curve); b.step(L, T, 0, new Float32Array(L * L), curve);
    a.step(L, 1 / 60, sp, new Float32Array(L * L), curve); b.step(L, 1 / 60, 0, new Float32Array(L * L), curve);
    const ha = a.heldNow(), hb = b.heldNow();
    for (let q = 0; q < ha.length; q++) {
      const k = share(hb[q], restAt(((q % L) + 0.5) / L, (Math.floor(q / L) + 0.5) / L, curve));
      worst = Math.max(worst, Math.abs(ha[q] - hb[q] * k)); least = Math.min(least, k); most = Math.max(most, k);
    }
    // Every node on the plate (a keep wrong on fifteen nodes in sixteen passed when every fourth was read), from one inverse each.
    // The solve's metres to gap units by the film's metres (gapMetres), as step reads them: by the
    // plate's width (0.2 m a unit) every node read at rest, a 2.2e-2 miss on the 2 mm gap (#641 on #618).
    const n = a.n, G = a.gapMetres, wa = Float64Array.from(a.toSpace()), wb = b.toSpace();
    for (let j = 0; j <= n / 2; j++) for (let i = 0; i <= n / 2; i++) {
      const db = wb[i + j * n] / G;
      worstNode = Math.max(worstNode, Math.abs(wa[i + j * n] / G - db * share(db, restAt(i / (n / 2), j / (n / 2), curve))));
    }
  }
  /*
    Left alone at the app's spring (Classic's glass, 0.00048 a 60th of a second), a full kick goes
    quiet when the solve says it should. Asked first as "within the spring's own time" (255 s for
    an answer of 2), which a sheet that never quieted for minutes would have passed (the review of
    #452). Then against the dish's slowest mode alone, sin(πx/W) sin(πy/W) at its own rate
    λ₁ = M k₁² (D k₁⁴ + ρg) and the spring's: on the 6 mm gap the dent had that mode's shape long
    before it was thirty times SHEET_QUIET. On the 2 mm one it has not. The film drains 27 times
    slower (the default oil's λ₁ 0.15 a second, its (3, 1) 0.90, its (3, 3) 2.3), while the spring
    against the film's suction (38l) takes the whole dent at its rest's (1/STEFAN_FILM)³, 37 times
    the share, 1.07 a second: the oil's sheet goes quiet at 3.17 s with its quarter-point still
    the wrong side of zero (−0.33 of a mode's), so the slowest mode alone had no moment to be asked
    from (it said −Infinity, #641's run on #618). So it is asked against every mode: once the peak
    is thirty times SHEET_QUIET, the dent the plate holds is read onto the dish's sine modes
    (24 × 24, by its own 64 cells), each mode is let go at its own λ and the spring's at rest
    (exact there: the dent is 0.03% of the gap), and the modes say when no cell's dent is a
    SHEET_QUIET of the gap. The peak the sheet goes quiet on is the step's before that step's
    spring, so the modes are read so too. That is the theory the solve must keep: each mode's
    rate and the spring's share, through the sheet's own transforms and its laying on the plate.
    Measured: water at 1.283 s (the modes 1.283), the default oil 3.167 s (3.150).
    In water and on the default oil; in glycerine the bending holds the next modes near the
    slowest's rate that late, so it has no one mode to ask against.
  */
  const quiet = [];
  const MODES = 24, sines = Array.from({ length: MODES }, (_, m) => Float64Array.from({ length: L }, (_, i) => Math.sin((m + 1) * Math.PI * (i + 0.5) / L)));
  for (const name of ['water', 'the default oil']) {
    const nv = LIQUIDS[name], sp = 0.00048;
    const c = new RhythmSheet(); c.setLiquid(nv); c.press(0.5, 0.5, stampedDepth(AMOUNT.full), T);
    const buf = new Float32Array(L * L);
    c.step(L, T, 0, buf);
    const M = DISH_GAP_METRES ** 3 / (12 * 1000 * nv), W = 0.2;
    const lamOf = (m, n) => { const k2 = (m * m + n * n) * (Math.PI / W) ** 2; return M * k2 * (SHEET_D * k2 * k2 + 9810); };
    // The spring's rate at rest, where the trace is: the full press's share to the (1/STEFAN_FILM)³.
    const spring = -(60 / STEFAN_FILM ** 3) * Math.log(1 - sp);
    let t = T, t1 = null, modes = null;
    while (c.live && t < 60) {
      c.step(L, 1 / 60, sp, buf); t += 1 / 60;
      if (t1 === null && c.peak < 30 * SHEET_QUIET) {
        t1 = t; const h = c.heldNow(); modes = [];
        for (let m = 1; m <= MODES; m++) for (let n = 1; n <= MODES; n++) {
          let v = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) v += h[i + j * L] * sines[m - 1][i] * sines[n - 1][j];
          modes.push([m, n, (v * 4) / (L * L)]);
        }
      }
    }
    let want = Infinity;
    for (let f = 1; modes && f < 60 * 60 && want === Infinity; f++) {
      const dt = f / 60, now = modes.map(([m, n, a]) => [m, n, a * Math.exp(-lamOf(m, n) * dt - spring * (dt - 1 / 60))]).filter((x) => Math.abs(x[2]) > 1e-12);
      let most = 0;
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { let v = 0; for (const [m, n, a] of now) v += a * sines[m - 1][i] * sines[n - 1][j]; most = Math.max(most, Math.abs(v)); }
      if (most < SHEET_QUIET) want = t1 + dt;
    }
    quiet.push({ name, t, want, live: c.live });
  }
  check('the plate\'s spring taken on the sheet against the film\'s suction: let go, a step keeps (1 − s)^((h/h_s)³) of the dent cell for cell and on the solve node for node, flat and on a dome, and a sheet left alone goes quiet within two frames of when its modes say, in water and on the default oil',
    worst < 1e-6 * 0.008 && worstNode < 1e-6 * 0.008 && least < most && quiet.every((q) => !q.live && Math.abs(q.t - q.want) <= 2 / 60),
    `worst ${(worst / 0.008).toExponential(1)} of the depth on the plate, ${(worstNode / 0.008).toExponential(1)} on the solve, shares ${least.toFixed(4)} to ${most.toFixed(4)}; quiet ${quiet.map((q) => `${q.name} at ${q.t.toFixed(3)} s, its modes say ${q.want.toFixed(3)}`).join('; ')}`);
}
// ── 8b. An earlier dent keeps settling while another is pressed (PLAN 38r-11) ──
{
  /*
    The spring is the plate's, so it acts on every dent the sheet holds, and a finger pressing one
    place must not stop it pulling at another. Before 38r-11 a live press skipped the spring's keep
    everywhere (the hold was all or nothing), so an earlier dent 25 cells away froze: its drop from
    the spring read 0.00% in every liquid while the press lasted. The hold now keeps from the spring
    only what the finger's own load holds down, and this line asks that the far dent's share of its
    drop that is the spring's (its drop with the spring less its drop without, nine steps at 1/60)
    stays at least seven tenths of what it is with no press at all, at 25 cells and across the
    plate, in all three liquids.

    The press's own run (B alone) is taken off the dent's reach first, so only the earlier dent is
    read. That subtraction is not exact, since the gap the spring acts on goes as its cube and B
    changes the gap near A, so no row reads the whole of its drop with no press.

    Why seven tenths (PLAN 38r-11c). 38r-11 held the sheet only under the fingertip's Gaussian
    (FINGER_SIGMA), and on that hold water at 25 cells kept 63% (1.25 against 1.97), the oil 90%
    and glycerine 96%; the bar stood at a half because no better hold was built. 38r-11b holds
    what the finger's load holds through the sheet's own stiffness (src/lib/sheetHold.ts), and the
    same three rows keep 74% (1.63 against 2.20), 93% and 96%, with 83%, 95% and 97% across the
    plate. Seven tenths sits between the two readings of the worst row: the Gaussian hold put back
    goes red here (main's two sheet files under this script read water at 25 cells 1.25% against
    1.97%), and the built hold clears the bar by four points.
  */
  const L = 192, SP = 0.00048, DEF = stampedDepth(AMOUNT.def), rows = [];
  for (const [where, ax, ay, bx, by] of [['25 cells', 0.35, 0.5, 0.48, 0.5], ['across the plate', 0.30, 0.35, 0.85, 0.85]])
    for (const [name, nu] of Object.entries(LIQUIDS)) {
      const R = kickPress(nu, 0).radii[0] / 128;
      const run = (A, B, sp) => {
        const s = new RhythmSheet(); s.setLiquid(nu);
        const buf = new Float32Array(L * L);
        if (A) { s.press(ax, ay, DEF, 1 / 60); s.step(L, 1 / 60, sp, buf); }
        if (B) s.press(bx, by, DEF, 1);
        else s.step(L, 0, sp, buf);
        const v0 = s.volumeWithin(ax, ay, R);
        for (let n = 0; n < 9; n++) s.step(L, 1 / 60, sp, buf);
        return [v0, s.volumeWithin(ax, ay, R)];
      };
      const drop = (B, sp) => { const a = run(true, B, sp), b = B ? run(false, true, sp) : [0, 0]; return 1 - (a[1] - b[1]) / (a[0] - b[0]); };
      rows.push({ where, name, free: drop(false, SP) - drop(false, 0), pressed: drop(true, SP) - drop(true, 0) });
    }
  check('an earlier dent keeps settling on the spring while another is pressed: 25 cells away and across the plate, in every liquid, at least seven tenths of the spring\'s share of its drop with no press',
    rows.every((r) => r.free > 0.01 && r.pressed >= 0.7 * r.free),
    rows.map((r) => `${r.name} ${r.where} ${(100 * r.pressed).toFixed(2)}% against ${(100 * r.free).toFixed(2)}%`).join(', '));
}
// Its cost, printed: the app pays this each step while the sheet moves.
{
  const s = new RhythmSheet(); s.setLiquid(LIQUIDS['the default oil']);
  const buf = new Float32Array(192 * 192);
  for (let k = 0; k < 120; k++) { if (k % 30 === 0) s.press(0.3 + (k % 7) * 0.05, 0.4, 0.008, T); s.step(192, 1 / 60, 0.00048, buf); }
  const t0 = performance.now();
  for (let k = 0; k < 300; k++) { if (k % 30 === 0) s.press(0.3 + (k % 7) * 0.05, 0.6, 0.008, T); s.step(192, 1 / 60, 0.00048, buf); }
  console.log(`  --   the sheet costs ${((performance.now() - t0) / 300).toFixed(2)} ms a step in node on the app's 192 plate, a kick every half second`);
}

if (!process.env.SHEET_NODE) {
  const { openLab } = await import('./lab.mjs');
  // The default oil: its viscosity, its bending length in plate widths, and the stamped bowl's radius on the lab's 192 (27f-3).
  const oilSheet = new RhythmSheet(); oilSheet.setLiquid(LIQUIDS['the default oil']);
  // The middle a default kick at the middle reaches on it, which the lab's lines are read against.
  const R45 = kickPress(LIQUIDS['the default oil'], 0).radii[0] / 128;
  const DEF_DEPTH = (() => { const k = new RhythmSheet(); k.setLiquid(LIQUIDS['the default oil']); return k.pressVolume(0.5, 0.5, stampedVolume(AMOUNT.def, R45), R45, T); })();
  const OIL = { nu: LIQUIDS['the default oil'], lp: oilSheet.bendingLength(T) / 0.2, stampCells: Math.round(kickPress(LIQUIDS['the default oil'], 0).radii[0] * 1.5) };
  const { page, close } = await openLab();
  const gpuErrors = [];
  page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
  try {
    const r = await page.evaluate(async ({ AMOUNT, NU, T, STEFAN_FILM }) => {
      const lab = window.lab;
      const N = 192, res = {};
      const app = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, gapSpring: 0.00048, turbDetail: 3, meanDensity: 0, maxCurrent: 0.75 / (0.003 * 0.45 * (N - 2)), currentDamp: 0.99 };
      const gapNow = async () => (await lab.squeeze()).gap;
      // The gap's rest on Plate Shape `curve`, as the shader lays it (squeezeUpdate; lib/sheet.ts plateRest), at cell (i, j).
      const restAt = (i, j, curve) => {
        const r2 = Math.min(1, (((i + 0.5) / N - 0.5) ** 2 + ((j + 0.5) / N - 0.5) ** 2) * 4);
        return Math.max(0.004, Math.min(0.06, 0.03 * (1 - curve * (r2 - 0.5) * 2)));
      };
      // The plate's gap against the floor or rest minus the sheet's dent, whichever is higher, worst over the dish, in plate widths.
      const against = async (curve = 0) => {
        const g = await gapNow(), w = lab.sheetHeld();
        let worst = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          if (Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) > 0.47) continue;
          worst = Math.max(worst, Math.abs(g[i + j * N] - Math.max(0.004, restAt(i, j, curve) - (w ? w[i + j * N] : 0))));
        }
        return worst;
      };
      const stepSheet = async (n, over = app, spring = over.gapSpring) => { for (let k = 0; k < n; k++) { lab.sheetStep(1 / 60, spring); lab.flush(over.dt); await lab.step(1, over, true); } };
      // 9 and 10: one kick on the default oil, its gap read held and letting go; the ring's opening against rest.
      await lab.create(N, N);
      lab.flush(); await lab.step(2, app);
      lab.sheetPress(0.5, 0.5, AMOUNT.def, NU.nu, T);
      await stepSheet(9);
      res.heldWorst = await against();
      {
        const g = await gapNow();
        let most = 0;
        for (const v of g) most = Math.max(most, v - 0.03);
        res.ringPlate = most;
      }
      await stepSheet(20);
      res.lettingWorst = await against();
      // The same first steps' changes laid through the press's channel instead: the ceiling cuts the ring.
      {
        await lab.create(N, N);
        lab.flush(); await lab.step(2, app);
        lab.sheetPress(0.5, 0.5, AMOUNT.def, NU.nu, T);
        const keep = [];
        for (let k = 0; k < 9; k++) {
          lab.sheetStep(1 / 60, app.gapSpring);
          // Moved from the sheet's channel to the gap column of the press's deltas.
          lab.sheetAsPress();
          lab.flush(app.dt); await lab.step(1, app, true);
        }
        const g = await gapNow();
        let most = -1;
        for (const v of g) most = Math.max(most, v - 0.03);
        res.ringPress = most;
      }
      /*
        11: a dozen kicks about the middle half, every half second, then let go with no spring, on
        the flat plate and on the domes whose middle rests on the floor (Plate Shape −1) and near it
        (−0.5), each read against its own rest. On −1 the dish's middle is the floor itself, where a
        kick has no room at all, and a dent's inner flank closes more than the gap has.
      */
      const dozen = async (curve, opts = {}) => {
        const still = { ...app, gapSpring: 0, plateCurve: curve };
        await lab.create(N, N);
        lab.flush(); await lab.step(2, still);
        let seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) - 0.5;
        for (let k = 0; k < 12; k++) {
          lab.sheetPress(0.5 + rnd() * 0.5, 0.5 + rnd() * 0.5, opts.amount ?? AMOUNT.def, NU.nu, T, curve, opts.room ?? true);
          await stepSheet(30, still, 0);
        }
        const kicksWorst = await against(curve);
        // Let go: the sheet goes on relaxing; read when the last kick is twenty seconds gone, in steps of a second of plate time.
        for (let k = 0; k < 20; k++) { lab.sheetStep(1, 0); lab.flush(still.dt); await lab.step(1, still, true); }
        const g = await gapNow();
        let s = 0, n = 0, most = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          if (Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) > 0.47) continue;
          const d = g[i + j * N] - restAt(i, j, curve);
          s += d; n++; most = Math.max(most, d);
        }
        return { kicksWorst, ratchet: s / n, most, afterWorst: await against(curve) };
      };
      res.dozen = { flat: await dozen(0), domed: await dozen(-1), domedFull: await dozen(-1, { amount: AMOUNT.full }), half: await dozen(-0.5, { amount: AMOUNT.full }) };
      res.kicksWorst = res.dozen.flat.kicksWorst; res.afterWorst = res.dozen.flat.afterWorst; res.ratchet = res.dozen.flat.ratchet;
      /*
        13: the sheet leaves every other press what it does after its hand. A hand press (the
        Press tool's, 12 cells at 0.004) on the default oil with the app's gapMemory, its disc's
        summed dh/dt read for the eleven steps after it; again with a kick's sheet live across
        the plate (at 0.85, 0.85), less what that sheet alone does on the same disc. The two must
        be the same press.

        What a press does after its hand changed under this line (PLAN 18a-5, 2026-11-28). It
        was written when a press left a quarter of a second of remembered closing behind it
        (gapMemory), so the disc's rate read −4.4e2 a step and the line asked for it below zero.
        A thin gap runs no memory now: the film is a Stokes flow, the glass stops closing with
        the hand, and the rate the texel reports is the gap's own change (squeezeUpdate, wgsl/
        fluid/gap.ts), which after a press is the glass coming back up by the film's suction,
        +4.7 summed over the disc. The line stayed asking for a closing and was red on main from
        that merge on, with its 2% holding at 0.21% all the while. So what is asked of the press
        alone is what 18a-5 and 38l say it does: the dent landed (the disc's mean at least half
        the press's 0.004 under rest; 0.0031 a step after it), and its disc opening at Stefan's
        rate, worked out here from the gap each step began with, cell by cell, as squeezeUpdate
        states the law: (rest − h)(1 − (1 − s)^((h/h_s)³)) a step, to 1% (0.009%). Not at the
        rate the disc's own gap changes by between two reads: the texel's rate and its gap are
        one sum in the shader, equal by construction (the check-skeptic), so that would hold of
        any press at all. The 2% is as it was, and it still has something to catch: with the
        suction skipped wherever the sheet lays a change (every cell while a kick is live; the
        27% of squeezeUpdate's comment), the press's return beside a kick reads 95% off.
      */
      {
        const mem = { ...app, gapMemory: Math.pow(0.5, app.dt / 0.22) };
        const px = Math.round(0.3 * N), py = Math.round(0.35 * N), pr = 12;
        const after = async (hand, sheet) => {
          await lab.create(N, N);
          lab.flush(); await lab.step(2, mem);
          if (sheet) lab.sheetPress(0.85, 0.85, AMOUNT.def, NU.nu, T);
          lab.sheetStep(1 / 60, mem.gapSpring);
          if (hand) lab.squish(px, py, pr, 0.004, 0, 'press', 0, true);
          lab.flush(mem.dt); await lab.step(1, mem, true);
          const disc = (f) => { let s = 0; for (let j = py - pr; j <= py + pr; j++) for (let i = px - pr; i <= px + pr; i++) if ((i - px) ** 2 + (j - py) ** 2 <= pr * pr) s += f[i + j * N]; return s; };
          // Stefan's opening over one step from the gap `g` it began with, in the rate's units (squeezeUpdate; rest 0.03 on the flat plate).
          const stefan = (g) => { const x = Math.min(2, Math.max(0, g / 0.03)) / STEFAN_FILM; return (0.03 - g) * (1 - Math.pow(1 - mem.gapSpring, x * x * x)) / mem.dt; };
          let before = await gapNow();
          const dent = disc(before.map((g) => 0.03 - g)) / disc(before.map(() => 1));
          const rows = [], law = [];
          for (let k = 0; k < 11; k++) {
            lab.sheetStep(1 / 60, mem.gapSpring);
            lab.flush(mem.dt); await lab.step(1, mem, true);
            const { rate, gap } = await lab.squeeze();
            rows.push(disc(rate)); law.push(disc(before.map(stefan)));
            before = gap;
          }
          return { rows, law, dent };
        };
        const alone = await after(true, false), sheetOnly = await after(false, true), both = await after(true, true);
        res.memory = { alone: alone.rows, law: alone.law, dent: alone.dent, withSheet: both.rows.map((v, k) => v - sheetOnly.rows[k]), sheetOnly: sheetOnly.rows };
      }
      // 12: the far field under an off-centre kick, held: the solved sheet against the stamped bowl at the same depth.
      {
        const lp = NU.lp, cx = 0.4, cy = 0.45;
        const far = async () => {
          const v = await lab.field('vel');
          let s = 0, n = 0;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const x = (i + 0.5) / N, y = (j + 0.5) / N;
            if (Math.hypot(x - 0.5, y - 0.5) > 0.45 || Math.hypot(x - cx, y - cy) < 4 * lp) continue;
            s += Math.hypot(v[(i + j * N) * 4], v[(i + j * N) * 4 + 1]); n++;
          }
          return s / Math.max(1, n);
        };
        await lab.create(N, N);
        lab.flush(); await lab.step(2, app);
        lab.sheetPress(cx, cy, AMOUNT.def, NU.nu, T);
        let sheet = 0;
        for (let k = 0; k < 9; k++) { lab.sheetStep(1 / 60, app.gapSpring); lab.flush(app.dt); await lab.step(1, app, true); sheet += await far(); }
        await lab.create(N, N);
        lab.flush(); await lab.step(2, app);
        lab.squish(Math.round(cx * N - 0.5), Math.round(cy * N - 0.5), NU.stampCells, AMOUNT.def, 0, 'press', 0, true);
        lab.flush(app.dt);
        let stamp = 0;
        for (let k = 0; k < 9; k++) { await lab.step(1, app, k === 0); stamp += await far(); }
        res.far = { sheet: sheet / 9, stamp: stamp / 9 };
      }
      return res;
    }, { AMOUNT, T, NU: OIL, STEFAN_FILM });
    const depth = DEF_DEPTH;
    check('the plate\'s gap is the solve\'s, cell for cell: rest minus the sheet\'s dent, held, letting go and after a dozen kicks, to 1% of a dent\'s depth',
      Math.max(r.heldWorst, r.lettingWorst, r.kicksWorst, r.afterWorst) < 0.01 * depth,
      `worst ${(100 * r.heldWorst / depth).toFixed(3)}% held, ${(100 * r.lettingWorst / depth).toFixed(3)}% letting go, ${(100 * r.kicksWorst / depth).toFixed(3)}% after twelve kicks, ${(100 * r.afterWorst / depth).toFixed(3)}% let go`);
    check('the ring stands past rest on the plate, at least a twentieth of a dent, and laid as a press it is cut at rest', r.ringPlate > 0.05 * depth && r.ringPress <= 1e-6,
      `${(100 * r.ringPlate / depth).toFixed(1)}% of the dent's depth through the sheet's channel, ${(100 * Math.max(0, r.ringPress) / depth).toFixed(2)}% through the press's`);
    check('no ratchet: a dozen kicks and twenty seconds let go with no spring, the dish\'s mean gap back within 1% of a dent\'s depth', Math.abs(r.ratchet) < 0.01 * depth,
      `mean ${(r.ratchet >= 0 ? '+' : '') + (100 * r.ratchet / depth).toFixed(3)}% of a dent`);
    const pc = (v) => `${v >= 0 ? '+' : ''}${(100 * v / depth).toFixed(3)}%`;
    const domes = [['Plate Shape −1', r.dozen.domed], ['−1 at full', r.dozen.domedFull], ['−0.5 at full', r.dozen.half]];
    /*
      Before the floor kept what it refused, and before a kick was held to the dome's rest under it
      (the review of #452): at Plate Shape −1 the middle ended 100.4% of a dent past rest and the
      mean +10.4% (+13.5% at full); at −0.5 at full, 44.8% and +2.2%.
    */
    check('on a dome too, the gap is the solve\'s and nothing ratchets: Plate Shape −1 and −0.5, a dozen kicks, the gap the floor or the dome\'s rest minus the dent cell for cell to 1% of a dent, and let go every cell and the mean back within 1%',
      domes.every(([, d]) => Math.max(d.kicksWorst, d.afterWorst) < 0.01 * depth && Math.abs(d.ratchet) < 0.01 * depth && d.most < 0.01 * depth),
      domes.map(([name, d]) => `${name}: worst ${pc(d.kicksWorst)} kicking, ${pc(d.afterWorst)} let go, mean ${pc(d.ratchet)}, most open ${pc(d.most)}`).join('; '));
    {
      const m = r.memory;
      const worst = Math.max(...m.alone.map((v, k) => Math.abs(m.withSheet[k] - v) / Math.abs(v)));
      const lawWorst = Math.max(...m.alone.map((v, k) => Math.abs(m.law[k] - v) / Math.abs(m.law[k])));
      check('the sheet leaves every other press its return: what a hand press\'s disc does after it (a dent at least half the press deep, opening at Stefan\'s rate from its own gap, to 1%), step by step over eleven steps, within 2% of the same press\'s with no sheet, with a kick\'s sheet live elsewhere on the plate',
        m.dent > 0.002 && m.alone.every((v) => v > 0) && lawWorst < 0.01 && worst < 0.02,
        `alone ${m.alone.slice(0, 4).map((v) => v.toExponential(2)).join(', ')} … on a dent ${m.dent.toFixed(4)} deep (Stefan's law from its gap ${m.law.slice(0, 4).map((v) => v.toExponential(2)).join(', ')} …, ${(100 * lawWorst).toFixed(3)}% apart); with the sheet, less its own ${m.withSheet.slice(0, 4).map((v) => v.toExponential(2)).join(', ')} … (worst ${(100 * worst).toFixed(2)}%; the sheet alone there ${m.sheetOnly[0].toExponential(1)})`);
    }
    /*
      The stamp laid its whole bowl in the kick's first step and sent it all out through the film
      to the rim; the sheet spreads its press over the hold, and keeps some of it in its ring. At
      the same liquid pushed out (pressVolume) the far plate moves 0.43 as fast as under the stamp
      while the finger is down; pressed only to the stamp's middle depth, a first cut, it was 0.30.
    */
    check('the far plate\'s liquid stays quieter: past 4ℓ from a held kick it moves under half as fast as the stamped bowl drives it there, the same liquid pushed out', r.far.sheet < r.far.stamp / 2,
      `${r.far.sheet.toExponential(2)} against the stamp's ${r.far.stamp.toExponential(2)} (${(r.far.sheet / r.far.stamp).toFixed(3)})`);
  } finally {
    await close();
  }
  check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 2).join(' | '));
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} ok${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed.length ? 1 : 0);
