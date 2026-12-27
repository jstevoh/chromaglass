/**
 * Rock Depth on the phone (`npm run phone`, portrait; PLAN 57-30f): the Motion
 * sheet's slider for how loosely the top glass sits
 * (components/phone/PhoneRockStyle.tsx). It opens where the look has it, a
 * thumb can hold it (44 px), and its two ends are read from the app's own
 * setting rather than from the number beside it, because a slider that moves
 * its label and not the plate is the fault worth catching. The end is the
 * registry's, not a copy (see phoneMagnet.mjs).
 *
 * Called with the sheets closed; leaves them so, and the look's own depth back.
 */
import { PIN_RANGE } from '../src/lib/deskPins.ts';

const TOP = PIN_RANGE.get('rockDepth').max;

export async function rockDepthLines(page, tap, visible, check) {
  const setting = () => page.evaluate(() => window.chromaglassDebug?.().settings?.rockDepth ?? null);
  const was = await setting();
  await tap(page, 'phone-open-play');
  await page.waitForTimeout(250);
  const open = await visible(page, 'phone-sheet-play');
  const slider = page.getByTestId('phone-rock-depth');
  let got = null;
  if (open && (await slider.count()) > 0) {
    const input = slider.locator('input');
    await input.scrollIntoViewIfNeeded();
    const height = (await slider.boundingBox())?.height ?? 0, shows = Number(await input.inputValue());
    await input.focus();
    const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(200); return setting(); };
    got = { height, shows, up: await press('End'), down: await press('Home') };
  }
  await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });
  await page.waitForTimeout(250);
  await page.evaluate((v) => window.chromaglassSettings?.({ rockDepth: v ?? 0 }), was);
  check(`Rock Depth is on the Motion sheet at the look's own depth, tall enough for a thumb, and moves the app's setting to ${TOP} and to 0`,
    got !== null && was !== null && Math.abs(got.shows - was) < 0.006 && got.height >= 44 && got.up === TOP && got.down === 0,
    !open ? 'the Motion sheet did not open' : got ? `the look at ${was}, the slider at ${got.shows}, then ${got.up} and ${got.down}, ${Math.round(got.height)} px tall` : 'no slider');
}
