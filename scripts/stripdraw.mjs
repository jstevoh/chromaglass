#!/usr/bin/env node
/**
 * `npm run stripdraw`: the patch bay's spectrum strips draw only when they can
 * be seen, and then as the ear reads (PLAN 30a-3).
 *
 * What was found: since #511 every `bands` cord in the patch bay mounts a
 * `BandStrip`, a canvas with its own animation loop, and the loop redrew the
 * canvas on every refresh from the moment it mounted. The desk mounts the
 * patch bay off to the side of the window, so on Bass Drop, which has two
 * band cords, two strips painted a spectrum nobody could see, 60 or 120 times
 * a second, each a canvas the browser rasterises on the GPU the plate steps
 * on. On the Mac runner that look's plate stepped about a quarter slower
 * with Beat Squeeze up on every build carrying #511 than on any before it
 * (PLAN 30a-3 has the numbers).
 *
 * So, in the app, on Bass Drop with the band playing, counted from the
 * canvas's own `data-drawn` (a count the strip keeps as it draws, so a strip
 * that draws by any other road reads as drawing):
 *   1. off screen, as the desk opens, each strip draws nothing over three
 *      seconds, while the page's own animation frames go on;
 *   2. brought on screen, each draws live: at least a few frames a second,
 *      and never more than the page has frames;
 *   3. and sent off screen again, it stops again.
 *   4. and the React around the strips keeps as still: under a 60 Hz fader
 *      ride, almost no DOM writes land in the patch bay while it is off
 *      screen, on the desk or hidden in the Settings sheet (PLAN 30a-4).
 * The strip's loop and the observer are the browser's, not the plate's, so
 * this needs no GPU and runs in a cloud session's browser as on the Mac.
 */
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PORT = port(4373, 'STRIPDRAW_PORT');
let failed = 0;
const check = (ok, name, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}`)); });
});
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } });

const browser = await launchChromium(chromium);
try {
  const page = await browser.newPage({ viewport: { width: 1060, height: 700 } });
  await page.addInitScript(() => { try { sessionStorage.setItem('chromaglass-audio-source', 'simulated'); } catch { /* private window */ } });
  await page.goto(`http://localhost:${PORT}/?debug&look=bass-drop`, { waitUntil: 'load' });
  const STRIPS = '[data-testid^="patch-band-"] canvas';
  await page.waitForFunction((sel) => document.querySelectorAll(sel).length > 0, STRIPS, { timeout: 60_000 });
  await page.evaluate(() => { window.__frames = 0; const f = () => { window.__frames++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  // Bass Drop's two band cords, one strip each: a look that lost them asks nothing here.
  const read = () => page.evaluate((sel) => ({
    frames: window.__frames,
    strips: [...document.querySelectorAll(sel)].map((c) => {
      const r = c.getBoundingClientRect();
      return { drawn: Number(c.dataset.drawn ?? 0), on: r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
    }),
  }), STRIPS);
  const over = async (ms) => {
    const a = await read();
    await page.waitForTimeout(ms);
    const b = await read();
    return { frames: b.frames - a.frames, s: ms / 1000, strips: b.strips.map((x, i) => ({ on: x.on, drew: x.drawn - (a.strips[i]?.drawn ?? 0) })) };
  };

  await page.waitForTimeout(2000);
  const off = await over(3000);
  check(off.strips.length >= 2, 'Bass Drop\'s band cords each have a strip in the patch bay', `${off.strips.length} strips`);

  // Each strip brought on screen in turn, the way a hand scrolls to it.
  const seen = [];
  for (let i = 0; i < off.strips.length; i++) {
    await page.evaluate(({ sel, i }) => document.querySelectorAll(sel)[i].scrollIntoView({ block: 'center', inline: 'center' }), { sel: STRIPS, i });
    await page.waitForTimeout(500);
    const w = await over(3000);
    seen.push({ ...w.strips[i], frames: w.frames, s: w.s });
  }
  check(seen.every((x) => x.on && x.drew >= 5 * x.s && x.drew <= x.frames),
    'on screen, each draws live, and never more often than the page has frames',
    seen.map((x) => `${x.drew} draws${x.on ? '' : ' (still off screen)'} in ${x.s} s of ${x.frames} frames`).join('; '));
  /*
    Asked after the strips have been on screen, and only of strips that then
    drew: a strip whose canvas keeps no count (main's before this, or a count
    that stopped being kept) reads 0 draws off screen too, and would pass
    this line while it painted every refresh.
  */
  check(off.strips.every((x) => !x.on) && off.frames >= 30 && off.strips.every((x) => x.drew === 0) && seen.length > 0 && seen.every((x) => x.drew > 0),
    'off screen, as the desk opens, a strip draws nothing while the page animates (and its count is live)',
    `${off.strips.map((x) => `${x.drew} draws${x.on ? ' (on screen!)' : ''}`).join(', ')} in ${off.s} s, against the page's ${off.frames} frames; on screen they drew ${seen.map((x) => x.drew).join(' and ')}`);

  // And away again: the first strip, the last one brought in being the other.
  await page.evaluate(() => { for (const el of document.querySelectorAll('*')) { if (el.scrollLeft) el.scrollLeft = 0; if (el.scrollTop) el.scrollTop = 0; } window.scrollTo(0, 0); });
  await page.waitForTimeout(500);
  const again = await over(3000);
  check(again.strips.every((x) => !x.on) && again.strips.every((x) => x.drew <= 1) && seen.every((x) => x.drew > 0),
    'and off screen again, it stops again',
    `${again.strips.map((x) => `${x.drew} draws${x.on ? ' (on screen!)' : ''}`).join(', ')} in ${again.s} s, against ${again.frames} frames`);

  /*
    The quiet patch bay (PLAN 30a-4). A strip that does not draw is half of
    it; the other half is the React around it. Before #1743 nothing in the
    patch bay was memoised, so every settings change re-rendered the whole
    bay wherever it was mounted, and the Settings sheet keeps its Patches
    section mounted but `hidden` while another section is open. Measured on
    1e903872 with a MutationObserver: with the sheet open on another section,
    a 60 Hz MIDI fader ride made 2415 DOM writes in two seconds into a
    section nobody could see, every `<input>` in it re-stamped with its name
    and type. Each of those is style and layout work on the thread that also
    feeds the plate its frames.

    So: a MutationObserver over the whole page counts every write (an
    attribute, a child added or taken, text changed) whose node sits inside a
    `[data-section="patches"]`, while faders ride at 60 Hz the way MIDI CCs
    do: `chromaglassSettings` is the same `setSettings` a CC reaches
    (`src/app/useCheckHooks.ts`), on a timer, as MIDI arrives on its own
    clock rather than the page's frames. Which faders: every setting a
    controller's faders are given (`RIDE_ORDER` in `src/lib/autoMap.ts`, read
    from the source so the list cannot fall behind it), all at once, each a
    hand moving it about its own value. A fader is any of those, so a bay
    that re-renders for any one of them fails; when it does, each is ridden
    alone for two seconds and the line names the ones the bay answers to.

    Asked twice, the bay off screen both times: on the desk, its deck
    scrolled to the far end (the panels past the bay, as a hand reaching for
    Lens), and with the Settings sheet open on another section, where the
    old writes were. "Off screen" is the visible part after every scrolling
    ancestor's clip, not only the window: the bay sits in a deck that scrolls
    sideways, and a rect inside the window can still be scrolled out of view.

    Three things keep it from passing on nothing. The ride must reach the
    page: the same observer must count writes outside the bay (the Rides
    faders' values and numbers), and every ridden setting must read back as
    its last value. The observer must be watching the bay: a write the check
    makes itself on each bay section, after the ride, must be counted. And
    the bay must be there and out of sight: at least one, none of it
    visible, and in the sheet the one it keeps `hidden`.

    The bar counts renders of the bay, not single writes, and is near zero
    rather than zero: four in two seconds. One render is many writes (React
    stamps `name` and `type` again on every range input it renders, 84
    writes in Bass Drop's bay, whether or not a value moved), so a bar of a
    handful of writes would fail the bay for one honest change of what it
    shows. And there is one: riding a fader off Bass Drop's own value means
    the plate no longer wears Bass Drop (`activePresetId` in `App.tsx` is
    derived from the settings), so `lookId` goes to none, the look's areas go
    with it and every cord's area picker leaves the bay; a ride that passes
    back through the preset's value brings them back. Measured 2026-12-19:
    the first ride writes one or two such renders, and none after the look
    is left. Before 30a-4 the bay rendered on every tick it saw, about one
    a frame (2,415 writes in two seconds with the sheet open on Sound).

    The ride's own clock is a 60 Hz timer, which a software-rendered page
    with the sheet open starves to about thirty a second: the line asks for
    thirty ticks in its two seconds, enough that a bay rendering on each
    would be thirty renders over the bar.
  */
  const BAY = '[data-section="patches"]';
  const autoMap = readFileSync(new URL('../src/lib/autoMap.ts', import.meta.url), 'utf8');
  const RIDES = [...(autoMap.match(/export const RIDE_ORDER[^=]*=\s*\[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([A-Za-z0-9]+)'/g)].map((m) => m[1]);
  const startRide = (keys, ms) => page.evaluate(({ BAY, keys, ms }) => new Promise((resolve) => {
    const tally = { inBay: 0, renders: 0, outside: 0, kinds: {}, ticks: 0, applied: 0, probe: 0 };
    const inBay = (n) => {
      const el = n && (n.nodeType === 1 ? n : n.parentElement);
      return !!el?.closest?.(BAY);
    };
    // One callback is one batch of DOM work, and React writes a commit in one batch: a callback
    // with any write in the bay is one render of it reaching the page.
    const mo = new MutationObserver((records) => {
      let hit = false;
      for (const r of records) {
        if (r.type === 'attributes' && r.attributeName === 'data-cg-probe') { if (inBay(r.target)) tally.probe++; continue; }
        if (inBay(r.target)) {
          hit = true;
          tally.inBay++;
          const k = `${r.type}:${r.target.nodeName ?? ''}${r.attributeName ? `:${r.attributeName}` : ''}`;
          tally.kinds[k] = (tally.kinds[k] ?? 0) + 1;
        } else tally.outside++;
      }
      if (hit) tally.renders++;
    });
    // Each fader about its own value (or about one half from nothing), so no setting leaves its range by much.
    const was = window.chromaglassSettings?.() ?? {};
    const base = Object.fromEntries(keys.map((k) => [k, typeof was[k] === 'number' && was[k] !== 0 ? was[k] : 0.5]));
    const last = {};
    mo.observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true });
    const t0 = performance.now();
    const timer = setInterval(() => {
      // Did the last tick's write reach the app? Read back before the next:
      // a ride the app drops (a setter that stopped taking these keys, a
      // page between loads) writes nothing anywhere and would pass as quiet.
      if (keys.length && last[keys[0]] !== undefined && window.chromaglassSettings?.()[keys[0]] === last[keys[0]]) tally.applied++;
      const t = (performance.now() - t0) / 1000;
      const patch = {};
      keys.forEach((k, i) => {
        // A hand riding a fader up and down, about once a second, each a little out of step with the next.
        patch[k] = Math.round(base[k] * (1 + 0.3 * Math.sin(t * Math.PI * 2 + i)) * 1000) / 1000;
      });
      window.chromaglassSettings?.(patch);
      Object.assign(last, patch);
      tally.ticks++;
    }, 1000 / 60);
    setTimeout(() => {
      clearInterval(timer);
      // Let the last tick's render land before the count is read.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const bays = [...document.querySelectorAll(BAY)];
        // The observer's own proof of life: one write inside each bay (on its
        // first fader, not the bay's own box, so the subtree the count reads
        // is the subtree the observer is shown to reach), which it must see.
        const probes = bays.map((b) => b.querySelector('input') ?? b);
        for (const p of probes) p.setAttribute('data-cg-probe', String(Date.now()));
        setTimeout(() => {
          mo.disconnect();
          for (const p of probes) p.removeAttribute('data-cg-probe');
          // Visible area after the window and every ancestor that clips.
          const seen = (b) => {
            let r = b.getBoundingClientRect();
            let box = { l: Math.max(r.left, 0), t: Math.max(r.top, 0), r: Math.min(r.right, innerWidth), b: Math.min(r.bottom, innerHeight) };
            for (let e = b.parentElement; e; e = e.parentElement) {
              const cs = getComputedStyle(e);
              if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
              r = e.getBoundingClientRect();
              box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom) };
            }
            return b.getClientRects().length > 0 && box.r - box.l > 0 && box.b - box.t > 0;
          };
          const now = window.chromaglassSettings?.() ?? {};
          resolve({
            ...tally,
            bays: bays.length,
            inputs: bays.reduce((n, b) => n + b.querySelectorAll('input[type=range]').length, 0),
            hidden: bays.filter((b) => b.getClientRects().length === 0).length,
            seen: bays.filter(seen).length,
            stuck: keys.filter((k) => now[k] !== last[k]),
          });
        }, 50);
      }));
    }, ms);
  }), { BAY, keys, ms });
  const said = (r) => `${r.renders} render(s) of the bay in ${r.s} s, ${r.inBay} writes${r.inBay ? ` (${Object.entries(r.kinds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ×${n}`).join(', ')})` : ''}, ${r.outside} elsewhere, ${r.ticks} fader ticks on ${r.keys} faders (${r.applied} read back), ${r.inputs} bay faders${r.stuck.length ? ` (did not read back: ${r.stuck.join(', ')})` : ''}, ${r.bays} bay(s) (${r.hidden} hidden, ${r.seen} in sight), probe seen ${r.probe}/${r.bays}`;
  // Quiet, and quiet about something: a bay that is there with its faders
  // (eight or more: a bay that rendered empty would have nothing to rewrite),
  // out of sight, ridden thirty ticks or more of which most reached the app,
  // the observer shown alive inside it, and at most four renders.
  const quiet = (r) => r.bays >= 1 && r.inputs >= 8 && r.seen === 0 && r.ticks >= 30 && r.applied >= 0.8 * (r.ticks - 1)
    && r.stuck.length === 0 && r.probe === r.bays && r.renders <= 4;
  const ride = async (keys, ms = 2000) => ({ ...(await startRide(keys, ms)), s: ms / 1000, keys: keys.length });
  // When the bay answers, which fader it answers to: each alone, for the same two seconds as the
  // whole ride (a bay that re-renders on a step of a fader rather than every tick can write nothing
  // in a shorter window), naming any that reach the bay at all. Only a name for the reader: the
  // line's verdict is the whole ride's count above.
  const culprits = async (r) => {
    if (r.renders <= 4) return '';
    const loud = [];
    for (const k of RIDES) { const one = await ride([k]); if (one.renders > 0) loud.push(`${k} ${one.renders}`); }
    return `; ridden alone, the bay answers to ${loud.join(', ') || 'no one fader'} (renders in 2 s)`;
  };
  check(RIDES.length >= 10, 'the faders a controller rides are read from RIDE_ORDER', RIDES.join(', '));

  // 1. On the desk, the deck scrolled past the bay.
  await page.evaluate(() => { const d = document.querySelector('[data-testid="desk-deck"]'); if (d) d.scrollLeft = d.scrollWidth; });
  await page.waitForTimeout(500);
  const deskRide = await ride(RIDES);
  check(quiet(deskRide), 'a 60 Hz ride of every fader writes next to nothing into the patch bay while it is off screen on the desk',
    said(deskRide) + await culprits(deskRide));

  // 2. The Settings sheet open on another section: the bay mounted and hidden.
  await page.getByTestId('open-all-settings').first().click();
  await page.waitForSelector('[data-testid^="settings-nav-"]', { timeout: 15_000 });
  const rail = await page.locator('[data-testid^="settings-nav-"]').evaluateAll((els) => els.map((e) => e.dataset.testid));
  const other = rail.find((id) => id !== 'settings-nav-patches');
  if (other) await page.getByTestId(other).first().click();
  await page.waitForTimeout(800);
  const sheetRide = await ride(RIDES);
  check(!!other && sheetRide.hidden >= 1 && quiet(sheetRide),
    'and with the Settings sheet open on another section, the bay it keeps hidden stays as quiet',
    `${other ? `sheet on ${other.replace('settings-nav-', '')}` : 'no other section on the rail'}: ${said(sheetRide)}${await culprits(sheetRide)}`);
} finally {
  await browser.close();
}
console.log(failed ? `\n${failed} line(s) failed` : '\nall lines pass');
process.exit(failed ? 1 : 0);
