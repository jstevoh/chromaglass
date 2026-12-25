#!/usr/bin/env node
/**
 * Every solver kernel and the plate's display shader, compiled.
 *
 *   npm run wgsl
 *   npm run wgsl -- --time   what the lean display's strip saves a compile (PLAN 50e-3), whether two pipelines compile at once
 *                            and what the display's two real halves cost against the one (50e-7)
 *   npm run halves           (`--halves`) the display cut in two passes: every display's halves built, their picture held to
 *                            the one pass's, each carried float sent back through the restores (50e-7, scripts/wgsl-split.ts)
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
const browser = await launchChromium(chromium, {
  args: process.platform === 'darwin' ? [] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'],
});
let failed = true;
try {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/`);
  await page.waitForFunction(() => typeof window.runWgsl === 'function');
  // `--time`: what the lean display's strip saves a compile (PLAN 50e-3), printed, judged by nobody.
  const time = process.argv.includes('--time');
  // `--halves` (`npm run halves`): the display cut in two passes and nothing else (PLAN 50e-7, scripts/wgsl-split.ts), a check of its own.
  const halves = process.argv.includes('--halves');
  const lines = await page.evaluate(([t, h]) => window.runWgsl(t, h), [time, halves]);
  for (const l of lines) console.log(l);
  // A pass is the count, the lean displays' bytes, the pipelines built and the red controls' "control ok:" lines, and nothing else: any other line is a compile or pipeline error.
  const said = (l) => l.startsWith('checked') || l.startsWith('lean displays:') || l.startsWith('display halves:') || l.startsWith('pipelines:') || l.startsWith('control ok:');
  const controls = lines.filter((l) => l.startsWith('control ok:')).length;
  if (halves) {
    /*
      The halves' run must have said how much it did, and done all of it: every lean display and the whole one cut and both
      halves built (a splitter that threw on every display would leave only error lines, which fail, but one handed an empty
      list would leave nothing at all), every picture it set out to draw the same in two passes as in one, every carried float
      those pictures hold sent back through the restores as it was written, and both of its red controls caught. `PICTURES_MIN`
      is the number of pictures the run draws today, one for each distinct list of what crosses a cut (its names, its types and
      how many statements the second half replays): the first version asked for "at least one", so a change that folded every
      display onto one list would have dropped the pictures to one with the check green. A change that honestly lowers the
      count lowers this number and says why.
    */
    const PICTURES_MIN = 16;
    const lean = /^lean displays: (\d+) to cut/.exec(lines.find((l) => l.startsWith('lean displays:')) ?? '');
    const cut = /^display halves: (\d+) of (\d+) displays cut in two/.exec(lines.find((l) => /^display halves: \d+ of \d+ displays/.test(l)) ?? '');
    const pictures = /^display halves: (\d+) of (\d+) pictures the same/.exec(lines.find((l) => /^display halves: \d+ of \d+ pictures/.test(l)) ?? '');
    const echoed = /^display halves: (\d+) of (\d+) carried floats came back/.exec(lines.find((l) => /^display halves: \d+ of \d+ carried floats/.test(l)) ?? '');
    const whole = lean && cut && pictures && echoed && +cut[1] === +cut[2] && +cut[1] === +lean[1] + 1 && +pictures[1] === +pictures[2] && +pictures[1] >= PICTURES_MIN && +echoed[1] === +echoed[2] && +echoed[1] >= 1;
    failed = !lines.every(said) || !whole || controls !== 2;
  } else {
    // Both red controls must have said they were refused, and pipelines must really have been built (a reader that finds no entry builds none).
    const built = /^pipelines: (\d+) compute and (\d+) render built$/.exec(lines.find((l) => l.startsWith('pipelines:')) ?? '');
    failed = time ? !lines.every(said) : !lines.some((l) => l.startsWith('checked')) || !lines.every(said) || !built || +built[1] < 1 || +built[2] < 1 || controls !== 2;
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
