/*
  What a Go to another look builds in the page (`npm run golookdom`).

  The native app's held build (1.3.3247) grew its page's process while it
  streamed: about 190 MB an hour over a three-hour soak, and on the MacBook
  Pro about 11 MB of WebKit's own allocator kept for every look change, never
  given back, against flat with no look changes. Chromium stays flat through
  the same looks (JS heap, DOM count and GPU objects after round one), so
  whatever WebKit keeps is something every Go builds and throws away, which
  Chromium returns and WebKit does not.

  The one big thing a Go built was the patch bay. Each patch row carried its
  whole Control list, some 300 options in groups, and a Go hands the bay a new
  list of patches (old and new together through the fade, `crossfadePatches`
  in lib/lookFade.ts, then the new one alone), so rows came and went and each
  new row built its 300 options again: 353 to 1,927 options a Go on the six
  looks the native soak steps through. Now the list holds the one option it
  shows until someone reaches it (settings/ControlSelect.tsx).

  This counts, in Chromium, every element and every option added to the page
  in the 6 s after each Go, on the second round through the six soak looks
  (the first round builds the panels each look opens for the first time, which
  is a cost paid once). The bar is 300 options a Go, one full list: the old
  bay failed it on every look but the chemical clock (353), and the bay as it
  is builds 47 to 146. Two lines keep the bar honest. The observer has to have
  seen patch rows come and go, or a page whose bay never changed would pass by
  building nothing. And a Control list reached by a click and by the keyboard
  has to hold the whole list, or the cut would be a control nobody can aim.

  It reads the DOM, not WebKit's memory. Whether this was all of the native
  leak is the MacBook Pro's reading (docs/plan/needs/), on WebKit itself.
*/
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { readdirSync, readFileSync } from 'node:fs';

const PORT = port(4396);
const LOOKS = ['soap-film', 'oil-and-water', 'chemical-clock', 'lava-lamp', 'ferro-paint', 'classic'];
const OPTIONS_PER_GO = 300;
const FULL_LIST = 250;

let failed = 0;
const line = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

// A Go to an id the app does not know does nothing (useLookFades' goLookNow
// returns), and nothing built is under any bar. So the looks are the app's own.
const shipped = readdirSync('src').filter(f => /^presets\w*\.ts$/.test(f)).map(f => readFileSync(`src/${f}`, 'utf8')).join('\n');
const unknown = LOOKS.filter(id => !shipped.includes(`id: '${id}'`));
line(unknown.length === 0, `the six soak looks are shipped looks${unknown.length ? `: not ${unknown.join(', ')}` : ''}`);

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
await untilServing(PORT, { child: server });

const browser = await launchChromium(chromium, { present: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    const w = (window.__golook = { els: 0, opts: 0, rowsIn: 0, rowsOut: 0 });
    // A patch row is counted by its Control list, the one element every row
    // has and nothing else in the page carries.
    const rowsIn = (n) => n.matches('select[aria-label="Control"]') ? 1 : n.querySelectorAll('select[aria-label="Control"]').length;
    const start = () => new MutationObserver((ms) => {
      for (const m of ms) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          w.els += 1 + n.getElementsByTagName('*').length;
          w.opts += n.tagName === 'OPTION' ? 1 : n.getElementsByTagName('option').length;
          w.rowsIn += rowsIn(n);
        }
        for (const n of m.removedNodes) if (n.nodeType === 1) w.rowsOut += rowsIn(n);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
    if (document.documentElement) start(); else document.addEventListener('DOMContentLoaded', start);
  });
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&sim=256`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.chromaglassGo === 'function' && document.querySelector('[data-section="patches"]'), null, { timeout: 90_000 });
  await page.waitForTimeout(8000);

  const rows = { in: 0, out: 0 };
  for (let round = 0; round < 2; round++) {
    for (const id of LOOKS) {
      await page.evaluate(() => Object.assign(window.__golook, { els: 0, opts: 0, rowsIn: 0, rowsOut: 0 }));
      await page.evaluate(([id]) => window.chromaglassGo(id, 4), [id]);
      // The fade is 4 s; 6 s takes in its end, when the old look's rows go.
      await page.waitForTimeout(6000);
      const s = await page.evaluate(() => ({ ...window.__golook }));
      if (round === 0) continue;
      rows.in += s.rowsIn; rows.out += s.rowsOut;
      // A Go that took built the look's panels again: hundreds of elements.
      // One that did nothing builds a handful (a clock, a meter), so a count
      // under the bar from a Go that never happened does not read as a pass.
      line(s.els >= 100, `a Go to ${id} changed the page (${s.els} elements added)`);
      line(s.opts <= OPTIONS_PER_GO, `a Go to ${id} builds ${s.opts} options (bar ${OPTIONS_PER_GO}), ${s.els} elements, patch rows +${s.rowsIn} -${s.rowsOut}`);
    }
  }
  line(rows.in > 0 && rows.out > 0, `the observer saw patch rows come and go through the round (+${rows.in} -${rows.out}), so a low count is not a page that never changed`);

  /*
    The reach lines. Rows aimed at an area are left out: their whole list is
    the five hand acts, so "the whole list" would fail on correct code. Each
    path is tried on a row nobody has touched, alone: the click line would
    pass on focus alone (a click focuses), so the pointer line sends only a
    pointer down, as a hand does before the browser opens its menu.
  */
  const sel = page.locator('[data-section="patches"] select[aria-label="Control"]:not([data-area])');
  const n = await sel.count();
  if (n < 3) line(false, `the bay has ${n} Control lists not aimed at an area after the round; the reach lines need three`);
  else {
    const closed = await sel.nth(0).evaluate((e) => ({ n: e.options.length, same: e.options[0]?.value === e.value }));
    const pressed = await sel.nth(1).evaluate((e) => {
      e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
      return { n: e.options.length, focused: document.activeElement === e };
    });
    await sel.nth(2).focus();
    const focused = await sel.nth(2).evaluate((e) => e.options.length);
    line(closed.n === 1 && closed.same, `a Control list nobody has reached holds ${closed.n} option${closed.same ? ', the one it shows' : ', not the one it shows'}`);
    line(pressed.n >= FULL_LIST && !pressed.focused, `a Control list a pointer pressed (and not focused) holds ${pressed.n} options (whole list ≥ ${FULL_LIST})`);
    line(focused >= FULL_LIST, `a Control list reached by the keyboard holds ${focused} options (whole list ≥ ${FULL_LIST})`);
  }
} finally {
  await browser.close();
  stop();
}
console.log(failed ? `golookdom: ${failed} FAIL` : 'golookdom: ok');
process.exit(failed ? 1 : 0);
