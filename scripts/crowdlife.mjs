/**
 * How long a look's laid crowd of oil drops lasts (PLAN 38h-16al).
 *
 *   npm run crowdlife                      the check, at 384² on a real GPU
 *   npm run crowdlife -- [--look=classic] [--at=0,5,10,20,30,60] [key=value ...]
 *
 * A real dish of 1969 is covered 38% by its bodies minutes into a show. Lava
 * Pop is laid with a crowd too, so the question a still cannot answer is
 * whether the crowd is still there a minute later. This lays the app's own
 * plate in the lab, works it with the look's own hand (its rock, and a kick
 * twice a second), and counts the bodies of oil at each time asked: how many,
 * how much of the dish they cover, and how wide the widest is. `key=value`
 * changes a setting, so an arm with the kick off, or the films stiffer, says
 * what the crowd is lost to. Needs a real GPU: three minutes of the dish, twice, is
 * hours on a software one.
 */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bodies, rims } from './crowdbodies.mjs';
import { openLab } from './lab.mjs';

const args = process.argv.slice(2);
const flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const over = Object.fromEntries(args.filter((a) => !a.startsWith('--')).map((a) => { const [k, v] = a.split('='); return [k, v === 'true' ? true : v === 'false' ? false : Number(v)]; }));
const N = Number(process.env.N) || 384, GRID = 192;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'crowdlife', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export * from './src/lib/plateRock.ts'; export { kickDepth, kickPress, KICK_HOLD } from './src/lib/squish.ts'; export { thinGapViscosity } from './src/gpu/fluid/constants.ts'; export { layKick } from './src/sim/kickLay.ts'; export { GlassPress, glassDepth } from './src/lib/glassPress.ts'; export { KickRelease, PressLifts } from './src/lib/squish.ts'; export { RhythmSheet, plateRest } from './src/lib/sheet.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const LOOK = flag('look') ?? 'classic';
const look = app.PRESETS.find((p) => p.id === LOOK).settings;
const shipped = { ...app.DEFAULT_SETTINGS, ...look };

/** The look's liquid laid and its step read, as the app hands them to the solver (classicdish's appLay). */
function layLook(settings) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const lay = { mixes: [], water: null, oil: null };
  sim.gpu = new Proxy({ N, addMix: (x, y, r, o) => { lay.mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => { if (dye.length !== N * N * 4) return false; lay.oil = Array.from(o); lay.water = Array.from(dye, (v, i) => v - lay.oil[i]); return true; },
    layShare: () => {} }, { get: (t, k) => t[k] });
  sim.addDensity = () => {}; sim.addOilDensity = () => {};
  sim.seedPreset(LOOK, () => 0);
  sim.gpu = null;
  let t = 0;
  for (let k = 0; k < 120; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
  const P = {};
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
  // The solver's step must carry the dish's curve: without it the check's rest and the solver's would both fall back to flat and pass on a dish the app does not ship (PLAN 42a-4). A probe may still change it through POVER, after this.
  if (!Number.isFinite(P.plateCurve) || P.plateCurve !== settings.plateCurve) throw new Error(`crowdlife: the solver's step carries Plate Shape ${P.plateCurve}, the settings ${settings.plateCurve}`);
  if (process.env.POVER) Object.assign(P, JSON.parse(process.env.POVER));   // a probe's change to the solver's step
  return { P, lay };
}

/**
 * The hand a step at a time, on node: the rock the solver takes and where a
 * kick presses, at 120 bpm (a beat every 30 steps at 60 a second), the bass
 * a kick usually reads (0.8). `press` is 'glass', 'sheet' or 'discs'.
 */
function handOf(settings, press, secs) {
  const R = settings.plateRock ?? 0, SQ = settings.beatSqueeze ?? 0;
  const nu = app.thinGapViscosity(settings.gapThickness);
  const kp = app.kickPress(nu, settings.frameSway ?? 0, undefined, press !== 'sheet');
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rock = app.restingHand();
  const hand = [];
  for (let k = 0; k < secs * 60; k++) {
    let kick = null;
    if (k % 30 === 0) {
      if (R > 0) app.kickRock(rock, 0.8, 1);
      // Where the app lands it (sim/tools.ts kickCenter): the sheet anywhere in the middle half, the glass within 30 cells of 128 of the middle.
      const spread = press === 'sheet' ? 0.5 : 30 / 128;
      if (SQ > 0) kick = { x: 0.5 + (rnd() - 0.5) * spread, y: 0.5 + (rnd() - 0.5) * spread, a: app.kickDepth(SQ, 0.8, 1) * kp.share, radii: kp.radii, roll: settings.glassRoll ?? 0 };
    }
    app.stepRock(rock, 1 / 60);
    const [sx, sy] = app.rockSwing(rock, R, 0, 0);
    hand.push({ kick, ...app.rockStep(sx * app.HOLD_TILT, sy * app.HOLD_TILT, sx, sy, app.rockPast(R)) });
  }
  return { hand, nu, kp };
}


const CHECK = !args.length;
/*
 * A probe's changes to the solver's own source, for an arm that moves one constant alone (PLAN 38h-16dq): SRCOVER is a
 * JSON list of [file's ending, text, its replacement], made as the lab's bundle is built, and a text that is not found
 * stops the run, so an arm can never be the plain solver under another name. Every probe's lab also says the tension
 * step's stiffness as the step worked it out (S, sixty's S, the S its widths are found for, the widest width in cells).
 */
/** The arms of 38h-16dq by name (--src=): each moves one part of what comes in with the tension step's stiffness (capFace.ts, CAP_STIFF_FROM). */
const CAPF = 'src/gpu/wgsl/fluid/capFace.ts';
const SRC_ARMS = {
  // Every edge hears only the edges that face its way at any stiffness; the widths stay the stiff ones.
  facing: [[CAPF, ' * (1.0 - ramp);', ';']],
  // The widths stay the mean gap's at any stiffness; the facing still goes out with it.
  widths: [['src/gpu/fluid/passes.ts', 'S60 * capStiffOf(S60, this.coverGap, p.plateCurve)', 'S60']],
  // Neither comes in: the step as it is under S 115 on any grid.
  noramp: [[CAPF, 'export const CAP_STIFF_FROM = 115;', 'export const CAP_STIFF_FROM = 1e7;'], [CAPF, 'export const CAP_STIFF_FULL = 200;', 'export const CAP_STIFF_FULL = 2e7;']],
  // The stretch brought down 2.3 times, so the old oil at 768² (S about 97) stands where the thin one does (222).
  rampdown: [[CAPF, 'export const CAP_STIFF_FROM = 115;', 'export const CAP_STIFF_FROM = 50;'], [CAPF, 'export const CAP_STIFF_FULL = 200;', 'export const CAP_STIFF_FULL = 87;']],
};
if (flag('src') && !SRC_ARMS[flag('src')]) throw new Error(`crowdlife: --src is one of ${Object.keys(SRC_ARMS).join(', ')}`);
const SRCOVER = CHECK ? [] : [...JSON.parse(process.env.SRCOVER || '[]'), ...(SRC_ARMS[flag('src')] ?? []),
  ['src/gpu/fluid/passes.ts', 'const stick = filmStickDepth(p.filmStick);', '(globalThis as any).__capS = [S, S60, wide, spreadOf(wide)]; const stick = filmStickDepth(p.filmStick);']];
const srcPlugin = { name: 'crowdlife-srcover', setup(b) {
  const seen = new Set();
  b.onLoad({ filter: /\.ts$/ }, async (a) => {
    const mine = SRCOVER.filter(([f]) => a.path.replace(/\\/g, '/').endsWith(f));
    if (!mine.length) return undefined;
    let text = readFileSync(a.path, 'utf8');
    for (const [f, from, to] of mine) { if (!text.includes(from)) throw new Error(`crowdlife: SRCOVER's text is not in ${f}: ${from}`); text = text.split(from).join(to); seen.add(f + from); }
    return { contents: text, loader: 'ts' };
  });
  b.onEnd(() => { for (const [f, from] of SRCOVER) if (!seen.has(f + from)) throw new Error(`crowdlife: SRCOVER names a file the lab does not bundle: ${f}`); });
} };
const labOpts = CHECK ? {} : { plugins: [srcPlugin], tag: 'crowdlife-' + createHash('sha1').update(JSON.stringify(SRCOVER)).digest('hex').slice(0, 10) };
const AT = (flag('at') ?? (CHECK ? '0,180' : '0,5,10,20,30,60')).split(',').map(Number);
const OUT = flag('out') ?? 'scratch/crowd';
mkdirSync(OUT, { recursive: true });
/** One plate laid and worked by its hand, its oil read at every time asked. */
async function runArm(label, over) {
  const s = { ...shipped, ...over };
  const { P, lay } = layLook(s);
  const { hand, nu } = handOf(s, s.kickGlass ? 'glass' : 'sheet', Math.max(...AT, 1));
  console.log(`${label}: ${N}², ${lay.mixes.length} drops laid, Plate Shape ${P.plateCurve}, Film Hold ${P.filmHold}, Beat Squeeze ${s.beatSqueeze ?? 0}`);
  const { page, close } = await openLab(labOpts);
  const read = [];
  try {
    await page.evaluate(async ({ N, P, lay }) => {
      await lab.create(N, N); await lab.step(1, { ...P, dt: 1e-6 });
      const sv = lab.solver(); for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
      if (lay.water) { lab.addDye(lay.water); lab.addOilDye(lay.oil); } lab.flush();
    }, { N, P, lay });
    let k = 0; const t0 = Date.now();
    for (const at of AT) {
      while (k < at * 60) {
        const n = Math.min(60, at * 60 - k);
        await page.evaluate(async ({ P, hand, nu, kg }) => {
          for (const h of hand) {
            if (h.kick) { if (kg) lab.glassPress(h.kick.x, h.kick.y, h.kick.a, h.kick.radii, undefined, h.kick.roll); else lab.sheetPress(h.kick.x, h.kick.y, h.kick.a, nu, undefined, P.plateCurve); }
            lab.sheetStep(1 / 60, P.gapSpring, P.plateCurve); lab.glassStep(1 / 60, P.gapSpring, P.plateCurve); lab.flush();
            await lab.step(1, { ...P, rockX: h.rockX, rockY: h.rockY, rockGain: h.rockGain }, true);
          }
        }, { P, hand: hand.slice(k, k + n), nu, kg: !!s.kickGlass });
        k += n;
      }
      const got = await page.evaluate(async ({ s, RW }) => { const m = await lab.chemistry('mix'); const o = new Array(m.n * m.n); for (let i = 0; i < o.length; i++) o[i] = +m.data[i * 4].toFixed(3); return { n: m.n, o, px: Array.from(await lab.render(RW, s, { zoom: 1, macroAmount: 0 })) }; }, { s, RW: 768 });
      const rgb = Buffer.alloc(768 * 768 * 3); for (let i = 0; i < 768 * 768; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = got.px[i * 4 + c];
      writeFileSync(`${OUT}/${label}-${String(at).padStart(2, '0')}.ppm`, Buffer.concat([Buffer.from(`P6 768 768 255\n`), rgb]));
      const oil = bodies(got.o, got.n, (v) => v >= .5), water = bodies(got.o, got.n, (v) => v < .5);
      read.push(oil);
      console.log(`${label} t=${at}s oil ${oil.text} | water ${water.text}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      // A probe's arm also says how round the drops' rims are (PLAN 38h-16dq).
      if (!CHECK) console.log(`${label} t=${at}s tension step: ${(await page.evaluate(() => (globalThis.__capS ?? []).map((v) => +v.toPrecision(4)))).join(' / ')} (S / sixty's S / widths' S / widest width, cells)`);
      if (!CHECK) console.log(`${label} t=${at}s ${rims(got.o, got.n, (v) => v >= .5, { least: Number(flag('least')) || 8 }).text}`);
    }
  } finally { await close(); }
  return read;
}

if (!CHECK) { await runArm(flag('label') ?? LOOK, over); process.exit(0); }

/*
 * The check: three minutes under the look's own kick and rock, at 384², the
 * grid the app settles on for this look on the owner's Mac (256 to 512 in its
 * soak readings, never 768). The control is the dish it shipped with until
 * PLAN 38h-16al, the default bowl and a standing pull to the middle, under the
 * glass as it was pressed then (Glass Roll 0, PLAN 38w-36), and it
 * must fail the same two asks: if it passes, they are measuring the lay and
 * not what keeps it. A minute is too short to tell the two apart (113 and 120
 * drops of 133 left), because the drops have first to slide together.
 */
const KEPT = 0.6, WIDEST = 20;
const asks = ([laid, end]) => ({ kept: end.n / laid.n, widest: end.widest, ok: end.n >= KEPT * laid.n && end.widest <= WIDEST });
const say = (r) => `${(100 * r.kept).toFixed(0)}% of the drops laid are left (at least ${100 * KEPT}), the widest ${r.widest.toFixed(1)}% of the dish (at most ${WIDEST})`;
const mine = asks(await runArm('shipped', {}));
const bowl = asks(await runArm('default-dish', { plateCurve: app.DEFAULT_SETTINGS.plateCurve, centerGravity: 0.05, glassRoll: 0 }));
console.log(`${mine.ok ? 'ok  ' : 'FAIL'} Lava Pop's crowd of drops is still a crowd after three minutes of its hand: ${say(mine)}`);
console.log(`${!bowl.ok ? 'ok  ' : 'FAIL'} the control, on the old dish, runs together and fails it: ${say(bowl)}`);
process.exit(mine.ok && !bowl.ok ? 0 : 1);
