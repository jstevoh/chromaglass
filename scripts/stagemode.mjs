#!/usr/bin/env node
/**
 * Stage mode, the status strip and live-against-next by shape (PLAN.md 54i-11).
 *
 *   npm run build && node scripts/stagemode.mjs
 *   SHOTS=scratch/stagemode node scripts/stagemode.mjs   (writes the pictures it measured)
 *
 * What it answers. 54i-11 gave the desk a dark-booth theme (`stageMode`, which
 * puts `data-stage-mode="true"` on <html> and swaps the tokens under
 * `:root[data-stage-mode="true"]` in `src/index.css`), one status strip of five
 * fixed slots (Live, Armed, Ear, Wall, Lost) on every desk tab and on the
 * phone's Stage and Play screens, and a rule that live and next are told apart
 * by shape and place, never by red against violet alone: a performer in a dark
 * booth with a projector behind them reads a glyph and a position before a hue.
 * The code merged with only `npm run lint` behind it; this is the measure its
 * needs file asked for (docs/plan/needs/54i-11-stagemode-checks.md, now gone).
 *
 * Every line reads what the browser drew, not what the code declares: the
 * attributes `data-slot-shape` and `data-plate-shape` say what a slot means to
 * be, so a CSS rule that overrode them would leave them reading "dashed" over a
 * solid border. The lines read computed border and outline styles, the box of
 * each badge and slot, and the screenshot's pixels.
 *
 *   1. lum: at 1440x900 on Perform, the mean relative luminance of everything
 *      outside the plate with Stage mode on is under a third of the same with
 *      it off. The bar is the item's ("< 1/3 of off"). The plate is masked out
 *      because Stage mode leaves the picture alone (it is the show), and the
 *      plate under SwiftShader is not the plate on a Mac anyway. Turned on and
 *      off by the strip's own switch (`desk-stage-mode`), not by a settings
 *      hook, so the switch is measured with the theme; and turned off again to
 *      show the reading comes back (within 10%), so the drop is the switch's
 *      and not a page still painting. Its phone half turns it on from the
 *      phone's More sheet (`phone-stage-mode`) and holds the phone's chrome
 *      outside the plate to the same third.
 *   2. strip: exactly one visible `stage-status-strip` on each of Perform,
 *      Sequence and Setup, all five slots in it visible, and the strip in the
 *      same place on all three (within 2 px): "fixed" means a performer's eye
 *      finds it where it was. On the phone exactly one visible
 *      `phone-status-strip` with its five slots on the Stage screen and on
 *      Play.
 *   2c. fit (55-2, the owner's Laws of UX pass, 2026-12-23): at 1280x800 and
 *      1024x768 none of the desk strip's slots is cut, and on the phone's
 *      Stage screen none of its slots is. On main 7047bbc the 1280 strip
 *      (550 px) cut all five ("LIVE Lav…", "ARMED N…"); the strip now leads
 *      each slot with its state and drops its category words under 520 px.
 *      The measure is scripts/stripfit.mjs, shared with the on-air lines in
 *      `npm run liveshow`. It reads the opening page, whose names are short
 *      ("Lava Pop", "None"): a long preset name still ends in an ellipsis, by
 *      design, with the whole name on hover.
 *   3. shape: on the desk's strip and the phone's, Live's border is solid and
 *      Armed's dashed with a ▸ in it, and Live sits left of Armed. On the set's
 *      chips (Perform's Cues panel), the live chip (sent by a double-click)
 *      wears a ring and no dashed outline with its badge in the top-left
 *      quarter, and the next chip (cued by a click) a dashed outline with a ▸
 *      badge in the bottom-right quarter. On the plate bar the mark is filled
 *      in Live and a dashed ring in Preview.
 *
 * Every line is run twice: on the page as built, where it must pass, and on the
 * same page with a fault put in by a style or a script (the theme's attribute
 * stripped as it is set, the strip hidden on one tab, Armed's border made solid,
 * the next chip's outline solid, its badge moved, the slots swapped round),
 * where the same measure must read the fault. A control that passes means the
 * measure could not see what it was built to see, and the run fails.
 *
 * `CueRow` (src/components/ui/index.tsx) also carries live/next shapes, but
 * nothing renders it today (grep `<CueRow`), so there is nothing drawn to read:
 * see the plan log's Found.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { launchChromium, port } from './chromium.mjs';
import { measureStripFit } from './stripfit.mjs';

const PORT = port(4405, 'STAGEMODE_PORT');
const URL = `http://localhost:${PORT}/?debug&look=classic&dpr=0.35`;
const SHOTS = process.env.SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
/** A control: the measure run on a page with a fault in it must read the fault. */
// `part` names which part of a reading the fault must turn red: a fault that also trips some
// other clause (the theme fault takes the attribute away as well as the light) would
// otherwise pass its control on that clause, and the bar the line exists for would never be
// seen to fail.
const control = (name, measured, part = 'ok') => check(`${name} (control: the fault reads as a fault)`, !measured[part], measured.detail);

const notes = [];
async function serve() {
  const proc = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview',
    '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  await new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
    proc.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
    proc.stderr.on('data', (d) => { notes.push(String(d).trim()); });
    proc.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
  });
  return proc;
}
const server = await serve();
const browser = await launchChromium(chromium, { headless: true });
const pageErrors = [];

async function deskPage(w, h, fault = null) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  if (fault) await ctx.addInitScript(fault);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('[data-desk]', { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  return { ctx, page };
}
async function phonePage(query, fault = null) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  if (fault) await ctx.addInitScript(fault);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(`${URL}${query}`, { waitUntil: 'load' });
  for (let i = 0; i < 60 && !(await page.getByTestId('phone-stage').count()) && !(await page.getByTestId('play-screen').count()); i++) await page.waitForTimeout(250);
  await page.waitForTimeout(1200);
  return { ctx, page };
}

/** A fault put in as a style sheet, added once the document has a head. */
const styleFault = (css) => `(() => { const put = () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); }; if (document.head) put(); else document.addEventListener('DOMContentLoaded', put); })();`;

// ── Measures ───────────────────────────────────────────────────────

/**
 * Mean relative luminance (Rec. 709 weights on linearised sRGB) of a
 * screenshot, the box `mask` (CSS px) left out. Decoded in the page through a
 * canvas: no PNG library in the tree, and the browser decodes its own PNG
 * exactly. `scale` is the screenshot's pixels per CSS px.
 */
async function luminance(page, mask, scale = 1) {
  const png = (await page.screenshot()).toString('base64');
  if (SHOTS) fs.writeFileSync(`${SHOTS}/lum-${Date.now()}.png`, Buffer.from(png, 'base64'));
  return page.evaluate(async ({ png, mask, scale }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const m = mask && { x0: mask.x * scale, y0: mask.y * scale, x1: (mask.x + mask.width) * scale, y1: (mask.y + mask.height) * scale };
    let sum = 0; let n = 0;
    for (let y = 0; y < c.height; y += 2) {
      for (let x = 0; x < c.width; x += 2) {
        if (m && x >= m.x0 && x < m.x1 && y >= m.y0 && y < m.y1) continue;
        const i = (y * c.width + x) * 4;
        sum += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
        n++;
      }
    }
    return { mean: n ? sum / n : NaN, n };
  }, { png, mask, scale });
}
const stageAttr = (page) => page.evaluate(() => document.documentElement.dataset.stageMode ?? null);

/** Line 1, the desk: off, on by the strip's switch, off again. */
async function measureLum(page) {
  const mask = await page.getByTestId('desk-preview').boundingBox();
  if (!mask) return { ok: false, detail: 'no desk-preview to mask' };
  const sw = page.getByTestId('desk-stage-mode');
  if (!(await sw.count())) return { ok: false, detail: 'no desk-stage-mode switch on the strip' };
  const before = await stageAttr(page);
  const off = await luminance(page, mask);
  await sw.click(); await page.waitForTimeout(600);
  const attrOn = await stageAttr(page);
  const on = await luminance(page, mask);
  await sw.click(); await page.waitForTimeout(600);
  const back = await luminance(page, mask);
  const attrBack = await stageAttr(page);
  const ratio = on.mean / off.mean;
  const lum = ratio < 1 / 3 && Math.abs(back.mean - off.mean) <= 0.1 * off.mean;
  const ok = attrOn === 'true' && before !== 'true' && attrBack !== 'true' && lum;
  return { ok, lum, detail: `outside the plate (${off.n} samples): off ${off.mean.toFixed(4)}, on ${on.mean.toFixed(4)} (${ratio.toFixed(3)} of off, bar < 0.333), off again ${back.mean.toFixed(4)}; <html data-stage-mode> ${before ?? '-'} → ${attrOn ?? '-'} → ${attrBack ?? '-'}` };
}

/** Line 1, the phone: Stage mode on from More, the chrome outside the plate. */
async function measurePhoneLum(page) {
  // On the phone the plate is the whole screen and the chrome floats on it, so there is no
  // "outside the plate" to mask around. Instead the plate's canvases are hidden for both
  // readings: what is left on the screen is only the app's own paint (the background under
  // the plate, the dock or tray, the strip, the buttons), which is exactly the light Stage mode
  // promises to take down, and the plate's own motion cannot move the number either way.
  // A headless browser has no GPU, so where the plate would be it shows the "needs WebGPU"
  // card (white type, a white button): that card stands in for the plate and goes with it.
  await page.addStyleTag({ content: 'canvas, [data-testid="needs-webgpu"], [data-testid="app-no-webgpu"] { visibility: hidden !important; }' });
  const mask = null;
  // Both readings come at the end of the same path (More opened, then shut), the "off" one
  // without the switch pressed. The skeptic pass's control caught why: read at once on
  // arrival, the first reading took in a bright moment of the phone's start (0.0428 against a
  // settled 0.0091), so it fell to 0.21 of itself with the theme never applied. Read this way,
  // only the switch differs between the two.
  const viaMore = async (press) => {
    await page.getByTestId('phone-open-more').first().tap(); await page.waitForTimeout(500);
    const sw = page.getByTestId('phone-stage-mode').first();
    if (!(await sw.count())) return false;
    if (press) { await sw.tap(); await page.waitForTimeout(600); }
    // Close the sheet the same way a thumb would, so the reading is the screen, not the sheet.
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(500);
    if (await page.getByTestId('phone-stage-mode').first().isVisible().catch(() => false)) {
      await page.getByTestId('phone-open-more').first().tap().catch(() => {}); await page.waitForTimeout(500);
    }
    await page.waitForTimeout(1000);
    return true;
  };
  await page.waitForTimeout(1500);
  if (!(await viaMore(false))) return { ok: false, lum: false, detail: 'no phone-stage-mode tile in More' };
  const off = await luminance(page, mask, 2);
  await viaMore(true);
  // The sheet must be gone before the reading: its scrim over the screen would pass for the
  // room going dark.
  const sheetUp = await page.getByTestId('phone-stage-mode').first().isVisible().catch(() => false);
  const attr = await stageAttr(page);
  const on = await luminance(page, mask, 2);
  const ratio = on.mean / off.mean;
  const lum = ratio < 1 / 3;
  return { ok: attr === 'true' && lum && !sheetUp, lum, detail: `phone chrome with the plate hidden: off ${off.mean.toFixed(4)}, on ${on.mean.toFixed(4)} (${ratio.toFixed(3)} of off, bar < 0.333); <html data-stage-mode> ${attr ?? '-'}; ${off.n} samples${sheetUp ? '; the More sheet was still up' : ''}` };
}

const SLOTS = ['live', 'armed', 'ear', 'wall', 'lost'];
/** One strip with five visible slots: its count and box. */
const stripOn = (page, strip, slot) => page.evaluate(({ strip, slot, SLOTS }) => {
  const shown = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const all = [...document.querySelectorAll(`[data-testid="${strip}"]`)].filter((el) => shown(el) && el.offsetParent !== null);
  const one = all[0];
  const slots = one ? SLOTS.map((k) => { const el = one.querySelector(`[data-testid="${slot}-${k}"]`); return el && shown(el) ? k : null; }).filter(Boolean) : [];
  const r = one?.getBoundingClientRect();
  return { count: all.length, slots, box: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null };
}, { strip, slot, SLOTS });

/** Line 2, the desk: one strip, five slots, the same place on every tab. */
async function measureDeskStrip(page) {
  const seen = [];
  for (const tab of ['perform', 'sequence', 'setup']) {
    await page.getByTestId(`mode-segmented-${tab}`).click(); await page.waitForTimeout(900);
    const up = await page.getByTestId(`${tab}-desk`).count();
    seen.push({ tab, up, ...(await stripOn(page, 'stage-status-strip', 'stage-slot')) });
  }
  await page.getByTestId('mode-segmented-perform').click(); await page.waitForTimeout(600);
  const ref = seen[0].box;
  const still = (b) => b && ref && Math.abs(b.x - ref.x) <= 2 && Math.abs(b.y - ref.y) <= 2 && Math.abs(b.w - ref.w) <= 2 && Math.abs(b.h - ref.h) <= 2;
  const ok = seen.every((s) => s.up && s.count === 1 && s.slots.length === 5 && still(s.box));
  return { ok, detail: seen.map((s) => `${s.tab}: ${s.up ? '' : 'tab not up, '}${s.count} strip, ${s.slots.length} slots${s.box ? ` at ${Math.round(s.box.x)},${Math.round(s.box.y)} ${Math.round(s.box.w)}x${Math.round(s.box.h)}` : ''}`).join('; ') };
}

/** Line 2, the phone: one strip with five slots on Stage and on Play. */
async function measurePhoneStrip(stage, play) {
  const a = await stripOn(stage, 'phone-status-strip', 'phone-slot');
  const b = await stripOn(play, 'phone-status-strip', 'phone-slot');
  const inTray = await play.evaluate(() => !!document.querySelector('[data-testid="play-tray"] [data-testid="phone-status-strip"]'));
  return { ok: a.count === 1 && a.slots.length === 5 && b.count === 1 && b.slots.length === 5 && inTray,
    detail: `Stage: ${a.count} strip, ${a.slots.length} slots; Play: ${b.count} strip, ${b.slots.length} slots${inTray ? ' (in the tray)' : ', not in the tray'}` };
}

/** Line 3, a strip: Live solid, Armed dashed with ▸, Live left of Armed. */
// The slots are looked for inside the one strip that is drawn, and each must have a box: a
// hidden copy elsewhere would otherwise answer, and a zero box passes "left of" on 0 <= 1. The
// ▸ is read from innerText, which leaves out what is not drawn (textContent would keep a ▸
// hidden by display: none).
const measureSlots = (page, slot) => page.evaluate((slot) => {
  const strip = slot === 'stage-slot' ? 'stage-status-strip' : 'phone-status-strip';
  const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.offsetParent !== null; };
  const host = [...document.querySelectorAll(`[data-testid="${strip}"]`)].find(drawn);
  const live = host?.querySelector(`[data-testid="${slot}-live"]`);
  const armed = host?.querySelector(`[data-testid="${slot}-armed"]`);
  if (!live || !armed || !drawn(live) || !drawn(armed)) return { ok: false, detail: `${slot}: ${host ? '' : 'no drawn strip '}${live && drawn(live) ? '' : 'no drawn live slot '}${armed && drawn(armed) ? '' : 'no drawn armed slot'}` };
  const ls = getComputedStyle(live).borderTopStyle; const as = getComputedStyle(armed).borderTopStyle;
  const lr = live.getBoundingClientRect(); const ar = armed.getBoundingClientRect();
  const chevron = armed.innerText.includes('▸'); const liveChevron = live.innerText.includes('▸');
  const ok = ls === 'solid' && as === 'dashed' && chevron && !liveChevron && lr.right <= ar.left + 1 && Math.abs((lr.top + lr.bottom) - (ar.top + ar.bottom)) / 2 <= 4;
  return { ok, detail: `${slot}: live border ${ls}, armed ${as}${chevron ? ' with ▸' : ' without ▸'}${liveChevron ? ' (live has ▸ too)' : ''}; live ends at x ${Math.round(lr.right)}, armed starts at ${Math.round(ar.left)}` };
}, slot);

/** Line 3, the set's chips: live sent by a double-click, next cued by a click. */
async function measureChips(page, fault = null) {
  const chips = page.locator('[data-testid="cue-chips"] button[data-state]');
  const n = await chips.count();
  if (n < 2) return { ok: false, detail: `the set shows ${n} chips; two are needed` };
  await chips.nth(0).dblclick(); await page.waitForTimeout(1200);
  await chips.nth(1).click(); await page.waitForTimeout(800);
  // The chips ease their ring (a transition), so the fault is given time to land before the read.
  if (fault) { await page.evaluate(fault); await page.waitForTimeout(800); }
  return page.evaluate(() => {
    const live = document.querySelector('[data-testid="cue-chips"] button[data-state="live"]');
    const next = document.querySelector('[data-testid="cue-chips"] button[data-state="next"]');
    if (!live || !next) return { ok: false, detail: `after a double-click and a click: ${live ? 'a live chip' : 'no live chip'}, ${next ? 'a next chip' : 'no next chip'}` };
    const badge = (chip, kind) => chip.parentElement.querySelector(`[data-chip-badge="${kind}"]`);
    const quarter = (chip, b) => {
      if (!b) return 'none';
      const c = chip.getBoundingClientRect(); const r = b.getBoundingClientRect();
      const x = (r.left + r.right) / 2; const y = (r.top + r.bottom) / 2;
      return `${y < (c.top + c.bottom) / 2 ? 'top' : 'bottom'}-${x < (c.left + c.right) / 2 ? 'left' : 'right'}`;
    };
    const ls = getComputedStyle(live); const ns = getComputedStyle(next);
    const lb = badge(live, 'live'); const nb = badge(next, 'next');
    const lq = quarter(live, lb); const nq = quarter(next, nb);
    // Every chip wears a faint ring (ring-1, white at 10%), so "has a box-shadow" says nothing:
    // live's ring must differ from a chip that is neither live nor next.
    const idle = document.querySelector('[data-testid="cue-chips"] button[data-state]:not([data-state="live"]):not([data-state="next"])');
    const idleShadow = idle ? getComputedStyle(idle).boxShadow : null;
    const ring = !!idle && ls.boxShadow && ls.boxShadow !== 'none' && ls.boxShadow !== idleShadow;
    const ok = ring && ls.outlineStyle !== 'dashed' && ns.outlineStyle === 'dashed' && lq === 'top-left' && nq === 'bottom-right' && (nb?.textContent ?? '').includes('▸') && !(lb?.textContent ?? '').includes('▸');
    return { ok, detail: `live chip: ${ring ? 'its own ring' : idle ? 'no ring of its own' : 'no idle chip to compare'}, outline ${ls.outlineStyle}, badge ${lq}; next chip: outline ${ns.outlineStyle}, badge ${nq}${(nb?.textContent ?? '').includes('▸') ? ' ▸' : ' without ▸'}` };
  });
}

/** Line 3, the plate bar: filled in Live, a dashed ring in Preview. */
async function measurePlateBar(page) {
  const read = () => page.evaluate(() => {
    const el = document.querySelector('[data-plate-shape]');
    if (!el) return null;
    const s = getComputedStyle(el);
    return { border: s.borderTopStyle, bg: s.backgroundColor };
  });
  const clear = (c) => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
  await page.getByTestId('plate-mode-segmented-preview').click(); await page.waitForTimeout(500);
  const preview = await read();
  await page.getByTestId('plate-mode-segmented-live').click(); await page.waitForTimeout(500);
  const live = await read();
  if (!preview || !live) return { ok: false, detail: 'no plate-bar mark' };
  const ok = !clear(live.bg) && live.border !== 'dashed' && clear(preview.bg) && preview.border === 'dashed';
  return { ok, detail: `Live: fill ${live.bg}, border ${live.border}; Preview: fill ${preview.bg}, border ${preview.border}` };
}

// ── Faults for the controls ─────────────────────────────────────────
const FAULT = {
  // The switch flips the setting, the attribute never lands: the theme stays day.
  // Observe the document, not documentElement: an init script runs before <html> exists.
  theme: `new MutationObserver(() => { const h = document.documentElement; if (h && h.dataset.stageMode) delete h.dataset.stageMode; }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-stage-mode'] });`,
  strip: styleFault('[data-testid="sequence-desk"] [data-testid="stage-status-strip"], [data-testid="play-tray"] [data-testid="phone-status-strip"] { display: none !important; }'),
  // Hidden on the Stage screen only: the fault is loaded into the Stage page alone.
  stripStage: styleFault('[data-testid="phone-status-strip"] { display: none !important; }'),
  // The three ways Armed is told from Live, each broken alone, so each clause is seen to fail.
  slotBorder: styleFault('[data-testid="stage-slot-armed"], [data-testid="phone-slot-armed"] { border-style: solid !important; }'),
  slotOrder: styleFault('[data-testid="stage-slot-armed"], [data-testid="phone-slot-armed"] { order: -1 !important; }'),
  slotGlyph: styleFault('[data-testid="stage-slot-armed"] > :first-child, [data-testid="phone-slot-armed"] > :first-child { display: none !important; }'),
  chips: styleFault('[data-testid="cue-chips"] button[data-state="next"] { outline-style: solid !important; } [data-chip-badge="next"] { top: -2px !important; left: -2px !important; bottom: auto !important; right: auto !important; }'),
  // Run in the page after the clicks: live's ring made the same as an idle chip's.
  liveRing: `(() => { const c = [...document.querySelectorAll('[data-testid="cue-chips"] button[data-state]')]; const live = c.find((b) => b.dataset.state === 'live'); const idle = c.find((b) => b.dataset.state !== 'live' && b.dataset.state !== 'next'); if (live && idle) live.style.setProperty('box-shadow', getComputedStyle(idle).boxShadow, 'important'); })()`,
  // Line 2c's faults: the Live slot squeezed to 40 px, so its name is cut at any width; and
  // the category words kept on screen under 520 px (sr-only undone), the strip's narrow form
  // taken away, which at 1024 cuts the slots again as main did.
  slotNarrow: styleFault('[data-testid="stage-slot-live"], [data-testid="phone-slot-live"] { max-width: 40px !important; }'),
  slotLost: styleFault('[data-testid="stage-slot-lost"] { max-width: 9px !important; }'),
  slotWords: styleFault('[data-testid="stage-status-strip"] .sr-only { position: static !important; width: auto !important; height: auto !important; clip: auto !important; clip-path: none !important; overflow: visible !important; white-space: nowrap !important; margin: 0 !important; }'),
  plate: styleFault('[data-plate-shape] { border: 1px solid currentColor !important; background: var(--color-live) !important; }'),
};

try {
  // ── Line 1: the theme darkens what is not the plate ─────────────
  {
    const { ctx, page } = await deskPage(1440, 900);
    const m = await measureLum(page);
    check('1. lum: at 1440x900, Stage mode on leaves under a third of the light outside the plate, and off brings it back', m.ok, m.detail);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/desk-1440.png` });
    await ctx.close();
    const bad = await deskPage(1440, 900, FAULT.theme);
    control('1. lum, the switch with the theme never applied', await measureLum(bad.page), 'lum');
    await bad.ctx.close();
  }
  {
    const { ctx, page } = await phonePage('&play=0');
    const m = await measurePhoneLum(page);
    check('1b. lum, phone: Stage mode from More leaves under a third of the light in the phone\'s chrome', m.ok, m.detail);
    await ctx.close();
    const bad = await phonePage('&play=0', FAULT.theme);
    control('1b. lum, phone, the theme never applied', await measurePhoneLum(bad.page), 'lum');
    await bad.ctx.close();
  }

  // ── Lines 2 and 3 on the desk ───────────────────────────────────
  {
    const { ctx, page } = await deskPage(1440, 900);
    const s = await measureDeskStrip(page);
    check('2. strip: one status strip with its five slots, in one place, on Perform, Sequence and Setup', s.ok, s.detail);
    const sl = await measureSlots(page, 'stage-slot');
    check('3. shape, desk strip: Live solid and left, Armed dashed with ▸ and right', sl.ok, sl.detail);
    const pb = await measurePlateBar(page);
    check('3b. shape, plate bar: the mark is filled in Live and a dashed ring in Preview', pb.ok, pb.detail);
    const ch = await measureChips(page);
    check('3c. shape, the set\'s chips: live a ring with its badge top-left, next a dashed outline with ▸ bottom-right', ch.ok, ch.detail);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/desk-cued.png` });
    await ctx.close();

    const b1 = await deskPage(1440, 900, FAULT.strip);
    control('2. strip, hidden on Sequence', await measureDeskStrip(b1.page));
    await b1.ctx.close();
    for (const [f, what] of [['slotBorder', 'Armed drawn solid'], ['slotOrder', 'Armed first'], ['slotGlyph', 'Armed without ▸']]) {
      const b2 = await deskPage(1440, 900, FAULT[f]);
      control(`3. shape, desk strip, ${what}`, await measureSlots(b2.page, 'stage-slot'));
      await b2.ctx.close();
    }
    const b3 = await deskPage(1440, 900, FAULT.plate);
    control('3b. shape, plate bar filled in both', await measurePlateBar(b3.page));
    await b3.ctx.close();
    const b4 = await deskPage(1440, 900, FAULT.chips);
    control('3c. shape, the next chip\'s outline solid and its badge top-left', await measureChips(b4.page));
    await b4.ctx.close();
    const b5 = await deskPage(1440, 900);
    control('3c. shape, the live chip\'s ring the same as an idle chip\'s', await measureChips(b5.page, FAULT.liveRing));
    await b5.ctx.close();
  }

  // ── Line 2c: the strip fits a 1280 and a 1024 window, and the phone ──
  {
    const fit = (page, phone = false) => measureStripFit(page, phone ? { strip: 'phone-status-strip', slot: 'phone-slot' } : { strip: 'stage-status-strip', slot: 'stage-slot' });
    for (const [w, h] of [[1280, 800], [1024, 768]]) {
      const { ctx, page } = await deskPage(w, h);
      const m = await fit(page);
      check(`2c. fit: at ${w}x${h} no slot in the desk strip is cut`, m.ok, m.detail);
      if (SHOTS) await page.getByTestId('stage-status-strip').screenshot({ path: `${SHOTS}/strip-${w}.png` }).catch(() => {});
      await ctx.close();
    }
    const st = await phonePage('&play=0');
    const pm = await fit(st.page, true);
    check('2c. fit, phone: no slot in the Stage screen\'s strip is cut', pm.ok, pm.detail);
    await st.ctx.close();

    const b1 = await deskPage(1280, 800, FAULT.slotNarrow);
    control('2c. fit at 1280, the Live slot squeezed to 40 px', await fit(b1.page));
    await b1.ctx.close();
    const b2 = await deskPage(1024, 768, FAULT.slotWords);
    control('2c. fit at 1024, the category words kept on screen', await fit(b2.page));
    await b2.ctx.close();
    const b4 = await deskPage(1280, 800, FAULT.slotLost);
    control('2c. fit at 1280, Lost squeezed to 9 px, its inline "None" clipped by the row', await fit(b4.page));
    await b4.ctx.close();
    const b3 = await phonePage('&play=0', FAULT.slotNarrow);
    control('2c. fit, phone, the Live slot squeezed to 40 px', await fit(b3.page, true));
    await b3.ctx.close();
  }

  // ── Lines 2 and 3 on the phone ──────────────────────────────────
  {
    const st = await phonePage('&play=0');
    const pl = await phonePage('');
    const s = await measurePhoneStrip(st.page, pl.page);
    check('2b. strip, phone: one status strip with its five slots on Stage and on Play', s.ok, s.detail);
    for (const [name, page] of [['Stage', st.page], ['Play', pl.page]]) {
      const m = await measureSlots(page, 'phone-slot');
      check(`3d. shape, phone strip on ${name}: Live solid and left, Armed dashed with ▸ and right`, m.ok, m.detail);
    }
    if (SHOTS) { await st.page.screenshot({ path: `${SHOTS}/phone-stage.png` }); await pl.page.screenshot({ path: `${SHOTS}/phone-play.png` }); }
    await st.ctx.close(); await pl.ctx.close();

    const bs = await phonePage('&play=0', FAULT.strip);
    const bp = await phonePage('', FAULT.strip);
    control('2b. strip, phone, hidden on Play', await measurePhoneStrip(bs.page, bp.page));
    await bs.ctx.close(); await bp.ctx.close();
    const bs2 = await phonePage('&play=0', FAULT.stripStage);
    const bp2 = await phonePage('');
    control('2b. strip, phone, hidden on Stage', await measurePhoneStrip(bs2.page, bp2.page));
    await bs2.ctx.close(); await bp2.ctx.close();
    for (const [f, what] of [['slotBorder', 'Armed drawn solid'], ['slotOrder', 'Armed first'], ['slotGlyph', 'Armed without ▸']]) {
      const bq = await phonePage('', FAULT[f]);
      control(`3d. shape, phone strip, ${what}`, await measureSlots(bq.page, 'phone-slot'));
      await bq.ctx.close();
    }
  }
  check('no page error on any page', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | ').slice(0, 300));
} finally {
  await browser.close();
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone */ }
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
