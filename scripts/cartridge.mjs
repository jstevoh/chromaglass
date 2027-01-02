#!/usr/bin/env node
/**
 * Fractal Tunnel as a cartridge, and the way the app opens and plays one (PLAN 34a-10b).
 *
 *   npm run cartridge                    every group, about two minutes on software WebGPU
 *   npm run cartridge -- --only=file,manifest,shelf   the groups that need no GPU, a few seconds
 *   npm run cartridge -- --pack          write public/cartridges/fractal-tunnel.cartridge.json from the sources
 *   npm run cartridge -- --sheet         also write the pictures it drew to node_modules/.cache/cartridge-sheet.png
 *   npm run cartridge -- --before        also draw main's tunnel shader beside this one (printed, not judged)
 *   npm run cartridge -- --live          instead of the groups: switch it on in the built app, desk and phone. For a Mac;
 *                                        in the cloud the whole app loses its GPU device there (scripts/cartridge-live.mjs)
 *
 * What was wrong before it: the app had a slot a cartridge's shader could be loaded into and nothing that
 * loaded one (no panel, no file reader, and no way for the page to reach an engine running in a worker or in
 * the Mac app's helper); no check named the word cartridge; and the one shader written for the slot, the
 * tunnel, zoomed and brightened the whole picture with the music, which this app never does.
 *
 * The groups:
 *
 *   file      the packed tunnel opens as the manifest and the built-in's shader; what a stranger's file may
 *             not be (a lock, another kind of cartridge, its own shader stage, too big, too deep, bad dials)
 *             is refused in a sentence, and what can be repaired is repaired and said
 *   manifest  the dials rest where the lens path has always sent them (so a saved look is untouched), the
 *             shader reads exactly the slots the dials fill, every look is inside the dials' ends
 *   shelf     the shelf's asks as an engine in another thread receives them, a late thread told what is
 *             playing, a refused shader taken off, what is kept between sittings and what is not
 *   drawn     the tunnel in the app's own cartridge pass: every look a picture, every dial moves it, sound
 *             moves the portal and not one pixel outside it (with the old bass zoom put back as the red
 *             control), mix 0 is the plate, the packed file draws the built-in's picture
 *   packed    here, not on the page: the file on disk is what the sources make, and the Cartridge Studio's
 *             own validator takes it without an error
 *
 * Drawing needs only an adapter that computes, so a Linux box's software one will do; on a Mac it is Metal.
 */
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateCartridge } from '../public/cartridges/schema.mjs';
import { WASM_URL } from './lab.mjs';

const PACKED = 'public/cartridges/fractal-tunnel.cartridge.json';
const GROUPS = ['file', 'manifest', 'shelf', 'drawn', 'packed'];
const flag = (name) => process.argv.includes(`--${name}`);
const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const unknown = only.filter((g) => !GROUPS.includes(g));
if (unknown.length) { console.error(`no such group: ${unknown.join(', ')} (there are ${GROUPS.join(', ')})`); process.exit(2); }
const want = (g) => only.length === 0 || only.includes(g);

if (flag('live')) {
  // A reading of the whole app, apart from the groups: every line it prints is judged, and there is no row count to hold.
  const { runLive } = await import('./cartridge-live.mjs');
  const live = await runLive({ built: flag('built') });
  for (const l of live) console.log(l);
  const red = live.filter((l) => l.startsWith('FAIL')).length;
  console.log(`cartridge, live: ${live.filter((l) => l.startsWith('ok  ')).length} ok, ${red} failed`);
  process.exit(red > 0 || live.length === 0 ? 1 : 0);
}

/** `--before`: main's copy of the shader, bundled alone, for the page to draw beside this one. */
async function before() {
  mkdirSync('node_modules/.cache/cartridge-before', { recursive: true });
  const src = 'node_modules/.cache/cartridge-before/fractalTunnelCartridge.ts';
  writeFileSync(src, execFileSync('git', ['show', 'origin/main:src/gpu/wgsl/fractalTunnelCartridge.ts'], { encoding: 'utf8' }).replace(/^import .*$/gm, '').replace(/: BuiltInPhysicsCartridge/, ''));
  const out = 'node_modules/.cache/cartridge-before/old.mjs';
  await build({ entryPoints: [src], bundle: true, format: 'esm', outfile: out, logLevel: 'warning', plugins: [WASM_URL] });
  const old = (await import(`${pathToFileURL(out).href}?${Date.now()}`)).FRACTAL_TUNNEL_CARTRIDGE;
  return { wgsl: old.wgsl, params: [...(old.defaultParams ?? [])] };
}

const out = 'node_modules/.cache/cartridge-page.js';
await build({ entryPoints: ['scripts/cartridge-entry.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'warning', plugins: [WASM_URL] });
const js = readFileSync(out, 'utf8');
const server = createServer((req, res) => {
  if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><script type="module" src="/page.js"></script>');
}).listen(0);
// A Mac has Metal; anywhere else, the software adapter draws the same.
const browser = await launchChromium(chromium, {
  args: process.platform === 'darwin' ? [] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'],
});
const lines = [];
let failed = true;
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(600_000);
  page.on('pageerror', (e) => lines.push(`FAIL the page threw: ${e.message.slice(0, 200)}`));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => typeof window.runCartridge === 'function');
  const got = await page.evaluate((o) => window.runCartridge(o), { sheet: flag('sheet'), only: only.filter((g) => g !== 'packed'), before: flag('before') && want('drawn') ? await before() : null });
  lines.push(...got.lines);
  if (flag('pack')) { writeFileSync(PACKED, got.packed); lines.push(`packed: wrote ${PACKED}, ${got.packed.length} bytes`); }
  if (want('packed')) {
    const onDisk = existsSync(PACKED) ? readFileSync(PACKED, 'utf8') : null;
    const row = (name, pass, detail = '') => lines.push(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
    row(`${PACKED} is what the shader and the manifest make`, onDisk === got.packed, onDisk === null ? 'no such file: npm run cartridge -- --pack' : onDisk === got.packed ? `${onDisk.length} bytes` : 'it differs: npm run cartridge -- --pack');
    if (onDisk !== null) {
      // The Studio's own door: what it would say of this file when a maker opens it there to change it.
      const studio = validateCartridge(JSON.parse(onDisk), { checkJsSyntax: false });
      row('the Cartridge Studio’s validator takes the file without an error or a repair', studio.ok && studio.errors.length === 0 && studio.warnings.length === 0, [...studio.errors, ...studio.warnings].join(' | ').slice(0, 200));
      const kept = studio.cartridge;
      // The Studio trims the code's ends; nothing else of it may change.
      row('and keeps its shader, its nine dials and its looks', kept.code === JSON.parse(onDisk).code.trim() && (kept.panels ?? []).flatMap((p) => p.controls ?? []).length === 9 && (kept.looks ?? kept.presets ?? []).length === 8,
        `${(kept.panels ?? []).flatMap((p) => p.controls ?? []).length} dials, ${(kept.looks ?? kept.presets ?? []).length} looks`);
    }
  }
  if (got.sheet) { writeFileSync('node_modules/.cache/cartridge-sheet.png', Buffer.from(got.sheet.split(',')[1], 'base64')); lines.push('sheet: node_modules/.cache/cartridge-sheet.png'); }
  for (const l of lines) console.log(l);
  const ok = lines.filter((l) => l.startsWith('ok  ')).length, red = lines.filter((l) => l.startsWith('FAIL')).length, controls = lines.filter((l) => l.startsWith('control ok:')).length;
  /*
    A pass is no red line, and as many rows as a whole run writes today: a group that threw before its first row, or a
    list handed in empty, would otherwise leave nothing red. `ROWS_MIN` is per group; a change that honestly drops a row
    lowers its number here and says why. The drawn group must also have caught its red control.
  */
  const ROWS_MIN = { file: 29, manifest: 8, shelf: 22, drawn: 34, packed: 3 };
  const least = GROUPS.filter(want).reduce((n, g) => n + ROWS_MIN[g], 0);
  failed = red > 0 || ok < least || (want('drawn') && controls !== 1);
  console.log(`cartridge: ${ok} ok, ${red} failed, ${controls} control${controls === 1 ? '' : 's'} caught${ok < least ? ` (fewer than the ${least} rows a whole run writes)` : ''}`);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
