/**
 * The phone's sheets (`npm run phone`, every phone size): each opens on
 * screen over no more than 90% of it with nothing covered, opens at the stop
 * its kind asks for, moves between its stops from the handle, and closes from
 * a tap above it (PLAN 55-12).
 *
 * The open/fit/close lines moved here from phone.mjs, which is over its size
 * ceiling and may not grow (`npm run sizes`), when 55-12's stop lines were
 * added beside them: they read the same open sheet, so they live in one loop.
 *
 * Why the stop lines. 55-12 gave PhoneSheet (components/phone/PhoneUi.tsx) a
 * half stop at 50dvh beside the tall one (72dvh, 88dvh in landscape), and
 * PhoneStage opens the sheets that are sliders (Dye, Looks, Sound, Play, Mix)
 * at half, so the plate stays in view above the thumb while it tunes; More is
 * a list of places to go and opens tall. Nothing read either: a sheet that
 * lost its initialStop opened tall again and every line here stayed green.
 *
 * What is read. The stop is the panel's data-stop, and beside it the panel's
 * computed max-height, which is what the stop does to the screen: half must
 * cap the panel at half the screen's height (to the pixel), tall above that.
 * The data attribute alone would pass a sheet whose class lost the 50dvh.
 * The height of the panel itself is not the measure, since a short sheet sits
 * under its cap at either stop.
 *
 * The handle, in portrait: a tap toggles the stop and a second tap puts it
 * back, then swipes go by their direction: up to tall, and up again stays
 * tall; down from tall to half (down from half closes, which the scrim's line
 * already covers, so a sheet at half is swiped up first). The repeated swipe
 * is there so a handle that only toggles cannot pass. The swipe is a real touch
 * through the DevTools protocol, as the phone's finger lines are: a touch's
 * pointer is held by the element it went down on, so the lift lands on the
 * handle even 60 px above it, which is how a thumb does it. A mouse is not
 * held that way, and its lift above a 44 px handle lands on the scrim, so a
 * mouse drag here would read the scrim, not the gesture. The gestures are one
 * component shared by every sheet, but each sheet is driven, since each is
 * its own mount of it with its own starting stop.
 */
import { earRecordLines } from './phoneEarRecord.mjs';
export async function sheetLines(page, ctx, label, h, { tap, visible, shot, check, coveredControls }) {
  const cdp = label === 'portrait' ? await ctx.newCDPSession(page) : null;
  // The open sheet's panel: its stop and the cap that stop puts on it.
  const stopOf = (s) => page.evaluate((s) => {
    const panel = document.querySelector(`[data-testid="phone-sheet-${s}"] > [data-stop]`);
    return panel ? { stop: panel.getAttribute('data-stop'), cap: parseFloat(getComputedStyle(panel).maxHeight) } : null;
  }, s);
  // Half is half the screen, to the pixel; tall is any cap above that.
  const isAt = (r, stop) => !!r && r.stop === stop && (stop === 'half' ? Math.abs(r.cap - 0.5 * h) <= 1 : r.cap > 0.5 * h + 1);
  const said = (r) => (r ? `${r.stop}, capped at ${Math.round(r.cap)} of ${h} px` : 'no panel');
  const swipe = async (dy) => {
    const b = await page.getByTestId('phone-sheet-handle').first().boundingBox();
    if (!b) return;
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at == null ? [] : [{ x, y: at, id: 1 }] });
    await touch('touchStart', y);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', y + (dy * i) / 6); await page.waitForTimeout(16); }
    await touch('touchEnd', null);
    await page.waitForTimeout(250);
  };

  for (const s of ['dye', 'looks', 'sound', 'play', 'mix', 'more']) {
    await tap(page, `phone-open-${s}`);
    const open = await visible(page, `phone-sheet-${s}`);
    if (!open) { check(`${label}: the ${s} sheet opens`, false); continue; }
    await shot(page, `${label.replace(/ /g, '-')}-sheet-${s}`);
    const inner = await page.evaluate((s) => {
      const sheet = document.querySelector(`[data-testid="phone-sheet-${s}"]`);
      const panel = sheet?.lastElementChild?.getBoundingClientRect();
      return panel ? { top: panel.top, bottom: panel.bottom, height: panel.height } : null;
    }, s);
    const coveredIn = await coveredControls(page, { skipInside: '[data-testid="needs-webgpu"], [data-testid="phone-stage"] > :not([data-testid^="phone-sheet"])' });
    check(`${label}: the ${s} sheet opens on screen, over no more than 90% of it, with nothing covered`,
      inner && inner.top >= 0 && inner.bottom <= h + 0.5 && inner.height <= 0.9 * h && coveredIn.length === 0,
      inner ? `${Math.round(inner.height)} of ${h} px${coveredIn.length ? `; ${coveredIn.slice(0, 3).join('; ')}` : ''}` : 'no panel');

    const want = s === 'more' ? 'tall' : 'half';
    const other = want === 'half' ? 'tall' : 'half';
    const first = await stopOf(s);
    check(`${label}: the ${s} sheet opens at its ${want} stop (${s === 'more' ? 'a list' : 'sliders, the plate kept in view above'})`, isAt(first, want), said(first));

    if (cdp) {
      await page.getByTestId('phone-sheet-handle').first().tap();
      await page.waitForTimeout(250);
      const tapped = await stopOf(s);
      await page.getByTestId('phone-sheet-handle').first().tap();
      await page.waitForTimeout(250);
      const back = await stopOf(s);
      check(`${label}: a tap on the ${s} sheet's handle takes it to ${other}, and a second tap back to ${want}`,
        isAt(tapped, other) && isAt(back, want), `${said(tapped)}, then ${said(back)}`);
      // Three swipes, one of them repeated, so a handle that toggles on any
      // swipe fails: from half, up (tall), up again (still tall), down (half);
      // from tall, down (half), up (tall), up again (still tall).
      const dirs = want === 'half' ? [-60, -60, 60] : [60, -60, -60];
      const ends = want === 'half' ? ['tall', 'tall', 'half'] : ['half', 'tall', 'tall'];
      const seen = [];
      for (const dy of dirs) { await swipe(dy); seen.push(await stopOf(s)); }
      check(`${label}: swipes on the ${s} sheet's handle go by direction (${dirs.map(d => d < 0 ? 'up' : 'down').join(', ')}: ${ends.join(', ')})`,
        seen.every((r, i) => isAt(r, ends[i])), seen.map(said).join(', then '));
    }

    // A handle that lost its way (a swipe read as down from half) closes the
    // sheet: then the scrim's line is red, not a minute's wait on a gone scrim
    // that takes every line after it down.
    if (!(await visible(page, `phone-sheet-${s}`))) { check(`${label}: and a tap above it closes it, back to the dock`, false, 'the handle had closed it already'); continue; }
    await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });
    await page.waitForTimeout(250);
    check(`${label}: and a tap above it closes it, back to the dock`, !(await visible(page, `phone-sheet-${s}`)) && (await visible(page, 'phone-dock')));
  }
  if (cdp) await cdp.detach();

  // The Sound sheet's ear and the Record sheet's options and Takes, on a page
  // of their own (phoneEarRecord.mjs): portrait, the phone's own shape.
  if (label === 'portrait') await earRecordLines(ctx, page, { check, shot });
}
