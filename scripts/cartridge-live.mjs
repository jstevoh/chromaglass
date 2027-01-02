/**
 * `npm run cartridge -- --live`: Fractal Tunnel switched on in the built app itself, from the desk and from
 * the phone's More sheet (PLAN 34a-10b). It is an entry of its own in scripts/checks.json, and
 * `scripts/cartridge.mjs` runs it only when asked.
 *
 * Why it is apart: the groups draw the cartridge in the app's own pass on a bare device in fifteen seconds.
 * This opens the whole app twice, which on software WebGPU is about six minutes. Until 19ak-a9b it could not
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
 * (a `failed` row prints what the graphics card said); on the desk the picture changes by at least twice
 * what the plate's own motion changed it in the same time, and again when another look is picked; the
 * switch takes it off; and the page threw nothing. The phone's sheet covers the plate, so there the
 * picture's change is printed and not judged. Pictures go to node_modules/.cache/cartridge-live-*.png.
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchChromium } from './chromium.mjs';
import { startServer } from './addonshow.mjs';
import { engineQuery, waitForEngine } from './frame.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** How long the plate is left between two pictures that are compared. */
const BETWEEN_MS = 6000;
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
  const row = (name, pass, detail = '') => lines.push(`${pass ? 'ok  ' : 'FAIL'} ${where}: ${name}${detail ? ` (${detail})` : ''}`);
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => { if (!localStorage.getItem('chromaglass-desk-mode')) localStorage.setItem('chromaglass-desk-mode', 'perform'); });
  const page = await context.newPage();
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 160)));
  page.on('console', (m) => { if (/device (was |is )?lost|GPU process/i.test(m.text())) faults.push(m.text().slice(0, 160)); });
  const shot = async (n) => { const png = await page.screenshot(); writeFileSync(`node_modules/.cache/cartridge-live-${where}-${n}.png`, png); return png; };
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

    // The plate's own motion over the same wait, the figure the cartridge's change is held against.
    const rest0 = await shot('0-plate');
    await sleep(BETWEEN_MS);
    const rest1 = await shot('1-plate-later');
    const own = await moved(page, rest0, rest1);

    const sw = tunnel.getByTestId('cartridge-switch');
    await press(sw);
    let state = '';
    for (const end = Date.now() + 120_000; Date.now() < end;) { state = await tunnel.getAttribute('data-state'); if (state === 'playing' || state === 'failed') break; await sleep(250); }
    row('switched on, it plays', state === 'playing', state === 'failed' ? `failed: ${((await tunnel.getByTestId('cartridge-words').textContent()) ?? '').slice(0, 200)}` : state);
    if (state !== 'playing') return;
    await sleep(BETWEEN_MS);
    const on = await shot('2-tunnel');
    const byTunnel = await moved(page, rest1, on);
    const says = `${(byTunnel * 100).toFixed(1)}% of the picture changed, the plate alone ${(own * 100).toFixed(1)}%`;
    if (phone) lines.push(`note ${where}: ${says} (the sheet covers the plate: not judged)`);
    else row('the tunnel is in the picture', byTunnel >= 0.1 && byTunnel >= 2 * own, says);

    await press(looks.nth(2));
    await sleep(BETWEEN_MS);
    const octagon = await shot('3-octagon-vault');
    const byLook = await moved(page, on, octagon);
    if (phone) lines.push(`note ${where}: the third look changed ${(byLook * 100).toFixed(1)}% (not judged)`);
    else row('the third look, Octagon Vault, changes it', byLook >= 0.1, `${(byLook * 100).toFixed(1)}%`);

    await press(sw);
    await sleep(2000);
    const off = await tunnel.getAttribute('data-state');
    await shot('4-off');
    row('switched off, the row says off and nothing is left in error', off === 'off' && (await page.getByTestId('cartridge-error').count()) === 0, off ?? '');
  } catch (err) {
    row('the reading ran to its end', false, String(err?.message ?? err).slice(0, 200));
  } finally {
    row('the page threw nothing and kept its GPU device', faults.length === 0, faults.slice(0, 3).join(' | '));
    await context.close();
  }
}

/** Builds the app unless told it is built, serves it, and reads the desk and then the phone. Returns the printed lines. */
export async function runLive({ built = false } = {}) {
  if (!built) execFileSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  const at = 5793;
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
