#!/usr/bin/env node
/**
 * Render one 240×150 WebP plate still per shipped look into `public/looks/<id>.webp`
 * using the lab's real solver and real plate shader (PLAN 34b-1).
 *
 *   npm run lookstills
 *   npm run lookstills -- --only classic,saffron-lace
 *   npm run lookstills -- --dawn
 *   npm run lookstills -- --chromium
 *
 * Off macOS, defaults to Dawn in Node (`webgpu` 0.6.2 installed into the
 * `dawnplate` cache on first use, re-exec'd with `ulimit -s unlimited` on
 * Linux): in a cloud session, Chromium's GPU process crashes at the plate's
 * draw (PLAN 59-33). On macOS, defaults to Chromium on Metal; `--dawn` and
 * `--chromium` select either path explicitly.
 *
 * Removes any stale `.webp` in `public/looks/` whose id is no longer in `PRESETS`.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';
import { acquireFilmLock } from './maclock.mjs';
import { untilMacDeployDone } from './macdeploy.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT_DIR = join(ROOT, 'public/looks');
const WIDTH = 240;
const HEIGHT = 150;
const MAX_BYTES = 20_000;
// Same pinned package and cache dir as scripts/dawnplate.mjs.
const DAWN_NPM = '0.6.2';
const QUALITY_LADDER = [0.88, 0.82, 0.75, 0.68, 0.58, 0.45];

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const forceDawn = flag('dawn');
const forceChromium = flag('chromium') || flag('browser');
const USE_DAWN = forceDawn || (!forceChromium && process.platform !== 'darwin');

const onlyFlag = args.find((a) => a.startsWith('--only='));
const onlyArg = onlyFlag
  ? onlyFlag.slice('--only='.length)
  : (() => {
      const i = args.indexOf('--only');
      return i >= 0 ? args[i + 1] : null;
    })();
const ONLY = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim()).filter(Boolean)) : null;

// Dawn's WGSL compiler and Mesa's software Vulkan can overflow Linux's default
// 8 MB thread stack when compiling the full plate shader in Node (PLAN 59-33).
// Re-exec once under an unlimited stack on Linux before loading Dawn.
if (USE_DAWN && process.platform === 'linux' && !process.env.CG_LOOKSTILLS_STACK) {
  const res = spawnSync(
    'sh',
    ['-c', 'ulimit -s unlimited 2>/dev/null; exec "$@"', '--', process.execPath, ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...process.env, CG_LOOKSTILLS_STACK: '1' } },
  );
  if (res.error) throw res.error;
  process.exit(res.status ?? 1);
}

mkdirSync(OUT_DIR, { recursive: true });

function commandExists(cmd, checkArgs = ['-version']) {
  const r = spawnSync(cmd, checkArgs, { stdio: 'ignore' });
  return !r.error && r.status === 0;
}

function ffmpegHasLibwebp() {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  return !r.error && r.status === 0 && /\blibwebp\b/.test(r.stdout ?? '');
}

/**
 * Node has no `OffscreenCanvas`, so Dawn mode encodes the rendered RGBA frame
 * with `cwebp` (zero temp files via PAM on stdin), else `ffmpeg` with
 * `libwebp`, else a 2D-only headless Chromium page with `--disable-gpu` so no
 * WebGPU process is started.
 */
function makeWebpEncoder() {
  const useCwebp = commandExists('cwebp', ['-version']);
  const useFfmpeg = !useCwebp && ffmpegHasLibwebp();
  let browser = null;
  let page = null;

  const name = useCwebp ? 'cwebp' : useFfmpeg ? 'ffmpeg (libwebp)' : 'chromium-2d';

  const encodeOne = async (rgba, srcW, srcH, dstW, dstH, quality) => {
    const q = Math.round(quality * 100);
    if (useCwebp) {
      const hdr = Buffer.from(`P7\nWIDTH ${srcW}\nHEIGHT ${srcH}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`);
      const px = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
      const r = spawnSync('cwebp', ['-quiet', '-q', String(q), '-resize', String(dstW), String(dstH), '-o', '-', '--', '-'], {
        input: Buffer.concat([hdr, px]),
        maxBuffer: 4 * 1024 * 1024,
      });
      if (r.status !== 0 || !r.stdout?.length) {
        throw new Error(`cwebp failed (${r.status}): ${r.stderr?.toString() ?? ''}`);
      }
      return r.stdout;
    }
    if (useFfmpeg) {
      const px = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
      const r = spawnSync(
        'ffmpeg',
        [
          '-hide_banner', '-loglevel', 'error',
          '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${srcW}x${srcH}`, '-i', 'pipe:0',
          '-vf', `scale=${dstW}:${dstH}:flags=lanczos`,
          '-c:v', 'libwebp', '-quality', String(q),
          '-f', 'webp', 'pipe:1',
        ],
        { input: px, maxBuffer: 4 * 1024 * 1024 },
      );
      if (r.status !== 0 || !r.stdout?.length) {
        throw new Error(`ffmpeg libwebp failed (${r.status}): ${r.stderr?.toString() ?? ''}`);
      }
      return r.stdout;
    }
    if (!page) {
      const { chromium } = await import('playwright');
      const { chromiumPath } = await import('./chromium.mjs');
      const executablePath = chromiumPath();
      browser = await chromium.launch({
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-gpu'],
      });
      page = await browser.newPage();
    }
    const b64 = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength).toString('base64');
    const outB64 = await page.evaluate(
      async ({ b64, srcW, srcH, dstW, dstH, quality }) => {
        const bin = atob(b64);
        const raw = new Uint8ClampedArray(bin.length);
        for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
        const full = new OffscreenCanvas(srcW, srcH);
        full.getContext('2d').putImageData(new ImageData(raw, srcW, srcH), 0, 0);
        const out = new OffscreenCanvas(dstW, dstH);
        const octx = out.getContext('2d');
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
        octx.drawImage(full, 0, 0, dstW, dstH);
        const blob = await out.convertToBlob({ type: 'image/webp', quality });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      },
      { b64, srcW, srcH, dstW, dstH, quality },
    );
    return Buffer.from(outB64, 'base64');
  };

  return {
    name,
    async encode(rgba, srcW, srcH, dstW, dstH, maxBytes) {
      for (const quality of QUALITY_LADDER) {
        const buf = await encodeOne(rgba, srcW, srcH, dstW, dstH, quality);
        if (buf.length <= maxBytes || quality === QUALITY_LADDER[QUALITY_LADDER.length - 1]) {
          return { bytes: buf.toString('base64'), size: buf.length, quality };
        }
      }
      throw new Error('unreachable');
    },
    async close() {
      await browser?.close();
    },
  };
}

function npmDawn() {
  if (process.env.CG_DAWN_NPM && existsSync(process.env.CG_DAWN_NPM)) {
    return process.env.CG_DAWN_NPM;
  }
  const dir = join(ROOT, 'node_modules', '.cache', 'dawnplate', `npm-${DAWN_NPM}`);
  const index = join(dir, 'node_modules', 'webgpu', 'index.js');
  if (!existsSync(index)) {
    const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', `webgpu@${DAWN_NPM}`], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`npm could not install webgpu@${DAWN_NPM}`);
  }
  return index;
}

async function openDawn() {
  await untilMacDeployDone();
  await acquireFilmLock({ label: `lookstills.mjs --dawn (${basename(ROOT)})` });

  const dawnIndex = npmDawn();
  const dawn = await import(pathToFileURL(dawnIndex).href);
  Object.assign(globalThis, dawn.globals);
  // Held on the global: Dawn goes with this object, and GC mid-run takes the process down.
  const gpu = (globalThis.dawnHeld = dawn.create([]));
  Object.defineProperty(globalThis, 'navigator', {
    value: { gpu, userAgent: 'node', hardwareConcurrency: cpus().length, language: 'en' },
    configurable: true,
  });
  globalThis.window = globalThis;
  globalThis.location ??= new URL('http://localhost/');
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

  const adapter = await gpu.requestAdapter();
  if (!adapter) {
    throw new Error('no WebGPU adapter under Dawn (on Linux, install mesa-vulkan-drivers)');
  }

  const encoder = makeWebpEncoder();
  globalThis.__cgEncodeWebp = encoder.encode;

  const bundle = join(ROOT, 'node_modules', '.cache', `lookstills-dawn-${process.pid}.mjs`);
  await build({
    entryPoints: [join(ROOT, 'scripts/lookstills-entry.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: bundle,
    logLevel: 'warning',
    absWorkingDir: ROOT,
    logOverride: { 'empty-import-meta': 'silent' },
  });

  try {
    await import(pathToFileURL(bundle).href);
  } finally {
    rmSync(bundle, { force: true });
  }

  const info = adapter.info ? [adapter.info.vendor, adapter.info.architecture].filter(Boolean).join(' ') : '';
  console.log(`  using Dawn in Node${info ? ` (${info})` : ''}, encoder ${encoder.name}`);

  return {
    lookIds: () => globalThis.lookStills.lookIds(),
    renderLook: (id, opts) => globalThis.lookStills.renderLook(id, opts),
    close: async () => {
      await encoder.close();
      delete globalThis.__cgEncodeWebp;
    },
  };
}

async function openChromium() {
  const { page, close } = await openLab({ entry: 'scripts/lookstills-entry.ts' });
  console.log('  using Chromium lab');
  return {
    lookIds: () => page.evaluate(() => window.lookStills.lookIds()),
    renderLook: (id, opts) =>
      page.evaluate(
        ({ id, opts }) => window.lookStills.renderLook(id, opts),
        { id, opts },
      ),
    close,
  };
}

const session = USE_DAWN ? await openDawn() : await openChromium();
try {
  const allIds = await session.lookIds();
  const expected = new Set(allIds);
  const targets = ONLY ? allIds.filter((id) => ONLY.has(id)) : allIds;

  if (!ONLY && existsSync(OUT_DIR)) {
    for (const file of readdirSync(OUT_DIR)) {
      if (!file.endsWith('.webp')) continue;
      const id = file.slice(0, -'.webp'.length);
      if (!expected.has(id)) {
        rmSync(join(OUT_DIR, file));
        console.log(`  removed stale still: public/looks/${file}`);
      }
    }
  }

  let minBytes = Infinity;
  let maxBytes = 0;
  for (const id of targets) {
    const res = await session.renderLook(id, { width: WIDTH, height: HEIGHT, maxBytes: MAX_BYTES - 500 });
    const buf = Buffer.from(res.bytes, 'base64');
    if (buf.length > MAX_BYTES) {
      throw new Error(`${id}.webp is ${buf.length} bytes, over ${MAX_BYTES}`);
    }
    writeFileSync(join(OUT_DIR, `${id}.webp`), buf);
    minBytes = Math.min(minBytes, buf.length);
    maxBytes = Math.max(maxBytes, buf.length);
    console.log(`  ${id.padEnd(22)} ${res.width}x${res.height}  ${String(buf.length).padStart(6)} B  q=${res.quality}`);
  }

  console.log(`\nok   rendered ${targets.length} look stills (${WIDTH}x${HEIGHT} WebP, ${minBytes}–${maxBytes} bytes)`);
} finally {
  await session.close();
}
