#!/usr/bin/env node
/**
 * Cyberpunk Neon's neons stay apart (PLAN 34a-9i), and the colours of the
 * other looks that mixed to one the same way (PLAN 34a-9i-2: Acid Trip,
 * Macro Bead, Stardust Collapse, Fractal Dream, Aurora Borealis; LOOKS below).
 *
 *   npm run neonmix
 *   npm run neonmix -- --survey all [--patch '{"turbulenceScale":0}']
 *
 * Reported on the site's music films (2026-12-09, Cyborg Ninja): within about
 * half a minute the separate neons mixed into one violet-magenta and the
 * frame went flat (the frame's colour spread under 20 at 36 s, ~95% of it one
 * colour from 65 s). Measured in the app on Metal (floodprobe, seventeen runs
 * on the owner's Mac, 384², seed 1): not the song (silent did the same,
 * 12 s later), not heat (the hottest cell under 15 K), not the dye spreading
 * into the dark (the seed covers 92% of the dish from the start and still
 * does), not the regulator. The hues merge: the circular spread of the dye's
 * hue over the dish falls from 26° to 7° in a minute. Off one at a time,
 * Vibration, the dye's diffusion, Rain Drip and Updraft, the Hue Journey,
 * Glass Smear and Plate Pressure, and the motor each left it as it was. Three
 * things are the whole of it, and only together:
 *
 *   - the stirring stick (Turbulence, wgsl/fluid/stir.ts). The look never
 *     named it, so it ran the default 0.5: a rod going round its rosette in
 *     the middle of the dish all the time, silence or not. Off alone, the
 *     minute ended at 17° instead of 7°.
 *   - the water turned over: Centre Gravity 0.5, the concave dish's pull on
 *     the dye heavier than the plate's mean (currentDrive), and Buoyancy
 *     0.8, the lamp-warmed dye lifting up the tipped plate (the sealed
 *     plate's circulation, sealWeight): the dye pools in the middle while
 *     the lamp's heat lifts it out, a conveyor that brings the rim's colour
 *     round into the rod's reach. With the stick and the pull off it still
 *     fell to 19°; with the heat lift off as well, 26° → 25.6°.
 *
 * Five water dyes in one water, stirred by a rod and turned over by a
 * conveyor, are one colour in a minute: that is what a real dish does too,
 * and why a real light show keeps its colours in liquids that do not mix or
 * leaves the water alone between moves. The look now stirs on the kick (its
 * cord on Turbulence) and not between, with no pull and no heat lift.
 *
 * So this loads the look as it ships and as it shipped (the stick, the pull
 * and the heat lift put back), silent, and reads the dye's hue across the dish after a
 * minute of show against the start:
 *
 *   1. as it ships the hue's spread keeps at least KEEP of what it was;
 *   2. with the old recipe it does not: the control, so a check that read
 *      nothing, or a plate that never moves, cannot pass by reading a still
 *      one twice;
 *   3. and the look's plate still moves: its dye rearranged, cell by cell,
 *      MOVES times as much as the same plate frozen (Advection 0).
 *
 * The hue is the dye's own (its absorbance in the solver's readback,
 * `gpu.rbDyeView`, rgb and amount), read where a cell holds more than DYED of
 * dye, as a circular spread (√(−2 ln R), R the mean resultant of the hues,
 * each weighted by its cell's saturation so a greyed mix reads as none).
 *
 * Silent, as the pools check is: the song's half (the music's stir on the
 * mids, which this look now does without) was measured with floodprobe's
 * films (PLAN 34a-9i), and `npm run musicstir` holds that the look carries no
 * music stir and a stir on the kick instead. The old recipe's minute starts
 * when its settings are handed over, after the same ten seconds under the
 * look's own as the others.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { installFrameReader, engineQuery, waitForEngine } from './frame.mjs';
import { PRESETS } from '../src/presets.ts';

const LOOK = 'cyberpunk';
const SECONDS = 60;
/*
  The bars, from the owner's Mac (floodprobe, silent, 384², seed 1): the
  spread over the minute kept 98% with all three off (26.2° → 25.6°), 28%
  as it shipped (26.0° → 7.3°), 65% with only the stick off and 73% with
  the stick and the pull. KEEP sits between the fix and those; the control
  must fall under HALF.
*/
const KEEP = 0.8;
const HALF = 0.5;
/* Frozen still changes cell by cell (the readback's noise, the regulator's trim); the shipped plate must move well past it. */
const MOVES = 1.5;
/* Fewer steps than four fifths of the governed thirty a second would read as a plate that kept its hues. */
const STEPS = 0.8 * 30 * SECONDS;
const DYED = 0.1;
/* The share of the dish a run must keep dyed: 0.92 at the seed, 0.72 after three minutes of song with the fix, about 0.9 with the old recipe. */
const COVER = 0.5;
/*
  The other looks of dyes in one water (PLAN 34a-9i-2, presetsBeat.ts says
  what each was and why): the motors each now ships with, what it kept as it
  shipped before (the survey, %), and the share of the dish its dye covers,
  under COVER on the sparser plates (the survey's runs of the fix: Acid Trip
  86% → 53% and 78% → 48%, Stardust Collapse 25% → 30%, Fractal Dream 44% → 48%, Aurora
  Borealis 58%, Macro Bead 68% → 70%), each bar under the least it read.
  Acid Trip's old recipe runs too, a second control on a plate of four
  colours under a gel rather than Cyberpunk's five neons.
*/
const LOOKS = [
  { id: 'acid-trip', ships: { turbulenceScale: 0, centerGravity: 0, buoyancy: 0 }, old: { turbulenceScale: 0.8, centerGravity: 0.2, buoyancy: 0.6 }, was: 9, cover: 0.35 },
  { id: 'macro-bead', ships: { turbulenceScale: 0 }, was: 23, cover: 0.5 },
  { id: 'stardust-collapse', ships: { turbulenceScale: 0, centerGravity: 0.1, buoyancy: 0 }, was: 39, cover: 0.2 },
  { id: 'fractal-dream', ships: { turbulenceScale: 0, plateUpright: 0 }, was: 44, cover: 0.35 },
  { id: 'aurora-borealis', ships: { plateUpright: 0 }, was: 57, cover: 0.45 },
];

const checks = [];
const check = (n, ok, d = '') => { checks.push({ ok: !!ok }); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

const PORT = port(4369, 'NEONMIX_PORT');
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await untilServing(PORT, { child: server });

const browser = await launchChromium(chromium);
const run = async (name, over, look = LOOK, secs = SECONDS) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await context.newPage();
    await installFrameReader(page);
    await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=${look}&seed=1${engineQuery()}`, { waitUntil: 'load' });
    await page.waitForTimeout(9000);
    await waitForEngine(page);
    for (let t = 0; t < 60; t++) {
      if (await page.evaluate(() => !!window.chromaglassDebug?.().fluids?.[0]?.gpu?.rbDyeView && window.chromaglassDebug().fluids[0].readbacks > 0)) break;
      await page.waitForTimeout(500);
    }
    // Through the app's own setter (a new settings object), as pools.mjs says why (PLAN 19ak-43).
    if (Object.keys(over).length) await page.evaluate((o) => window.chromaglassSettings(o), over);
    const read = (keep) => page.evaluate(([keep, DYED]) => {
      const d = window.chromaglassDebug(), f = d.fluids[0], g = f.gpu;
      const dye = g?.rbDyeView, S = dye ? Math.round(Math.sqrt(dye.length / 4)) : 0;
      let c = 0, s = 0, wSum = 0, n = 0, inDish = 0;
      const cells = keep ? [] : null;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        if (Math.hypot((i + 0.5) / S - 0.5, (j + 0.5) / S - 0.5) >= 0.48) continue;
        const k = (i + j * S) * 4, r = dye[k], gg = dye[k + 1], b = dye[k + 2], a = dye[k + 3];
        inDish++;
        if (cells) cells.push(a);
        if (!(a > DYED)) continue;
        n++;
        const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), ch = mx - mn;
        if (!(ch > 1e-4)) continue;
        let h = mx === r ? ((gg - b) / ch) % 6 : mx === gg ? (b - r) / ch + 2 : (r - gg) / ch + 4;
        h *= Math.PI / 3;
        // Weighted by the cell's saturation: where the neons have mixed toward grey the hue is noise, and noise must not read as spread.
        const w = ch / mx;
        c += w * Math.cos(h); s += w * Math.sin(h); wSum += w;
      }
      const R = wSum > 0 ? Math.hypot(c, s) / wSum : 1;
      return { sdDeg: Math.sqrt(-2 * Math.log(Math.max(1e-9, R))) * 180 / Math.PI, cover: n / Math.max(1, inDish), size: S, cells,
        gpu: !!g, readbacks: f.readbacks, steps: f.stepIndex, turb: f.lastSettings?.turbulenceScale, grav: f.lastSettings?.centerGravity, buoy: f.lastSettings?.buoyancy, adv: f.lastSettings?.advection, live: f.lastSettings, engine: d.engine };
    }, [keep, DYED]);
    const first = await read(true);
    let gpuHeld = first.gpu, sizeHeld = first.size > 0;
    const trace = [first.sdDeg];
    for (let t = 0; t < secs; t += 10) {
      await page.waitForTimeout(10000);
      const r = await read(false);
      gpuHeld &&= r.gpu; sizeHeld &&= r.size === first.size; trace.push(r.sdDeg);
    }
    const last = await read(true);
    sizeHeld &&= last.size === first.size;
    let moved = 0, laid = 0;
    for (let i = 0; i < first.cells.length; i++) { moved += Math.abs(last.cells[i] - first.cells[i]); laid += first.cells[i]; }
    const r = {
      name, look, engine: first.engine, from: first.sdDeg, to: last.sdDeg, kept: last.sdDeg / Math.max(1e-9, first.sdDeg),
      cover: [first.cover, last.cover], moved: moved / Math.max(1e-9, laid), steps: last.steps - first.steps,
      readbacks: last.readbacks - first.readbacks, gpuHeld, sizeHeld, size: first.size, turb: last.turb, grav: last.grav, buoy: last.buoy, adv: last.adv,
      live: Object.fromEntries(Object.keys(LOOKS.find(L => L.id === look)?.ships ?? {}).map(k => [k, last.live?.[k]])),
      held: (over.turbulenceScale === undefined || last.turb === over.turbulenceScale) && (over.centerGravity === undefined || last.grav === over.centerGravity) && (over.buoyancy === undefined || last.buoy === over.buoyancy) && (over.advection === undefined || last.adv === over.advection),
    };
    console.log(`     ${name}: hue spread ${trace.map(v => v.toFixed(1)).join(' → ')}° (kept ${(r.kept * 100).toFixed(0)}%), dyed ${(r.cover[0] * 100).toFixed(0)}% → ${(r.cover[1] * 100).toFixed(0)}% of the dish, moved ${(r.moved * 100).toFixed(1)}%, ${r.steps} steps, ${r.readbacks} readbacks, Turbulence ${r.turb}, Centre Gravity ${r.grav}, Buoyancy ${r.buoy}, ${r.engine}`);
    return r;
  } finally { await context.close(); }
};

/*
  The survey (PLAN 34a-9i-2): not a check, the tool that found which looks
  mix. `node scripts/neonmix.mjs --survey all` (or a list of ids) reads each
  look's hue spread over a silent minute as it ships, and with `--patch`
  (JSON settings) as patched, and prints one line a look and a JSON file
  (scratch/neonmix-survey.json). Build first (`npm run build`).
*/
const SURVEY = process.argv.includes('--survey') ? process.argv[process.argv.indexOf('--survey') + 1] : null;
if (SURVEY) {
  const at = process.argv.indexOf('--patch'), patch = at > 0 ? JSON.parse(process.argv[at + 1]) : {};
  const ids = SURVEY === 'all' ? PRESETS.map((p) => p.id) : SURVEY.split(',');
  const out = [];
  try {
    for (const id of ids) {
      try { out.push(await run(id, patch, id)); } catch (e) { console.log(`     ${id}: ${e.message.slice(0, 160)}`); }
    }
  } finally { await browser.close(); stop(); }
  const fs = await import('node:fs');
  fs.mkdirSync('scratch', { recursive: true });
  fs.writeFileSync('scratch/neonmix-survey.json', JSON.stringify({ patch, out: out.map(({ cells, ...r }) => r) }, null, 1));
  console.log('\n  look                 from   to    kept  dyed');
  for (const r of out.sort((a, b) => a.kept - b.kept)) console.log(`  ${r.look.padEnd(20)} ${r.from.toFixed(1).padStart(5)} ${r.to.toFixed(1).padStart(5)} ${(r.kept * 100).toFixed(0).padStart(4)}% ${(r.cover[1] * 100).toFixed(0).padStart(4)}%`);
  process.exit(0);
}

try {
  const ships = await run('as it ships', {});
  const old = await run('the old recipe (stick 0.5, pull 0.5, heat lift 0.8)', { turbulenceScale: 0.5, centerGravity: 0.5, buoyancy: 0.8 });
  const frozen = await run('frozen (Advection 0)', { advection: 0 });
  const more = [];
  for (const L of LOOKS) more.push({ L, r: await run(`${L.id} as it ships`, {}, L.id) });
  const acid = LOOKS.find(L => L.id === 'acid-trip');
  const acidOld = await run('acid-trip, the old recipe', acid.old, acid.id);
  const runs = [ships, old, frozen, ...more.map(m => m.r), acidOld];
  check('each run is the GPU solver, kept all the minute, its readbacks landing',
    runs.every(r => r.gpuHeld && r.readbacks >= SECONDS * 10),
    runs.map(r => `${r.name} ${r.gpuHeld ? 'gpu' : 'lost its solver'} ${r.readbacks} readbacks`).join('; '));
  check(`each run stepped at least ${STEPS} times`, runs.every(r => r.steps >= STEPS), runs.map(r => `${r.name} ${r.steps}`).join('; '));
  check('each run kept one grid all the minute (a regrid would compare cells of two grids)', runs.every(r => r.sizeHeld),
    runs.map(r => `${r.name} ${r.size}²${r.sizeHeld ? '' : ', moved'}`).join('; '));
  const coverOf = (r) => LOOKS.find(L => L.id === r.look)?.cover ?? COVER;
  check(`each dish held dye over its share of the dish at both ends (Cyberpunk Neon ${COVER * 100}%, the sparser looks their own: an emptied dish reads no spread, and would pass a control)`,
    runs.every(r => r.cover[0] >= coverOf(r) && r.cover[1] >= coverOf(r)),
    runs.map(r => `${r.name} ${(r.cover[0] * 100).toFixed(0)}% → ${(r.cover[1] * 100).toFixed(0)}%`).join('; '));
  check('each run kept the settings it was given to the end', runs.every(r => r.held),
    runs.map(r => `${r.name} Turbulence ${r.turb}, Centre Gravity ${r.grav}, Buoyancy ${r.buoy}, Advection ${r.adv}`).join('; '));
  check('Cyberpunk Neon ships with no standing stick, centre pull or heat lift', ships.turb === 0 && ships.grav === 0 && ships.buoy === 0,
    `Turbulence ${ships.turb}, Centre Gravity ${ships.grav}, Buoyancy ${ships.buoy}`);
  const unlike = LOOKS.flatMap(L => Object.entries(L.ships).filter(([k, v]) => PRESETS.find(p => p.id === L.id)?.settings?.[k] !== v).map(([k, v]) => `${L.id} ${k} ${PRESETS.find(p => p.id === L.id)?.settings?.[k]}, wants ${v}`));
  for (const m of more) for (const [k, v] of Object.entries(m.L.ships)) if (m.r.live[k] !== v) unlike.push(`${m.L.id} plays ${k} ${m.r.live[k]}, wants ${v}`);
  check('and the other looks ship, and play, the motors they were measured with (34a-9i-2)', unlike.length === 0, unlike.join('; ') || LOOKS.map(L => `${L.id} ${JSON.stringify(L.ships)}`).join('; '));
  check('each plate lays several colours (the hue spread starts over 15°)', runs.every(r => r.from > 15),
    runs.map(r => `${r.name} ${r.from.toFixed(1)}°`).join('; '));
  check(`Cyberpunk Neon's hues keep at least ${KEEP * 100}% of their spread over a silent minute`,
    ships.kept >= KEEP, `${ships.from.toFixed(1)}° → ${ships.to.toFixed(1)}°`);
  check(`and the old recipe does not (under ${HALF * 100}%: the control, this check can tell neons mixing)`,
    old.kept < HALF, `${old.from.toFixed(1)}° → ${old.to.toFixed(1)}°`);
  check(`and the plate still moves: its dye rearranged at least ${MOVES}x as much as frozen`,
    ships.moved > MOVES * frozen.moved, `${(ships.moved * 100).toFixed(1)}% against ${(frozen.moved * 100).toFixed(1)}% with Advection 0`);
  check(`the other looks keep at least ${KEEP * 100}% of their hue spread over a silent minute (34a-9i-2)`,
    more.every(m => m.r.kept >= KEEP), more.map(m => `${m.L.id} ${m.r.from.toFixed(1)}° → ${m.r.to.toFixed(1)}° (${(m.r.kept * 100).toFixed(0)}%, was ${m.L.was}%)`).join('; '));
  check(`and Acid Trip's old recipe does not (under ${HALF * 100}%: the control for a look of four colours, not five)`,
    acidOld.kept < HALF, `${acidOld.from.toFixed(1)}° → ${acidOld.to.toFixed(1)}°`);
  check(`and each of their plates still moves, past ${MOVES}x what Cyberpunk Neon's frozen plate reads (the readback's own noise)`,
    more.every(m => m.r.moved > MOVES * frozen.moved), more.map(m => `${m.L.id} ${(m.r.moved * 100).toFixed(1)}%`).join('; '));
} finally { await browser.close(); stop(); }
process.exit(checks.some(c => !c.ok) ? 1 : 0);
