/**
 * The projector's mode changed while the Mac plate's helper feeds its wall, read in the
 * app (13-native-1h-2l): `npm run macshell -- --modechange`, on a Mac with an outside
 * screen and a dawn.node.
 *
 * Why. The wall the helper feeds is handed surfaces of the projector's own size, one
 * pixel to one. A projector does not always keep the size it opened at: a loose cord, a
 * switcher, a venue's own box or somebody in the Displays pane can move it from
 * 3840 x 2160 to 1920 x 1080 in the middle of a show, and back. The rule that the wall
 * then asks the plate for a stage of the new size went in with 13-native-1h-2 and is held
 * by known answers in `--core`, which make up the sizes. Nobody had seen it on a screen
 * that really changed, because the note that asked for the reading believed no script
 * could change one. `check-projector-menu` can: it takes the mode by the same road as the
 * app's own Projector menu, so this reading is also what the owner gets from that menu.
 *
 * What it does. The wall opens on the outside screen and warms up; its rate there is the
 * bar for the rest. Then the screen is changed to another size (1920 x 1080 at 60 Hz when
 * it lists that) and back, and, when the screen lists its own size at 30 Hz, to that and
 * back too: the size stays and only the clock halves, which is what a too-thin cord does.
 * After each change it asks until the wall, the surfaces and the engine's canvas have
 * all reached the new size, then reads eight seconds.
 *
 * What it holds, per change: macOS took the mode; the three sizes got there within
 * `FOLLOW_SECONDS`; the picture is lit; the wall went on at four fifths of the rate it
 * had, or of what the new clock allows; no GPU error from the change to the end of the
 * reading. And at the end the screen is as it was found. A change that did not happen is
 * red on every line of its step: a wall that "kept its size" through a change macOS
 * refused would otherwise be green.
 *
 * It changes a real screen's mode, so it is behind its own flag and never part of a plain
 * run. The change lasts for the log-in session and not for the app's life: an app that
 * dies in the middle leaves the projector in the other mode, and the red line says so.
 *
 * After the wall closes it also writes down what the laptop's own plate did for 45
 * seconds (13-native-1h-2m: it had shown every other frame there for about 40). That part
 * is a reading and not a line: no Mac has given it a bar yet, and the engine's canvas
 * size, which is half of what 2m asks, is not something the app can be asked for once no
 * wall is up. The plate's own report on disk has it.
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { KEPT_SHARE, LIVE_PER_SECOND, PHASE_SECONDS, wallQuestion } from './macshell-covered.mjs';

/** How long the wall, the surfaces and the canvas have to reach a new size, in seconds. */
export const FOLLOW_SECONDS = 5;
/** How long the reading goes on asking, so that a late one is told from one that never came. */
export const ASK_SECONDS = 20;
/** The least of a surface the engine's canvas may be, each way, when the surface is over
 * CANVAS_WHOLE pixels: such a stage opens at three quarters (13-native-1h-2b). A smaller one
 * opens whole, so it is held to the whole of it: with the share allowed everywhere, a canvas
 * stuck at 1920 x 1080 passed for one that had followed the wall to 2560 x 1440. */
export const CANVAS_SHARE = 0.75;
export const CANVAS_WHOLE = 2880 * 1620;
/** How much of the light it had before the change the wall must have after it. A picture
 * left in one corner of a bigger wall is over half lit, and passed a bar on light alone. */
export const LIT_KEPT = 0.8;
/** Where the helper's list of its own errors stops growing (DawnPlate.swift): a list this
 * long cannot say whether there was another. */
const ERRORS_FULL = 20;
/** How long the laptop's plate is read once the wall has closed, in seconds. */
export const AFTER_SECONDS = 45;

/** Adds a canvas size to the list of those seen, when it is one and is not the size last
 * seen. Printed into the page's question as it stands here, like the pick below. */
export function sawCanvas(sizes, ms, drawn) {
  const last = sizes[sizes.length - 1];
  if (!drawn || drawn.length !== 2) return;
  if (!last || last[1][0] !== drawn[0] || last[1][1] !== drawn[1]) sizes.push([ms, drawn]);
}

/**
 * The modes to visit, from what the app says of one screen. `other` is a different size
 * at about 60 Hz: 1920 x 1080 when it is there and is not where the screen stands, else
 * the largest that is. `thin` is the screen's own size at about 30 Hz, or nothing. Pure,
 * and printed into the page's question as it stands here, so the known answers below are
 * of the code that runs.
 */
export function pickModes(display) {
  const modes = (display.modes || []).map((name) => {
    const n = (String(name).match(/\d+(\.\d+)?/g) || []).map(Number);
    return { width: n[0], height: n[1], hz: n[2] };
  }).filter((x) => x.width > 0 && x.height > 0 && x.hz > 0);
  const size = (x) => x.width === display.width && x.height === display.height;
  const near = (hz) => (x) => Math.abs(x.hz - hz) < 1.5;
  const others = modes.filter((x) => !size(x) && near(60)(x)).sort((a, b) => b.width * b.height - a.width * a.height);
  const other = others.find((x) => x.width === 1920 && x.height === 1080) || others[0] || null;
  const thin = near(30)(display) ? null : modes.find((x) => size(x) && near(30)(x)) || null;
  return { other: other, thin: thin };
}

/** Is the engine's canvas the size a surface this big is drawn at? Printed into the page's
 * question too, so the known answers are of the code that runs there. */
export function fits(drawn, b, share, whole) {
  const least = b[0] * b[1] > whole ? share : 1;
  return Array.isArray(drawn) && drawn.length === 2 && [0, 1].every((i) => drawn[i] >= b[i] * least - 2 && drawn[i] <= b[i] + 2);
}

/** The question the page runs: the covered check's wall, with the changes in its middle. */
export const modeChangeQuestion = () => wallQuestion('plate', `
const pickModes = ${pickModes.toString()};
const sawCanvas = ${sawCanvas.toString()};
const drawnAs = ${fits.toString()};
const menu = (body) => app('check-projector-menu', body || {});
const outside = (s) => ((s && s.displays) || []).find((d) => !d.builtIn) || null;
const brief = (d) => d && { id: d.id, width: d.width, height: d.height, hz: d.hz, scaled: !!d.scaled, mirrors: d.mirrors || null };
const pair = (s) => (String(s || '').match(/\\d+/g) || []).slice(0, 2).map(Number);
const whole = async () => {
  const state = (await m.state()) || {};
  const s = (await m.stats(false)) || {};
  const p = s.projector || {};
  return { open: !!state.open, byPlate: !!state.byPlate, output: state.output || null, size: pair((p.receiver || {}).size), drawn: pair((p.receiver || {}).drawn), hz: (p.wall || {}).hz || 0, gpuErrors: (p.wall || {}).gpuErrors || 0 };
};
// The wall answers an ask with the picture it drew just after the ask before, however long
// ago that was, and with nothing when none was waiting. So whatever is waiting is thrown
// away first, then one picture is asked for and waited for: a single ask read a lit wall
// as dark, and a picture from before the change as one from after it.
const look = async () => {
  const one = async () => ((await app('metal-projector', { op: 'look' })) || {}).look || null;
  for (let i = 0; i < 5 && (await one()); i++);
  for (const end = performance.now() + 2000; performance.now() < end; ) {
    await sleep(30);
    const l = await one();
    if (l) return { max: l.max || 0, lit: l.lit || 0, size: [l.width || 0, l.height || 0] };
  }
  return { max: 0, lit: 0, size: null, none: true };
};
// Every line the helper itself counts as an error. The wall's own count cannot see those.
const helperErrors = async () => { const e = ((await app('check-plate-size')) || {}).errors; return Array.isArray(e) ? e : null; };
const near = (a, b) => !!a && a.length === 2 && Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[1] - b[1]) <= 2;
const fits = (drawn, b) => drawnAs(drawn, b, ${CANVAS_SHARE}, ${CANVAS_WHOLE});
// The screen's own way of being named a mode: as it is scaled now, or else not scaled.
const take = async (mode) => {
  const now = outside(await menu());
  let made = await menu({ mode: { width: mode.width, height: mode.height, hz: mode.hz, scaled: mode.scaled === undefined ? !!(now && now.scaled) : mode.scaled } });
  if ((!made || !made.did) && mode.scaled === undefined) made = await menu({ mode: { width: mode.width, height: mode.height, hz: mode.hz, scaled: false } });
  return !!(made && made.did);
};
const stage = async (name, mode) => {
  const step = { name: name, asked: mode, wallMs: null, surfaceMs: null, canvasMs: null, clockMs: null, litMs: null, gpuErrors: 0, drawnLeast: null, canvases: [], looks: [] };
  const before = await helperErrors();
  await m.stats(true);
  const from = performance.now();
  step.did = await take(mode);
  step.askMs = Math.round(performance.now() - from);
  const to = [mode.width, mode.height];
  // Counted from the ask and not from the answer: the wait for macOS is part of what the
  // room sees.
  const ms = () => Math.round(performance.now() - from);
  // Every size the canvas was seen at and when it was first seen, so a canvas that starts
  // small and climbs can be told from one that stays small. One line at the end could not:
  // the first real screen's said 960x540 and nothing about where that was heading.
  const seen = (w) => { sawCanvas(step.canvases, ms(), w.drawn); step.looks.push(ms()); };
  for (const end = from + ${ASK_SECONDS * 1000}; performance.now() < end; await sleep(100)) {
    const w = await whole();
    step.last = w;
    seen(w);
    step.gpuErrors = Math.max(step.gpuErrors, w.gpuErrors);
    // Held to stay there: a size that arrives and leaves again starts its clock over.
    step.wallMs = near(w.output, to) ? (step.wallMs === null ? ms() : step.wallMs) : null;
    step.surfaceMs = near(w.size, to) ? (step.surfaceMs === null ? ms() : step.surfaceMs) : null;
    step.canvasMs = fits(w.drawn, to) ? (step.canvasMs === null ? ms() : step.canvasMs) : null;
    // The rate the wall runs its own clock at. At the same size under another clock it is
    // the only one of these that has anything to follow.
    step.clockMs = Math.abs(w.hz - mode.hz) < 1.5 ? (step.clockMs === null ? ms() : step.clockMs) : null;
    // The light is timed once the wall, the surfaces and the clock are there, and does not
    // wait for the canvas. The first real screen this ran on held its canvas at half the
    // wall in every state, and with the canvas waited for, a picture that was fully lit read
    // as "lit in null ms" four times over. A canvas that did not follow is red on its own line.
    if (step.wallMs === null || step.surfaceMs === null || step.clockMs === null) { step.litMs = null; continue; }
    if (step.litMs === null) {
      const l = await look();
      if (l.max > 64 && l.lit >= ${LIT_KEPT} * out.start.look.lit && near(l.size, to)) step.litMs = ms();
    }
    if (step.litMs !== null && step.canvasMs !== null) break;
  }
  // From here on the canvas is read twice more and not watched, so the line says when.
  step.watchedMs = ms();
  step.looks = [];
  await sleep(2000);
  const settled = await whole();
  seen(settled);
  step.gpuErrors = Math.max(step.gpuErrors, settled.gpuErrors);
  step.phase = await phase(${PHASE_SECONDS});
  step.gpuErrors += step.phase.gpuErrors;
  step.end = await whole();
  seen(step.end);
  step.look = await look();
  const after = await helperErrors();
  step.helper = { before: before && before.length, after: after && after.length, said: before && after ? after.slice(before.length, before.length + 3).map((e) => String(e).slice(0, 200)) : [] };
  // The least the canvas was drawn at, for telling a stage the governor turned down from
  // one that never followed: both are red, and they are different faults.
  step.drawnLeast = [step.last, settled, step.end].map((w) => (w && w.drawn) || []).filter((d) => d.length === 2).sort((a, b) => a[0] * a[1] - b[0] * b[1])[0] || null;
  step.display = brief(outside(await menu()));
  return step;
};
let home = null;
try {
  const found = outside(await menu());
  if (!found) throw new Error('this Mac has no outside screen to change the mode of');
  home = brief(found);
  out.home = home;
  out.modes = found.modes;
  out.picked = pickModes(found);
  if (!out.picked.other) throw new Error('the outside screen lists no other size at 60 Hz: ' + JSON.stringify(found.modes));
  const start = { width: home.width, height: home.height, hz: home.hz, scaled: home.scaled };
  out.start = Object.assign(await whole(), { phase: await phase(${PHASE_SECONDS}), look: await look() });
  out.steps = [];
  out.steps.push(await stage('other', out.picked.other));
  out.steps.push(await stage('back', start));
  if (out.picked.thin) {
    out.steps.push(await stage('thin', out.picked.thin));
    out.steps.push(await stage('home', start));
  }
} catch (err) { out.error = 'the reading stopped: ' + String(err && err.message ? err.message : err); }
// Put back whatever happened above, before anything else can go wrong.
try {
  if (home) {
    const now = brief(outside(await menu()));
    if (!now || now.width !== home.width || now.height !== home.height || Math.abs(now.hz - home.hz) > 0.02 || now.scaled !== home.scaled) { out.putBack = await take(home); await sleep(3000); }
    out.restored = brief(outside(await menu()));
  }
} catch (err) { out.restoreError = String(err && err.message ? err.message : err); }
// What the laptop's plate does once the wall is gone: a second at a time, the frames it
// put up of the refreshes it had, and at six moments the size it draws into.
try {
  if (!out.error) {
    await m.close();
    out.after = { each: [], sizes: [] };
    const from = performance.now();
    await app('plate-minute', { reset: true });
    for (let i = 1; i <= ${AFTER_SECONDS}; i++) {
      await sleep(1000);
      const p = ((await app('plate-minute', { reset: true })) || {}).plate || {};
      out.after.each.push((p.presented || 0) + '/' + (p.vsyncs || 0));
      if ([1, 4, 10, 24, 44].includes(i)) { const s = (await app('check-plate-size')) || {}; out.after.sizes.push([Math.round((performance.now() - from) / 1000), s.surface || null, s.box || null]); }
    }
  }
} catch (err) { out.afterError = String(err && err.message ? err.message : err); }
`);

const LEFT = 'the projector may be left in another mode: the Displays pane puts it back, and so does a log out';
const NAMES = { other: 'changed to another size', back: 'changed back', thin: 'its own size at half the clock', home: 'and back to the full clock' };
const near = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === 2 && Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[1] - b[1]) <= 2;
const drawnWhole = (drawn, b) => fits(drawn, b, CANVAS_SHARE, CANVAS_WHOLE);
const lit = (look, size) => (look?.max ?? 0) > 64 && (look?.lit ?? 0) > 0.3 && near(look?.size, size);
const clock = (hz, want) => Math.abs((hz ?? 0) - want) < 1.5;
const rate = (p) => (p?.seconds > 0 ? p.presented / p.seconds : 0);
const slowest = (p) => (p?.each?.length >= PHASE_SECONDS ? Math.min(...p.each.map(([ms, shown]) => (ms > 0 ? (shown * 1000) / ms : 0))) : 0);
const x = (a) => (Array.isArray(a) && a.length === 2 ? `${a[0]}x${a[1]}` : 'nothing');
/** The canvas as a share of the wall each way, which is the governor's own resolution share.
 * The wall says nothing of the liquid's grid, so this names half of the rung and not all of it. */
export const shareOf = (drawn, b) => (Array.isArray(drawn) && drawn.length === 2 && b?.[0] > 0 ? (drawn[0] / b[0]).toFixed(2) : 'no share');
const climb = ({ canvases, watchedMs, looks }, b) => (canvases?.length
  ? `${canvases.map(([ms, d]) => `${x(d)} (${shareOf(d, b)}) at ${ms} ms`).join(', ')}; watched to ${watchedMs} ms, then read at ${looks?.join(' and ')}`
  : 'not read');
const at = (d) => (d ? `${d.width}x${d.height} at ${Math.round(d.hz * 100) / 100} Hz${d.scaled ? ', scaled' : ''}` : 'no screen');

/** The reading's lines: [name, ok, detail] each. */
export function judgeModeChange(got) {
  let a = got?.answer ?? null;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch { a = null; } }
  const name = (what) => `mode change: ${what}`;
  if (!a) return [[name('the app answers the reading'), false, `no answer (exit ${got?.code}): ${String(got?.said ?? '').slice(-400)}. If a change had begun, ${LEFT}`]];
  const back = (now) => !!a.home && !!now && now.id === a.home.id && now.width === a.home.width && now.height === a.home.height && Math.abs(now.hz - a.home.hz) <= 0.02 && now.scaled === a.home.scaled;
  const restored = [name('the screen is put back exactly as it was found'), back(a.restored), `found ${at(a.home)}, left ${at(a.restored)}${a.restoreError ? ` (${a.restoreError})` : ''}${back(a.restored) ? '' : `; ${LEFT}`}`];
  // Stopped part way: its reason, and whether the screen came back if one was touched.
  // The question's own answers carry its arm; one with neither arm nor screen is the app
  // saying the page broke, which can be in the middle of a change.
  if (a.error) return [[name('the app answers the reading'), false, a.home || a.arm ? a.error : `${a.error}. If a change had begun, ${LEFT}`], ...(a.home ? [restored] : [])];
  const lines = [];
  const s = a.start ?? {};
  const own = [a.home?.width, a.home?.height];
  const startRate = rate(s.phase);
  lines.push([name('before it, the helper\'s wall is up on the outside screen at its own size, lit and live'),
    s.open === true && s.byPlate === true && near(s.output, own) && near(s.size, own) && drawnWhole(s.drawn, own) && clock(s.hz, a.home?.hz) && lit(s.look, own) && slowest(s.phase) >= LIVE_PER_SECOND && s.phase.gpuErrors === 0,
    `screen ${at(a.home)}, wall ${x(s.output)}, surfaces ${x(s.size)}, canvas ${x(s.drawn)} (${shareOf(s.drawn, own)} of the wall each way), the wall's clock ${s.hz} Hz, fed by the plate ${s.byPlate}, ${startRate.toFixed(1)} new frames/s, slowest second ${slowest(s.phase).toFixed(1)}, brightest ${s.look?.max}, lit ${s.look?.lit} of a ${x(s.look?.size)} picture, ${s.phase?.gpuErrors} GPU errors`]);
  // The steps are the ones the modes picked call for, by name: a list cut short is red.
  const want = a.picked?.thin ? ['other', 'back', 'thin', 'home'] : ['other', 'back'];
  for (const [i, which] of want.entries()) {
    const step = a.steps?.[i]?.name === which ? a.steps[i] : {};
    const mode = step.asked ?? {};
    const to = [mode.width, mode.height];
    const d = step.display;
    const took = step.did === true && !!d && d.width === mode.width && d.height === mode.height && Math.abs(d.hz - mode.hz) < 1;
    lines.push([name(`${NAMES[which]}: macOS took the mode`), took, `asked ${at(mode)}, in ${step.askMs} ms, the screen says ${at(d)}`]);
    const inTime = (ms) => typeof ms === 'number' && ms <= FOLLOW_SECONDS * 1000;
    const e = step.end ?? {};
    lines.push([name(`${NAMES[which]}: the wall's size and clock, the surfaces and the engine's canvas have followed within ${FOLLOW_SECONDS} s, and stay`),
      took && inTime(step.wallMs) && inTime(step.surfaceMs) && inTime(step.canvasMs) && inTime(step.clockMs) && e.open === true && e.byPlate === true && near(e.output, to) && near(e.size, to) && drawnWhole(e.drawn, to) && clock(e.hz, mode.hz),
      `wall in ${step.wallMs} ms, surfaces ${step.surfaceMs}, canvas ${step.canvasMs}, clock ${step.clockMs}; at the end wall ${x(e.output)} at ${e.hz} Hz, surfaces ${x(e.size)}, canvas ${x(e.drawn)} (${shareOf(e.drawn, to)} of the wall each way, least seen ${x(step.drawnLeast)}; as it went: ${climb(step, to)}), open ${e.open}, fed by the plate ${e.byPlate}`]);
    // A slower clock allows fewer frames; a faster one is no reason to ask for more. A
    // bigger picture than the one it was timed on may cost more than the GPU has, which is
    // not the change's doing: such a step is held to being live, and its rate is printed.
    const share = a.home?.hz > 0 && mode.hz > 0 ? Math.min(1, mode.hz / a.home.hz) : 1;
    const bigger = mode.width * mode.height > own[0] * own[1];
    const bar = bigger ? LIVE_PER_SECOND : Math.max(LIVE_PER_SECOND, startRate * share * KEPT_SHARE);
    const h = step.helper ?? {};
    const helperClean = Number.isFinite(h.before) && h.before < ERRORS_FULL && h.after === h.before;
    lines.push([name(`${NAMES[which]}: lit within ${FOLLOW_SECONDS} s and live at its rate, with no GPU error`),
      took && inTime(step.litMs) && lit(step.look, to) && step.look.lit >= LIT_KEPT * (s.look?.lit ?? 1) && rate(step.phase) >= bar && slowest(step.phase) >= LIVE_PER_SECOND && step.gpuErrors === 0 && helperClean,
      `lit in ${step.litMs} ms, brightest ${step.look?.max}, lit ${step.look?.lit} (it had ${s.look?.lit}) of a ${x(step.look?.size)} picture, ${rate(step.phase).toFixed(1)} new frames/s (at least ${bar.toFixed(1)}), slowest second ${slowest(step.phase).toFixed(1)}, ${step.gpuErrors} GPU errors on the wall, the helper's list of its own went from ${h.before} to ${h.after}${h.said?.length ? `: ${h.said.join(' | ')}` : ''}`]);
  }
  lines.push(restored);
  return lines;
}

/** Known answers for the judge and the pick, run by `npm run macshell -- --core` with no Mac. */
export function modeChangeCore({ check }) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // ── The pick ──
  const listed = ['3840 × 2160 at 60 Hz', '3840 × 2160 at 30 Hz', '2560 × 1440 at 60 Hz', '1920 × 1080 at 60 Hz', '1920 × 1080 at 50 Hz'];
  const screen = (over = {}) => ({ width: 3840, height: 2160, hz: 60, scaled: false, modes: listed, ...over });
  const pick = (name, d, want) => { const got = pickModes(d); check(`mode change, the pick: ${name}`, same(got, want), JSON.stringify(got)); };
  const hd = { width: 1920, height: 1080, hz: 60 };
  pick('a 4K screen at 60 Hz goes to 1080p at 60 and to its own size at 30', screen(), { other: hd, thin: { width: 3840, height: 2160, hz: 30 } });
  pick('a screen already at 1080p goes to the largest other size, and to no 30 Hz it does not list', screen({ width: 1920, height: 1080 }), { other: { width: 3840, height: 2160, hz: 60 }, thin: null });
  pick('a 4K screen at 30 Hz has no half clock to go to', screen({ hz: 30 }), { other: hd, thin: null });
  pick('a screen with one size has nothing to change to', screen({ modes: ['3840 × 2160 at 60 Hz'] }), { other: null, thin: null });
  pick('a fractional clock is read whole', screen({ modes: ['1920 × 1080 at 59.94 Hz'] }), { other: { ...hd, hz: 59.94 }, thin: null });

  // ── The judge ──
  const phase = ({ shown = 58, dead = -1, gpuErrors = 0, seconds = PHASE_SECONDS } = {}) => {
    const each = Array.from({ length: seconds }, (_, i) => [1000, i === dead ? 0 : shown, shown]);
    return { seconds, presented: each.reduce((n, e) => n + e[1], 0), gpuErrors, each };
  };
  const at4k = { width: 3840, height: 2160, hz: 60, scaled: false };
  const thin = { width: 3840, height: 2160, hz: 30 };
  const bright = (m, over = {}) => ({ max: 240, lit: 0.9, size: [m.width, m.height], ...over });
  const whole = (m, over = {}) => ({ open: true, byPlate: true, output: [m.width, m.height], size: [m.width, m.height], drawn: [m.width, m.height], hz: m.hz, gpuErrors: 0, ...over });
  const display = (m, over = {}) => ({ id: 7, width: m.width, height: m.height, hz: m.hz, scaled: false, mirrors: null, ...over });
  const step = (name, m, over = {}) => ({ name, asked: m, did: true, askMs: 900, wallMs: 1000, surfaceMs: 1400, canvasMs: 1500, clockMs: 1100, litMs: 1700, gpuErrors: 0, helper: { before: 0, after: 0, said: [] }, phase: phase({ shown: m.hz < 40 ? 29 : 58 }), end: whole(m), look: bright(m), display: display(m), ...over });
  const plan = { other: [hd, 0], back: [at4k, 1], thin: [thin, 2], home: [at4k, 3] };
  const reading = ({ steps = {}, start = {}, ...over } = {}) => ({ code: 0, answer: JSON.stringify({
    home: display(at4k), picked: { other: hd, thin }, start: { ...whole(at4k), phase: phase(), look: bright(at4k), ...start },
    steps: Object.entries(plan).map(([k, [m]]) => step(k, m, steps[k])), restored: display(at4k), ...over }) });
  const reds = (got) => judgeModeChange(got).map(([, ok], i) => (ok ? null : i)).filter((i) => i !== null);
  const known = (name, over, want) => { const got = reds(reading(over)); check(`mode change, the judge: ${name}`, same(got, want), `red lines ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
  // Lines: 0 before, then three a step (1-3 other, 4-6 back, 7-9 thin, 10-12 home), 13 put back.
  check('mode change, the judge: a wall that follows every change is green on all fourteen lines', same(reds(reading()), []) && judgeModeChange(reading()).length === 14, `red lines ${JSON.stringify(reds(reading()))}`);
  const two = JSON.parse(reading().answer);
  two.picked.thin = null; two.steps.length = 2;
  const short = judgeModeChange({ code: 0, answer: two });
  check('mode change, the judge: a screen with no 30 Hz is read on two changes, eight lines, none red', short.length === 8 && short.every(([, ok]) => ok), `${short.length} lines`);
  known('a mode macOS did not take is red on its whole step, though the wall is well', { steps: { other: { did: false, display: display(at4k), end: whole(at4k) } } }, [1, 2, 3]);
  known('a mode said to be taken on a screen that never moved is red the same', { steps: { other: { display: display(at4k) } } }, [1, 2, 3]);
  known('30 Hz asked and 60 Hz got is red, though the size is right', { steps: { thin: { display: display(at4k), phase: phase() } } }, [7, 8, 9]);
  known('surfaces that stay at the old size are red', { steps: { other: { surfaceMs: null, end: whole(hd, { size: [3840, 2160] }) } } }, [2]);
  known('a canvas that stays 4K under a 1080p wall is red: it is work nobody sees', { steps: { other: { canvasMs: null, end: whole(hd, { drawn: [3840, 2160] }) } } }, [2]);
  known('a canvas left at 1080p on the way back is red: the picture is not whole again', { steps: { back: { canvasMs: null, end: whole(at4k, { drawn: [1920, 1080] }) } } }, [5]);
  known('a canvas held at half the wall through every state, as the first real screen had it, is red on the size lines and not on the light', { start: { drawn: [1920, 1080] }, steps: { other: { canvasMs: null, end: whole(hd, { drawn: [960, 540] }) }, back: { canvasMs: null, end: whole(at4k, { drawn: [1920, 1080] }) }, thin: { canvasMs: null, end: whole(thin, { drawn: [1920, 1080] }) }, home: { canvasMs: null, end: whole(at4k, { drawn: [1920, 1080] }) } } }, [0, 2, 5, 8, 11]);
  // The list is built by the function the page runs, a size held for several looks, an
  // unread one in the middle and a size come back to among them.
  const trail = [];
  for (const [ms, d] of [[400, [960, 540]], [500, [960, 540]], [600, []], [700, [960, 540]], [10700, [1440, 810]], [19500, [1920, 1080]], [29900, [1920, 1080]]]) sawCanvas(trail, ms, d);
  check('mode change, the canvas\'s sizes: each is listed once, when first seen, and an unread one is not a size', JSON.stringify(trail) === '[[400,[960,540]],[10700,[1440,810]],[19500,[1920,1080]]]', JSON.stringify(trail));
  const back = [];
  for (const [ms, d] of [[1, [1920, 1080]], [2, [960, 540]], [3, [1920, 1080]]]) sawCanvas(back, ms, d);
  check('mode change, the canvas\'s sizes: one that dips and comes back is listed three times', back.length === 3, JSON.stringify(back));
  const climbed = judgeModeChange(reading({ steps: { other: { canvasMs: 19500, canvases: trail, watchedMs: 19600, looks: [21700, 29900] } } }))[2];
  check('mode change, the judge: a canvas that climbed is red for being late, and its line says every size with its share and its time', climbed[1] === false && climbed[2].includes('as it went: 960x540 (0.50) at 400 ms, 1440x810 (0.75) at 10700 ms, 1920x1080 (1.00) at 19500 ms; watched to 19600 ms, then read at 21700 and 29900'), climbed[2]);
  known('a canvas at three quarters of a 4K wall is green, the size a large stage opens at', { steps: { back: { end: whole(at4k, { drawn: [2880, 1620] }) } } }, []);
  known('a canvas a little under three quarters is red', { steps: { back: { end: whole(at4k, { drawn: [2870, 1614] }) } } }, [5]);
  const qhd = { width: 2560, height: 1440, hz: 60 };
  known('a canvas stuck at 1080p under a 1440p wall is red, though it is three quarters of it', { steps: { other: { asked: qhd, display: display(qhd), look: bright(qhd), end: whole(qhd, { drawn: [1920, 1080] }) } } }, [2]);
  known('a canvas that followed to 1440p is green', { steps: { other: { asked: qhd, display: display(qhd), look: bright(qhd), end: whole(qhd) } } }, []);
  known('a wall that goes on at 60 Hz under a 30 Hz screen is red: at its own size, only its clock can follow', { steps: { thin: { clockMs: null, end: whole(at4k) } } }, [8]);
  known('a wall left at 30 Hz once the screen is back at 60 is red', { steps: { home: { clockMs: null, end: whole(thin) } } }, [11]);
  known('sizes that arrive in time and are gone by the end are red', { steps: { back: { end: whole(at4k, { size: [1920, 1080] }) } } }, [5]);
  for (const [k, what] of [['wallMs', 'wall'], ['surfaceMs', 'surfaces'], ['canvasMs', 'canvas'], ['clockMs', 'clock']]) {
    known(`the ${what} at its new size after 5.1 s is red`, { steps: { other: { [k]: FOLLOW_SECONDS * 1000 + 100 } } }, [2]);
    known(`the ${what} at its new size after 4.9 s is green`, { steps: { other: { [k]: FOLLOW_SECONDS * 1000 - 100 } } }, []);
  }
  known('a wall that closed on the change is red', { steps: { other: { end: whole(hd, { open: false }) } } }, [2]);
  known('a wall that fell back to the page\'s plate is red', { steps: { other: { end: whole(hd, { byPlate: false }) } } }, [2]);
  known('a wall black for longer than 5 s after the change is red, though it lights in the end', { steps: { other: { litMs: 7000 } } }, [3]);
  known('a wall that never lights is red', { steps: { other: { litMs: null, look: { max: 0, lit: 0, size: null, none: true } } } }, [3]);
  known('a wall that lit and is black at the end is red', { steps: { other: { look: bright(hd, { max: 0, lit: 0 }) } } }, [3]);
  known('a picture left in one corner of the bigger wall, 56% of the light it had, is red', { steps: { back: { look: bright(at4k, { lit: 0.9 * 0.5625 }) } } }, [6]);
  known('a look that has turned a little darker, 81% of the light it had, is green', { steps: { back: { look: bright(at4k, { lit: 0.9 * 0.81 }) } } }, []);
  known('a picture of the size it was before the change says nothing of after it, and is red', { steps: { other: { look: bright(at4k) } } }, [3]);
  known('one error of the helper\'s own across a change is red, though the wall counted none', { steps: { back: { helper: { before: 2, after: 3, said: ['device lost'] } } } }, [6]);
  known('errors the helper had before the change are not the change\'s', { steps: { back: { helper: { before: 2, after: 2, said: [] } } } }, []);
  known('a helper list already full cannot say there was no more, and is red', { steps: { back: { helper: { before: 20, after: 20, said: [] } } } }, [6]);
  known('a helper list nobody could read is red', { steps: { back: { helper: { before: null, after: null, said: [] } } } }, [6]);
  known('one GPU error across a change is red', { steps: { back: { gpuErrors: 1 } } }, [6]);
  known('a wall dead after the change is red', { steps: { other: { phase: phase({ shown: 0 }) } } }, [3]);
  known('a wall with one dead second in eight is red, though its average is 87%', { steps: { other: { phase: phase({ dead: 4 }) } } }, [3]);
  known('a phase cut short is red', { steps: { other: { phase: phase({ seconds: 3 }) } } }, [3]);
  known('79% of the rate it had is red', { steps: { other: { phase: phase({ shown: 58 * 0.79 }) } } }, [3]);
  known('81% of the rate it had is green', { steps: { other: { phase: phase({ shown: 58 * 0.81 }) } } }, []);
  // A 1080p projector goes up to 4K: more to draw than the picture it was timed on.
  const up = { ...at4k };
  const small = { home: display(hd), restored: display(hd), picked: { other: up, thin: null }, start: { ...whole(hd), look: bright(hd) } };
  const upward = (shown) => { const a = JSON.parse(reading(small).answer); a.steps = [step('other', up, { phase: phase({ shown }) }), step('back', hd)]; return reds({ code: 0, answer: a }); };
  check('mode change, the judge: a step up to a bigger picture is held to being live, not to the small one\'s rate', same(upward(58 * 0.6), []) && same(upward(5), [3]), JSON.stringify([upward(58 * 0.6), upward(5)]));
  known('at half the clock, 79% of half the rate is red', { steps: { thin: { phase: phase({ shown: 29 * 0.79 }) } } }, [9]);
  known('at half the clock, 81% of half the rate is green', { steps: { thin: { phase: phase({ shown: 29 * 0.81 }) } } }, []);
  known('back at the full clock, a wall still at half its rate is red', { steps: { home: { phase: phase({ shown: 29 }) } } }, [12]);
  known('a wall the page fed before the change is red on the first line', { start: { byPlate: false } }, [0]);
  known('a wall that was not on the outside screen at the start is red on the first line', { start: { output: [1512, 982], size: [1512, 982], drawn: [1512, 982] } }, [0]);
  known('a wall dead before the change is red on the first line, and its nothing is no bar for the rest', { start: { phase: phase({ shown: 0 }) }, steps: { other: { phase: phase({ shown: 5 }) } } }, [0, 3]);
  known('a wall dark before the change is red on the first line', { start: { look: bright(at4k, { max: 10, lit: 0 }) } }, [0]);
  known('a wall whose own clock was not the screen\'s before the change is red on the first line', { start: { hz: 30 } }, [0]);
  const none = JSON.parse(reading().answer); none.steps = [];
  check('mode change, the judge: a reading with no steps in it is red on all twelve of their lines', same(reds({ code: 0, answer: none }), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), JSON.stringify(reds({ code: 0, answer: none })));
  known('a screen left at 1080p is red on the last line', { restored: display(hd) }, [13]);
  known('a screen left at 30 Hz is red on the last line', { restored: display(thin) }, [13]);
  known('a screen left scaled is red on the last line', { restored: display(at4k, { scaled: true }) }, [13]);
  const stopped = judgeModeChange(reading({ error: 'the reading stopped: lost', restored: display(hd) }));
  check('mode change, the judge: a reading that stopped is red with its reason, and red for the screen it left changed', stopped.length === 2 && stopped.every(([, ok]) => ok === false) && /lost/.test(stopped[0][2]) && /Displays pane/.test(stopped[1][2]), JSON.stringify(stopped));
  const early = judgeModeChange({ code: 0, answer: JSON.stringify({ arm: 'plate', error: 'the wall did not open' }) });
  check('mode change, the judge: one that stopped before it touched the screen is one red line', early.length === 1 && early[0][1] === false && /did not open/.test(early[0][2]) && !/Displays pane/.test(early[0][2]), JSON.stringify(early));
  const broke = judgeModeChange({ code: 0, answer: JSON.stringify({ error: 'the page went away' }) });
  check('mode change, the judge: a page that broke part way is one red line that says where the projector may be', broke.length === 1 && broke[0][1] === false && /went away/.test(broke[0][2]) && /Displays pane/.test(broke[0][2]), JSON.stringify(broke));
  const quit = judgeModeChange({ code: 1, answer: null, said: 'crashed' });
  check('mode change, the judge: an app that quit is one red line that says where the projector may be', quit.length === 1 && quit[0][1] === false && /crashed/.test(quit[0][2]) && /Displays pane/.test(quit[0][2]), JSON.stringify(quit));
  // The question is a string until a Mac runs it, so a slip in it would first show there.
  let parses = true, why = '';
  try { new Function(`return (async () => {${modeChangeQuestion()}})`); } catch (err) { parses = false; why = String(err); }
  check('mode change: the question the page is asked is JavaScript that parses', parses, why);
}

/**
 * The reading in the app, one launch. Called by macshell.mjs for `--modechange` alone,
 * inside `withBuiltDawnNode`. It was asked for by name, so a Mac without a dawn.node is
 * red and not a note.
 */
export async function modeChangeInTheApp({ ask, check, note, root }) {
  const dawnNode = process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
  check('mode change: there is a dawn.node for the helper to draw with', !!dawnNode && existsSync(dawnNode), dawnNode || 'CG_DAWN_NODE names none and mac/dawn/build.sh has made none');
  if (!dawnNode || !existsSync(dawnNode)) return;
  const { buildPlateBundle } = await import('./dawnplate-pack.mjs');
  const bundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
  await buildPlateBundle(bundle);
  // Four changes at up to thirty seconds each, a warm-up of up to two minutes, the
  // helper's start and the 45 seconds after the wall closes.
  const got = await ask(modeChangeQuestion(), { offline: true, timeoutMs: 540_000, extra: { CG_METAL_PLATE: '1', CHROMAGLASS_WALL: '1', CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: bundle } });
  // The whole reading on one line, green or red, as the covered check does.
  note(`mode change, the reading: ${typeof got.answer === 'string' ? got.answer : JSON.stringify(got.answer)}`);
  const lines = judgeModeChange(got);
  for (const [name, ok, detail] of lines) { check(name, ok, detail); if (ok) note(`${name}: ${detail}`); }
  if (lines.length === 8) note('mode change: this screen lists no 30 Hz at its own size, so the half clock was not read');
}
