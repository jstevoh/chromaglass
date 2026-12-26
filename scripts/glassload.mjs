/*
  `npm run glassload`: a spring can only help the glass up.

  What was reported (PLAN 59-57m, 59-57l). In Lava Pop on the projector, a
  white disc opens near the middle of the plate about a second in and never
  closes, and later the colour tears beside it. The disc is bare glass: read
  on the machine that showed it, the gap under it ran from 0.0189 at frame 61
  to 0.0044 at frame 75, the solver's floor, and was still there at frame 452
  with every press long since up. The floor holds no dye, so the lamp comes
  through white.

  What it was. Two things press that plate at once: the kick's clock glass
  (src/lib/glassPress.ts) and Bass Press's palm. The glass knew the depth it
  meant to hold and laid, each step, whatever the plate's spring had taken
  back since, and it worked that out from the gap IT expected, rest less its
  own depth. With the palm on the same film the gap is thinner than that, and
  a thin film gives back far less (Stefan: the rate goes as the film cubed).
  So the glass laid back a rise that had not happened, sixty times a second,
  and wound the plate shut.

  What is asked, and why it needs no measured number. The plate's spring only
  ever pushes the glass apart. Take the same kicks and the same palm on a
  plate with no spring at all: that is the thinnest those loads can press the
  film by themselves. With the spring on, the plate must never be pressed
  thinner than that, anywhere, at any bass level. No bar is fitted: the
  reference is the solver's own plate with one term switched off, and the
  slack is the texture's rounding plus a hundredth of rest.

  The kicks are the ones the app landed in the take that failed (seed 7, the
  six in its first second and a half, places and amounts as read off it). The
  palm is the app's own as well: Lava Pop's press cord is played those kicks,
  frame by frame, and what it asks of the palm is what the plate is given.
  The cord opens on a kick and shuts when the hit has fallen under its
  threshold, and a hit falls over a quarter of a second, so at this beat the
  next kick lands first and the palm never lifts: it is down from the first
  kick to the end of the bar. That is the whole of the fault, so it is asked
  before anything else is (a palm that let go would leave the lines below
  green and measuring nothing). Half as much again is played too, for a
  louder dial than the look's own.

  Also asked, so a glass that simply stopped pressing cannot pass: the kicks
  alone hold the plate at the depth the glass says, spring or no spring, to
  3% of rest, and that depth is a real press; and once everything is up the
  plate comes back.
*/
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const N = Number(process.env.N) || 128, STEPS = 126, AFTER = 240, READ = 5;
/* Frame, place (plate fractions, y down the texture) and amount of each kick, read off the failing take. */
const KICKS = [[16, 0.601, 0.413, 0.0050], [31, 0.617, 0.411, 0.0050], [46, 0.503, 0.540, 0.0049],
  [61, 0.523, 0.478, 0.0050], [76, 0.558, 0.578, 0.0048], [91, 0.611, 0.405, 0.0050]];
const FIRST = KICKS[0][0], APP = 192;

const out = join(root, 'node_modules/.cache/glassload.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { glassSpring, BassPress } from './src/lib/squish.ts'; export { withMusicCordsOnce, withBeatHandsOnce, setMasters } from './src/lib/musicCords.ts'; export { AreaHands, plateArea } from './src/lib/areaCords.ts'; export { cordReading } from './src/lib/sceneMap.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const settings = { ...app.DEFAULT_SETTINGS, ...app.PRESETS.find((p) => p.id === 'classic').settings };
/*
  The step the app hands its solver for Lava Pop, not the lab's own base: the
  lab's plate is the old one unless a step asks for the thin gap, and on the
  old plate the spring is one rate at any depth and none of this happens.
*/
const sim = new app.FluidSimulation(192, 0, 0, 0.1);
sim.step(settings, 1 / 60, () => 0); sim.step(settings, 2 / 60, () => 0);
const P = {};
for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
const spring = app.glassSpring(settings.plateSpring, 1 / 60), curve = settings.plateCurve;
if (!(P.thinGap > 0.5) || P.plateCurve !== curve || !(spring > 0)) throw new Error(`glassload: Lava Pop's step asks thin gap ${P.thinGap}, Plate Shape ${P.plateCurve} (set ${curve}), spring ${spring}`);

/*
  What Bass Press's palm lays, each frame of those kicks, from the app's own
  cord and the app's own press: [x, y, radius, change], in the app's cells.
  The hit is hitSource.ts's: up to the kick at once, then a fall of a quarter
  of a second.
*/
const cords = app.withBeatHandsOnce(app.withMusicCordsOnce(settings)).sceneMappings.filter((c) => c.role === 'press');
const hands = new app.AreaHands(), press = new app.BassPress(), area = app.plateArea(5), none = () => {};
const masters = app.setMasters({}, { audioImpact: settings.audioImpact, kickBloom: 1 }, { passage: 1 });
const palmLays = [], held = [];
let hit = 0;
for (let f = 0; f < STEPS + AFTER; f++) {
  hit = KICKS.some((k) => k[0] === f) ? 1 : hit * Math.exp(-(1 / 60) / 0.25);
  const ctx = {
    sound: { level: 0.8, bass: 0.8, mid: 0.5, treble: 0.4, flux: 0.3, features: { bands: new Array(8).fill(0.8) } },
    shape: null, room: null, film: null, hits: { value: (k) => (k === 'kickHit' || k === 'anyHit' ? hit : 0) },
    roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters,
  };
  hands.step(cords, null, (c, b) => app.cordReading(ctx, c, 0, b), 1 / 60, area, masters);
  hands.lay({ heat: none, dye: none, paddle: none, liquid: none, drop: none, dose: none }, APP, 1 / 60, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate: area });
  const p = hands.pressAt, lays = [];
  press.follow(APP, p ? p.x : 0, p ? p.y : 0, p ? p.r : 1, p ? p.depth : 0, true, none, (...lay) => lays.push(lay));
  palmLays.push(lays);
  held.push(press.depth);
}

const { page, close } = await openLab();
let fails = 0;
const say = (ok, line) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${line}`); };
try {
  const run = (o) => page.evaluate(async ({ N, STEPS, READ, KICKS, FIRST, palmLays, scale, base, curve, spring, kicks, palm, after }) => {
    await lab.create(N, N);
    const P = { ...base, dt: 1 / 60, gapSpring: spring };
    await lab.step(1, { ...P, dt: 1e-6 });
    const sv = lab.solver();
    if (!sv.thinGapLive) throw new Error('glassload: the lab\'s plate is not the thin gap');
    const rest = await lab.squeeze();
    const low = Float32Array.from(rest.gap);
    for (let f = 0; f < STEPS + after; f++) {
      if (kicks) for (const k of KICKS) if (k[0] === f) lab.glassPress(k[1], k[2], k[3]);
      if (palm) for (const [x, y, r, d] of palmLays[f] ?? []) sv.pressBowl(x * scale, y * scale, r * scale, d * palm);
      lab.glassStep(1 / 60, spring, curve);
      lab.flush();
      await lab.step(1, P, true);
      if (f < FIRST || (f % READ && f !== FIRST) || f >= STEPS) continue;
      const g = (await lab.squeeze()).gap;
      for (let i = 0; i < g.length; i++) if (g[i] < low[i]) low[i] = g[i];
    }
    const end = (await lab.squeeze()).gap;
    return { n: rest.n, rest: Array.from(rest.gap), low: Array.from(low), end: Array.from(end) };
  }, { N, STEPS, READ, KICKS, FIRST, palmLays, scale: N / APP, base: P, curve, after: 0, ...o });

  /** How far under `b` the plate `a` was ever pressed, as a share of the rest there, at its worst cell. */
  const under = (a, b) => {
    let worst = -Infinity, at = 0;
    for (let i = 0; i < a.low.length; i++) { const d = (b.low[i] - a.low[i]) / a.rest[i]; if (d > worst) { worst = d; at = i; } }
    return { worst, x: ((at % a.n) + 0.5) / a.n, y: (Math.floor(at / a.n) + 0.5) / a.n, sprung: a.low[at], bare: b.low[at] };
  };
  const say4 = (v) => v.toFixed(4);

  /* The palm is down by the third frame of the first kick and is still down when the last one lands. */
  const deepest = Math.max(...held), least = Math.min(...held.slice(FIRST + 3, KICKS[KICKS.length - 1][0] + 1));
  say(deepest > 0.002 && least > deepest * 0.5, `the bass's palm, by Lava Pop's own cord, stays down from the first kick to the last: ${say4(deepest)} of the gap at its deepest (over 0.0020), ${say4(least)} at its shallowest between kicks (over half of that)`);

  const alone = await run({ spring, kicks: true, palm: 0 }), aloneBare = await run({ spring: 0, kicks: true, palm: 0 });
  let shut = 0, apart = 0;
  for (let i = 0; i < alone.low.length; i++) {
    shut = Math.max(shut, (alone.rest[i] - alone.low[i]) / alone.rest[i]);
    apart = Math.max(apart, Math.abs(alone.low[i] - aloneBare.low[i]) / alone.rest[i]);
  }
  say(shut > 0.2 && apart < 0.03, `the kicks alone: the glass presses the plate ${(shut * 100).toFixed(0)}% shut at its deepest (over 20%), and the spring moves that by ${(apart * 100).toFixed(1)}% of rest (under 3%)`);

  for (const palm of [1, 1.5]) {
    const a = await run({ spring, kicks: true, palm }), b = await run({ spring: 0, kicks: true, palm });
    const u = under(a, b);
    say(u.worst < 0.01, `the kicks with the bass's palm, ${palm} of the look's own: nowhere is the sprung plate pressed thinner than the same loads press one with no spring (worst ${(u.worst * 100).toFixed(1)}% of rest under it, asked under 1%; there ${say4(u.sprung)} sprung, ${say4(u.bare)} with none, at ${u.x.toFixed(2)}, ${u.y.toFixed(2)})`);
  }

  const back = await run({ spring, kicks: true, palm: 1.5, after: AFTER });
  let still = 0;
  for (let i = 0; i < back.end.length; i++) still = Math.max(still, (back.rest[i] - back.end[i]) / back.rest[i]);
  say(still < 0.35, `four seconds after the last of it, the plate has come back up: ${(still * 100).toFixed(0)}% of rest still shut at its worst cell (under 35%)`);
} finally { await close(); }
if (fails) { console.error(`glassload: ${fails} of 5 red`); process.exit(1); }
