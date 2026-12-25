/**
 * What a long gap between two plate frames was made of (PLAN.md 53-13-4a):
 * `npm run offthread -- --app --gaps`.
 *
 * What was reported. The first reading of the real app with its engine in a
 * worker (53-13-4) found the worker's frames start on time and miss fewer
 * refreshes, and yet the longest gap between two of them was often longer than
 * the page's: with the band playing at 256², 20.5 ms on the page and 50.3 ms in
 * the worker, which is three refreshes where the page never went past two. No
 * worker frame in that reading began more than 17.4 ms after its stamp. So the
 * worker was not late for the frames it drew: for two refreshes in a row it drew
 * none, and the lateness of the frames either side says nothing about why.
 *
 * Three things can each make that gap, and each is mended in a different place,
 * so the reading has to tell them apart before anything is changed:
 *
 *   busy       the thread was doing something else for the whole of it (a
 *              message's handler, a frame's own script, a collection), and the
 *              browser then handed it a fresh refresh's stamp when it was let
 *              go. That stamp is why the lateness figure cannot see it: lateness
 *              is measured from the stamp, and a thread that was blocked through
 *              two refreshes is given the third's.
 *   not drawn  the thread was called for the refreshes between and sent the GPU
 *              nothing. The draw gate turns an offer down by rule (lib/drawGate.ts),
 *              and its counters over the same window say whether it was the gate.
 *   not asked  the thread was free and was never called: the browser held the
 *              worker's frames back, which a thread cannot see from the inside
 *              except by its own timers going on ticking while no frame came.
 *
 * How each is seen. The recorder in `offthread-app.mjs` already wraps
 * `requestAnimationFrame` to time the callbacks that submit; with `--gaps` it
 * keeps the ones that did not as well, each with its stamp, so a refresh inside
 * a gap that has a callback is one the thread was asked for. A timer ticks every
 * four milliseconds in the same global and writes down each stretch it did not
 * get to run in: a timer is the cheapest thing a thread does, so a stretch with
 * no tick is a stretch the thread was not free, whatever held it. And in the
 * worker the door's message handler is timed by message type, so a busy stretch
 * can be laid against the frames' own script and against the messages, and what
 * is left over is neither (a collection, a timer of the engine's own, the ear's
 * port).
 *
 * The page's arm is read the same way so the two can be set side by side, with
 * one thing to know: the desk asks for frames of its own, so on the page nearly
 * every refresh has a callback and "not asked" there means the whole page was
 * not called, not that the plate was not.
 *
 * The timer is opt-in because it is a load: 250 wakes a second in each thread
 * that the first reading did not have. The gap numbers with and without it are
 * printed by the same command, so whether it moved them can be read.
 */

/** A gap is long past two and a half refreshes: the page's worst under the band was under two, so this is the worker's own. */
export const LONG_GAP_REFRESHES = 2.5;
/** A thread that ran no timer for a refresh and a half could not have drawn the refresh inside it. */
export const BUSY_REFRESHES = 1.5;
/** The timer's period, and the tick-to-tick time past which a stretch is written down (two and a half periods: one late tick is the timer, not the thread). */
export const BEAT_MS = 4;
export const BEAT_STALL_MS = 10;

/**
 * Every long gap of one window, with what it was made of.
 *
 * `frames` and `calls` are `[stamp, began, ended]` (callbacks that submitted and
 * that did not), `stalls` are `[from, to]` between two ticks of the timer, and
 * `tasks` are `[began, ended, type]` for the worker's messages. All on one clock.
 */
export function longGaps({ frames, calls = [], stalls = [], tasks = [] }, refresh) {
  const gaps = [];
  for (let i = 1; i < frames.length; i++) {
    const [t0, b0] = frames[i - 1], [t1, b1] = frames[i];
    if (b1 - b0 <= LONG_GAP_REFRESHES * refresh) continue;
    // By the stamps, not the times the callbacks ran: a refresh is the browser's, and a late callback still carries its own.
    const between = Math.max(0, Math.round((t1 - t0) / refresh) - 1);
    const asked = new Set(calls.filter(([t]) => t - t0 > refresh / 2 && t1 - t > refresh / 2).map(([t]) => Math.round((t - t0) / refresh))).size;
    // The longest stretch inside the gap with no tick, and what ran in it.
    let stall = [b0, b0];
    for (const [a, b] of stalls) {
      const s = [Math.max(a, b0), Math.min(b, b1)];
      if (s[1] - s[0] > stall[1] - stall[0]) stall = s;
    }
    const stalled = stall[1] - stall[0];
    const over = (a, b) => Math.max(0, Math.min(b, stall[1]) - Math.max(a, stall[0]));
    let script = 0;
    for (const [, a, b] of frames) script += over(a, b);
    for (const [, a, b] of calls) script += over(a, b);
    const byType = {};
    let messages = 0;
    for (const [a, b, type] of tasks) {
      const d = over(a, b);
      if (d > 0) { byType[type] = (byType[type] ?? 0) + d; messages += d; }
    }
    const cause = stalled > BUSY_REFRESHES * refresh ? 'busy' : asked > 0 ? 'undrawn' : 'unasked';
    gaps.push({ at: b0, ms: b1 - b0, between, asked, stalled, script, messages, byType, rest: Math.max(0, stalled - script - messages), cause });
  }
  return gaps;
}

/** One window's long gaps counted by cause, and what the busy ones were busy with. */
export function gapSummary(gaps) {
  const of = (cause) => gaps.filter((g) => g.cause === cause);
  const busy = of('busy');
  const sum = (key) => busy.reduce((n, g) => n + g[key], 0);
  const byType = {};
  for (const g of busy) for (const [type, d] of Object.entries(g.byType)) byType[type] = (byType[type] ?? 0) + d;
  const most = Object.entries(byType).sort((a, b) => b[1] - a[1])[0] ?? null;
  const longest = gaps.reduce((best, g) => (!best || g.ms > best.ms ? g : best), null);
  return {
    n: gaps.length, busy: busy.length, undrawn: of('undrawn').length, unasked: of('unasked').length,
    script: sum('script'), messages: sum('messages'), rest: sum('rest'), most, longest,
  };
}

const ms = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');

/** The summary as words, for one window. */
export function gapWords(s, gate) {
  if (!s.n) return `no gap over ${LONG_GAP_REFRESHES} refreshes; the gate turned down ${gate.skipped} and held ${gate.held}`;
  const g = s.longest;
  const busy = s.busy ? ` (in frames' script ${ms(s.script)} ms, in messages ${ms(s.messages)} ms${s.most ? `, most in '${s.most[0]}' ${ms(s.most[1])} ms` : ''}, in neither ${ms(s.rest)} ms)` : '';
  return `${s.n} gap${s.n === 1 ? '' : 's'} over ${LONG_GAP_REFRESHES} refreshes: ${s.busy} busy${busy}, ${s.undrawn} asked and not drawn, ${s.unasked} not asked; `
    + `the longest ${ms(g.ms)} ms had ${g.between} refresh${g.between === 1 ? '' : 'es'} between, ${g.asked} asked for, the thread's longest stretch without a tick ${ms(g.stalled)} ms; `
    + `the gate turned down ${gate.skipped} and held ${gate.held} in the window`;
}

/**
 * What the thread spent a window on, whether or not a gap came of it.
 *
 * The long gaps say where the worst moments went; this says what the thread
 * carries all the time: each kind of message by count, total and longest, the
 * callbacks that submitted a plate frame, the ones that did not (in the worker
 * that is the picture loop beside the engine's), and the stretches without a
 * tick. It is the half of the reading a software GPU can give: a message's
 * handler is script, and script costs here what it costs on a Mac to within
 * the two processors, so a handler that takes a refresh shows in the cloud
 * before any Mac is asked. The frames' own time does not carry over: a
 * software GPU's submit is nothing like a real one's.
 */
export function threadWork({ frames, calls = [], stalls = [], tasks = [] }) {
  const tally = (spans) => ({ n: spans.length, ms: spans.reduce((s, [a, b]) => s + (b - a), 0), longest: spans.reduce((m, [a, b]) => Math.max(m, b - a), 0) });
  const kinds = {};
  for (const [a, b, type] of tasks) (kinds[type] ??= []).push([a, b]);
  return {
    messages: Object.fromEntries(Object.entries(kinds).map(([type, spans]) => [type, tally(spans)])),
    draws: tally(frames.map((f) => [f[1], f[2]])), others: tally(calls.map((c) => [c[1], c[2]])), stalls: tally(stalls),
  };
}

/** Several windows' work as one (the tries of one load in one arm). */
export function workTogether(works) {
  const add = (a, b) => (a ? { n: a.n + b.n, ms: a.ms + b.ms, longest: Math.max(a.longest, b.longest) } : { ...b });
  const out = { messages: {}, draws: null, others: null, stalls: null };
  for (const w of works) {
    for (const key of ['draws', 'others', 'stalls']) out[key] = add(out[key], w[key]);
    for (const [type, t] of Object.entries(w.messages)) out.messages[type] = add(out.messages[type], t);
  }
  return out;
}

/** The work as words, over `seconds` of windows: the three costliest kinds of message, then the callbacks and the stretches without a tick. */
export function workWords(w, seconds) {
  const each = (t) => `${(t.n / seconds).toFixed(0)}/s, ${ms(t.ms / seconds)} ms/s, longest ${ms(t.longest)} ms`;
  const kinds = Object.entries(w.messages).sort((a, b) => b[1].ms - a[1].ms);
  const said = kinds.slice(0, 3).map(([type, t]) => `'${type}' ${each(t)}`).join('; ');
  const all = kinds.reduce((s, [, t]) => s + t.ms, 0);
  return `${kinds.length ? `messages ${ms(all / seconds)} ms/s in ${kinds.length} kinds (${said})` : 'no message timed'}; `
    + `plate callbacks ${each(w.draws)}; other callbacks ${each(w.others)}; `
    + `${w.stalls.n} stretch${w.stalls.n === 1 ? '' : 'es'} without a tick, longest ${ms(w.stalls.longest)} ms`;
}

/**
 * The reading told its own answer first, on made data: sixty refreshes with
 * three holes of three refreshes, one of each cause, and one hole of a single
 * refresh that is no long gap. A reading that named every gap "busy", or lost
 * the message that filled one, says so here before it is believed of a Mac.
 */
export function madeGaps() {
  const R = 1000 / 60;
  const hole = new Set([10, 11, 12, 25, 26, 27, 40, 41, 42, 50]);
  const frames = [], calls = [];
  for (let k = 0; k < 60; k++) {
    if (!hole.has(k)) frames.push([k * R, k * R + 1, k * R + 4]);
    // The thread is called and submits nothing through the second hole only.
    if (k >= 25 && k <= 27) calls.push([k * R, k * R + 1, k * R + 1.5]);
  }
  // The first hole: no tick from just after frame 9 to just before frame 13, forty milliseconds of it in one message.
  const stalls = [[9 * R + 5, 13 * R + 0.5]];
  const tasks = [[9 * R + 8, 9 * R + 48, 'settings'], [30 * R + 6, 30 * R + 7, 'ear']];
  const gaps = longGaps({ frames, calls, stalls, tasks }, R);
  const causes = gaps.map((g) => g.cause).join(', ');
  const first = gaps[0];
  const work = threadWork({ frames, calls, stalls, tasks });
  const ok = gaps.length === 3 && causes === 'busy, undrawn, unasked'
    && work.messages.settings.n === 1 && Math.abs(work.messages.settings.longest - 40) < 0.01 && Math.abs(work.messages.ear.ms - 1) < 0.01
    && work.draws.n === 50 && Math.abs(work.draws.ms - 150) < 0.01 && work.others.n === 3 && work.stalls.n === 1
    && gaps.every((g) => g.between === 3) && gaps.map((g) => g.asked).join() === '0,3,0'
    && Math.abs(first.messages - 40) < 0.01 && Math.abs(first.byType.settings - 40) < 0.01 && first.script < 0.01
    && gaps[1].stalled === 0 && gaps[2].stalled === 0;
  return { ok, detail: `${gaps.length} long gaps of 4 holes, read as ${causes || 'none'}; asked for ${gaps.map((g) => g.asked).join('/')} of ${gaps.map((g) => g.between).join('/')} refreshes between; the busy one ${ms(first?.messages)} ms in '${Object.keys(first?.byType ?? {})[0] ?? 'nothing'}' of ${ms(first?.stalled)} ms without a tick` };
}
