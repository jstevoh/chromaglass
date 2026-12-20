/**
 * Line 5 of `scripts/offline.mjs`: the performer's gig card and symptom table
 * open with the network gone, from the desk and from the phone (PLAN 54i-12).
 *
 * Why this is a line of its own. The gig card (two pages: before doors, and
 * what to do when something goes wrong) and the symptom-to-fix table were
 * written for the moment a show is in trouble, and that is when the venue's
 * Wi-Fi is most likely to be the trouble. They are bundled into the app
 * (src/components/PerformerGuide.tsx parses two markdown files at build time)
 * precisely so they need no fetch, but nothing measured that: line 1 shows
 * every chunk is in the worker's store, not that the Guide opens from it, or
 * that the way to it on each surface still exists. A performer reaches it by
 * ⌘K → Guide on the desk (useCommandPalette.ts `open-guide`) and by More ›
 * Guide on the phone (PhoneStage.tsx `phone-guide`), so those are the routes
 * walked here, not a direct render.
 *
 * And no `npm run`. The cards are read by the person on stage, who has no
 * terminal; an instruction that says "run `npm run …`" is one written for us
 * and leaked into theirs (the needs file 54i-12 found the risk when the
 * symptom table was drafted from the checks' own notes). So the text of both
 * tabs, as drawn, must not contain it.
 *
 * What a pass needs, on each surface, with the network off and the page
 * reloaded from the worker's store:
 *   - `/remote-info.json`, which only a live server answers, fails (the
 *     page cannot be reading one). `navigator.onLine` is printed but not
 *     required: after a reload under Playwright's offline switch it read
 *     true on the first run (2026-12-19) while every fetch failed, so the
 *     fetch is the measure, as in offline.mjs's own line 0b;
 *   - the Guide opens by the performer's own route;
 *   - the Gig card tab draws both `gig-card-page-1` and `gig-card-page-2`,
 *     each with at least three numbered items and 200 characters of text;
 *   - the Symptom tab draws at least five `symptom-row`s;
 *   - the text of both tabs has no `npm run` in it.
 *
 * Controls (5c), run on the desk page after its reading, so the measure is
 * shown to be able to fail on the page it just passed: the same read with
 * `npm run dev` written into page 2 must report the leak, and the same read
 * with page 2 taken out must report it missing. A measure that read the
 * wrong element, or nothing, would pass both.
 */

const MIN_ITEMS = 3;
const MIN_CHARS = 200;
const MIN_SYMPTOMS = 5;
const LEAK = /npm\s+run/i;

/** Waits up to `ms` for a test id to be in the page. */
async function waitFor(page, id, ms = 15000) {
  for (let t = 0; t < ms; t += 250) {
    if (await page.getByTestId(id).count()) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

/** The network really is gone: a URL only a server answers fails. */
const offlineProbe = (page) => page.evaluate(async () => {
  let info;
  try { const r = await fetch('/remote-info.json', { cache: 'no-store' }); info = r.ok ? `answered ${r.status}` : `failed (${r.status})`; } catch (e) { info = `failed (${e.name})`; }
  // `fresh`: the mark goOffline left on the old page is gone, so the reload replaced the page
  // (a failed navigation that kept the old document in place would still carry it), and the
  // page that came up is the service worker's (`controller`), not a leftover in memory.
  return { online: navigator.onLine, info, fresh: !('__preOffline' in window), worker: !!navigator.serviceWorker?.controller };
});

/** What the open Guide's two performer tabs draw, read from the DOM as it stands. */
const readTabs = (page) => page.evaluate(() => {
  const body = document.querySelector('[data-testid="guide-panel"]');
  const pageRead = (n) => {
    const el = body?.querySelector(`[data-testid="gig-card-page-${n}"]`);
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return { items: el.querySelectorAll('ol > li').length, chars: el.innerText.trim().length, shown: box.width > 0 && box.height > 0 };
  };
  return {
    open: !!body,
    page1: pageRead(1),
    page2: pageRead(2),
    text: body?.querySelector('[data-testid="gig-card"]')?.innerText ?? '',
  };
});

/** Clicks one of the Guide's tabs and returns what it draws. */
async function openTab(page, key) {
  const tab = page.getByTestId(`guide-tab-${key}`);
  if (!(await tab.count())) return false;
  await tab.first().click();
  await page.waitForTimeout(600);
  return true;
}

/**
 * The whole reading, on whatever surface `page` is: both tabs, and the
 * verdict. `gig` is passed in so a control can read a doctored copy.
 */
function judge(gig, sym) {
  const pageOk = (p) => !!p && p.shown && p.items >= MIN_ITEMS && p.chars >= MIN_CHARS;
  const leak = LEAK.exec(gig.text)?.[0] ?? LEAK.exec(sym.text)?.[0] ?? null;
  const ok = gig.open && pageOk(gig.page1) && pageOk(gig.page2) && sym.rows >= MIN_SYMPTOMS && !leak;
  const say = (p, n) => p ? `page ${n} ${p.items} items, ${p.chars} chars${p.shown ? '' : ' (not drawn)'}` : `page ${n} missing`;
  return {
    ok,
    detail: gig.open
      ? `${say(gig.page1, 1)}; ${say(gig.page2, 2)}; ${sym.rows} symptom rows; ${leak ? `“${leak}” in the text` : 'no npm run'}`
      : 'the Guide did not open',
  };
}

async function readGuide(page) {
  const opened = await waitFor(page, 'guide-panel', 6000);
  if (!opened) return { gig: { open: false, page1: null, page2: null, text: '' }, sym: { rows: 0, text: '' } };
  await openTab(page, 'gig-card');
  const gig = await readTabs(page);
  await openTab(page, 'symptoms');
  const sym = await page.evaluate(() => {
    const t = document.querySelector('[data-testid="guide-panel"] [data-testid="symptom-to-fix"]');
    return { rows: t ? t.querySelectorAll('[data-testid="symptom-row"]').length : 0, text: t?.innerText ?? '' };
  });
  return { gig, sym };
}

/** Takes the network away from a page that has been visited, and reloads it from the store. */
async function goOffline(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
  await page.evaluate(() => { window.__preOffline = 1; });
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(8000);
  return offlineProbe(page);
}

/**
 * Runs lines 5, 5b and 5c. `check` and `control` are offline.mjs's own, so
 * the lines print and count with the rest.
 */
export async function guideOffline({ browser, ORIGIN, visit, check, control }) {
  // ── 5. The desk: ⌘K → Guide ──
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await visit(ctx);
    const net = await goOffline(ctx, page);
    const off = /^failed/.test(net.info) && net.fresh && net.worker;
    let reached = false;
    if (off && await waitFor(page, 'mode-segmented-perform', 10000)) {
      await page.keyboard.press('Control+k');
      if (await waitFor(page, 'palette-input', 4000)) {
        await page.getByTestId('palette-input').fill('Guide');
        await page.waitForTimeout(400);
        const row = page.getByTestId('palette-row-open-guide');
        if (await row.count()) { await row.first().click(); reached = true; }
      }
    }
    const { gig, sym } = await readGuide(page);
    const r = judge(gig, sym);
    check('5. desk, network off: ⌘K → Guide draws the gig card (pages 1 and 2) and the symptom table, with no npm run',
      off && reached && r.ok,
      !off ? `not a fresh offline page (onLine ${net.online}, /remote-info.json ${net.info}, ${net.fresh ? 'reloaded' : 'the old page is still up'}, ${net.worker ? 'from the service worker' : 'no service worker'})`
        : !reached ? 'the palette has no Guide row (or did not open)' : r.detail);

    // 5c: the same judgement on the same page, doctored two ways.
    if (gig.open) {
      await openTab(page, 'gig-card');
      await page.evaluate(() => {
        const p2 = document.querySelector('[data-testid="gig-card-page-2"]');
        if (p2) { const s = document.createElement('span'); s.textContent = ' then type npm run dev'; s.dataset.offlineControl = '1'; p2.appendChild(s); }
      });
      const leaked = judge(await readTabs(page), sym);
      await page.evaluate(() => document.querySelector('[data-offline-control]')?.remove());
      const clean = await readTabs(page);
      await openTab(page, 'symptoms');
      const symLeak = await page.evaluate(() => {
        const t = document.querySelector('[data-testid="guide-panel"] [data-testid="symptom-to-fix"]');
        const row = t?.querySelector('[data-testid="symptom-row"]');
        if (row) { const s = document.createElement('span'); s.textContent = ' or npm run build'; s.dataset.offlineControl = '1'; row.appendChild(s); }
        return { rows: t ? t.querySelectorAll('[data-testid="symptom-row"]').length : 0, text: t?.innerText ?? '' };
      });
      const symLeaked = judge(clean, symLeak);
      await openTab(page, 'gig-card');
      await page.evaluate(() => {
        document.querySelector('[data-offline-control]')?.remove();
        document.querySelector('[data-testid="gig-card-page-2"]')?.remove();
      });
      const gone = judge(await readTabs(page), sym);
      control('5c. control: the reading flags `npm run` written into page 2, and into a symptom row, and page 2 taken out',
        !leaked.ok && /npm run/.test(leaked.detail) && !symLeaked.ok && /npm run/.test(symLeaked.detail) && !gone.ok && /page 2 missing/.test(gone.detail),
        `with the leak on page 2: ${leaked.ok ? 'passed' : 'flagged'}; in a symptom row: ${symLeaked.ok ? 'passed' : 'flagged'}; without page 2: ${gone.ok ? 'passed' : 'flagged'}`);
    } else {
      control('5c. control: the reading flags `npm run` written into page 2, and into a symptom row, and page 2 taken out', false, 'the Guide never opened, so there was nothing to doctor');
    }
    await ctx.close();
  }

  // ── 5b. The phone: More › Guide ──
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${ORIGIN}/?play=0`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(4000);
    await page.reload({ waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(6000);
    const net = await goOffline(ctx, page);
    const off = /^failed/.test(net.info) && net.fresh && net.worker;
    let reached = false;
    if (off && await waitFor(page, 'phone-open-more', 10000)) {
      await page.getByTestId('phone-open-more').first().click();
      if (await waitFor(page, 'phone-guide', 4000)) { await page.getByTestId('phone-guide').first().click(); reached = true; }
    }
    const { gig, sym } = await readGuide(page);
    const r = judge(gig, sym);
    check('5b. phone, network off: More › Guide draws the gig card (pages 1 and 2) and the symptom table, with no npm run',
      off && reached && r.ok,
      !off ? `not a fresh offline page (onLine ${net.online}, /remote-info.json ${net.info}, ${net.fresh ? 'reloaded' : 'the old page is still up'}, ${net.worker ? 'from the service worker' : 'no service worker'})`
        : !reached ? 'More has no Guide tile (or the phone did not come up)' : r.detail);
    await ctx.close();
  }
}
