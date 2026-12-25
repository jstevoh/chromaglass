/**
 * The on-air light, a part of `npm run liveshow` kept beside it because
 * liveshow.mjs is past the 40 KB a file is read whole (as liveshownarrow.mjs
 * is).
 *
 * What was asked (55-2 in PLAN §55, the owner's Laws of UX pass,
 * 2026-12-23): a clear on-air light. The desk's header has carried one since
 * 37x-4 (`live-on-air`, OnAirPill), but it sits among the header's buttons at
 * the top right, out of the eye's way when the eye is on the plate, and the
 * status strip over the plate, the one row a performer reads, said nothing
 * about the stream at all. Now the strip leads with an on-air slot while the
 * Live Show is on air (`stage-slot-air`, StageStatusStrip.tsx), filled red-on
 * -dark while sending and solid red when a destination is retrying or refused,
 * the same two states as the header's pill and read from the same
 * `destinationInTrouble`; the phone's strip leads with the same
 * (`phone-slot-air`).
 *
 * Lines, run while the stream is live:
 *
 * - at 1440 x 900, 1280 x 800 and 1024 x 768 the header's pill and the strip's on-air slot
 *   are both drawn and both say "On air", the slot is the strip's first, to
 *   the left of Live, the two agree on their state (`data-live-state`), and
 *   with the slot in front the strip's six slots still fit, none cut
 *   (scripts/stripfit.mjs, the measure `npm run stagemode` line 2c uses);
 * - its control: the same page with the slot hidden by a style reads as a
 *   fault, so the line could see the slot missing (a style put in and taken
 *   out again on the one page, which stays live: a second page would need the
 *   whole panel set up again);
 * - on a phone (390 x 844, touch) with the same bridge, started from the
 *   console the checks drive (`__cgLive.start`, the panel being desk-only),
 *   the phone strip leads with `phone-slot-air` reading "On air", and its six
 *   slots fit; and before the start it has no such slot, so the slot is the
 *   stream's and not always there.
 */

import { measureStripFit } from './stripfit.mjs';

const readAir = (page, { strip, slot, pill }) => page.evaluate(({ strip, slot, pill }) => {
  const drawn = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true }); };
  const host = [...document.querySelectorAll(`[data-testid="${strip}"]`)].find(drawn);
  const air = host?.querySelector(`[data-testid="${slot}-air"]`);
  const live = host?.querySelector(`[data-testid="${slot}-live"]`);
  const first = host ? [...host.querySelectorAll(`[data-testid^="${slot}-"]`)].find(drawn) : null;
  const head = pill ? document.querySelector(`[data-testid="${pill}"]`) : null;
  return {
    air: drawn(air), airText: air?.innerText.replace(/\s+/g, ' ').trim() ?? '', airState: air?.getAttribute('data-live-state') ?? null,
    first: first?.dataset.testid ?? null,
    leftOfLive: drawn(air) && drawn(live) && air.getBoundingClientRect().right <= live.getBoundingClientRect().left + 1,
    pill: drawn(head), pillText: head?.innerText.trim() ?? '', pillState: head?.getAttribute('data-live-state') ?? null,
  };
}, { strip, slot, pill });

async function deskAir(page) {
  const a = await readAir(page, { strip: 'stage-status-strip', slot: 'stage-slot', pill: 'live-on-air' });
  const fit = await measureStripFit(page, { strip: 'stage-status-strip', slot: 'stage-slot', want: 6 });
  const ok = a.air && /on air/i.test(a.airText) && a.first === 'stage-slot-air' && a.leftOfLive
    && a.pill && /on air/i.test(a.pillText) && a.airState != null && a.airState === a.pillState && fit.ok;
  return { ok, state: a.airState, fit: fit.ok, detail: `pill ${a.pill ? `"${a.pillText}" ${a.pillState}` : 'not drawn'}; slot ${a.air ? `"${a.airText}" ${a.airState}` : 'not drawn'}, first ${a.first}${a.leftOfLive ? ', left of Live' : ''}; ${fit.detail}` };
}

export async function onAirLines({ page, until, check, browser, stub, base }) {
  const full = page.viewportSize();
  for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await until(page, (w) => innerWidth === w, w, 8000);
    await page.waitForTimeout(1200);
    const m = await deskAir(page);
    check(`55-2 on air at ${w}x${h}: the header's pill and the strip's first slot both say On air and agree, and the strip's six slots fit`, m.ok, m.detail);
  }
  /*
    Trouble: every destination retrying (the stub's `retryInMs`). Without
    this the two only ever agreed on "live", which a slot that never left
    the live tone would pass too (found reading the check before merging).
  */
  await page.evaluate(() => { window.__liveStub.health.retryInMs = 2000; });
  await until(page, () => document.querySelector('[data-testid="stage-slot-air"]')?.getAttribute('data-live-state') === 'trouble'
    && document.querySelector('[data-testid="live-on-air"]')?.getAttribute('data-live-state') === 'trouble', undefined, 8000);
  const sore = await deskAir(page);
  check('55-2 on air, a destination retrying: the pill and the strip\'s slot both turn to trouble', sore.ok && sore.state === 'trouble', sore.detail);
  await page.evaluate(() => { delete window.__liveStub.health.retryInMs; });
  await until(page, () => document.querySelector('[data-testid="stage-slot-air"]')?.getAttribute('data-live-state') === 'live', undefined, 8000);

  /*
    The controls, at 1024 where the strip is tightest: the slot hidden, and
    the category words kept on screen, which must cut the six (the on-air
    step at 640 px is what this proves can fail).
  */
  const fault = await page.addStyleTag({ content: '[data-testid="stage-slot-air"] { display: none !important; }' });
  await page.waitForTimeout(300);
  const bad = await deskAir(page);
  check('55-2 on air, the strip\'s slot hidden (control: the fault reads as a fault)', !bad.ok, bad.detail);
  await fault.evaluate((el) => el.remove());
  const words = await page.addStyleTag({ content: '[data-testid="stage-status-strip"] .sr-only { position: static !important; width: auto !important; height: auto !important; clip: auto !important; clip-path: none !important; overflow: visible !important; white-space: nowrap !important; margin: 0 !important; }' });
  await page.waitForTimeout(300);
  const wordy = await deskAir(page);
  check('55-2 on air at 1024, the category words kept on screen (control: the fault reads as a fault)', !wordy.fit, wordy.detail);
  await words.evaluate((el) => el.remove());
  await page.setViewportSize(full);
  await page.waitForTimeout(800);

  // The phone: the same bridge, started from the console.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const phone = await ctx.newPage();
  await phone.addInitScript(stub, null);
  await phone.goto(`${base}/?debug&look=classic&dpr=0.35&play=0`, { waitUntil: 'load' });
  const ready = await until(phone, () => !!document.querySelector('[data-testid="phone-status-strip"]') && !!window.__cgLive, undefined, 30_000);
  await phone.waitForTimeout(800);
  const before = await readAir(phone, { strip: 'phone-status-strip', slot: 'phone-slot' });
  const started = ready ? await phone.evaluate(async () => {
    await window.__cgLive.keys.set('live-phone', 'phone-check-key');
    const s = await window.__cgLive.start({ url: 'rtmps://live.example.test/app', keyName: 'live-phone' });
    return s?.phase ?? null;
  }).catch((e) => `threw ${String(e).slice(0, 80)}`) : null;
  const on = await until(phone, () => !!document.querySelector('[data-testid="phone-slot-air"]'), undefined, 10_000);
  await phone.waitForTimeout(600);
  const after = await readAir(phone, { strip: 'phone-status-strip', slot: 'phone-slot' });
  const fit = await measureStripFit(phone, { strip: 'phone-status-strip', slot: 'phone-slot', want: 6 });
  check('55-2 on air, phone: no on-air slot before the start; after it the strip leads with On air and its six slots fit',
    ready && !before.air && on && after.air && /on air/i.test(after.airText) && after.first === 'phone-slot-air' && after.leftOfLive && fit.ok,
    `${ready ? '' : 'console never installed; '}before: ${before.air ? 'slot already drawn' : 'no slot'}; start ${started}; after: ${after.air ? `"${after.airText}" ${after.airState}, first ${after.first}` : 'no slot'}; ${fit.detail}`);
  await phone.evaluate(() => window.__cgLive?.stop()).catch(() => {});
  await ctx.close();
}
