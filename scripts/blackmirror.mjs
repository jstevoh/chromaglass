#!/usr/bin/env node
/**
 * Ferrofluid seen only by the glints on it (PLAN 62-6, Black Mirror): `npm run blackmirror`.
 *
 * What was asked, for a dark room: ferrofluid spikes in the dark with small
 * moving glints, and no other light. Magnet Garden and the app's other
 * ferrofluid looks are the opposite: the liquid is a black shape on a lit
 * plate, and its gloss is drawn on top of that plate.
 *
 * The phenomenon. Ferrofluid is black and its surface is a mirror, a poor
 * one (4% at a square look, as any oil). In a dark room with a few small lamps
 * standing well away from the dish, a level pool sends every lamp past the
 * eye and is as black as the table. Bring a magnet up under it and, past a
 * sharp onset (Rosensweig), the surface stands in spikes, and each spike has
 * somewhere on its side the one slope that turns a lamp into the eye: a small
 * bright point a lamp, a spike. So light means slope, the slopes that are lit
 * are a few small patches of all there are (one a lamp, the same on every
 * spike), and everything else is black. That is what tells this from a
 * shaded relief, in which every side facing a lamp is grey, and it is
 * measured here as such.
 *
 * The music is a hand with a magnet under the glass. Spikes take about a second
 * to stand, so a drum has to bring its magnet up, hold it, and let it sink
 * slowly; a magnet that only jumps with the hit raises nothing. The owner
 * found the first two night looks very fast, so how slowly this one sinks,
 * how slowly its glints walk and how seldom a place stands and falls again are lines.
 *
 * It was written before the look, so its lines are owed until the look is built:
 *
 *   npm run blackmirror -- --owed=look,plate,hit   (as checks.json runs it until then)
 *
 *   look   (Node) A look `black-mirror`, named Black Mirror, among the Night
 *          looks, with ferrofluid, lit by a dial `glintLamp` at 1, nothing
 *          pressing and no kick bloom, and no cord from the music to the light,
 *          the ferrofluid or the plate's one magnet. Night (62-3) leaves it as made.
 *   plate  (the lab, the real shaders, over spikes of a known shape) At 0 the
 *          plate is, to the byte, what a build without a line of it draws. At
 *          1 a level pool, bare water, dye and oil are exactly black. Spikes
 *          standing at two places are lit only where they slope, in a few
 *          small patches of slope, over a picture nine tenths black and under
 *          2% of white. A thirtieth of a second moves the glints by next to
 *          nothing, and twenty seconds moves them.
 *   hit    (Node, the app's own music step and magnet step, to the
 *          parameters the solver is handed) With no music a few spikes stand
 *          at one place that walks slowly. A kick stands them at the kick's place
 *          and nowhere else, for a second or more, and they sink; a snare does
 *          at its own. Under a loud song no place flutters, and most of the
 *          dish stays flat: three magnets at once as strong as the Magnet
 *          tool's own stand over a third of it, which is too many. (A kick on
 *          every beat comes back before its spikes have sunk, so they breathe
 *          and stand through a steady bar and sink when the drum rests: slow
 *          is what was asked.) Then the look's own settings in the lab keep
 *          the picture as dark as the dial's.
 *
 * A line that is owed prints as owed and does not fail while what it is owed
 * for is not there. Once it is there a red line fails, and a group with no
 * red line left fails until its word is taken out of --owed in
 * scripts/checks.json, in the pull request that builds it. Three lines are
 * never owed, because main meets them and the rest stand on them: the spikes
 * are in the plate as they were laid, the plate under the lamp draws them,
 * and the Magnet tool's own magnet is past the onset by this check's sum.
 *
 * Why the spikes are laid and not grown: a software GPU takes about seven
 * seconds a step with a magnet under the plate, and `npm run spikes` (240
 * steps) already holds how the solver grows them. Laid, every slope is known.
 *
 * `--fault=flat` (no spikes laid) must go red today. Each of these must go red
 * once its lines are built; run them without --owed: `--fault=lit` (the lamp
 * left on), `flood` (the whole dish in spikes), `still` and `fast` (the
 * glints' clock stopped, and thirty times over), `short` (every magnet cord lets go
 * in a tenth of a second), `press` (the look given a squeeze on the beat).
 * `--node` stops before the lab. BM_RAW=<file> writes what was read there.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { readFileSync, rmSync } from 'node:fs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const FAULT = arg('fault');
const IDS = ['look', 'plate', 'hit'], FAULTS = ['', 'flat', 'lit', 'flood', 'still', 'fast', 'short', 'press'];
const owed = new Set(arg('owed').split(',').filter(Boolean));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const bad = [...owed].filter((id) => !IDS.includes(id));
if (bad.length) check('every word in --owed is a group of this check', false, `unknown: ${bad.join(', ')} (known: ${IDS.join(', ')})`);
if (!FAULTS.includes(FAULT)) { console.error(`--fault=${FAULT}: not one of ${FAULTS.slice(1).join(', ')}`); process.exit(2); }

/*
  What each group is owed for, decided from what is measured and never from
  the source's text: `look` and `hit` while there is no such look and Night
  does not know the dial; `plate` while the plate draws the same bytes with
  the dial at 1 as at 0. Set below as each is read.
*/
const absent = { look: true, plate: true, hit: true };
const red = { look: 0, plate: 0, hit: 0 };
const ran = new Set();
let waiting = 0;
const line = (id, name, ok, detail = '') => {
  if (!ok) red[id]++;
  if (ok || !owed.has(id)) return check(name, ok, detail);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  waiting++; console.log(` owed ${name} — ${detail} [${id}]`);
};
const done = () => {
  for (const id of owed) if (IDS.includes(id) && ran.has(id) && !red[id]) check(`${id} is owed`, false, `every line of it passes: take "${id}" out of --owed in scripts/checks.json`);
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} ok${waiting ? `, ${waiting} owed` : ''}`);
  process.exit(failed.length ? 1 : 0);
};
const pct = (v, d = 1) => `${(100 * v).toFixed(d)}%`;

// ── A. The look (Node) ─────────────────────────────────────────────
// The solver's own flags, which a browser has and Node does not.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const lawsOut = `node_modules/.cache/blackmirror-laws-${process.pid}.mjs`;
await build({
  stdin: {
    contents: `
      export { PRESETS } from './src/presets.ts'; export { NIGHT_LOOKS } from './src/presetsNight.ts';
      export { PRESET_AREAS } from './src/lib/plateAreas.ts'; export { nightOn } from './src/lib/nightLamp.ts';
      export { DEFAULT_SETTINGS } from './src/types.ts'; export { phasePourShape } from './src/presetPlate.ts';
      export { phasePour, phasePourLevel } from './src/lib/phasePour.ts'; export { discFieldVec, MAGNET_RADIUS } from './src/gpu/wgsl/magnetDisc.ts';
      export { SPIKE_PITCH, SPIKE_ONSET, SPIKE_B_REF } from './src/gpu/wgsl/spikes.ts'; export { FILM_H0 } from './src/gpu/wgsl/standing.ts';
      export { planStandingPatches } from './src/gpu/fluid/phase.ts'; export { setMasters } from './src/lib/musicCords.ts';
      export { makeEngineState } from './src/engine/state.ts'; export { makeInbox } from './src/engine/inbox.ts'; export { makePlate } from './src/engine/plate.ts';
      export { makeStepMusic } from './src/engine/frame/stepMusic.ts'; export { makeMagnetFor } from './src/engine/frame/magnet.ts';
      export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { GRID_SIZE } from './src/sim/constants.ts';
      export { beginFixedClock, tickFixedClock, endFixedClock, showNow } from './src/lib/showClock.ts';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'error',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
rmSync(lawsOut, { force: true });

const ID = 'black-mirror';
const found = L.PRESETS.find((p) => p.id === ID) ?? L.NIGHT_LOOKS.find((p) => p.id === ID);
// The look as the lines below read it, with the fault in it: a squeeze on the beat, or hands that let go at once.
const faulted = (s) => (FAULT === 'press' ? { ...s, beatSqueeze: 0.35 }
  : FAULT === 'short' ? { ...s, sceneMappings: (s.sceneMappings ?? []).map((m) => (m.source === 'hits' ? { ...m, release: 0.1 } : m)) } : s);
const look = found ? { ...found, settings: faulted(found.settings) } : undefined;
const areas = L.PRESET_AREAS[ID] ?? [];
const nightKnows = L.nightOn({ night: 2, glintLamp: 1 }) !== L.nightOn({ night: 2 });
/*
  Begun, by any of its ends: a look under this id or this name, or any look
  that turns the dial up. Once one end is in, `look` and `hit` are held to
  their lines. (The shader alone, ahead of the look, leaves them owed: two
  pull requests are fair.)
*/
const built = [...L.PRESETS, ...L.NIGHT_LOOKS].some((p) => p.id === ID || p.name === 'Black Mirror' || (p.settings?.glintLamp ?? 0) > 0);
absent.look = !built && !nightKnows;
absent.hit = !built;
ran.add('look');
// A cord a master holds at 0 lays nothing, and the app leaves it out.
const live = (m) => (m.masters ?? []).every((k) => (look.settings[k] ?? 1) > 0);
const cords = (look?.settings.sceneMappings ?? []).filter((m) => live(m));
{
  const s = look?.settings ?? {};
  const listed = L.PRESETS.some((p) => p.id === ID) && L.NIGHT_LOOKS.some((p) => p.id === ID);
  const pressing = cords.filter((m) => m.setting === 'platePressure' || m.setting === 'beatSqueeze').length;
  // No other light: the dishes' other own lamps are out, and no bubble is there to catch one (the lines below play the look without bubbles).
  const others = ['uvLamp', 'fireLamp', 'edgeLamp', 'clockGlow', 'bubbles'].filter((k) => ((look ? { ...L.DEFAULT_SETTINGS, ...s } : {})[k] ?? 0) > 0);
  line('look', 'Black Mirror is a Night look: ferrofluid by its own far lamps and no other, nothing pressing the glass, no kick bloom',
    !!look && listed && look.name === 'Black Mirror' && s.glintLamp === 1 && s.phaseAmount >= 0.5 && s.beatSqueeze === 0 && s.kickBloom === 0 && pressing === 0 && others.length === 0,
    look ? `listed ${listed}, named ${look.name}, glintLamp ${s.glintLamp}, phaseAmount ${s.phaseAmount}, beatSqueeze ${s.beatSqueeze}, kickBloom ${s.kickBloom}, ${pressing} cords that press, other light or bubbles in it: ${others.join(', ') || 'none'}` : `no look "${ID}" in the list`);
  /*
    The plate's own dials for the light, the ferrofluid and the one magnet are
    the whole dish's: a cord on one would brighten, or stand, everything at
    once. The drums work at places, which the hit lines below play.
  */
  const whole = cords.filter((m) => /^(glintLamp|magnet|phase|ferro|night|bloom|saturationBoost|globalSpeed|rotationSpeed)/.test(m.setting)).map((m) => `${m.feature} on ${m.setting}`);
  line('look', 'and no cord of it takes the light, the ferrofluid or the plate\'s one magnet: its drums work at places', !!look && whole.length === 0, look ? whole.join(', ') || 'none' : 'no look to read');
  const on = L.nightOn({ night: 2, glintLamp: 1 }), plain = L.nightOn({ night: 2 }), half = L.nightOn({ night: 2, glintLamp: 0.5 });
  line('look', 'Night leaves a dish lit by its own lamps as it is made, and half way takes half',
    on === 0 && plain === 2 && Math.abs(half - 1) < 1e-9, `Night 2 is ${on} with the dial at 1, ${half} at a half and ${plain} without it`);
}

// ── B. The hands (Node) ────────────────────────────────────────────
/** Every magnet the solver is handed on a step, each with its own depth and pull. */
const magnetsOf = (p) => {
  const main = p.magnetStrength > 1e-4 ? [{ x: p.magnetX, y: p.magnetY, h: p.magnetHeight, w: p.magnetStrength }] : [];
  return [...main, ...(p.extraMagnets ?? []).map((m) => ({ x: m.x, y: m.y, h: m.height ?? p.magnetHeight, w: m.strength ?? p.magnetStrength }))].filter((m) => m.w > 1e-4);
};
/** The field through the glass at a place, the magnets added as fields, in onsets: over 1 a spike stands. */
const standsAt = (mags, x, y, a = L.MAGNET_RADIUS) => Math.abs(mags.reduce((s, m) => s + m.w * L.discFieldVec(Math.hypot(x - m.x, y - m.y), m.h, a)[1], 0)) / L.SPIKE_B_REF / L.SPIKE_ONSET;
{
  const by = (strength, height) => {
    const p = { magnetX: 0.5, magnetY: 0.5, magnetStrength: strength, magnetHeight: height, magnetRadius: L.MAGNET_RADIUS };
    return [standsAt(magnetsOf(p), 0.5, 0.5), L.planStandingPatches(true, false, p).spikeAmt];
  };
  const near = by(0.9, 0.135), far = by(0.9, 0.5);
  check('the Magnet tool\'s magnet is past the onset under the glass and not from far off, by this check\'s sum and by the solver\'s',
    near[0] > 2 && near[1] > 0 && far[0] < 0.7 && far[1] === 0, `${near[0].toFixed(2)} onsets close (the solver stands ${near[1].toFixed(2)}), ${far[0].toFixed(2)} far (${far[1].toFixed(2)})`);
}
const FPS = 30;
/*
  What the app hands its magnet step, by name, read from the one place it does
  (src/engine/mount.ts). The harness holds every ref there is, so handing it
  all of them would play a look whose drums never reach the magnet in the app.
*/
const MAGNET_REFS = (() => {
  const call = /makeMagnetFor\(\{([^{}]*)\}\)/.exec(readFileSync('src/engine/mount.ts', 'utf8').replace(/\/\/[^\n]*/g, ''));
  if (!call) throw new Error('blackmirror: no makeMagnetFor({ … }) with plain names in src/engine/mount.ts, so what the app hands it cannot be read');
  return call[1].split(',').map((s) => s.trim().split(':')[0].trim()).filter(Boolean);
})();
/**
 * The look played by the app itself: its cords through `makeStepMusic`, its
 * magnets through `makeMagnetFor` (handed what the app hands it), and the step the solver is handed read
 * back from `lastStep` (as `npm run halfstep` reads it). `song(t)` gives a drum's or
 * a reading's level at a time; a tenth of a second apart, the whole frame is read.
 */
const perform = (seconds, song) => {
  const settings = { ...L.DEFAULT_SETTINGS, ...look.settings, layerCount: 1, bubbles: 0 };
  L.beginFixedClock(FPS);
  const sim = new L.FluidSimulation(L.GRID_SIZE, 0, 0, 0.1);
  sim.dtSeconds = 1 / FPS;
  // The liquid itself is not read here, only what the solver is asked for, so the CPU's own flow is left out (most of a minute otherwise).
  for (const k of ['linSolve', 'project', 'advect', 'advectMacCormack', 'applyCurlTurbulence']) if (typeof sim[k] === 'function') sim[k] = () => {};
  const state = L.makeEngineState();
  const inbox = L.makeInbox({
    settings, counts: { seeds: 0, clears: 0, drains: 0 },
    // Automation on, as it is at a show: it is what walks a look's magnet.
    desk: { activeLayer: 0, selectedLiquid: 'water', activeTool: 'dropper', toolAmount: 1, isActive: true, isAutomated: true, output: null, soundBindings: [] },
  }, state);
  const refs = { ...state, ...inbox, ...L.makePlate(state, inbox), c01: (v) => Math.max(0, Math.min(1, v)), fluidsRef: { current: [sim] }, areasOf: () => areas, emit: () => {} };
  refs.isActiveRef.current = true; refs.isAutomatedRef.current = true;
  const music = L.makeStepMusic(refs), magnetFor = L.makeMagnetFor(Object.fromEntries(MAGNET_REFS.map((k) => [k, refs[k]])));
  const frames = [];
  for (let i = 0; i < seconds * FPS; i++) {
    const t = i / FPS, loud = song(t, 'energy'), features = {};
    for (const m of cords) if (m.source === 'sound' || m.source === 'bands') features[m.feature] = song(t, m.feature);
    const audio = { bass: 255 * song(t, 'bass'), mid: 255 * song(t, 'mid'), treble: 255 * song(t, 'treble'), energy: loud, volume: song(t, 'volume'), timbre: 0.5, complexity: 0.5, tempo: 120, features };
    const ctx = { room: null, film: null, shape: null, sound: audio, hits: { value: (f) => song(t, f) }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 0, masters: refs.cordMastersRef.current };
    L.setMasters(refs.cordMastersRef.current, settings, audio);
    L.tickFixedClock();
    music(0, 1 / FPS, settings, audio, ctx, L.showNow(), false);
    sim.step(magnetFor(settings), t, () => 0);
    frames.push({ t, mags: magnetsOf(sim.lastStep), a: sim.lastStep.magnetRadius ?? L.MAGNET_RADIUS, stands: L.planStandingPatches(true, false, sim.lastStep).spikeAmt });
  }
  L.endFixedClock();
  return frames;
};
// A drum as HitSource gives it: up at once, gone in a quarter of a second.
const drum = (t, at) => (t >= at && t < at + 0.25 ? 0.8 * (1 - (t - at) / 0.25) : 0);
const beats = (t, first, every) => (t < first ? 0 : drum((t - first) % every, 0));
/** The dish on a grid: every cell inside it whose field is past the onset. */
const G = 50, CELLS = Array.from({ length: G * G }, (_, k) => [(k % G + 0.5) / G, (Math.floor(k / G) + 0.5) / G]).filter(([x, y]) => Math.hypot(x - 0.5, y - 0.5) < 0.47);
const standing = (f) => CELLS.filter(([x, y]) => standsAt(f.mags, x, y, f.a) > 1);
let hands = null;
if (look && areas.length) {
  const quiet = perform(60, () => 0);
  const slow = quiet.filter((_, i) => i % 15 === 0).map((f) => ({ ...f, cells: standing(f) }));
  const solo = (feature) => perform(10, (t, f) => (f === feature ? drum(t, 2) : 0));
  /*
    Where a drum stands the spikes: what is past the onset while it is down,
    by a whole onset more than in the same second with no drum (the look's own
    magnet walks the same path in both), the middle of it weighed by the
    field. The ground between two magnets, where the one only tips the other's
    field over the onset, is not the drum's own place.
  */
  const read = (feature) => {
    const run = solo(feature);
    let best = null;
    for (let i = 60; i < run.length; i += 3) {
      const fresh = standing(run[i]).filter((c) => standsAt(run[i].mags, ...c, run[i].a) > 1 + standsAt(quiet[i].mags, ...c, quiet[i].a));
      if (fresh.length && (!best || fresh.length > best.fresh.length)) best = { i, fresh };
    }
    if (!best) return { feature, at: null };
    let w = 0, x = 0, y = 0;
    for (const c of best.fresh) { const b = standsAt(run[best.i].mags, ...c, run[best.i].a); w += b; x += b * c[0]; y += b * c[1]; }
    const at = [x / w, y / w], row = run.map((f) => standsAt(f.mags, ...at, f.a));
    const up = row.findIndex((v, i) => i >= 60 && v > 1), top = Math.max(...row), crest = row.indexOf(top);
    let down = crest; while (down < row.length && row[down] > 1) down++;
    return {
      feature, at, top, before: Math.max(...row.slice(0, 60)), wait: (up - 60) / 30, held: (down - up) / 30, sink: (down - crest) / 30, sank: down < row.length, solver: run[crest].stands,
      wide: Math.max(...best.fresh.map(([cx, cy]) => Math.hypot(cx - at[0], cy - at[1]))),
      across: (o) => Math.max(...run.slice(60).map((f) => standsAt(f.mags, ...o, f.a))),
      // The most the field there gives up in a thirtieth of a second, as a share of its most.
      drop: Math.max(0, ...row.slice(crest).map((v, i, r) => (i ? r[i - 1] - v : 0))) / top,
    };
  };
  const kick = read('kickHit'), snare = read('snareHit');
  // A loud song: four kicks and two snares to the bar at 120, hats on the eighths, every band and reading held up.
  const loud = perform(16, (t, f) => (f === 'kickHit' ? beats(t, 0, 0.5) : f === 'snareHit' ? beats(t, 0.5, 1) : f === 'hatsHit' ? beats(t, 0.25, 0.25) : /Hit$/.test(f) ? beats(t, 0, 2) : 0.65));
  /*
    How often any place in the dish stands and falls, and not only the two
    drums': up past one and a half onsets, down under 0.7, so the edge of a
    patch that hardly moves is not counted each time it breathes.
  */
  const flips = Math.max(...CELLS.map((c) => {
    let up = false, n = 0;
    loud.slice(60).forEach((f, i) => { const v = standsAt(f.mags, ...c, f.a), now = up ? v > 0.7 : v > 1.5; if (i && now !== up) n++; up = now; });
    return n;
  }));
  const walk = (run) => Math.max(0, ...run.map((f, i) => (i && f.mags[0] && run[i - 1].mags[0] && f.mags.length === run[i - 1].mags.length ? 30 * Math.max(...f.mags.map((m, k) => Math.hypot(m.x - run[i - 1].mags[k].x, m.y - run[i - 1].mags[k].y))) : 0)));
  const drops = L.phasePour(L.phasePourShape(ID), look.settings.phaseScale ?? 0.4), level = L.phasePourLevel(drops);
  const wet = (x, y) => Math.min(1, drops.reduce((s, d) => { const q = ((x - d.x) ** 2 + (y - d.y) ** 2) / (d.r * d.r); return q < 1 ? s + (1 - q) * d.amount : s; }, 0)) > level;
  const under = (at) => (at ? CELLS.filter(([x, y]) => Math.hypot(x - at[0], y - at[1]) < 0.08).every(([x, y]) => wet(x, y)) : false);
  const middles = slow.map((f) => f.cells.reduce((s, c) => [s[0] + c[0] / f.cells.length, s[1] + c[1] / f.cells.length], [0, 0]));
  // What a drum stands at the other drum's place, and how far of its own it is from its middle.
  hands = {
    restAt: middles[0],
    apartAt: [kick, snare].map((r, i) => { const o = [kick, snare][1 - i]; return r.at && o.at ? r.across(o.at) : 9; }),
    roam: Math.max(...middles.map((m) => Math.hypot(m[0] - middles[0][0], m[1] - middles[0][1]))),
    kick, snare, flips,
    rest: slow.map((f) => f.cells.length / CELLS.length), walk: [walk(quiet), walk(loud)],
    loudArea: Math.max(...loud.filter((_, i) => i % 6 === 0).map((f) => standing(f).length / CELLS.length)),
    most: Math.max(...loud.map((f) => f.mags.length)), under: [under(kick.at), under(snare.at), slow.every((f) => f.cells.filter(([x, y]) => wet(x, y)).length >= 0.6 * f.cells.length)],
  };
  if (process.env.BM_RAW) console.log(JSON.stringify({ ...hands, rest: [Math.min(...hands.rest), Math.max(...hands.rest)] }));
}

ran.add('hit');
const NONE = found ? 'the look has no places of its own (lib/plateAreas.ts)' : `no look "${ID}" to play`;
{
  const h = hands, seen = ([x, y]) => Math.abs(x - 0.5) < 0.28 && Math.abs(y - 0.5) < 0.28, xy = (r) => (r.at ? r.at.map((v) => v.toFixed(2)).join(',') : 'nowhere');
  line('hit', 'with no music a few spikes stand at one place, over ferrofluid, and it walks slowly',
    !!h && Math.min(...h.rest) > 0.003 && Math.max(...h.rest) < 0.12 && h.walk[0] < 0.06 && h.roam > 0.04 && h.under[2],
    h ? `${pct(Math.min(...h.rest))} to ${pct(Math.max(...h.rest))} of the dish past the onset over a minute, ${h.walk[0].toFixed(3)} of the plate a second at its fastest, ${h.roam.toFixed(2)} from where it began${h.under[2] ? '' : '; no ferrofluid is poured there'}` : NONE);
  const ok = (r) => !!r.at && seen(r.at) && r.before < 1 && r.wait <= 0.3 && r.top > 2 && r.solver > 0 && r.wide < 0.24;
  const apart = h?.kick.at && h.snare.at ? Math.hypot(h.kick.at[0] - h.snare.at[0], h.kick.at[1] - h.snare.at[1]) : 0;
  line('hit', 'a kick stands spikes at its own place and a snare at its own, in the frame, a quarter of the plate apart, and neither at the other\'s',
    !!h && ok(h.kick) && ok(h.snare) && apart >= 0.25 && h.apartAt.every((v) => v < 1) && h.under[0] && h.under[1],
    h ? `kick at ${xy(h.kick)}, snare at ${xy(h.snare)}, ${apart.toFixed(2)} apart; ${[h.kick, h.snare].map((r) => (r.at ? `${r.before.toFixed(2)} onsets before, ${r.top.toFixed(1)} at most, past it ${r.wait.toFixed(2)} s after the hit, ${r.wide.toFixed(2)} out` : 'no spikes')).join('; ')}; ${h.apartAt.map((v) => v.toFixed(2)).join(' and ')} at the other's; ferrofluid poured under them ${h.under[0]}, ${h.under[1]}` : NONE);
  line('hit', 'each is held up for a second or more, sinks back slowly, and is gone within six',
    !!h && [h.kick, h.snare].every((r) => r.at && r.sank && r.held >= 1 && r.held <= 6 && r.sink >= 0.7 && r.drop <= 0.2),
    h ? [h.kick, h.snare].map((r, i) => `${i ? 'snare' : 'kick'} ${r.at ? `up ${r.held.toFixed(2)} s, ${r.sink.toFixed(2)} of it sinking, ${pct(r.drop, 0)} of its field at most in a thirtieth of a second` : 'never'}`).join('; ') : NONE);
  line('hit', 'under a loud song no place in the dish stands and falls more than once in two seconds, most of the dish stays flat, and the glass has four magnets at most',
    !!h && h.flips <= 14 && h.walk[1] < 0.06 && h.loudArea < 0.3 && h.most <= 4,
    h ? `the place that does it most, ${h.flips} times up or down in fourteen seconds, ${pct(h.loudArea)} of the dish at most, ${h.most} magnets, ${h.walk[1].toFixed(3)} of the plate a second` : NONE);
}
if (process.argv.includes('--node')) done();

// ── C. The plate (the lab) ─────────────────────────────────────────
const { openLab } = await import('./lab.mjs');
let cut = 0;
/*
  The plate with every line of the dial taken out: what 0 must draw to the
  byte. A use in src/gpu/wgsl/plate/ is written as its own guard,
  "if (U.glintLamp > 0.001) { … }" (a block, or one line; more terms joined by
  && are its own), or as its share of another dial's test joined by ||, and
  those are what is cut. A block is cut from its own indent to the brace that
  closes it at that indent, and a brace there that does not end it (an else)
  stops the run: what follows an else is drawn at 0 and is not the dial's to
  take. Comments may name the dial.
*/
const GUARD = 'write each use as "if (U.glintLamp > 0.001) { … }"';
const uncommented = (t) => t.replace(/\/\/[^\n]*/g, '');
const BEFORE = {
  name: 'before-blackmirror',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/][A-Za-z0-9]+\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const out = readFileSync(a.path, 'utf8')
        .replace(/ \|\| U\.glintLamp > 0\.001/g, () => { cut++; return ''; })
        .replace(/U\.glintLamp > 0\.001 \|\| /g, () => { cut++; return ''; })
        .replace(/^([ \t]*)if \(U\.glintLamp > 0\.001(?: &&[^\n|]*)?\) \{[ \t]*(?:\/\/[^\n]*)?\n(?:(?!\1\})[^\n]*\n)*\1\}[^\n]*\n/gm, (m, indent) => {
          const last = m.split('\n').at(-2);
          if (!/^\}[ \t]*(\/\/.*)?$/.test(last.slice(indent.length))) throw new Error(`blackmirror: a block of the dial in ${a.path} closes on "${last.trim()}", which is more than its own brace; ${GUARD}, with no else`);
          cut++; return '';
        })
        .replace(/^[ \t]*if \(U\.glintLamp > 0\.001(?: &&[^\n|]*)?\) \{[^\n]*\}[ \t]*(\/\/[^\n]*)?\n/gm, () => { cut++; return ''; });
      if (/U\.glintLamp/.test(uncommented(out))) throw new Error(`blackmirror: the control left a line of the dial in ${a.path}; ${GUARD}`);
      return { contents: out, loader: 'ts' };
    });
  },
};
/*
  And outside that folder, where the control cuts nothing: the dial may be
  read only inside a WGSL function named for it (glintLamp… in its name), and
  such a function may be called only from the guarded lines above. Anything
  else is in both pictures alike, so equal bytes would not show it.
*/
const strays = [];
{
  const { readdirSync, readFileSync } = await import('node:fs');
  const ROOT = 'src/gpu/wgsl';
  const files = readdirSync(ROOT, { recursive: true }).map(String).filter((f) => f.endsWith('.ts')).map((f) => `${ROOT}/${f.replace(/\\/g, '/')}`);
  const texts = files.map((f) => [f, uncommented(readFileSync(f, 'utf8'))]);
  const own = new Set(texts.flatMap(([, t]) => [...t.matchAll(/\bfn\s+(\w*glintLamp\w*)\s*\(/gi)].map((m) => m[1])));
  const inOwn = (t, i) => { const fns = [...t.slice(0, i).matchAll(/\bfn\s+(\w+)\s*\(/g)]; return fns.length > 0 && own.has(fns.at(-1)[1]); };
  for (const [f, t] of texts) {
    const inPlate = /\/plate\/[A-Za-z0-9]+\.ts$/.test(f);
    if (!inPlate) for (const m of t.matchAll(/U\.glintLamp/g)) if (!inOwn(t, m.index)) strays.push(`${f}: the dial read outside a function named for it`);
    for (const name of own) for (const m of t.matchAll(new RegExp(`\\b${name}\\s*\\(`, 'g'))) {
      if (/\bfn\s+$/.test(t.slice(0, m.index))) continue;
      const lineStart = t.lastIndexOf('\n', m.index) + 1, before = t.slice(Math.max(0, lineStart - 400), m.index);
      if (!inPlate && !inOwn(t, m.index)) strays.push(`${f}: ${name} called outside the plate's guarded lines`);
      else if (inPlate && !/U\.glintLamp > 0\.001/.test(before)) strays.push(`${f}: ${name} called with no guard in the lines above it`);
    }
  }
}


const PX = 400;
/** The spikes the lines are read over: two places of them, a pitch apart each, five times as high as a level pool at their middles. */
const SPOTS = [[0.4, 0.42, 0.13], [0.62, 0.56, 0.13]], TOP = 5;
const scene = async ({ PX, PITCH, SPOTS, TOP, fault, full, own, raw }) => {
  const N = 256, cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, time: 20 };
  const set = { phaseAmount: 0.9, lampGround: 1, glintLamp: fault === 'lit' ? 0 : 1 };
  // The lines that only ask for the same bytes, or for none lit, are read at half the size: a software GPU spends most of this check here.
  const SMALL = PX / 2;
  const shot = async (s = {}, c = {}, px = PX) => new Uint8ClampedArray(await lab.render(px, { ...set, ...s }, { ...cam, ...c }));
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const luma = (p, k) => (0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]) / 255;
  const mean = (p) => { let m = 0; for (let i = 0; i < p.length; i += 4) m += luma(p, i); return m / (p.length / 4); };
  const black = (p) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (luma(p, i) < 0.04) n++; return n / (p.length / 4); };
  const top = (p) => { let m = 0; for (let i = 0; i < p.length; i += 4) m = Math.max(m, p[i], p[i + 1], p[i + 2]); return m; };
  // The same with each picture as a share of its own light: only what is somewhere else counts, not a whole that grew or dimmed.
  const shifted = (p, q) => { let a = 0, b = 0, d = 0; for (let i = 0; i < p.length; i += 4) { a += luma(p, i); b += luma(q, i); } if (!a || !b) return 0; for (let i = 0; i < p.length; i += 4) d += Math.abs(luma(p, i) / a - luma(q, i) / b) / 2; return d; };
  const moved = (p, q) => { let d = 0, s = 0; for (let i = 0; i < p.length; i += 4) { d += Math.abs(luma(p, i) - luma(q, i)); s += luma(p, i); } return s > 0 ? d / s : 0; };
  // Ferrofluid in the solver's own texture, as high at every cell as it is told, and the view the plate reads packed from it. No step follows: a step would level it.
  const S0 = () => lab.solver();
  const lay = (h) => {
    const S = S0(), f = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) f[i + j * N] = h((i + 0.5) / N, (j + 0.5) / N);
    S.device.queue.writeTexture({ texture: S.phase.read }, f, { bytesPerRow: N * 4 }, [N, N]);
    const enc = S.device.createCommandEncoder(), pass = enc.beginComputePass(); S.packView(pass, 0); pass.end(); S.device.queue.submit([enc.finish()]);
    return f;
  };
  // Spikes in the lattice they stand in (three waves, 60 degrees apart), highest at the middle of their place and nothing at its edge.
  const A = (2 * Math.PI / PITCH) * (2 / Math.sqrt(3));
  const hex = (x, y) => { let s = 0; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + 0.2; s += Math.cos(A * (x * Math.cos(a) + y * Math.sin(a))); } return s / 3; };
  const spiked = (spots, top) => (x, y) => spots.reduce((h, [sx, sy, r]) => {
    const e = 1 - Math.min(1, Math.hypot(x - sx, y - sy) / r) ** 2, c = (hex(x - sx, y - sy) + 0.5) / 1.5;
    return e > 0 ? h * (1 - e) + e * (0.3 + (top - 0.3) * c * c) : h;
  }, Math.hypot(x - 0.5, y - 0.5) < 0.48 ? 0.9 : 0);
  const out = {};

  await lab.create(N); lab.flush(); lab.addPhase(0.5, 0.5, 0.47, 0.9); await lab.step(1, { phaseSharp: 0.6 });
  const spots = fault === 'flat' ? [] : fault === 'flood' ? [[0.5, 0.5, 0.7]] : SPOTS;
  const f = lay(spiked(spots, TOP));
  const off = await shot({ glintLamp: 0 }, {}, SMALL);
  out.hashes = [hash(off), hash(await shot({ glintLamp: 0, layerCount: 2, lampGround: 0.4 }, { backPlate: true, backRotation: 0.7 }, SMALL))];
  if (!full) return out;
  const read = (await lab.phase()).data;
  out.laid = [f.reduce((m, v, i) => Math.max(m, Math.abs(v - read[i])), 0), read.reduce((m, v) => Math.max(m, v), 0)];
  const lit = await shot();
  out.answers = hash(await shot({ glintLamp: 1 }, {}, SMALL)) !== out.hashes[0];
  out.off = [mean(off), black(off)]; out.dark = [mean(lit), black(lit), top(lit)];
  const clock = (s) => 20 + (fault === 'still' ? 0 : fault === 'fast' ? 30 * s : s);
  out.moved = [moved(lit, await shot({}, { time: clock(1 / 30) })), shifted(lit, await shot({}, { time: clock(20) }))];
  // The light by place over the whole frame (a pixel shows the middle two thirds of the dish, its rows running down), and then one place close up, each pixel with the slope of the surface under it.
  const at = (i, j, [cx, cy, zoom]) => [cx + ((i + 0.5) / PX - 0.5) / (1.5 * zoom), cy - ((j + 0.5) / PX - 0.5) / (1.5 * zoom)];
  out.places = SPOTS.map(() => 0); out.light = 0;
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
    const v = luma(lit, 4 * (i + j * PX)), [x, y] = at(i, j, [0.5, 0.5, 1]); out.light += v;
    SPOTS.forEach(([sx, sy, r], n) => { if (Math.hypot(x - sx, y - sy) < r + 0.01) out.places[n] += v; });
  }
  /*
    The slope is read from the cells as laid, over the two each side of a
    point: a spike is ten cells wide, and no picture of it holds finer.
  */
  const cellAt = (x, y) => { const u = Math.min(N - 1.001, Math.max(0, x * N - 0.5)), v = Math.min(N - 1.001, Math.max(0, y * N - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (f[i + j * N] * (1 - a) + f[i + 1 + j * N] * a) * (1 - b) + (f[i + (j + 1) * N] * (1 - a) + f[i + 1 + (j + 1) * N] * a) * b; };
  const c = 1 / N, slope = (x, y) => [(cellAt(x + c, y) - cellAt(x - c, y)) / (2 * c), (cellAt(x, y + c) - cellAt(x, y - c)) / (2 * c)];
  const CLOSE = [SPOTS[0][0], SPOTS[0][1], 4], near = await shot({}, { cx: CLOSE[0], cy: CLOSE[1], zoom: CLOSE[2] });
  out.close = [];
  for (let j = 0; j < PX; j += 2) for (let i = 0; i < PX; i += 2) out.close.push([luma(near, 4 * (i + j * PX)), ...slope(...at(i, j, CLOSE))]);
  if (raw) out.pics = [Array.from(lit), Array.from(near)];
  // A level pool over all the frame shows, and then no ferrofluid, with dye and oil in the water.
  lay(() => 0.9); out.level = top(await shot({}, {}, SMALL));
  lay(() => 0); out.bare = [top(await shot({}, {}, SMALL))];
  lab.dyeDisc(0.4, 0.5, 0.09, [0.05, 0.6, 1.6], 0.5); lab.solver().addMix(0.62, 0.5, 0.06, { oil: 1 }); lab.flush(); await lab.step(1, {}); lay(() => 0);
  out.bare.push(top(await shot({}, {}, SMALL)), mean(await shot({ glintLamp: 0 }, {}, SMALL)));
  // The look itself: its own settings over spikes at its own places, as its two drums and its own magnet would have them all at once, with the dye and the oil still in the dish.
  if (own) { lay(spiked(own.at.map(([x, y]) => [x, y, 0.13]), TOP)); const p = await shot({ ...own.settings, ...(fault === 'lit' ? { glintLamp: 0 } : {}) }); out.own = [mean(p), black(p)]; }
  return out;
};
const own = look && hands ? { settings: look.settings, at: [hands.kick.at, hands.snare.at, hands.restAt].filter(Boolean) } : null;
const run = async (opts, full) => { const { page, close } = await openLab(opts); try { return await page.evaluate(scene, { PX, PITCH: L.SPIKE_PITCH, SPOTS, TOP, fault: FAULT, full, raw: !!process.env.BM_RAW, own: full ? own : null }); } finally { await close(); } };
// Side by side: each has its own page and its own bundle, and one alone leaves half the machine idle.
const [out, before] = await Promise.all([run({}, true), run({ plugins: [BEFORE], tag: 'before-blackmirror' }, false)]);
absent.plate = !out.answers && !built && !nightKnows && strays.length === 0;
ran.add('plate');

/*
  A height in the solver is a share of a level pool, so the surface's own
  slope is the gradient of it times the pool's depth on the spikes' own scale
  (gpu/wgsl/standing.ts, spikes.ts): 1 is 45 degrees.
*/
const SLOPE = L.FILM_H0 * L.SPIKE_PITCH / (2 * Math.PI);
/**
 * How much of the light is in six round patches of slope, 0.1 about their
 * middles and each picked where the most is left: a lamp far off lights one patch, the same on every spike.
 */
const ABOUT = 0.1, PATCHES = 6;
const inPatches = (pts) => {
  const B = 0.02, bins = new Map(); let all = 0;
  for (const [v, gx, gy] of pts) { const k = `${Math.round(gx * SLOPE / B)},${Math.round(gy * SLOPE / B)}`; bins.set(k, (bins.get(k) ?? 0) + v); all += v; }
  let left = [...bins].map(([k, v]) => [...k.split(',').map((n) => n * B), v]), got = 0;
  for (let n = 0; n < PATCHES && left.length; n++) {
    let best = null;
    for (const [x, y] of left) { const s = left.reduce((t, c) => t + (Math.hypot(c[0] - x, c[1] - y) <= ABOUT ? c[2] : 0), 0); if (!best || s > best.s) best = { x, y, s }; }
    got += best.s; left = left.filter((c) => Math.hypot(c[0] - best.x, c[1] - best.y) > ABOUT);
  }
  return all ? got / all : 0;
};
const weight = (pts) => pts.reduce((s, p) => s + p[0], 0), steep = (p) => Math.hypot(p[1], p[2]) * SLOPE;
// The same spikes as a relief map would shade them, every side toward one lamp grey: the picture this is not.
const relief = (p) => (steep(p) < 0.05 ? 0 : Math.max(0, 0.6 - 0.6 * p[1] * SLOPE - 0.5 * p[2] * SLOPE) / Math.hypot(1, steep(p)));
/**
 * The same light with its directions taken out: every pixel given the mean of
 * all that lean as much as it does. Six patches can cover a whole ring of
 * slope, so a glow on every side alike would pass for lamps; lamps taken
 * round like this spread over the ring, and such a glow stays as it was.
 */
const ring = (pts) => {
  const by = new Map(); for (const p of pts) { const k = Math.round(steep(p) / 0.02), b = by.get(k) ?? [0, 0]; b[0] += p[0]; b[1]++; by.set(k, b); }
  return pts.map((p) => { const b = by.get(Math.round(steep(p) / 0.02)); return [b[0] / b[1], p[1], p[2]]; });
};
const light = weight(out.close), flatLit = light ? weight(out.close.filter((p) => steep(p) < 0.05)) / light : 1;
const atPlaces = out.places.map((v) => (out.light ? v / out.light : 0)), shares = [inPatches(out.close), inPatches(out.close.map((p) => [relief(p), p[1], p[2]])), inPatches(ring(out.close))];
if (process.env.BM_RAW) (await import('node:fs')).writeFileSync(process.env.BM_RAW, JSON.stringify(out));

check('the spikes the plate draws are the ones laid, several times as high as a level pool', out.laid[0] < 0.01 && out.laid[1] > 3, `${out.laid[0].toFixed(4)} off at most, ${out.laid[1].toFixed(2)} of a level pool's depth at the highest`);
check('and the plate under today\'s lamp lights something on them', out.off[0] > 0.003, `${pct(out.off[0], 2)} of white, ${pct(out.off[1])} black`);
line('plate', 'at 0 the plate is what a build without a line of the dial draws, to the byte, one plate and two', out.hashes.every((h, i) => h === before.hashes[i]) && strays.length === 0 && (cut > 0 || !out.answers), `${out.hashes.map((h, i) => (h === before.hashes[i] ? 'same' : 'different')).join(' and ')}, ${cut} uses cut${strays.length ? `; ${strays.join('; ')}` : ''}`);
line('plate', 'a level pool of ferrofluid is exactly black, and so are the bare water, dye and oil', out.answers && out.level === 0 && out.bare[0] === 0 && out.bare[1] === 0 && out.bare[2] > 0.003, `brightest byte ${out.level} over the pool, ${out.bare[0]} over water, ${out.bare[1]} with dye and oil in it (today's lamp puts ${pct(out.bare[2])} of white there)`);
line('plate', 'only the spikes are lit, at both places, and only where they slope', out.answers && atPlaces.every((v) => v > 0.25) && atPlaces[0] + atPlaces[1] > 0.99 && flatLit < 0.02, `${pct(atPlaces[0])} and ${pct(atPlaces[1])} of the light at the two places, ${pct(flatLit)} of it on slopes under 3 degrees`);
line('plate', 'the light is glints: a few small patches of slope have nearly all of it', out.answers && shares[0] > 0.8 && shares[1] < 0.6 && shares[2] < 0.6, `${pct(shares[0])} of it in ${PATCHES} patches of slope ${ABOUT} about, where a shaded relief of the same spikes would have ${pct(shares[1])}, and this light turned evenly to every side ${pct(shares[2])}`);
line('plate', 'over nine tenths of the picture is black, and the whole is under 2% of white and bright at its points', out.answers && out.dark[1] > 0.9 && out.dark[0] > 0.001 && out.dark[0] < 0.02 && out.dark[2] > 128, `${pct(out.dark[1])} black, ${pct(out.dark[0], 2)} of white, brightest byte ${out.dark[2]}`);
line('plate', 'the glints creep: next to nothing in a thirtieth of a second, and somewhere else in twenty', out.answers && out.moved[0] < 0.02 && out.moved[1] > 0.1, `${pct(out.moved[0], 2)} of the light moved in a thirtieth, ${pct(out.moved[1])} of it somewhere else in twenty seconds`);
line('hit', 'the look\'s own settings keep it as dark with all three places standing at once and dye and oil in the dish', !!out.own && out.own[1] > 0.88 && out.own[0] > 0.001 && out.own[0] < 0.025, out.own ? `${pct(out.own[1])} black, ${pct(out.own[0], 2)} of white` : NONE);
done();
