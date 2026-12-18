/**
 * Clean screen on the phone (`npm run phone`, portrait, 390×844): the dock and
 * the stage's controls go, the hint that says how to bring them back is
 * readable, a painting finger and a held finger leave the screen clean, and a
 * two-finger tap brings the controls back (PLAN 55-24).
 *
 * Moved here from phone.mjs, which is at its size ceiling, when 55-24 changed
 * the gesture. Before it, any still finger brought the controls back, so a
 * performer resting a finger on the plate lost the clean screen mid-show; the
 * gesture is now a quick two-finger tap (useCleanScreen.ts: both fingers down
 * together, neither moving past 14 px, all up within 450 ms), and the old line
 * ("a still finger brings them back") went red on the right behaviour. The
 * held finger is kept here as the opposite half: it must now leave the screen
 * clean, or a stray rest would still undo it.
 *
 * Touches go through the DevTools protocol (Input.dispatchTouchEvent), the
 * same path the phone's other finger lines use, because Playwright's tap is
 * one finger and has no hold.
 *
 * Called with the dock up; leaves the dock up. If the two-finger tap fails,
 * the line is red and Escape (the desk's own way back, App.tsx's keydown)
 * puts the controls back, so the lines after this one still run instead of
 * timing out on a hidden dock: that timeout is how this line's red used to
 * take the rest of the run down with it.
 */
export async function cleanScreenLines(page, ctx, w, h, tap, visible, check) {
  await tap(page, 'phone-hide');
  const gone = !(await visible(page, 'phone-stage')) || !(await visible(page, 'phone-dock'));

  /*
    The hint (App.tsx clean-hint), read as it settles: it fades in (opacity
    0 to 1) and leaves after four seconds, so it is polled until its opacity
    stops rising, not read at a fixed moment. Readable means the whole box on
    the 390×844 screen, text at 12 px or more, and at 80 % opacity or more as
    drawn: the product of every ancestor's opacity and the alpha of the text
    colour, since a white/80 text inside a half-faded layer is a 40 % text.
  */
  let hint = null;
  for (let t = 0; t < 15; t++) {
    const next = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="clean-hint"]');
      if (!el) return null;
      let o = 1;
      for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      const cs = getComputedStyle(el);
      // Chromium writes a Tailwind text-white/80 as oklab(1 0 0 / 0.8), not
      // rgba, so the alpha is read after the slash of any colour function;
      // the legacy rgba(r, g, b, a) form keeps its fourth comma field. A
      // colour this cannot read is NaN, and NaN fails the bar, rather than
      // an assumed 1 that would pass a faded hint.
      const c = cs.color.trim();
      let alpha = NaN;
      const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)$/);
      const legacy = c.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/);
      if (slash) alpha = Number(slash[1]) / (slash[2] ? 100 : 1);
      else if (legacy) alpha = Number(legacy[1]);
      else if (/^(rgb|oklab|oklch|lab|lch|hsl|color)\([^/]*\)$/.test(c)) alpha = 1;
      const b = el.getBoundingClientRect();
      return { text: el.textContent.trim(), font: parseFloat(cs.fontSize), opacity: o * alpha, color: c,
        left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom) };
    });
    if (next && hint && !(next.opacity > hint.opacity + 0.005)) { hint = next; break; }
    hint = next ?? hint;
    await page.waitForTimeout(100);
  }
  const hintFits = !!hint && hint.left >= 0 && hint.right <= w && hint.top >= 0 && hint.bottom <= h;
  check(`the clean-screen hint fits the ${w}×${h} screen at 12 px or more and 80 % opacity or more, and names the two-finger tap (55-24)`,
    hintFits && hint.font >= 12 && hint.opacity >= 0.795 && /two-finger tap/i.test(hint.text),
    hint ? `"${hint.text}" at x ${hint.left} to ${hint.right}, y ${hint.top} to ${hint.bottom}, ${hint.font} px, ${Math.round(hint.opacity * 100)} % opacity (colour ${hint.color})` : 'no hint shown');

  // Painting is a moving finger, so a drag over a second leaves the screen
  // clean. Then a still finger held for a second: also not the gesture.
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x: w / 2 - 50, y: h / 2 }]);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', [{ x: w / 2 - 50 + 10 * i, y: h / 2 }]);
    await page.waitForTimeout(100);
  }
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  const afterDrag = !(await visible(page, 'phone-dock'));
  await touch('touchStart', [{ x: w / 2, y: h / 2 }]);
  await page.waitForTimeout(1000);
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  const afterHold = !(await visible(page, 'phone-dock'));

  // A one-finger quick tap, still and up inside a tenth of a second: every
  // part of the gesture but the second finger. It must leave the screen
  // clean, or the hook has gone back to counting any tap (useCleanScreen's
  // maxCount === 2 is what this guards).
  await touch('touchStart', [{ x: w / 2, y: h / 2, id: 1 }]);
  await page.waitForTimeout(100);
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  const afterOneTap = !(await visible(page, 'phone-dock'));

  // The gesture: two fingers down together, still, up within a tenth of a
  // second (well inside the 450 ms the hook allows).
  await touch('touchStart', [{ x: w / 2 - 40, y: h / 2, id: 1 }, { x: w / 2 + 40, y: h / 2, id: 2 }]);
  await page.waitForTimeout(100);
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  const back = await visible(page, 'phone-dock');
  check('Clean screen hides the controls, a painting finger, a held finger and a one-finger tap leave them hidden, and a two-finger tap brings them back (55-24)',
    gone && afterDrag && afterHold && afterOneTap && back,
    !gone ? 'nothing was hidden' : !afterDrag ? 'a drag brought them back' : !afterHold ? 'a held finger brought them back' : !afterOneTap ? 'a one-finger tap brought them back' : !back ? 'a two-finger tap did not bring them back' : '');
  if (!back) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
}
