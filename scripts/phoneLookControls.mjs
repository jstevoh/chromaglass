/**
 * The Looks sheet's own controls on the phone (`npm run phone`, portrait,
 * 390×844): the first look chip in reach as the sheet opens (PLAN 55-3), and
 * the two controls behind the sheet's "Look controls" fold, Ben-Day Dots and
 * Projector Focus.
 *
 * Moved here from phone.mjs, which is at its size ceiling, when 55-3 folded
 * the look's controls (PhoneLookControls.tsx) behind one toggle so the chips
 * come first. The two lines that read those controls had looked for them on
 * the open sheet and went red the day the fold shipped: not because the
 * controls were gone, but because nobody unfolded them. They now tap the
 * toggle first, and check it says it opened, so a toggle that stops opening
 * is its own red rather than "missing".
 *
 * Called with the sheet closed and the dock up, after a look has been picked;
 * leaves the sheet closed, as the lines did in place.
 */
import { soapStretchLines } from './phoneSoapStretch.mjs';
import { rockDepthLines } from './phoneRock.mjs';

// Open the sheet's fold and say whether it opened. The fold starts shut on
// every opening of the sheet (useState(false) in PhoneLookControls), so this
// is asked each time, not once.
async function unfold(page) {
  const toggle = page.getByTestId('phone-look-controls-toggle').first();
  if (!(await toggle.isVisible().catch(() => false))) return false;
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.tap();
    await page.waitForTimeout(250);
  }
  return (await toggle.getAttribute('aria-expanded')) === 'true';
}

export async function lookControlsLines(page, tap, visible, check) {
  const W = page.viewportSize().width, H = page.viewportSize().height;

  /*
    The first look in reach (PLAN 55-3). The reported fault was a Looks sheet
    whose first screen was the look's own controls, so the looks themselves
    began below the fold of a 72 dvh sheet. Measured against the sheet's
    scroller (the overflow-y-auto box inside PhoneSheet), not the sheet's
    root: the root is a full-screen fixed layer, so "inside the sheet" against
    it holds for a chip at y 2000 too. The scroller is read at its top
    (scrollTop 0), as a sheet opens, and the chip must lie wholly inside both
    it and the screen. Look chips are the phone-look-<id> buttons; the
    sheet's other phone-look- ids (its button, the fold, a look's delete and
    export) are not looks and are skipped.
  */
  await tap(page, 'phone-open-looks');
  const first = await page.evaluate(() => {
    const sheet = document.querySelector('[data-testid="phone-sheet-looks"]');
    if (!sheet) return { why: 'the Looks sheet did not open' };
    const scroller = [...sheet.querySelectorAll('*')].find((e) => getComputedStyle(e).overflowY === 'auto');
    if (!scroller) return { why: 'no scroller in the Looks sheet' };
    const notLook = /^phone-look-(button|controls|controls-toggle|delete-.*|export-.*)$/;
    const chip = [...sheet.querySelectorAll('[data-testid^="phone-look-"]')]
      .find((e) => !notLook.test(e.dataset.testid) && e.getBoundingClientRect().height > 0);
    if (!chip) return { why: 'no look chip in the sheet' };
    const s = scroller.getBoundingClientRect(), c = chip.getBoundingClientRect();
    const r = (q) => ({ top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), right: Math.round(q.right) });
    // Inside the boxes is not yet seen: a layer over the sheet would cover
    // it. The chip must be what the screen draws at its middle.
    const top = document.elementFromPoint((c.left + c.right) / 2, (c.top + c.bottom) / 2);
    const drawn = !!top && (top === chip || chip.contains(top));
    return { id: chip.dataset.testid, scrollTop: scroller.scrollTop, s: r(s), c: r(c), drawn,
      over: drawn ? '' : (top?.dataset?.testid ?? top?.tagName ?? 'nothing') };
  });
  const inBox = (c, b) => c.top >= b.top - 1 && c.bottom <= b.bottom + 1 && c.left >= b.left - 1 && c.right <= b.right + 1;
  const inReach = !first.why && first.scrollTop === 0 && inBox(first.c, first.s) && inBox(first.c, { top: 0, left: 0, bottom: H, right: W }) && first.drawn;
  check(`at ${W}×${H} the Looks sheet opens with its first look chip wholly in view and drawn on top, inside the sheet's scroller and the screen, without scrolling (55-3)`,
    inReach,
    first.why ?? `${first.id} at y ${first.c.top} to ${first.c.bottom}, x ${first.c.left} to ${first.c.right}; scroller y ${first.s.top} to ${first.s.bottom} at scrollTop ${first.scrollTop}; screen ${W}×${H}${first.drawn ? '' : `; ${first.over} drawn over its middle`}`);

  /*
    Ben-Day Dots (wgsl/plate.ts benDay), the Roy look's own control, on
    the Looks sheet: not there on a look that does not print, there once
    Roy is picked, at Roy's own value, and it moves the setting from 0 to
    100 % and back without taking itself away at 0. The sheet is open from
    the line above; the fold is opened before each read, so "hidden before
    Roy" means hidden with the fold open, not merely folded away.
  */
  // Read with the sheet open, or a closed sheet would read as "hidden".
  const looksOpen = await visible(page, 'phone-look-roy');
  const foldBefore = await unfold(page);
  const printBefore = await visible(page, 'phone-ben-day');
  await tap(page, 'phone-look-roy');
  await page.waitForTimeout(3500);
  await tap(page, 'phone-open-looks');
  const foldOnRoy = await unfold(page);
  const printShown = await visible(page, 'phone-ben-day');
  const printAt = printShown ? (await page.getByTestId('phone-ben-day').innerText()).match(/(\d+)%/)?.[1] : null;
  let printTop = null, printBottom = null;
  if (printShown) {
    await page.getByTestId('phone-ben-day').locator('input').focus();
    await page.keyboard.press('Home');
    await page.waitForTimeout(200);
    printBottom = (await visible(page, 'phone-ben-day')) ? (await page.getByTestId('phone-ben-day').innerText()).match(/(\d+)%/)?.[1] : 'gone';
    await page.keyboard.press('End');
    await page.waitForTimeout(200);
    printTop = (await page.getByTestId('phone-ben-day').innerText()).match(/(\d+)%/)?.[1];
  }
  check('Ben-Day Dots is on the Looks sheet\'s look controls for Roy and not before it, at Roy\'s value, and goes to 0 % and 100 % without leaving',
    looksOpen && foldBefore && foldOnRoy && printBefore === false && printShown && printAt === '100' && printBottom === '0' && printTop === '100',
    `${!foldBefore || !foldOnRoy ? 'the Look controls toggle did not open; ' : ''}before Roy ${!looksOpen ? 'the Looks sheet did not open' : printBefore ? 'shown' : 'hidden'}; on Roy ${printShown ? `at ${printAt} %, then ${printBottom} % and ${printTop} %` : 'missing'}`);
  await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });

  /*
    Projector Focus (PLAN 18e), the projector's focus ring, in the Looks
    sheet's look controls beside the lamp's: there on every look, at 50 %
    (no look saves one, so each is in focus, as it was before the setting),
    and it reaches 0 % and 100 %. Put back to 50 % after, by the keyboard's
    own steps (ten of 5 %), so the checks below draw the plate in focus as
    they did before this check was here.
  */
  await tap(page, 'phone-open-looks');
  const foldFocus = await unfold(page);
  const focusShown = await visible(page, 'phone-projector-focus');
  const focusRead = async () => (await page.getByTestId('phone-projector-focus').innerText()).match(/(\d+)%/)?.[1] ?? null;
  const focusAt = focusShown ? await focusRead() : null;
  let focusBottom = null, focusTop = null, focusBack = null;
  if (focusShown) {
    await page.getByTestId('phone-projector-focus').locator('input').focus();
    await page.keyboard.press('Home');
    await page.waitForTimeout(200);
    focusBottom = await focusRead();
    await page.keyboard.press('End');
    await page.waitForTimeout(200);
    focusTop = await focusRead();
    for (let k = 0; k < 10; k++) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(200);
    focusBack = await focusRead();
  }
  check('Projector Focus is in the Looks sheet\'s look controls at 50 %, goes to 0 % and 100 %, and back to 50 %',
    foldFocus && focusShown && focusAt === '50' && focusBottom === '0' && focusTop === '100' && focusBack === '50',
    !foldFocus ? 'the Look controls toggle did not open' : focusShown ? `at ${focusAt} %, then ${focusBottom} %, ${focusTop} % and back to ${focusBack} %` : 'missing from the Looks sheet\'s look controls');
  await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });

  // The soap film's stretch, on the Sound sheet, while Roy (no film) is still on.
  await soapStretchLines(page, tap, visible, check);
  await rockDepthLines(page, tap, visible, check);
}
