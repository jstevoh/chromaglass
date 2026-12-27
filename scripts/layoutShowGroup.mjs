// The plate bar's show group, where it sits on screen, for `npm run layout`
// (scripts/layout.mjs).
//
// PLAN 55-40 gathered Wall | Preview, Record and Blackout into one group at
// the bar's right, put Save back beside the look's name as an ordinary button,
// and put the panel browser beside the tab pencil. It shipped with the counts
// held (scripts/panelShowBar.mjs, layoutPlateBar.mjs) and the positions held by
// nothing: a wrapped row, a Blackout that moved between tabs or a Save that
// turned primary would all have read green. The point of the move is a place
// the hand finds in the dark, so the place is what is measured here, at
// 1280×800, the smallest screen the owner plays a show from.
//
// It lives beside layout.mjs, not in it, because layout.mjs sits at the
// 100 KB budget that `npm run sizes` holds.

const SPAN_MAX = 400;
const ORDER = ['plate-mode-segmented', 'record-button', 'blackout-button'];

/** Read every box and style the lines below judge, in one look at the page. */
const read = (page) => page.evaluate((order) => {
  const el = (id) => document.querySelector(`[data-testid="${id}"]`);
  const box = (node) => {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
  };
  // Whatever colour syntax the computed style comes back in, paint it and
  // read the pixel.
  const rgba = (css) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    g.fillStyle = css;
    g.fillRect(0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data];
  };
  const group = el('plate-show-group');
  const blackout = el('blackout-button');
  const save = el('save-look');
  const edit = el('desk-edit-group');
  return {
    group: box(group),
    parts: order.map((id) => ({ id, box: box(el(id)), inGroup: !!group && !!el(id) && group.contains(el(id)) })),
    blackout: box(blackout),
    blackoutOff: blackout?.getAttribute('aria-pressed') === 'false',
    edge: blackout ? rgba(getComputedStyle(blackout).borderTopColor) : null,
    edgeWidth: blackout ? parseFloat(getComputedStyle(blackout).borderTopWidth) : 0,
    name: box(el('plate-name')),
    save: box(save),
    saveClass: save?.className ?? '',
    browser: box(el('panel-browser-button')),
    pencil: box(el('tabs-edit')),
    editHolds: !!edit && !!el('panel-browser-button') && !!el('tabs-edit')
      && edit.contains(el('panel-browser-button')) && edit.contains(el('tabs-edit')),
  };
}, ORDER);

const at = (b) => (b ? `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)}` : 'not drawn');
const sameRow = (a, b) => Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) < Math.min(a.h, b.h) / 2;
/** b follows a on the same row, with no more than `gap` px between them. */
const follows = (a, b, gap = Infinity) => !!a && !!b && sameRow(a, b) && b.x >= a.x + a.w - 1 && b.x - (a.x + a.w) <= gap;

export async function showGroupLines({ page, check, clickOn, settle, layoutIs }) {
  const before = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 800 });
  const seen = {};
  for (const mode of ['perform', 'sequence', 'setup']) {
    await clickOn(`mode-segmented-${mode}`);
    await settle(900);
    seen[mode] = { ...(await read(page)), there: await layoutIs(mode) };
  }

  for (const mode of ['perform', 'sequence']) {
    const s = seen[mode];
    const [first, second, third] = s.parts.map((p) => p.box);
    // Left-to-right and a short span both hold for a group pushed off the
    // window, so each part has to be inside it too.
    const all = s.parts.every((p) => p.box && p.inGroup && p.box.x >= 0 && p.box.x + p.box.w <= 1280 && p.box.y >= 0 && p.box.y + p.box.h <= 800);
    const span = all ? third.x + third.w - first.x : NaN;
    check(`at 1280×800 on ${mode}, Wall | Preview, Record and Blackout run left to right in the show group, inside ${SPAN_MAX} px`,
      // Order and row only, no bar on the gaps: Record's length chooser stands
      // between it and Blackout, and the span bounds the whole run anyway.
      s.there && all && follows(first, second) && follows(second, third) && span <= SPAN_MAX,
      `${s.parts.map((p) => `${p.id} ${at(p.box)}${p.inGroup ? '' : ' (outside the group)'}`).join(', ')}; `
        + `span ${Math.round(span)} px, group ${at(s.group)}`);
    check(`at 1280×800 on ${mode}, Save is an ordinary button beside the look's name`,
      s.there && follows(s.name, s.save, 24)
        && /\bborder-border-strong\b/.test(s.saveClass) && !/\bbg-primary\b|\bborder-live/.test(s.saveClass),
      `name ${at(s.name)}, Save ${at(s.save)}, classes "${s.saveClass.match(/\b(bg|border|text)-[a-z0-9-]+/g)?.join(' ') ?? ''}"`);
  }

  const boxes = Object.values(seen).map((s) => s.blackout);
  const still = boxes.every((b) => b && ['x', 'y', 'w', 'h'].every((k) => Math.abs(b[k] - boxes[0][k]) <= 1));
  const red = (c) => !!c && c[3] > 0 && c[0] > c[1] + 40 && c[0] > c[2] + 40;
  check('at 1280×800, Blackout sits in the same box on Perform, Sequence and Setup, with a red edge while it is off',
    still && Object.values(seen).every((s) => s.there && s.blackoutOff && s.edgeWidth >= 1 && red(s.edge)),
    Object.entries(seen).map(([m, s]) => `${m} ${at(s.blackout)}, ${s.blackoutOff ? 'off' : 'on'}, edge ${s.edgeWidth} px rgba(${s.edge?.join(',')})`).join('; '));

  const p = seen.perform;
  check('at 1280×800, the panel browser sits beside the tab pencil in the desk\'s edit group',
    p.editHolds && follows(p.browser, p.pencil, 12),
    `browser ${at(p.browser)}, pencil ${at(p.pencil)}${p.editHolds ? '' : ', not both inside desk-edit-group'}`);

  await clickOn('mode-segmented-perform');
  if (before) await page.setViewportSize(before);
  await settle(600);
}
