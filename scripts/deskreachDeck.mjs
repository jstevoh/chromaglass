/**
 * The deck's names, its last panel and its "+ Panel here", and the desk's
 * first-visit hint and No sound chip (`npm run deskreach`): the lines the UI
 * red team's 55-39, 55-43 and 55-4 shipped without (docs/plan/55-ui-red-team.md).
 * Beside deskreach.mjs rather than in it so the harness's own file keeps to
 * its five owed lines and their long reasons; it is called once from there,
 * with the harness's `open` (a fresh context at w×h, settled on the desk) and
 * `check`.
 *
 * Each line is asked of the thing a person meets, measured the way the
 * harness's other lines are: a box wholly on the screen and what is drawn at
 * its middle (so a control painted over, or folded to nothing, cannot pass),
 * not a count of elements in the DOM.
 */

/** Wholly inside `b` (a rect, or the window when left out), a pixel of slack. */
const WHOLE = `(r, b) => { b = b ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  return r.width > 0 && r.height > 0 && r.left >= b.left - 1 && r.top >= b.top - 1 && r.right <= b.right + 1 && r.bottom <= b.bottom + 1; }`;

/** What is drawn at the middle of `el` is `el` or inside it. */
const DRAWN = `(el) => { const q = el.getBoundingClientRect();
  const at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
  return !!at && (el === at || el.contains(at)); }`;

export async function deckLines(open, check) {
  /*
    The deck's names (55-39). On Perform at 1280×800 the deck holds nine
    panels and shows about three; the reported fault was a panel nobody could
    find because it began off the screen. The fix is a row of the deck's
    names, one click from any panel, so the pass mark (PLAN 55-39) is that
    every name is in view: each wholly inside the row's own box (the row
    scrolls sideways, so a name past its edge is not in view even when it is
    inside the window) and inside the window, and drawn at its middle. Then a
    click on the name of a panel that is not wholly in the deck's view (the
    last one, Film, on main) must bring it wholly into that view: a name that
    scrolls nowhere would pass the first half alone.
  */
  {
    const { ctx, page } = await open(1280, 800);
    const names = await page.evaluate(({ WHOLE, DRAWN }) => {
      const whole = eval(WHOLE), drawn = eval(DRAWN);
      const row = document.querySelector('[data-testid="deck-names"]');
      const deck = document.querySelector('[data-testid="desk-deck"]');
      if (!row || !deck) return null;
      deck.scrollLeft = 0;
      const rb = row.getBoundingClientRect(), db = deck.getBoundingClientRect();
      const navs = [...row.querySelectorAll('[data-testid^="deck-nav-"]')];
      const out = navs.filter((b) => !(whole(b.getBoundingClientRect(), rb) && whole(b.getBoundingClientRect()) && drawn(b)))
        .map((b) => b.dataset.testid.slice('deck-nav-'.length));
      const panels = [...deck.querySelectorAll('[data-panel]')].map((p) => p.getAttribute('data-panel'));
      const hidden = panels.filter((id) => !whole(deck.querySelector(`[data-panel="${id}"]`).getBoundingClientRect(), db));
      // Matched by id, not by count: a row naming the wrong panels, or one
      // name twice and another never, would match a count.
      const navIds = navs.map((b) => b.dataset.testid.slice('deck-nav-'.length)).sort();
      const sorted = [...panels].sort();
      const unnamed = sorted.filter((id) => !navIds.includes(id));
      const stray = navIds.filter((id) => !sorted.includes(id));
      const same = navIds.length === sorted.length && navIds.every((id, i) => id === sorted[i]);
      return { navs: navs.length, panels: panels.length, out, hidden, same, unnamed, stray };
    }, { WHOLE, DRAWN });
    check('Perform\'s deck has its row of names, one for each panel and each panel named once (what 55-39 measures is there)',
      !!names && names.navs > 0 && names.same,
      !names ? 'no deck-names row or no deck'
        : `${names.navs} names for ${names.panels} panels${names.unnamed.length ? `; no name: ${names.unnamed.join(', ')}` : ''}${names.stray.length ? `; names with no panel or twice: ${names.stray.join(', ')}` : ''}`);
    if (names && names.navs > 0) {
      check('at 1280×800 on Perform every deck panel\'s name is wholly in view in the deck\'s row of names and drawn there (55-39)',
        names.out.length === 0, names.out.length ? `out of view: ${names.out.join(', ')}` : `${names.navs} names in view`);
      const far = names.hidden.at(-1);
      let brought = null;
      if (far) {
        await page.getByTestId(`deck-nav-${far}`).click();
        // The deck scrolls smoothly, and once it starts to scroll its own
        // width changes (the names row and the scrollbar), so the fix for
        // this line measures again after the scroll ends and scrolls once
        // more: up to about 1.2 s in all. Wait for the panel to be whole for
        // up to 3 s rather than a fixed 1.2 s, then read it either way: the
        // bar below is the same, only the wait no longer races the settle.
        await page.waitForFunction(({ WHOLE, far }) => {
          const whole = eval(WHOLE);
          const deck = document.querySelector('[data-testid="desk-deck"]');
          const r = deck?.querySelector(`[data-panel="${far}"]`)?.getBoundingClientRect();
          return !!r && whole(r, deck.getBoundingClientRect()) && whole(r);
        }, { WHOLE, far }, { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(300); // and still whole once it has settled
        brought = await page.evaluate(({ WHOLE, far }) => {
          const whole = eval(WHOLE);
          const deck = document.querySelector('[data-testid="desk-deck"]');
          const r = deck.querySelector(`[data-panel="${far}"]`).getBoundingClientRect(), d = deck.getBoundingClientRect();
          return { ok: whole(r, d) && whole(r), left: Math.round(r.left), right: Math.round(r.right), dl: Math.round(d.left), dr: Math.round(d.right) };
        }, { WHOLE, far });
      }
      check('at 1280×800 on Perform a click on the name of a panel off the deck\'s view brings that panel wholly into it (55-39)',
        !!far && brought.ok,
        !far ? 'every panel already wholly in view, nothing to bring' : `${far} at x ${brought.left} to ${brought.right}, the deck's view ${brought.dl} to ${brought.dr}`);
    }
    await ctx.close();
  }

  /*
    "+ Panel here" (55-43). Before it, an empty dashed box sat at the end of
    every deck for good, read as a broken panel. Now it is the tab editor's:
    not drawn while playing, drawn while the tabs' pencil is open, and a
    click on it opens the panel list. Asked at 1440×900 on Perform. The click
    goes through the pointer (not a script's click), since the editor closes
    on any press outside it and the press on "+ Panel here" is the one it
    lets land.
  */
  {
    const { ctx, page } = await open(1440, 900);
    // Drawn, not counted: a "+ Panel here" kept in the DOM but hidden while
    // playing is not on the deck, and one in the DOM but painted over while
    // editing is not there to press. The panel list is read before the press
    // too, so a list that was open all along cannot pass as opened by it.
    const seen = () => page.evaluate(({ DRAWN }) => {
      const drawn = eval(DRAWN);
      // It sits at the deck's end, past the window at 1440: brought into
      // view first (a person scrolls the deck to it), the same both times.
      const add = [...document.querySelectorAll('[data-testid="deck-add"]')]
        .filter((e) => { e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && drawn(e); }).length;
      const list = [...document.querySelectorAll('[data-testid="panel-browser"]')]
        .some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
      return { add, list };
    }, { DRAWN });
    const playing = await seen();
    await page.getByTestId('tabs-edit').click();
    await page.waitForTimeout(400);
    const editing = await seen();
    let browser = false;
    if (editing.add) {
      await page.getByTestId('deck-add').first().click();
      await page.waitForTimeout(500);
      browser = (await seen()).list;
    }
    check('"+ Panel here" is not on the deck while playing, is there once the tabs\' pencil is open, and opens the panel list, shut until then (55-43)',
      playing.add === 0 && !playing.list && editing.add > 0 && !editing.list && browser,
      `playing: ${playing.add} drawn, list ${playing.list ? 'open' : 'shut'}; editing: ${editing.add} drawn, list ${editing.list ? 'open' : 'shut'}${editing.add ? `; pressed: ${browser ? 'the panel list opened' : 'no panel list'}` : ''}`);
    await ctx.close();
  }

  /*
    The deck's last panel takes the room left over (55-43), up to twice its
    own width: the room that "+ Panel here" used to fill with nothing. Asked
    of the two decks with room to spare at 1440×900: Sequence's (Score,
    Sequences; Sequences 400 wide on its own, so 400 to 800) and Setup's
    with Live Show docked last (340, so 340 to 680), laid out as stored tabs
    before the page loads. The widths are deskLayout.ts's deckWidth, written
    here because that file cannot be imported by node as it stands
    (extensionless imports). It grows, and it fills: either it reached twice
    its width, or its right edge meets the deck's last pixel of content. A
    panel that grew by a pixel and stopped would pass "grows" alone.
  */
  const tabs = (setupDeck) => JSON.stringify({ v: 1, tabs: [
    { id: 'perform', name: 'Perform' }, { id: 'sequence', name: 'Sequence' },
    { id: 'setup', name: 'Setup', layout: { left: ['midi', 'audio-input'], right: ['projectors', 'mapping'], deck: setupDeck, floating: [], collapsed: [], deckCollapsed: false, plateMode: 'live' } }] });
  for (const [tab, id, w, deck] of [['sequence', 'sequences', 400, null], ['setup', 'live', 340, ['simulation', 'phone', 'live']]]) {
    const { ctx, page } = await open(1440, 900);
    if (deck) {
      await page.evaluate((v) => localStorage.setItem('chromaglass-desk-tabs', v), tabs(deck));
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('[data-desk]', { timeout: 60_000 }).catch(() => {});
    }
    await page.getByTestId(`mode-segmented-${tab}`).click().catch(() => {});
    await page.waitForTimeout(2500);
    const g = await page.evaluate((id) => {
      const deck = document.querySelector('[data-testid="desk-deck"]');
      const p = deck?.querySelector(`[data-panel="${id}"]`);
      if (!p) return null;
      const last = [...deck.querySelectorAll('[data-panel]')].at(-1) === p;
      const r = p.getBoundingClientRect(), d = deck.getBoundingClientRect();
      const end = d.right - parseFloat(getComputedStyle(deck).paddingRight) - (deck.scrollWidth - deck.clientWidth - deck.scrollLeft);
      return { last, width: Math.round(r.width), right: Math.round(r.right), end: Math.round(end) };
    }, id);
    check(`at 1440×900 on ${tab === 'sequence' ? 'Sequence' : 'Setup with Live Show docked last'}, the deck's last panel ${id} grows past its ${w} px to fill the room, up to ${2 * w} px (55-43)`,
      !!g && g.last && g.width > w && g.width <= 2 * w + 1 && (g.width >= 2 * w - 1 || Math.abs(g.right - g.end) <= 2),
      !g ? `no ${id} panel on the deck` : `${g.last ? 'last' : 'not last'}, ${g.width} px wide, right edge at ${g.right} of the deck's ${g.end}`);
    await ctx.close();
  }

  /*
    The desk's first visit (55-4). A first-time player met a dark plate with
    nothing on it to say what it does. Now the desk lays three lines over its
    preview on the first visit (DeskPlateHint.tsx): pour, pick a look, send.
    Asked of a fresh browser (the harness opens each page in a new context,
    so localStorage is empty): the three lines are there, inside the preview
    and over it, and let the pointer through (pointer-events none, or the
    first stroke would land on the hint); the first press on the plate takes
    them away for that load. They teach a person's first three starts and no
    more (lib/startHints.ts; the owner saw them at every start, 2026-12-24),
    so the second and third loads draw them again and the fourth does not.
    What is under the preview's middle is read first, so a press that missed
    the plate's canvas says what it landed on.
  */
  {
    const { ctx, page } = await open(1440, 900);
    const hint = await page.evaluate(({ WHOLE }) => {
      const whole = eval(WHOLE);
      const el = document.querySelector('[data-testid="desk-plate-hint"]');
      const pv = document.querySelector('[data-testid="desk-preview"]');
      if (!pv) return { why: 'no desk-preview' };
      const b = pv.getBoundingClientRect();
      const under = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      const at = { x: b.left + b.width / 2, y: b.top + b.height / 2, under: under?.id || under?.tagName || 'nothing',
        noGpu: !!under?.closest('[data-testid="needs-webgpu"]') };
      if (!el) return { why: 'no desk-plate-hint on a first visit', at };
      const lines = [...el.querySelectorAll('div > div')].map((d) => d.textContent.trim());
      const box = [...el.querySelectorAll('div')].at(0)?.getBoundingClientRect();
      return { lines, inside: !!box && whole(box, b) && whole(el.getBoundingClientRect(), b), pe: getComputedStyle(el).pointerEvents, at };
    }, { WHOLE });
    const LINES = ['Drag on the plate to pour', 'Pick a look', 'Space sends it'];
    const shown = !hint.why && LINES.every((t) => hint.lines.includes(t)) && hint.inside && hint.pe === 'none';
    check('on the desk\'s first visit three lines over the preview say pour, pick a look and Space sends it, inside it, letting the pointer through (55-4)',
      shown, hint.why ?? `lines: ${hint.lines.join(' / ') || 'none'}; ${hint.inside ? 'inside' : 'not inside'} the preview; pointer-events ${hint.pe}`);
    let afterPress = null;
    const later = [];
    if (hint.at) {
      if (hint.at.noGpu) {
        // Without WebGPU (CI's Linux Chromium) the "needs WebGPU" screen lies
        // over the plate and takes the press, as it would a visitor's; nobody
        // can pour there. The hint listens for a pointerdown whose target is
        // the plate's canvas, so here the press goes to that canvas itself,
        // and the detail says so: what is measured is the hint's own
        // listener, not that a stroke reaches the plate. With WebGPU the real
        // mouse below presses wherever the preview's middle is, and anything
        // over the plate there leaves the hint up and this line red.
        await page.dispatchEvent('#liquid-canvas', 'pointerdown', { pointerType: 'mouse', button: 0, isPrimary: true, clientX: hint.at.x, clientY: hint.at.y });
      } else {
        await page.mouse.move(hint.at.x, hint.at.y);
        await page.mouse.down();
        await page.mouse.move(hint.at.x + 30, hint.at.y + 10, { steps: 4 });
        await page.mouse.up();
      }
      await page.waitForTimeout(400);
      afterPress = await page.getByTestId('desk-plate-hint').count();
      for (let start = 2; start <= 4; start++) {
        await page.reload({ waitUntil: 'load' });
        await page.waitForSelector('[data-desk]', { timeout: 60_000 }).catch(() => {});
        await page.waitForTimeout(2500);
        later.push(await page.getByTestId('desk-plate-hint').count());
      }
    }
    check('the first press on the plate takes the lines away, the second and third starts draw them again and the fourth does not (55-4)',
      shown && afterPress === 0 && JSON.stringify(later) === '[1,1,0]',
      !hint.at ? hint.why : `${hint.at.noGpu ? 'no WebGPU here, the needs-WebGPU screen over the plate: pointerdown sent to #liquid-canvas' : `pressed on ${hint.at.under}`}; after the press ${afterPress} drawn; drawn on starts 2, 3 and 4: ${later.join(', ')}`);

    /*
      The No sound chip (55-4). A player whose music did nothing to the plate
      could not tell the desk was hearing nothing: the header's sound dot was
      a grey dot among grey dots. With the source Silent (a fresh browser's),
      the unfolded header says so in words, and a click on it opens Sound's
      source. Read as text drawn at its middle, so a chip under another
      control cannot pass.
    */
    const chip = await page.evaluate(({ DRAWN }) => {
      const drawn = eval(DRAWN);
      const el = document.querySelector('[data-testid="dot-sound"] [data-testid="no-sound-chip"]');
      return el ? { text: el.textContent.trim(), drawn: drawn(el) } : null;
    }, { DRAWN });
    let opens = false;
    if (chip) {
      await page.getByTestId('dot-sound').click();
      await page.waitForTimeout(800);
      opens = await page.locator('[data-section="audio-input"], [data-testid="audio-input"]').first().isVisible().catch(() => false);
    }
    check('with the source Silent, the unfolded desk header says "No sound · pick a source", and a click on it opens Sound\'s source (55-4)',
      !!chip && chip.text === 'No sound · pick a source' && chip.drawn && opens,
      !chip ? 'no No sound chip in the header\'s sound dot' : `"${chip.text}", ${chip.drawn ? 'drawn' : 'painted over'}; pressed: ${opens ? 'Sound\'s source opened' : 'nothing opened'}`);
    await ctx.close();
  }
}
