/**
 * The desk's own ways to what `npm run qa`'s opening steps ask for (PLAN 19ak-25).
 *
 * Those steps were written against the floating overlay: its Band button, its
 * preset title menu and its toolbar. The overlay went at every width with 49b
 * (#962, 2026-11-26; its code deleted in 49c-2), and the
 * first of the steps, the Band, waited sixty seconds for a button no longer
 * drawn, so every deploy after it ran five of the suite's checks and stopped.
 * These are the same questions asked of the places the desk keeps the same
 * things. In a module of their own because qa.mjs is held at its size ceiling
 * (`npm run sizes`).
 */

/**
 * Choose a sound source the desk's way: the Settings sheet, its Sound section,
 * the source's button (SoundPanel.tsx, sound-source-<id>), then the sheet shut
 * again. Returns whether that source's button reads as chosen: the state
 * itself, not its colour (PLAN 35a).
 *
 * Read as a radio's aria-checked. QA-33b-5 (#1176, 2026-12-01) made every
 * pick-one row a radiogroup, the sources among them (role="radio",
 * aria-checked, and no aria-pressed at all), and this went on reading
 * aria-pressed, which is null on every source: the weekly report of
 * 2026-12-05 read "volume 35.8 before, Silent not lit, volume null after",
 * the band stopped and the button lit on the screen, the line red. The
 * attribute the row now carries is the one read, and a button carrying
 * neither reads as not chosen, so a row that loses its state still fails.
 */
export async function chooseSourceOn(page, clickOn, settle, id) {
  await clickOn('open-all-settings');
  await settle(800);
  await clickOn('settings-nav-audio-input');
  await settle(400);
  await clickOn(`sound-source-${id}`);
  await settle(300);
  const lit = (await page.getByTestId(`sound-source-${id}`).first().getAttribute('aria-checked')) === 'true';
  await page.keyboard.press('Escape');
  await settle(500);
  return lit;
}

/**
 * The looks: every one of them can be found, a look can be saved, and one
 * picked reaches the plate. The overlay's preset title menu held all three in
 * one list; on the desk they are the Looks grid (every look, a picture each),
 * the File menu, and the cue list beside the plate with Go. None of the three
 * lines may pass on a click alone.
 */
export async function presetChecks({ page, clickOn, settle, check, firstVisible }) {
  // The Looks grid's opener is the first row of the look-name menu in the
  // desk's header (55-27, one look menu), not a header button of its own: the
  // row is drawn only while that menu is open, so the menu is opened first.
  await clickOn('doc-menu-button');
  await settle();
  await clickOn('looks-grid-open');
  await settle();
  const entries = await page.locator('[data-testid="looks-grid"] [data-testid^="looks-grid-"]:not([data-testid="looks-grid-close"])').count();
  check('the Looks grid opens with every look in it',
    (await page.getByTestId('looks-grid').count()) === 1 && entries > 10, `${entries} looks`);
  // Loading: a card in the grid sends its look (LooksGrid onSelectLook), so
  // one is picked and the plate's name read back.
  let loaded = '';
  if (await page.getByTestId('looks-grid-spiral-galaxy').count()) {
    await clickOn('looks-grid-spiral-galaxy');
    await settle(2500);
    loaded = await firstVisible('plate-name').innerText().catch(() => '');
  }
  await page.keyboard.press('Escape');
  await settle(400);
  if (await page.getByTestId('looks-grid').count()) await clickOn('looks-grid-close');

  // Saving must still be reachable now that the settings panel's copy of the
  // presets is gone.
  await clickOn('doc-menu-button');
  await settle(400);
  const menuIds = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="doc-menu"] [data-testid]')].map(e => e.dataset.testid));
  check('the File menu can still save a look, and the grid loads one',
    menuIds.includes('doc-save') && /galaxy/i.test(loaded),
    `${menuIds.join(', ') || 'no menu'}; Galaxy from the grid → ${loaded.replace(/\s+/g, ' ').trim() || '(no name over the plate)'}`);
  await page.keyboard.press('Escape');
  await settle(400);

  // Apply one and make sure the app survives having its whole look replaced.
  // A look in the cue list is only *cued* by a click: it reaches the plate on
  // Go, over a crossfade. That is right for a desk and a trap for a script, so
  // this drives it the way a projectionist does (the fade at a cut, then Go)
  // and reads the plate's own name back: before the overlay's version of this
  // line read the title, a preset that never reached the glass passed.
  if (await page.getByTestId('cue-crowd-plate').count()) {
    await clickOn('cue-crowd-plate');
    await settle(600);
    if (await page.getByTestId('fade-segmented-0').count()) await clickOn('fade-segmented-0');
    await clickOn('go-button');
    await settle(2500);
    const nowOn = await firstVisible('plate-name').innerText().catch(() => '');
    check('a preset reaches the plate', /crowd plate/i.test(nowOn),
      `cued, then Go → ${nowOn.replace(/\s+/g, ' ').trim() || '(no name over the plate)'}`);
  } else {
    check('a preset reaches the plate', false, 'Crowd Plate not in the cue list');
  }
}

/**
 * Pin a setting to Rides the hand's way and read back that it says so (55-26).
 *
 * The two chips per slider (P and D) became one pin button per setting, which
 * opens a small menu (Rides, Recipe) whose items are checkboxes. This walks it
 * as a hand does: the pin, then Rides. Choosing closes the menu, so "says so"
 * is read twice, from what is left on the row (the pin's own name, "Pinned to
 * Rides") and from the menu opened again (Rides checked). Escape then closes
 * the menu, and the caller's own Escape closes the panel: the menu takes the
 * first one for itself. Here rather than in qa.mjs, which is held at its size
 * ceiling (`npm run sizes`). Returns { offered, named, checked } for the line.
 */
// The patch bay's step, moved here from qa.mjs (which may not grow) when a
// patch row's Control list began holding one option until it is reached.
export async function patchBayChecks({ page, clickOn, settle, check, firstVisible }) {
  // The patch bay has a section of its own now, after the sources it reads,
  // so adding a room patch is one more row on the rail — and back again to
  // switch the camera off, because a control in a hidden section cannot be
  // clicked.
  await clickOn('settings-nav-patches');
  await settle(500);
  const mapAdd = firstVisible('scene-map-add');
  if (await mapAdd.count()) {
    // Counted rather than assumed: a preset can arrive with mappings of its
    // own, and Crowd Plate — applied earlier in this run — ships with three.
    // Counted by test id, not by the label. The label used to say "Room
    // feature" and a patch now names its own source, so the label changed and
    // this counted zero of zero — a check that passes nothing and fails loudly,
    // which is the good version of that mistake.
    const before = await page.locator('[data-testid^="patch-feature-"]').count();
    await clickOn(mapAdd);
    await settle(700);
    const rows = await page.locator('[data-testid^="patch-feature-"]').count();
    check('a room mapping can be added and targeted', rows === before + 1, `${before} → ${rows}`);
    if (rows) {
      await page.locator('[data-testid^="patch-feature-"]').first().selectOption('crowd');
      // A Control list holds only its own option until someone reaches it
      // (settings/ControlSelect.tsx), as a person does by clicking it or by
      // tabbing to it, so the check reaches it the same way first.
      await page.locator('select[aria-label="Control"]').first().focus();
      await page.locator('select[aria-label="Control"]').first().selectOption('dyeBudget');
      await settle(600);
      check('and choosing a feature and a control does not throw', true);
    }
  }
}

export async function pinToRides(page, clickOn, settle, key) {
  const pin = page.getByTestId(`pin-menu-${key}`);
  const chip = page.getByTestId(`pin-perform-${key}`);
  await clickOn(pin);
  await settle(300);
  const offered = await chip.count() > 0 && await chip.isVisible();
  if (offered) await clickOn(chip);
  await settle(400);
  const named = await pin.getAttribute('aria-label');
  await clickOn(pin);
  await settle(300);
  const checked = await chip.count() ? await chip.getAttribute('aria-checked') : null;
  await page.keyboard.press('Escape');
  await settle(300);
  return { offered, named, checked };
}

/** Unpin it again: open the pin's menu and take Rides off. */
export async function unpinRides(clickOn, settle, key) {
  await clickOn(`pin-menu-${key}`);
  await settle(300);
  await clickOn(`pin-perform-${key}`);
  await settle(400);
}

/** The settings riding on the Perform desk's Rides strip, by test id (not its picker). */
export function ridesShown(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="rides"] [data-testid^="ride-"]')]
      .map(e => e.dataset.testid).filter(t => t.startsWith('ride-') && !t.startsWith('ride-pick')));
}
