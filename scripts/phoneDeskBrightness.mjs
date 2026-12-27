/*
  Desk brightness (PLAN 55-16), a module beside `npm run phone` (phone.mjs and
  panel.mjs are past 100 KB, so these lines live here).

  In a dark room the desk's own light competes with the projection: the
  owner's eye adapts to the brightest thing in view, and a white panel at
  arm's length is far brighter than a projected plate across the room.
  `deskBrightness` (25% to 100%) dims the controls with a CSS brightness
  filter on the chrome's roots, and must never touch the plate: the plate is
  what the room sees, and dimming it would be a second Dimmer that nobody
  asked for. What has to hold:

  1. At the default (100%) no root carries a filter at all, so a show that
     never touched the setting draws exactly what it drew before it existed
     (a `brightness(1)` filter is not free: it makes the root a stacking
     context and its children composite through it).
  2. The phone's way, Settings › Play › Master › Desk brightness, at its
     floor (Home): the show's setting is 0.25, the phone's stage and the
     Settings sheet carry `brightness(0.25)`, and the plate's canvas carries
     none, nor does anything it sits inside. The ancestors are walked, not
     only the canvas, because a filter on a parent dims the canvas just the
     same while the canvas's own computed filter still reads `none`: that
     was the one way this could look right and be wrong. Then End puts it
     back to 100% and the filters go.
  3. The desk's way, the ⌘K palette's row: on a desk-sized page the row
     dims the desk root to 50% (the row's own amount) with the plate's canvas
     clear in the same walk, and a second press brings it back to none.

  `npm run desk` already holds the rest of the item (a Go and a look fade
  keep a dimmed desk dim, it is the room's, not sound-mappable, learnable
  25% to 100%).
*/
import { gadgetUiLines } from './phoneGadgets.mjs';

const chromeOf = (page) => page.evaluate(() => {
  const f = (el) => (el ? getComputedStyle(el).filter : 'missing');
  const canvas = document.getElementById('liquid-canvas');
  const dimmed = [];
  // A dimmer could reach the plate by opacity as well as by filter (an
  // ancestor at 0.5 over a black page reads as the same 50%), so both count.
  for (let el = canvas; el; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (cs.filter !== 'none' || cs.opacity !== '1') dimmed.push(`${el.dataset?.testid || el.id || el.tagName.toLowerCase()}${cs.opacity !== '1' ? ` (opacity ${cs.opacity})` : ''}`);
  }
  const stage = document.querySelector('[data-testid="phone-stage"], [data-testid="play-screen"]');
  const desk = document.querySelector('[data-testid$="-desk"]');
  const slider = document.querySelector('#settings-master input[aria-label="Desk brightness"]');
  let sheet = 'missing';
  for (let el = slider; el; el = el.parentElement) { const v = getComputedStyle(el).filter; if (v !== 'none') { sheet = v; break; } sheet = 'none'; }
  return {
    set: window.chromaglassDebug?.().settings?.deskBrightness ?? null,
    canvas: canvas ? (dimmed.length ? `dimmed by ${dimmed.join(' < ')}` : 'clear') : 'missing',
    stage: f(stage), desk: f(desk), sheet,
  };
});

export async function deskBrightnessLines(page, phonePage, tap, check) {
  const start = await chromeOf(page);
  check('portrait: at the default desk brightness (100%) the phone\'s chrome carries no filter, and the plate none',
    (start.set === null || start.set === 1) && start.stage === 'none' && start.canvas === 'clear',
    `setting ${start.set ?? 'unset (1)'}; stage ${start.stage}; plate ${start.canvas}`);

  await tap(page, 'phone-open-more');
  await tap(page, 'phone-settings');
  await tap(page, 'settings-nav-master');
  const slider = page.locator('#settings-master input[aria-label="Desk brightness"]').first();
  const there = await slider.count() > 0;
  let low = null, back = null;
  if (there) {
    await slider.focus();
    await page.keyboard.press('Home');
    await page.waitForTimeout(300);
    low = await chromeOf(page);
    await page.keyboard.press('End');
    await page.waitForTimeout(300);
    back = await chromeOf(page);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const dim = 'brightness(0.25)';
  check('portrait: Settings › Master › Desk brightness at 25% dims the phone\'s stage and the Settings sheet and leaves the plate clear, and 100% takes the filter off again',
    there && low?.set === 0.25 && low.stage === dim && low.sheet === dim && low.canvas === 'clear'
      && back?.set === 1 && back.stage === 'none' && back.sheet === 'none' && back.canvas === 'clear',
    there ? `at 25%: setting ${low?.set}, stage ${low?.stage}, sheet ${low?.sheet}, plate ${low?.canvas}; at 100%: setting ${back?.set}, stage ${back?.stage}, sheet ${back?.sheet}, plate ${back?.canvas}` : 'no Desk brightness slider under Master');

  // The desk's way, on a page the size of a laptop's screen.
  const { ctx, page: desk } = await phonePage(1440, 900, { touch: false });
  const palette = async () => {
    await desk.keyboard.press('Control+k');
    await desk.getByTestId('palette-input').fill('desk brightness');
    await desk.click('[data-testid="palette-row-desk-brightness"]');
    await desk.waitForTimeout(400);
    return chromeOf(desk);
  };
  const before = await chromeOf(desk);
  const dimmed = await palette().catch((e) => ({ err: e.message.split('\n')[0] }));
  const lit = dimmed.err ? dimmed : await palette().catch((e) => ({ err: e.message.split('\n')[0] }));
  await ctx.close();
  check('desk: the ⌘K row "Desk brightness" dims the desk to 50% with the plate clear, and a second press brings it back to no filter',
    before.desk === 'none' && before.canvas === 'clear'
      && dimmed.set === 0.5 && dimmed.desk === 'brightness(0.5)' && dimmed.canvas === 'clear'
      && lit.set === 1 && lit.desk === 'none' && lit.canvas === 'clear',
    `before: desk ${before.desk}, plate ${before.canvas}; ${dimmed.err ?? `after the row: setting ${dimmed.set}, desk ${dimmed.desk}, plate ${dimmed.canvas}`}; ${lit.err ?? `again: setting ${lit.set}, desk ${lit.desk}, plate ${lit.canvas}`}`);
  await gadgetUiLines({ browser: page.context().browser(), check, shotsDir: process.env.PHONE_SHOTS || null });
}
