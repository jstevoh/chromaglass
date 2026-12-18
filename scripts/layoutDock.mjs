/*
  The layout lines owed by 55-36, 55-5 and 8g-1/2/3 (the docking and
  panel-window changes), run from `layout.mjs` (`npm run layout`) with its
  browser, address and check function. They sit in a module beside it
  because `layout.mjs` is at the size ceiling for a file.

  55-36, 55-5 and 8g-1 each open a desk of their own, in a fresh browser
  context, so what one leaves behind (a panel docked, a window open, a tab
  switched, the ids kept for Reopen) cannot make the next pass or fail. The
  8g-2 reload line opens one, and the 8g-3, failed-card and desk-going lines
  after it carry on in its context, on purpose: each starts from the windows
  the line before left up, and says so where it does. Each was run red on
  the commit before the change it guards and green after it: what it asks is
  the change, not a moment of the page. The desk-going line guards older
  behaviour, so it was run red with `closeAll()` taken out of the desk's
  unmount (Desk.tsx) instead.
*/
import { clickAt } from './layoutProbe.mjs';

/** A desk at a window size, on one of the three tabs, loaded and settled. */
async function openDesk(browser, URL, { w, h, mode }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(60_000);
  await pg.addInitScript((m) => { try { localStorage.setItem('chromaglass-desk-mode', m); } catch { /* */ } }, mode);
  await pg.goto(URL, { waitUntil: 'networkidle' });
  for (let i = 0; i < 20 && !(await pg.getByTestId('desk-preview').count()); i++) await pg.waitForTimeout(300);
  await pg.waitForTimeout(1500);
  return { ctx, pg };
}

/*
  55-41 draws a panel's header buttons only while a hand is over the panel,
  so the pointer goes to the header first, as `clickHead` in `layout.mjs`
  does; the same holds inside a panel's own window.
*/
async function clickHeadOn(pg, id, what) {
  const at = await pg.evaluate((id) => {
    const head = document.querySelector(`[data-panel="${id}"] [data-panel-head]`);
    if (!head) return null;
    head.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const r = head.getBoundingClientRect();
    return { x: r.x + Math.min(40, r.width / 2), y: r.y + r.height / 2 };
  }, id);
  if (at) { await pg.mouse.move(at.x, at.y); await pg.waitForTimeout(150); }
  await clickAt(pg, `panel-${id}-${what}`);
}

/** A panel into its own window: the window, or null if none came up drawing it. */
async function popOut(pg, id) {
  try {
    const [win] = await Promise.all([pg.waitForEvent('popup', { timeout: 6000 }), clickHeadOn(pg, id, 'popout')]);
    await win.waitForSelector(`[data-panel="${id}"][data-popped="true"]`, { timeout: 6000 });
    return win;
  } catch { return null; }
}

const layoutOf = (pg) => pg.evaluate(() => document.querySelector('[data-desk]')?.getAttribute('data-layout') ?? null);
const until = async (pg, fn, ms = 3000) => {
  for (let t = 0; t < ms; t += 150) { if (await fn()) return true; await pg.waitForTimeout(150); }
  return !!(await fn());
};

export async function dockWindowLines({ browser, URL, check }) {
  // ── 55-36: the plate and Save hold still across the three tabs ──
  /*
    The owner's spatial review on the Mac (55-36): switching Perform,
    Sequence and Setup moved the plate preview and the Save button, because
    each tab sized its deck and its columns from its own panels, so the eye
    had to find the plate again on every switch. #1735 gave the deck one
    height and each column one width from the shipped tabs, so the two boxes
    a performer looks for are where they were. Asked to the pixel: half a
    pixel is a sub-pixel layout difference, a whole one is a move.
  */
  {
    const out = [];
    const seen = [];
    for (const vp of [{ w: 1440, h: 900 }, { w: 1280, h: 800 }]) {
      const boxes = {};
      for (const mode of ['perform', 'sequence', 'setup']) {
        const { ctx, pg } = await openDesk(browser, URL, { ...vp, mode });
        boxes[mode] = await pg.evaluate(() => {
          const r = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b && b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
          return { plate: r('[data-testid="desk-preview"]'), save: r('[data-testid="save-look"]'), layout: document.querySelector('[data-desk]')?.getAttribute('data-layout') };
        });
        await ctx.close();
      }
      const tag = `${vp.w}×${vp.h}`;
      /*
        And the switch itself, on one page: a fresh page per tab asks what
        each tab draws from a cold start, but a performer presses ⌘2 and ⌘3
        on a desk that is already up, where a column sized once and kept
        would pass the fresh pages and still move on the switch.
      */
      {
        const { ctx, pg } = await openDesk(browser, URL, { ...vp, mode: 'perform' });
        for (const [key, mode] of [['Control+2', 'sequence'], ['Control+3', 'setup']]) {
          await pg.keyboard.press(key);
          await until(pg, async () => (await layoutOf(pg)) === mode);
          await pg.waitForTimeout(600);
          boxes[`${mode} after the switch`] = await pg.evaluate(() => {
            const r = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b && b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
            return { plate: r('[data-testid="desk-preview"]'), save: r('[data-testid="save-look"]'), layout: document.querySelector('[data-desk]')?.getAttribute('data-layout') };
          });
        }
        await ctx.close();
      }
      const modes = ['sequence', 'setup', 'sequence after the switch', 'setup after the switch'];
      for (const mode of ['perform', ...modes]) {
        if (boxes[mode].layout !== mode.split(' ')[0]) out.push(`${tag}: asked for ${mode}, the desk drew ${boxes[mode].layout}`);
      }
      for (const what of ['plate', 'save']) {
        const ref = boxes.perform[what];
        if (!ref) { out.push(`${tag} perform: no ${what}`); continue; }
        seen.push(`${tag} ${what} ${ref.x.toFixed(0)},${ref.y.toFixed(0)} ${ref.w.toFixed(0)}×${ref.h.toFixed(0)}`);
        for (const mode of modes) {
          const b = boxes[mode][what];
          if (!b) { out.push(`${tag} ${mode}: no ${what}`); continue; }
          const d = Math.max(Math.abs(b.x - ref.x), Math.abs(b.y - ref.y), Math.abs(b.w - ref.w), Math.abs(b.h - ref.h));
          if (d > 0.5) out.push(`${tag} ${what}: ${mode} at ${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.w.toFixed(0)}×${b.h.toFixed(0)}, perform at ${ref.x.toFixed(0)},${ref.y.toFixed(0)} ${ref.w.toFixed(0)}×${ref.h.toFixed(0)}`);
        }
      }
    }
    check('the plate preview and the Save button are the same box on Perform, Sequence and Setup, at 1440×900 and 1280×800',
      out.length === 0 && seen.length === 4, out.length ? out.slice(0, 4).join(' | ') : seen.join('; '));
  }

  // ── 55-5: a panel docked from the panel browser lands where it is seen ──
  /*
    55-5: on a full deck (Perform's nine panels run past the window) a panel
    docked from the panel browser went to the end of the row, at x 2955 on a
    1440 window: it was docked and nothing on the screen said so. #1735 docks
    it as the first panel of the row in view, scrolls it in if it is still
    cut, and flashes its title once. Asked twice, once with the deck at its
    start and once scrolled to its end, since "the first panel in view" is a
    different place in each: the panel must be in the deck, inside the
    deck's visible box and the window, and its header must run the flash
    animation exactly once: one `animationstart` of `cg-dock-head-flash`
    on that panel and its one end (an `animationend`, or a cancel past the
    seen part, see below), counted from the events and
    not from the class (a class with no animation behind it is not a flash
    the performer sees, and a class taken off and put back inside a frame is
    a second flash a sampler would miss).
  */
  {
    const out = [];
    const seen = [];
    for (const run of [{ w: 1440, h: 900, end: false }, { w: 1280, h: 800, end: true }]) {
      const tag = `${run.w}×${run.h} deck at its ${run.end ? 'end' : 'start'}`;
      const { ctx, pg } = await openDesk(browser, URL, { w: run.w, h: run.h, mode: 'perform' });
      const deck = await pg.evaluate((end) => {
        const box = document.querySelector('[data-testid="desk-deck"]');
        if (!box) return null;
        if (end) box.scrollLeft = box.scrollWidth;
        return { full: box.scrollWidth > box.clientWidth + 2, n: box.querySelectorAll(':scope > [data-panel]').length };
      }, run.end);
      if (!deck) { out.push(`${tag}: no deck`); await ctx.close(); continue; }
      if (!deck.full) out.push(`${tag}: the deck is not full (${deck.n} panels), so this asks nothing`);
      await pg.waitForTimeout(400);
      await clickAt(pg, 'panel-browser-button');
      await until(pg, async () => (await pg.getByTestId('panel-browser').count()) > 0);
      // The first of these the desk has not opened: the Mixer, or Live Show.
      const id = await pg.evaluate(() => ['mixer', 'live'].find(i => document.querySelector(`[data-testid="panel-browser-row-${i}"]`) && !document.querySelector(`[data-panel="${i}"]`)) ?? null);
      if (!id) { out.push(`${tag}: neither the Mixer nor Live Show is unopened in the panel browser`); await ctx.close(); continue; }
      const row = pg.getByTestId(`panel-browser-row-${id}`);
      await row.scrollIntoViewIfNeeded();
      await row.hover();
      await until(pg, async () => (await pg.getByTestId(`panel-browser-dock-${id}`).count()) > 0, 1500);
      await pg.evaluate((id) => {
        window.__cgFlash = { starts: 0, ends: 0, short: [] };
        const mine = (e) => e.animationName === 'cg-dock-head-flash' && e.target.closest?.(`[data-panel="${id}"]`);
        document.addEventListener('animationstart', (e) => { if (mine(e)) window.__cgFlash.starts++; }, true);
        document.addEventListener('animationend', (e) => { if (mine(e)) window.__cgFlash.ends++; }, true);
        /*
          The desk takes the class off on a 1.2 s timer started a frame
          before the 1.1 s animation, so a late first frame (158 ms here,
          headless) ends it by a cancel at about 1.07 s. The keyframes run
          to transparent on an ease-out, so the last tenth is not seen: a
          cancel past 0.9 s is the flash played, an earlier one is a flash
          cut short, and is counted as such.
        */
        document.addEventListener('animationcancel', (e) => {
          if (!mine(e)) return;
          if (e.elapsedTime >= 0.9) window.__cgFlash.ends++; else window.__cgFlash.short.push(e.elapsedTime.toFixed(2));
        }, true);
      }, id);
      await clickAt(pg, `panel-browser-dock-${id}`);
      await pg.waitForTimeout(2600);
      const got = await pg.evaluate((id) => {
        const box = document.querySelector('[data-testid="desk-deck"]');
        const el = box?.querySelector(`:scope > [data-panel="${id}"]`);
        const r = el?.getBoundingClientRect();
        const d = box?.getBoundingClientRect();
        return {
          inDeck: !!el,
          r: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null,
          deck: d ? { x: d.x, w: d.width } : null,
          vw: innerWidth, vh: innerHeight,
          flash: window.__cgFlash,
          classLeft: !!el?.classList.contains('cg-dock-flash'),
        };
      }, id);
      if (!got.inDeck || !got.r || !(got.r.w > 0 && got.r.h > 0)) out.push(`${tag}: ${id} is not drawn in the deck`);
      else {
        const { r, deck: d } = got;
        if (r.x < -0.5 || r.x + r.w > got.vw + 0.5 || r.y < -0.5 || r.y + r.h > got.vh + 0.5) out.push(`${tag}: ${id} at ${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.w.toFixed(0)}×${r.h.toFixed(0)}, outside the ${got.vw}×${got.vh} window`);
        else if (r.x < d.x - 0.5 || r.x + r.w > d.x + d.w + 0.5) out.push(`${tag}: ${id} at x ${r.x.toFixed(0)}–${(r.x + r.w).toFixed(0)}, cut by the deck's edge (${d.x.toFixed(0)}–${(d.x + d.w).toFixed(0)})`);
        else seen.push(`${tag}: ${id} at ${r.x.toFixed(0)},${r.y.toFixed(0)}`);
      }
      if (got.flash.starts !== 1 || got.flash.ends !== 1) out.push(`${tag}: the title's flash started ${got.flash.starts} times and ran out ${got.flash.ends}${got.flash.short.length ? `, cut at ${got.flash.short.join(', ')} s` : ''}`);
      if (got.classLeft) out.push(`${tag}: still flashing after 2.6 s`);
      await ctx.close();
    }
    check('a panel docked from the panel browser on a full deck lands inside the deck\'s visible box and flashes its title once, with the deck at its start and at its end',
      out.length === 0 && seen.length === 2, out.length ? out.slice(0, 4).join(' | ') : seen.join('; '));
  }

  // ── 8g-1: keys pressed in a panel's own window reach the show ──
  /*
    8g-1: with a panel on a second display, the window with the focus was the
    panel's, and the desk's keys (⌘1–3, ⌘P, ?, Tab, the show's letters) did
    nothing until the performer clicked back on the laptop. The window now
    hands them to the desk, except what a text field types. What is asked is
    what the desk does with them (the tab changes, the panel browser and the
    shortcuts sheet open) and, for the keys whose effect is the show itself
    (B, Tab), that they arrive on the desk's page; then from the set's name
    field in the window, that b, space, r and 1 stay in the field and only
    ⌘2 goes through. R and Space are not pressed from the body: they start a
    recording and send a look, which is not this line's business.
  */
  {
    const out = [];
    const { ctx, pg } = await openDesk(browser, URL, { w: 1440, h: 900, mode: 'perform' });
    const win = await popOut(pg, 'cues');
    if (!win) out.push('the set list did not open in its own window');
    else {
      await pg.evaluate(() => {
        window.__cgHeard = [];
        document.addEventListener('keydown', (e) => { window.__cgHeard.push(`${e.ctrlKey || e.metaKey ? 'mod+' : ''}${e.key}`); }, true);
      });
      const heard = () => pg.evaluate(() => window.__cgHeard.slice());
      const body = () => win.evaluate(() => { document.activeElement?.blur?.(); document.body.focus(); });
      await body();
      await win.keyboard.press('Control+2');
      if (!(await until(pg, async () => (await layoutOf(pg)) === 'sequence'))) out.push(`⌘2 in the window left the desk on ${await layoutOf(pg)}`);
      await win.keyboard.press('Control+1');
      if (!(await until(pg, async () => (await layoutOf(pg)) === 'perform'))) out.push(`⌘1 in the window left the desk on ${await layoutOf(pg)}`);
      await body();
      await win.keyboard.press('Control+p');
      if (!(await until(pg, async () => (await pg.getByTestId('panel-browser').count()) > 0))) out.push('⌘P in the window did not open the panel browser');
      await pg.keyboard.press('Escape');
      await until(pg, async () => (await pg.getByTestId('panel-browser').count()) === 0);
      await body();
      await win.keyboard.press('Shift+Slash');
      if (!(await until(pg, async () => (await pg.getByTestId('shortcut-sheet').count()) > 0))) out.push('? in the window did not open the shortcuts sheet');
      await pg.keyboard.press('Escape');
      await until(pg, async () => (await pg.getByTestId('shortcut-sheet').count()) === 0);
      await pg.evaluate(() => { window.__cgHeard.length = 0; });
      await body();
      // Twice each, so blackout and the floating panels end where they began.
      // The body is focused again before each press: the desk forwards Tab
      // only from the body (from a control it moves focus, as Tab should),
      // and the first Tab leaves focus on the window's first control.
      for (const k of ['b', 'b', 'Tab', 'Tab']) { await body(); await win.keyboard.press(k); await win.waitForTimeout(120); }
      const show = await heard();
      for (const k of ['b', 'Tab']) if (show.filter(x => x === k).length !== 2) out.push(`${k} pressed twice in the window reached the desk ${show.filter(x => x === k).length} times`);
      // The set's name, being typed in the window.
      await clickAt(win, 'set-name').catch(() => {});
      const field = await until(win, async () => (await win.getByTestId('set-name-input').count()) > 0, 2000);
      if (!field) out.push('no set name field in the window');
      else {
        await pg.evaluate(() => { window.__cgHeard.length = 0; });
        await win.keyboard.type('b r1', { delay: 40 });
        const value = await win.getByTestId('set-name-input').inputValue();
        const leaked = (await heard()).filter(k => ['b', ' ', 'r', '1'].includes(k));
        if (!value.includes('b r1')) out.push(`the field reads "${value}" after typing "b r1"`);
        if (leaked.length) out.push(`typing in the field reached the desk: ${leaked.map(k => JSON.stringify(k)).join(' ')}`);
        await win.keyboard.press('Control+2');
        if (!(await until(pg, async () => (await layoutOf(pg)) === 'sequence'))) out.push('⌘2 from the field did not switch the desk');
        if (await win.getByTestId('set-name-input').count()) await win.keyboard.press('Escape');
      }
    }
    await ctx.close();
    check('keys pressed in a panel\'s own window reach the desk (⌘1, ⌘2, ⌘P, ?, B, Tab), and a text field there keeps b, space, r and 1 while ⌘2 still goes through',
      out.length === 0, out.length ? out.slice(0, 4).join(' | ') : 'the set list in its window: tabs, panel browser, shortcuts, B, Tab; the set name kept its letters');
  }

  // ── 8g-2 and 8g-3: Reopen after a reload, Bring it back from a tab without the panel ──
  /*
    8g-2: a reload (or a crash and its restart) closes every panel window,
    and the performer had to find each panel again and pop it out by hand.
    The ids are kept, and the desk's header offers "Reopen the windows": one
    click must bring back every window, each drawing its own panel, with the
    away card in its place on the desk.

    8g-3: on a tab that has no place for a popped panel the window stays up
    and nothing on the desk claims it; "Bring it back" in the window used to
    close the window and put the panel nowhere, so it was gone until found
    in the panel browser. It must close the window and dock the panel in
    this tab's deck.

    Then the desk going must close the windows it opened rather than leave
    panels no desk owns; the clean screen that keeps them is asked in
    `layout.mjs`. A laptop window narrowed keeps the desk down to 360 px
    (49c), so narrowing is not the desk going: the phone layout taking the
    page is. `?phone=1` asks for it (lib/phone.ts wantsPhoneLayout), and the
    resize that follows is what makes usePhoneLayout read the page again,
    the same path a tablet turned to a phone's shape takes.
  */
  {
    const out = [];
    const { ctx, pg } = await openDesk(browser, URL, { w: 1440, h: 900, mode: 'perform' });
    const first = [await popOut(pg, 'cues'), await popOut(pg, 'tools')];
    if (first.some(w => !w)) out.push(`popped ${first.filter(Boolean).length} of 2 panels`);
    else {
      await pg.reload({ waitUntil: 'networkidle' });
      await until(pg, async () => (await pg.getByTestId('desk-preview').count()) > 0, 6000);
      await pg.waitForTimeout(1200);
      const closed = first.filter(w => w.isClosed()).length;
      if (closed !== 2) out.push(`${closed} of 2 windows closed with the reload`);
      const offer = await until(pg, async () => (await pg.getByTestId('reopen-windows').count()) > 0, 3000);
      if (!offer) out.push('no "Reopen the windows" after the reload');
      else {
        const opened = [];
        ctx.on('page', (p) => opened.push(p));
        await clickAt(pg, 'reopen-windows');
        const drawn = async () => {
          const ids = [];
          for (const p of opened) {
            if (p.isClosed()) continue;
            // A window drawing its guard's failed card is not the panel back.
            for (const id of ['cues', 'tools']) if (await p.locator(`[data-panel="${id}"][data-popped="true"]`).count() && !(await p.getByTestId('panel-failed').count())) ids.push(id);
          }
          return ids;
        };
        await until(pg, async () => (await drawn()).length === 2, 6000);
        const ids = await drawn();
        const cards = await pg.evaluate(() => ['cues', 'tools'].filter(id => document.querySelector(`[data-testid="panel-${id}-away"]`)));
        if (ids.length !== 2 || new Set(ids).size !== 2) out.push(`one click reopened ${ids.length ? ids.join(' and ') : 'nothing'}`);
        if (cards.length !== 2) out.push(`away cards on the desk for ${cards.join(', ') || 'none'}`);
        if (await pg.getByTestId('reopen-windows').count()) out.push('the offer is still up after reopening');
      }
    }
    check('after a reload with two panels in their own windows, "Reopen the windows" brings both back in one click, each drawing its panel',
      out.length === 0, out.length ? out.slice(0, 4).join(' | ') : 'cues and tools reopened, away cards on the desk');

    const out3 = [];
    let win = null;
    for (const p of ctx.pages()) if (p !== pg && !p.isClosed() && await p.locator('[data-panel="tools"][data-popped="true"]').count()) win = p;
    if (!win) win = await popOut(pg, 'tools');
    if (!win) out3.push('Tools did not open in its own window');
    else {
      await pg.keyboard.press('Control+2');
      await until(pg, async () => (await layoutOf(pg)) === 'sequence');
      await pg.waitForTimeout(600);
      const onSeq = await pg.evaluate(() => ({
        layout: document.querySelector('[data-desk]')?.getAttribute('data-layout'),
        claimed: !!document.querySelector('[data-panel="tools"]'),
      }));
      if (onSeq.layout !== 'sequence') out3.push(`the desk is on ${onSeq.layout}, not Sequence`);
      if (win.isClosed() || !(await win.locator('[data-panel="tools"][data-popped="true"] [data-panel-head]').count())) out3.push('the window went with the tab switch');
      else {
        if (onSeq.claimed) out3.push('Sequence draws a place for Tools though it has none');
        const closing = win.waitForEvent('close', { timeout: 4000 }).then(() => true, () => false);
        await clickHeadOn(win, 'tools', 'popin').catch(() => out3.push('no Bring it back in the window'));
        const shut = await closing;
        await pg.waitForTimeout(900);
        const back = await pg.evaluate(() => ({
          layout: document.querySelector('[data-desk]')?.getAttribute('data-layout'),
          inDeck: !!document.querySelector('[data-testid="desk-deck"] > [data-panel="tools"]:not([data-popped])'),
          knobs: document.querySelectorAll('[data-testid="desk-deck"] > [data-panel="tools"] button, [data-testid="desk-deck"] > [data-panel="tools"] input').length,
          away: !!document.querySelector('[data-testid="panel-tools-away"]'),
          failed: !!document.querySelector('[data-testid="desk-deck"] > [data-panel="tools"] [data-testid="panel-failed"]'),
        }));
        if (!shut) out3.push('Bring it back left the window open');
        if (back.layout !== 'sequence') out3.push(`the desk moved to ${back.layout}`);
        if (!back.inDeck) out3.push('Tools is not in Sequence\'s deck');
        else if (back.away || back.failed || back.knobs === 0) out3.push(`Tools is in the deck as ${back.away ? 'an away card' : back.failed ? 'its failed card' : 'an empty frame'}`);
      }
    }
    check('on a tab with no place for a popped panel the window stays and nothing claims it, and Bring it back docks it in that tab\'s deck',
      out3.length === 0, out3.length ? out3.slice(0, 4).join(' | ') : 'Tools from its window into Sequence\'s deck');

    /*
      8g-3, its other half: a popped panel that throws draws its guard's
      card in its own window, and that card's Close used to close the panel
      on the desk and leave the window up, holding a dead card no desk owned
      (f231d0f gave the popped guard `onClosePopped`). The fault is armed by
      the guards' own debug hook (components/PanelGuard.tsx,
      `chromaglassPanelFault`), by the panel's name, which only the popped
      Cues carries here.
    */
    const outF = [];
    let faultWin = null;
    for (const p of ctx.pages()) if (p !== pg && !p.isClosed() && await p.locator('[data-panel="cues"][data-popped="true"]').count()) faultWin = p;
    if (!faultWin) faultWin = await popOut(pg, 'cues');
    if (!faultWin) outF.push('the set list did not open in its own window');
    else {
      await pg.evaluate(() => window.chromaglassPanelFault?.('Cues'));
      const card = await until(faultWin, async () => (await faultWin.getByTestId('panel-close').count()) > 0);
      if (!card) outF.push('no failed card with Close in the window');
      else {
        await faultWin.getByTestId('panel-close').first().click();
        if (!(await until(pg, async () => faultWin.isClosed()))) outF.push('Close on the failed card left the window up');
        if (await pg.getByTestId('panel-cues-away').count()) outF.push('an away card is left on the desk');
        if (!(await pg.locator('[data-desk="v2"]').count())) outF.push('the desk went with it');
      }
      await pg.evaluate(() => window.chromaglassPanelFault?.(null));
    }
    check('Close on the failed card of a popped panel that throws closes its window and leaves no away card',
      outF.length === 0, outF.length ? outF.join(' | ') : 'Cues faulted in its window, closed with it');

    const out4 = [];
    // The fault line closed the set list on Sequence; Perform still has it.
    await pg.keyboard.press('Control+1');
    await until(pg, async () => (await layoutOf(pg)) === 'perform');
    const phoneWin = await popOut(pg, 'cues');
    if (!phoneWin) out4.push('the set list did not open in its own window');
    else {
      await pg.evaluate(() => {
        const u = new URL(location.href);
        u.searchParams.set('phone', '1');
        history.replaceState(history.state, '', u);
        window.dispatchEvent(new Event('resize'));
      });
      const gone = await until(pg, async () => (await pg.locator('[data-desk="v2"]').count()) === 0, 4000);
      const shut = gone && await until(pg, async () => phoneWin.isClosed(), 3000);
      if (!gone) out4.push('the phone layout did not take the page');
      else if (!shut) out4.push('the window stayed up with the desk gone');
    }
    check('the desk going (the phone layout taking the page) closes the panel windows it opened',
      out4.length === 0, out4.length ? out4.join(' | ') : 'closed');
    await ctx.close();
  }
}
