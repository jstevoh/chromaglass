/**
 * Perform's bottles in the phone's More › Tabs sheet (`npm run phone`; here
 * rather than in phone.mjs, which is over its size budget and may not grow).
 *
 * Until 8-tabs-b the sheet drew each desk-own panel as a button that opened
 * its own phone sheet: Perform's bottles were `phone-tab-open-bottles`, which
 * opened the Dye sheet, and phone.mjs checked exactly that. 8-tabs-b draws the
 * panels in place, as the desk draws them, so the button is gone and the old
 * line went red on a feature that worked. The line is moved to what the
 * feature now is, not loosened: the in-place body inside the bottles panel, no
 * open button left behind, at least two bottles drawn as radios, every one a
 * finger-sized target (the 44 px floor; the body draws them 48 px tall), and a
 * tap on a bottle that is not picked picks it. A body that drew but ignored
 * the finger would pass the first four and fail the last, which is the one
 * that says the panel is usable from the phone at all. And the bottle that
 * was picked before must let go: these are radios, one liquid at a time, so a
 * body that marked a second bottle without unmarking the first is wrong.
 */

/** Read the bottles body on the current tab, tap an unpicked bottle, and say whether it took. */
export async function tabBottlesRead(page, tap) {
  const panel = page.locator('[data-testid="phone-tab-panel-bottles"]');
  const body = await panel.locator('[data-testid="phone-tab-bottles"]').count();
  const button = await panel.locator('[data-testid="phone-tab-open-bottles"]').count();
  const radios = panel.locator('[data-testid^="phone-tab-bottle-"][role="radio"]');
  const count = await radios.count();
  const shortest = count ? Math.min(...(await radios.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height)))) : 0;
  const before = await panel.locator('[data-testid^="phone-tab-bottle-"][aria-checked="true"]').getAttribute('data-testid').catch(() => null);
  const unpicked = panel.locator('[data-testid^="phone-tab-bottle-"][aria-checked="false"]').first();
  const id = (await unpicked.count()) ? await unpicked.getAttribute('data-testid') : null;
  if (id) await tap(page, id);
  await page.waitForTimeout(300);
  const picked = id ? (await page.locator(`[data-testid="${id}"]`).getAttribute('aria-checked')) === 'true' : false;
  const checked = await panel.locator('[data-testid^="phone-tab-bottle-"][aria-checked="true"]').count();
  const ok = body === 1 && button === 0 && count >= 2 && shortest >= 44 && picked && !!before && checked === 1;
  return { ok, detail: `bottles body ${body}, button ${button}, ${count} bottles, shortest ${shortest.toFixed(0)} px, ${before ?? 'none'} → ${id ?? 'none'} picked ${picked}, ${checked} checked after` };
}
