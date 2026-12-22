/**
 * The Mixer sheet's analyzer on the phone (`npm run phone`, portrait,
 * 390×844; PLAN 34c).
 *
 * On the desk the analyzer draws its four views side by side; on the phone
 * there is room for one, so the touch layout puts a picker over a single
 * canvas (`MixerAnalyzer`'s `touch`). What the phone owes is that the picker
 * is a thumb's size, that every label reads whole at the phone's width (four
 * tabs share 390 px less the sheet's padding, and "Spectrogram" is the long
 * one), and that a tap leaves exactly the view tapped. Whether each view
 * draws what was heard is `npm run analyzer`'s, with a test tone through the
 * ear's own path; this is the sheet, with the app's own CSS, which that
 * harness does not load.
 *
 * In a module beside phone.mjs, which is past its size ceiling. Called with
 * the Mixer sheet open (`phone-sheet-mix`); leaves it open, on Spectrum, the
 * view it opens on.
 */
const VIEWS = ['spectrum', 'scope', 'spectrogram', 'goniometer'];

export async function analyzerSheetLines(page, tap, check) {
  const W = page.viewportSize().width;
  const root = page.locator('[data-testid="phone-sheet-mix"] [data-testid="phone-mixer-analyzer"]').first();
  const there = await root.count() > 0;
  if (there) await root.scrollIntoViewIfNeeded();
  const tabs = await page.$$eval('[data-testid="phone-sheet-mix"] [data-testid^="phone-mixer-analyzer-view-"]', (els, W) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { id: e.dataset.testid.replace('phone-mixer-analyzer-view-', ''), h: r.height, w: r.width, cut: e.scrollWidth - e.clientWidth, inside: r.left >= 0 && r.right <= W };
  }), W);
  const small = tabs.length ? Math.min(...tabs.map((t) => Math.min(t.h, t.w))) : 0;
  const cut = tabs.filter((t) => t.cut > 0 || !t.inside);
  check('portrait: the Mixer sheet\'s analyzer picker is four tabs of 48 px or more, each label whole on the screen',
    there && tabs.map((t) => t.id).join(' ') === VIEWS.join(' ') && small >= 48 && cut.length === 0,
    `${tabs.map((t) => `${t.id} ${Math.round(t.w)}×${Math.round(t.h)}${t.cut > 0 ? ` cut ${t.cut} px` : ''}${t.inside ? '' : ' off screen'}`).join(' · ') || 'no picker'}`);

  const shown = [];
  for (const v of [...VIEWS.slice(1), VIEWS[0]]) {
    if (!there) break;
    await tap(page, `phone-mixer-analyzer-view-${v}`);
    const canvases = await root.evaluate((el) => [...el.querySelectorAll('canvas')].map((c) => {
      const r = c.getBoundingClientRect();
      return { id: c.dataset.testid, w: r.width, h: r.height };
    }));
    const ok = canvases.length === 1 && canvases[0].id === `phone-mixer-analyzer-${v}` && canvases[0].w > 0 && canvases[0].h > 0;
    shown.push({ ok, say: `${v} → ${canvases.map((c) => `${c.id.replace('phone-mixer-analyzer-', '')} ${Math.round(c.w)}×${Math.round(c.h)}`).join(', ') || 'none'}` });
  }
  check('portrait: a tap on the analyzer picker shows that one view, and only it',
    shown.length === VIEWS.length && shown.every((s) => s.ok), shown.map((s) => s.say).join(' · '));
}
