/**
 * How the liquid moves, read from the liquid (`npm run flowfeed`, PLAN 61a-1).
 *
 * docs/link.md promises a gadget four numbers about the plate's motion:
 * `speed`, `turning`, `driftX` and `driftY`. They are the part of the feed no
 * other light show has, and the part that is easiest to get plausibly wrong: a
 * lamp that swells with the wrong number still swells. So they are held to
 * liquid whose motion is known. It was written before the reading was, and
 * what is not built is named in `--owed=…` in scripts/checks.json, prints one
 * line with its number and fails nothing. Whoever builds it takes its id out
 * of that list in the same PR; if they forget, the line fails.
 *
 *   motion  one plate's four numbers, from the solver (61a-4)
 *   layers  the plates of a look added into one, and turned to the wall (61a-4)
 *   osc     the same four in OSC out (61a-4)
 *   door    the page asks for them only while somebody listens (61a-4)
 *   handle  the plate's own report, over plates made here (61a-4)
 *
 * What it asks of the code, so there is one shape to build to:
 *
 *   - `WebGPUFluid.measureMotion()`, beside `measure()` in
 *     src/gpu/fluid/reads.ts and like it: it starts a read, waits for nothing,
 *     and gives the last that landed, `{ speed, turning, driftX, driftY }` in
 *     the contract's units, or null before the first. `measureMotionNow()` is
 *     the same number waited for, as `measureNow()` is, for this check.
 *     The last step's own `dt`, `advection` and `magnetSeconds` say how far
 *     a unit of velocity carries the liquid in a second.
 *   - `motionOf(layers)` in src/lib/liquidMotion.ts: the layers' readings,
 *     each with its `fill` (0..1) and its `angle` (how far its dish has been
 *     turned, in radians, anticlockwise as the audience sees it), into one.
 *   - `motionReport()` on the plate's handle (src/engine/handle.ts), which is
 *     `motionOf` of the plates that are up, or null; it answers from the
 *     worker as well as from the page. `useShowFeed` puts it in the `lights`
 *     report as `motion`, and server/osc.js sends it on.
 *
 * Two swirls are laid here. One dies away to nothing at the wall, as a real
 * one does: v = ω r (1 − 4r²), whose sums are known on paper (a third of ω
 * over the round of the dish, 0.1963 of it over the square plate, because the
 * corners are still and count). The other is its mirror. On the old plate the
 * liquid holds what it is given for a step, so the reading is held to paper.
 * On a thin gap the glass has slowed it within that step (0.157 of ω was left
 * where 0.333 was laid, on SwiftShader), so there the reading is held to a sum
 * of the solver's own field made here, cell by cell, which is also what says
 * the round of the dish was counted and the corners were not.
 *
 * The units are not taken on trust from either. A blob of colour is put in the
 * swirl and followed: how far its middle went over the seconds it took is what
 * `drift` says it is, with no velocity in the sum at all. The steps are not
 * the lab's usual ones (a thirtieth of a second, and the look's own speed and
 * carry), so a reading with today's numbers written into it fails there.
 *
 * Not measured here: what the reading costs a frame, which wants a real GPU
 * (docs/plan/needs), and what the show server passes on to a gadget (`npm run devicelink`).
 * Whether the page sends it anything to pass on is `door`'s.
 *
 * `handle` runs the plate's own `motionReport()` (src/engine/acts.ts) over
 * plates made here, whose mirror holds a stiff swirl: r ω everywhere, so the
 * turn is ω exactly. It says the seconds, the dish's angle and the count of
 * plates handed on are the plate's own, and that a frozen or draining plate,
 * which keeps its last velocity because nothing steps it, reads as still.
 *
 *   npm run flowfeed            the lab: any adapter that computes
 *   … -- --owed=motion,osc      ids not built yet
 *   … -- --only=osc             one group
 */
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';
import { feedMessages } from '../server/osc.js';

const IDS = ['motion', 'layers', 'osc', 'door', 'handle'];
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`)) ?? '').split('=')[1]?.split(',').filter(Boolean) ?? []);
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
const wanted = (id) => !only.size || only.has(id);

/** The brief's bar: a known swirl reads its own rate within a tenth. */
const WITHIN = 0.1;
/** Against a sum of the same field there is nothing to forgive but rounding. */
const SAME = 0.01;

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** One group's rows, as scripts/kit.mjs prints them: every row a line, or one owed line when the miss is the one it is owed for. */
function group(id, what, rows, asBefore) {
  const right = rows.filter((r) => r[1]).length, miss = rows.find((r) => !r[1]);
  if (owed.has(id) && miss && asBefore) { waiting++; console.log(` owed  ${what} — ${right} of ${rows.length}: ${miss[0]} (${miss[2]})`); return; }
  for (const [name, ok, detail] of rows) check(`${what}: ${name}`, ok, detail);
  if (owed.has(id)) check(`${what} is owed`, false, miss ? 'but this is not the miss it is owed for: finish it, and take it out of --owed' : `all ${right} pass, so nothing is: take "${id}" out of --owed`);
}
const off = (got, want, scale = Math.abs(want)) => (Number.isFinite(got) ? Math.abs(got - want) / scale : Infinity);
const n3 = (v) => (Number.isFinite(v) ? v.toFixed(4) : String(v));
const four = (m) => (m ? `speed ${n3(m.speed)}, turning ${n3(m.turning)}, drift ${n3(m.driftX)}, ${n3(m.driftY)}` : String(m));

// ── OSC out, which needs no page ──────────────────────────────────────

function oscRows() {
  const at = (feed) => Object.fromEntries(feedMessages(feed).filter(([a]) => a.startsWith('/chromaglass/out/motion/')).map(([a, args]) => [a.slice(24), args]));
  const base = { layers: [{ colour: '#ff0000', fill: 0.5 }], master: 1, bpm: 120 };
  const moving = { speed: 0.031, turning: -14.5, driftX: 0.002, driftY: -0.011 }, one = at({ ...base, motion: moving });
  const names = { speed: 'speed', turning: 'turning', 'drift-x': 'driftX', 'drift-y': 'driftY' };
  const rows = [['the four are sent as they are, below zero and past one', Object.keys(one).length === 4 && Object.entries(names).every(([a, k]) => one[a]?.length === 1 && one[a][0] === moving[k]), JSON.stringify(one)]];
  const plain = JSON.stringify(feedMessages(base));
  rows.push(['with none in the report, none are sent, and the rest is as it was', Object.keys(at(base)).length === 0 && JSON.stringify(feedMessages({ ...base, motion: null })) === plain, `${JSON.parse(plain).length} messages`]);
  const bad = Object.values(at({ ...base, motion: { speed: NaN, turning: 'fast', driftX: Infinity } })).flat();
  rows.push(['what is not a number never leaves as one', Object.keys(one).length > 0 && bad.every((v) => Number.isFinite(v)), JSON.stringify(bad)]);
  // Owed while the report's motion changes nothing: sent to another address is not the same as not sent.
  return { rows, asBefore: JSON.stringify(feedMessages({ ...base, motion: moving })) === plain };
}

// ── The layers into one ───────────────────────────────────────────────

async function layerRows() {
  const file = 'src/lib/liquidMotion.ts';
  if (!existsSync(file)) return { rows: [[`${file} is there`, false, 'missing']], asBefore: true };
  const { outputFiles } = await build({ entryPoints: [file], bundle: true, format: 'esm', write: false, logLevel: 'error' });
  const { motionOf } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  const L = (speed, turning, driftX, driftY, fill, angle = 0) => ({ speed, turning, driftX, driftY, fill, angle });
  const rows = [];
  const row = (what, layers, want) => {
    const got = motionOf(layers);
    rows.push([what, want === null ? got === null : !!got && Object.keys(want).every((k) => Math.abs(got[k] - want[k]) < 1e-9), want === null ? String(got) : four(got)]);
  };
  row('one plate is itself', [L(0.03, -2, 0.01, -0.02, 0.4)], { speed: 0.03, turning: -2, driftX: 0.01, driftY: -0.02 });
  row('two are added by how full they are', [L(0.04, 4, 0.02, 0, 0.6), L(0.08, -4, 0, 0.04, 0.2)], { speed: 0.05, turning: 2, driftX: 0.015, driftY: 0.01 });
  row('an empty one beside a full one does not count', [L(0.04, 4, 0.02, 0, 0.5), L(9, 9, 9, 9, 0)], { speed: 0.04, turning: 4, driftX: 0.02, driftY: 0 });
  row('with no dye on any they count alike', [L(0.04, 4, 0, 0, 0), L(0.02, -2, 0, 0, 0)], { speed: 0.03, turning: 1, driftX: 0, driftY: 0 });
  row('a dish turned a quarter anticlockwise carries its drift round with it, and nothing else', [L(0.03, 2, 0.02, 0, 1, Math.PI / 2)], { speed: 0.03, turning: 2, driftX: 0, driftY: 0.02 });
  row('and one turned an eighth the other way', [L(0.03, 2, 0.02, 0, 1, -Math.PI / 4)], { speed: 0.03, turning: 2, driftX: 0.02 * Math.SQRT1_2, driftY: -0.02 * Math.SQRT1_2 });
  row('with no plate up there is no reading', [], null);
  return { rows, asBefore: false };
}

// ── The plate's own report ────────────────────────────────────────────

async function handleRows() {
  const { outputFiles } = await build({ entryPoints: ['src/engine/acts.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error', define: { 'import.meta.env': '{}' } });
  const { makeActs } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  const n = 64, OMEGA = 3, DRIFT = 0.5, SEC = 1 / 30, dt = 0.01, advection = 0.8, perUnit = dt * advection * (n - 2) / n / SEC;
  /** A plate the frame has stepped: a stiff swirl of `omega` in field units, carried to the right at `along`. */
  const plate = (omega, along) => {
    const f = { size: n, thinGap: false, gpu: null, meanDensity: 0.35, lastStep: { dt, advection, magnetSeconds: SEC }, readDensity: new Float32Array(n * n).fill(0.35), readVx: new Float32Array(n * n), readVy: new Float32Array(n * n) };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { f.readVx[i + j * n] = along - omega * ((j + 0.5) / n - 0.5); f.readVy[i + j * n] = omega * ((i + 0.5) / n - 0.5); }
    return f;
  };
  const box = (current) => ({ current }), one = plate(OMEGA, DRIFT);
  const state = { fluidsRef: box([one]), rotationAnglesRef: box([0]), drainFrameRef: box(0) };
  const inbox = { settingsRef: box({ layerCount: 1 }), isActiveRef: box(true) };
  const acts = makeActs(state, inbox, {}, {});
  const read = () => ({ ...acts.motionReport() });
  const near = (a, b) => Math.abs(a - b) < 1e-4 * Math.max(1, Math.abs(b)), turn = OMEGA * perUnit * 60 / (2 * Math.PI), way = DRIFT * perUnit;
  const rows = [], row = (what, got, turning, driftX, driftY) => rows.push([what, near(got.turning, turning) && Math.abs(got.driftX - driftX) < 1e-5 && Math.abs(got.driftY - driftY) < 1e-5, `${four(got)}; wanted turning ${n3(turning)}, drift ${n3(driftX)}, ${n3(driftY)}`]);
  row('a stiff swirl carried to the right reads its own turn and drift, in seconds', read(), turn, way, 0);
  state.rotationAnglesRef.current = [Math.PI / 2];
  row('with its dish a quarter round anticlockwise, the drift goes up', read(), turn, 0, way);
  state.rotationAnglesRef.current = [0, 0]; state.fluidsRef.current = [one, plate(-OMEGA, 0)];
  row('a second plate that is not up does not count', read(), turn, way, 0);
  inbox.settingsRef.current = { layerCount: 2 };
  row('and one that is, does', read(), 0, way / 2, 0);
  inbox.settingsRef.current = { layerCount: 1 };
  const still = (what) => { const got = read(); rows.push([what, got.speed === 0 && Math.abs(got.turning) === 0 && Math.abs(got.driftX) === 0 && Math.abs(got.driftY) === 0, four(got)]); };
  inbox.isActiveRef.current = false; still('frozen, it is still');
  inbox.isActiveRef.current = true; state.drainFrameRef.current = 5; still('draining, it is still');
  state.drainFrameRef.current = 0;
  row('let go, it moves again', read(), turn, way, 0);
  return { rows, asBefore: false };
}

// ── One plate, in the solver ──────────────────────────────────────────

/** In the page: lay each motion on both plates and return the reading beside what it should be. */
async function plates() {
  const N = 128, W = 6, dt = 0.01, advection = 0.8, SEC = 1 / 30;
  const perUnit = (dt * advection * ((N - 2) / N)) / SEC;
  await lab.create(N, N);
  const has = ['measureMotion', 'measureMotionNow'].filter((k) => typeof lab.solver()[k] === 'function');
  if (has.length < 2) return { has };
  const each = (f) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) f((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, (i + j * N) * 4); };
  const swirl = (way) => (x, y) => { const f = way * W * Math.max(0, 1 - 4 * (x * x + y * y)); return [-y * f, x * f]; };
  // Two equal swirls side by side, turning opposite ways, each dying away at a quarter of the plate from its own middle.
  const pair = (x, y) => { let u = 0, v = 0; for (const [cx, way] of [[-0.24, 1], [0.24, -1]]) { const dx = x - cx, f = way * W * Math.max(0, 1 - 20 * (dx * dx + y * y)); u += -y * f; v += dx * f; } return [u, v]; };
  const out = [];
  for (const thinGap of [0, 1]) {
    if (thinGap) await lab.create(N, N);
    const over = { thinGap, gapThickness: 0.45, dt, advection, magnetSeconds: SEC }, s = lab.solver();
    // What it should read, summed here from the field the dye rides; and `fine`, the same sum's middle of the colour.
    const sums = async () => {
      const f = await lab.field('vel'), d = await lab.field('dye');
      let spin = 0, arm = 0, fast = 0, cells = 0, ink = 0, dx = 0, dy = 0, mx = 0, my = 0;
      each((x, y, k) => {
        const a = d[k + 3]; ink += a; dx += a * f[k]; dy += a * f[k + 1]; mx += a * x; my += a * y;
        if (thinGap && x * x + y * y >= 0.25) return;
        spin += x * f[k + 1] - y * f[k]; arm += x * x + y * y; fast += Math.hypot(f[k], f[k + 1]); cells++;
      });
      return { speed: (fast / cells) * perUnit, turning: ((spin / arm) * perUnit * 60) / (2 * Math.PI), driftX: ink > 1e-6 ? (dx / ink) * perUnit : 0, driftY: ink > 1e-6 ? (dy / ink) * perUnit : 0, mx: mx / ink, my: my / ink };
    };
    // Bring the liquid to `v` whatever it was doing, and step once. On the old plate a push is the
    // whole of that step's motion; on a thin gap it is added to what the last step left, taken off first.
    const lay = async (v) => {
      const f = thinGap ? await lab.field('vel') : null, add = new Array(N * N * 4).fill(0);
      each((x, y, k) => { const [a, b] = v(x, y); add[k] = a - (f?.[k] ?? 0); add[k + 1] = b - (f?.[k + 1] ?? 0); });
      lab.addVel(add); lab.flush(dt, { add: true }); await lab.step(1, over, true);
    };
    const read = async (what, more = {}) => { out.push({ thinGap, what, got: await s.measureMotionNow(), sum: await sums(), ...more }); };
    await lab.step(1, over);
    await read('still');
    await lay(swirl(1)); await read('swirl');
    // The one the show uses: asked for as a frame would, until it has caught up with the plate, which is not moving.
    let live = null; const want = out.at(-1).got;
    for (let i = 0; i < 40; i++) { live = s.measureMotion(); await new Promise((r) => setTimeout(r, 25)); if (live && Math.abs(live.turning - want.turning) < 1e-3 * Math.abs(want.turning)) break; }
    out.at(-1).live = live;
    await lay(swirl(-1)); await read('mirror');
    await lay(pair); await read('pair');
    // A blob of colour to the right of the middle, in the swirl laid again every step, and where its middle goes.
    lab.dye(0.7, 0.5, 0.05, [1, 0.2, 0.1], 1); await lay(swirl(1));
    const from = await sums(), readings = [], STEPS = 8;
    for (let i = 0; i < STEPS; i++) { await lay(swirl(1)); readings.push(await s.measureMotionNow()); }
    const to = await sums(), mean = (k) => readings.reduce((a, r) => a + r[k], 0) / STEPS;
    out.push({ thinGap, what: 'blob', got: { speed: mean('speed'), turning: mean('turning'), driftX: mean('driftX'), driftY: mean('driftY') }, went: { driftX: (to.mx - from.mx) / (STEPS * SEC), driftY: (to.my - from.my) / (STEPS * SEC) } });
  }
  return { out, paper: { turning: (W * perUnit * 60) / (2 * Math.PI) * 0.19635, speed: W * perUnit * 0.10472 } };
}

function motionRows(r) {
  // One without the other is a build half done, and says so.
  if (r.has) return { rows: [['the solver measures its motion', false, r.has.length ? `${r.has[0]} alone: this check needs both` : 'no measureMotion or measureMotionNow on it']], asBefore: !r.has.length };
  const rows = [], { out, paper } = r;
  const of = (thinGap, what) => out.find((o) => o.thinGap === thinGap && o.what === what);
  for (const thinGap of [0, 1]) {
    const on = thinGap ? 'on a thin gap' : 'on the old plate';
    const still = of(thinGap, 'still'), swirl = of(thinGap, 'swirl'), mirror = of(thinGap, 'mirror'), pair = of(thinGap, 'pair'), blob = of(thinGap, 'blob');
    rows.push([`still liquid reads nothing ${on}`, still.got && Object.values(still.got).every((v) => Math.abs(v) < 1e-6), four(still.got)]);
    if (!thinGap) rows.push([`a swirl of known speed reads it within ${WITHIN * 100}%`, off(swirl.got?.turning, paper.turning) < WITHIN && off(swirl.got?.speed, paper.speed) < WITHIN, `${four(swirl.got)}; on paper ${n3(paper.turning)} turns a minute at ${n3(paper.speed)}`]);
    // A swirl so weak that everything reads alike would pass every line below.
    rows.push([`the reading is the solver's own field, summed ${thinGap ? 'over the round of the dish' : 'over the plate'}`, swirl.sum.turning > 0.2 && off(swirl.got?.turning, swirl.sum.turning) < SAME && off(swirl.got?.speed, swirl.sum.speed) < SAME, `${four(swirl.got)}; the field ${four(swirl.sum)}`]);
    rows.push([`anticlockwise is above zero and its mirror below, by as much, ${on}`, swirl.got?.turning > 0 && off(mirror.got?.turning, mirror.sum.turning) < SAME && mirror.got.turning < 0 && off(-mirror.got.turning, swirl.got.turning) < WITHIN, `${n3(swirl.got?.turning)} and ${n3(mirror.got?.turning)}`]);
    rows.push([`two swirls turning opposite ways read no turning, and still some speed, ${on}`, Math.abs(pair.got?.turning) < 0.02 * swirl.got?.turning && pair.got.speed > 0.1 * swirl.got.speed && off(pair.got.speed, pair.sum.speed) < SAME, four(pair.got)]);
    rows.push([`with no colour on the plate there is no drift ${on}`, swirl.got?.driftX === 0 && swirl.got.driftY === 0, `${n3(swirl.got?.driftX)}, ${n3(swirl.got?.driftY)}`]);
    const far = Math.hypot(blob.went.driftX, blob.went.driftY);
    rows.push([`a blob to the right in it goes up, as fast as drift says, ${on}`, blob.went.driftY > 0.01 && off(blob.got.driftX, blob.went.driftX, far) < WITHIN && off(blob.got.driftY, blob.went.driftY, far) < WITHIN, `drift ${n3(blob.got.driftX)}, ${n3(blob.got.driftY)}; its middle went ${n3(blob.went.driftX)}, ${n3(blob.went.driftY)} plates a second`]);
    rows.push([`the one a frame asks for gives the same, once it lands, ${on}`, swirl.live && off(swirl.live.turning, swirl.got.turning) < SAME && off(swirl.live.speed, swirl.got.speed) < SAME, four(swirl.live)]);
  }
  return { rows, asBefore: false };
}

// ── The page's report ─────────────────────────────────────────────────

/** `useShowFeed` itself, with a plate and a relay that only write down what they are asked and told. */
async function doorRows(page) {
  const { outputFiles } = await build({
    bundle: true, format: 'iife', write: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    // The add-on's engine comes with the page's code by name (src/addons/wall.ts, 61c-1) and is Vite's to serve.
    // Nothing here ever raises a wall, so it is bundled as nothing.
    loader: { '.wasm': 'empty' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import { createElement } from 'react';
      import { createRoot } from 'react-dom/client';
      import { useShowFeed } from './src/app/useShowFeed';
      import { addonOff, addonOn, setAddonsLink } from './src/app/addonsNow';
      import { putDevices } from './src/lib/devices';
      const said = [], motion = { speed: 0.03, turning: -1.5, driftX: 0.01, driftY: -0.02 };
      const door = { asked: 0, kicks: 0, beats: 0, said, answer: motion };
      const hear = { current: null };
      const wall = { current: { layerReport: () => [{ index: 0, fill: 0.5, colour: '#3366cc' }], kicks: () => door.kicks, motionReport: () => { door.asked++; return door.answer; } } };
      const relay = { current: (m) => { if (m.type === 'lights') said.push(m); if (m.type === 'beat') door.beats++; } }, dark = { current: false }, tempo = { current: null };
      const deps = { connected: true, relaySendRef: relay, wallRef: wall, blackoutRef: dark, hear: () => null, tempoRef: tempo, oscOutHearRef: hear };
      function App() { useShowFeed(deps); return null; }
      createRoot(document.body.appendChild(document.createElement('div'))).render(createElement(App));
      door.osc = (on) => hear.current?.({ type: 'osc-out', on, pro: true, says: on ? 'on' : 'off', target: '127.0.0.1:7000' });
      // Asked for and not yet answered by the show server: on, as far as the page's feed goes, and no wall raised.
      door.addon = (on) => { setAddonsLink(on ? () => {} : null); if (on) addonOn({ id: 'one', name: 'One', source: '' }); else addonOff('one'); };
      // As the show server's device-list says it (app/useRemote.ts): let in, and on the link or not.
      door.gadget = (connected) => putDevices({ on: true, asks: [], devices: [{ id: 'k3v9', name: 'Strip', mode: 'listen', connected }] });
      window.door = door;` },
  });
  await page.addScriptTag({ content: outputFiles[0].text });
  const r = await page.evaluate(async () => {
    const d = window.door, wait = (ms) => new Promise((x) => setTimeout(x, ms));
    const spell = async () => { await wait(150); d.said.length = 0; d.asked = 0; d.beats = 0; for (let k = 0; k < 7; k++) { d.kicks++; await wait(100); } return { beats: d.beats, asked: d.asked, reports: d.said.length, moving: d.said.filter((m) => m.motion).length, last: d.said.at(-1)?.motion ?? null }; };
    const quiet = await spell();
    d.osc(true); const on = await spell();
    d.answer = null; const blind = await spell();
    d.osc(false); const again = await spell();
    d.answer = { speed: 0.03, turning: -1.5, driftX: 0.01, driftY: -0.02 };
    d.addon(true); const addon = await spell();
    d.addon(false); const gone = await spell();
    d.gadget(false); const known = await spell();
    d.gadget(true); const gadget = await spell();
    d.gadget(false); const left = await spell();
    return { quiet, on, blind, again, addon, gone, known, gadget, left };
  });
  const rows = [
    ['with nobody listening the plate is not asked, and the report is as it was', r.quiet.reports > 5 && r.quiet.asked === 0 && r.quiet.moving === 0, `asked ${r.quiet.asked} times in ${r.quiet.reports} reports`],
    ['with OSC out on, every report says how the liquid moves', r.on.reports > 5 && r.on.moving === r.on.reports && r.on.last?.speed === 0.03 && r.on.last.turning === -1.5 && r.on.last.driftX === 0.01 && r.on.last.driftY === -0.02, `${r.on.moving} of ${r.on.reports}, the last ${four(r.on.last)}`],
    ['asked for once a report, no oftener', r.on.asked > 0 && r.on.asked <= r.on.reports + 1, `${r.on.asked} times in ${r.on.reports}`],
    ['a plate that cannot tell sends its report without', r.blind.reports > 5 && r.blind.moving === 0, `${r.blind.moving} of ${r.blind.reports}`],
    ['switched off, it is asked no more', r.on.asked > 0 && r.again.reports > 5 && r.again.asked === 0, `asked ${r.again.asked} times in ${r.again.reports}`],
    ['an add-on on its own is told how the liquid moves, with OSC out off', r.addon.reports > 5 && r.addon.moving === r.addon.reports && r.addon.last?.turning === -1.5, `${r.addon.moving} of ${r.addon.reports}, the last ${four(r.addon.last)}`],
    ['and with it off the plate is asked no more', r.addon.asked > 0 && r.gone.reports > 5 && r.gone.asked === 0, `asked ${r.gone.asked} times in ${r.gone.reports}`],
    // A lamp on a show with no VJ app is the usual one, and the server can only pass on what the page sends it.
    ['a gadget on its own is sent how the liquid moves, and every beat', r.gadget.reports > 5 && r.gadget.moving === r.gadget.reports && r.gadget.last?.turning === -1.5 && r.gadget.beats === 7, `${r.gadget.moving} of ${r.gadget.reports}, ${r.gadget.beats} of 7 beats`],
    ['one that is let in and not here, or has left, is sent for no more', [r.known, r.left].every((s) => s.reports > 5 && s.asked === 0 && s.beats === 0), `asked ${r.known.asked} and ${r.left.asked} times, ${r.known.beats} and ${r.left.beats} beats`],
  ];
  return { rows, asBefore: Object.values(r).every((s) => s.asked === 0 && s.moving === 0 && s.reports > 5) };
}

if (wanted('osc')) { const { rows, asBefore } = oscRows(); group('osc', 'motion in OSC out', rows, asBefore); }
if (wanted('layers')) { const { rows, asBefore } = await layerRows(); group('layers', 'the plates added into one', rows, asBefore); }
if (wanted('handle')) { const { rows, asBefore } = await handleRows(); group('handle', 'the plate’s own report', rows, asBefore); }
if (wanted('motion') || wanted('door')) {
  const { page, close } = await openLab();
  try {
    if (wanted('door')) { const { rows, asBefore } = await doorRows(page); group('door', 'the page’s report', rows, asBefore); }
    if (wanted('motion')) { const { rows, asBefore } = motionRows(await page.evaluate(plates)); group('motion', 'the plate’s motion', rows, asBefore); }
  } catch (e) { check('the lab ran', false, e.message.slice(0, 300)); } finally { await close(); }
}
console.log(failed ? `\n${failed} of ${passed + failed} failed${waiting ? `, ${waiting} owed` : ''}` : `\nall ${passed} passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
