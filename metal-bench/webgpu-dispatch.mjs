// Temporary bench (the Metal re-plan, 2026-12-08): the same Jacobi chain as DispatchBench.swift,
// in WGSL, through Chromium's WebGPU (Dawn on Metal), one compute pass of N dependent dispatches
// timed with timestamp queries at the pass's start and end. Run from the repository root:
//   node metal-bench/webgpu-dispatch.mjs > webgpu.json
import { createRequire } from 'node:module';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = resolve(process.env.CG_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const { chromium } = createRequire(join(ROOT, 'package.json'))('playwright');
const { launchChromium } = await import(pathToFileURL(join(ROOT, 'scripts', 'chromium.mjs')).href);
import { readFileSync } from 'node:fs';
const body = readFileSync(new URL('./dispatch-body.js', import.meta.url), 'utf8');

const browser = await launchChromium(chromium, { headless: process.env.HEADED ? false : true });
const page = await browser.newPage();
await page.route('http://localhost/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>bench</title>' }));
await page.goto('http://localhost/bench');
const result = JSON.parse(await page.evaluate(`(async () => {${body}\n})()`));
console.log(JSON.stringify(result, null, 2));
await browser.close();
