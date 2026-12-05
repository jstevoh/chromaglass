#!/usr/bin/env node
/**
 * The Flash Limit off by default, and the photosensitivity warning at the
 * start of a show in its place (PLAN 14r-7).
 *
 *   npm run showwarning
 *
 * What was decided: the flash guard shipped on by default on 2026-11-29 and
 * the owner turned it off by default that morning, with a warning at the
 * start of shows instead. Two things can go wrong with that and this holds
 * both:
 *
 *   default     the Flash Limit is off in a fresh config and in one read
 *               from a URL, a cast message or a patch that does not say;
 *   migrate     a config stored before the change (no version, or version 1)
 *               reads with the guard off whatever it says, because every one
 *               of them says `true`: it was the default when it was saved.
 *               A version-2 config keeps the switch where it was put, either
 *               way, and saving writes version 2. A show kit's config goes
 *               through the same two doors. Without this line the new
 *               default reaches only machines that never set up a wall.
 *   setting     `showWarning` is on by default and is the show's, not a
 *               look's (in RIG_KEYS, so a Go never switches it);
 *   cue         the card goes up once as the stream goes on air or a take
 *               starts, never with the switch off, never on a reconnect;
 *   timing      it is up and fully shown for its hold, gone after;
 *   drawn       in Chromium, on 1280×720 and a 1080×1920 portrait, over a
 *               bright cream plate and over pure white: the card is centred
 *               in the top third, inside the width, the plate outside its
 *               band untouched, the letters really drawn, and white on the
 *               band at 4.5 : 1 or better (WCAG's body-text contrast) even
 *               over white; nothing at all at alpha 0;
 *   wired       the app's hook on the Live Show's phase and the recorder,
 *               the screen's layer and the stream's stage both draw it, and
 *               the desk and the phone each have the switch.
 *
 * About five seconds; no GPU.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
// Comments out, so a sentence about a call is never taken for the call.
const src = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');

const out = await bundle('src/lib/outputConfig.ts');
const warn = await bundle('src/lib/showWarning.ts');
const { DEFAULT_SETTINGS } = await bundle('src/types.ts');
const { RIG_KEYS } = await bundle('src/lib/lookFade.ts');

// ── default ──
check('the Flash Limit is off in a fresh config and in one that does not say',
  out.DEFAULT_OUTPUT.flashGuard === false && out.normalizeOutput({}).flashGuard === false && out.normalizeOutput(null).flashGuard === false
    && out.normalizeOutput({ flashGuard: true }).flashGuard === true && out.normalizeOutput({ flashGuard: 'yes' }).flashGuard === false,
  `default ${out.DEFAULT_OUTPUT.flashGuard}, {} ${out.normalizeOutput({}).flashGuard}, {true} ${out.normalizeOutput({ flashGuard: true }).flashGuard}`);

// ── migrate ──
{
  const old = { ...out.DEFAULT_OUTPUT, flashGuard: true, gain: 1.4 };
  const cases = [
    ['a config saved before versions, guard on', out.outputFromStore(old).flashGuard, false],
    ['and its other settings kept', out.outputFromStore(old).gain, 1.4],
    ['version 1, guard on', out.outputFromStore({ ...old, v: 1 }).flashGuard, false],
    ['version 2, guard on (chosen since)', out.outputFromStore({ ...old, v: 2 }).flashGuard, true],
    ['version 2, guard off', out.outputFromStore({ ...old, flashGuard: false, v: 2 }).flashGuard, false],
    ['saving stamps version 2', out.outputForStore(old).v, out.OUTPUT_STORE_VERSION],
    ['and a saved yes reads back as yes', out.outputFromStore(JSON.parse(JSON.stringify(out.outputForStore(old)))).flashGuard, true],
    ['saving never keeps the wall test', 'test' in out.outputForStore({ ...old, test: { pattern: true, identifyUntil: 0 } }), false],
    ['nothing stored at all', out.outputFromStore(null).flashGuard, false],
  ];
  const bad = cases.filter(([, got, want]) => got !== want).map(([n, got, want]) => `${n}: ${got}, want ${want}`);
  check('a stored config from before 2026-11-29 reads with the guard off once; one saved since keeps its switch', bad.length === 0 && out.OUTPUT_STORE_VERSION === 2,
    bad.join('; ') || `${cases.length} cases`);
  const load = src('src/lib/outputConfig.ts');
  const wired = [];
  if (!/return raw \? outputFromStore\(JSON\.parse\(raw\)\)/.test(load)) wired.push('loadOutput does not read through outputFromStore');
  if (!/localStorage\.setItem\(OUTPUT_KEY, JSON\.stringify\(outputForStore\(o\)\)\)/.test(load)) wired.push('saveOutput does not write through outputForStore');
  /*
    The show kit's half, by running it, not by grepping it. Until 2026-12-04
    the kit read and wrote the output config itself, so this line grepped its
    source for outputForStore on the way out and outputFromStore on the way
    in. The whole-show backup (54n-2, #1175) rewrote the kit as a copy of the
    stores' own strings: the projector's layout leaves as the string saveOutput
    stored (stamped, so its version travels) and comes back as that string
    into the same key, where loadOutput's outputFromStore reads it like any
    other. The migration still holds on that path, but the grep no longer
    matched anything, and main's browser shard read red from #1175 on.
    So the kit is driven here as the desk drives it: a machine's store with
    the layout as each era saved it, backed up to text, read back and restored
    into an empty store, then read the way loadOutput reads. A config from
    before the change must come back with its guard off, one chosen since must
    keep it on, and a first kit (#1114, values not strings) must migrate too.
    A kit that dropped the key, or wrote a parsed config without its stamp,
    or skipped outputFromStore on the way back, fails one of the three.
  */
  const kit = await bundle('src/lib/showKit.ts');
  const memStore = (init = {}) => {
    const m = new Map(Object.entries(init));
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  };
  const throughKit = (stored) => {
    const from = memStore({ [out.OUTPUT_KEY]: stored });
    const text = JSON.stringify(kit.backupOf(from, null, new Date(0), 'check'));
    const to = memStore();
    kit.restoreInto(kit.readBackup(text), to);
    const raw = to.getItem(out.OUTPUT_KEY);
    return raw ? out.outputFromStore(JSON.parse(raw)) : null;
  };
  const firstKit = (() => {
    const to = memStore();
    kit.restoreInto(kit.readBackup(JSON.stringify({ format: kit.SHOW_KIT_FORMAT, version: 1, outputConfig: old })), to);
    const raw = to.getItem(out.OUTPUT_KEY);
    return raw ? out.outputFromStore(JSON.parse(raw)) : null;
  })();
  const oldBack = throughKit(JSON.stringify(old));
  const chosenBack = throughKit(JSON.stringify(out.outputForStore(old)));
  if (!kit.BACKUP_KEYS.some((k) => k.key === out.OUTPUT_KEY)) wired.push('a show kit does not carry the projector\'s layout');
  if (oldBack?.flashGuard !== false || oldBack?.gain !== 1.4) wired.push(`a pre-change layout through a kit reads guard ${oldBack?.flashGuard}, gain ${oldBack?.gain}, want false, 1.4`);
  if (chosenBack?.flashGuard !== true) wired.push(`a layout saved since through a kit reads guard ${chosenBack?.flashGuard}, want true`);
  if (firstKit?.flashGuard !== false) wired.push(`a first kit's layout reads guard ${firstKit?.flashGuard}, want false`);
  check('storage and show kits both go through the migration', wired.length === 0,
    wired.join('; ') || 'loadOutput, saveOutput; through a kit: pre-change guard off, chosen since kept on, first kit off');
}

// ── setting ──
check('`showWarning` is on by default and is the show\'s, not a look\'s', DEFAULT_SETTINGS.showWarning === true && RIG_KEYS.has('showWarning'),
  `default ${JSON.stringify(DEFAULT_SETTINGS.showWarning)}, in RIG_KEYS ${RIG_KEYS.has('showWarning')}`);

// ── cue ──
{
  const cue = warn.showWarningCue, off = { live: false, recording: false };
  const cases = [
    ['switch off, going live', cue(off, { live: true, recording: false }, false), false],
    ['going live', cue(off, { live: true, recording: false }, true), true],
    ['staying live (a reconnect)', cue({ live: true, recording: false }, { live: true, recording: false }, true), false],
    ['a take starting', cue(off, { live: false, recording: true }, true), true],
    ['a take starting while live', cue({ live: true, recording: false }, { live: true, recording: true }, true), true],
    ['the stream stopping', cue({ live: true, recording: false }, off, true), false],
  ];
  const bad = cases.filter(([, got, want]) => got !== want).map(([n, got]) => `${n}: ${got}`);
  check('the card goes up once as the stream goes live or a take starts, never with the switch off', bad.length === 0, bad.join('; ') || `${cases.length} cases`);
}

// ── timing ──
{
  const a = warn.showWarningAlpha, MS = warn.SHOW_WARNING_MS;
  const holdStart = warn.SHOW_WARNING_IN_MS, holdEnd = warn.SHOW_WARNING_IN_MS + warn.SHOW_WARNING_HOLD_MS;
  const ok = a(-1) === 0 && a(0) === 0 && a(holdStart) === 1 && a(holdEnd) === 1 && a(holdEnd + 1) < 1 && a(MS) === 0 && a(NaN) === 0
    && warn.SHOW_WARNING_HOLD_MS >= 8000;
  warn.showShowWarning(1000);
  const up = warn.showWarningNow(1000 + 5000);
  const gone = warn.showWarningNow(1000 + MS + 1);
  const after = warn.showWarningNow(1000 + 5000);
  check('it is fully up through a hold of eight seconds or more, and gone after', ok && up?.alpha === 1 && up.lines.length === 3 && gone === null && after === null,
    `hold ${warn.SHOW_WARNING_HOLD_MS} ms, at 5 s ${up?.alpha}, after ${gone}, then ${after}`);
}

// ── drawn ──
{
  const lib = await build({ entryPoints: ['src/lib/showWarning.ts'], bundle: true, format: 'iife', globalName: 'warnLib', platform: 'browser', write: false, logLevel: 'silent' });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
    await page.addScriptTag({ content: lib.outputFiles[0].text });
    const read = (w, h, fill, alpha) => page.evaluate(({ w, h, fill, alpha }) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = fill; g.fillRect(0, 0, w, h);
      const base = g.getImageData(0, 0, 1, 1).data;
      const lib = window.warnLib;
      lib.drawShowWarning(g, w, h, lib.SHOW_WARNING_LINES, alpha);
      const px = g.getImageData(0, 0, w, h).data;
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const lum = (i) => 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (px[i] !== base[0] || px[i + 1] !== base[1] || px[i + 2] !== base[2]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return { drawn: false };
      // Inside the card: the band is what most of it is; the letters are its brightest.
      const ls = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ls.push(lum((y * w + x) * 4));
      ls.sort((a, b) => a - b);
      const band = ls[Math.floor(ls.length * 0.5)];
      const top = ls[Math.floor(ls.length * 0.999)];
      const letters = ls.filter((v) => v > (band + top) / 2).length / ls.length;
      // The band is one rectangle: every pixel of the plate outside it is the plate's.
      return { drawn: true, box: [x0, y0, x1, y1], band, top, letters };
    }, { w, h, fill, alpha });
    const rows = [];
    let bad = [];
    for (const [w, h] of [[1280, 720], [1080, 1920]]) {
      for (const fill of ['#f4ead2', '#ffffff']) {
        const r = await read(w, h, fill, 1);
        if (!r.drawn) { bad.push(`${w}×${h} ${fill}: nothing drawn`); continue; }
        const [x0, y0, x1, y1] = r.box;
        const cx = (x0 + x1 + 1) / 2;
        const contrast = (r.top + 0.05) / (r.band + 0.05);
        rows.push(`${w}×${h} ${fill}: box ${x0},${y0}–${x1},${y1}, contrast ${contrast.toFixed(2)}, letters ${(r.letters * 100).toFixed(1)}%`);
        if (Math.abs(cx - w / 2) > 2) bad.push(`${w}×${h}: not centred (${cx} of ${w})`);
        if (y1 > h / 3) bad.push(`${w}×${h}: reaches below the top third (${y1} of ${h})`);
        if (x0 < w * 0.05 || x1 > w * 0.95) bad.push(`${w}×${h}: wider than the frame's title-safe width (${x0}–${x1})`);
        if (contrast < 4.5) bad.push(`${w}×${h} ${fill}: contrast ${contrast.toFixed(2)} under 4.5`);
        if (!(r.letters > 0.03)) bad.push(`${w}×${h} ${fill}: hardly any letters (${(r.letters * 100).toFixed(1)}%)`);
      }
    }
    const none = await read(1280, 720, '#f4ead2', 0);
    if (none.drawn) bad.push('drawn at alpha 0');
    rows.forEach((r) => console.log(`      ${r}`));
    check('the card is centred in the top third, inside the frame, readable at 4.5 : 1 over cream and white, absent at alpha 0', bad.length === 0, bad.join('; ') || `${rows.length} pictures`);
  } finally {
    await browser.close();
  }
}

// ── wired ──
{
  const bad = [];
  if (!/useShowWarning\(\{ live: liveShow\.phase === 'live', recording: recorder\.recording \}, settings\.showWarning !== false\)/.test(src('src/app/useRemote.ts'))) bad.push('useRemote does not feed useShowWarning the Live Show\'s phase, the recorder and the switch');
  if (!/if \(cue\) showShowWarning\(\)/.test(src('src/app/useShowWarning.ts'))) bad.push('useShowWarning does not put the card up on its cue');
  if (!/if \(warn\) drawShowWarning\(ctx, w, h, warn\.lines, warn\.alpha\)/.test(src('src/components/songCaptionLayer.ts'))) bad.push('the screen\'s layer does not draw the card');
  if (!/onShowWarning\(kick\)/.test(src('src/components/songCaptionLayer.ts'))) bad.push('the screen\'s layer is not woken by the card');
  const live = src('src/lib/liveStream.ts');
  if (!/if \(warn\) drawShowWarning\(ctx, width, height, warn\.lines, warn\.alpha\)/.test(live)) bad.push('the stream\'s stage does not draw the card');
  if (!/!songCaptionNow\(\) && !showWarningNow\(\)\) return canvas/.test(live)) bad.push('the stream hands over the bare canvas while the card is up');
  if (!/onUpdate\(\{ showWarning: v \}\)/.test(src('src/components/settings/StageSections.tsx'))) bad.push('no desk switch binds showWarning');
  if (!/onSetting\(\{ showWarning: !warn \}\)/.test(src('src/components/phone/PhoneInkTitle.tsx'))) bad.push('no phone switch binds showWarning');
  check('the app puts the card up at a show\'s start, the screen and the stream draw it, the desk and the phone have the switch', bad.length === 0,
    bad.join('; ') || 'useRemote, useShowWarning, the layer, the stream, desk, phone');
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall ok');
