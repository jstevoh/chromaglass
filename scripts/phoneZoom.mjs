/**
 * The phone's way into the closeup, driven through its own slider
 * (`npm run phone`; here rather than in phone.mjs, which is at its size
 * ceiling).
 *
 * The microscope at the top of the phone was the closeup's on/off, 4x in and
 * the plate out. The owner asked for the Close-up button gone everywhere and
 * the Macro Zoom to be the way in and out (2026-11-14, PLAN QA-32c), so the
 * microscope opens the Macro Zoom's row instead. This taps it, finds the
 * slider, and sets it to where 4x sits along it, then reads the zoom back from
 * the app: the slider writing the zoom is the feature, so the zoom is not set
 * behind its back. Where 4x sits is the registry's (`travelOfKey`): the slider
 * draws Macro Zoom on its curve, 0 to 1 in steps of 0.001, so thirty steps of
 * 0.1 from 1x (the first version of this) reached 1.01x.
 */
/**
 * Since the owner's two scales (2026-12-22, PLAN 58-1) the slider is the zoom
 * inside a scale, 1x to 2x, and the Scale switch above it picks Regular (the
 * whole dish) or Macro (the engine's 8x..16x). 4x is in neither, so the way in
 * is now: tap Macro, then set the slider to 1.25 along its own travel, and the
 * app's zoom must read Macro's 10x (8 x 1.25). Neither tap alone gives 10:
 * Macro without the slider is 8x, the slider without Macro is 1.25x. 1.25 and
 * not the top, so the pinch after this has room to zoom (to 16, 1.6 times).
 * The slider is no longer drawn on the 1x..16x curve (`travelOfKey`, 0 to 1
 * in steps of 0.001): it is the zoom itself, 1 to 2 in steps of 0.05, so it
 * is set to 1.25 as it reads. The curve's 0.250 there was out of the input's
 * range, and Playwright's fill called it malformed (the cloud run, 2026-12-22).
 */
export const PHONE_MACRO_ZOOM = 1.25;

/** Tap the microscope, pick Macro, set the zoom it shows to 1.25, and check the app's zoom went to 10x. */
export async function phoneZoomIn(page, tap, check) {
  await tap(page, 'phone-zoom');
  const input = page.getByTestId('phone-zoom-slider').locator('input');
  const shown = (await input.count()) === 1;
  if (!shown) { check('the microscope opens the Macro Zoom', false, 'no Macro Zoom slider on the phone'); return; }
  await tap(page, 'phone-scale-macro');
  await page.waitForTimeout(200);
  // On the slider's own 0.05 grid: a range input snaps any other value to it,
  // and Playwright's fill calls the snapped value malformed (the Mac's first run).
  await input.fill(PHONE_MACRO_ZOOM.toFixed(2));
  await page.waitForTimeout(300);
  const got = await page.evaluate(() => { const s = window.chromaglassDebug?.().settings; return s ? { zoom: s.macroZoom, scale: s.plateScale } : null; });
  // Focus back off the slider, so the fingers that follow are the plate's.
  await input.evaluate((el) => el.blur());
  const want = 8 * PHONE_MACRO_ZOOM;
  check('the microscope opens the Scale and the zoom, and Macro at 1.25 is the engine\'s 10x', got !== null && got.scale === 'macro' && Math.abs(got.zoom - want) < 0.05,
    `the app's scale ${got?.scale ?? 'none'}, Macro Zoom ${got?.zoom ?? 'none'} (macro at ${want} wanted, the slider set to ${PHONE_MACRO_ZOOM} along it)`);
}
