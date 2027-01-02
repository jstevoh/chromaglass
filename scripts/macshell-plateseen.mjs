// The Mac core check's part for the plate's own reading (PLAN 13-native-1h-13).
//
// What was reported: screenshots of the native app on the MacBook Pro showed a black box
// where the plate is while the owner saw it lit, and a release check went by the
// screenshots. The reading that replaces them is in three places, and each is held here to
// known answers, in the cloud, with nothing from a screen:
//
//   1. `PlateSeen.lit` (core Swift, through `cgshell-probe plateseen`): the light in a
//      surface's own pixels. Made surfaces with one right answer each: black, full, half
//      lit, one primary at a time (the luma weights), a row wider than its pixels (the
//      padding is 0xff, so reading padding as pixels shows), half-float with values over
//      one, under nought and not a number, and bytes shorter than the size says.
//   2. `PlateSeen.coverScript` (the JavaScript the app runs in its page): what the page
//      paints over the plate's box. Read from the Swift source as it is written, held to
//      what the built core says, and run here on made pages whose answer is known. The
//      real page, with its real splash as the control, is `npm run metalpage`.
//   3. `verdict` (scripts/plateseen.mjs): the one word a release or smoke check goes by.
//      Made reports, one for each way a plate is not seen, and each must get its own word.
//
// Then the app's glue, which only a Mac compiles: its text, with comments left out, must
// make the calls that put the two readings in the report.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { bare } from './macshell-plate.mjs';
import { dawnPlateSource } from './dawnPlateSource.mjs';
import { coverScriptFromSource, verdict, LIT_SHARE, FRAME_AGE, BOX_MIN } from './plateseen.mjs';

/// A page made of boxes, enough for the cover script: each element has a rectangle, a
/// computed style and a parent. `plate` is the plate's canvas, always there unless
/// `noPlate`. An element is `{ id, tag, cls, rect: [left, top, width, height], style, in }`
/// where `in` is the index of its parent in the list.
function runCover(script, elements, { noPlate = false } = {}) {
  const base = { visibility: 'visible', opacity: '1', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none' };
  const made = [];
  const make = (e) => {
    const [left, top, width, height] = e.rect;
    const el = {
      id: e.id ?? '',
      tagName: (e.tag ?? 'div').toUpperCase(),
      classList: e.cls ? [e.cls] : [],
      parentElement: e.in === undefined ? null : made[e.in],
      style: { ...base, ...(e.style ?? {}) },
      getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height }),
    };
    made.push(el);
    return el;
  };
  make({ tag: 'html', rect: [0, 0, 1000, 800] });
  make({ tag: 'body', rect: [0, 0, 1000, 800], in: 0 });
  if (!noPlate) make({ id: 'liquid-canvas', tag: 'canvas', rect: [100, 100, 400, 300], in: 1 });
  for (const e of elements) make({ ...e, in: e.in === undefined ? 1 : e.in + made.length - elements.indexOf(e) });
  const context = vm.createContext({
    performance: { now: () => 0 },
    document: {
      getElementById: (id) => made.find((el) => el.id === id) ?? null,
      querySelectorAll: () => made,
    },
    getComputedStyle: (el) => el.style,
    JSON, Math, Number,
    innerWidth: 1000, innerHeight: 800,
  });
  return JSON.parse(vm.runInContext(script, context, { timeout: 5000 }));
}

export function plateSeenCore({ check, probeSays, root }) {
  const says = (...args) => {
    const r = probeSays('plateseen', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe plateseen ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const read = (r) => `mean ${r.mean}, share ${r.share}, peak ${r.peak}, samples ${r.samples}`;

  // ── 1. the light in a surface ──
  const black = says('bgra', '64', '48', '256', 'black');
  const full = says('bgra', '64', '48', '256', 'all');
  check('the plate\'s own reading: a black surface reads no light at all and a full one reads all of it, on every one of the grid\'s 2304 samples',
    black.mean === 0 && black.share === 0 && black.peak === 0 && black.samples === 2304 && near(full.mean, 1) && full.share === 1 && full.samples === 2304,
    `black: ${read(black)}; full: ${read(full)}`);

  const left = says('bgra', '64', '48', '320', 'left');
  const leftHalf = says('half', '64', '48', '640', 'left');
  check('the plate\'s own reading: a surface lit on its left half reads half, in 8-bit and in half-float, with rows wider than their pixels and the padding full white (padding read as pixels would read more)',
    near(left.mean, 0.5) && near(left.share, 0.5) && near(left.peak, 1) && near(leftHalf.mean, 0.5) && near(leftHalf.share, 0.5),
    `8-bit: ${read(left)}; half-float: ${read(leftHalf)}`);

  const primaries = ['red', 'green', 'blue'].map((p) => says('bgra', '64', '48', '256', p).mean);
  const halfRed = says('half', '64', '48', '512', 'red').mean;
  check('the plate\'s own reading: one primary at a time reads its luma weight (0.2126, 0.7152, 0.0722), so the channels are read in the surface\'s own order, 8-bit BGRA and half-float RGBA',
    near(primaries[0], 0.2126) && near(primaries[1], 0.7152) && near(primaries[2], 0.0722) && near(halfRed, 0.2126),
    `8-bit red ${primaries[0]}, green ${primaries[1]}, blue ${primaries[2]}; half-float red ${halfRed}`);

  const over = says('half', '64', '48', '512', 'all', '4400');
  const nan = says('half', '64', '48', '512', 'all', '7e00');
  const under = says('half', '64', '48', '512', 'all', 'bc00');
  const mid = says('half', '64', '48', '512', 'all', '3800');
  check('the plate\'s own reading: half-float light over one (4.0) counts as one, light under nought (-1.0) and a value that is not a number count as nought, and 0.5 reads 0.5',
    near(over.mean, 1) && nan.mean === 0 && nan.share === 0 && under.mean === 0 && under.share === 0 && near(mid.mean, 0.5) && mid.share === 1,
    `4.0: ${read(over)}; NaN: ${read(nan)}; -1.0: ${read(under)}; 0.5: ${read(mid)}`);

  const dim = says('bgra', '64', '48', '256', 'all', '10');
  const justLit = says('bgra', '64', '48', '256', 'all', '11');
  check('the plate\'s own reading: the bar between dark and lit is 0.04 of full light, so level 10 of 255 everywhere is all dark and level 11 is all lit',
    dim.share === 0 && near(dim.mean, 10 / 255) && justLit.share === 1 && near(justLit.mean, 11 / 255),
    `level 10: ${read(dim)}; level 11: ${read(justLit)}`);

  const short = says('bgra', '64', '48', '256', 'short');
  const exact = says('bgra', '64', '48', '320', 'exact');
  const narrow = says('bgra', '64', '48', '200', 'all');
  const odd = says('bgra', '7', '5', '32', 'left');
  check('the plate\'s own reading never reads past the bytes it was given: one byte short, or a row narrower than its pixels, gives no samples (not a guess); bytes that end with the last pixel of the last row are read whole; a surface smaller than the grid is read pixel for pixel',
    short.samples === 0 && narrow.samples === 0 && exact.samples === 2304 && near(exact.mean, 1) && odd.samples === 35 && near(odd.share, 3 / 7),
    `one byte short: ${short.samples} samples of ${short.bytes} bytes; row of 200 for 64 pixels: ${narrow.samples}; exact (${exact.bytes} bytes): ${read(exact)}; 7 by 5: ${read(odd)}`);

  const badPattern = probeSays('plateseen', 'bgra', '64', '48', '256', 'what').status;
  const badScript = probeSays('plateseen', 'script', 'x').status;
  check('a pattern or an argument the plateseen probe does not know is refused, not guessed', badPattern === 64 && badScript === 64, `status ${badPattern} and ${badScript}`);

  // ── 2. what the page paints over the plate ──
  const built = says('script');
  const script = coverScriptFromSource(root);
  check('the cover script the checks run is the one the app runs: the text read from the core\'s source is, byte for byte, what the built core holds, and the core\'s bar and grid are 0.04 and 48',
    built.script === script && script.length > 1000 && built.bar === 0.04 && built.grid === 48,
    `${script.length} characters from the source, ${String(built.script).length} from the core, bar ${built.bar}, grid ${built.grid}`);

  const box = [100, 100, 400, 300];
  const black8 = { backgroundColor: 'rgb(0, 0, 0)' };
  const pages = [
    ['a page that paints nothing over the plate', [], 0, []],
    ['the opening splash, an opaque box over the whole page', [{ id: 'cg-intro', rect: [0, 0, 1000, 800], style: black8 }], 1, ['#cg-intro']],
    ['an opaque panel over the plate\'s left half (two of the five points: the centre sits on its edge, which is outside)', [{ tag: 'div', cls: 'panel', rect: [100, 100, 200, 300], style: black8 }], 0.4, ['div.panel']],
    ['a clear box over the whole plate', [{ id: 'clear', rect: box }], 0, []],
    ['a 60% black box (the comma form)', [{ id: 'veil', rect: box, style: { backgroundColor: 'rgba(0, 0, 0, 0.6)' } }], 1, ['#veil']],
    ['a 40% black box (the slash form)', [{ id: 'veil', rect: box, style: { backgroundColor: 'rgb(0 0 0 / 40%)' } }], 0, []],
    ['a 60% black box in the newer colour form', [{ id: 'veil', rect: box, style: { backgroundColor: 'color(srgb 0 0 0 / 0.6)' } }], 1, ['#veil']],
    ['an opaque box that is not visible', [{ id: 'gone', rect: box, style: { ...black8, visibility: 'hidden' } }], 0, []],
    ['an opaque box inside a faded parent (opacity 0.4)', [{ id: 'fade', rect: [0, 0, 1000, 800], style: { opacity: '0.4' } }, { id: 'inner', rect: box, style: black8, in: 0 }], 0, []],
    ['an opaque box inside a parent at opacity 0.8', [{ id: 'fade', rect: [0, 0, 1000, 800], style: { opacity: '0.8' } }, { id: 'inner', rect: box, style: black8, in: 0 }], 1, ['#inner']],
    ['an opaque box with no size', [{ id: 'flat', rect: [100, 100, 400, 0], style: black8 }], 0, []],
    ['an opaque box beside the plate, not over it', [{ id: 'side', rect: [500, 100, 400, 300], style: black8 }], 0, []],
    ['a picture over the plate', [{ id: 'logo', tag: 'img', rect: box }], 1, ['#logo']],
    ['a box with a background picture', [{ id: 'grad', rect: box, style: { backgroundImage: 'linear-gradient(black, black)' } }], 1, ['#grad']],
    ['the plate\'s own canvas painted black (the app clears it; a page that did not would cover the layer behind it)', [], 1, ['#liquid-canvas'], { plateStyle: black8 }],
  ];
  const wrong = [];
  for (const [what, elements, covered, by, extra] of pages) {
    let got;
    if (extra?.plateStyle) {
      // The plate itself with a background: made by handing the plate's style through a
      // second element with the plate's id would shadow it, so the list is run with the
      // plate replaced.
      got = runCover(script, [{ id: 'liquid-canvas', tag: 'canvas', rect: box, style: extra.plateStyle }], { noPlate: true });
    } else {
      got = runCover(script, elements);
    }
    const ok = got.canvas === true && got.covered === covered && JSON.stringify(got.by) === JSON.stringify(by)
      && JSON.stringify(got.box) === JSON.stringify(box) && JSON.stringify(got.view) === '[1000,800]';
    if (!ok) wrong.push(`${what}: covered ${got.covered} by ${JSON.stringify(got.by)}, expected ${covered} by ${JSON.stringify(by)}`);
  }
  check(`the cover script on ${pages.length} made pages with known answers: opaque boxes, pictures and the plate's own canvas painted cover it; clear, faded, hidden, sizeless and beside-it boxes do not; each answer carries the plate's box and the page's view`,
    wrong.length === 0, wrong.length ? wrong.join('; ') : `${pages.length} of ${pages.length}`);

  const noPlate = runCover(script, [], { noPlate: true });
  const caption = runCover(script, [{ id: 'song-caption', tag: 'canvas', rect: [0, 0, 1000, 800] }]);
  check('the cover script says so when the page has no plate canvas, and names another canvas over the plate as one it cannot read rather than calling it clear or cover',
    noPlate.canvas === false && noPlate.covered === 0 && caption.covered === 0 && JSON.stringify(caption.unread) === '["#song-caption"]',
    `no plate: ${JSON.stringify(noPlate)}; a canvas over it: unread ${JSON.stringify(caption.unread)}, covered ${caption.covered}`);

  // ── 3. the one word a check goes by ──
  const litSurface = { mean: 0.31, share: 0.917, peak: 1, samples: 2304 };
  const clear = { canvas: true, box, view: [1000, 800], covered: 0, by: [], unread: [] };
  const good = { under: true, showing: true, frames: 2400, pid: 4242, helperEnded: false, frameAge: 0.008, lit: litSurface, cover: clear };
  const own = { under: false, showing: false, frames: 2400, pid: 4242, helperEnded: false, frameAge: 0.008, lit: litSurface };
  const without = (report, key) => Object.fromEntries(Object.entries(report).filter(([k]) => k !== key));
  const cases = [
    ['a lit plate under a clear page', good, {}, 'lit'],
    ['the same report, 46 s old', good, { age: 46 }, 'stale'],
    ['the same report at 45 s', good, { age: 45 }, 'lit'],
    ['the same report dated 9999 s in the future', good, { age: -9999 }, 'stale'],
    ['the same report dated 1 s in the future (a clock\'s grain)', good, { age: -1 }, 'lit'],
    ['the same report, asked for as the app that wrote it', good, { pid: 4242 }, 'lit'],
    ['the same report, asked for as another app (the last launch\'s file)', good, { pid: 4243 }, 'another launch'],
    ['a report with no app named, asked for as one', without(good, 'pid'), { pid: 4242 }, 'another launch'],
    ['no report', null, {}, 'no report'],
    ['a build from before the reading', { under: true, showing: true, frames: 2400 }, {}, 'no reading'],
    ['a lit surface whose helper has ended (the crash the report is written on)', { ...good, helperEnded: true, errors: ['the helper ended (9) after 2400 frames'] }, {}, 'helper ended'],
    ['a report that does not say whether the helper is alive', without(good, 'helperEnded'), {}, 'no reading'],
    ['nothing on screen yet', { ...good, lit: null }, {}, 'no frame'],
    ['a surface that gave no samples', { ...good, lit: { mean: 0, share: 0, peak: 0, samples: 0 } }, {}, 'no reading'],
    ['a lit surface last drawn 20 s before the report (a frozen plate, the report still written)', { ...good, frameAge: 20 }, {}, 'stalled'],
    ['a lit surface last drawn just over the bar', { ...good, frameAge: FRAME_AGE + 0.01 }, {}, 'stalled'],
    ['a lit surface last drawn at the bar', { ...good, frameAge: FRAME_AGE }, {}, 'lit'],
    ['a lit surface with no frame ever timed (-1)', { ...good, frameAge: -1 }, {}, 'stalled'],
    ['a report that does not say when the last frame was', without(good, 'frameAge'), {}, 'stalled'],
    ['a black surface under a clear page', { ...good, lit: { mean: 0, share: 0, peak: 0, samples: 2304 } }, {}, 'dark'],
    ['a surface just under the bar', { ...good, lit: { ...litSurface, share: LIT_SHARE - 0.001 } }, {}, 'dark'],
    ['a surface at the bar', { ...good, lit: { ...litSurface, share: LIT_SHARE } }, {}, 'lit'],
    ['a lit surface with the opening splash over it', { ...good, cover: { ...clear, covered: 1, by: ['#cg-intro'] } }, {}, 'covered'],
    ['a lit surface with one point of five covered', { ...good, cover: { ...clear, covered: 0.2, by: ['div.panel'] } }, {}, 'covered'],
    ['a lit surface, the page not yet asked', { ...good, cover: undefined }, {}, 'cover unread'],
    ['a lit surface, the page failed to answer', { ...good, cover: { error: 'the page gave no answer' } }, {}, 'cover unread'],
    ['a lit surface, a page with no plate canvas', { ...good, cover: { canvas: false, box: [], covered: 0, by: [], unread: [] } }, {}, 'no plate in the page'],
    ['a lit surface, the plate taken back', { ...good, showing: false }, {}, 'not showing'],
    ['a lit plate in its own window, no page', own, {}, 'lit'],
    ['a dark plate in its own window', { ...own, lit: { mean: 0, share: 0, peak: 0, samples: 2304 } }, {}, 'dark'],
    ['a lit report that does not say whether it is under the page (it skipped every page reading)', without(good, 'under'), {}, 'no reading'],
    ['a lit surface, a plate canvas with no size and nothing over it', { ...good, cover: { ...clear, box: [100, 100, 0, 0] } }, {}, 'no box'],
    ['a lit surface, a plate box one point under the least each way', { ...good, cover: { ...clear, box: [100, 100, BOX_MIN - 1, BOX_MIN - 1] } }, {}, 'no box'],
    ['a lit surface, a plate box at the least each way', { ...good, cover: { ...clear, box: [100, 100, BOX_MIN, BOX_MIN] } }, {}, 'lit'],
    ['a lit surface, a plate box off the page\'s view', { ...good, cover: { ...clear, box: [-5000, 100, 400, 300] } }, {}, 'no box'],
    ['a lit surface, a plate box below the page\'s view', { ...good, cover: { ...clear, box: [100, 900, 400, 300] } }, {}, 'no box'],
    ['a lit surface, a page that did not say its view', { ...good, cover: without(clear, 'view') }, {}, 'no box'],
    ['a cover with no number for covered', { ...good, cover: { canvas: true, box, view: [1000, 800], by: [] } }, {}, 'covered'],
  ];
  const off = cases.filter(([, report, opts, word]) => verdict(report, opts).verdict !== word)
    .map(([what, report, opts, word]) => `${what}: ${verdict(report, opts).verdict}, expected ${word}`);
  const words = new Set(cases.map(([, , , word]) => word));
  check(`the plate's verdict on ${cases.length} made reports: lit only when the report is this launch's and fresh, the helper is alive and still drawing, the plate is up, its surface has light, its box has a size in the page's view and nothing opaque is over it; each other way of not being seen gets its own word (${words.size} words)`,
    off.length === 0 && words.size === 14, off.length ? off.join('; ') : `${cases.length} of ${cases.length}`);

  // ── the app's glue, compiled only on a Mac: its code with comments left out ──
  const code = (path) => bare(readFileSync(join(root, path), 'utf8'));
  // The plate's class whole, every `DawnPlate*.swift` (dawnPlateSource.mjs, 13-native-6b-22d).
  const plate = bare(dawnPlateSource(root));
  const plumbing = code('mac/Sources/ChromaGlassNative/DawnPlatePlumbing.swift');
  const underPage = code('mac/Sources/ChromaGlassNative/PlateUnderPage.swift');
  const glue = [
    ['the report reads the surface that is on screen (the one `shown` names), not the first or the last drawn into', plate.includes('letlit:Any=c.shown.map{seen(surfaces[$0])asAny}??NSNull()')],
    ['the report carries that reading as `lit`', plate.includes('"lit":lit,')],
    ['the report is written again with the page\'s answer as `cover`', /under\?\.cover\{\[out,to=options\.out\]coverinvarcovered=outcovered\["cover"\]=cover.{0,200}data\.write\(to:to\)/.test(plate)],
    ['the reading is the core\'s, on the surface\'s own row length and format', plumbing.includes('PlateSeen.lit(bytes,width:w,height:h,row:row,half:half)') && plumbing.includes('row=IOSurfaceGetBytesPerRow(surface)') && plumbing.includes('lethalf=IOSurfaceGetPixelFormat(surface)==0x5247_6841')],
    ['the surface is locked while it is read', plumbing.includes('IOSurfaceLock(surface,.readOnly,nil)defer{IOSurfaceUnlock(surface,.readOnly,nil)}')],
    ['the page is asked with the core\'s script, and only while the plate is up under it', underPage.includes('guardup,letwebelse{done(["error":"theplateisnotunderthepage"]);return}web.evaluateJavaScript(PlateSeen.coverScript)')],
    // What the verdict's words rest on (13-native-1h-13): each is a line of the app that, if
    // it moved, would let a plate nobody can see read lit again.
    ['the report says whose it is, whether its helper has ended and how long ago the last frame was drawn', plate.includes('out["pid"]=Int(ProcessInfo.processInfo.processIdentifier)out["helperEnded"]=helperEndedout["frameAge"]=frames.sync{drewLast>0?CACurrentMediaTime()-drewLast:-1}')],
    ['the time of the last frame is taken where a frame is counted, and nowhere else', plate.includes('drewLast=CACurrentMediaTime()drawn+=1') && plate.split('drewLast=CACurrentMediaTime()').length - 1 === 1],
    ['a helper that ends is marked ended before its last report is written', plate.includes('ifoptions.page{helperEnded=truenamed.ended()') && /helperEnded=truenamed\.ended\(\)errors\.append\(.{0,90}\)report\(\)/.test(plate)],
    ['the surface the report reads is named only where a frame was handed to the wall, and forgotten when the surfaces are made again', plate.includes('fedCarried[i]=feed.push(surfaces[i])}shown=i') && plate.includes('asked=[:]shown=nil}') && plate.split('shown=').length - 1 === 2],
    ['a retired plate no longer says it is showing, the wall\'s as well as the Preview\'s', underPage.includes('wall.also=nilup=false}else{plate.isHidden=trueup=false}')],
  ];
  const missing = glue.filter(([, ok]) => !ok).map(([what]) => what);
  check('the app\'s code puts both readings in its report, and what keeps them honest: the surface on screen read by the core, the page asked with the core\'s script, whose report it is, whether the helper is alive and when it last drew',
    missing.length === 0, missing.length ? `not found in the code: ${missing.join('; ')}` : `${glue.length} of ${glue.length} calls found, comments left out`);
}
