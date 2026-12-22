// The plate bar's actions, per tab, for `npm run layout` (scripts/layout.mjs).
//
// The bar and the header carry the same actions on all three tabs, once and
// visible in each: Wall (the header's, since the owner took the plate bar's
// button away on 2026-10-29), Save, Blackout, the panel browser and the
// layer switch. Except the switch beside them, on Load-in (8e-2): the owner
// said on 2026-12-22 that Load-in's bar may differ, and there it is
// Live | Test pattern with Identify beside it, in place of Wall | Preview.
// So each tab is held to its own switch, once, and also to the other tab's
// switch being gone: a bar that drew both would pass a count of its own
// switch alone, and the point of 8e-2 is that Load-in trades one for the
// other in the same room, so the plate does not drop a row.
//
// It lives beside layout.mjs, not in it, because layout.mjs sits at the
// 100 KB budget that `npm run sizes` holds.

const COMMON = ['dot-wall', 'save-look', 'blackout-button', 'panel-browser-button', 'layer-segmented'];
const PREVIEW = ['plate-mode-segmented'];
const LOADIN = ['plate-wall-test-segmented', 'plate-identify'];

/** Count the tab's actions with `shown(testId)` (how many are drawn and
 *  visible). Returns { ok, detail }: ok when each wanted action is there
 *  once and none of the other tab's switch is drawn. */
export async function plateBarRead(mode, shown) {
  const want = [...COMMON, ...(mode === 'setup' ? LOADIN : PREVIEW)];
  const absent = mode === 'setup' ? PREVIEW : LOADIN;
  const counts = await Promise.all(want.map(shown));
  const strays = await Promise.all(absent.map(shown));
  const wrong = [
    ...want.flatMap((t, i) => (counts[i] !== 1 ? [`${t} ×${counts[i]}`] : [])),
    ...absent.flatMap((t, i) => (strays[i] !== 0 ? [`${t} ×${strays[i]}, wanted none`] : [])),
  ];
  return {
    ok: wrong.length === 0,
    detail: wrong.length ? wrong.join(', ') : `${want.length} actions, ${absent.join(' and ')} not drawn`,
  };
}
