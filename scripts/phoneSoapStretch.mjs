/**
 * The soap film's Film Stretch on the phone (`npm run phone`, portrait; PLAN
 * 53-20e): the Sound sheet's slider for how far the film's skin gives under
 * its own weight (components/phone/PhoneSoapStretch.tsx).
 *
 * It is there only while a film is up, since it moves nothing without one, so
 * the sheet is read on a look with no film first and on Soap Film after. Both
 * reads ask that the sheet itself is open: a closed sheet would read as
 * "hidden" too. On Soap Film it must open at 0 (no look saves a stretch, so
 * each film is the one it was before the dial), and its two ends are read
 * from the app's own setting rather than from the number beside the slider,
 * because a slider that moves its label and not the plate is the fault worth
 * catching. The end is the registry's, not a copy (see phoneMagnet.mjs).
 * The film is then turned down to a faint one, 0.2, which the plate still
 * runs and draws: the slider first asked for half a film or more, and hid
 * itself from this one while the desk still showed it.
 *
 * Called with the sheets closed and Roy on; leaves them so.
 */
import { PIN_RANGE } from '../src/lib/deskPins.ts';

const TOP = PIN_RANGE.get('soapFilmElastic').max;

async function onSoundSheet(page, tap, visible, read) {
  await tap(page, 'phone-open-sound');
  await page.waitForTimeout(250);
  const open = await visible(page, 'phone-sheet-sound');
  const shown = (await page.getByTestId('phone-soap-film-stretch').count()) > 0;
  const got = open && shown && read ? await read() : null;
  await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });
  await page.waitForTimeout(250);
  return { open, shown, got };
}

async function pick(page, tap, look) {
  await tap(page, 'phone-open-looks');
  await tap(page, `phone-look-${look}`);
  await page.waitForTimeout(3500);
}

export async function soapStretchLines(page, tap, visible, check) {
  const setting = () => page.evaluate(() => window.chromaglassDebug?.().settings?.soapFilmElastic ?? null);
  const without = await onSoundSheet(page, tap, visible);
  await pick(page, tap, 'soap-film');
  const film = await onSoundSheet(page, tap, visible, async () => {
    const at = await setting();
    const input = page.getByTestId('phone-soap-film-stretch').locator('input');
    await input.scrollIntoViewIfNeeded();
    const height = (await page.getByTestId('phone-soap-film-stretch').boundingBox())?.height ?? 0;
    await input.focus();
    const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(200); return setting(); };
    return { at, height, up: await press('End'), back: await press('Home') };
  });
  await page.evaluate(() => window.chromaglassSettings?.({ soapFilm: 0.2 }));
  await page.waitForTimeout(400);
  const level = await page.evaluate(() => window.chromaglassDebug?.().settings?.soapFilm ?? null);
  const faint = await onSoundSheet(page, tap, visible);
  const g = film.got;
  check('Film Stretch stays on the Sound sheet with a faint soap film (Soap Film at 0.2)', level === 0.2 && faint.open && faint.shown,
    !faint.open ? 'the Sound sheet did not open' : `Soap Film at ${level}, the slider ${faint.shown ? 'shown' : 'hidden'}`);
  check(`Film Stretch is on the Sound sheet with a soap film up and not without one, opens at 0, and moves the app's setting to ${TOP} and back to 0`,
    without.open && !without.shown && film.open && film.shown && g?.at === 0 && g.up === TOP && g.back === 0,
    !without.open || !film.open ? 'the Sound sheet did not open'
      : `on Roy ${without.shown ? 'shown' : 'hidden'}; on Soap Film ${g ? `at ${g.at}, then ${g.up} and ${g.back}, ${Math.round(g.height)} px tall` : 'missing'}`);
  await pick(page, tap, 'roy');
}
