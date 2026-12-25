#!/usr/bin/env node
/**
 * Every solver kernel and the plate's display shader, compiled.
 *
 *   npm run wgsl
 *   npm run wgsl -- --time   what the lean display's strip saves a compile (PLAN 50e-3), whether two pipelines compile at once
 *                            and what the display's two real halves cost against the one (50e-7)
 *   npm run halves           (`--halves`) the display cut in two passes: every display's halves built, their picture held to
 *                            the one pass's, each carried float sent back through the restores (50e-7, scripts/wgsl-split-run.ts)
 *
 * A WGSL error is otherwise found by the first harness that builds the
 * pipeline, on a runner with a GPU that presents, ten minutes in. Compiling
 * needs only an adapter, and a Linux box's software one will do, so this is
 * the fast gate for a shader change: a syntax or type error, a missing
 * binding name, a builtin that does not exist.
 */
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const out = 'node_modules/.cache/wgsl-page.js';
await build({ entryPoints: ['scripts/wgsl-entry.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'warning' });
const js = readFileSync(out, 'utf8');
const server = createServer((req, res) => {
  if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><script type="module" src="/page.js"></script>');
}).listen(0);
const port = server.address().port;
// A Mac has Metal; anywhere else, the software adapter compiles the same.
const launch = () => launchChromium(chromium, {
  args: process.platform === 'darwin' ? [] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'],
});
const browsers = [];
const open = async () => {
  const browser = await launch();
  browsers.push(browser);
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/`);
  await page.waitForFunction(() => typeof window.runWgsl === 'function');
  return page;
};
/*
  The halves' run in lanes (scripts/wgsl-split-run.ts), each in a browser of its own: nearly all its time is software WebGPU
  compiling one pipeline at a time, and two pages of one browser would share the process that does it. Four at most: that is what a
  hosted runner has, and each holds a display's compile in memory.
*/
const LANES_MOST = 4;
const inLanes = async (share) => {
  const lanes = Math.max(1, Math.min(LANES_MOST, availableParallelism()));
  const pages = await Promise.all(Array.from({ length: lanes }, open));
  const got = await Promise.all(pages.map((page, lane) => page.evaluate(([l, n, s]) => window.runHalves(l, n, s), [lane, lanes, share])));
  const refused = got.map((g) => g.part).filter((p) => typeof p === 'string');
  if (refused.length) return refused;
  return [got[0].said, ...await pages[0].evaluate(([parts, s]) => window.sumHalves(parts, s), [got.map((g) => g.part), share])];
};
/*
  `--part 1/2`, `--part 2/2`: half of the run, each half a check of its own (scripts/checks.json), because the whole outlasts the 20
  minutes a hosted runner gives it (scripts/wgsl-split-run.ts says what each part answers for). Two parts and no other number: the
  names a picture must open are shared between two. A `--part` that reads as anything else stops the run rather than running it all.
*/
const partAt = process.argv.indexOf('--part');
const partSaid = partAt < 0 ? null : /^([12])\/2$/.exec(process.argv[partAt + 1] ?? '');
if (partAt >= 0 && !partSaid) { console.error(`--part is 1/2 or 2/2, not ${process.argv[partAt + 1]}`); process.exit(2); }
const share = partSaid ? { at: +partSaid[1] - 1, of: 2 } : { at: 0, of: 1 };
let failed = true;
try {
  // `--time`: what the lean display's strip saves a compile (PLAN 50e-3), printed, judged by nobody.
  const time = process.argv.includes('--time');
  // `--halves` (`npm run halves`): the display cut in two passes and nothing else (PLAN 50e-7, scripts/wgsl-split.ts), a check of its own.
  const halves = process.argv.includes('--halves');
  const lines = halves ? await inLanes(share) : await (await open()).evaluate((t) => window.runWgsl(t), time);
  for (const l of lines) console.log(l);
  // A pass is the count, the lean displays' bytes, the pipelines built and the red controls' "control ok:" lines, and nothing else: any other line is a compile or pipeline error.
  const said = (l) => l.startsWith('checked') || l.startsWith('lean displays:') || l.startsWith('display halves:') || l.startsWith('pipelines:') || l.startsWith('control ok:');
  const controls = lines.filter((l) => l.startsWith('control ok:')).length;
  if (halves) {
    /*
      The halves' run must have said how much it did, and done all of it: every lean display and the whole one cut and both
      halves built (a splitter that threw on every display would leave only error lines, which fail, but one handed an empty
      list would leave nothing at all), every picture it set out to draw the same in two passes as in one, every carried float
      those pictures hold sent back through the restores as it was written, every display's restores given a random carry, every
      carried name that can change a picture seen to, and both of its red controls caught. `PICTURES_MIN` is the number of
      pictures the run draws today (`choose` in scripts/wgsl-split-run.ts says which): the first version asked for "at least
      one", so a change that folded every display onto one would have dropped the pictures to one with the check green. A
      change that honestly lowers the count lowers this number and says why.
    */
    const PICTURES_MIN = Math.floor(17 / share.of);
    const lean = /^lean displays: (\d+) to cut/.exec(lines.find((l) => l.startsWith('lean displays:')) ?? '');
    const cut = /^display halves: (\d+) of (\d+) displays cut in two/.exec(lines.find((l) => /^display halves: \d+ of \d+ displays cut/.test(l)) ?? '');
    const pictures = /^display halves: (\d+) of (\d+) pictures the same/.exec(lines.find((l) => /^display halves: \d+ of \d+ pictures/.test(l)) ?? '');
    const echoed = /^display halves: (\d+) of (\d+) carried floats came back/.exec(lines.find((l) => /^display halves: \d+ of \d+ carried floats/.test(l)) ?? '');
    const restored = /^display halves: (\d+) of (\d+) displays' restores/.exec(lines.find((l) => /^display halves: \d+ of \d+ displays' restores/.test(l)) ?? '');
    const reach = /^display halves: (\d+) of (\d+) names a cut carries/.exec(lines.find((l) => /^display halves: \d+ of \d+ names/.test(l)) ?? '');
    const whole = lean && cut && pictures && echoed && +cut[1] === +cut[2] && +cut[1] >= Math.floor((+lean[1] + 1) / share.of) && +pictures[1] === +pictures[2] && +pictures[1] >= PICTURES_MIN && +echoed[1] === +echoed[2] && +echoed[1] >= 1
      && restored && +restored[1] === +cut[2] && +restored[2] === +cut[2] && reach && +reach[1] === +reach[2] && +reach[1] >= 1;
    failed = !lines.every(said) || !whole || controls !== 2;
  } else {
    // Both red controls must have said they were refused, and pipelines must really have been built (a reader that finds no entry builds none).
    const built = /^pipelines: (\d+) compute and (\d+) render built$/.exec(lines.find((l) => l.startsWith('pipelines:')) ?? '');
    failed = time ? !lines.every(said) : !lines.some((l) => l.startsWith('checked')) || !lines.every(said) || !built || +built[1] < 1 || +built[2] < 1 || controls !== 2;
  }
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  server.close();
}
process.exit(failed ? 1 : 0);
