/**
 * How long each look holds the top of its ladder (PLAN 47p-7c-2w).
 *
 *   npm run toprung                                  ten looks, both ways, the screen's own scale
 *   npm run toprung -- --looks classic,lava-lamp --seconds 90
 *   npm run toprung -- --looks all                   every built-in look
 *   npm run toprung -- --ways once                   only this build's way (no `?draws=every` control)
 *   npm run toprung -- --display harness             the old 1440×900 page at one pixel
 *   npm run toprung -- --shots                       and a screenshot at the screen's pixels at each run's end
 *
 * What was reported (the owner, 2026-12-12, on the 120 Hz MacBook Pro): the
 * plate keeps "switching to lower performance", and it "looks pixelated and
 * shitty"; the highest resolution "is where the magic happens visually". A
 * governor that steps down is doing its job when the GPU is short, so the
 * question this answers is the one the owner's eye asks: of the time a look
 * plays, how much is at the top of its ladder, how much at two pixels to the
 * point on a Retina screen, and what took it down, look by look.
 *
 * Per look and per way, a fresh page on the screen's own scale, fullscreen
 * (scripts/display.mjs, as `npm run framecost -- --display native`), the
 * simulated band playing, opened with `?debug`: after the show runs, the
 * governor's status read twice a second for `--seconds` (its grid, pixels,
 * step rate, frame, GPU work and GPU lag), the draws and the offers turned
 * down by the draw gate counted, and the governor's own trail of moves with
 * the reason for each. The ways are this build (`once`: each of the
 * liquid's images drawn once on a 120/240 Hz screen, lib/drawGate.ts
 * `onceAnImage`) and the control, `?draws=every`, which draws every refresh
 * as main did before it. Both on the same machine, one after the other, so
 * the comparison is the policy and not the day.
 *
 * It measures and does not gate: the Mac's to run, headed, under `maclock`.
 * The policy's own known answers are in `npm run rungs` (rungs-images.mjs).
 * Writes `<out>/toprung.json` and prints a table.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchChromium, port } from './chromium.mjs';
import { contextOptions, displayOptions, fillScreen, launchOptions, openDisplayPage, placeWindow, readDisplay, readMacDisplays } from './display.mjs';
import { engineQuery } from './frame.mjs';
import { AUTOPLAY, withBand, untilRunning } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt; };
const has = name => argv.includes(`--${name}`);
const SECONDS = Number(arg('seconds', 60));
const DEFAULT_LOOKS = 'classic,chemical-clock,lava-lamp,oil-and-water,splodascope,ferro-paint,poster-1969,clock-glass,spiral-galaxy,acid-trip';
const allLooks = () => {
  const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
  return fs.readdirSync(dir).filter(f => /^presets\w*\.ts$/.test(f))
    .flatMap(f => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^ {4}id: '([a-z0-9-]+)'/gm)].map(m => m[1]));
};
const LOOKS = (arg('looks', DEFAULT_LOOKS) === 'all' ? allLooks() : arg('looks', DEFAULT_LOOKS).split(',')).map(s => s.trim()).filter(Boolean);
const WAYS = arg('ways', 'every,once').split(',').map(s => s.trim()).filter(w => w === 'every' || w === 'once');
const EXTRA = arg('query', '');
// The screen's own scale unless asked otherwise: the owner's Retina panel is the question.
const DISPLAY = (() => { try { return displayOptions(argv.includes('--display') || argv.includes('--screen') ? argv : [...argv, '--display', 'native']); } catch (e) { console.error(e.message); process.exit(2); } })();
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'tree'; } })();
const OUT = path.resolve(arg('out', path.join(os.homedir(), 'cg-scratch', 'toprung', `${new Date().toISOString().slice(0, 10)}-${sha}`)));
fs.mkdirSync(OUT, { recursive: true });

const n1 = x => (Number.isFinite(x) ? x.toFixed(1) : '–');
const share = (rows, test) => (rows.length ? rows.filter(test).length / rows.length : NaN);
const pc = x => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '–');
const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const chromium = await resolveChromium();
if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }
if (!has('no-build')) execSync('npm run build', { stdio: 'inherit' });
const PORT = port(4374, 'TOPRUNG_PORT');
const { stop } = await startPreviewServer(PORT);
const launchOpts = { args: [AUTOPLAY], headless: false, ...launchOptions(DISPLAY) };
const browser = DISPLAY.display === 'native' ? null : await launchChromium(chromium, launchOpts);
const report = { sha, at: new Date().toISOString(), platform: `${process.platform} ${os.arch()}`, display: DISPLAY, seconds: SECONDS, macDisplays: readMacDisplays(), runs: [] };
for (const d of report.macDisplays) console.log(`macOS display: ${d.name}${d.internal ? ' (built in)' : ''}: ${d.pixels ?? '?'} px, ${d.hz ?? '?'} Hz`);

try {
  for (const look of LOOKS) {
    for (const way of WAYS) {
      const run = { look, way, problems: [], samples: [] };
      report.runs.push(run);
      const session = await openDisplayPage(browser, chromium, launchOpts, { ...contextOptions(DISPLAY) }, DISPLAY);
      const { context, page } = session;
      try {
        page.on('pageerror', e => run.problems.push(`page error: ${e.message.slice(0, 120)}`));
        await withBand(page);
        run.placed = await placeWindow(context, page, `http://localhost:${PORT}`, DISPLAY);
        if (run.placed?.problem) run.problems.push(run.placed.problem);
        const q = [`debug`, `tier=local`, `look=${encodeURIComponent(look)}`, `seed=1`, ...(way === 'every' ? ['draws=every'] : []), ...(EXTRA ? [EXTRA] : [])].join('&');
        await page.goto(`http://localhost:${PORT}/?${q}${engineQuery()}`, { waitUntil: 'load' });
        const unfilled = await fillScreen(context, page, DISPLAY);
        if (unfilled) run.problems.push(unfilled);
        await page.waitForTimeout(9000);
        const running = await untilRunning(page);
        if (!running.ok) run.problems.push('the show never ran steadily');
        run.display = await readDisplay(page, run.placed);
        const read = () => page.evaluate(() => {
          const d = window.chromaglassDebug?.();
          const s = d?.status ?? {};
          const gate = d?.drawGate ?? {};
          return {
            t: performance.now(), grid: s.grid, dpr: s.dpr, stepRate: s.stepRate, label: s.label,
            frameMs: s.frameMs, workMs: s.workMs, lagMs: s.gpuLagMs,
            drawn: (gate.drawn?.frame ?? 0) + (gate.drawn?.ask ?? 0), skipped: (gate.skipped?.frame ?? 0) + (gate.skipped?.ask ?? 0),
            refreshMs: gate.refreshMs, moves: s.moves ?? [], ladder: s.ladder ?? null, carryPeak: s.carryPeak ?? null, carryCapped: s.carryCapped ?? null, carryAt: s.carryPeakAt ?? null,
          };
        });
        const first = await read();
        for (let t = 0; t < SECONDS * 1000; t += 500) { await page.waitForTimeout(500); run.samples.push(await read()); }
        // The picture as the screen shows it, at its own pixels: what the owner's eye judges.
        if (has('shots')) { run.shot = path.join(OUT, `${look}-${way}.png`); await page.screenshot({ path: run.shot }).catch(e => run.problems.push(`shot: ${e.message.slice(0, 80)}`)); }
        const last = run.samples.at(-1) ?? first;
        const spanS = (last.t - first.t) / 1000;
        run.drawsPerS = spanS > 0 ? (last.drawn - first.drawn) / spanS : NaN;
        run.turnedDownPerS = spanS > 0 ? (last.skipped - first.skipped) / spanS : NaN;
        run.moves = last.moves;
        const rows = run.samples.filter(s => Number.isFinite(s.grid));
        const top = Math.max(...rows.map(s => s.grid * 10 + s.dpr));
        run.topSeen = rows.length ? `${Math.floor(top / 10)}²@${top % 10}` : '–';
        run.at768 = share(rows, s => s.grid >= 768);
        run.atTwoPx = share(rows, s => s.dpr >= 2);
        run.at768TwoPx = share(rows, s => s.grid >= 768 && s.dpr >= 2);
        run.medianGrid = median(rows.map(s => s.grid));
        run.medianWork = median(rows.map(s => s.workMs));
        run.medianFrame = median(rows.map(s => s.frameMs));
        run.end = rows.length ? `${rows.at(-1).grid}²@${rows.at(-1).dpr} ${rows.at(-1).stepRate}/s` : '–';
        /*
          The carries (PLAN 47p-7c-2w-d): the fastest face the governor heard,
          as cells a step on 384² at sixty steps (the grid the substeps' cap of
          13.2 is set on, and from which it grows with the grid), and the
          capped steps heard. A peak past 13.2 caps on every grid above 384²
          as well; one under it fits all of them.
        */
        const peaks = run.samples.map((s) => s.carryPeak).filter(Number.isFinite);
        run.carryPeak384 = peaks.length ? Math.max(...peaks) * 384 / 60 : NaN;
        /*
          And where the fastest face the solvers carried was, with what lay
          there (PLAN 47p-7c-2w-d-3, CarryWatch.where): its place on the
          plate, its Courant number in cells a step on its own grid, the
          narrower of its gaps over the rest gap, that gap's rate and the
          cells round it past the rim or the air edge. The face itself, not
          a sampled step: carryPlan keeps it on the GPU.
        */
        run.carryAt = run.samples.map((s) => s.carryAt).filter(Boolean).at(-1) ?? null;
        run.carryCapped = last.carryCapped ?? NaN;
      } catch (e) {
        run.problems.push(`run failed: ${e.message.slice(0, 200)}`);
      } finally {
        await session.close();
      }
      console.log(`${look.padEnd(18)} ${way.padEnd(5)} 768²: ${pc(run.at768).padStart(4)}  2px: ${pc(run.atTwoPx).padStart(4)}  768²@2: ${pc(run.at768TwoPx).padStart(4)}  grid p50 ${run.medianGrid ?? '–'}  ends ${run.end}  draws/s ${n1(run.drawsPerS)}  work p50 ${n1(run.medianWork)} ms  frame p50 ${n1(run.medianFrame)} ms${run.problems.length ? `  !! ${run.problems.join('; ')}` : ''}`);
      if (Number.isFinite(run.carryPeak384)) console.log(`    carries: fastest face ${n1(run.carryPeak384)} cells a step on 384² at sixty (cap 13.2 there, in proportion above), ${run.carryCapped} capped steps heard`);
      if (run.carryAt) { const a = run.carryAt; console.log(`    fastest face: ${n1(a.courant)} cells a step on ${a.grid}² (${n1(a.courant * 384 / a.grid)} on 384²), ${a.axis} face of cell ${a.x},${a.y}, ${a.r.toFixed(2)} of the radius out, gap ${a.gap.toFixed(2)} of rest, its squeeze rate ${a.rate.toFixed(2)} (below zero closing), ${a.edge} of 25 cells round it past the rim or the air edge`); if (Number.isFinite(a.step)) console.log(`      its parts: solver step ${a.step}, carried ${n1(a.carried)}, the solve's ${n1(a.solve)}, laid on after the solve ${n1(a.carried - a.solve)}, the forces' u* ${n1(a.star)} (cells a step, signed), oil ${a.oil.map(o => o.toFixed(2)).join(' | ')}`); if (a.out) console.log(`      round it: P ${a.p.map(x => x.toPrecision(4)).join(' | ')}, mobility ${a.mob.map(x => x.toPrecision(4)).join(' | ')}, faces out (E N W S) ${a.out.map(c => c.map(n1).join(' ')).join(' | ')}, each cell's sum ${a.out.map(c => n1(c.reduce((x, y) => x + y, 0))).join(' | ')}`); }
      if (run.moves?.length) console.log(`    moves: ${run.moves.join(' | ')}`);
      fs.writeFileSync(path.join(OUT, 'toprung.json'), JSON.stringify(report, null, 1));
    }
  }
} finally {
  await browser?.close().catch(() => {});
  stop();
}

// The two ways side by side, per look: the share of the time at 768² and at two pixels.
if (WAYS.length > 1) {
  console.log('\nlook               768² every → once   2px every → once   draws/s every → once');
  for (const look of LOOKS) {
    const [a, b] = WAYS.map(w => report.runs.find(r => r.look === look && r.way === w));
    if (!a || !b) continue;
    console.log(`${look.padEnd(18)} ${pc(a.at768).padStart(5)} → ${pc(b.at768).padEnd(5)}     ${pc(a.atTwoPx).padStart(5)} → ${pc(b.atTwoPx).padEnd(5)}     ${n1(a.drawsPerS).padStart(5)} → ${n1(b.drawsPerS)}`);
  }
}
console.log(`\nwrote ${path.join(OUT, 'toprung.json')}`);
