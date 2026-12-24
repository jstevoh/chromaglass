/**
 * Whether the stage status strip fits its window: every slot drawn, side by
 * side, and none of its words cut. Shared by `npm run stagemode` (line 2c, the
 * strip at 1280 and 1024 and on the phone) and `npm run liveshow`
 * (scripts/liveshowonair.mjs, the same strip with its on-air slot in front).
 *
 * What was reported (55-2, the owner's Laws of UX pass, 2026-12-23): at
 * 1280 x 800 the desk strip cut every one of its five slots ("LIVE Lav…",
 * "ARMED N…"), so a glance at it read nothing. Measured on main 7047bbc: the
 * strip was 550 px wide there and each slot's fixed share left its name an
 * ellipsis.
 *
 * "Cut" is read the way the eye reads it, as text the box does not show: an
 * element whose own text runs past its box (`scrollWidth` over `clientWidth`)
 * while its overflow is clipped, which is what Tailwind's `truncate` does
 * when it draws the ellipsis. Two things look cut to that test and are not:
 *
 * - a word kept only for the screen reader (`sr-only`, a 1 px clipped box
 *   taken out of the flow). The strip drops its category words to that under
 *   520 px on purpose, so they are skipped by what they are (absolutely
 *   placed and one pixel wide), not by class name, so a fault that puts a
 *   drawn word in a 1 px box is still read;
 * - an inline span inside a cut-able box, which has no box of its own
 *   (`clientWidth` 0): the box around it answers for it.
 *
 * A box squeezed to nothing is cut, not skipped: the first version of this
 * measure asked only boxes with a width, and a fault that squeezed the Live
 * slot to 40 px passed at 1280, because the slot's word kept its width and
 * its name's box shrank to 0 px, out of the test and out of sight. So every
 * element that holds text of its own is asked, whatever its width, and only
 * what the browser does not draw at all (`checkVisibility`) is left out.
 *
 * Slots must also sit side by side, each starting where the last one ended,
 * and every line of text a slot draws must lie inside that slot's own box
 * (`Range.getClientRects`, within 1 px). The box test alone missed two
 * things, found reading this measure before it merged: a slot's box keeps
 * its place when its text runs out of it, so text drawn over a neighbour
 * never moved a box; and inline text (Lost's "0 lost") has no box of its
 * own to scroll, so a Lost slot squeezed to 9 px, its words clipped by the
 * row around it rather than by itself, read as whole. Text inside an
 * sr-only word is left out, as above. Last, nothing between a slot and the
 * strip may run past its box: on the desk it is the row inside the strip
 * that clips, with `overflow: hidden`, so the strip's own width cannot see a
 * row that has run out of room.
 */

export function measureStripFit(page, { strip, slot, want = 5 }) {
  return page.evaluate(({ strip, slot, want }) => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const host = [...document.querySelectorAll(`[data-testid="${strip}"]`)].find(drawn);
    if (!host) return { ok: false, detail: `no drawn ${strip}`, slots: [] };
    const srOnly = (el) => { const cs = getComputedStyle(el); return cs.position === 'absolute' && el.getBoundingClientRect().width <= 1; };
    const slots = [...host.querySelectorAll(`[data-testid^="${slot}-"]`)].filter(drawn);
    const read = slots.map((el) => {
      const cut = [el, ...el.querySelectorAll('*')].filter((e) => {
        if (!e.checkVisibility({ visibilityProperty: true }) || srOnly(e)) return false;
        const cs = getComputedStyle(e);
        if (cs.display === 'inline') return false;
        const hidden = cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1;
        const squeezed = ownText(e) && e.getBoundingClientRect().width < 1;
        return hidden || squeezed;
      });
      const r = el.getBoundingClientRect();
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.textContent.trim()) continue;
        let quiet = false;
        for (let e = n.parentElement; e && e !== el.parentElement; e = e.parentElement) {
          if (!e.checkVisibility({ visibilityProperty: true }) || srOnly(e)) { quiet = true; break; }
        }
        if (quiet) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        if ([...range.getClientRects()].some((t) => t.width > 0 && (t.left < r.left - 1 || t.right > r.right + 1))) cut.push(n.parentElement);
      }
      return { id: el.dataset.testid.slice(slot.length + 1), text: el.innerText.replace(/\s+/g, ' ').trim(), left: r.left, right: r.right, w: Math.round(r.width), cut: cut.length };
    });
    const overlaps = read.slice(1).filter((s, i) => s.left < read[i].right - 1).map((s) => s.id);
    const between = new Set();
    for (const el of slots) for (let e = el.parentElement; e && e !== host.parentElement; e = e.parentElement) between.add(e);
    const spill = [...between].some((e) => e.scrollWidth > e.clientWidth + 1);
    const cut = read.filter((s) => s.cut).map((s) => s.id);
    const ok = read.length === want && !cut.length && !overlaps.length && !spill;
    const hw = Math.round(host.getBoundingClientRect().width);
    return {
      ok, slots: read,
      detail: `strip ${hw} px, ${read.length} slots: ${read.map((s) => `${s.id} ${s.w} "${s.text}"${s.cut ? ' CUT' : ''}`).join(', ')}`
        + `${overlaps.length ? `; overlapping ${overlaps.join(', ')}` : ''}${spill ? '; the strip or a row in it runs past its box' : ''}`,
    };
  }, { strip, slot, want });
}
