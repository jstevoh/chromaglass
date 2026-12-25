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
 * WHAT IS READ. Three phases of PHASE_SECONDS each: the show in the clear, the show
 * under the other app's window, the show in the clear again. In each, every stage a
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

/** Seconds a phase lasts: long enough that a wall at ten frames a second is plainly
 *  not one at sixty, short enough that three of them and the launch stay under the
 *  app question's two minutes. */
export const PHASE_SECONDS = 8;
/** The share of its rate in the clear that a covered wall must keep. Not all of it:
 *  the cover's own app draws, and the first refreshes after the front changes hands
 *  are the window server's. A wall starved by macOS is at none, or at one a second. */
export const KEPT_SHARE = 0.8;
/** New frames a second below which the wall was not a live wall before the cover
 *  (the bar of the wall's own lines: a hundred in ten seconds). */
export const LIVE_PER_SECOND = 10;

/** The question, run in the app's page by --check-eval. One text for both arms; the
 *  arm only changes what it waits for before it opens the wall. */
export const coveredQuestion = (arm) => `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { arm: ${JSON.stringify(arm)}, phaseSeconds: ${PHASE_SECONDS} };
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
const phase = async () => {
  await m.stats(true);
  const a = read();
  await sleep(${PHASE_SECONDS * 1000});
  const b = read();
  const s = await m.stats(false);
  const p = (s && s.projector) || {};
  const r = p.receiver || {};
  const w = p.wall || {};
  return {
    seconds: (b.t - a.t) / 1000, raf: b.raf - a.raf, ticks: b.ticks - a.ticks, frames: b.frames - a.frames,
    drawn: b.drawn - a.drawn, sent: b.sent - a.sent,
    received: r.received || 0, surfaces: r.surfaces || 0, presented: w.presented || 0, repeats: w.repeats || 0, gpuErrors: w.gpuErrors || 0,
    visibility: document.visibilityState, focus: document.hasFocus(),
  };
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
try {
  out.clear = await phase();
  out.coverOn = await app('check-cover-app', { op: 'on', seconds: ${PHASE_SECONDS + 15} });
  out.covered = await phase();
  out.coverOff = await app('check-cover-app', { op: 'off' });
  await sleep(1000);
  out.again = await phase();
} catch (err) {
  out.error = 'the reading stopped: ' + String(err && err.message ? err.message : err);
  try { await app('check-cover-app', { op: 'off' }); } catch (e) {}
}
spinning = false;
clearInterval(timer);
out.closedFromPage = await m.close();
return JSON.stringify(out);
`;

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
  const before = per(a.clear, 'presented');
  say('in the clear the wall presents new frames',
    before >= LIVE_PER_SECOND && (a.clear.gpuErrors ?? 0) === 0, stages(a.clear));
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
  // on the show's screen that the show window was moved off (`clear`).
  const walls = (Array.isArray(end.walls) ? end.walls : []).filter((w) => w.metal);
  say('the cover left the wall itself in view (a wall nobody can see is another fault)',
    walls.length > 0 && walls.every((w) => w.seen === true && w.hidden <= 0.05),
    walls.length ? walls.map((w) => `wall ${w.sameScreen ? 'on the show\'s screen' : 'on another screen'}: seen ${w.seen}, ${Math.round(w.hidden * 100)}% under the cover`).join('; ') + `; the show window was moved off it: ${JSON.stringify(a.cleared)}` : 'no Metal wall window was up');
  const during = per(a.covered, 'presented');
  say(`under the cover the wall keeps presenting new frames (${Math.round(KEPT_SHARE * 100)}% of its rate in the clear or more)`,
    before >= LIVE_PER_SECOND && during >= before * KEPT_SHARE && (a.covered.gpuErrors ?? 0) === 0,
    `covered: ${stages(a.covered)}; in the clear before: ${before.toFixed(1)} new frames/s`);
  const after = per(a.again, 'presented');
  say('with the cover gone the wall presents as it did before it',
    before >= LIVE_PER_SECOND && after >= before * KEPT_SHARE, `after: ${stages(a.again)}; before: ${before.toFixed(1)} new frames/s`);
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
  const phase = (presented, over = {}) => ({ seconds: 8, raf: 480, ticks: 160, frames: 480, drawn: 480, sent: 480, received: presented, surfaces: presented, presented, repeats: 480 - presented, gpuErrors: 0, visibility: 'visible', focus: true, ...over });
  const cover = (over = {}) => ({ active: false, showSeen: false, showKey: false, coverUp: true, coverFront: true, coverAbove: true, coverHides: 1, walls: [{ metal: true, seen: true, sameScreen: true, hidden: 0, underShow: false }], ...over });
  const reading = (over = {}) => ({ code: 0, answer: JSON.stringify({ arm: 'page', cleared: { cleared: true }, clear: phase(470), coverOn: cover(), covered: phase(465, { focus: false }), coverOff: { atEnd: cover() }, again: phase(470), ...over }) });
  const reds = (got, arm = 'page') => judgeCovered(got, arm).map(([, ok], i) => (ok ? null : i)).filter((i) => i !== null);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const live = reds(reading());
  check('covered show, the judge: a wall that keeps its rate under another app\'s window is green on all six lines', same(live, []) && judgeCovered(reading(), 'page').length === 6, `red lines ${JSON.stringify(live)}`);
  // The fault as it was seen: the page's animation frames stop, nothing is sent, the
  // wall presents nothing new and repeats its last frame on every refresh.
  const frozen = reds(reading({ covered: phase(0, { raf: 0, frames: 0, drawn: 0, sent: 0, focus: false, visibility: 'hidden' }) }));
  check('covered show, the judge: a wall with no new frame under the cover is red on the covered line alone', same(frozen, [4]), `red lines ${JSON.stringify(frozen)}`);
  const slow = reds(reading({ covered: phase(8, { raf: 8, frames: 8, sent: 8, focus: false }) }));
  check('covered show, the judge: a wall cut to one frame a second under the cover is red too', same(slow, [4]), `red lines ${JSON.stringify(slow)}`);
  const never = reds(reading({ coverOn: cover({ coverFront: false, active: true }) }));
  check('covered show, the judge: a cover that never took the front is red, though the wall kept up', same(never, [2]), `red lines ${JSON.stringify(never)}`);
  const through = reds(reading({ coverOn: cover({ showSeen: true }), coverOff: { atEnd: cover({ showSeen: true }) } }));
  check('covered show, the judge: a cover macOS still sees the show window through is red, though it is over all of it and the wall kept up', same(through, [2]), `red lines ${JSON.stringify(through)}`);
  const lost = reds(reading({ coverOff: { atEnd: cover({ coverAbove: false }) } }));
  check('covered show, the judge: a cover the show window came back over before the end is red', same(lost, [2]), `red lines ${JSON.stringify(lost)}`);
  const part = reds(reading({ coverOn: cover({ coverHides: 0.6 }) }));
  check('covered show, the judge: a cover over six tenths of the show window is red', same(part, [2]), `red lines ${JSON.stringify(part)}`);
  const hid = reds(reading({ coverOff: { atEnd: cover({ walls: [{ metal: true, seen: false, sameScreen: true, hidden: 1 }] }) } }));
  check('covered show, the judge: a wall the cover itself hid is red on the wall-in-view line', same(hid, [3]), `red lines ${JSON.stringify(hid)}`);
  const none = reds(reading({ coverOff: { atEnd: cover({ walls: [] }) } }));
  check('covered show, the judge: no Metal wall window up is red on the wall-in-view line', same(none, [3]), `red lines ${JSON.stringify(none)}`);
  const dead = reds(reading({ clear: phase(0), covered: phase(0), again: phase(0) }));
  check('covered show, the judge: a wall dead before the cover is red before, under and after it', same(dead, [1, 4, 5]), `red lines ${JSON.stringify(dead)}`);
  const stuck = reds(reading({ again: phase(0) }));
  check('covered show, the judge: a wall that does not come back when the cover goes is red on the last line', same(stuck, [5]), `red lines ${JSON.stringify(stuck)}`);
  const error = judgeCovered({ code: 0, answer: JSON.stringify({ error: 'the wall did not open' }) }, 'page');
  check('covered show, the judge: an app that could not read is one red line with its reason', error.length === 1 && error[0][1] === false && /did not open/.test(error[0][2]), JSON.stringify(error));
  const quit = judgeCovered({ code: 1, answer: null, said: 'crashed' }, 'plate');
  check('covered show, the judge: an app that quit without an answer is one red line', quit.length === 1 && quit[0][1] === false && /crashed/.test(quit[0][2]), JSON.stringify(quit));
  const plate = judgeCovered(reading(), 'plate');
  check('covered show, the judge: the helper\'s arm reads the surfaces the wall was handed, by its own name', plate.every(([name]) => name.includes('the helper\'s plate')) && /taken in 58\.\d\/s/.test(plate[4][2]) && !/the page sent/.test(plate[4][2]), plate[4][2]);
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
    const got = await ask(coveredQuestion(arm), { offline: true, timeoutMs: 360_000, extra });
    // The whole reading on one line, green or red: this check is also how the next
    // person finds which stage stopped, and a green line prints no detail.
    note(`covered show, ${NAMES[arm]}, the reading: ${typeof got.answer === 'string' ? got.answer : JSON.stringify(got.answer)}`);
    for (const [name, ok, detail] of judgeCovered(got, arm)) check(name, ok, detail);
  };
  await run('page', { CG_METAL_PLATE: '0', CG_METAL_PROJECTOR: '1' });
  const dawnNode = process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
  if (!dawnNode || !existsSync(dawnNode)) {
    note('covered show, the helper\'s plate: left out, this Mac has no dawn.node (CG_DAWN_NODE names none). Build one with mac/dawn/build.sh and run this again for the wall the helper feeds.');
    return;
  }
  const { buildPlateBundle } = await import('./dawnplate-pack.mjs');
  const bundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
  await buildPlateBundle(bundle);
  await run('plate', { CG_METAL_PLATE: '1', CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: bundle });
}
