#!/usr/bin/env node
// Is the Mac app's plate lit on the laptop's own screen? Read from the plate, not from a
// picture of the screen (PLAN 13-native-1h-13).
//
// What was reported: the release check of native 1.3.3397 took screenshots of the app on
// the MacBook Pro and found a black box where the plate is, while the owner, looking at the
// same screen, saw the plate lit. A check that calls a lit plate dark is worse than no
// check: it held a release for a fault that was the camera's. Two things were found behind
// it. One was real and is fixed in the same PR: under the Mac helper the opening splash
// stood over the plate for up to a minute, so a capture in that minute was black because
// the screen was. The other is the capture itself, which this cannot settle from the cloud
// and no longer has to: the plate's surfaces are the app's own memory, and the app can say
// what is in them.
//
// So the app's report (`chromaglass-plate.json` in the temporary folder, written every
// twenty seconds by every launch that draws the plate, a packed app's too) now carries two
// readings, and this reads them:
//
//   lit    what the surface on screen holds, sampled on a 48 by 48 grid from its own pixels
//          (core `PlateSeen.lit`): the mean light, the peak, and the share of samples lit.
//   cover  what the page paints over the plate's box (core `PlateSeen.coverScript`, run in
//          the page): the plate is a layer behind the whole web view, so a lit surface
//          under an opaque page is a dark screen. `covered` is the share of five points in
//          the box with something opaque over them, and `by` names what.
//
// The verdict is `lit` only when the report is this launch's and fresh, the helper is alive
// and drew a frame in the last two seconds, the plate is up, its surface has light in it,
// its box in the page has a size and is in view, and nothing opaque is painted over it.
// Every other word says which of those failed, so a red line names a cause: no report,
// stale, another launch, no reading, helper ended, no frame, stalled, dark, not showing,
// cover unread, no plate in the page, no box, covered. Neither reading looks at the screen, so neither needs the screen-recording
// permission, an unlocked screen or a display at all.
//
//   npm run plateseen                                  the Mac's report, wherever the app wrote it
//   npm run plateseen -- --report <path>               that report
//   npm run plateseen -- --expect covered              the control: exit 0 only on that verdict
//   npm run plateseen -- --max-age 45 --wait 3         how old a report may be, how long to wait for `cover`
//   npm run plateseen -- --pid 4242                    only that app's report (the launch a check made)
//
// The report's file is one fixed path that outlives the app, so a check that launches the
// app passes `--pid`, or deletes the old report before the launch: without either, the
// last launch's report, rewritten under 45 s ago, reads as this one's.
//
// The known answers (made reports through `verdict`, the cover script on a made page) run
// in the cloud with the Mac core check, `npm run macshell -- --core`
// (scripts/macshell-plateseen.mjs).

import { readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// A surface counts as lit when at least this share of its samples is over the core's bar
// (`PlateSeen.bar`, 0.04 of full light). A dark look still has light in it somewhere: the
// wall fed by this plate read 91.7% lit on the day of the report, and a cleared plate, a
// surface never drawn into and a helper that died all read 0. A fiftieth sits far from
// both, and is 46 of the grid's 2304 samples, too many for a stray pixel.
export const LIT_SHARE = 0.02;

// How long ago the plate's last frame may have been drawn, in seconds, at the moment of the
// report. The surface on screen stays lit after the plate stops drawing, and the app goes
// on writing the report every 20 s, so without this a frozen plate reads lit for ever. The
// slowest plate measured was the wall under a locked screen at 7.5 frames a second, 0.13 s
// between frames, and a healthy one draws 60 to 120; two seconds is fifteen of the slowest
// frames, and a show that holds one picture that long has stopped. A film stepped by hand
// and a measuring run that reports after its last frame can read `stalled`: this is a
// reading of a live plate.
export const FRAME_AGE = 2;

// The least width and height, in points, of the plate's box in the page. A box with no
// size has nothing over it, so the cover reading alone called it clear. The desk's hole on
// the laptop measured 663 by 342 and the phone has no Metal plate; 64 is under any plate a
// person could watch and over a collapsed or one-line box.
export const BOX_MIN = 64;

/// The cover script as it is written in the core's Swift, read from the file: the text
/// between the raw string's opening and closing lines, with the literal's four-space indent
/// taken off each line (Swift takes off the closing line's indent). A raw literal has no
/// escapes and no interpolation, so what is read here is what the app runs; the core check
/// holds this to what the built core says.
export function coverScriptFromSource(root) {
  const text = readFileSync(join(root, 'mac/Sources/ChromaGlassShellCore/PlateSeen.swift'), 'utf8');
  const open = 'public static let coverScript = #"""\n';
  const from = text.indexOf(open);
  const to = text.indexOf('\n    """#', from);
  if (from < 0 || to < 0) throw new Error('PlateSeen.swift: no raw coverScript literal');
  return text.slice(from + open.length, to).split('\n').map((line) => {
    if (line === '') return line;
    if (!line.startsWith('    ')) throw new Error(`PlateSeen.swift: a line of coverScript is indented less than the literal: ${line}`);
    return line.slice(4);
  }).join('\n');
}

/// The app's clear script (PlateUnderPage.swift), read out of the Swift source with its one
/// interpolation, the style's id, filled in from PlateFallback.swift: the style that takes
/// the page's own black away so the plate under the glass shows. A browser check that asks
/// "does the page cover the plate" has to run it first, as the app does at document start,
/// or the page's black body answers "covered" for ever (`npm run metalpage` reads that
/// answer once, on purpose, as a control).
export function clearScriptFromSource(root) {
  const under = readFileSync(join(root, 'mac/Sources/ChromaGlassNative/PlateUnderPage.swift'), 'utf8');
  const fallback = readFileSync(join(root, 'mac/Sources/ChromaGlassShellCore/PlateFallback.swift'), 'utf8');
  const id = fallback.match(/public static let clearStyleId = "([^"]+)"/)?.[1];
  const body = under.match(/static let clearScript = """\n([\s\S]*?)\n    """/)?.[1];
  if (!id || !body) throw new Error('no clearScript in PlateUnderPage.swift, or no clearStyleId in PlateFallback.swift');
  if (!body.includes('\\(PlateFallback.clearStyleId)')) throw new Error('PlateUnderPage.swift: clearScript no longer names PlateFallback.clearStyleId');
  const script = body.replaceAll('\\(PlateFallback.clearStyleId)', id);
  // The Swift literal is not raw, so a backslash in it is an escape Swift would resolve and
  // this reader would not: what ran here would no longer be what the app runs. None is
  // needed today; one that arrives stops the check until this learns to read it.
  if (script.includes('\\')) throw new Error('PlateUnderPage.swift: clearScript has a backslash besides the style id: this reader does not resolve Swift escapes');
  return { id, script };
}

/// One word for a report, and why. `age` is how old the report file is in seconds; `pid`,
/// when given, is the app whose report this must be.
export function verdict(report, { age = 0, maxAge = 45, pid } = {}) {
  const say = (word, why) => ({ verdict: word, why });
  if (!report || typeof report !== 'object') return say('no report', 'no report was read');
  // A file dated in the future (a clock set back, a copied file) is not a fresh one: two
  // seconds of slack for a clock's grain, no more.
  if (!(age >= -2 && age <= maxAge)) return say('stale', `the report is ${Math.round(age)} s old, outside 0 to ${maxAge} s: the app is not writing it`);
  if (pid !== undefined && report.pid !== pid) return say('another launch', `the report is app ${report.pid ?? 'unnamed'}'s, not ${pid}'s: an earlier launch wrote it`);
  if (!('lit' in report)) return say('no reading', 'the report has no `lit`: a build from before the plate read itself');
  // The surface last shown stays lit after the helper that drew it has died.
  if (report.helperEnded === true) return say('helper ended', `the plate's helper has ended${(report.errors ?? []).length ? `: ${report.errors[report.errors.length - 1]}` : ''}`);
  if (report.helperEnded !== false) return say('no reading', 'the report does not say whether the helper is alive: a build from before it did');
  const lit = report.lit;
  if (!lit || typeof lit !== 'object') return say('no frame', `no surface is on screen yet (${report.frames ?? 0} frames drawn)`);
  if (!(lit.samples > 0)) return say('no reading', 'the surface gave no samples: its bytes were shorter than its size says');
  if (!(typeof report.frameAge === 'number' && report.frameAge >= 0 && report.frameAge <= FRAME_AGE)) {
    return say('stalled', `the last frame was drawn ${typeof report.frameAge === 'number' ? `${report.frameAge.toFixed(1)} s` : 'an unsaid time'} before the report, over ${FRAME_AGE} s: the surface on screen is an old picture (${report.frames ?? 0} frames drawn)`);
  }
  const light = `mean ${Number(lit.mean).toFixed(3)}, peak ${Number(lit.peak).toFixed(3)}, ${(lit.share * 100).toFixed(1)}% of ${lit.samples} samples lit`;
  if (!(lit.share >= LIT_SHARE)) return say('dark', `the surface on screen is dark: ${light}`);
  // A plate in a window of its own has no page in front of it: its surface is the picture.
  // Only a report that says so: one with no `under` at all skipped every page reading below.
  if (report.under === false) return say('lit', `${light}; a plate in its own window, no page over it`);
  if (report.under !== true) return say('no reading', 'the report does not say whether the plate is under the page');
  if (report.showing !== true) return say('not showing', `the surface is lit (${light}) but the plate is not up under the page: the page's own plate is what is seen`);
  const cover = report.cover;
  if (!cover || typeof cover !== 'object') return say('cover unread', 'the page has not answered what it paints over the plate');
  if (cover.error) return say('cover unread', `the page could not say what it paints over the plate: ${cover.error}`);
  if (cover.canvas !== true) return say('no plate in the page', 'the page has no #liquid-canvas for the plate to stand under');
  // A box with no size, or off the page's view, has nothing over it and no plate in it.
  const box = cover.box, view = cover.view;
  const numbers = (list, n) => Array.isArray(list) && list.length === n && list.every((v) => Number.isFinite(v));
  if (!numbers(box, 4) || !numbers(view, 2)) return say('no box', 'the page did not say the plate\'s box and its own view');
  if (!(box[2] >= BOX_MIN && box[3] >= BOX_MIN)) return say('no box', `the plate's box in the page is ${Math.round(box[2])} by ${Math.round(box[3])} points, under ${BOX_MIN} each way: there is no hole to see the plate through`);
  const cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2;
  if (!(cx >= 0 && cx <= view[0] && cy >= 0 && cy <= view[1])) return say('no box', `the middle of the plate's box (${Math.round(cx)}, ${Math.round(cy)}) is outside the page's view (${Math.round(view[0])} by ${Math.round(view[1])})`);
  if (!(cover.covered === 0)) return say('covered', `the surface is lit (${light}) but the page paints over ${Math.round(cover.covered * 5)} of 5 points of its box: ${(cover.by ?? []).join(', ') || 'unnamed'}`);
  const unread = (cover.unread ?? []).length ? `; canvases over the box this cannot read: ${cover.unread.join(', ')}` : '';
  return say('lit', `${light}; nothing opaque over its box${unread}`);
}

async function main(argv) {
  const arg = (name, fallback) => {
    const i = argv.indexOf(name);
    return i < 0 ? fallback : argv[i + 1];
  };
  const known = ['--report', '--expect', '--max-age', '--wait', '--pid'];
  for (let i = 0; i < argv.length; i += 2) {
    if (!known.includes(argv[i]) || argv[i + 1] === undefined) {
      console.error(`plateseen: ${argv[i]} is not an argument this knows, or has no value (${known.join(', ')})`);
      return 64;
    }
  }
  const path = arg('--report', join(tmpdir(), 'chromaglass-plate.json'));
  const expect = arg('--expect', 'lit');
  const maxAge = Number(arg('--max-age', 45));
  const wait = Number(arg('--wait', 3));
  const pid = arg('--pid', undefined) === undefined ? undefined : Number(arg('--pid'));
  const read = () => {
    try {
      const age = (Date.now() - statSync(path).mtimeMs) / 1000;
      return verdict(JSON.parse(readFileSync(path, 'utf8')), { age, maxAge, pid });
    } catch (err) {
      return { verdict: 'no report', why: `${path}: ${err.message}` };
    }
  };
  // The app writes the report, then asks the page and writes it again with `cover` a few
  // milliseconds later, and replaces the file whole each time: a reader that lands between
  // the two, or on a half-written file, looks again.
  let got = read();
  for (const until = Date.now() + wait * 1000; ['cover unread', 'no report'].includes(got.verdict) && Date.now() < until;) {
    await new Promise((done) => setTimeout(done, 250));
    got = read();
  }
  const ok = got.verdict === expect;
  console.log(`${ok ? 'ok  ' : 'FAIL'} the plate reads ${got.verdict}${ok ? '' : ` (expected ${expect})`}: ${got.why}`);
  console.log(`     ${path}`);
  return ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(await main(process.argv.slice(2)));
}
