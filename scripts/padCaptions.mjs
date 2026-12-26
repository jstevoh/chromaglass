/**
 * Every pad caption on the phone is its whole name, drawn inside its swatch
 * (PLAN 55-47d), called from fingertargets.mjs with the Motion sheet up.
 *
 * What was found. The pads' captions were one line with an ellipsis, 12 px
 * in a 40.5 px swatch, so a name wider than about 38 px lost its end:
 * "Spla…" for Splatter, and Streak, Alcohol, Orange and Ferrofluid the same
 * way, three on each of the three layouts, on the pads and on the Track
 * Select row under them. A performer reading the grid mid-show had to know
 * the tool by its colour. The fix keeps the name and the 12 px floor and
 * lets the name take a second line, broken at a syllable with a hyphen
 * (src/lib/padCaption.ts).
 *
 * What it asserts, on each of the three layouts in turn (the layout row's
 * own buttons, so the walk is the performer's):
 *
 *   there       each layout's button lights, and the layout draws all its
 *               captions (13, 16 and 13), so a walk that found none, or one
 *               layout three times, cannot pass;
 *   whole       every caption's text, with its soft hyphens taken out, has
 *               no ellipsis and is found in its button's own name (the
 *               aria-label a screen reader reads: "Pad 1: Splatter", or the
 *               picker's caption), so a shortened word fails;
 *   inside      every line the browser drew of it (the text's own rectangles,
 *               not the span's box) lies inside its swatch's inner edge and
 *               the caption's own padding, to a half pixel, and the caption
 *               does not scroll, so a word the swatch's overflow would clip
 *               without a mark, or one cut to an ellipsis by CSS (which is
 *               not in the text, so "whole" cannot see it), fails;
 *   two lines   no pad caption takes more than two lines, so the colour the
 *               pad strikes still shows above it (two lines of 12 px are 24
 *               of the swatch's 38.5 px).
 *
 * Measured 2026-12-23 at 390×844 on the build before the fix (with this
 * file's data-pad-caption mark added to its spans): "inside" failed, 31 of
 * 42 captions whole and in their swatches; 11 cut, among them Ferrofluid at
 * 52.3 px against 38.5 px of room. After it: 42 of 42, the widest line
 * Streak's 36.6 px. "whole" and "two lines" passed on both builds (CSS cut
 * the old names in drawing, not in the text): they hold the fix from
 * turning into shorter names or a third line.
 */
const LAYOUTS = ['tools-colours', 'liquids-tools', 'liquids-colours', 'projectors'];
// How many captions each layout draws with text: its first column's names
// (eight rows less the ones a layout leaves blank) and Track Select's eight,
// and on Liquids × Tools its top row as well. Counted 2026-12-23; the blanks
// are PhonePads' own (a colour pad past the first column carries no name). A
// caption that went missing would leave its pad unnamed, so the count is the
// layout's whole, not a floor below it.
const DRAWN = { 'tools-colours': 13, 'liquids-tools': 16, 'liquids-colours': 13, 'projectors': 1 };

export async function captionLines(page, check) {
  const seen = [];
  for (const layout of LAYOUTS) {
    const button = page.getByTestId(`phone-pads-layout-${layout}`);
    if (!(await button.count())) { seen.push({ layout, captions: [] }); continue; }
    await button.click();
    await page.waitForTimeout(250);
    // A dead layout button would measure one layout three times: it has to
    // be the one lit before its captions count.
    const lit = (await button.getAttribute('aria-checked')) === 'true';
    const captions = await page.evaluate(() => [...document.querySelectorAll('[data-pad-caption]')].filter((e) => e.textContent).map((e) => {
      const host = e.closest('button');
      const sw = e.parentElement;
      const cs = getComputedStyle(sw);
      const r = sw.getBoundingClientRect();
      const inner = {
        l: r.left + parseFloat(cs.borderLeftWidth), r: r.right - parseFloat(cs.borderRightWidth),
        t: r.top + parseFloat(cs.borderTopWidth), b: r.bottom - parseFloat(cs.borderBottomWidth),
      };
      const range = document.createRange();
      range.selectNodeContents(e);
      const rects = [...range.getClientRects()].filter((q) => q.width > 0);
      // The caption's own content box as well as the swatch's: a caption
      // padded inside its swatch and set to an ellipsis is cut by its own
      // edge, not the swatch's, so either edge counts.
      const ec = getComputedStyle(e);
      const er = e.getBoundingClientRect();
      const own = {
        l: Math.max(inner.l, er.left + parseFloat(ec.paddingLeft)), r: Math.min(inner.r, er.right - parseFloat(ec.paddingRight)),
        t: inner.t, b: inner.b,
      };
      const out = rects.filter((q) => q.left < own.l - 0.5 || q.right > own.r + 0.5 || q.top < own.t - 0.5 || q.bottom > own.b + 0.5).length
        + (e.scrollWidth > e.clientWidth + 0.5 ? 1 : 0);
      const text = e.textContent.replaceAll('\u00ad', '');
      const lines = new Set(rects.map((q) => Math.round(q.top))).size;
      const wide = rects.length ? Math.max(...rects.map((q) => q.right)) - Math.min(...rects.map((q) => q.left)) : 0;
      return {
        id: host?.dataset.testid ?? '', text, lines, wide, room: inner.r - inner.l,
        pick: !!host?.dataset.testid?.includes('-pick-'), out,
        // As a whole word of the label, so "Spla" does not pass in "Pad 1:
        // Splatter". (A picker's label is the same caption() string, so for
        // the pickers this line guards only the ellipsis and the hyphens;
        // "inside" is what holds them.)
        named: !text.includes('…') && new RegExp(`(^|[^\\p{L}])${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(host?.getAttribute('aria-label') ?? ''),
      };
    }));
    seen.push({ layout, captions, lit });
  }
  const all = seen.flatMap((s) => s.captions);
  check('phone pads 390×844: the pads and Track Select draw captions on each of the three layouts (what the caption lines measure is there)',
    seen.every((s) => s.lit && s.captions.length >= DRAWN[s.layout]),
    seen.map((s) => `${s.layout} ${s.captions.length} of ${DRAWN[s.layout]}${s.lit ? '' : ' (its button did not light)'}`).join(', '));
  const unnamed = all.filter((c) => !c.named);
  check('phone pads 390×844: every caption is its whole name, as its button\'s own label names it (55-47d)',
    all.length >= 42 && unnamed.length === 0,
    `${all.length - unnamed.length} of ${all.length}${unnamed.length ? `; not whole: ${unnamed.slice(0, 6).map((c) => `${c.id} "${c.text}"`).join(', ')}` : ''}`);
  const cut = all.filter((c) => c.out > 0);
  const widest = all.reduce((m, c) => (c.wide / c.room > (m?.wide ?? 0) / (m?.room ?? 1) ? c : m), null);
  check('phone pads 390×844: every line of every caption is drawn inside its swatch, nothing clipped (55-47d; 11 of 42 were cut)',
    all.length >= 42 && cut.length === 0,
    `${all.length - cut.length} of ${all.length}; widest ${widest ? `"${widest.text}" ${widest.wide.toFixed(1)} of ${widest.room.toFixed(1)} px` : 'none'}${cut.length ? `; cut: ${cut.slice(0, 6).map((c) => `${c.text} ${c.wide.toFixed(1)}/${c.room.toFixed(1)}`).join(', ')}` : ''}`);
  const tall = all.filter((c) => !c.pick && c.lines > 2);
  check('phone pads 390×844: no pad caption takes more than two lines, so the pad\'s colour still shows above it',
    all.length >= 42 && tall.length === 0,
    `most ${Math.max(0, ...all.filter((c) => !c.pick).map((c) => c.lines))} lines${tall.length ? `; ${tall.map((c) => `${c.text} ${c.lines}`).join(', ')}` : ''}`);
  await page.getByTestId('phone-pads-layout-tools-colours').click().catch(() => {});
}
