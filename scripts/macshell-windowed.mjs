/**
 * The native show while its window is resized and while it is in the Dock (PLAN
 * 13-native-6b-27c and 54n-11g), a part of `npm run macshell` (macshell.mjs calls it;
 * `npm run macshell -- --windowed` runs it alone on a Mac, `--core` runs its judges
 * against made readings anywhere).
 *
 * Two things an operator does to a window in the middle of a show, and the plate must
 * not stop for either.
 *
 * A DRAG. The canvas's box changes on nearly every refresh while a corner is dragged.
 * The plate is drawn by a helper process into surfaces the app makes and names, so
 * each box that does not fit asks for a new set. The app used to make one for every
 * box, freeing the set the helper had just been told of, and the helper answered each
 * late resize with an error ("no IOSurface 479"). `resizesCore` in
 * scripts/macshell-plateresizes.mjs proves the counting (one unread resize at a time,
 * core `ResizeTurn`); this proves the whole of it on a real window: the drag is made
 * by the app (WindowedCheck.swift, a new window frame sixty times a second), and what is
 * read is the app's own count of resizes and errors and of the plate's frames.
 * With no projector wall, on purpose: a wall holds the plate at the wall's own size
 * and a drag then asks for no surfaces at all, a reading of nothing.
 *
 * THE DOCK. A minimised window's web view gets no animation frames from WebKit, and
 * the wall of a Mac show lives on what that page starts (one way or another: fed by
 * the page's own plate, or by the helper's, whose settings and sound the page posts).
 * The wall on the projector is what the audience sees, so a laptop window tidied away
 * must not be able to stop it. Judged as the covered show is (macshell-covered.mjs,
 * whose question this shares word for word up to the point where the window is
 * hidden): the wall's new frames and its feed second by second, before, minimised for
 * thirty seconds, and after, with macOS's own word that the window was in the Dock
 * from the first of those seconds to the last.
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { COVERED_SECONDS, KEPT_SHARE, LAST_SECONDS, LIVE_PER_SECOND, PHASE_SECONDS, wallQuestion } from './macshell-covered.mjs';

/** Seconds the corner is dragged, and the points a side it goes in by at its furthest. */
export const DRAG_SECONDS = 3;
export const DRAG_POINTS = 240;
/** The longest the plate may go without a new frame during a drag. A set of surfaces
 *  costs the helper a frame or two and a hand on a corner hides that; half a second is
 *  a picture that visibly stopped. */
export const DRAG_GAP = 0.5;

/** The drag, asked in the app's page: the helper's plate, no wall. */
export const dragQuestion = () => `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = {};
const wire = window.webkit.messageHandlers.chromaglass;
const app = (name, body = null) => wire.postMessage({ name, body });
// What the app says of its plate, and beside it the canvas as the page has it now, in
// the screen's pixels: the app's box and surfaces are held to that, not to each other.
const size = async () => {
  const s = (await app('check-plate-size')) || {};
  const c = document.querySelector('canvas#liquid-canvas');
  const r = c && c.getBoundingClientRect();
  return Object.assign({}, s, { canvas: r ? [Math.round(r.width * devicePixelRatio), Math.round(r.height * devicePixelRatio)] : null });
};
const minute = async (reset = true) => { const got = await app('plate-minute', { reset: reset }); return (got && got.plate) || null; };
// A plate that is up to speed, since its rate now is the bar for the rest: the helper
// starts in twelve to twenty seconds and its first frames are slow ones. Up to speed is
// three seconds running at four fifths of the screen's refreshes, the covered check's
// rule; or, for a Mac that cannot reach that at this size, ten seconds running of which
// the slowest is within a fifth of the fastest, which a plate still speeding up is not.
out.warm = [];
const taken = [];
for (let end = performance.now() + 90000, good = 0; good < 3; ) {
  if (performance.now() > end) return JSON.stringify(Object.assign(out, { error: 'the helper plate never came up to speed (frames each second): ' + out.warm.join(', ') }));
  await minute().catch(() => null);
  await sleep(1000);
  const m = await minute().catch(() => null);
  const got = m ? Math.min(m.frames, m.presented || 0) : 0;
  const offer = m ? m.vsyncs || 0 : 0;
  taken.push(got);
  out.warm.push(got + '/' + offer);
  good = got >= ${LIVE_PER_SECOND} && got >= offer * 0.8 ? good + 1 : 0;
  const ten = taken.slice(-10);
  if (ten.length === 10 && Math.min(...ten) >= ${LIVE_PER_SECOND} && Math.min(...ten) >= Math.max(...ten) * 0.8) { out.level = true; break; }
}
// Counted from a reset to a read, so the gap is this phase's own.
const phase = async (work) => { await minute(); const did = await work(); return { did: did, size: await size(), plate: await minute() }; };
try {
  await sleep(3000);
  out.start = await size();
  out.clear = await phase(() => sleep(4000));
  // The drag's rate is read as the hand lets go, and its gap a second and a half later
  // without a reset between: the last resize goes out after the last box, so a plate that
  // stood still over that one would otherwise do it where nobody was counting.
  await minute();
  const did = await app('check-drag', { seconds: ${DRAG_SECONDS}, by: ${DRAG_POINTS} });
  const moving = await minute(false);
  await sleep(1500);
  out.drag = { did: did, size: await size(), plate: moving, settled: await minute() };
  out.after = await phase(() => sleep(4000));
  await app('check-hide', { how: 'minimised', on: true });
  await sleep(1500);
  out.dockedFrom = await size();
  out.docked = await phase(() => sleep(4000));
  await app('check-hide', { how: 'minimised', on: false });
  await sleep(1500);
  out.back = await phase(() => sleep(4000));
} catch (err) {
  out.error = 'the reading stopped: ' + String(err && err.message ? err.message : err);
  try { await app('check-hide', { how: 'minimised', on: false }); } catch (e) {}
}
return JSON.stringify(out);
`;

/** The Dock's middle for the wall question: before, minimised, and back. */
export const minimisedQuestion = (arm) => wallQuestion(arm, `const size = () => app('check-plate-size');
const walls = async () => ((await app('check-cover-app', { op: 'state' })) || {}).walls || null;
try {
  out.clearBefore = await size();
  out.clear = await phase(${PHASE_SECONDS});
  await app('check-hide', { how: 'minimised', on: true });
  await sleep(1500);
  out.dockedFrom = await size();
  out.wallsFrom = await walls();
  out.docked = await phase(${COVERED_SECONDS});
  out.dockedTo = await size();
  out.wallsTo = await walls();
  await app('check-hide', { how: 'minimised', on: false });
  await sleep(1500);
  out.again = await phase(${PHASE_SECONDS});
  out.clearAfter = await size();
} catch (err) {
  out.error = 'the reading stopped: ' + String(err && err.message ? err.message : err);
  try { await app('check-hide', { how: 'minimised', on: false }); } catch (e) {}
}
`);

const NAMES = { plate: 'the helper\'s plate', page: 'the page\'s plate' };
const parsed = (got) => { try { return typeof got?.answer === 'string' ? JSON.parse(got.answer) : got?.answer ?? null; } catch { return null; } };
const unread = (got, a) => a?.error ?? (a ? 'a phase is missing' : `exit ${got?.code}; the app said: ${got?.said}`);
const docked = (s) => s?.minimised === true && s?.seen === false;
const shown = (s) => s?.minimised === false && s?.seen === true;
const told = (s) => (s ? `minimised ${s.minimised}, macOS counts it as seen ${s.seen}` : 'not asked');

/** The drag's lines, as [name, ok, detail]. */
export function judgeDrag(got) {
  const a = parsed(got);
  const whole = got?.code === 0 && !!a && !a.error && [a.clear, a.drag, a.after, a.docked, a.back].every((p) => p?.plate && p?.size) && !!a.drag.settled;
  const lines = [['window drag: the app drags its window and reads its plate before, during and after', whole, whole ? '' : unread(got, a)]];
  if (!whole) return lines;
  const say = (name, ok, detail) => lines.push([`window drag: ${name}`, !!ok, detail]);
  // The frames the helper drew and the ones the screen was given are two counts, and a
  // plate can go on drawing under a layer that shows none of it: the lesser is the rate.
  const per = (p, n) => (p.plate.seconds > 0 ? (n ?? 0) / p.plate.seconds : 0);
  const rate = (p) => Math.min(per(p, p.plate.frames), per(p, p.plate.presented));
  const tell = (p) => `${per(p, p.plate.presented).toFixed(1)} frames/s shown and ${per(p, p.plate.frames).toFixed(1)} drawn over ${p.plate.seconds.toFixed(1)} s, longest gap ${Math.round(p.plate.gap * 1000)} ms`;
  const base = rate(a.clear);
  const errors = (s) => (Array.isArray(s?.errors) ? s.errors : []);
  say('the plate draws before the drag', base >= LIVE_PER_SECOND, tell(a.clear));
  const did = a.drag.did ?? {};
  const asked = (a.drag.size.resizes ?? 0) - (a.clear.size.resizes ?? 0);
  const boxes = (a.drag.size.boxes ?? 0) - (a.clear.size.boxes ?? 0);
  // The drag has to be one: a timer that ran a few times, or a window that ended at
  // the size it began, asks the plate for nothing and every line below is green. And it
  // has to be one the plate could not keep up with box for box: where every box had its
  // resize answered before the next came, the old way of asking passes too.
  say('the window was dragged faster than the plate can be given surfaces, and it was given new ones more than once in it',
    did.steps >= DRAG_SECONDS * 30 && did.to?.[0] < did.from?.[0] && asked >= 2 && boxes >= asked + 5,
    `${did.steps} window sizes in ${Number(did.seconds ?? 0).toFixed(1)} s, from ${did.from?.join(' x ')} to ${did.to?.join(' x ')} points; the page posted ${boxes} canvas boxes, ${asked} resizes answered`);
  const fresh = errors(a.after.size).slice(errors(a.clear.size).length);
  say('no resize was asked for surfaces that were already gone (the app counted no error)', fresh.length === 0 && Array.isArray(a.after.size.errors),
    `${fresh.length} errors: ${fresh.slice(0, 4).join(' | ')}`);
  say(`the plate went on drawing through the drag (no gap over ${DRAG_GAP * 1000} ms)`, rate(a.drag) >= LIVE_PER_SECOND && a.drag.settled.gap <= DRAG_GAP,
    `${tell(a.drag)}; longest gap with the second and a half after it ${Math.round(a.drag.settled.gap * 1000)} ms; before: ${tell(a.clear)}`);
  const { canvas, box, surface } = a.after.size;
  // The app takes a set whose shape is the box's, never one the box could not be cut
  // from: the plate it draws is stretched to the canvas, so a set of the wrong shape is
  // a squashed show, and a set left at a size from the middle of the drag has one.
  // Held to the page's own canvas: an app that missed the last box would agree with its
  // surfaces and with nothing on the screen. And the canvas must have moved, or the size
  // it began at is the right one too.
  const pair = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => n > 1);
  const near = (p) => pair(p) && pair(canvas) && canvas.every((n, i) => Math.abs(n - p[i]) <= 2);
  const moved = pair(canvas) && pair(a.start?.canvas) && canvas[0] < a.start.canvas[0] - 20;
  const px = (p) => (pair(p) ? p.join(' x ') : 'not read');
  say('the plate ended at the size the window ended at', near(box) && near(surface) && moved,
    `the page's canvas is ${px(canvas)} px (${px(a.start?.canvas)} before the drag), the app's box ${px(box)}, the surfaces ${px(surface)}`);
  say(`after the drag it draws at ${KEPT_SHARE * 100}% of its rate before or more`, base >= LIVE_PER_SECOND && rate(a.after) >= base * KEPT_SHARE, `${tell(a.after)}; before: ${tell(a.clear)}`);
  // In the Dock with no wall nobody can see the plate, so its rate there is told and
  // not judged. What it must do is come back.
  say(`and again when the window comes back from the Dock`, docked(a.dockedFrom) && shown(a.back.size) && rate(a.back) >= base * KEPT_SHARE,
    `${tell(a.back)}; in the Dock: ${tell(a.docked)} (${told(a.dockedFrom)}); back: ${told(a.back.size)}`);
  return lines;
}

/** One arm of the minimised show with a wall up, as [name, ok, detail]. */
export function judgeMinimised(got, arm) {
  const a = parsed(got);
  const head = `minimised show, ${NAMES[arm] ?? arm}:`;
  const whole = got?.code === 0 && !!a && !a.error && !!a.clear && !!a.docked && !!a.again;
  const lines = [[`${head} the app opens the wall and reads it before, with its window in the Dock and after`, whole, whole ? '' : unread(got, a)]];
  if (!whole) return lines;
  const say = (name, ok, detail) => lines.push([`${head} ${name}`, !!ok, detail]);
  // What the wall was handed: frames of the page's in one arm, the helper's surfaces
  // in the other. The app's count, not the page's: a page in the Dock can miscount.
  const fed = arm === 'plate' ? 'surfaces' : 'received';
  const per = (p, what) => (p.seconds > 0 ? p[what] / p.seconds : 0);
  const last = (p, i) => {
    const e = Array.isArray(p.each) ? p.each.slice(-LAST_SECONDS) : [];
    const s = e.reduce((n, x) => n + x[0], 0) / 1000;
    return e.length === LAST_SECONDS && s > 0 ? e.reduce((n, x) => n + x[i], 0) / s : 0;
  };
  const trail = (p, i) => (Array.isArray(p.each) ? p.each.map((x) => x[i]).join(' ') : 'not read');
  const tell = (p) => `${per(p, 'presented').toFixed(1)} new frames/s on the wall, taken in ${per(p, fed).toFixed(1)}/s`
    + `; the engine drew ${per(p, 'frames').toFixed(1)}/s, the page's animation frames ${per(p, 'raf').toFixed(1)}/s, its timers ${per(p, 'ticks').toFixed(1)}/s of 20, page ${p.visibility}, ${p.seconds.toFixed(1)} s`;
  const before = per(a.clear, 'presented');
  const feedBefore = per(a.clear, fed);
  const live = before >= LIVE_PER_SECOND && feedBefore >= LIVE_PER_SECOND;
  say('with the window up the wall is fed and presents new frames', live && (a.clear.gpuErrors ?? 0) === 0 && shown(a.clearBefore), `${tell(a.clear)}; ${told(a.clearBefore)}`);
  say('the window was in the Dock from the start of the reading to its end', docked(a.dockedFrom) && docked(a.dockedTo), `at the start: ${told(a.dockedFrom)}; at the end: ${told(a.dockedTo)}`);
  // The wall is what the audience has, so it must itself have been on a screen and in
  // sight: one that went to the Dock with the window can go on being handed frames. The
  // covered check's rule without its cover (macOS's own word, at both ends).
  const metal = (w) => (Array.isArray(w) ? w : []).filter((x) => x.metal);
  const sight = (w) => metal(w).length > 0 && metal(w).every((x) => x.seen === true);
  const where = (w) => (metal(w).length ? metal(w).map((x) => `${x.sameScreen ? 'on the show\'s screen' : 'on a screen of its own'}, seen ${x.seen}`).join('; ') : 'no Metal wall window was up');
  say('the wall stayed in sight from the start of that reading to its end', sight(a.wallsFrom) && sight(a.wallsTo), `at the start: ${where(a.wallsFrom)}; at the end: ${where(a.wallsTo)}`);
  const long = a.docked.seconds >= COVERED_SECONDS * 0.9;
  const kept = (what, i, base) => long && base >= LIVE_PER_SECOND && per(a.docked, what) >= base * KEPT_SHARE && last(a.docked, i) >= base * KEPT_SHARE;
  const share = `${KEPT_SHARE * 100}% of its rate before or more, over all ${COVERED_SECONDS} s and over the last ${LAST_SECONDS} by themselves`;
  say(`minimised, the wall keeps presenting new frames (${share})`, kept('presented', 1, before) && (a.docked.gpuErrors ?? 0) === 0,
    `minimised: ${tell(a.docked)}; its last ${LAST_SECONDS} s: ${last(a.docked, 1).toFixed(1)}; second by second: ${trail(a.docked, 1)}; before: ${before.toFixed(1)}/s`);
  say(`minimised, the wall is still fed (${share})`, kept(fed, 2, feedBefore),
    `taken in ${per(a.docked, fed).toFixed(1)}/s, its last ${LAST_SECONDS} s ${last(a.docked, 2).toFixed(1)}/s; second by second: ${trail(a.docked, 2)}; before: ${feedBefore.toFixed(1)}/s`);
  say('back from the Dock the wall is fed and presents as it did before', live && shown(a.clearAfter) && per(a.again, 'presented') >= before * KEPT_SHARE && per(a.again, fed) >= feedBefore * KEPT_SHARE,
    `${tell(a.again)}; ${told(a.clearAfter)}; before: ${before.toFixed(1)}/s`);
  return lines;
}

/**
 * Both judges against readings whose answer is known. A good reading is green on every
 * line; each fault is red on its own line and on no other, so a drag that never happened
 * or a window that never left the screen cannot pass for a show that stood it.
 */
export function windowedCore({ check }) {
  const reds = (lines) => lines.map(([, ok], i) => (ok ? null : i)).filter((i) => i !== null);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const answer = (a) => ({ code: 0, answer: JSON.stringify(a) });

  const size = (over = {}) => ({ minimised: false, seen: true, resizes: 9, boxes: 130, errors: ['old'], canvas: [2480, 1480], box: [2480, 1480], surface: [2480, 1480], ...over });
  const began = (over = {}) => size({ resizes: 1, boxes: 1, canvas: [2800, 1800], box: [2800, 1800], surface: [2800, 1800], ...over });
  const run = (rate, seconds, gap = 0.02, over = {}) => ({ frames: Math.round(rate * seconds), presented: Math.round(rate * seconds), fed: 0, seconds, gap, ...over });
  const hand = { steps: 178, seconds: 3, from: [1400, 900], to: [1240, 740] };
  const pull = (over = {}) => ({ did: hand, size: size(), plate: run(50, 3, 0.12), settled: run(53, 4.5, 0.12), ...over });
  const drag = (over = {}) => answer({
    start: began(),
    clear: { size: began(), plate: run(60, 4) },
    drag: pull(),
    after: { size: size(), plate: run(60, 4) },
    dockedFrom: size({ minimised: true, seen: false }),
    docked: { size: size({ minimised: true, seen: false }), plate: run(1, 4, 1) },
    back: { size: size(), plate: run(60, 4) }, ...over });
  const dragged = (name, over, want) => { const got = reds(judgeDrag(drag(over))); check(`window drag, the judge: ${name}`, same(got, want), `red lines ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
  check('window drag, the judge: a plate that draws on through a drag is green on all eight lines', same(reds(judgeDrag(drag())), []) && judgeDrag(drag()).length === 8, JSON.stringify(judgeDrag(drag()).filter(([, ok]) => !ok)));
  dragged('a plate that was not drawing before is no bar to hold the drag to', { clear: { size: began(), plate: run(3, 4) } }, [1, 6]);
  dragged('a window that ended at the size it began was not dragged', { drag: pull({ did: { ...hand, to: hand.from } }) }, [2]);
  dragged('a drag of twenty sizes is not one', { drag: pull({ did: { ...hand, steps: 20 } }) }, [2]);
  dragged('a plate asked for new surfaces once was not put to it', { drag: pull({ size: size({ resizes: 2 }) }) }, [2]);
  dragged('resizes from before the drag are not the drag\'s', { clear: { size: began({ resizes: 8 }), plate: run(60, 4) } }, [2]);
  dragged('a drag so gentle that every box had its own resize proves nothing', { drag: pull({ size: size({ boxes: 9 }) }) }, [2]);
  dragged('an app that does not count the page\'s boxes is red', { drag: pull({ size: size({ boxes: undefined }) }) }, [2]);
  dragged('one resize that named a set already gone is red (the fault this is for)', { after: { size: size({ errors: ['old', 'resize: no IOSurface 479'] }), plate: run(60, 4) } }, [3]);
  dragged('an app that does not say its errors is red, not clean', { after: { size: size({ errors: undefined }), plate: run(60, 4) } }, [3]);
  dragged('a picture that stood still for 0.6 s of the drag is red', { drag: pull({ settled: run(50, 4.5, 0.6) }) }, [4]);
  dragged('a plate that stood still over the last resize, after the hand let go, is red', { drag: pull({ plate: run(50, 3, 0.05), settled: run(40, 4.5, 1.2) }) }, [4]);
  dragged('frames drawn and never shown are not a picture', { drag: pull({ plate: run(50, 3, 0.12, { presented: 0 }) }) }, [4]);
  dragged('an app that does not say what it showed is red', { drag: pull({ plate: run(50, 3, 0.12, { presented: undefined }) }) }, [4]);
  dragged('a plate drawn and not shown after the drag is red', { after: { size: size(), plate: run(60, 4, 0.02, { presented: 0 }) } }, [6]);
  dragged('a plate that drew nine frames a second through the drag is red', { drag: pull({ plate: run(9, 3, 0.2) }) }, [4]);
  dragged('a plate left at a size from the middle of the drag is red', { after: { size: size({ surface: [2320, 1320] }), plate: run(60, 4) } }, [5]);
  dragged('an app that missed the last box is red, though its box and its surfaces agree', { after: { size: size({ box: [2320, 1320], surface: [2320, 1320] }), plate: run(60, 4) } }, [5]);
  dragged('a canvas that never changed size is red: the first size would be right too', { after: { size: size({ canvas: [2800, 1800], box: [2800, 1800], surface: [2800, 1800] }), plate: run(60, 4) } }, [5]);
  dragged('a page with no canvas to hold the plate to is red', { after: { size: size({ canvas: null }), plate: run(60, 4) } }, [5]);
  dragged('a plate at 70% of its rate after the drag is red', { after: { size: size(), plate: run(42, 4) } }, [6]);
  dragged('a plate that does not come back from the Dock is red', { back: { size: size(), plate: run(0, 4, 4) } }, [7]);
  dragged('a window that never went to the Dock is red on the Dock\'s line', { dockedFrom: size() }, [7]);
  const stopped = judgeDrag(answer({ error: 'the helper plate never came up to speed' }));
  check('window drag, the judge: an app that could not read is one red line with its reason', stopped.length === 1 && !stopped[0][1] && /up to speed/.test(stopped[0][2]), JSON.stringify(stopped));

  const phase = ({ shown: s = 58, fed = s, seconds = PHASE_SECONDS, dies = Infinity, ...over } = {}) => {
    const each = Array.from({ length: seconds }, (_, i) => (i < dies ? [1000, s, fed] : [1000, 0, 0]));
    const sum = (i) => each.reduce((n, x) => n + x[i], 0);
    return { seconds, raf: 60 * seconds, ticks: 20 * seconds, frames: 60 * seconds, received: sum(2), surfaces: sum(2), presented: sum(1), gpuErrors: 0, each, visibility: 'visible', ...over };
  };
  const under = (over = {}) => phase({ seconds: COVERED_SECONDS, shown: 57, ...over });
  const dock = { minimised: true, seen: false };
  const up = { minimised: false, seen: true };
  const wall = (over = {}) => [{ metal: true, seen: true, sameScreen: true, hidden: 0, ...over }];
  const reading = (over = {}) => answer({ clearBefore: up, clear: phase(), dockedFrom: dock, docked: under(), dockedTo: dock, wallsFrom: wall(), wallsTo: wall(), again: phase(), clearAfter: up, ...over });
  const known = (name, over, want, arm = 'page') => { const got = reds(judgeMinimised(reading(over), arm)); check(`minimised show, the judge: ${name}`, same(got, want), `red lines ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
  check('minimised show, the judge: a wall that keeps its rate with the window in the Dock is green on all seven lines', same(reds(judgeMinimised(reading(), 'page')), []) && judgeMinimised(reading(), 'page').length === 7, '');
  known('a wall that stops when the window goes to the Dock is red on both minimised lines alone', { docked: under({ shown: 0, raf: 0, frames: 0, visibility: 'hidden' }) }, [4, 5]);
  known('a wall at one frame a second (a page on its timers) is red', { docked: under({ shown: 1 }) }, [4, 5]);
  known('a wall live for 26 of the 30 seconds and dead at the end is red, though its average is 87%', { docked: under({ dies: 26 }) }, [4, 5]);
  known('a feed that stops while the wall shows on is red on the feed line', { docked: under({ fed: 0 }) }, [5]);
  known('a reading of eight seconds is not the thirty', { docked: under({ seconds: PHASE_SECONDS }) }, [4, 5]);
  known('a wall at 79% of its rate is red', { docked: under({ shown: 58 * 0.79, fed: 58 }) }, [4]);
  known('a wall at 81% of its rate is green', { docked: under({ shown: 58 * 0.81, fed: 58 }) }, []);
  known('a GPU error in the Dock is red', { docked: under({ gpuErrors: 1 }) }, [4]);
  known('a window that never went to the Dock is red, though the wall kept up', { dockedFrom: up, dockedTo: up }, [2]);
  known('a window that came back before the end is red', { dockedTo: up }, [2]);
  known('a wall that went out of sight with the window is red, though it was handed every frame', { wallsTo: wall({ seen: false }) }, [3]);
  known('a wall that is no Metal window is red', { wallsFrom: wall({ metal: false }) }, [3]);
  known('an app that does not say where its wall was is red', { wallsFrom: null, wallsTo: null }, [3]);
  known('a wall dead before the Dock is red before, in it and after', { clear: phase({ shown: 0 }), docked: under({ shown: 0 }), again: phase({ shown: 0 }) }, [1, 4, 5, 6]);
  known('a wall that does not come back with the window is red on the last line', { again: phase({ shown: 0 }) }, [6]);
  known('a window still in the Dock at the end is red on the last line', { clearAfter: dock }, [6]);
  known('the helper\'s arm reads the surfaces the wall was handed, not the page\'s frames', { clear: phase({ received: 0 }), docked: under({ received: 0 }), again: phase({ received: 0 }) }, [], 'plate');
  const quit = judgeMinimised({ code: 1, answer: null, said: 'crashed' }, 'plate');
  check('minimised show, the judge: an app that quit is one red line', quit.length === 1 && !quit[0][1] && /crashed/.test(quit[0][2]), JSON.stringify(quit));
}

/** The readings in the app, each a launch of its own. `ask` is macshell.mjs's. */
export async function windowedInTheApp({ ask, check, note, root, byName = false }) {
  const run = async (name, question, judge, extra) => {
    const got = await ask(question, { offline: true, timeoutMs: 420_000, extra });
    note(`${name}, the reading: ${typeof got.answer === 'string' ? got.answer : JSON.stringify(got.answer)}`);
    for (const [line, ok, detail] of judge(got)) check(line, ok, detail);
  };
  await run('minimised show, the page\'s plate', minimisedQuestion('page'), (got) => judgeMinimised(got, 'page'), { CG_METAL_PLATE: '0', CG_METAL_PROJECTOR: '1' });
  const dawnNode = process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
  if (dawnNode && !existsSync(dawnNode)) { check('window drag: the dawn.node that CG_DAWN_NODE names is there', false, dawnNode); return; }
  // Asked for by name, two of its three readings left out is not a pass: only the whole
  // run, on a Mac that never had a dawn.node, may go on without them.
  if (!dawnNode && byName) { check('window drag, and the minimised show on the helper\'s plate, were read', false, 'CG_DAWN_NODE names no dawn.node: build one with mac/dawn/build.sh and run this again'); return; }
  if (!dawnNode) {
    note('window drag, and the minimised show on the helper\'s plate: left out, this Mac has no dawn.node (CG_DAWN_NODE names none). Build one with mac/dawn/build.sh and run this again.');
    return;
  }
  const { buildPlateBundle } = await import('./dawnplate-pack.mjs');
  const bundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
  await buildPlateBundle(bundle);
  const helper = { CG_METAL_PLATE: '1', CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: bundle };
  await run('window drag', dragQuestion(), judgeDrag, helper);
  await run('minimised show, the helper\'s plate', minimisedQuestion('plate'), (got) => judgeMinimised(got, 'plate'), helper);
}
