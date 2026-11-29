/**
 * `npm run metalbench`: what the projector through Metal costs and saves, on
 * this Mac (PLAN 13.8a).
 *
 * The claim it measures. With Show → Projector Through Metal the show renders
 * a share of the projector's pixels and MetalFX makes the rest, on the
 * projector's own vsync. That is worth having only if (1) the show's frame
 * gets cheaper by more than the Metal pass costs, and (2) the wall's cadence
 * is no worse than the browser's own window. So each round opens the app from
 * the repo at one pinned rung of the governor's ladder (`?rung=`, as
 * `npm run ladder` pins it, so the governor cannot trade pixels behind the
 * measurement), puts the projector on this Mac's own screen at its full size
 * (a stand-in second screen, as `npm run desktop` has), lets it settle and
 * reads for `--seconds`:
 *
 *   from the page   the canvas the show drew, its frame time, the solver's
 *                   step and the plate's drawing, from `chromaglassDebug()`;
 *   from the wall   presents a second, refreshes that had no new frame
 *                   (`repeats`), frames replaced before any refresh took them
 *                   (`drops`), the Metal pass's GPU time, and the time from a
 *                   frame's paint to the refresh it was shown on.
 *
 * Three arms: the browser's projector window (`off`), Metal at two thirds of
 * the pixels each way (the default share) and at a half. `--rounds` of each,
 * alternating so heat and whatever else the Mac is doing fall on all three,
 * and the median of each number is printed. `--pictures DIR` also saves the
 * wall's own picture through MetalFX and through plain bilinear at the same
 * share (PPM; `sips -s format png` turns them into PNGs on a Mac).
 *
 * It takes the whole screen for about `3 × rounds × (seconds + 12)` seconds,
 * so on the owner's Mac it runs under the film lock:
 *
 *   node ~/cg-scratch/bin/maclock.mjs run --label "<thread>" -- npm run metalbench -- --rung 0
 *
 * Needs `npm --prefix desktop install` once. A Mac only.
 */
import { _electron as electron } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openProjector, openWithWall, wallPicture, wallState } from './desktop-metal.mjs';

if (process.platform !== 'darwin') { console.log('skip  metalbench — the Metal wall is the Mac app\'s'); process.exit(0); }

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = join(REPO, 'desktop');
const argOf = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : fallback; };
const RUNG = Number(argOf('rung', 0));
const SECONDS = Number(argOf('seconds', 10));
const ROUNDS = Number(argOf('rounds', 3));
const PICTURES = argOf('pictures', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((done, fail) => { const s = createServer(); s.once('error', fail); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const median = (xs) => { const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };

const app = { executablePath: createRequire(join(DESKTOP, 'package.json'))('electron'), args: [DESKTOP] };
const env = { ...process.env, CHROMAGLASS_OFFLINE: '1', CHROMAGLASS_NO_UPDATES: '1', CHROMAGLASS_QUERY: `?debug&look=classic&rung=${RUNG}` };
delete env.CHROMAGLASS_REQUIRE_SIGNIN;

const ARMS = [
  { name: 'off', label: "the browser's window", extra: { CHROMAGLASS_METAL_WALL: '0' } },
  { name: 'two-thirds', label: 'Metal, 2/3 of the pixels', extra: { CHROMAGLASS_METAL_WALL: '1', CHROMAGLASS_METAL_SHARE: String(2 / 3) } },
  { name: 'half', label: 'Metal, 1/2 of the pixels', extra: { CHROMAGLASS_METAL_WALL: '1', CHROMAGLASS_METAL_SHARE: '0.5' } },
];

const readPage = (page) => page.evaluate(() => {
  const d = window.chromaglassDebug?.();
  if (!d?.status) return null;
  const c = document.querySelector('#liquid-canvas');
  return {
    grid: d.status.grid,
    canvas: c ? `${c.width}x${c.height}` : '?',
    frameMs: d.status.frameMs,
    stepMs: (d.webgpu?.solver ?? []).reduce((a, s) => a + (s?.['solver step'] ?? 0), 0),
    drawing: Object.entries(d.webgpu?.timings ?? {}).reduce((a, [, ms]) => a + ms, 0),
  };
}).catch(() => null);

function savePpm(file, p) {
  const rgb = Buffer.alloc(p.width * p.height * 3);
  for (let i = 0, j = 0; i < p.data.length; i += 4, j += 3) { rgb[j] = p.data[i + 2]; rgb[j + 1] = p.data[i + 1]; rgb[j + 2] = p.data[i]; }
  writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${p.width} ${p.height} 255\n`), rgb]));
}

async function round(arm, takePictures) {
  // The whole screen, as a projector is: no CHROMAGLASS_METAL_WINDOWED.
  const run = await openWithWall({ electron, app, env, freePort, extra: { ...arm.extra, CHROMAGLASS_METAL_WINDOWED: '' } });
  try {
    const { electronApp, page } = run;
    const cast = await openProjector({ electronApp, page, sleep });
    if (!cast) return { failed: 'no projector window opened' };
    await sleep(8000);   // the show's opening, and the governor's first reads
    await electronApp.evaluate(() => globalThis.__chromaglassMetalWallState?.(true)).catch(() => {});
    const reads = [];
    for (let t = 0; t < SECONDS; t++) { await sleep(1000); const r = await readPage(page); if (r) reads.push(r); }
    const wall = (await wallState(electronApp))?.walls?.[0] ?? null;
    if (arm.name !== 'off' && !wall) return { failed: 'the wall did not open (the projector was the browser\'s window)' };
    if (takePictures && wall) {
      mkdirSync(PICTURES, { recursive: true });
      const fx = await wallPicture(electronApp, sleep);
      if (fx) savePpm(join(PICTURES, `rung${RUNG}-${arm.name}-metalfx.ppm`), fx);
      await electronApp.evaluate(() => globalThis.__chromaglassMetalWallMode?.('bilinear')).catch(() => {});
      await sleep(500);
      await wallPicture(electronApp, sleep);   // the one asked before the switch
      const plain = await wallPicture(electronApp, sleep);
      if (plain) savePpm(join(PICTURES, `rung${RUNG}-${arm.name}-bilinear.ppm`), plain);
    }
    const last = reads.at(-1) ?? {};
    return {
      grid: last.grid, canvas: last.canvas,
      frameMs: median(reads.map((r) => r.frameMs)), stepMs: median(reads.map((r) => r.stepMs)), drawing: median(reads.map((r) => r.drawing)),
      wall: wall && {
        perSecond: wall.presented / SECONDS, repeats: wall.repeats, drops: wall.dropped, vsyncs: wall.vsyncs,
        gpuMs: wall.gpuMsMean, latencyMs: wall.latencyMsMean, latencyMax: wall.latencyMsMax,
        sizes: `${wall.inWidth}x${wall.inHeight} to ${wall.outWidth}x${wall.outHeight}`, scaler: wall.scaler, hz: wall.hz,
      },
    };
  } finally {
    await run.close();
  }
}

const seen = Object.fromEntries(ARMS.map((a) => [a.name, []]));
for (let r = 0; r < ROUNDS; r++) {
  for (const arm of ARMS) {
    const got = await round(arm, PICTURES && r === 0);
    if (got.failed) { console.log(`  round ${r + 1}  ${arm.label}: ${got.failed}`); continue; }
    seen[arm.name].push(got);
    console.log(`  round ${r + 1}  ${arm.label}: canvas ${got.canvas}, frame ${got.frameMs?.toFixed(1)} ms, step ${got.stepMs?.toFixed(1)}, drawing ${got.drawing?.toFixed(1)}`
      + (got.wall ? `; wall ${got.wall.sizes} by ${got.wall.scaler}, ${got.wall.perSecond.toFixed(1)} presents/s, ${got.wall.repeats} repeats and ${got.wall.drops} drops in ${got.wall.vsyncs} refreshes, ${got.wall.gpuMs.toFixed(2)} ms GPU, ${got.wall.latencyMs.toFixed(1)} ms paint to refresh` : ''));
  }
}

console.log(`\nmetalbench: rung ${RUNG}, ${SECONDS} s a round, median of ${ROUNDS}`);
const pad = (s, n) => String(s).padEnd(n), padL = (s, n) => String(s).padStart(n);
console.log(`  ${pad('projector', 26)}${pad('show canvas', 13)}${padL('frame', 8)}${padL('fps', 6)}${padL('step', 8)}${padL('drawing', 9)}${padL('Metal', 8)}${padL('presents/s', 12)}${padL('repeats', 9)}${padL('drops', 7)}${padL('latency', 9)}`);
let failed = false;
for (const arm of ARMS) {
  const runs = seen[arm.name];
  if (!runs.length) { console.log(`  ${pad(arm.label, 26)}no round completed`); failed = true; continue; }
  const m = (f) => median(runs.map(f));
  const frame = m((r) => r.frameMs);
  const w = runs[0].wall;
  console.log(`  ${pad(arm.label, 26)}${pad(runs.at(-1).canvas, 13)}${padL(frame.toFixed(1), 8)}${padL((1000 / frame).toFixed(0), 6)}${padL(m((r) => r.stepMs).toFixed(1), 8)}${padL(m((r) => r.drawing).toFixed(1), 9)}`
    + (w ? `${padL(m((r) => r.wall.gpuMs).toFixed(2), 8)}${padL(m((r) => r.wall.perSecond).toFixed(1), 12)}${padL(m((r) => r.wall.repeats), 9)}${padL(m((r) => r.wall.drops), 7)}${padL(m((r) => r.wall.latencyMs).toFixed(1), 9)}` : ''));
}
process.exit(failed ? 1 : 0);
