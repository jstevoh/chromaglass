/**
 * How long two touching drops of Lava Pop's oil take to run into one (PLAN 38h-16av).
 *
 *   npm run joinround                                   the check, at 384² on a real GPU
 *   npm run joinround -- '{"arm":{"oilThickness":0.3}}' [seconds] [steps between reads]
 *
 * In the film of a 1969 dish the waist between two drops is gone about 0.13 s
 * after they touch, and the oval that is left rounds over the next second
 * (three pairs, read a frame at a time at thirty a second). Ours took 1.9 s to
 * lose the waist. Nothing held it: Film Hold has no part once two drops are
 * one body, and the solver's own pace is the thin gap's law (`npm run
 * droplaw`), λR³ = σh²/(2ρ(ν water + ν oil)). The liquids were slow. Lava Pop
 * was poured with both as thick as mineral oil, and only their sum counts.
 *
 * So this lays two pairs just touching (the big one an eighth of the dish
 * wide, the small one a sixteenth), with the look's own liquids, tension and
 * gap and nothing else moving, and times two things: the big pair's narrowest
 * place reaching 0.95 of its drops' width, and the small pair pulling round
 * (its long way under 1.1 of its short way). The control is the same plate
 * with the liquids it had before, and it must fail both asks. The oil must
 * also still be there: a pair that lost its waist by losing oil has not joined.
 *
 * The cloud's software WebGPU takes two to three seconds a step here, so the
 * check needs a real GPU; an arm of its own for 0.2 s at N=256 runs anywhere.
 */
import { openLab } from './lab.mjs';

const given = process.argv[2], CHECK = !given;
const N = Number(process.env.N) || (CHECK ? 384 : 256);
/** The two liquids as Lava Pop had them until 38h-16av: 22 mm²/s round the drops and 50 in them. */
const BEFORE = { gapThickness: 0.45, oilThickness: Math.log10(50) / 3 };
const arms = CHECK ? { shipped: {}, before: BEFORE } : JSON.parse(given);
const SECS = Number(process.argv[3]) || (CHECK ? 1.6 : 2), EVERY = Number(process.argv[4]) || 6;

/** One plate with its two pairs, read every EVERY steps: [seconds, big, small], each { long: length over width, waist, area }. */
async function runArm(page, set) {
  return page.evaluate(async ({ N, set, SECS, EVERY }) => {
    const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, filmHold: 0, ...set, dt: 0.004, magnetSeconds: 1 / 60 };
    await lab.create(N, N);
    const s = lab.solver();
    await lab.step(1, over);
    const pairs = [{ R: N / 16, y: 0.3 }, { R: N / 32, y: 0.72 }], OVERLAP = 1;
    s.layOil(() => 0);
    s.layOil((x, y) => {
      let c = 0;
      for (const p of pairs) for (const side of [-1, 1]) c = Math.max(c, Math.min(1, Math.max(0, 0.5 + p.R - Math.hypot((x - 0.5) * N - side * (p.R - OVERLAP), (y - p.y) * N))));
      return c;
    });
    const read = (f, p) => {
      const yc = Math.round(p.y * N), h = Math.round(2.6 * p.R), xc = N / 2, widths = [];
      let w = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0;
      for (let i = xc - h; i < xc + h; i++) {
        let width = 0;
        for (let j = yc - h; j < yc + h; j++) {
          const v = f[(i + j * N) * 4], c = v > 0.5 ? 1 : 0;
          width += v; w += c; cx += c * i; cy += c * j; xx += c * i * i; yy += c * j * j; xy += c * i * j;
        }
        widths.push(width);
      }
      cx /= w; cy /= w; xx = xx / w - cx * cx; yy = yy / w - cy * cy; xy = xy / w - cx * cy;
      const q = Math.sqrt((xx - yy) ** 2 / 4 + xy * xy);
      const drops = Math.min(Math.max(...widths.slice(0, h)), Math.max(...widths.slice(h)));
      return { long: Math.sqrt(((xx + yy) / 2 + q) / ((xx + yy) / 2 - q)), waist: Math.min(...widths.slice(h - 2, h + 2)) / drops, area: w };
    };
    const out = [];
    for (let k = 0; k <= SECS * 60; k += EVERY) {
      if (k) await lab.step(EVERY, over);
      const f = await s.readField('mix');
      out.push([k / 60, ...pairs.map((p) => read(f, p))]);
    }
    return out;
  }, { N, set, SECS, EVERY });
}

const { page, close } = await openLab();
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) console.log(m.text().slice(0, 200)); });
const got = {};
try {
  for (const [name, set] of Object.entries(arms)) {
    const t0 = Date.now(), r = await runArm(page, set);
    got[name] = r;
    console.log(`${name} ${JSON.stringify(set)}, ${N}² (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    for (const [t, a, b] of r) console.log(`  ${t.toFixed(2)} s  big: waist ${a.waist.toFixed(2)}, ${a.long.toFixed(2)} long, ${a.area} cells | small: waist ${b.waist.toFixed(2)}, ${b.long.toFixed(2)} long, ${b.area} cells`);
  }
} finally { await close(); }
if (!CHECK) process.exit(0);

/** What each pair is asked for: between 1.0 and 1.2 s read on a Mac when the liquids changed, and 1.9 and over 2 for the ones before. The real dish's own pace is not asked for yet: the plan says what still stands between (38h-16av). */
const WAIST = 0.95, WAIST_BY = 1.3, ROUND = 1.1, ROUND_BY = 1.5, KEPT = 0.03;
const first = (r, ok) => (r.find((x) => ok(x)) ?? [Infinity])[0];
const asks = (r) => {
  const waist = first(r, ([, a]) => a.waist >= WAIST), round = first(r, ([, , b]) => b.long < ROUND);
  // Against the first read a tenth of a second in, not the lay: the edge a pour is given settles to the solver's own width first.
  const lost = Math.max(...[1, 2].map((p) => Math.abs(r[r.length - 1][p].area / r[1][p].area - 1)));
  return { waist, round, lost, fast: waist <= WAIST_BY, rounds: round <= ROUND_BY };
};
const secs = (t) => (Number.isFinite(t) ? `${t.toFixed(1)} s` : `over ${SECS} s`);
const now = asks(got.shipped), was = asks(got.before);
const lines = [
  [now.fast, `two of Lava Pop's drops lose their waist in ${secs(now.waist)} (at most ${WAIST_BY}; a real dish about 0.13)`],
  [now.rounds, `a pair half that size is round in ${secs(now.round)} (at most ${ROUND_BY})`],
  [now.lost <= KEPT, `and both pairs keep their oil: ${(100 * now.lost).toFixed(1)}% of the cells came or went (at most ${100 * KEPT})`],
  [!was.fast && !was.rounds, `the control, in the liquids it had before, fails both: waist ${secs(was.waist)}, round ${secs(was.round)}`],
];
for (const [ok, say] of lines) console.log(`${ok ? 'ok  ' : 'FAIL'} ${say}`);
process.exit(lines.every(([ok]) => ok) ? 0 : 1);
