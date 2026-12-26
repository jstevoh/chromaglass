/**
 * macshell's reading of a show covered by another app's window (PLAN 13-native-1u).
 *
 * WHAT WAS REPORTED. On the show Mac with the projector plugged in (2026-12-24, 60 Hz),
 * a window of another app over the show window on the laptop froze the wall: no frame
 * sent and none presented over 1,201 refreshes, the last one staying on the projector.
 * Seen once, with the page drawing the plate and the Metal wall showing it. A wall that
 * stops because somebody dragged a browser over the laptop is a show that stops in
 * front of a room, so it has a check of its own.
 *
 * WHY THE CHECKS THERE WERE NEVER SAW IT. macshell already covers the show window and
 * reads the frame rate (macshell-windows.mjs, "not throttled"), and it is green. But
 * its cover is the app's own window, and under it the app is still the active one. It
 * also takes the front away (check-rate, focus false) without covering anything. What
 * happened in the room is both at once: the window covered AND the app no longer the
 * active one, which is the state macOS and WebKit treat as "nobody is looking". Only a
 * second process can make it, so there is one: mac/Sources/cgcover, a dark window that
 * takes the front as a clicked app does, started and ended by the app's check case
 * check-cover-app (mac/Sources/ChromaGlassNative/CoverCheck.swift).
 *
 * WHAT IS READ. Three phases: the show in the clear (PHASE_SECONDS), the show under
 * the other app's window (COVERED_SECONDS, the long one), the show in the clear again
 * (PHASE_SECONDS). Each is counted a second at a time, so that a wall that kept up and
 * then stopped shows as the seconds it stopped in. In each, every stage a
 * frame passes on its way to the wall is counted, so that a frozen wall also says where
 * it froze: the page's own animation frames (what WebKit stops for a page it thinks
 * nobody sees), its timers, the engine's frames, the frames the page's tap sent (the
 * page-fed wall), the frames or surfaces the app took in, and the new frames the wall
 * presented. Beside them, what the page believed (visible or hidden, focused or not)
 * and what the window server made of the cover.
 *
 * TWO ARMS, because the wall is fed two ways and they do not share a clock:
 *  - 'plate': the helper's Metal plate feeds the wall its own surfaces and the wall's
 *    refresh asks for them (the default since 13-native-1h; needs a dawn.node).
 *  - 'page': the page draws the plate and its tap sends each frame to the Metal wall
 *    (CG_METAL_PLATE=0, CG_METAL_PROJECTOR=1), the arm the freeze was seen on, and
 *    the way back when the helper fails.
 *
 * A READING THAT MEASURED NOTHING IS RED, NOT GREEN. macOS gives the front, an app
 * cannot take it; if the cover never became the front app, never sat above the show
 * window or did not hide it, the wall "keeping up" says nothing, and the line that
 * says the cover covered is red. The same for a wall the cover itself hid: with no
 * projector the Metal wall is a window on the show's screen, and a wall macOS stopped
 * because nothing of it could be seen is another fault than the one read here.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Seconds a phase in the clear lasts: long enough that a wall at ten frames a second
 *  is plainly not one at sixty. */
export const PHASE_SECONDS = 8;
/** Seconds under the cover. The fault was reported over 1,201 refreshes, twenty
 *  seconds at 60 Hz, and nobody wrote down how long the cover had been up when the
 *  wall stopped. The first version of this check held the cover for eight seconds and
 *  judged their average: a review (2026-12-25) showed that a wall live for six of them
 *  and dead after still passed, and that a wall that stops ten seconds in was never
 *  looked at. So the cover stays longer than the whole report, and the last
 *  LAST_SECONDS of it are held to the bar by themselves. */
export const COVERED_SECONDS = 30;
export const LAST_SECONDS = 3;
/** The share of its rate in the clear that a covered wall must keep. Not all of it:
 *  the cover's own app draws, and the first refreshes after the front changes hands
 *  are the window server's. A wall starved by macOS is at none, or at one a second. */
export const KEPT_SHARE = 0.8;
/** New frames a second below which the wall was not a live wall before the cover
 *  (the bar of the wall's own lines: a hundred in ten seconds). */
export const LIVE_PER_SECOND = 10;

/** The question, run in the app's page by --check-eval. One text for both arms; the
 *  arm only changes what it waits for before it opens the wall. `middle` is what is
 *  done to the show window once the wall is up to speed: the cover here, the Dock in
 *  scripts/macshell-windowed.mjs, which holds a wall to the same bars and so must
 *  count it with the same words. */
export const wallQuestion = (arm, middle) => `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { arm: ${JSON.stringify(arm)}, phaseSeconds: ${PHASE_SECONDS}, coveredSeconds: ${COVERED_SECONDS} };
const wire = window.webkit.messageHandlers.chromaglass;
const app = (name, body = null) => wire.postMessage({ name, body });
const m = window.__CHROMAGLASS_NATIVE__ && window.__CHROMAGLASS_NATIVE__.metalProjector;
if (!m) return JSON.stringify(Object.assign(out, { error: 'no metalProjector on the bridge' }));
const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
const frames = () => (dbg() && dbg().webgpu && dbg().webgpu.frames) || 0;
if (out.arm === 'plate') {
  for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) { out.before = await m.state(); if (out.before && out.before.byPlate) break; }
  if (!out.before || !out.before.byPlate) return JSON.stringify(Object.assign(out, { error: 'the app never said the plate can feed a wall (the helper did not open, or the page has the plate)' }));
  await sleep(5000);
} else {
  for (let end = performance.now() + 120000; performance.now() < end && frames() < 120; ) await sleep(250);
  out.before = await m.state();
  if (frames() < 120 || !out.before || !out.before.available) return JSON.stringify(Object.assign(out, { error: 'the page never drew its plate, or this Mac has no Metal wall', frames: frames() }));
  if (out.before.byPlate) return JSON.stringify(Object.assign(out, { error: 'the helper has the plate: this arm is the page-fed wall (CG_METAL_PLATE=0)' }));
}
const key = (k, o) => window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true }, o)));
key('k', { ctrlKey: true });
await sleep(400);
if (!document.querySelector('[data-testid="palette-input"]')) { key('k', { metaKey: true }); await sleep(400); }
const input = document.querySelector('[data-testid="palette-input"]');
if (!input) return JSON.stringify(Object.assign(out, { error: 'the palette did not open' }));
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'send the show');
input.dispatchEvent(new Event('input', { bubbles: true }));
await sleep(400);
const row = document.querySelector('[data-testid="palette-row-open-wall"]');
if (!row) return JSON.stringify(Object.assign(out, { error: 'the palette has no Send the show row' }));
row.click();
for (let end = performance.now() + 10000; performance.now() < end; await sleep(200)) { out.opened = await m.state(); if (out.opened.open) break; }
if (!out.opened || !out.opened.open) return JSON.stringify(Object.assign(out, { error: 'the wall did not open' }));
await sleep(3000);
out.cleared = await app('check-cover-app', { op: 'clear' });
await sleep(1500);
let raf = 0, ticks = 0, spinning = true;
const spin = () => { raf++; if (spinning) requestAnimationFrame(spin); };
requestAnimationFrame(spin);
const timer = setInterval(() => { ticks++; }, 50);
const tap = () => (typeof window.__cgMetalProjector === 'function' ? window.__cgMetalProjector() : null) || {};
const read = () => ({ t: performance.now(), raf: raf, ticks: ticks, frames: frames(), drawn: tap().drawn || 0, sent: tap().sent || 0 });
// One phase is its seconds read one at a time and added up: the wall's counts are
// zeroed at the start of each second and read at its end, so the sum leaves out only
// the few milliseconds the two asks take, and \`each\` keeps, per second, its length in
// milliseconds, the new frames the wall presented and the frames the app took in.
const phase = async (seconds) => {
  const sum = { seconds: 0, raf: 0, ticks: 0, frames: 0, drawn: 0, sent: 0, received: 0, surfaces: 0, presented: 0, repeats: 0, gpuErrors: 0 };
  const each = [];
  for (let i = 0; i < seconds; i++) {
    await m.stats(true);
    const a = read();
    await sleep(1000);
    const b = read();
    const s = await m.stats(false);
    const p = (s && s.projector) || {};
    const r = p.receiver || {};
    const w = p.wall || {};
    const one = {
      seconds: (b.t - a.t) / 1000, raf: b.raf - a.raf, ticks: b.ticks - a.ticks, frames: b.frames - a.frames,
      drawn: b.drawn - a.drawn, sent: b.sent - a.sent,
      received: r.received || 0, surfaces: r.surfaces || 0, presented: w.presented || 0, repeats: w.repeats || 0, gpuErrors: w.gpuErrors || 0,
    };
    for (const k in sum) sum[k] += one[k];
    each.push([Math.round(one.seconds * 1000), one.presented, Math.max(one.received, one.surfaces)]);
  }
  return Object.assign(sum, { each: each, visibility: document.visibilityState, focus: document.hasFocus() });
};
// The clear reading is the bar the covered one is held to, so it must not start while
// the show is still coming up: on the first reading (2026-12-25, a busy Mac) the
// engine drew 5 to 26 frames a second for its first fourteen seconds and 60 from the
// fifteenth, the clear phase fell in the slow part (9.9 new frames a second) and the
// covered phase after it looked three times better than the clear. So wait, a second
// at a time, until the wall takes in at least four fifths of what it can be given
// (the lesser of the page's animation frames and the wall's own refreshes) for three
// seconds running, and say so with the whole trail if two minutes do not bring it.
out.warm = [];
for (let end = performance.now() + 120000, good = 0; good < 3; ) {
  if (performance.now() > end) return JSON.stringify(Object.assign(out, { error: 'the wall never came up to speed in the clear (frames taken in each second, of the frames on offer): ' + out.warm.join(', ') }));
  await m.stats(true);
  const a = read();
  await sleep(1000);
  const b = read();
  const s = await m.stats(false);
  const w = (s && s.projector && s.projector.wall) || {};
  const r = (s && s.projector && s.projector.receiver) || {};
  const took = Math.max(r.received || 0, r.surfaces || 0);
  const offer = Math.min(b.raf - a.raf, (w.presented || 0) + (w.repeats || 0));
  out.warm.push(took + '/' + offer);
  good = offer >= 10 && took >= offer * 0.8 ? good + 1 : 0;
}
${middle}spinning = false;
clearInterval(timer);
out.closedFromPage = await m.close();
return JSON.stringify(out);
`;

/** The cover's own middle: in the clear, under the cover, in the clear again. */
export const coveredQuestion = (arm) => wallQuestion(arm, `try {
  out.clearBefore = await app('check-cover-app', { op: 'state' });
  out.clear = await phase(${PHASE_SECONDS});
  out.coverOn = await app('check-cover-app', { op: 'on', seconds: ${COVERED_SECONDS + 20} });
  out.covered = await phase(${COVERED_SECONDS});
  out.coverOff = await app('check-cover-app', { op: 'off' });
  await sleep(1000);
  out.again = await phase(${PHASE_SECONDS});
  out.clearAfter = await app('check-cover-app', { op: 'state' });
} catch (err) {
  out.error = 'the reading stopped: ' + String(err && err.message ? err.message : err);
  try { await app('check-cover-app', { op: 'off' }); } catch (e) {}
}
`);

const NAMES = { plate: 'the helper\'s plate', page: 'the page\'s plate' };

/**
 * The lines of one arm's reading, as [name, ok, detail]. Pure, so that the core check
 * can hand it a frozen wall and a cover that never covered and see both come out red
 * without a Mac.
 *
 * "New frames on the wall" is the wall's own count of frames it presented that it had
 * not presented before (CGMetalWall's `presented`; a refresh that shows the last frame
 * again is a `repeat`). It is the one number that is the fault: the page can stop its
 * animation frames and the show still be fine, if the wall is fed another way.
 */
export function judgeCovered(got, arm) {
  let a = got?.answer;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch { a = null; } }
  const head = `covered show, ${NAMES[arm] ?? arm}:`;
  const lines = [[`${head} the app opens the wall and reads it in the clear, covered and in the clear again`,
    got?.code === 0 && !!a && !a.error && !!a.clear && !!a.covered && !!a.again,
    a?.error ?? (a ? '' : `exit ${got?.code}; the app said: ${got?.said}`)]];
  if (!a || !a.clear || !a.covered || !a.again) return lines;
  const say = (name, ok, detail) => lines.push([`${head} ${name}`, !!ok, detail]);
  const per = (p, what) => (p.seconds > 0 ? p[what] / p.seconds : 0);
  const stages = (p) => `${per(p, 'presented').toFixed(1)} new frames/s on the wall (repeats ${p.repeats}), taken in ${per(p, arm === 'plate' ? 'surfaces' : 'received').toFixed(1)}/s`
    + (arm === 'page' ? `, the page sent ${per(p, 'sent').toFixed(1)}/s` : '')
    + `, the engine drew ${per(p, 'frames').toFixed(1)}/s, the page's animation frames ${per(p, 'raf').toFixed(1)}/s, its timers ${per(p, 'ticks').toFixed(1)}/s of 20, page ${p.visibility}${p.focus ? ' with' : ' without'} the focus, ${p.seconds.toFixed(1)} s`;
  // What feeds the wall is judged beside what it shows. On the first Mac read
  // (13-native-1u-e) the wall showed a new frame on about half its refreshes, so its
  // feed could fall by two fifths under a cover and the new frames on the wall not
  // move: a slowed feed is the start of the fault and must not hide behind that.
  const fed = arm === 'plate' ? 'surfaces' : 'received';
  // The last seconds of a phase by themselves: [milliseconds, new frames, taken in].
  const last = (p, i) => {
    const e = Array.isArray(p.each) ? p.each.slice(-LAST_SECONDS) : [];
    const s = e.reduce((n, x) => n + x[0], 0) / 1000;
    return e.length === LAST_SECONDS && s > 0 ? e.reduce((n, x) => n + x[i], 0) / s : 0;
  };
  const trail = (p, i) => (Array.isArray(p.each) ? p.each.map((x) => x[i]).join(' ') : 'not read');
  // A phase "in the clear" must be one: with the terminal or any other window already
  // over the show, the covered phase would be held to a covered one.
  const open = (c) => !!c && c.showSeen === true && c.coverUp === false;
  const openly = (c) => (c ? `macOS counts the show window as seen ${c.showSeen}, a cover running ${c.coverUp}, the show's app active ${c.active}` : 'the window was not asked about');
  const before = per(a.clear, 'presented');
  const feedBefore = per(a.clear, fed);
  say('in the clear the wall is fed and presents new frames',
    before >= LIVE_PER_SECOND && feedBefore >= LIVE_PER_SECOND && (a.clear.gpuErrors ?? 0) === 0 && open(a.clearBefore),
    `${stages(a.clear)}; ${openly(a.clearBefore)}`);
  // The cover must have covered at both ends of the phase: an app that got the front
  // and lost it again to the show (a page that asks for it back) read nothing.
  const on = a.coverOn ?? {};
  const end = a.coverOff?.atEnd ?? {};
  // And macOS itself must count the show window as covered (not "seen"): that, not the
  // rect arithmetic, is what starves a window. The first reading (2026-12-25) had a
  // cover over 100% of the show window that macOS still saw the window through, and
  // the page under it kept every animation frame: a reading of nothing.
  const held = (c) => c.coverUp === true && c.coverFront === true && c.coverAbove === true && c.coverHides >= 0.95 && c.active === false && c.showSeen === false;
  const told = (c) => `cover running ${c.coverUp}, its app in front ${c.coverFront}, its window above the show's ${c.coverAbove} and over ${Math.round((c.coverHides ?? 0) * 100)}% of it, the show's app active ${c.active}, macOS counts the show window as seen ${c.showSeen}`;
  say('another app\'s window took the front and hid the show window (macOS counts it as covered), from the start of the covered reading to its end',
    held(on) && held(end), `at the start: ${told(on)}; at the end: ${told(end)}`);
  // The wall this reading is about is the Metal one. With a projector it is on the
  // projector's screen and no cover on the laptop touches it; without, it is a window
  // on the show's screen that the show window was moved off (`clear`). Read at both
  // ends, as the cover is: a wall hidden when the cover went up and back in view by
  // its end was not in view for the reading.
  const metal = (c) => (Array.isArray(c.walls) ? c.walls : []).filter((w) => w.metal);
  const inView = (c) => metal(c).length > 0 && metal(c).every((w) => w.seen === true && w.hidden <= 0.05);
  const where = (c) => (metal(c).length ? metal(c).map((w) => `wall ${w.sameScreen ? 'on the show\'s screen' : 'on a screen of its own'}: seen ${w.seen}, ${Math.round(w.hidden * 100)}% under the cover`).join('; ') : 'no Metal wall window was up');
  say('the cover left the wall itself in view (a wall nobody can see is another fault)',
    inView(on) && inView(end), `at the start: ${where(on)}; at the end: ${where(end)}; the show window was moved off it: ${JSON.stringify(a.cleared)}`);
  const during = per(a.covered, 'presented');
  const whole = a.covered.seconds >= COVERED_SECONDS * 0.9;
  say(`under the cover the wall keeps presenting new frames (${Math.round(KEPT_SHARE * 100)}% of its rate in the clear or more, over all ${COVERED_SECONDS} s and over the last ${LAST_SECONDS} by themselves)`,
    before >= LIVE_PER_SECOND && whole && during >= before * KEPT_SHARE && last(a.covered, 1) >= before * KEPT_SHARE && (a.covered.gpuErrors ?? 0) === 0,
    `covered: ${stages(a.covered)}; its last ${LAST_SECONDS} s: ${last(a.covered, 1).toFixed(1)} new frames/s; second by second: ${trail(a.covered, 1)}; GPU errors ${a.covered.gpuErrors}; in the clear before: ${before.toFixed(1)} new frames/s`);
  const feedDuring = per(a.covered, fed);
  say(`under the cover the wall is still fed (${Math.round(KEPT_SHARE * 100)}% of what it took in in the clear or more, over all of it and over the last ${LAST_SECONDS} s)`,
    feedBefore >= LIVE_PER_SECOND && whole && feedDuring >= feedBefore * KEPT_SHARE && last(a.covered, 2) >= feedBefore * KEPT_SHARE,
    `covered: taken in ${feedDuring.toFixed(1)}/s, its last ${LAST_SECONDS} s ${last(a.covered, 2).toFixed(1)}/s; second by second: ${trail(a.covered, 2)}; in the clear before: ${feedBefore.toFixed(1)}/s`);
  const after = per(a.again, 'presented');
  say('with the cover gone the show window is in the clear again and the wall presents as it did before it',
    before >= LIVE_PER_SECOND && after >= before * KEPT_SHARE && open(a.clearAfter), `after: ${stages(a.again)}; ${openly(a.clearAfter)}; before: ${before.toFixed(1)} new frames/s`);
  return lines;
}

/**
 * The judge against readings whose answer is known (the cloud's part of this check,
 * `npm run macshell -- --core`): a live wall under a real cover is green on every
 * line; a wall frozen under the cover is red on the covered line and nowhere else;
 * a cover that never took the front, or that hid the wall, is red on its own line,
 * so a wall that "kept up" under no cover cannot pass for the fix.
 */
export function coveredCore({ check }) {
  // A phase at `shown` new frames a second on the wall and `fed` taken in, for
  // `seconds`; both are nothing before the second `starts` and from the second `dies`.
  const phase = ({ shown = 58, fed = shown, seconds = PHASE_SECONDS, starts = 0, dies = Infinity, ...over } = {}) => {
    const each = Array.from({ length: seconds }, (_, i) => (i >= starts && i < dies ? [1000, shown, fed] : [1000, 0, 0]));
    const sum = (i) => each.reduce((n, x) => n + x[i], 0);
    return { seconds, raf: 60 * seconds, ticks: 20 * seconds, frames: 60 * seconds, drawn: 60 * seconds, sent: 60 * seconds, received: sum(2), surfaces: sum(2), presented: sum(1), repeats: 60 * seconds - sum(1), gpuErrors: 0, each, visibility: 'visible', focus: true, ...over };
  };
  const under = (over = {}) => phase({ shown: 57, seconds: COVERED_SECONDS, focus: false, ...over });
  const wall = (over = {}) => ({ metal: true, seen: true, sameScreen: true, hidden: 0, underShow: false, ...over });
  const cover = (over = {}) => ({ active: false, showSeen: false, showKey: false, coverUp: true, coverFront: true, coverAbove: true, coverHides: 1, walls: [wall()], ...over });
  const clear = (over = {}) => ({ active: true, showSeen: true, showKey: true, coverUp: false, coverFront: false, coverAbove: false, coverHides: 0, walls: [wall()], ...over });
  const reading = (over = {}) => ({ code: 0, answer: JSON.stringify({ arm: 'page', cleared: { cleared: true }, clearBefore: clear(), clear: phase(), coverOn: cover(), covered: under(), coverOff: { atEnd: cover() }, again: phase(), clearAfter: clear(), ...over }) });
  const reds = (got, arm = 'page') => judgeCovered(got, arm).map(([, ok], i) => (ok ? null : i)).filter((i) => i !== null);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const known = (name, over, want, arm = 'page') => { const got = reds(reading(over), arm); check(`covered show, the judge: ${name}`, same(got, want), `red lines ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
  check('covered show, the judge: a wall that keeps its rate under another app\'s window is green on all seven lines', same(reds(reading()), []) && judgeCovered(reading(), 'page').length === 7, `red lines ${JSON.stringify(reds(reading()))}`);
  // The fault as it was seen: the page's animation frames stop, nothing is sent, the
  // wall presents nothing new and repeats its last frame on every refresh.
  known('a wall with no new frame under the cover is red on the two covered lines alone', { covered: under({ shown: 0, raf: 0, frames: 0, drawn: 0, sent: 0, visibility: 'hidden' }) }, [4, 5]);
  known('a wall cut to one frame a second under the cover is red too', { covered: under({ shown: 1 }) }, [4, 5]);
  // The two a review of the first version found green: live, then dead; shown, not fed.
  known('a wall live for 26 of the cover\'s 30 seconds and dead for the last four is red, though its average is 87%', { covered: under({ dies: 26 }) }, [4, 5]);
  known('a wall dead for the cover\'s first ten seconds and live again by its end is red: the whole of it is held to the bar, not its end alone', { covered: under({ starts: 10 }) }, [4, 5]);
  known('a wall that goes on showing while nothing feeds it is red on the feed line', { covered: under({ fed: 0 }) }, [5]);
  known('a feed cut by two fifths under the cover is red on the feed line, though the wall shows as many new frames', { covered: under({ fed: 35 }), clear: phase({ shown: 34, fed: 58 }), again: phase({ shown: 34, fed: 58 }) }, [5]);
  known('a covered phase that ended after eight seconds is red: the cover was not held', { covered: under({ seconds: PHASE_SECONDS }) }, [4, 5]);
  // Each bar from both sides, one field at a time.
  known('a wall at 79% of its clear rate under the cover is red', { covered: under({ shown: 58 * 0.79, fed: 58 }) }, [4]);
  known('a wall at 81% of its clear rate under the cover is green', { covered: under({ shown: 58 * 0.81, fed: 58 }) }, []);
  known('a wall at nine new frames a second in the clear is no bar to hold a covered one to', { clear: phase({ shown: 9, fed: 58 }), covered: under({ shown: 9, fed: 58 }), again: phase({ shown: 9, fed: 58 }) }, [1, 4, 6]);
  known('a GPU error under the cover is red on the covered line', { covered: under({ gpuErrors: 1 }) }, [4]);
  known('a cover whose app never took the front is red, though the wall kept up', { coverOn: cover({ coverFront: false }) }, [2]);
  known('a cover that was not running is red', { coverOn: cover({ coverUp: false }) }, [2]);
  known('a show whose app stayed the active one is red', { coverOn: cover({ active: true }) }, [2]);
  known('a cover macOS still sees the show window through is red, though it is over all of it and the wall kept up', { coverOn: cover({ showSeen: true }), coverOff: { atEnd: cover({ showSeen: true }) } }, [2]);
  known('a cover the show window came back over before the end is red', { coverOff: { atEnd: cover({ coverAbove: false }) } }, [2]);
  known('a cover over 94% of the show window is red', { coverOn: cover({ coverHides: 0.94 }) }, [2]);
  known('a wall macOS no longer counts as seen at the end is red on the wall-in-view line', { coverOff: { atEnd: cover({ walls: [wall({ seen: false })] }) } }, [3]);
  known('a wall under the cover at its start is red on the wall-in-view line, though it was clear by the end', { coverOn: cover({ walls: [wall({ hidden: 1 })] }) }, [3]);
  known('no Metal wall window up is red on the wall-in-view line', { coverOff: { atEnd: cover({ walls: [wall({ metal: false })] }) } }, [3]);
  known('a show window already covered before the cover is red on the clear line: covered would be held to covered', { clearBefore: clear({ showSeen: false }) }, [1]);
  known('a cover still up after the reading is red on the last line', { clearAfter: clear({ coverUp: true }) }, [6]);
  known('a wall dead before the cover is red before, under and after it', { clear: phase({ shown: 0 }), covered: under({ shown: 0 }), again: phase({ shown: 0 }) }, [1, 4, 5, 6]);
  known('a wall that does not come back when the cover goes is red on the last line', { again: phase({ shown: 0 }) }, [6]);
  const error = judgeCovered({ code: 0, answer: JSON.stringify({ error: 'the wall did not open' }) }, 'page');
  check('covered show, the judge: an app that could not read is one red line with its reason', error.length === 1 && error[0][1] === false && /did not open/.test(error[0][2]), JSON.stringify(error));
  const quit = judgeCovered({ code: 1, answer: null, said: 'crashed' }, 'plate');
  check('covered show, the judge: an app that quit without an answer is one red line', quit.length === 1 && quit[0][1] === false && /crashed/.test(quit[0][2]), JSON.stringify(quit));
  // The helper's wall takes surfaces and no frames from the page: the same reading is
  // green read as the helper's arm and red on both feed bars read as the page's.
  const handed = { clear: phase({ received: 0 }), covered: under({ received: 0 }), again: phase({ received: 0 }) };
  const plate = judgeCovered(reading(handed), 'plate');
  check('covered show, the judge: the helper\'s arm reads the surfaces the wall was handed, by its own name', same(reds(reading(handed), 'plate'), []) && same(reds(reading(handed), 'page'), [1, 5]) && plate.every(([name]) => name.includes('the helper\'s plate')) && /taken in 57\.0\/s/.test(plate[4][2]) && !/the page sent/.test(plate[4][2]), plate[4][2]);
}

/**
 * The reading in the app, both arms, each a launch of its own. Called by macshell.mjs
 * with its `ask` (which starts the built app on a question) after the wall's lines.
 * The cover is a product of the same package and is built here, beside the app,
 * because macshell builds only the app's product.
 */
export async function coveredInTheApp({ ask, check, note, root }) {
  const pkg = join(root, 'mac');
  const built = spawnSync('swift', ['build', '--package-path', pkg, '--product', 'cgcover'], { encoding: 'utf8', timeout: 600_000 });
  check('covered show: the cover (another app\'s window) builds', built.status === 0,
    built.status === 0 ? '' : `${built.stdout}\n${built.stderr}`.split('\n').filter((l) => /error/.test(l)).slice(0, 8).join(' | '));
  if (built.status !== 0) return;
  const run = async (arm, extra) => {
    const got = await ask(coveredQuestion(arm), { offline: true, timeoutMs: 420_000, extra });
    // The whole reading on one line, green or red: this check is also how the next
    // person finds which stage stopped, and a green line prints no detail.
    note(`covered show, ${NAMES[arm]}, the reading: ${typeof got.answer === 'string' ? got.answer : JSON.stringify(got.answer)}`);
    for (const [name, ok, detail] of judgeCovered(got, arm)) check(name, ok, detail);
  };
  await run('page', { CG_METAL_PLATE: '0', CG_METAL_PROJECTOR: '1' });
  const dawnNode = process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
  // A dawn.node that was named and is not there is a mistake in the command, not a Mac
  // without one: left as a note, the run was green with half of it missing.
  if (dawnNode && !existsSync(dawnNode)) { check('covered show, the helper\'s plate: the dawn.node that CG_DAWN_NODE names is there', false, dawnNode); return; }
  if (!dawnNode) {
    note('covered show, the helper\'s plate: left out, this Mac has no dawn.node (CG_DAWN_NODE names none). Build one with mac/dawn/build.sh and run this again for the wall the helper feeds.');
    return;
  }
  const { buildPlateBundle } = await import('./dawnplate-pack.mjs');
  const bundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
  await buildPlateBundle(bundle);
  await run('plate', { CG_METAL_PLATE: '1', CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: bundle });
}
