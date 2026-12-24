/**
 * The desk Bottles' reach for a finger or a pointer (`npm run deskreach`):
 * the line the Laws of UX pass's 55-47b shipped with (Fitts's law, and WCAG
 * 2.5.8's 24 px minimum target). Beside deskreach.mjs rather than in it, as
 * `deskreachDeck.mjs` is, so the harness's own file keeps to its owed lines
 * and their long reasons; it is called once from there, with the harness's
 * `open` (a fresh context at w×h, settled on the desk) and `check`.
 *
 * What was reported (2026-12-23): on a window under 900 px tall the Bottles
 * tightened to 20 px rows (35c-6a) so the last ride stayed above the fold at
 * 1280×800, and with a 2 px gap their rows stood 22 px apart, so no bottle
 * could have a 24 px target of its own however its padding was drawn. Main
 * measured 20.5 px of height for all eighteen at 1280×800.
 *
 * The measure is the one WCAG states: a 24 px square centred on each bottle
 * belongs to that bottle. Twenty-five points on a 5×5 grid across the square
 * (the corners a pixel in from its edge) must each land, by what is drawn
 * there (`elementFromPoint`), on the bottle's own button. A box measured 24
 * px tall but painted over by its neighbour, or cut by the Bench's own
 * scroller, fails at the points that land elsewhere; one probe at the middle
 * alone would pass a 20 px chip (the phone pads' corner-dot fault was missed
 * that way, PR 2034). Asked at 1280×800, the short desk the fault was found
 * on, at 1440×872, the Mac app's window less its title bar (also a short
 * desk), and at 1440×900, the tall desk, so a fix for one height that breaks
 * the other is seen.
 */

const SIZES = [[1280, 800], [1440, 872], [1440, 900]];

export async function hitLines(open, check) {
  for (const [w, h] of SIZES) {
    const { ctx, page } = await open(w, h);
    const r = await page.evaluate(() => {
      const bench = document.querySelector('[data-testid="bench-left"]');
      if (!bench) return null;
      for (let e = bench; e; e = e.parentElement) if (getComputedStyle(e).overflowY !== 'visible') e.scrollTop = 0;
      const bottles = [...bench.querySelectorAll('[role="radio"][data-testid^="bottle-"]')];
      const steps = [-11, -5.5, 0, 5.5, 11];
      const short = bottles.map((b) => {
        const q = b.getBoundingClientRect();
        const cx = q.left + q.width / 2, cy = q.top + q.height / 2;
        let own = 0;
        for (const dy of steps) for (const dx of steps) {
          const at = document.elementFromPoint(cx + dx, cy + dy);
          if (at && (at === b || b.contains(at))) own++;
        }
        return { name: b.getAttribute('aria-label'), own, h: Math.round(q.height * 10) / 10, w: Math.round(q.width) };
      }).filter((s) => s.own < 25);
      return { n: bottles.length, short };
    });
    check(`the desk draws the Bottles at ${w}×${h} (what the bottle-target line measures is there)`, !!r && r.n >= 18, r ? `${r.n} bottles` : 'no Bottles on Perform');
    if (r && r.n >= 18) {
      check(`at ${w}×${h} every bottle owns the 24 px square centred on it, by what is drawn there (55-47b)`,
        r.short.length === 0,
        r.short.length ? `${r.short.length} of ${r.n} short: ${r.short.slice(0, 6).map((s) => `${s.name} ${s.w}×${s.h} (${s.own}/25)`).join(', ')}` : `${r.n} of ${r.n}`);
    }
    await ctx.close();
  }
}
