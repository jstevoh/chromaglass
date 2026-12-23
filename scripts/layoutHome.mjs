/*
  The layout lines owed by 55-44 (docs/plan/needs/55-44-new-tab-desklayout-check.md):
  the edit mode's Perform home ghosts drawn, clicked and dropped on, in a real
  browser. Run from `dockWindowLines` (scripts/layoutDock.mjs), so from
  `npm run layout`, with its browser, address and check function; a module
  of its own because `layout.mjs` is at the size ceiling for a file and
  `layoutDock.mjs` is close to the 40 KB warning.

  What 55-44 promised, and so what is asked:

  - In the tab editor (the edit mode), a panel away from where it sits on
    Perform shows a ghost at its Perform place, and a click on that ghost
    docks it there *without closing the editor*. The editor closes on a
    pointer outside it; the ghost is outside it, so the click-to-snap line
    is exactly the line that fails if TabStrip's outside-click test stops
    skipping `[data-home-ghost]`.
  - Dragging a panel by its grip shows its ghost, and a drop on the ghost or
    within HOME_GHOST_SNAP_PX (16 px) of it docks the panel at Perform's
    slot and order. The drop is aimed 10 px *outside* the ghost's edge, onto
    the plate, so without the snap the same drop would float the panel (the
    plate is no drop zone): the line cannot pass by an ordinary dock that
    happened to land near home.

  The rules the ghosts come from (which panels are away, which index is
  home) are `npm run desklayout`; this is only whether the desk draws and
  obeys them. The layout is read back from what the desk saved under
  `chromaglass-desk-tabs`, so it is the stored desk, not a picture of it.

  Run red, before it was committed, by deleting the `[data-home-ghost]`
  skip in TabStrip's outside-pointerdown (the editor closes on the ghost
  click) and by setting HOME_GHOST_SNAP_PX to 0 (the near drop floats).
*/

const W = 1600, H = 1000;

/*
  Perform as the desk saved it. `storedForm` (deskTabs.ts) stores no layout
  for a shipped tab that matches the shipped one, and no list at all when
  every tab is shipped, so "nothing stored for Perform" is read as
  `{ shipped: true }`: Perform exactly as it ships, which is the strongest
  thing a snap home can come back to (slot, order and every other panel).
*/
const performLayout = (pg) => pg.evaluate(() => {
  try {
    const t = JSON.parse(localStorage.getItem('chromaglass-desk-tabs') ?? 'null');
    const p = (t?.tabs ?? []).find((x) => x.id === 'perform');
    if (!t || (p && !p.layout)) return { shipped: true };
    return p?.layout ?? null;
  } catch { return null; }
});
const slotOf = (l, id) => (l && !l.shipped ? ['left', 'right', 'deck'].find((s) => (l[s] ?? []).includes(id)) ?? (l.floating?.some((f) => f.id === id) ? 'float' : null) : null);
const where = (l, id) => (l?.shipped ? 'home (Perform as shipped)' : slotOf(l, id) ?? 'nowhere');

/** The middle of a panel's grip, after a hand over its header has drawn it. */
async function gripAt(pg, id) {
  const head = await pg.evaluate((id) => {
    const h = document.querySelector(`[data-panel="${id}"] [data-panel-head]`);
    if (!h) return null;
    h.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const r = h.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, id);
  if (!head) return null;
  await pg.mouse.move(head.x, head.y);
  await pg.waitForTimeout(200);
  return pg.evaluate((id) => {
    const g = document.querySelector(`[data-panel="${id}"] [data-panel-head] [aria-label^="Move "]`);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  }, id);
}

/** Press on a panel's grip and move far enough to count as a drag; the pointer stays down. */
async function grab(pg, id) {
  const g = await gripAt(pg, id);
  if (!g) return false;
  await pg.mouse.move(g.x, g.y);
  await pg.mouse.down();
  await pg.mouse.move(g.x + 12, g.y + 12, { steps: 3 });
  await pg.waitForTimeout(150);
  return true;
}

const rectOf = (pg, sel) => pg.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width && r.height ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
}, sel);

/** Drag the bottles into the deck, the far end of the desk from their Perform home on the right. */
async function bottlesToDeck(pg) {
  if (!(await grab(pg, 'bottles'))) return 'no grip on the bottles';
  const deck = await rectOf(pg, '[data-slot="deck"]');
  if (!deck) { await pg.mouse.up(); return 'no deck to drop on'; }
  await pg.mouse.move(deck.x + 40, deck.y + deck.h / 2, { steps: 8 });
  await pg.waitForTimeout(150);
  await pg.mouse.up();
  await pg.waitForTimeout(500);
  return null;
}

export async function homeGhostLines({ browser, URL, check }) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(60_000);
  await pg.addInitScript(() => {
    try {
      // Only on the first load: a reload must keep what the line saved.
      if (!sessionStorage.getItem('home-seeded')) {
        localStorage.removeItem('chromaglass-desk-tabs');
        localStorage.setItem('chromaglass-desk-mode', 'perform');
        sessionStorage.setItem('home-seeded', '1');
      }
    } catch { /* */ }
  });
  await pg.goto(URL, { waitUntil: 'networkidle' });
  for (let i = 0; i < 20 && !(await pg.getByTestId('desk-preview').count()); i++) await pg.waitForTimeout(300);
  await pg.waitForTimeout(1500);

  // ── Edit mode: click a ghost, the panel goes home, the editor stays ──
  {
    const out = [];
    const err = await bottlesToDeck(pg);
    const away = await performLayout(pg);
    if (err) out.push(err);
    else if (slotOf(away, 'bottles') !== 'deck') out.push(`the bottles did not reach the deck (${where(away, 'bottles')})`);
    const ghostBefore = await pg.getByTestId('home-ghost-bottles').count();
    await pg.getByTestId('tabs-edit').click();
    await pg.waitForTimeout(400);
    const editorUp = await pg.getByTestId('tabs-editor').isVisible().catch(() => false);
    const ghost = await rectOf(pg, '[data-testid="home-ghost-bottles"][data-home-slot="right"]');
    if (ghostBefore) out.push('a ghost was up before the edit mode was');
    if (!editorUp) out.push('the pencil opened no tab editor');
    if (!ghost) out.push('no ghost for the bottles on the right in the edit mode');
    let home = null, editorAfter = false, ghostAfter = -1;
    if (ghost) {
      await pg.mouse.click(ghost.x + ghost.w / 2, ghost.y + ghost.h / 2);
      await pg.waitForTimeout(500);
      home = await performLayout(pg);
      editorAfter = await pg.getByTestId('tabs-editor').isVisible().catch(() => false);
      ghostAfter = await pg.getByTestId('home-ghost-bottles').count();
      if (!home?.shipped) out.push(`after the click Perform is not back as it ships: the bottles are ${where(home, 'bottles')}${home?.right ? ` (right: ${home.right.join(', ')})` : ''}`);
      if (!editorAfter) out.push('the click on the ghost closed the tab editor');
      if (ghostAfter) out.push('the ghost is still up with the bottles home');
    }
    check('in the edit mode a panel away from Perform has a ghost at its Perform place, and a click on it docks it there with the editor still open',
      out.length === 0, out.length ? out.join(' | ') : 'the bottles back home, Perform exactly as it ships, editor open');
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(300);
    if (await pg.getByTestId('tabs-editor').isVisible().catch(() => false)) {
      await pg.mouse.click(W / 2, H / 3);
      await pg.waitForTimeout(300);
    }
  }

  // ── Drag: a drop 10 px outside the ghost still snaps home ───────────
  {
    const out = [];
    // The edit mode's own ghosts must be gone, or the ghost found below could
    // be the editor's and not the drag's.
    if (await pg.getByTestId('tabs-editor').isVisible().catch(() => false)) out.push('the tab editor is still open before the drag');
    const err = await bottlesToDeck(pg);
    if (err) out.push(err);
    else if (slotOf(await performLayout(pg), 'bottles') !== 'deck') out.push('the bottles did not reach the deck');
    if (await pg.getByTestId('home-ghost-bottles').count()) out.push('a ghost is up before the grab');
    let ghost = null, aim = null, plateUnder = false, home = null, far = null;
    if (!out.length && (await grab(pg, 'bottles'))) {
      ghost = await rectOf(pg, '[data-testid="home-ghost-bottles"][data-home-slot="right"]');
      if (!ghost) out.push('no ghost for the bottles while they are dragged');
      else {
        aim = { x: ghost.x - 10, y: ghost.y + ghost.h / 2 };
        await pg.mouse.move(aim.x, aim.y, { steps: 10 });
        await pg.waitForTimeout(200);
        // The point is outside the ghost and on no drop zone: without the
        // snap this drop floats the panel.
        plateUnder = await pg.evaluate(({ x, y }) => !document.elementsFromPoint(x, y)
          .some((h) => h.dataset?.slot || h.dataset?.homeGhost), aim);
        if (!plateUnder) out.push(`the aim (${Math.round(aim.x)}, ${Math.round(aim.y)}) is over a drop zone or the ghost, so it proves nothing`);
      }
      await pg.mouse.up();
      await pg.waitForTimeout(500);
      home = await performLayout(pg);
      if (ghost && !home?.shipped) out.push(`dropped 10 px off the ghost the bottles went ${where(home, 'bottles')}, and Perform is not back as it ships${home?.right ? ` (right: ${home.right.join(', ')})` : ''}`);
      // And the snap has a reach: 40 px off the ghost, well past its 16 px,
      // also on the plate, the bottles must not go home. Without this a snap
      // on any drop near the right column would pass the line above.
      if (ghost && home?.shipped && !(await bottlesToDeck(pg)) && (await grab(pg, 'bottles'))) {
        const g = await rectOf(pg, '[data-testid="home-ghost-bottles"][data-home-slot="right"]');
        const at = g && { x: g.x - 40, y: g.y + g.h / 2 };
        if (at) {
          await pg.mouse.move(at.x, at.y, { steps: 10 });
          await pg.waitForTimeout(200);
          if (!(await pg.evaluate(({ x, y }) => !document.elementsFromPoint(x, y).some((h) => h.dataset?.slot || h.dataset?.homeGhost), at))) out.push('the 40 px aim is over a drop zone, so it proves nothing');
        }
        await pg.mouse.up();
        await pg.waitForTimeout(500);
        far = await performLayout(pg);
        if (!at) out.push('no ghost on the second drag');
        else if (far?.shipped) out.push('dropped 40 px off the ghost the bottles still went home: the snap reaches too far');
      } else if (ghost && home?.shipped) out.push('could not drag the bottles a second time for the 40 px drop');
    } else if (!out.length) out.push('no grip on the bottles in the deck');
    check('a panel dragged by its grip shows its Perform ghost, and dropped 10 px outside it (on the plate) snaps home at Perform\'s slot and order, but not 40 px outside',
      out.length === 0, out.length ? out.join(' | ') : `ghost at ${Math.round(ghost.x)},${Math.round(ghost.y)}, dropped at ${Math.round(aim.x)},${Math.round(aim.y)}; Perform exactly as it ships; 40 px off, the bottles ${where(far, 'bottles')}`);
  }
  await ctx.close();
}
