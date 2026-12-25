/*
  Heat opens a hole in a film (PLAN 25h-1, built by 18f-2).

    npm run heathole
    npm run heathole -- --owed=oil,soap

  What it is about. Surface tension falls as a liquid warms: for water by
  0.164 mN/m for every kelvin between 20 and 60 °C (γ = 1.64e-4 N/m/K, from
  72.7 mN/m to 66.2). A spot warmed under a lamp or a hot wire therefore pulls
  less hard than the cooler liquid round it, the surface is drawn away from
  it, and whatever lies on the surface goes too. It is the same flow a drop
  of soap starts, with heat in the soap's place, and 60 K is worth about a
  quarter of a full film of soap:

      heat's pull, in the solver's soap units = γ·ΔT / SOAP_DROP
                                              = 1.64e-4 · 60 / 0.035 = 0.28

  On main heat pulls on nothing. `marangoniVel` (src/gpu/wgsl/fluid/oil.ts)
  reads the soap alone, and the alcohol's `tensionDrive` adds alcohol but no
  heat: a spot held at 60 K in an even film of oil leaves it at
  0.500 of 0.500 to the last figure.

  The two known answers, and why there are two:

    oil    An even film of OIL has nothing on the surface to pull back, so
           the warm spot empties, as it does round a drop of soap. A drop of
           0.27 soap is laid on the same film as the control: it opens the
           hole on main today, from 0.500 to 0.026 in half a second. That
           is the reader proven on a hole the solver can already make.

    soap   An even film of SOAP does pull back. As it thins over the warm
           spot the bare water there pulls harder, and it stops where the
           two are equal. There the whole surface has one tension:

               θ + γ·T / SOAP_DROP = the same everywhere

           so the film left at each point is known from the temperature
           there, with nothing fitted: 0.5 thins to 0.22 over 58.5 K. The
           check reads the plate's own temperature, cell by cell across the
           spot, and holds the film to the law from both sides. That is
           what tells a pull of the right strength from one merely in the
           right direction: a pull a quarter too strong opens the oil just
           as well, and misses here by 0.071 of a 0.02 bar. The right one
           misses by 0.004. A film too thin to balance, 0.15 against 0.27,
           clears altogether.

           The dial (Soap Bursts) sets how hard surface tension pulls on
           the plate, heat's and soap's alike, so the balance is the same
           at every setting and only slower to reach. The law is read at 1
           and again at 0.5: heat added without the dial is right at 1 and
           empties the film at 0.5 (0.00 where 0.23 balances).

           It is read after 40 steps, two thirds of a second, and 60 at
           half the dial. The flow overshoots on the way (0.12 at ten
           steps, before the push back arrives) and settles by thirty.

  Alcohol, in two of the runs. With ethanol in the liquid the solver works
  the pull out in another place (`tensionDrive`, src/gpu/wgsl/fluid/alcohol.ts)
  where the dial multiplies the soap itself, so heat wants adding twice and
  can be missing or undialled in either. The film at Soap Bursts 0 and the
  thin soap film are run with a trace of alcohol under them, 1e-4 of a full
  pour: enough to take that path, too little to pull. An even layer of 0.05
  was tried and is no even layer for long: it leaves at the dish's rim, and
  what that does to an even film of oil is written in the plan's log.

  The plate is the thin gap the app runs (thinGap 1), 64 cells across. The
  round dish wipes what is laid outside it on the first step, so totals are
  counted from after one. Films are asked to be still within 0.3 of a plate
  of the middle: the dish's rim stirs the last few cells by itself.

  Held on main and after: the control's hole, a film with no heat staying
  even, a heated film staying even with Soap Bursts at 0 (heat's pull is a
  surface tension and rides the same dial), the heat still there when the
  film is read, and every film's total kept.

  What it does not judge: Bénard-Marangoni cells, the honeycomb a layer
  heated evenly from below makes for itself (the other half of 18f-2). They
  want a warm floor and minutes, not a warm spot and a second. Nor does it
  ask an even pool of dissolved DYE to open: a dye through the depth is not
  a film on the surface, and soap.mjs holds that it stays.

  Under a minute on SwiftShader. The lines still owed are named in --owed (the
  way of 50r, as soapfront.mjs): each prints `owed` while heat does nothing
  at all, fails once it does something and misses, and fails once it passes
  until its name is taken out.
*/
import { openLab } from './lab.mjs';

const N = 64;
const GAMMA = 1.64e-4;       // N/m/K, how fast water's surface tension falls with warmth (20 to 60 °C)
const SOAP_DROP = 0.035;     // N/m, what a full film of soap takes off it (src/gpu/fluid/constants.ts)
const SPOT = 0.1;            // the warm spot's radius, of the plate
const KELVIN = 60;
const HALF = 30, SETTLED = 40, SLOW = 60; // steps at 60 Hz
const OPEN = 0.25;           // an oil film of 0.5 has opened when under half of it is left in the middle
const LAW = 0.02;            // the soap's law, either side: 0.02 of a full film, 0.7 mN/m
const REACH = 0.08;          // the law is read this far out from the middle, where the spot is still 20 K or more
const CLEARED = 0.02;
const EVEN = 0.005;          // a film nothing pulls on
const KEPT = 0.0005;
const INNER = 0.3;           // how far out from the middle a film is asked to be still: the dish's rim has a wobble of its own
const WET = 1e-4;            // the even trace of alcohol two of the runs have in the liquid: see the header

const known = ['oil', 'soap'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!known.includes(id)) { console.error(`unknown --owed id "${id}" (known: ${known.join(', ')})`); process.exit(2); }
const checks = [];
const check = (name, ok, detail) => { checks.push(ok); console.log(`${ok ? '  ok  ' : '  FAIL'}  ${name} — ${detail}`); };
const absent = { oil: false, soap: false };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(`  owed  ${name} — ${detail}`);
};
const f3 = (x) => x.toFixed(3);

const { page, close } = await openLab();
try {
  // One film over the whole plate, a warm spot or a drop of soap in the middle, stepped to each count
  // in `at`. Returns the middle row of the film and of the temperature, and the film's mean. One solver,
  // wiped between runs: a fresh one spends twelve seconds building the thin gap's pipelines each time.
  await page.evaluate((n) => lab.create(n, n), N);
  const run = (o) => page.evaluate(async ({ o, N, SPOT }) => {
    const s = lab.solver();
    s.clear();
    const step = (k, seconds) => lab.step(k, { thinGap: 1, surfactantFlow: o.dial ?? 1, alcoholBurst: o.wet ? 1 : 0, magnetSeconds: seconds });
    if (o.wet) {
      // The dial must be up before the pour, or no ethanol is laid (alcoholDial).
      await step(1, 1e-4);
      lab.addSpecies(0.5, 0.5, 6, o.wet, 'alcohol', false);
      lab.flush();
    }
    // Radius 6 plates: the dome's top is flat to under a hundredth of a percent across the dish.
    s.addMix(0.5, 0.5, 6, { [o.film]: o.lay });
    if (o.drop) s.addMix(0.5, 0.5, SPOT, { soap: o.drop });
    // A poured bottle pulls whatever the dial says (38c-2); laid by hand, the pull is the bare dial's.
    s.soapPoured = false;
    lab.flush();
    // The first step wipes what was laid outside the round dish, so a film's total is counted from after
    // one: a ten-thousandth of a second, in which nothing has time to flow. The heat goes in after it.
    await step(1, 1e-4);
    if (o.kelvin) { lab.vel(0.5, 0.5, SPOT, [0, 0, o.kelvin, 0]); lab.flush(); }
    const c = o.film === 'oil' ? 0 : 1;
    const read = async () => {
      const m = await s.readField('mix', 'gpu'), v = await s.readField('vel', 'gpu');
      const n = Math.round(Math.sqrt(m.length / 4)), film = [], warm = [];
      let sum = 0;
      for (let i = 0; i < m.length; i += 4) sum += m[i + c];
      for (let x = 0; x < n; x++) { const k = (x + (n >> 1) * n) * 4; film.push(m[k + c]); warm.push(v[k + 2]); }
      return { n, film, warm, mean: sum / (n * n) };
    };
    const laid = await read(), out = [];
    let done = 0;
    for (const k of o.at) {
      await step(k - done, 1 / 60);
      done = k;
      out.push(await read());
    }
    const v = o.wet ? await s.readField('solvent', 'gpu') : null;
    return { laid, out, alcohol: v ? v[(N / 2 + (N / 2) * N) * 4 + 1] : 0 };
  }, { o, N, SPOT });

  const MID = N / 2;
  const mid = (r) => r.film[MID];
  // Furthest any cell of the middle row has moved from the film as it was laid, inside the rim's own wobble.
  const shift = (r) => Math.max(...r.out.at(-1).film.map((x, i) => (Math.abs(i - MID) <= INNER * N ? Math.abs(x - r.laid.film[i]) : 0)));
  const keptOf = (r) => Math.abs(r.out.at(-1).mean / r.laid.mean - 1);

  const drop = await run({ film: 'oil', lay: 0.5, drop: 0.27, at: [HALF] });
  const cold = await run({ film: 'oil', lay: 0.5, at: [HALF] });
  const off = await run({ film: 'oil', lay: 0.5, kelvin: KELVIN, dial: 0, wet: WET, at: [HALF] });
  const oil = await run({ film: 'oil', lay: 0.5, kelvin: KELVIN, at: [HALF] });
  const soap = await run({ film: 'soap', lay: 0.5, kelvin: KELVIN, at: [SETTLED] });
  const half = await run({ film: 'soap', lay: 0.5, kelvin: KELVIN, dial: 0.5, at: [SLOW] });
  const thin = await run({ film: 'soap', lay: 0.15, kelvin: KELVIN, wet: WET, at: [SETTLED] });

  console.log('the reader, on a hole soap makes');
  check('a drop of soap as strong as 60 K opens an even film of oil within half a second',
    Math.abs(mid(drop.laid) - 0.5) < EVEN && mid(drop.out[0]) < OPEN, `middle ${f3(mid(drop.laid))} to ${f3(mid(drop.out[0]))} (open is under ${OPEN})`);
  check('a film nothing pulls on stays even', shift(cold) < EVEN, `furthest any cell across it moved ${shift(cold).toExponential(1)}`);

  console.log('a warm spot');
  const spots = [off, oil, soap, half, thin].map((r) => r.out.at(-1).warm[MID]);
  check('the spot is still warm when each film is read, and the far rim is not', Math.min(...spots) > 40 && Math.max(...[off, oil, soap, half, thin].map((r) => Math.abs(r.out.at(-1).warm[2]))) < 1,
    `${spots.map((t) => t.toFixed(1)).join(', ')} K in the middle of ${KELVIN} laid`);
  // With alcohol in the liquid the pull is worked out in another place (tensionDrive), where the dial
  // multiplies the soap itself. A run that lost its alcohol would test the plain path twice.
  check('with Soap Bursts at 0 heat moves nothing, with alcohol in the liquid too', shift(off) < EVEN && Math.min(off.alcohol, thin.alcohol) > WET / 2,
    `furthest any cell moved ${shift(off).toExponential(1)}; alcohol at the end ${off.alcohol.toExponential(1)} here, ${thin.alcohol.toExponential(1)} under the thin film below, of ${WET.toExponential(0)} laid`);

  // Heat's pull counts as missing only while it moves no film at all: once any of the four has shifted, both lines are judged.
  const moved = Math.max(shift(oil), shift(soap), shift(half), shift(thin));
  absent.oil = absent.soap = moved < EVEN;

  owedCheck('oil', `${KELVIN} K opens an even film of oil within half a second, as that drop does`, mid(oil.out[0]) < OPEN,
    `middle ${f3(mid(oil.laid))} to ${f3(mid(oil.out[0]))} (open is under ${OPEN})`);

  // The law, at every cell of the middle row out to REACH, from the temperature the plate holds there.
  // Its constant is the film out where the plate is cold (0.3 of a plate from the middle, both sides),
  // read, not assumed: what leaves the spot is spread over the rest. Not at the rim, which wobbles.
  const cells = Math.floor(REACH * N), out = Math.round(INNER * N), PULL = GAMMA / SOAP_DROP;
  const law = (r) => {
    const s = r.out[0], even = (x) => s.film[x] + PULL * s.warm[x], calm = (even(MID - out) + even(MID + out)) / 2;
    let worst = { miss: -1 };
    for (let x = MID - cells; x <= MID + cells; x++) {
      const miss = Math.abs(s.film[x] - Math.max(0, calm - PULL * s.warm[x]));
      if (!(miss <= worst.miss)) worst = { miss, kelvin: s.warm[x] };
    }
    return { miss: worst.miss, says: `${f3(mid(s))} in the middle where ${f3(calm - PULL * s.warm[MID])} balances ${s.warm[MID].toFixed(1)} K, worst miss of ${2 * cells + 1} cells ${f3(worst.miss)} at ${worst.kelvin.toFixed(1)} K` };
  };
  const full = law(soap), slow = law(half);
  owedCheck('soap', `an even film of soap thins over it by exactly what evens the tension out, at Soap Bursts 1 and at half, and a film too thin for that clears`,
    full.miss <= LAW && slow.miss <= LAW && mid(thin.out[0]) < CLEARED,
    `0.5 is ${full.says}; at half ${slow.says} (bar ${LAW}); 0.15 is ${f3(mid(thin.out[0]))} (bar ${CLEARED})`);

  const kept = [drop, cold, off, oil, soap, half, thin].map(keptOf);
  check(`every film's total is kept`, Math.max(...kept) <= KEPT, `worst ${(Math.max(...kept) * 100).toFixed(3)}% over seven runs (bar ${KEPT * 100}%)`);
} finally {
  await close();
}
const failed = checks.filter((ok) => !ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (owed: ${[...owed].join(', ')})` : ''}`);
process.exit(failed ? 1 : 0);
