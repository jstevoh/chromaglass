/**
 * The GPU solver on its own, in a page with no canvas, for physics checks.
 *
 *   import { openLab } from './lab.mjs';
 *   const { page, close } = await openLab();
 *   await page.evaluate(() => lab.create(256));
 *
 * A presented canvas needs a GPU that presents; computing does not. So this
 * runs on a Linux box's software WebGPU as well as a Mac's Metal, which makes
 * the physics measurable anywhere, step by step and with a control.
 */
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

let labSeq = 0;

/**
 * Vite's `?url` on a WebAssembly file is an address, and esbuild has no such thing. The add-on wall asks for
 * one (src/addons/wall.ts), and the cartridge shelf reaches the wall once a cartridge can carry a script
 * (PLAN 34a-31), so a lab that imports the shelf would not build. No lab starts a script: it gets no address.
 */
export const WASM_URL = {
  name: 'wasm url',
  setup(b) {
    b.onResolve({ filter: /\/wasm\?url$/ }, () => ({ path: 'wasm-url', namespace: 'wasm-url' }));
    b.onLoad({ filter: /.*/, namespace: 'wasm-url' }, () => ({ contents: "export default '';" }));
  },
};

/**
 * `entry` swaps the page's script for one that imports lab-entry.ts and adds
 * to it (`npm run render-lab` adds the render's encoders).
 *
 * Each call writes to its own pid- and sequence-stamped bundle under
 * `node_modules/.cache` (`-${process.pid}-${++labSeq}`) and removes it (and
 * its `.meta.json`) on `close()`. Without a per-run name, two checks that
 * use the same entry and tag — in particular the plain `lab-entry.ts` run by
 * most lab checks, or two `samelook` trees sharing `node_modules` — started
 * side by side (e.g. `npm run quick`) would write and read the same file and
 * could load a bundle the other was mid-writing.
 *
 * `plugins` and `tag` build a lab on altered sources, for a check that needs
 * a control drawn by a shader without the thing it asks about (`npm run
 * filmlook` draws the film with the rainbow alone): the plugins are
 * esbuild's, and the tag names the bundle so it is never the plain lab's.
 * `js` is the bundle's text, for a check to see that its control really is
 * another program (`npm run lampzero`: a plugin whose filter matched no file
 * would hand back the plain shader, and two plain labs agree on any GPU).
 * `metafile` is esbuild's build metafile (also written to `${out}.meta.json`),
 * listing the inputs that actually entered the lab bundle (`npm run samelook`).
 */
export async function openLab({ entry = 'scripts/lab-entry.ts', plugins = [], tag = '', software = false } = {}) {
  const base = entry === 'scripts/lab-entry.ts' ? 'lab-page'
    : `lab-page-${entry.replace(/^.*\//, '').replace(/\.[^.]+$/, '')}`;
  const out = `node_modules/.cache/${base}${tag ? `-${tag}` : ''}-${process.pid}-${++labSeq}.js`;
  const cleanup = () => {
    rmSync(out, { force: true });
    rmSync(`${out}.meta.json`, { force: true });
  };
  const result = await build({ entryPoints: [entry], bundle: true, format: 'esm', outfile: out, logLevel: 'warning', metafile: true, absWorkingDir: process.cwd(), plugins: [...plugins, WASM_URL] });
  writeFileSync(`${out}.meta.json`, JSON.stringify(result.metafile));
  const js = readFileSync(out, 'utf8');
  if (process.env.LAB_ALL) console.log(`  [lab] bundle ${out}`);
  const server = createServer((req, res) => {
    if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<!doctype html><script type="module" src="/page.js"></script>');
  }).listen(0);
  const port = server.address().port;
  /*
    Off a Mac the lab has always run on SwiftShader's WebGPU, the CPU
    rasteriser. `software` asks for it on a Mac too, for a check that
    compares two compiled programs byte for byte (`npm run lampzero`): a
    GPU's compiler may fuse the same arithmetic differently in two programs
    whose text is the same where it matters, and SwiftShader does not. A
    Chromium built without a software WebGPU adapter answers with none, and
    the lab says so ('no adapter') rather than quietly drawing on the GPU.
  */
  let browser = null;
  try {
    browser = await launchChromium(chromium, {
      args: process.platform === 'darwin' && !software ? [] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'],
    });
    const page = await browser.newPage();
    page.on('console', (m) => { if (process.env.LAB_ALL || /lost|error/i.test(m.text())) console.log('  [lab]', m.text().slice(0, 300)); });
    page.on('pageerror', (e) => console.log('  [lab error]', e.message.slice(0, 300)));
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => window.labReady === true);
    return {
      page,
      js,
      metafile: result.metafile,
      out,
      close: async () => { await browser.close(); server.close(); cleanup(); },
    };
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    server.close();
    cleanup();
    throw err;
  }
}
