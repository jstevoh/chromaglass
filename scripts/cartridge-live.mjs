/**
 * `npm run cartridge -- --live`: Fractal Tunnel switched on in the built app itself, from the desk and from
 * the phone's More sheet (PLAN 34a-10b). It is an entry of its own in scripts/checks.json, and
 * `scripts/cartridge.mjs` runs it only when asked.
 *
 * Why it is apart: the groups draw the cartridge in the app's own pass on a bare device in fifteen seconds.
 * This opens the whole app twice, which on software WebGPU is about seven minutes. Until 19ak-a9b it could not
 * be read there at all: turning on any lens or cartridge ended the GPU process, because the plate then drew
 * with its whole display, which that renderer cannot compile (`wholeDisplayTooBig`, src/gpu/displayLean.ts).
 * It is the check that holds that fix: with the plate asking for the whole display again, "it plays" and
 * "kept its GPU device" are red here on both the desk and the phone.
 *
 * `&ahead=2&aheadwait=60000` (Linux only) keeps the page from handing the processor more than two frames it
 * has not drawn (`aheadWaitAsked`, src/lib/framesAhead.ts). Without it hundreds were queued in the first
 * seconds, the tunnel's shader waited behind them, and the row stayed at `starting` past its two minutes on
 * some runs and not on others. In a cloud session run it with `PW_WEBGPU=1`, as its entry does: without it
 * the app is drawn at four times the size (`engineQuery`) and the same row is late for that reason alone.
 *
 * What it judges: the row is there and off, with its looks and dials; the switch brings it to `playing`
 * (a `failed` row prints what the graphics card said); another look moves its dials; the switch takes
 * it off and the tunnel leaves the picture; and the page threw nothing. `playing` only says the shader was
 * built, so the picture is what shows that the page went on drawing, held against a pair taken the same six
 * seconds apart with nothing pressed. It is judged as the tunnel leaves and not as it comes: the wait for
 * `playing` can be a minute, and a plate a minute older differs from itself by more than the bar (14.7%
 * between two runs' plain plates). On the phone the strip of plate above the sheet is compared. What another
 * look does to the picture is printed and not judged, because the tunnel never holds still to be compared:
 * in six seconds of one look 17% of the desk's picture moved and 73% of the phone's. That each look draws
 * its own picture is the groups' to hold (`npm run cartridge`), where the clock is theirs.
 *
 * Last, on the desk, an effect the opening look cannot reach is turned on (the kaleidoscope), so the plate
 * needs a display wider than the one it opened with. On software WebGPU the display that draws next must be
 * a wider lean one and never the whole (`widerLean`, src/gpu/plate.ts); the tunnel alone never asks for
 * that, since no part of the display is the lens's. A real GPU draws the whole one there, and is not held
 * to it. Pictures go to node_modules/.cache/cartridge-live-*.png.
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchChromium } from './chromium.mjs';
import { startServer } from './addonshow.mjs';
import { engineQuery, waitForEngine } from './frame.mjs';
import { port } from './ports.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** How long the plate is left between two pictures that are compared. */
const BETWEEN_MS = 6000;
/** The name of the plate's display pipeline in the last pass that drew with one, and whether the adapter is SwiftShader, kept on the page. */
const watchDisplay = () => {
  window.__liveDisplay = { name: '', software: null };
  const set = GPURenderPassEncoder.prototype.setPipeline;
  GPURenderPassEncoder.prototype.setPipeline = function (p) { if (/\bdisplay\b/.test(p.label)) window.__liveDisplay.name = p.label; return set.call(this, p); };
  const ask = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = function (...a) { window.__liveDisplay.software = /swiftshader/i.test(this.info?.architecture ?? ''); return ask.apply(this, a); };
};
/** A pixel moved when a channel changed by more than this much of 255. */
const MOVED = 24;

/** The share of pixels that differ between two screenshots, counted on the page so no decoder is needed here. */
async function moved(page, a, b) {
  return page.evaluate(async ([pa, pb, bar]) => {
    const read = async (b64) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d');
      g.drawImage(bmp, 0, 0);
      return g.getImageData(0, 0, bmp.width, bmp.height).data;
    };
    const [x, y] = [await read(pa), await read(pb)];
    let n = 0;
    for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) > bar || Math.abs(x[i + 1] - y[i + 1]) > bar || Math.abs(x[i + 2] - y[i + 2]) > bar) n++;
    return n / (x.length / 4);
  }, [a.toString('base64'), b.toString('base64'), MOVED]);
}

async function one(browser, at, phone, lines) {
  const where = phone ? 'phone' : 'desk';
  const say = (line) => { lines.push(line); console.log(line); };
  const row = (name, pass, detail = '') => say(`${pass ? 'ok  ' : 'FAIL'} ${where}: ${name}${detail ? ` (${detail})` : ''}`);
  const pc = (x) => `${(x * 100).toFixed(1)}%`;
  let clip;
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => { if (!localStorage.getItem('chromaglass-desk-mode')) localStorage.setItem('chromaglass-desk-mode', 'perform'); });
  await context.addInitScript(watchDisplay);
  const page = await context.newPage();
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 160)));
  page.on('console', (m) => { if (/device (was |is )?lost|GPU process/i.test(m.text())) faults.push(m.text().slice(0, 160)); });
  const shot = async (n) => { const png = await page.screenshot(clip ? { clip } : {}); writeFileSync(`node_modules/.cache/cartridge-live-${where}-${n}.png`, png); return png; };
  const press = (l) => (phone ? l.tap() : l.click());
  try {
    await page.goto(`http://127.0.0.1:${at}/?debug&gpu=mid&tier=local&look=classic${phone ? '&play=0' : ''}${process.platform === 'darwin' ? '' : `&sim=256&ahead=2&aheadwait=60000${engineQuery()}`}`, { waitUntil: 'load' });
    await waitForEngine(page);
    if (phone) {
      await page.getByTestId('phone-open-more').tap();
      await page.getByTestId('phone-cartridges').scrollIntoViewIfNeeded();
    } else {
      await page.getByTestId('panel-browser-button').click();
      await page.getByTestId('panel-browser-search').fill('cartridge');
      await page.getByTestId('panel-browser-row-addons').waitFor({ timeout: 5000 });
      await page.keyboard.press('Shift+Enter');
    }
    const tunnel = page.locator('[data-testid="cartridge-row"][data-cartridge="fractal-tunnel"]');
    await tunnel.waitFor({ timeout: 8000 });
    const looks = tunnel.locator('[data-look]');
    const [nLooks, nDials, state0] = [await looks.count(), await tunnel.locator('[data-dial]').count(), await tunnel.getAttribute('data-state')];
    row('the Fractal Tunnel row is there and off, with eight looks, nine dials and Mix', state0 === 'off' && nLooks === 8 && nDials === 10, `${state0}, ${nLooks} looks, ${nDials} dials`);

    if (phone) {
      clip = await page.getByTestId('phone-sheet-scrim').boundingBox();
      if (!clip || clip.height < 80) throw new Error(`no plate shows above the sheet (${JSON.stringify(clip)})`);
    }
    await shot('0-plate');

    const sw = tunnel.getByTestId('cartridge-switch');
    await press(sw);
    let state = '';
    for (const end = Date.now() + 120_000; Date.now() < end;) { state = await tunnel.getAttribute('data-state'); if (state === 'playing' || state === 'failed') break; await sleep(250); }
    row('switched on, it plays', state === 'playing', state === 'failed' ? `failed: ${((await tunnel.getByTestId('cartridge-words').textContent()) ?? '').slice(0, 200)}` : state);
    if (state !== 'playing') return;
    await sleep(BETWEEN_MS);
    const on0 = await shot('1-tunnel');
    await sleep(BETWEEN_MS);
    const on1 = await shot('2-tunnel-later');
    const dials = () => tunnel.locator('[data-dial]').evaluateAll((l) => l.map((d) => d.querySelector('input')?.value ?? d.textContent));
    const first = await dials();
    await press(looks.nth(2));
    await sleep(BETWEEN_MS);
    const octagon = await shot('3-octagon-vault');
    const [flying, byLook] = [await moved(page, on0, on1), await moved(page, on1, octagon)];
    const third = await dials();
    const turned = third.filter((v, i) => v !== first[i]).length;
    row('the third look, Octagon Vault, moves the dials', turned >= 2, `${turned} of ${third.length} moved; ${pc(byLook)} of the picture changed, the first look alone ${pc(flying)} in the same time, not judged`);

    await press(sw);
    await sleep(BETWEEN_MS);
    const off = await tunnel.getAttribute('data-state');
    const off0 = await shot('4-off');
    await sleep(BETWEEN_MS);
    const off1 = await shot('5-off-later');
    const [left, own] = [await moved(page, octagon, off0), await moved(page, off0, off1)];
    row('the tunnel was in the picture, and leaves it', left >= 0.1 && left >= 2 * own, `${pc(left)} changed, the plate alone ${pc(own)} in the same time`);
    row('switched off, the row says off and nothing is left in error', off === 'off' && (await page.getByTestId('cartridge-error').count()) === 0, off ?? '');

    if (!phone) {
      const display = () => page.evaluate(() => window.__liveDisplay);
      const was = await display();
      await page.evaluate(() => window.chromaglassSettings({ kaleidoscope: 6 }));
      let now = was;
      for (const end = Date.now() + 90_000; Date.now() < end && now.name === was.name;) { await sleep(500); now = await display(); }
      await sleep(BETWEEN_MS);
      now = await display();
      const folded = await moved(page, off1, await shot('6-kaleidoscope'));
      const says = `'${was.name}' then '${now.name}', ${pc(folded)} of the picture changed`;
      if (now.software) row('an effect past the opening draws with a wider lean display, not the whole', / lean /.test(now.name) && now.name !== was.name && folded >= 0.1 && folded >= 2 * own, says);
      else say(`note ${where}: an effect past the opening: ${says} (not software WebGPU: the whole display is right here)`);
    }
  } catch (err) {
    row('the reading ran to its end', false, String(err?.message ?? err).slice(0, 200));
  } finally {
    row('the page threw nothing and kept its GPU device', faults.length === 0, faults.slice(0, 3).join(' | '));
    await context.close();
  }
}

/** Builds the app unless told it is built, serves it, and reads the desk and then the phone. Prints each line as it is judged, and returns them. */
export async function runLive({ built = false } = {}) {
  if (!built) execFileSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  const at = port(5796, 'CARTRIDGELIVE_PORT');
  const show = await startServer('server/remote-server.js', at, mkdtempSync(join(tmpdir(), 'cartridge-live-')), null);
  const browser = await launchChromium(chromium, { present: true });
  const lines = [];
  try {
    await one(browser, at, false, lines);
    await one(browser, at, true, lines);
  } finally {
    await browser.close();
    show.close?.();
    show.kill?.();
  }
  return lines;
}
