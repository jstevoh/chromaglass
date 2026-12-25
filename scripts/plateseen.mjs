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
// The verdict is `lit` only when the plate is up, its surface has light in it and nothing
// opaque is painted over it. Every other word says which of those failed, so a red line
// names a cause. Neither reading looks at the screen, so neither needs the screen-recording
// permission, an unlocked screen or a display at all.
//
//   npm run plateseen                                  the Mac's report, wherever the app wrote it
//   npm run plateseen -- --report <path>               that report
//   npm run plateseen -- --expect covered              the control: exit 0 only on that verdict
//   npm run plateseen -- --max-age 45 --wait 3         how old a report may be, how long to wait for `cover`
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
  return { id, script: body.replaceAll('\\(PlateFallback.clearStyleId)', id) };
}

/// One word for a report, and why. `age` is how old the report file is in seconds.
export function verdict(report, { age = 0, maxAge = 45 } = {}) {
  const say = (word, why) => ({ verdict: word, why });
  if (!report || typeof report !== 'object') return say('no report', 'no report was read');
  if (!(age <= maxAge)) return say('stale', `the report is ${Math.round(age)} s old, over ${maxAge} s: the app is not writing it`);
  if (!('lit' in report)) return say('no reading', 'the report has no `lit`: a build from before the plate read itself');
  const lit = report.lit;
  if (!lit || typeof lit !== 'object') return say('no frame', `no surface is on screen yet (${report.frames ?? 0} frames drawn)`);
  if (!(lit.samples > 0)) return say('no reading', 'the surface gave no samples: its bytes were shorter than its size says');
  const light = `mean ${Number(lit.mean).toFixed(3)}, peak ${Number(lit.peak).toFixed(3)}, ${(lit.share * 100).toFixed(1)}% of ${lit.samples} samples lit`;
  if (!(lit.share >= LIT_SHARE)) return say('dark', `the surface on screen is dark: ${light}`);
  // A plate in a window of its own has no page in front of it: its surface is the picture.
  if (!report.under) return say('lit', `${light}; a plate in its own window, no page over it`);
  if (report.showing !== true) return say('not showing', `the surface is lit (${light}) but the plate is not up under the page: the page's own plate is what is seen`);
  const cover = report.cover;
  if (!cover || typeof cover !== 'object') return say('cover unread', 'the page has not answered what it paints over the plate');
  if (cover.error) return say('cover unread', `the page could not say what it paints over the plate: ${cover.error}`);
  if (cover.canvas !== true) return say('no plate in the page', 'the page has no #liquid-canvas for the plate to stand under');
  if (!(cover.covered === 0)) return say('covered', `the surface is lit (${light}) but the page paints over ${Math.round(cover.covered * 5)} of 5 points of its box: ${(cover.by ?? []).join(', ') || 'unnamed'}`);
  const unread = (cover.unread ?? []).length ? `; canvases over the box this cannot read: ${cover.unread.join(', ')}` : '';
  return say('lit', `${light}; nothing opaque over its box${unread}`);
}

async function main(argv) {
  const arg = (name, fallback) => {
    const i = argv.indexOf(name);
    return i < 0 ? fallback : argv[i + 1];
  };
  const known = ['--report', '--expect', '--max-age', '--wait'];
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
  const read = () => {
    try {
      const age = (Date.now() - statSync(path).mtimeMs) / 1000;
      return verdict(JSON.parse(readFileSync(path, 'utf8')), { age, maxAge });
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
