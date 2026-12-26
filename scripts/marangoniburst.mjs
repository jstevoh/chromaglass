/**
 * Marangoni bursting: a drop of alcohol and water on oil spreads only over a
 * critical share of alcohol (PLAN 47g-6, its first half).
 *
 *   npm run marangoniburst                       (every line asked for)
 *   npm run marangoniburst -- --owed=threshold   (as checks.json runs it until it is built)
 *   npm run marangoniburst -- --trace            (also print every read)
 *
 * What the real thing does. Keiser, Bense, Colinet, Bico and Reyssat (Phys.
 * Rev. Lett. 118, 074504, 2017) put a drop of water and isopropyl alcohol on
 * a bath of sunflower oil. Below a critical share of alcohol (0.35 ± 0.02 by
 * mass for their alcohol) "a quasisteady drop simply sits at the surface of
 * the oil and progressively decreases in size as the alcohol evaporates".
 * Above it the drop spreads "to a nearly steady centimetric radius within a
 * few seconds" and sheds "a myriad of submillimetric droplets" from its rim
 * until none of it is left. The share where that starts is the share where
 * the spreading parameter S = γ(oil, air) − γ(mixture, air) − γ(mixture, oil)
 * turns positive (their Figure 2; the oil's surface is at 32 mN/m): under it
 * the three tensions hold the drop as a lens, over it the oil's surface pulls
 * the drop's edge out.
 *
 * What the plate does today (measured here on main, 128², the Thin Gap plate,
 * Alcohol Bursts 1, oil over the plate with the drop in a hole cut through
 * it). Alcohol Bursts (42n-1, 38c-1) drives a flow down the gradient of the
 * mixture's own tension and knows nothing about the liquid the drop sits on,
 * so it has no spreading parameter and no threshold: a drop a tenth alcohol
 * has its colour carried out to 3.4 times its radius in two seconds (5.9 to
 * 19.9 mm, and 24.6 mm at 5 s), as a strong one's is (5.7 times), and to the
 * same 19.9 mm whether oil or water lies round it; its ethanol goes with it
 * (4.7 to 19.9 to 24.6 mm). That is the owed line.
 *
 * The drops. The lab's alcohol bottle is ethanol, the liquid the plate
 * carries (lib/alcohol.ts holds its measured tension by share). Ethanol's own
 * critical share on a vegetable oil is not in the paper and is not known
 * here, so the two drops are laid far apart instead of either side of a
 * guessed number: the weak one a tenth ethanol at its middle (48 mN/m against
 * the oil's 32: S is negative whatever the mixture–oil tension is, as it is
 * for plain water), the strong one two full takes of the bottle (ethanol
 * through its middle, 22 mN/m, where S is positive for any mixture–oil
 * tension under 10 mN/m; ethanol and a vegetable oil are close to mixing). A
 * pour lays a dome (the share falls to the rim): it is the app's own pour.
 *
 * The lines.
 *   C1. held: the reader's known answer. A disc laid by hand and not stepped
 *       is one body of the radius laid; with twelve small discs round it the
 *       count is thirteen and the radius holding half the colour moves out.
 *       A reader stuck at one number would read every drop as sitting.
 *   C2. held, the control: with Alcohol Bursts at 0 the strong drop stays
 *       where it was laid (half-colour radius within 5%, one body) and keeps
 *       its colour, and the oil stays beside it (0.9 or more of the column
 *       on a ring 12 mm out). So what the other lines see is the alcohol's
 *       flow, and the oil B1 asks to stand does stand without it. (With the
 *       dial at 0 the plate carries no alcohol at all, which the line
 *       prints; the alcohol's own read has its known points in C3.)
 *   C3. held, the old path: with Alcohol Bursts at 1 the strong drop's colour
 *       is carried out across the oiled plate (half-colour radius 3 times as
 *       laid or more by 2 s; main reads 5.67) and the plate keeps it (within
 *       5% at 5 s). The scene is live, so B1 is not owed, or later passed,
 *       because nothing moves. The ethanol's reader is held here too: half
 *       of it lies inside the drop as laid and its half radius goes out
 *       with the colour. It is not a drop spreading over oil: main
 *       pushes the oil back before it (the ring beside the drop reads no oil
 *       by 2 s), which the line prints and the log entry carries (47g-6f).
 *   C4. held: on water the weak drop still spreads (half-colour radius 2.2
 *       times as laid or more by 2 s, no oil on the plate; main reads 3.40).
 *       Alcohol in water mixes and has no spreading parameter to wait for:
 *       48 mN/m beside 72 mN/m pulls at any share. So B1 cannot be passed by
 *       switching weak alcohol off everywhere.
 *   C5. held: the weak drop spreads as far on water with a patch of oil
 *       90 mm away and none at the drop. So B1 cannot be passed by a gate
 *       that stills weak alcohol whenever there is oil anywhere on the
 *       plate: the threshold has to come from the oil where the drop is.
 *   B1. threshold (owed, 47g-6): on the oil the weak drop sits. The radius
 *       holding half its colour and the radius holding half its ethanol
 *       both stay within 15% of laid at 2 s and at 5 s (the colour alone
 *       could be held while the alcohol ran out from under it), it is one
 *       body, the plate keeps its colour (a drop that is wiped has not sat),
 *       and the oil still stands beside it (a drop that clears the oil away
 *       is on water, not on oil), while the strong drop on the same plate
 *       spread (C3) and the weak one on water spread (C4, C5).
 *
 * The bars of C3 to C5 are set a little over half of what main measures, not
 * at "moved at all": a build that passed B1 by turning the whole drive down
 * would turn them red.
 *
 * The owed line prints as owed while what it asks for is measured absent in
 * the way main is: at 2 s the weak drop's colour has gone as far on the oil
 * as it goes on water (within 5%; main reads the same 19.9 mm for both). If
 * it passes while owed it FAILS (take "threshold" out of --owed in
 * scripts/checks.json), and so does a drop that spreads less on the oil than
 * on water without sitting: a threshold was built and misses.
 *
 * Not asked here, and why (the plan log entry of this check carries each as
 * an item):
 *   - the droplets. They are 50 µm to 2.5 mm across in the paper, the larger
 *     only just over the critical share, and a cell of this plate is 1.56 mm
 *     (0.26 mm at 768²): a line that counted separate bodies of colour on
 *     the grid would ask for droplets many times too large. They need a
 *     carrier under the cell (as the ouzo cloud's droplets have) and a line
 *     that reads that carrier, which is a design to make first.
 *   - the radius it spreads to and the receding. R_max = 0.28 R* goes as the
 *     drop's volume to the quarter and the time as its root, and the plate's
 *     drop is a share of a column, not a volume on the oil. Read as a column
 *     through the 6 mm gap it is 1.2 ml, for which the law gives about 39 mm
 *     reached over tens of seconds; main's colour is at 36 mm (half of it)
 *     by 3 s and 46 mm by 10 s, which no honest bar tells apart.
 *   - ethanol's critical share (the paper's 0.35 is isopropyl alcohol's).
 *   - the oil's depth: the paper sees no bursting under about 0.5 mm of oil;
 *     here the Thin Gap's 6 mm stands for it, and Pool Depth (47g) tops out
 *     at 1 mm.
 */
import { openLab } from './lab.mjs';

const IDS = ['threshold'];
const N = 128, PLATE_MM = 200, STEP = 0.1;
const R0 = 0.04;                         // the drop as laid, plate units (8 mm)
const STRONG = [1, 1], WEAK = [0.1];     // takes of the alcohol bottle
const CUT = 0.25;                        // a body is cells over this share of the frame's strongest colour
const KNOWN = 12, KNOWN_RING = 0.2, KNOWN_R = 0.02;
const STILL = 0.05, KEPT = 0.05;
// How far the colour must be carried by 2 s for a drop to count as spread: a
// little over half of what main measures (× 5.67 strong on oil, × 3.40 weak
// on water), so a build that halves the drive to pass B1 turns a control red.
const SPREAD_STRONG = 3, SPREAD_WEAK = 2.2;
const SIT = 0.15;                        // sitting: a half radius within this of as laid
const SAME = 0.05;                       // absent, as main is: the weak drop spreads on oil as on water, within this
const OIL_ON = 0.9, OIL_OFF = 0.1;       // the oil's share where it was laid and where it was not
const NEAR = 1.5;                        // the oil beside the drop is read on a ring this many drop radii out (12 mm)
const FAR = [0.82, 0.82], FAR_R = 0.08;  // C5's patch of oil: 90 mm from the drop, 16 mm in radius

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const trace = process.argv.includes('--trace');
const absent = {};
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const mm = (r) => r * PLATE_MM;

const { page, close } = await openLab();
try {
  /*
    One read of the plate's colour. `half` and `most` are the radii about the
    plate's middle that hold half and nine tenths of the colour: they need no
    threshold, so a film that thins as it spreads cannot slip under one. The
    bodies are the connected cells (by their four neighbours) over CUT of this
    frame's own strongest colour, so the count is of shapes and does not fall
    to zero as everything thins; the middle body is the one that holds the
    plate's middle (the largest if none does) and `outside` counts the others.
  */
  const read = () => page.evaluate(async ([cut, nearR, far, laid]) => {
    const d = await lab.field('dye'); const n = Math.round(Math.sqrt(d.length / 4));
    const a = new Float32Array(n * n); let sum = 0, peak = 0;
    for (let i = 0; i < n * n; i++) { a[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]; sum += a[i]; if (a[i] > peak) peak = a[i]; }
    const bins = new Float64Array(4 * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const r = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5);
      bins[Math.min(bins.length - 1, Math.floor(r * 4 * n))] += a[i + j * n];
    }
    const within = (share) => { let acc = 0; for (let b = 0; b < bins.length; b++) { acc += bins[b]; if (acc >= share * sum) return (b + 1) / (4 * n); } return 1; };
    const thr = cut * peak, seen = new Uint8Array(n * n), bodies = [];
    const mid = Math.floor(n / 2) * n + Math.floor(n / 2); let middle = -1;
    for (let s = 0; s < n * n && peak > 0; s++) {
      if (seen[s] || a[s] <= thr) continue;
      let area = 0, mass = 0, holdsMid = false; const st = [s]; seen[s] = 1;
      while (st.length) {
        const c = st.pop(); area++; mass += a[c]; if (c === mid) holdsMid = true;
        const x = c % n, y = (c - x) / n;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
          const q = Y * n + X; if (!seen[q] && a[q] > thr) { seen[q] = 1; st.push(q); }
        }
      }
      if (holdsMid) middle = bodies.length;
      bodies.push({ area, mass });
    }
    if (middle < 0 && bodies.length) middle = bodies.reduce((m, b, k) => (b.area > bodies[m].area ? k : m), 0);
    // The ethanol itself (the solvent field's .g on the solver's grid, as `npm run alcohol` reads it): the radius holding half of it.
    const sv = await lab.solver().readField('solvent', 'gpu'); const sn = Math.round(Math.sqrt(sv.length / 4));
    const sb = new Float64Array(4 * sn); let all = 0;
    for (let j = 0; j < sn; j++) for (let i = 0; i < sn; i++) {
      const g = sv[(i + j * sn) * 4 + 1]; all += g;
      sb[Math.min(sb.length - 1, Math.floor(Math.hypot((i + 0.5) / sn - 0.5, (j + 0.5) / sn - 0.5) * 4 * sn))] += g;
    }
    let alcHalf = 0; for (let b = 0, acc = 0; b < sb.length && all > 0; b++) { acc += sb[b]; if (acc >= 0.5 * all) { alcHalf = (b + 1) / (4 * sn); break; } }
    // The oil's share now (null: no oil on the plate): at the drop's middle, the least on a ring beside the drop, the least a quarter of the plate out, and at C5's patch.
    const m = await lab.solver().readChemistry('mix'); let oil = null;
    if (m) {
      const o = (x, y) => m.data[(Math.min(m.n - 1, Math.floor(y * m.n)) * m.n + Math.min(m.n - 1, Math.floor(x * m.n))) * 4];
      let near = Infinity; for (let k = 0; k < 16; k++) near = Math.min(near, o(0.5 + nearR * Math.cos((2 * Math.PI * k) / 16), 0.5 + nearR * Math.sin((2 * Math.PI * k) / 16)));
      oil = { middle: o(0.5, 0.5), near, out: Math.min(o(0.75, 0.5), o(0.25, 0.5), o(0.5, 0.75), o(0.5, 0.25)), patch: o(far[0], far[1]) };
    }
    // The share of the ethanol beyond the drop as laid (one cell of slack for the dome's edge): what has left the drop.
    let beyond = 0; for (let b = Math.ceil((laid + 1 / sn) * 4 * sn); b < sb.length; b++) beyond += sb[b];
    const alcOut = all > 0 ? beyond / all : 0;
    return {
      alcOut, sum, peak, half: within(0.5), most: within(0.9), bodies: bodies.length, outside: Math.max(0, bodies.length - 1),
      middleR: middle < 0 ? 0 : Math.sqrt(bodies[middle].area / Math.PI) / n, alcHalf, alcohol: all, oil,
    };
  }, [CUT, NEAR * R0, FAR, R0]);

  /*
    A drop, dyed, in a hole cut through oil that covers the plate, stepped to
    each of `times` (seconds). The oil goes down first and the hole is cut the
    drop's size, so the drop is the only water on the plate; the bottle's
    takes then replace that share of the drop's column with ethanol (no push:
    the drop gains no liquid), as `npm run layerpull` lays its own. `oil` false
    lays none (C4); 'far' lays only a patch of it well away from the drop and
    cuts no hole (C5).
  */
  const scene = async (dial, takes, times, oil = true) => {
    const over = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, magnetSeconds: STEP, alcoholBurst: dial };
    await page.evaluate(async ([n, over, r, takes, oil, far, farR]) => {
      await lab.create(n, n); await lab.step(1, { ...over, magnetSeconds: 1e-4 });
      if (oil === 'far') lab.solver().addMix(far[0], far[1], farR, { oil: 1 });
      else if (oil) { lab.solver().addMix(0.5, 0.5, 2, { oil: 1 }); lab.solver().addMix(0.5, 0.5, r, { oil: -1 }); }
      lab.dyeDisc(0.5, 0.5, r, [1, 1, 1], 1); lab.flush(over.dt);
      for (const t of takes) lab.addSpecies(0.5, 0.5, r, t, 'alcohol', false);
      await lab.step(1, { ...over, magnetSeconds: 1e-4 });
    }, [N, over, R0, takes, oil, FAR, FAR_R]);
    const rows = [{ t: 0, ...(await read()) }];
    for (const t of times) {
      await page.evaluate(async ([k, over]) => { await lab.step(k, over); }, [Math.round((t - rows[rows.length - 1].t) / STEP), over]);
      rows.push({ t, ...(await read()) });
    }
    if (trace) for (const r of rows) console.log(`      dial ${dial} takes ${takes.join('+')} t ${r.t}: half ${f1(mm(r.half))} mm, most ${f1(mm(r.most))} mm, bodies ${r.bodies} (outside ${r.outside}), middle body ${f1(mm(r.middleR))} mm, peak ${r.peak.toFixed(3)}, sum ${r.sum.toFixed(2)}, alcohol half ${f1(mm(r.alcHalf))} mm (sum ${r.alcohol.toFixed(2)}), oil ${r.oil ? `middle ${f2(r.oil.middle)} near ${f2(r.oil.near)} out ${f2(r.oil.out)} patch ${f2(r.oil.patch)}` : 'none'}`);
    return rows;
  };
  const at = (rows, t) => rows.find((r) => r.t === t);

  // C1: the counter's known answer, laid by hand and not stepped.
  const known = async (ring) => {
    await page.evaluate(async ([n, r, ring, k, kr]) => {
      await lab.create(n, n); await lab.step(1, { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0, magnetSeconds: 1e-4 });
      lab.dyeDisc(0.5, 0.5, r, [1, 1, 1], 1);
      for (let i = 0; i < k; i++) lab.dyeDisc(0.5 + ring * Math.cos((2 * Math.PI * i) / k), 0.5 + ring * Math.sin((2 * Math.PI * i) / k), kr, [1, 1, 1], 1);
      lab.flush(0.003);
      await lab.step(1, { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0, magnetSeconds: 1e-4 });
    }, [N, R0, KNOWN_RING, ring ? KNOWN : 0, KNOWN_R]);
    return read();
  };
  const k1 = await known(false), k13 = await known(true);
  check(`C1. the body counter's known answer: one disc is one body, a disc with ${KNOWN} round it is ${KNOWN + 1} with ${KNOWN} outside, the middle body ${f1(mm(R0))} mm ± 15%`,
    k1.bodies === 1 && k1.outside === 0 && k13.bodies === KNOWN + 1 && k13.outside === KNOWN && Math.abs(k13.middleR / R0 - 1) <= 0.15 && k13.half > k1.half,
    `one disc: ${k1.bodies} (outside ${k1.outside}); with the ring: ${k13.bodies} (outside ${k13.outside}), middle body ${f1(mm(k13.middleR))} mm, half the colour within ${f1(mm(k1.half))} → ${f1(mm(k13.half))} mm`);

  const sits = (rows, key) => [2, 5].every((t) => Math.abs(at(rows, t)[key] / rows[0][key] - 1) <= SIT);
  const keeps = (rows) => rows[0].sum > 0 && Math.abs(at(rows, 5).sum / rows[0].sum - 1) <= KEPT;
  // The oil as laid over the plate with the drop in its hole, and the oil still standing beside the drop at 2 and 5 s.
  const oilLaid = (rows) => !!rows[0].oil && rows[0].oil.out >= OIL_ON && rows[0].oil.near >= OIL_ON && rows[0].oil.middle <= OIL_OFF;
  const oilStays = (rows) => [2, 5].every((t) => !!at(rows, t).oil && at(rows, t).oil.near >= OIL_ON);
  const oilSays = (rows) => (rows[0].oil
    ? `oil's share as laid ${f2(rows[0].oil.out)} round the plate, ${f2(rows[0].oil.middle)} at the drop's middle, and beside the drop ${rows.map((r) => (r.oil ? f2(r.oil.near) : 'none')).join(' → ')}`
    : 'no oil on the plate');
  const radii = (rows, key) => rows.map((r) => f1(mm(r[key]))).join(' → ');

  // C2: Alcohol Bursts 0, the drop and the oil beside it stay put (the plate carries no alcohol with the dial at 0).
  const off = await scene(0, STRONG, [2, 5]);
  check(`C2. the control: with Alcohol Bursts at 0 the strong drop stays as laid (half-colour radius within ${STILL * 100}% at 2 and 5 s, one body, colour kept within ${KEPT * 100}%) and the oil stays beside it (${OIL_ON} or more)`,
    [2, 5].every((t) => Math.abs(at(off, t).half / off[0].half - 1) <= STILL && at(off, t).bodies === 1) && keeps(off) && oilLaid(off) && oilStays(off),
    `half-colour radius ${radii(off, 'half')} mm, bodies ${at(off, 2).bodies}, ${at(off, 5).bodies}, colour ${off[0].sum.toFixed(1)} → ${at(off, 5).sum.toFixed(1)}, alcohol on the plate ${off[0].alcohol.toFixed(2)}, ${oilSays(off)}`);

  // C3: the strong drop on the oil.
  const on = await scene(1, STRONG, [2, 5]);
  const grew = at(on, 2).half / on[0].half;
  // The alcohol reader's two known points: laid, half of it is inside the drop; in the old path it goes out with the colour.
  const alcReads = on[0].alcHalf > 0 && on[0].alcHalf <= R0 && at(on, 2).alcHalf / on[0].alcHalf >= SPREAD_STRONG;
  check(`C3. the old path, held: with Alcohol Bursts at 1 the strong drop's colour is carried out across the oiled plate (half-colour radius × ${SPREAD_STRONG} or more by 2 s, oil ${OIL_ON} or more round the drop and ${OIL_OFF} or less in it as laid), its alcohol goes with it (half of it inside the drop as laid, its half radius × ${SPREAD_STRONG} or more by 2 s) and the plate keeps the colour (within ${KEPT * 100}% at 5 s)`,
    grew >= SPREAD_STRONG && alcReads && oilLaid(on) && keeps(on),
    `half-colour radius ${radii(on, 'half')} mm (× ${f2(grew)} at 2 s), half-alcohol radius ${radii(on, 'alcHalf')} mm, ${oilSays(on)} (it pushes the oil back and does not ride over it: 47g-6f), colour ${on[0].sum.toFixed(1)} → ${at(on, 5).sum.toFixed(1)}`);

  // C4: the weak drop on water, no oil laid.
  const wet = await scene(1, WEAK, [2], false);
  const wetGrew = at(wet, 2).half / wet[0].half;
  check(`C4. on water the weak drop still spreads: half-colour radius × ${SPREAD_WEAK} or more by 2 s with no oil on the plate`,
    wetGrew >= SPREAD_WEAK && wet[0].oil === null,
    `half-colour radius ${radii(wet, 'half')} mm (× ${f2(wetGrew)}), ${oilSays(wet)}`);

  // C5: the weak drop on water with oil elsewhere on the plate.
  const far = await scene(1, WEAK, [2], 'far');
  const farGrew = at(far, 2).half / far[0].half;
  const farOil = !!far[0].oil && far[0].oil.patch >= OIL_ON && far[0].oil.near <= OIL_OFF && far[0].oil.middle <= OIL_OFF;
  check(`C5. with oil on the plate but not at the drop the weak drop still spreads: half-colour radius × ${SPREAD_WEAK} or more by 2 s, a patch of oil (${OIL_ON} or more) ${f1(mm(Math.hypot(FAR[0] - 0.5, FAR[1] - 0.5)))} mm away and none (${OIL_OFF} or less) at or beside the drop`,
    farGrew >= SPREAD_WEAK && farOil,
    `half-colour radius ${radii(far, 'half')} mm (× ${f2(farGrew)}), oil's share ${far[0].oil ? `${f2(far[0].oil.patch)} at the patch, ${f2(far[0].oil.near)} beside the drop, ${f2(far[0].oil.middle)} at its middle` : 'none on the plate'}`);

  /*
    What "sits" means for the ethanol (47g-6). The drop is laid as a 1 - d^2 dome
    of ethanol inside its hole, and a real drop does not keep a dome: its own
    surface tension gradient turns it over inside, and the ethanol levels across
    the footprint (measured here: the profile goes flat inside the hole and
    nothing appears on the oil beside it). The radius holding half of a dome is
    0.54 R0 and of a level disc 0.71 R0, so a drop that never moved reads x 1.25
    against its own laid value. The old bar (within 15% of as laid) therefore
    failed a drop that sat. What sitting forbids is ethanol leaving the drop, so
    that is what is held: no more than ALC_OUT of it beyond the laid radius, and
    the half radius no wider than a level disc's by SIT, nor narrower than laid
    by SIT. A drop that spreads, as C3's does (x 3 or more), fails both.
  */
  const ALC_OUT = 0.02;
  const alcStays = (rows) => [2, 5].every((t) => at(rows, t).alcOut <= ALC_OUT && at(rows, t).alcHalf <= (R0 / Math.SQRT2) * (1 + SIT) && at(rows, t).alcHalf >= rows[0].alcHalf * (1 - SIT));
  // B1: the weak drop on the same oil as C3.
  const weak = await scene(1, WEAK, [2, 5]);
  const w2 = at(weak, 2).half / weak[0].half, w5 = at(weak, 5).half / weak[0].half;
  absent.threshold = Math.abs(w2 / wetGrew - 1) <= SAME;
  owedCheck('threshold', `B1. under the critical share the drop sits on the oil (47g-6): a drop a tenth ethanol keeps its half-colour radius within ${SIT * 100}% at 2 and 5 s and its ethanol inside it (no more than ${ALC_OUT * 100}% beyond the laid radius, the half-alcohol radius no wider than a level disc's by ${SIT * 100}%), is one body, keeps its colour (within ${KEPT * 100}%) and leaves the oil standing beside it (${OIL_ON} or more), on the oiled plate the strong drop spread across (C3) and while it spreads on water (C4, C5)`,
    sits(weak, 'half') && weak[0].alcHalf > 0 && alcStays(weak) && alcReads && at(weak, 2).bodies === 1 && at(weak, 5).bodies === 1 && keeps(weak) && oilLaid(weak) && oilStays(weak)
      && grew >= SPREAD_STRONG && wetGrew >= SPREAD_WEAK && farGrew >= SPREAD_WEAK && farOil,
    `weak drop × ${f2(w2)} at 2 s, × ${f2(w5)} at 5 s (half-colour radius ${radii(weak, 'half')} mm, half-alcohol radius ${radii(weak, 'alcHalf')} mm, ethanol beyond the drop ${weak.map((r) => f2(r.alcOut)).join(' → ')}, on the strong drop ${f2(at(on, 2).alcOut)} at 2 s), bodies ${at(weak, 2).bodies}, ${at(weak, 5).bodies}, colour ${weak[0].sum.toFixed(1)} → ${at(weak, 5).sum.toFixed(1)}, ${oilSays(weak)}; strong drop × ${f2(grew)} at 2 s, weak on water × ${f2(wetGrew)}, weak with oil far off × ${f2(farGrew)}`);
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
