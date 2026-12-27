/**
 * How a bubble let go at the open rim of the dish gives up its air (PLAN 38h-16bc).
 *
 *   npm run rimvent                              (every line has to hold)
 *   npm run rimvent -- --owed=start,water,dial,frames   (the red lines that wait for their fix)
 *
 * A bubble carried to the edge of the dish opens to the room, and the liquid's surface
 * pulls the pocket shut. How fast it can go is set by the liquid's drag between the two
 * glasses: the pocket's area falls at pi b s / 3 mu, with b the gap, s the surface
 * tension and mu the viscosity. That is the speed it settles at. It is not the speed
 * it starts at. The liquid that has to run in was standing still, it has weight, and the
 * same pull has to get it moving first. Its weight and its drag are both spread over
 * the same liquid, so the length that gets moving falls out of the sum, and what is left
 * is one time,
 *
 *     T = rho b^2 / 12 mu,
 *
 * and the speed climbs to its steady value as 1 - exp(-t / T). In the oil a show opens
 * on T is 15 ms, a frame of the show. In water it is a third of a second, and a
 * pocket 15 mm in radius that the steady speed would empty in 4 ms takes fifty.
 *
 * The plate already does this for a bubble that a drop lands on (38h-16ay): Bubble
 * Wobble is the share of the liquid's real weight that is counted, 0 none, a half nature's,
 * 1 sixteen times it. A bubble at the rim was left on the steady speed from its first
 * step whatever the dial said, so the same bubble in the same liquid had weight in
 * the middle of the dish and none at its edge.
 *
 * The app's own pocket field is stepped here and nothing else is: a pocket of 14 cells is
 * put against the rim, open, and its area is read after every step. It is two seconds
 * old by then, as a bubble that has drifted there is, so a fix that times the climb from
 * the bubble's birth and not from its opening finds it at full speed and fails. The steps
 * are a hundredth of T, except for two lines', which are the show's own sixtieth of a
 * second. The last of them is where a law stepped carelessly rings or runs away: with little
 * weight counted, or in a thick oil, a frame is several times as long as the time the speed
 * takes to climb, and a plain step of it overshoots, turns the flow round and blows
 * the pocket up.
 *
 * Held as well: with the dial at 0, where it rests, the liquid has no weight and the
 * steady speed holds from the first step, so no look changes. And when the pocket is
 * empty, the liquid that was running in goes on arriving at the speed it had: that is
 * what heaves the pile (src/lib/bubbleClose.ts). A fix that slows the pocket and still hands
 * the pile the steady speed would invent liquid, so the two are held together.
 */
import { build } from 'esbuild';

const IDS = ['start', 'water', 'dial', 'frames'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`no owed line is called "${id}" (${IDS.join(', ')})`); process.exit(2); }

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};

const OUT = 'node_modules/.cache/rimvent-bubbles.mjs';
await build({ entryPoints: ['src/lib/bubbles.ts'], bundle: true, format: 'esm', platform: 'node', outfile: OUT, logLevel: 'error' });
const { BubbleField } = await import(`../${OUT}`);

/** The oil a show opens on, and water. */
const OIL = { viscosity: 'normal', gapThickness: 0.45 }; const WATER = { viscosity: 'thin', gapThickness: 0 };
const N = 192; const CELLS = 14;
const still = () => [0, 0];

/** One open pocket against the rim, stepped by `dt(T)` until it is empty: its area in m^2 after each step, and what it leaves behind. */
function vent(liquid, bubbleWobble, dt) {
  const f = new BubbleField(N);
  f.liquid({ thinGap: 1, bubbleWobble, ...liquid });
  const T = (f.liquidRho * f.gapMetres ** 2) / (12 * f.liquidMu);
  const steady = (Math.PI * f.gapMetres * f.liquidSigma) / (3 * f.liquidMu);
  f.spawn(N / 2, N / 2, 4, 1, 0);
  const b = f.bubbles[0];
  // Whole and at rest, its edge just over the open rim: the field opens it by itself.
  b.r = CELLS; b.age = 2; b.inject = 0; b.x = N - CELLS + 0.01; b.y = N / 2;
  const h = dt(T);
  const area = [Math.PI * (b.r * f.cellMetres) ** 2];
  let arriving = null;
  for (let i = 0; i < 200000 && f.bubbles.length > 0; i++) {
    f.step(h, still, 0, 0);
    if (f.bubbles.length > 0) area.push(Math.PI * (b.r * f.cellMetres) ** 2);
    else arriving = f.closing[0] ? f.closing[0].dvol / f.gapMetres : 0;
  }
  return { T, steady, h, area, arriving, empty: f.bubbles.length === 0 };
}
/** The area let go by time `t`, and what the law of the header says: the steady speed times (t - T (1 - exp(-t / T))). */
const gone = (v, t) => { const i = Math.min(v.area.length - 1, Math.round(t / v.h)); return v.area[0] - v.area[i]; };
const law = (v, k, t) => v.steady * (t - k * v.T * (1 - Math.exp(-t / (k * v.T))));
/** The speed at time `t` as a share of the steady one, over four steps. */
const share = (v, t) => (gone(v, t + 2 * v.h) - gone(v, t - 2 * v.h)) / (4 * v.h) / v.steady;
/** When half its area is gone. */
const half = (v) => v.area.findIndex((a) => a < v.area[0] / 2) * v.h;

const fine = (T) => T / 100;
const rest = vent(OIL, 0, fine), oil = vent(OIL, 0.5, fine), restWater = vent(WATER, 0, (T) => T / 20000), water = vent(WATER, 0.5, (T) => T / 5000);
const show = vent(OIL, 1, () => 1 / 60);
/** Two whose start is over within a frame, each with how many times nature's weight its dial counts: little weight in the opening oil, and nature's in a thick one with a wide gap. */
const stiff = [[vent(OIL, 0.2, () => 1 / 60), 0.4], [vent({ viscosity: 'thick', gapThickness: 0.45 }, 0.5, () => 1 / 60), 1]];
const ms = (t) => `${(t * 1000).toFixed(1)} ms`;

check('with no weight counted, where the dial rests, it shuts at the steady speed from the first step',
  rest.empty && Math.abs(share(rest, 0.05 * rest.T) - 1) < 0.02 && Math.abs(half(restWater) / (restWater.area[0] / 2 / restWater.steady) - 1) < 0.05,
  `${share(rest, 0.05 * rest.T).toFixed(2)} of it in oil; half gone in ${ms(half(restWater))} in water, ${ms(restWater.area[0] / 2 / restWater.steady)} by the law`);
{
  const at = [0.5, 1, 2]; const got = at.map((x) => share(oil, x * oil.T)); const want = at.map((x) => 1 - Math.exp(-x));
  owedCheck('start', 'at nature it starts from rest, because the liquid that runs in has to be got moving (38h-16bc)',
    got.every((v, i) => Math.abs(v - want[i]) < 0.1), got.every((v) => Math.abs(v - 1) < 0.05),
    `${got.map((v) => v.toFixed(2)).join(', ')} of the steady speed after a half, one and two T of ${ms(oil.T)}, and it should be ${want.map((v) => v.toFixed(2)).join(', ')}`);
}
{
  // The mass of the liquid may gather as the rim runs in (bubbleClose.ts counts that), so the time has room above and little below.
  let want = 0; while (law(water, 1, want) < water.area[0] / 2) want += water.h;
  const got = half(water);
  owedCheck('water', 'in water, where the weight is most of what holds it back, it takes its time (38h-16bc)', got > 0.85 * want && got < 1.6 * want, Math.abs(got / (water.area[0] / 2 / water.steady) - 1) < 0.25,
    `half gone in ${ms(got)}, and it should be ${ms(want)}`);
}
{
  const t = 6 / 60; const got = gone(show, t), want = law(show, 16, t);
  owedCheck('dial', 'and at the top of the dial, at the show\'s own steps, it is slower again (38h-16bc)', Math.abs(got / want - 1) < 0.25, Math.abs(got / (show.steady * t) - 1) < 0.15,
    `${(got * 1e6).toFixed(0)} mm\u00b2 gone in ${ms(t)}, and it should be ${(want * 1e6).toFixed(0)}`);
}
{
  // Frame by frame, against what the steady speed would have let go by then: a step that is only right to first order is within the bar, one that rings is not.
  const at = [1, 2, 3, 4, 5]; const first = (v) => at.map((i) => gone(v, i / 60) / (v.steady * i / 60));
  const got = stiff.map(([v]) => first(v)); const want = stiff.map(([v, k]) => at.map((i) => law(v, k, i / 60) / (v.steady * i / 60)));
  const say = (a) => a.map((v) => v.map((x) => x.toFixed(2)).join(' ')).join(' and ');
  owedCheck('frames', 'and where a frame is longer than its start, it neither rings nor runs away (38h-16bc)',
    got.every((v, i) => v.every((x, j) => Math.abs(x - want[i][j]) < 0.15)) && stiff.every(([v]) => v.area.every((a, i) => i === 0 || a <= v.area[i - 1])),
    got.every((v) => v.every((x) => Math.abs(x - 1) < 0.05)),
    `${say(got)} of what the steady speed lets go in one to five frames, and it should be ${say(want)}`);
}
{
  // The speed over the last twentieth of its area against the speed handed on.
  const off = [oil, water].map((v) => { const n = v.area.length - 1; let i = n; while (v.area[i] < 0.05 * v.area[0]) i--; return v.arriving / ((v.area[i] - v.area[n]) / ((n - i) * v.h)); });
  check('when it is empty, the liquid goes on arriving at the speed it was running in', off.every((x) => x > 0.8 && x < 1.25), `${off.map((x) => x.toFixed(2)).join(' in oil, ')} in water of the speed it had`);
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
