#!/usr/bin/env node
/**
 * Every solver kernel and the plate's display shader, compiled.
 *
 *   npm run wgsl
 *   npm run wgsl -- --time   what the lean display's strip saves a compile (PLAN 50e-3) and whether two pipelines compile at once (50e-7)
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
  const lines = await page.evaluate((t) => window.runWgsl(t), time);
  for (const l of lines) console.log(l);
  // A pass is the count, the lean displays' bytes, the pipelines built and the red controls' "control ok:" lines, and nothing else: any other line is a compile or pipeline error.
  const said = (l) => l.startsWith('checked') || l.startsWith('lean displays:') || l.startsWith('pipelines:') || l.startsWith('control ok:');
  // Both red controls must have said they were refused, and pipelines must really have been built (a reader that finds no entry builds none).
  const built = /^pipelines: (\d+) compute and (\d+) render built$/.exec(lines.find((l) => l.startsWith('pipelines:')) ?? '');
  const controls = lines.filter((l) => l.startsWith('control ok:')).length;
  failed = time ? !lines.every(said) : !lines.some((l) => l.startsWith('checked')) || !lines.every(said) || !built || +built[1] < 1 || +built[2] < 1 || controls !== 2;
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
