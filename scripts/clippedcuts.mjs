// Clipped controls outside 55-13's targets (PLAN 55-13c,
// docs/plan/needs/55-13c-clipped-elsewhere.md).
//
//   npm run clippedcuts                 build, then walk the four listed places
//   node scripts/clippedcuts.mjs        on the site already in dist/
//
// What was reported. 55-13b's whole-word pass in `scripts/readable.mjs` held
// bottle names, dials and panel titles whole, and printed a non-failing note
// for real cuts it found elsewhere on main:
//   1. Settings sheet label column (desk 1440x900): long slider labels
//      truncated in the narrow label column ("Spin From Music", "Evaporation
//      Rate", "Soap Breakdown", "Magnet Strength", "Liesegang Rings",
//      "Turbulence Scale", "Turbulence Detail", "Dye Index Boost", "Layer
//      Scale Variety", "Background Loop", "Light Through Dye", "Moiré Spin
//      (rpm)", "Moiré Gap (mm)", "Chromatic Aberration", "Center Gravity
//      (Concave)").
//   2. Patch bay envelope rows (Settings > patches, desk 1440x900): "Envelope
//      1/2 Attack" and "Envelope 1/2 Decay" truncated in their two-column cards.
//   3. Phone pads (Motion / play sheet, phone 390x844): Splatter, Alcohol,
//      Ferrofluid and the other pad/picker captions across all three layouts.
//   4. Phone DAW line (More sheet, phone 390x844): `phone-daw-status`
//      ("Audio, transport and 32 slots from Logic or Live") truncated beside
//      the DAW switch.
//
// What it measures. Using the same browser geometry as `readable.mjs` (own-box
// overflow on hidden/clip axes, glyph-ink bounds via canvas `measureText`
// against clipping ancestors, and Range client rects for mid-word breaks while
// honouring hyphens and soft hyphens U+00AD from 55-47d), it proves itself on
// a synthetic page first, then walks each listed place at its listed window
// size and asserts zero clipped controls and a real census of the named
// labels, plus that Settings stays within its horizontal and three-screen
// depth bounds.

import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4413, 'CLIPPEDCUTS_PORT');
const BASE = `http://localhost:${PORT}`;
const SHOW = `${BASE}/?look=classic&dpr=0.35&play=0`;

const NAMED_SETTINGS_LABELS = [
  'Spin From Music',
  'Evaporation Rate',
  'Soap Breakdown',
  'Magnet Strength',
  'Liesegang Rings',
  'Turbulence Scale',
  'Turbulence Detail',
  'Dye Index Boost',
  'Layer Scale Variety',
  'Background Loop',
  'Light Through Dye',
  'Moiré Spin (rpm)',
  'Moiré Gap (mm)',
  'Chromatic Aberration',
  'Center Gravity (Concave)',
];

const NAMED_ENVELOPE_LABELS = [
  'Envelope 1 Attack',
  'Envelope 1 Decay',
  'Envelope 2 Attack',
  'Envelope 2 Decay',
];

const NAMED_PAD_CAPTIONS = ['Splatter', 'Alcohol', 'Ferrofluid'];
const PAD_LAYOUTS = ['tools-colours', 'liquids-colours', 'liquids-tools'];

let pass = 0;
let fails = 0;
const check = (name, ok, detail = '') => {
  if (ok) pass += 1;
  else fails += 1;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stopServer);

const browser = await launchChromium(chromium, { headless: true });

/**
 * Walk every drawn text element inside `scope` (a CSS selector, or `document.body`)
 * and report any label clipped by its own box, clipped by an ancestor box, or
 * broken mid-word (allowing spaces, slashes, dots, hyphens and soft hyphens).
 */
function measureClips({ scope = 'body', exclude = null } = {}) {
  const root = document.querySelector(scope);
  if (!root) return { found: false, judged: 0, texts: [], clipped: [] };
  const CLIP = new Set(['hidden', 'clip']);
  const pen = document.createElement('canvas').getContext('2d');

  const drawn = (el) => {
    if (el.closest('[aria-hidden="true"], canvas, svg')) return false;
    if (exclude && el.closest(exclude)) return false;
    if (!el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })) return false;
    const r = el.getBoundingClientRect();
    if (r.width * r.height < 4) return false;
    const cs = getComputedStyle(el);
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return false;
    return true;
  };

  const inkOf = (el, cs) => {
    pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    let ink = null;
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !n.nodeValue.trim()) continue;
      const m = pen.measureText(n.nodeValue.trim());
      const fa = m.fontBoundingBoxAscent;
      const fd = m.fontBoundingBoxDescent;
      if (![fa, fd, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].every(Number.isFinite)) {
        throw new Error('clippedcuts: canvas measureText gave no font metrics');
      }
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const q of r.getClientRects()) {
        if (q.width < 0.5) continue;
        const base = q.top + (q.height - (fa + fd)) / 2 + fa;
        const box = {
          left: q.left,
          right: q.right,
          top: base - m.actualBoundingBoxAscent,
          bottom: base + m.actualBoundingBoxDescent,
        };
        ink = ink
          ? {
            left: Math.min(ink.left, box.left),
            right: Math.max(ink.right, box.right),
            top: Math.min(ink.top, box.top),
            bottom: Math.max(ink.bottom, box.bottom),
          }
          : box;
      }
    }
    return ink;
  };

  const inner = (a) => {
    const b = a.getBoundingClientRect();
    const x0 = b.left + a.clientLeft;
    const y0 = b.top + a.clientTop;
    return { x0, y0, x1: x0 + a.clientWidth, y1: y0 + a.clientHeight };
  };

  const past = (a, r, cs = getComputedStyle(a)) => {
    const cx = CLIP.has(cs.overflowX);
    const cy = CLIP.has(cs.overflowY);
    if (!cx && !cy) return 0;
    const { x0, y0, x1, y1 } = inner(a);
    if ((cx && (r.right <= x0 || r.left >= x1)) || (cy && (r.bottom <= y0 || r.top >= y1))) return null;
    return Math.max(
      cx ? Math.max(x0 - r.left, r.right - x1) : 0,
      cy ? Math.max(y0 - r.top, r.bottom - y1) : 0,
    );
  };

  const cutBy = (el, r) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'inline') continue;
      const p = past(a, r, cs);
      if (p === null) return 0;
      if (p > 1) return p;
      const sx = /auto|scroll/.test(cs.overflowX);
      const sy = /auto|scroll/.test(cs.overflowY);
      if (!sx && !sy) continue;
      const { x0, y0, x1, y1 } = inner(a);
      r = {
        left: sx ? Math.max(r.left, x0) : r.left,
        right: sx ? Math.min(r.right, x1) : r.right,
        top: sy ? Math.max(r.top, y0) : r.top,
        bottom: sy ? Math.min(r.bottom, y1) : r.bottom,
      };
      if (r.right <= r.left || r.bottom <= r.top) return 0;
    }
    return 0;
  };

  // A break at a space, slash, middle dot, hyphen or soft hyphen (U+00AD,
  // 55-47d's syllable hyphenation) is an intentional line break; breaking a
  // bare run of letters across two lines is a mid-word break. Measuring each
  // character's final client rect avoids Blink attaching a preceding soft
  // hyphen's line-1 glyph rect to the start of the syllable on line 2.
  const brokenWord = (el, fontPx) => {
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE) continue;
      for (const m of n.nodeValue.matchAll(/[^\s\-‐–—\u00ad/·]{2,}/g)) {
        const tops = [];
        for (let i = m.index; i < m.index + m[0].length; i++) {
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + 1);
          const rects = [...r.getClientRects()].filter((q) => q.width > 0.5);
          if (rects.length) tops.push(rects[rects.length - 1].top);
        }
        if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > fontPx * 0.5) return m[0];
      }
    }
    return null;
  };

  const label = (el) => {
    const id = el.closest('[data-testid]')?.dataset.testid ?? el.tagName.toLowerCase();
    const raw = (el.innerText || el.getAttribute('aria-label') || el.value || '').replaceAll('\u00ad', '').replace(/\s+/g, ' ').trim();
    return `${id} "${raw.slice(0, 48)}"`;
  };

  const seen = new Set();
  const texts = [];
  const clipped = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim() || !n.parentElement || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(n.parentElement.tagName)) continue;
    const el = n.parentElement;
    if (seen.has(el) || !drawn(el)) continue;
    seen.add(el);
    const cleanText = (el.textContent || '').replaceAll('\u00ad', '').replace(/\s+/g, ' ').trim();
    if (cleanText) texts.push(cleanText);
    const cs = getComputedStyle(el);
    const ink = inkOf(el, cs);
    const b = el.getBoundingClientRect();
    const y0 = b.top + el.clientTop;
    const y1 = y0 + el.clientHeight;
    const box = cs.display !== 'inline';
    let why = null;
    if ((box && CLIP.has(cs.overflowX) && el.scrollWidth > el.clientWidth + 1)
      || (box && CLIP.has(cs.overflowY) && ink && Math.max(y0 - ink.top, ink.bottom - y1) > 1)) {
      why = `cut, ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`;
    } else {
      const p = ink ? cutBy(el, ink) : 0;
      if (p) why = `cut ${p.toFixed(0)} px by the box around it`;
      else {
        const w = brokenWord(el, parseFloat(cs.fontSize));
        if (w) why = `"${w}" broken mid-word`;
      }
    }
    if (why) clipped.push(`${label(el)} ${why}`);
  }
  return { found: true, judged: seen.size, texts, clipped };
}

async function openPage({ width, height, touch = false, ready }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto(SHOW, { waitUntil: 'load' });
  await page.getByTestId(ready).first().waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(1000);
  return { ctx, page };
}

try {
  // ── 1. Self-test: proves the detector catches every kind of cut and passes whole labels ──
  {
    const ctx = await browser.newContext({ viewport: { width: 600, height: 400 } });
    const page = await ctx.newPage();
    await page.setContent(`<body style="background:#000;color:#fff;font:13px sans-serif">
      <div style="width:70px"><span data-testid="cut" style="display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Evaporation Rate</span></div>
      <div style="width:60px;overflow:hidden;white-space:nowrap"><span data-testid="boxcut" style="display:inline-block">Chromatic Aberration</span></div>
      <div data-testid="broke" style="width:44px;overflow-wrap:anywhere">Iridescence</div>
      <div style="width:180px"><span data-testid="whole" style="display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Evaporation Rate</span></div>
      <div style="width:76px"><span data-testid="wrapped" style="display:block;line-height:1.25">Envelope 1 Attack</span></div>
      <div style="width:39px;overflow:hidden;font-size:12px;line-height:1"><span data-testid="softhyphen" style="display:block">Splat\u00adter</span></div>
      <div style="width:24px;overflow:hidden;font-size:12px;line-height:1"><span data-testid="softhyphencut" style="display:block;overflow:hidden">Splat\u00adter</span></div>
      <div style="width:60px;height:12px;overflow:hidden;font-size:12px;line-height:12px"><span data-testid="tight">Drop</span></div>
    </body>`);
    const m = await page.evaluate(measureClips, { scope: 'body' });
    const ids = [...new Set(m.clipped.map((s) => s.split(' ')[0]))].sort().join(',');
    check('self-test: catches truncated, ancestor-clipped and mid-word-broken labels, passes wrapped and soft-hyphenated whole words',
      ids === 'boxcut,broke,cut,softhyphencut' && m.judged === 8,
      `clipped: ${ids || 'none'} (${m.clipped.length} of ${m.judged})`);
    await ctx.close();
  }

  // ── 2 & 3. Desk 1440×900: Settings sheet label column + Patch bay envelope rows ──
  {
    const { ctx, page } = await openPage({ width: 1440, height: 900, ready: 'perform-desk' });
    await page.getByTestId('open-all-settings').first().click();
    await page.getByTestId('settings-panel').first().waitFor({ state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(600);

    const rail = await page.locator('[data-testid^="settings-nav-"]').evaluateAll((els) => els.map((e) => e.dataset.testid));
    const settingsCut = [];
    const envelopeCut = [];
    const seenTexts = new Set();
    const seenEnvelopeTexts = new Set();
    let maxWide = 0;
    let deepest = 0;
    let deepestSec = '';

    for (const id of rail) {
      const sec = id.replace('settings-nav-', '');
      await page.getByTestId(id).first().click();
      await page.waitForTimeout(250);
      const dims = await page.evaluate(() => {
        const pane = document.querySelector('[data-testid="settings-panel"] [data-testid="settings-rail"] + div')
          ?? document.querySelector('[data-testid="settings-panel"] .overflow-y-auto');
        if (!pane) return null;
        return { wide: pane.scrollWidth - pane.clientWidth, ratio: pane.scrollHeight / Math.max(1, pane.clientHeight) };
      });
      if (dims) {
        maxWide = Math.max(maxWide, dims.wide);
        if (dims.ratio > deepest) { deepest = dims.ratio; deepestSec = sec; }
      }
      const m = await page.evaluate(measureClips, {
        scope: '[data-testid="settings-panel"] section[data-section]:not(.hidden)',
        exclude: sec === 'patches' ? '[data-testid="env-row-1"], [data-testid="env-row-2"]' : null,
      });
      for (const t of m.texts) seenTexts.add(t);
      for (const c of m.clipped) settingsCut.push(`${sec}: ${c}`);

      if (sec === 'patches') {
        for (const row of ['env-row-1', 'env-row-2']) {
          const em = await page.evaluate(measureClips, { scope: `[data-testid="${row}"]` });
          for (const t of em.texts) seenEnvelopeTexts.add(t);
          for (const c of em.clipped) envelopeCut.push(`${row}: ${c}`);
        }
      }
    }

    const missingSettings = NAMED_SETTINGS_LABELS.filter((name) => !seenTexts.has(name));
    check('desk 1440×900 Settings sheet: every rail section walked and all 15 named long labels read',
      rail.length >= 16 && missingSettings.length === 0,
      `${rail.length} sections, ${NAMED_SETTINGS_LABELS.length - missingSettings.length}/${NAMED_SETTINGS_LABELS.length} named labels${missingSettings.length ? `; missing: ${missingSettings.join(', ')}` : ''}`);

    check('desk 1440×900 Settings sheet: zero clipped labels across every section (55-13c)',
      settingsCut.length === 0,
      settingsCut.length ? `${settingsCut.length} clipped: ${settingsCut.slice(0, 6).join(' | ')}${settingsCut.length > 6 ? ` (+${settingsCut.length - 6} more)` : ''}` : `0 clipped across ${rail.length} sections`);

    const missingEnv = NAMED_ENVELOPE_LABELS.filter((name) => !seenEnvelopeTexts.has(name));
    check('desk 1440×900 Settings > patches envelope rows: all 4 envelope labels read and zero clipped (55-13c)',
      missingEnv.length === 0 && envelopeCut.length === 0,
      `${NAMED_ENVELOPE_LABELS.length - missingEnv.length}/${NAMED_ENVELOPE_LABELS.length} read, ${envelopeCut.length} clipped${envelopeCut.length ? `: ${envelopeCut.join(' | ')}` : ''}`);

    check('desk 1440×900 Settings sheet: no horizontal overflow and every section stays under 3 screens deep',
      maxWide <= 2 && deepest < 3,
      `maxWide ${maxWide} px, deepest ${deepest.toFixed(2)} screens (${deepestSec})`);

    await ctx.close();
  }

  // ── 4. Phone 390×844: Phone pads (Motion / play sheet, all 3 layouts) ──
  {
    const { ctx, page } = await openPage({ width: 390, height: 844, touch: true, ready: 'phone-stage' });
    await page.getByTestId('phone-open-play').first().tap();
    await page.getByTestId('phone-sheet-play').first().waitFor({ state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(400);

    const padCut = [];
    const seenPads = new Set();
    let layoutsWalked = 0;

    for (const layout of PAD_LAYOUTS) {
      const btn = page.getByTestId(`phone-pads-layout-${layout}`);
      if (!(await btn.count())) continue;
      await btn.tap();
      await page.waitForTimeout(250);
      if ((await btn.getAttribute('aria-checked')) === 'true') layoutsWalked += 1;
      const m = await page.evaluate(measureClips, { scope: '[data-testid="phone-pads"]' });
      for (const t of m.texts) seenPads.add(t);
      for (const c of m.clipped) padCut.push(`${layout}: ${c}`);
    }

    const missingPads = NAMED_PAD_CAPTIONS.filter((name) => !seenPads.has(name));
    check('phone 390×844 Motion (play) sheet pads: all 3 layouts walked, named pads read and zero clipped (55-13c)',
      layoutsWalked === 3 && missingPads.length === 0 && padCut.length === 0,
      `${layoutsWalked}/3 layouts, ${NAMED_PAD_CAPTIONS.length - missingPads.length}/${NAMED_PAD_CAPTIONS.length} named pads, ${padCut.length} clipped${padCut.length ? `: ${padCut.slice(0, 6).join(' | ')}` : ''}`);

    await ctx.close();
  }

  // ── 5. Phone 390×844: Phone DAW line (More sheet) ──
  {
    const { ctx, page } = await openPage({ width: 390, height: 844, touch: true, ready: 'phone-stage' });
    await page.getByTestId('phone-open-more').first().tap();
    await page.getByTestId('phone-sheet-more').first().waitFor({ state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(400);

    await page.getByTestId('phone-daw-status').first().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(200);
    const dawText = await page.getByTestId('phone-daw-status').first().innerText().catch(() => '');
    const m = await page.evaluate(measureClips, { scope: '[data-testid="phone-daw-bridge"]' });
    const more = await page.evaluate(measureClips, { scope: '[data-testid="phone-sheet-more"]' });

    check('phone 390×844 More sheet DAW line: phone-daw-status read whole and zero clipped in DAW bridge and More sheet (55-13c)',
      dawText.trim().length > 0 && m.clipped.length === 0 && more.clipped.length === 0,
      `daw="${dawText.trim()}", ${m.clipped.length} clipped in DAW bridge, ${more.clipped.length} clipped in More sheet${more.clipped.length ? `: ${more.clipped.slice(0, 4).join(' | ')}` : ''}`);

    await ctx.close();
  }
} finally {
  await browser.close();
}

const total = pass + fails;
console.log(`\n${pass}/${total} checks passed`);
process.exit(fails ? 1 : 0);
