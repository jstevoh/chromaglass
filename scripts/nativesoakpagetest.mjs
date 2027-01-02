#!/usr/bin/env node
/**
 * The native soak's page question, run in Node against a stand-in page, with
 * the stream on and off (54r-1n-g).
 *
 *   npm run nativesoakpage   (scripts/nativesoakpagetest.mjs)
 *
 * Why: nativesoak.mjs runs only on a Mac, so what its page half does could be
 * learned only from a soak hours long. The stream-off arm exists to measure
 * the show without the stream (the owner's first show is live on a projector,
 * neither streamed nor recorded), and it is worth nothing if the page still
 * starts the stream, or if, with the stream off, the minute rows lose what the
 * plate fps and looks marks read. So the question (scripts/nativesoakPage.mjs
 * `pageQuestion`) is run here as the app runs it, the body of an async
 * function, against a page whose clock is stepped by the question's own
 * sleeps (three set minutes take a moment) and whose stream door counts every
 * call.
 *
 * The stream-on run is the control: the same stand-in must see the stream
 * started once, its state read every minute and stopped at the end, or a
 * stand-in that could not see those calls would pass the stream-off run while
 * measuring nothing.
 *
 * The Metal arm (54r-1n-s2, `--metal` and `--wall`) is run the same way,
 * against a stand-in for the app's side as well: the door that answers
 * `plate-minute` with the helper's frames, and the bridge's `metalProjector`
 * with a wall that opens from the palette. Its control is the good helper and
 * the good wall, which must pass every mark; each fault after it (a helper
 * that stalls or dies, an app with no such message, a wall that presents too
 * few frames, links slow, draws small for twenty seconds, changes mode,
 * closes, or never opens) must fail the one mark that is about it.
 */
import { appEnv, looksMark, looksSeen, HZ_SLACK, MEMORY_READINGS_SHARE, metalMarks, metalPlateMark, MINUTE_SECONDS_MOST, pageQuestion, processMemoryMark, sizeOf, soakMode, soundMark, stallMark, STALL_SECONDS, streamMark, verdict, WALL_FRAME_SHARE, wallDisplay, metalPaceMark, wallFramesMark, wallSizeMark, watchMarks } from './nativesoakPage.mjs';
import { readFileSync } from 'node:fs';
import { macDisplays } from './display.mjs';

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
let fails = 0;
const check = (what, ok, why) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${why ? `: ${why}` : ''}`); if (!ok) fails++; };

/*
  The stand-in page. Its clock is a queue of timers: nothing moves it but the
  question's own sleeps, and the driver in ask() runs the earliest timer next,
  so the question's two loops (the 5 s pass and the half-second watch) wake in
  the order a real page would wake them, with no real time spent. The plate
  draws thirty frames a second of that clock, so the minute rows' plateFps
  must come out at 30. Go changes the look the plate reports, so the rows'
  `plate` must follow the looks the question went to. The song ends every
  100 s, so the question must move to the next one.

  The faults a show can have, each one a page the marks must fail:
  `stall: [from, to]` stops the frame count between those two times (ms), as a
  page whose main thread is held, or whose GPU is lost, stops drawing;
  `heard` is what the plate's ear reports: 'music' (a level that differs at
  every read), 'silent' (0, a paused track or a dead ear), 'held' (one level
  for ever, an analyser that stopped being fed), 'gap' (music with ten silent
  seconds a minute, as between two songs: the mark must let that pass), or
  'none' (a page with no `heard` in its debug state), 'flicker' (a level
  held at one value whose `heard` is missing at every other look), or 'noreport' (a page
  whose debug state answers null, as the Metal plate's page does while its
  helper makes no report: 54r-1n-s2a). `blind: [from, to]` is a
  page whose debug state cannot be read between those times, though it draws.
*/
function standIn({ stall = null, heard = 'music', live = true, blind = null, still = false, sound = null, deadGo = false } = {}) {
  let now = 0, seq = 0, flick = 0;
  const timers = [];
  const calls = { keysSet: 0, keysRemove: 0, start: [], state: 0, stop: 0 };
  let plate = 'classic', songAt = 0;
  const audio = {
    get currentTime() { return (now - songAt) / 1000; }, get ended() { return now - songAt > 100_000; },
    paused: false, currentSrc: 'https://x/music/a.mp3',
  };
  // The time the plate spent drawing: the clock less whatever of the stall has gone by.
  const drawn = () => now - (stall ? Math.max(0, Math.min(now, stall[1]) - stall[0]) : 0);
  const level = () => {
    if (heard === 'silent') return 0;
    if (heard === 'held' || heard === 'flicker') return 0.42;
    if (heard === 'gap' && now % 60_000 >= 40_000 && now % 60_000 < 50_000) return 0;
    return 0.3 + 0.2 * Math.sin(now / 700);
  };
  const window = {
    chromaglassMusic: (src) => { songAt = now; audio.currentSrc = `https://x${src}`; return { src }; },
    chromaglassGo: (id) => { if (!deadGo) plate = id; },
    chromaglassDebug: () => { if (blind && now >= blind[0] && now < blind[1]) throw new Error('no debug state'); if (heard === 'noreport') return null; return ({ webgpu: { frames: still ? 0 : Math.floor(drawn() / 1000 * 30) + 61 }, plate, ...(heard === 'none' || (heard === 'flicker' && flick++ % 2) ? {} : { heard: { volume: level(), energy: 0 } }) }); },
  };
  // The door on the song's road (src/app/soundDoor.ts): a level on the element's node that is there one second in thirty, and the states a test names.
  let asked = 0;
  if (sound) window.chromaglassSound = () => {
    if (sound.throws) throw new Error('no road');
    return { element: { t: audio.currentTime, d: 100, muted: false, volume: 1, error: null }, road: sound.noRoad ? null : { state: 'running', track: 'live', peak: sound.unread || !asked++ ? null : now % 30_000 < 1000 && now < (sound.until ?? Infinity) ? sound.peak : 0 }, ear: { stream: 'live', context: { state: sound.ear ?? 'running' } } };
  };
  if (live) window.__cgLive = {
    keys: { set: async () => { calls.keysSet++; }, remove: async () => { calls.keysRemove++; } },
    start: async (o) => { calls.start.push(o); return { ok: true }; },
    state: async () => { calls.state++; return { frames: Math.floor(now / 1000 * 30), transport: { destinations: [{ phase: 'live', kbps: 6000, reconnects: 0 }] } }; },
    stop: async () => { calls.stop++; },
  };
  const document = { querySelector: (q) => (q === 'audio' ? audio : null) };
  const performance = { now: () => now };
  const setTimeout = (fn, ms) => { timers.push({ at: now + ms, seq: seq++, fn }); };
  // The earliest timer, and of two due together the one set first, as a browser runs them.
  const tick = () => {
    if (!timers.length) return false;
    timers.sort((x, y) => x.at - y.at || x.seq - y.seq);
    const next = timers.shift();
    now = next.at;
    next.fn();
    return true;
  };
  return { calls, window, document, performance, setTimeout, tick };
}

/*
  The stand-in for the app under the Metal helper (54r-1n-s2). The page's own
  frame count stays at 0, as it does on a Mac while the helper draws, so a
  question that still read the page's count would fail its first wait here.

  The helper hands over sixty frames a second of the stand-in clock. Its door
  answers `plate-minute` as PlateMinute.swift is written to: frames and
  seconds since the last asking that reset, and the longest silence, which
  counts the time from the last frame to the asking and keeps the last
  frame's time across a reset. Faults: `helper.stall: [from, to]` (no frames
  between), `helper.dies: at` (none after, as when the app falls back to the
  page plate), `helper.old` (an app with no such message: the door refuses
  the name, as ShowWindow's switch does), `helper.door: false` (no door),
  `helper.deaf: [from, to]` (the app answers the message with an error for a
  while, and so does not start its counts again: the next answer covers both
  minutes, as PlateMinute's does).

  The wall is the bridge's metalProjector. It opens only by the palette: a
  keydown of Cmd K puts the input in the document (Ctrl K does nothing, as on
  a Mac, so the question's second try is exercised), typing "send the show"
  puts the row there, and the row's click opens the wall. It presents `rate`
  frames a second on a display of `hz` and `output` pixels. Faults:
  `slow: [from, to, rate]`, `small: [from, to, 'WxH']` (the smallest picture
  drawn in any reading that overlaps it), `mode: [at, [w, h], 'WxH']` (the
  display changes mode: the drawable and the picture both follow),
  `closes: at`, `deaf: [from, to]` (stats refuses), `noRow`, `neverOpens`,
  `noPlate` (the app never says the plate can feed a wall), `rays: [from, to]`
  (the wall goes on presenting while the plate's surfaces are turned away, as
  when the rays own it), `falls: [at, hz, rate]` (the display drops to a lower
  refresh and the wall presents at `rate` from then on).
*/
function metalPage({ helper = {}, wall = null, ...fault } = {}) {
  const page = standIn({ ...fault, still: true });
  const t = () => page.performance.now();
  const over = (a, b, span) => (span ? Math.max(0, Math.min(b, span[1]) - Math.max(a, span[0])) : 0);
  const dies = helper.dies ?? Infinity;
  const framesBy = (ms) => { const end = Math.min(ms, dies); return Math.floor((end - over(0, end, helper.stall)) / 1000 * 60); };
  let from = 0;
  page.calls.minute = 0;
  if (helper.door !== false) page.window.webkit = { messageHandlers: { chromaglass: { postMessage: async ({ name, body }) => {
    if (name !== 'plate-minute' || helper.old) throw new Error(`unknown message ${name}`);
    page.calls.minute++;
    const now = t(), st = helper.stall;
    if (helper.deaf && now >= helper.deaf[0] && now < helper.deaf[1]) throw new Error('the app did not answer');
    let gap = 1000 / 60;
    if (st && now > st[0] && from < st[1]) gap = Math.max(gap, Math.min(now, st[1]) - st[0]);
    if (now > dies) gap = Math.max(gap, now - dies);
    const frames = framesBy(now) - framesBy(from);
    const said = { plate: { frames, fed: open() ? frames : 0, seconds: (now - from) / 1000, gap: gap / 1000, presented: frames, vsyncs: Math.round((now - from) / 1000 * 120), repeats: 0 }, helper: { pid: 4242, footprintMB: 310.04 } };
    if (body?.reset) from = now;
    return said;
  } } } };
  const W = wall && { hz: 60, rate: 59.5, output: [3840, 2160], ...wall };
  let opened = false, palette = false, typed = '', wallFrom = 0;
  const open = () => opened && !(W.closes <= t());
  page.calls.wall = { stats: 0, close: 0, keys: [] };
  if (W) {
    const shownBy = (ms) => W.rate * ms / 1000 - (W.slow ? (W.rate - W.slow[2]) * over(0, ms, W.slow) / 1000 : 0) - (W.falls ? (W.rate - W.falls[2]) * Math.max(0, ms - W.falls[0]) / 1000 : 0);
    const hzNow = () => (W.falls && t() >= W.falls[0] ? W.falls[1] : W.hz);
    const moded = () => W.mode && t() >= W.mode[0];
    const state = () => ({ available: true, chosen: true, open: open(), byPlate: !W.noPlate, width: 1920, height: 1080, fills: true, screenHz: hzNow(), output: moded() ? W.mode[1] : W.output });
    page.window.__CHROMAGLASS_NATIVE__ = { metalProjector: {
      state: async () => state(),
      stats: async (reset) => {
        page.calls.wall.stats++;
        const now = t();
        if (W.deaf && now >= W.deaf[0] && now < W.deaf[1]) throw new Error('the app did not answer');
        const full = moded() ? W.mode[2] : W.output.join('x');
        const said = { state: state(), door: {}, projector: open() ? {
          receiver: { received: 0, surfaces: Math.round((now - wallFrom - over(wallFrom, now, W.rays)) / 1000 * 60), drawn: full, drawnLeast: over(wallFrom, now, W.small) > 0 ? W.small[2] : full },
          wall: { received: 0, presented: Math.round(shownBy(now) - shownBy(wallFrom)), gpuErrors: 0, dropped: 0, repeats: 0, vsyncs: Math.round((now - wallFrom) / 1000 * hzNow()) },
        } : null };
        if (reset) wallFrom = now;
        return said;
      },
      close: async () => { page.calls.wall.close++; opened = false; },
    } };
    class HTMLInputElement { get value() { return this.v ?? ''; } set value(v) { this.v = v; } dispatchEvent(e) { if (e.type === 'input') typed = this.value; } }
    const input = new HTMLInputElement(), row = { click: () => { if (!W.neverOpens) opened = true; } };
    Object.assign(page.window, {
      HTMLInputElement,
      KeyboardEvent: class { constructor(type, o) { Object.assign(this, { type }, o); } },
      Event: class { constructor(type, o) { Object.assign(this, { type }, o); } },
      dispatchEvent: (e) => { page.calls.wall.keys.push(`${e.metaKey ? 'cmd ' : e.ctrlKey ? 'ctrl ' : ''}${e.key}`); if (e.type === 'keydown' && e.key === 'k' && e.metaKey) palette = true; },
    });
    const ask = page.document.querySelector;
    page.document.querySelector = (q) => (q === '[data-testid="palette-input"]' ? (palette ? input : null) : q === '[data-testid="palette-row-open-wall"]' ? (palette && !W.noRow && typed === 'send the show' ? row : null) : ask(q));
  }
  return page;
}

async function ask({ page: fault, ...o }) {
  const page = o.metal ? metalPage(fault) : standIn(fault);
  const body = pageQuestion({ minutes: 4, lookMinutes: 2, looks: ['classic', 'soap-film', 'lava-lamp'], songs: ['/music/a.mp3', '/music/b.mp3'], fps: 30, url: 'rtmp://127.0.0.1:1935/live', ...o });
  const run = new AsyncFunction('window', 'document', 'performance', 'setTimeout', body);
  let done = false;
  const answer = run(page.window, page.document, page.performance, page.setTimeout).finally(() => { done = true; });
  // setImmediate lets every promise the last timer woke run to its next sleep before the clock moves again.
  while (!done) {
    await new Promise((r) => setImmediate(r));
    if (!done && !page.tick()) throw new Error('the question is waiting on nothing: no timer is set and it has not answered');
  }
  return { out: JSON.parse(await answer), calls: page.calls };
}

// ── Looks as often as rows, and none at all (54r-1n-p) ──────────────────
{
  const { out } = await ask({ stream: false, lookMinutes: 1 });
  // Without the reading at each look's end, this is the mark as it was: the rows alone.
  const rowsOnly = looksSeen(out.looks.map(({ held, heldAt, ...l }) => l), out.rows).filter((l) => l.seen).length;
  const mark = looksMark(out.looks, out.rows, 4, 1);
  check('looks every minute: the rows alone see none of them', out.looks.length >= 4 && rowsOnly === 0, `${rowsOnly} of ${out.looks.length}`);
  check('looks every minute: read at the end of its time, every look is seen and the mark passes', mark[1] === true && new RegExp(`^${out.looks.length} of ${out.looks.length} seen$`).test(mark[2]), mark[2]);
  check('looks every minute: no Go is made with under 15 s of the set left', out.looks.every((l) => l.t < 4 * 60 + 75 && l.heldAt - l.t > 10), out.looks.map((l) => `${l.t}-${l.heldAt}`).join(' '));
  // A Go that did nothing, run through the page itself: the reading at the end
  // of each look has to come off the glass, not off the look that was asked.
  const dead = (await ask({ stream: false, lookMinutes: 1, page: { deadGo: true } })).out;
  const stuck = looksMark(dead.looks, dead.rows, 4, 1);
  check('looks every minute: a Go that did nothing still fails', dead.looks.length >= 4 && stuck[1] === false && /not soap-film/.test(stuck[2]), stuck[2]);
  // A look that took until after every row of its time is not saved by the last reading.
  const late = looksMark([{ t: 60, id: 'soap-film', held: 'soap-film', heldAt: 200 }], [{ t: 120, plate: 'classic' }, { t: 180, plate: 'classic' }], 4, 1);
  check('looks: rows that read another look are not overruled by the reading at the end', late[1] === false, late[2]);
  // The glass read too soon after the Go says nothing about whether the look stayed.
  const soon = looksMark([{ t: 60, id: 'soap-film', held: 'soap-film', heldAt: 65 }], [], 4, 1);
  check('looks every minute: a reading within 10 s of the Go does not count', soon[1] === false, soon[2]);
}
{
  const { out } = await ask({ stream: false, lookMinutes: 0 });
  const mark = looksMark(out.looks, out.rows, 4, 0);
  check('no looks asked: none is made and the mark passes, saying so', out.looks.length === 0 && mark[1] === true && /no look changes asked/.test(mark[2]), mark[2]);
  check('no looks seen when some were asked still fails', looksMark([], out.rows, 4, 1)[1] === false && looksMark([], out.rows, 4, NaN)[1] === false);
}

// ── With the stream (the control) ───────────────────────────────────────
{
  const { out, calls } = await ask({ stream: true });
  check('stream on: the stream started once, at the listener, at 30 fps', calls.start.length === 1 && calls.start[0].destinations[0].url === 'rtmp://127.0.0.1:1935/live' && calls.start[0].fps === 30, JSON.stringify(calls.start.map((s) => s.destinations[0].url)));
  check('stream on: the key was kept and taken back', calls.keysSet === 1 && calls.keysRemove === 1, `set ${calls.keysSet}, removed ${calls.keysRemove}`);
  check('stream on: its state was read every minute and it was stopped', calls.state === out.rows.length && out.rows.length >= 4 && calls.stop === 1, `${calls.state} reads for ${out.rows.length} rows, ${calls.stop} stops`);
  check('stream on: every row carries the stream\'s frames', out.rows.every((r) => r.encoded > 1700), out.rows.map((r) => r.encoded).join(' '));
}

// ── Without it (54r-1n-g) ───────────────────────────────────────────────
{
  const { out, calls } = await ask({ stream: false });
  check('stream off: the page answered without an error', !out.error && !out.startError && out.stream === false, out.error ?? out.startError ?? '');
  check('stream off: the stream was never started, read or stopped', calls.start.length === 0 && calls.state === 0 && calls.stop === 0, `start ${calls.start.length}, state ${calls.state}, stop ${calls.stop}`);
  check('stream off: no key was asked for or removed', calls.keysSet === 0 && calls.keysRemove === 0, `set ${calls.keysSet}, removed ${calls.keysRemove}`);
  // 4 minutes and the 90 s tail: rows at 60 to 300 s.
  check('stream off: a row every minute of the set', out.rows.length === 5 && out.rows.every((r, i) => r.t === 60 * (i + 1)), out.rows.map((r) => r.t).join(' '));
  check('stream off: every row has the plate\'s pace (30 fps)', out.rows.every((r) => r.plateFps === 30), out.rows.map((r) => r.plateFps).join(' '));
  check('stream off: no row carries a stream field or an error', out.rows.every((r) => !('encoded' in r) && !('kbps' in r) && !r.error), JSON.stringify(out.rows[0]));
  // The looks mark (nativesoak.mjs): each look gone to was the plate during its time.
  const seen = looksSeen(out.looks, out.rows).filter((l) => l.seen);
  check('stream off: Go every two minutes, and each look is seen', out.looks.length >= 2 && seen.length === out.looks.length, `${seen.length} of ${out.looks.length}: ${out.looks.map((l) => `${l.id}@${l.t}`).join(' ')}`);
  check('stream off: the songs moved on as each ended', out.songs.length >= 3 && out.songs.every((s) => !s.error), `${out.songs.length} songs`);
  // Each row names the song that was playing: the stand-in's songs are 100 s
  // long, so a row's song is never further in than that, and both play.
  const named = out.rows.filter((r) => r.song && ['a.mp3', 'b.mp3'].includes(r.song.src) && r.song.t >= 0 && r.song.t <= 100 && !r.song.paused);
  check('stream off: every row names the song playing and how far in', named.length === out.rows.length && new Set(named.map((r) => r.song.src)).size === 2, out.rows.map((r) => r.song ? `${r.song.src}@${r.song.t}` : 'none').join(' '));
}

/*
  Show mode (54r-1n-s): the show is played on a projector with no stream and
  no recorder, so nothing outside the app counts its frames or hears its
  sound, and the two marks below are all that says the plate kept drawing and
  kept hearing the music. Each is shown passing on the good page and failing
  on the page with the fault it is there to catch, and the stall is one the
  minute's average does not see: four seconds of a minute not drawn leaves
  28 fps of 30, over the 27 the per-minute mark asks for.
*/
const W = 1; // nativesoak.mjs's WARMUP, in minutes
{
  const { out, calls } = await ask({ stream: false, page: { live: false } });
  const stall = stallMark(out.rows, W), sound = soundMark(out.rows, W);
  check('show: a page with no stream door at all is still asked and answers', !out.error && out.rows.length >= 4 && calls.start.length === 0, out.error ?? `${out.rows.length} rows`);
  check('show: every row carries the longest stall and what the ear heard', out.rows.every((r) => typeof r.stall === 'number' && r.heard && r.heard.reads > 0), JSON.stringify(out.rows[1]?.heard));
  check('show, good page: the watch looks twice a second, and no stall is over a second', out.rows.every((r) => r.heard.reads >= 110 && r.heard.reads <= 130 && r.stall <= 1), out.rows.map((r) => `${r.heard.reads} reads, ${r.stall} s`).join(' | '));
  check('show, good page: the stall mark passes', stall.ok === true, stall.why);
  check('show, good page: the sound mark passes', sound.ok === true, sound.why);
}
{
  // Four seconds without a frame, in the third minute.
  const { out } = await ask({ stream: false, page: { stall: [130_000, 134_000] } });
  const stall = stallMark(out.rows, W);
  const row = out.rows.find((r) => r.t > 120 && r.t <= 180);
  check('show, a page that stops drawing for 4 s: the minute average does not see it', row && row.plateFps >= 0.9 * 30 && row.plateFps < 30, `${row?.plateFps} fps that minute`);
  check(`show, a page that stops drawing for 4 s: the stall mark fails (bar ${STALL_SECONDS} s)`, stall.ok === false && row.stall >= 4 && row.stall <= 4.6, stall.why);
  check('show, a page that stops drawing for 4 s: only that minute carries it', out.rows.filter((r) => r.stall > STALL_SECONDS).length === 1, out.rows.map((r) => r.stall).join(', '));
}
{
  // A stall that lies across the turn of a minute is one stall, not two short ones.
  const { out } = await ask({ stream: false, page: { stall: [118_500, 121_500] } });
  const stall = stallMark(out.rows, W);
  check('show, a 3 s stall across the turn of a minute: the stall mark fails', stall.ok === false, stall.why);
}
{
  // The plate stops for good after two minutes.
  const { out } = await ask({ stream: false, page: { stall: [125_000, 1e9] } });
  const stall = stallMark(out.rows, W);
  check('show, a page that stops drawing for good: the stall mark fails and the rows read 0 fps', stall.ok === false && out.rows.at(-1).plateFps === 0 && out.rows.at(-1).stall > 60, stall.why);
}
{
  // The command line, and the show's verdict made of the watch marks: what nativesoak.mjs does with them, which only a Mac runs.
  const m = (...a) => soakMode(['node', 'nativesoak.mjs', ...a]);
  check('--show turns the stream off, alone or beside any other flag', m('--show').show === true && m('--show').stream === false && m('--minutes', '20', '--show').stream === false && m('--show', '--no-stream').show === true, JSON.stringify(m('--show')));
  check('--no-stream is not a show, and no flag is the stream', m('--no-stream').show === false && m('--no-stream').stream === false && m().show === false && m().stream === true && new Set([m().mode, m('--no-stream').mode, m('--show').mode]).size === 3, [m().mode, m('--no-stream').mode, m('--show').mode].join(' | '));
  const good = (await ask({ stream: false })).out.rows, froze = (await ask({ stream: false, page: { stall: [130_000, 134_000] } })).out.rows, mute = (await ask({ stream: false, page: { heard: 'silent' } })).out.rows;
  const v = (rows) => verdict([['the app ran', true, ''], ...watchMarks(rows, W)], false);
  check("the show's verdict passes the good page and fails the page that froze, the silent page and no page", v(good) === true && v(froze) === false && v(mute) === false && v([]) === false, `${v(good)} ${v(froze)} ${v(mute)} ${v([])}`);
}
{
  // Three seconds in which the page's debug state cannot be read, in the third minute.
  const { out } = await ask({ stream: false, page: { blind: [130_000, 133_000] } });
  const stall = stallMark(out.rows, W), sound = soundMark(out.rows, W);
  const row = out.rows.find((r) => r.t > 120 && r.t <= 180);
  check('show, a page that cannot be read for 3 s: nobody saw a frame, so the stall mark fails', stall.ok === false && row.stall >= 3 && row.stall <= 3.6, stall.why);
  check('show, a page that cannot be read for 3 s: those looks count as no level, and a minute of music still passes', sound.ok === true && row.heard.deaf >= 5 && row.heard.deaf <= 7, `${row.heard.deaf} looks with no level; ${sound.why}`);
}
{
  // A silent ear, and the row that says where the sound stopped (54r-1n-s6).
  const rowsOf = async (sound) => (await ask({ stream: false, page: { heard: 'silent', sound } })).out;
  const downstream = await rowsOf({ peak: 0.6, ear: 'suspended' }), dry = await rowsOf({ peak: 0 }), own = await rowsOf({ noRoad: true }), unread = await rowsOf({ unread: true }), broken = await rowsOf({ throws: true }), died = await rowsOf({ peak: 0.6, until: 120_000 }), old = await rowsOf(null);
  check("a silent minute whose song reached its own node says so, with the ear's context beside it", downstream.rows.length >= 4 && downstream.rows.every((r) => r.road === 0.6 && r.sound.ear.context.state === 'suspended' && r.sound.element.d === 100), JSON.stringify(downstream.rows[1]));
  check('a silent minute whose song gave its node nothing reads 0 there, not null', dry.rows.length >= 4 && dry.rows.every((r) => r.road === 0), dry.rows.map((r) => r.road).join(' '));
  check('a song that stops reaching its node after two minutes reads its level before and 0 after: each minute is its own', died.rows[0].road === 0.6 && died.rows.filter((r) => r.t > 181).length >= 2 && died.rows.filter((r) => r.t > 181).every((r) => r.road === 0), died.rows.map((r) => `${r.t}:${r.road}`).join(' '));
  check('no such node (Chromium), a level never read, a door that throws, or an app without the door: the level is null and the soak goes on', [own, unread, broken, old].every((o) => !o.error && o.rows.length >= 4 && o.rows.every((r) => r.road === null)) && /no road/.test(broken.rows[0].sound.error) && old.rows[0].sound === null, '');
}
for (const [heard, what] of [['silent', 'a silent page'], ['held', 'a page whose level never moves'], ['none', 'a page that reports no level']]) {
  const { out } = await ask({ stream: false, page: { heard } });
  const sound = soundMark(out.rows, W), stall = stallMark(out.rows, W);
  check(`show, ${what}: the sound mark fails, and the stall mark does not`, sound.ok === false && stall.ok === true, sound.why);
}
{
  /*
    The Metal trial of 2027-01-01 (54r-1n-s2a): the helper made no debug
    report, so every look found no level, and the mark's words could not tell
    that from a deaf ear. A page with no report and a page whose report holds
    no level must both fail, and only the first may say nobody asked the ear.
  */
  const none = (await ask({ stream: false, page: { heard: 'none' } })).out, blank = (await ask({ stream: false, metal: true, page: { heard: 'noreport' } })).out;
  const a = soundMark(none.rows, W), b = soundMark(blank.rows, W);
  const judged = (o) => o.rows.filter((r) => r.t > W * 60);
  check('the Metal plate, a helper that makes no debug report: the sound mark fails and every look is counted as unread', b.ok === false && judged(blank).length >= 3 && judged(blank).every((r) => r.heard.reads >= 110 && r.heard.unread === r.heard.reads && r.heard.deaf === r.heard.reads), JSON.stringify(blank.rows[1]?.heard));
  check('show, a report with no level in it: the sound mark fails and no look is counted as unread', a.ok === false && judged(none).every((r) => r.heard.unread === 0 && r.heard.deaf === r.heard.reads), JSON.stringify(none.rows[1]?.heard));
  check('the sound mark says the looks found no report only where none was found', /found no debug report to read, so they say nothing of the ear/.test(b.why) && !/found no debug report/.test(a.why), `${b.why} | ${a.why}`);
  // A level that comes and goes is not a level that moves: the count of unread looks was first written between the
  // no-level test and its else, which made every look after a missing one count as moved and passed this page.
  const flicker = (await ask({ stream: false, page: { heard: 'flicker' } })).out, f = soundMark(flicker.rows, W);
  check('show, one level that is missing at every other look: nothing moved, none unread, and the sound mark fails', f.ok === false && judged(flicker).length >= 3 && judged(flicker).every((r) => r.heard.moved === 0 && r.heard.unread === 0 && r.heard.deaf >= 55 && r.heard.deaf <= 65 && r.heard.peak === 0.42), JSON.stringify(flicker.rows[1]?.heard));
  const good = (await ask({ stream: false, metal: true })).out;
  check('the Metal plate, a helper that reports what it hears: no look is counted as unread and the sound mark passes', soundMark(good.rows, W).ok === true && judged(good).length >= 3 && judged(good).every((r) => r.heard.unread === 0), JSON.stringify(good.rows[1]?.heard));
}
{
  /*
    The launch that gives the helper its report (metalEnv). Read as the helper
    reads it: scripts/dawnplate-host.mjs puts CG_HELPER_QUERY on its location
    before the engine's bundle loads, and the engine makes its report only
    where that query has `debug`. `lockstep` there would step the engine once
    a frame, which is a check's pace and not a show's, so it must be absent.
  */
  const shell = { PATH: '/bin', CG_HELPER_QUERY: '?lockstep=1&debug', CG_METAL_PROJECTOR: '1', CHROMAGLASS_WALL: '1', SHOW_KEY: 'k', PORT: '1', CHROMAGLASS_OFFLINE: '1', CHROMAGLASS_ASSISTANT: 'a', CHROMAGLASS_ASSISTANT_FILE: 'f' };
  const launch = (o) => appEnv({ shell, root: '/r', data: '/u', query: '?debug&look=classic', dawnNode: '/d/dawn.node', plateBundle: '/b/plate.mjs', ...o });
  const env = launch({ metal: true, wall: false }), page = launch({ metal: false, wall: false }), walled = launch({ metal: true, wall: true });
  const q = new URL(`http://localhost/${env.CG_HELPER_QUERY ?? ''}`).searchParams;
  check("--metal: the app is launched with the helper's debug report on, at the show's own pace, whatever query the shell held", q.has('debug') && !q.has('lockstep') && !q.has('steps') && !q.has('sim') && env.CG_METAL_PLATE === '1' && env.CG_DAWN_NODE === '/d/dawn.node' && env.CG_DAWNPLATE_BUNDLE === '/b/plate.mjs' && env.CHROMAGLASS_QUERY === '?debug&look=classic' && env.PATH === '/bin' && walled.CG_HELPER_QUERY === env.CG_HELPER_QUERY, JSON.stringify(env));
  check('the launch: the page plate is told so and given no Dawn build; a wall, a show key, a port or an assistant left in the shell never reaches the app; --wall alone sets the wall', page.CG_METAL_PLATE === '0' && !('CG_DAWN_NODE' in page) && [env, page].every((e) => !('CG_METAL_PROJECTOR' in e) && !('CHROMAGLASS_WALL' in e)) && [env, page, walled].every((e) => ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE'].every((k) => !(k in e)) && e.CHROMAGLASS_REPO === '/r' && e.CHROMAGLASS_USER_DATA === '/u' && e.CHROMAGLASS_BONJOUR === '0') && walled.CG_METAL_PROJECTOR === '1' && walled.CHROMAGLASS_WALL === '1', JSON.stringify(page));
  const host = readFileSync(new URL('./dawnplate-host.mjs', import.meta.url), 'utf8'), soak = readFileSync(new URL('./nativesoak.mjs', import.meta.url), 'utf8');
  // The soak's own file must take the launch from appEnv and never name the helper's query itself, so no line there can set it again or take it away by name.
  check("the helper's host still takes its query from CG_HELPER_QUERY, and the soak launches the app with appEnv's object and never names that query itself", host.includes('new URL(`http://localhost/${process.env.CG_HELPER_QUERY ?? \'\'}`)') && soak.includes('const env = appEnv({ shell: process.env, root, data, query: QUERY, metal: METAL, wall: WALL, dawnNode, plateBundle });') && !soak.includes('CG_HELPER_QUERY') && !/\benv\s*=\s*\{/.test(soak), '');
}
{
  const { out } = await ask({ stream: false, page: { heard: 'gap' } });
  const sound = soundMark(out.rows, W);
  check('show, music with ten silent seconds a minute (between songs): the sound mark passes', sound.ok === true && out.rows.every((r) => r.heard.moved < r.heard.reads - 15), sound.why);
}
{
  check('show: no rows past the warm-up is no pass, for either mark', stallMark([], W).ok === false && soundMark([], W).ok === false && stallMark([{ t: 30, stall: 0.5 }], W).ok === false, '');
  check('show: a minute the watch never looked in fails the stall mark, though its stall reads 0',
    stallMark([{ t: 120, stall: 0, heard: { reads: 0, moved: 0, peak: 0, deaf: 0 } }], W).ok === false && stallMark([{ t: 120, stall: 0 }], W).ok === false, '');
  check('show: a stall that is not a number fails, even beside a good level',
    stallMark([{ t: 120, stall: null, heard: { reads: 120, moved: 118, peak: 0.5, deaf: 0 } }], W).ok === false && watchMarks([{ t: 120, stall: null, heard: { reads: 120, moved: 118, peak: 0.5, deaf: 0 } }], W)[0][1] === false
      && stallMark([{ t: 120, stall: 0.5, heard: { reads: 120, moved: 118, peak: 0.5, deaf: 0 } }], W).ok === true, '');
  check('show: a row with no reading fails both marks', stallMark([{ t: 120 }], W).ok === false && soundMark([{ t: 120 }], W).ok === false, '');
}

/*
  The verdict nativesoak.mjs prints. A false fails either way; with the stream
  off a stream mark's null is left out, with it on a null fails; and a mark
  that comes out 0 or undefined is no pass.
*/
{
  const on = [['ran', true], ['frames', streamMark(true, true)]];
  const offMarks = [['ran', true], ['frames', streamMark(false, true)], ['gap', streamMark(false, false)]];
  check('verdict: with the stream off, the stream marks are null and left out', offMarks[1][1] === null && offMarks[2][1] === null && verdict(offMarks, false) === true, JSON.stringify(offMarks));
  check('verdict: with the stream on, the same marks are judged', verdict(on, true) === true && verdict([...on, ['gap', streamMark(true, false)]], true) === false, '');
  check('verdict: a null fails with the stream on', verdict([['ran', true], ['frames', null]], true) === false, '');
  check('verdict: a false fails with the stream off too', verdict([['ran', true], ['memory', false]], false) === false, '');
  check('verdict: a 0 or an undefined is no pass', verdict([['ran', 0]], false) === false && verdict([['ran', undefined]], true) === false && verdict([['ran', NaN]], false) === false, '');
}

// ── The Metal plate and the projector's wall (54r-1n-s2) ────────────────
{
  const m = (...a) => soakMode(['node', 'nativesoak.mjs', ...a]);
  check('--metal is the Metal plate with no stream; --wall is --metal with the wall; neither is a show by itself', m('--metal').metal === true && m('--metal').wall === false && m('--metal').stream === false && m('--metal').show === false && m('--wall').metal === true && m('--wall').wall === true && m('--show', '--metal', '--wall').show === true && m().metal === false && m('--show').metal === false && m('--show').wall === false, JSON.stringify([m('--metal'), m('--wall')]));
  check('each mode says what it is', new Set([m().mode, m('--no-stream').mode, m('--show').mode, m('--show', '--metal').mode, m('--show', '--wall').mode, m('--metal').mode]).size === 6 && /Metal plate/.test(m('--show', '--metal').mode) && /projector wall/.test(m('--show', '--wall').mode), [m('--show', '--metal').mode, m('--show', '--wall').mode].join(' | '));
  check('a size is read from the app\'s word for it, and nothing else is a size', String(sizeOf('3840x2160')) === '3840,2160' && String(sizeOf('3840×2160')) === '3840,2160' && String(sizeOf([1920, 1080])) === '1920,1080' && sizeOf('') === null && sizeOf(null) === null && sizeOf('0x0') === null && sizeOf('4K') === null && sizeOf([3840]) === null, '');
}
const marksOf = (rows, o = {}) => metalMarks({ rows, warmup: W, fps: 30, asked: true, wall: true, memory: [], minutes: 4, ...o });
const named = (marks, word) => marks.filter(([what]) => what.includes(word));
// Which marks failed, by a word of each, so a fault is held to failing its own mark and no other.
const WORDS = ['was the Metal plate', 'fps every minute', 'no stall', 'memory', 'refreshes', 'under the wall'];
const failed = (marks) => WORDS.filter((w) => named(marks, w).some(([, ok]) => ok !== true)).join(' + ') || 'none';
const metal = (page, o = {}) => ask({ stream: false, metal: true, wall: true, page: { wall: {}, ...page }, ...o });
{
  const { out, calls } = await metal({});
  const marks = marksOf(out.rows);
  check('Metal wall, the good run: the page answered, with a row every minute', !out.error && out.metal === true && out.rows.length === 5 && out.rows.every((r, i) => r.t === 60 * (i + 1)), out.error ?? out.rows.map((r) => r.t).join(' '));
  check('Metal wall, the good run: the pace is the helper\'s 60 fps, not the page\'s 0', out.rows.every((r) => r.plateFps === 60 && r.helper.pid === 4242 && Math.abs(r.helper.frames - 3600) <= 1 && r.helper.footprintMB === 310), out.rows.map((r) => `${r.plateFps} (${r.helper.frames})`).join(' '));
  check('Metal wall, the good run: the stall is the helper\'s longest gap, a sixtieth of a second', out.rows.every((r) => r.stall > 0.016 && r.stall < 0.018), out.rows.map((r) => r.stall).join(' '));
  check('Metal wall, the good run: the wall was opened from the palette (Ctrl K, then Cmd K), and closed at the end', calls.wall.keys.join(',') === 'ctrl k,cmd k' && out.wall?.open === true && out.wallClosed === true && calls.wall.close === 1, `${calls.wall.keys.join(',')}; closed ${calls.wall.close}`);
  check('Metal wall, the good run: each row has the wall\'s minute (59.5 a second of 60 Hz, 3840x2160, never drawn smaller)', out.rows.every((r) => r.wall.open && r.wall.byPlate && r.wall.hz === 60 && Math.abs(r.wall.presented / r.wall.seconds - 59.5) < 0.1 && r.wall.drawnLeast === '3840x2160' && String(r.wall.output) === '3840,2160'), JSON.stringify(out.rows[2].wall));
  check('Metal wall, the good run: six marks, every one passes', marks.length === 6 && failed(marks) === 'none' && verdict(marks, false) === true, marks.filter(([, ok]) => !ok).map(([w, , why]) => `${w}: ${why}`).join(' | '));
  check('Metal wall, the good run: the sound and stall marks of a show pass with it', verdict(watchMarks(out.rows, W), false) === true, watchMarks(out.rows, W).map(([w, ok]) => `${ok ? 'ok' : 'FAIL'} ${w}`).join(' | '));
  check('Metal wall: not told to use the Metal plate fails the plate mark alone', failed(marksOf(out.rows, { asked: false })) === 'was the Metal plate', failed(marksOf(out.rows, { asked: false })));
  check('Metal wall: no rows, or none past the warm-up, fails every mark but a short run\'s memory', failed(marksOf([])) === WORDS.filter((w) => w !== 'memory').join(' + ') && failed(marksOf(out.rows.slice(0, 1))) === failed(marksOf([])), failed(marksOf([])));
  // The bars as numbers, so a row a hair under each fails and a row on it passes.
  const row = (wall) => [{ t: 120, wall: { open: true, byPlate: true, hz: 60, seconds: 60, presented: 3420, surfaces: 3600, output: [3840, 2160], drawnLeast: '3840x2160', ...wall } }];
  check(`the wall's frames: ${WALL_FRAME_SHARE} of 60 Hz is 57 a second; 57.0 passes, 56.9 fails`, WALL_FRAME_SHARE === 0.95 && wallFramesMark(row({}), W).ok === true && wallFramesMark(row({ presented: 3414 }), W).ok === false, wallFramesMark(row({ presented: 3414 }), W).why);
  // The helper's pace has a bar of its own: nine tenths of the frames the run asked for, each
  // minute, as the page plate's has. A helper that dies fails it above with two other marks,
  // which does not say where the bar is, so this puts a minute on each side of it.
  check("the helper's pace: nine tenths of 60 is 54 fps; 54 passes, 53.9 fails, a minute with no reading fails", metalPaceMark([{ t: 120, plateFps: 54 }], W, 60).ok === true && metalPaceMark([{ t: 120, plateFps: 53.9 }], W, 60).ok === false && metalPaceMark([{ t: 120 }], W, 60).ok === false, metalPaceMark([{ t: 120, plateFps: 53.9 }], W, 60).why);
  check('the wall\'s frames: a wall that links at 30 Hz and presents 29.5 passes its own display, and fails a run that asked for 60', wallFramesMark(row({ hz: 30, presented: 1770 }), W).ok === true && wallFramesMark(row({ hz: 30, presented: 1770 }), W, 60).ok === false, wallFramesMark(row({ hz: 30, presented: 1770 }), W, 60).why);
  // What the wall's frames mark must not pass on, one row each (a reviewing pass removed each guard in turn and the test stayed green).
  const wf = (wall, hz) => wallFramesMark(row(wall), W, hz);
  check('the wall\'s frames: a wall the plate is not feeding, a display with no refresh, or a closed wall fails, however many it presented', wf({ byPlate: false }).ok === false && wf({ hz: null }).ok === false && wf({ open: false }).ok === false && wf({ presented: null }).ok === false, [wf({ byPlate: false }).why, wf({ hz: null }).why].join(' | '));
  check('the wall\'s frames: the frames counted are the plate\'s surfaces on the wall, so 3600 presents of 0 surfaces, of 3414 or of an unread count fail', wf({ presented: 3600, surfaces: 0 }).ok === false && wf({ presented: 3600, surfaces: 3414 }).ok === false && wf({ presented: 3600, surfaces: null }).ok === false && wf({ presented: 3600, surfaces: 3420 }).ok === true, wf({ presented: 3600, surfaces: 0 }).why);
  check(`the wall's frames: one reading for fourteen minutes is not a minute, though its average is 57; ${MINUTE_SECONDS_MOST} s is the longest that is`, wf({ seconds: 840, presented: 47880, surfaces: 50400 }).ok === false && wf({ seconds: MINUTE_SECONDS_MOST, presented: 57 * MINUTE_SECONDS_MOST, surfaces: 60 * MINUTE_SECONDS_MOST }).ok === true && wf({ seconds: MINUTE_SECONDS_MOST + 0.1, presented: 58 * MINUTE_SECONDS_MOST, surfaces: 60 * MINUTE_SECONDS_MOST }).ok === false, wf({ seconds: 840, presented: 47880, surfaces: 50400 }).why);
  {
    const two = [...row({}), { ...row({ hz: 30, presented: 1770, surfaces: 1800 })[0], t: 180 }];
    check('the wall\'s frames: with no refresh named, a display that falls from 60 Hz to 30 mid-run fails at the highest it reported', wallFramesMark(two, W).ok === false && /30 Hz, under 60/.test(wallFramesMark(two, W).why), wallFramesMark(two, W).why);
    check(`the wall's frames: a display that says 59.94 is the 60 asked for (${HZ_SLACK} Hz of slack), still owes the 57 a second of 60 (56.95 fails, though it is 0.95 of 59.94), and 58.9 Hz is not`, HZ_SLACK === 1 && wf({ hz: 59.94 }, 60).ok === true && wf({ hz: 59.94, presented: 3417 }, 60).ok === false && wf({ hz: 58.9 }, 60).ok === false, wf({ hz: 58.9 }, 60).why);
  }
  check('the wall\'s size: a size asked for that is not a size fails, and never falls back to what the wall reported', wallSizeMark(row({ output: [1920, 1080], drawnLeast: '1920x1080' }), W, 'garbage').ok === false && wallSizeMark(row({}), W, '4K').ok === false && wallSizeMark(row({}), W, '').ok === false && /is not a size/.test(wallSizeMark(row({}), W, '4K').why), wallSizeMark(row({}), W, '4K').why);
  // The plate mark's own guards, one row each.
  const hr = (helper) => [{ t: 120, helper: { pid: 4242, frames: 3600, seconds: 60, ...helper } }];
  const pm = (helper, minutes = 2) => metalPlateMark(hr(helper), W, true, minutes);
  check('the Metal plate: a minute with no process id, no frames, no length or two minutes in one reading fails', pm({}).ok === true && pm({ pid: null }).ok === false && pm({ frames: 0 }).ok === false && pm({ seconds: null }).ok === false && pm({ seconds: 120, frames: 7200 }).ok === false && /one reading for 120 s/.test(pm({ seconds: 120, frames: 7200 }).why), pm({ seconds: 120, frames: 7200 }).why);
  check('the Metal plate: the minutes are counted, so 45 answered of 180 asked fails, and so does a run that names no number', pm({}, 3).ok === false && /1 minutes answered of the 2 asked/.test(pm({}, 3).why) && metalPlateMark(hr({}), W, true, undefined).ok === false && metalPlateMark(hr({}), W, true, null).ok === false && metalPlateMark(Array.from({ length: 45 }, (_, i) => ({ ...hr({})[0], t: 60 * (i + 1) })), W, true, 180).ok === false && metalPlateMark(Array.from({ length: 180 }, (_, i) => ({ ...hr({})[0], t: 60 * (i + 1) })), W, true, 180).ok === true, metalPlateMark(Array.from({ length: 45 }, (_, i) => ({ ...hr({})[0], t: 60 * (i + 1) })), W, true, 180).why);
  check('the Metal plate, counted through the marks: three of the good run\'s five rows fail the plate mark of a four-minute run, and nothing else', failed(marksOf(out.rows.slice(0, 3))) === 'was the Metal plate' && failed(marksOf(out.rows.slice(0, 4))) === 'none', failed(marksOf(out.rows.slice(0, 3))));
  check('the wall\'s size: one pixel short in either direction fails', wallSizeMark(row({}), W).ok === true && wallSizeMark(row({ drawnLeast: '3839x2160' }), W).ok === false && wallSizeMark(row({ drawnLeast: '3840x2159' }), W).ok === false, wallSizeMark(row({ drawnLeast: '3840x2159' }), W).why);
  check('the wall\'s size: a wall at 1920x1080 the whole run passes with no size asked and fails a run that asked for 3840x2160', wallSizeMark(row({ output: [1920, 1080], drawnLeast: '1920x1080' }), W).ok === true && wallSizeMark(row({ output: [1920, 1080], drawnLeast: '1920x1080' }), W, '3840x2160').ok === false, wallSizeMark(row({ output: [1920, 1080], drawnLeast: '1920x1080' }), W, '3840x2160').why);
}
{
  const { out, calls } = await ask({ stream: false, metal: true, page: { wall: {} } });
  const marks = marksOf(out.rows, { wall: false });
  check('Metal plate without --wall: the wall is never opened, read or closed, and the four plate marks pass', !out.error && calls.wall.keys.length === 0 && calls.wall.stats === 0 && calls.wall.close === 0 && out.rows.length === 5 && out.rows.every((r) => !('wall' in r)) && marks.length === 4 && failed(marks) === 'none', `${calls.wall.keys.length} keys, ${calls.wall.stats} reads; failed: ${failed(marks)}`);
}
for (const [what, page, want, o] of [
  ['a helper that hands over nothing for 5 s', { helper: { stall: [130_000, 135_000] } }, 'no stall'],
  ['a helper silent for 5 s over the turn of a minute', { helper: { stall: [187_000, 192_000] } }, 'no stall'],
  ['a helper that dies in the third minute (the app is on the page plate)', { helper: { dies: 150_000 } }, 'was the Metal plate + fps every minute + no stall'],
  ['a wall that presents 54 of 60 for a minute', { wall: { slow: [130_000, 200_000, 54] } }, 'refreshes'],
  ['a wall whose picture is 1920x1080 for 20 s', { wall: { small: [140_000, 160_000, '1920x1080'] } }, 'under the wall'],
  ['a display that changes to 1920x1080 in the fourth minute', { wall: { mode: [200_000, [1920, 1080], '1920x1080'] } }, 'under the wall'],
  ['a wall that closes in the fourth minute', { wall: { closes: 200_000 } }, 'refreshes + under the wall'],
  ['a minute the app would not answer about the wall', { wall: { deaf: [170_000, 200_000] } }, 'refreshes + under the wall'],
  ['a wall at 30 Hz when 60 was asked', { wall: { hz: 30, rate: 29.8 } }, 'refreshes', { wallHz: 60 }],
  ['a display that falls to 30 Hz in the fourth minute, with no refresh asked', { wall: { falls: [185_000, 30, 29.8] } }, 'refreshes'],
  ['a wall that presents 59.5 a second with none of the plate\'s surfaces on it for a minute', { wall: { rays: [120_000, 180_000] } }, 'refreshes'],
  ['a minute the app answers plate-minute with an error', { helper: { deaf: [170_000, 200_000] } }, 'was the Metal plate + fps every minute + no stall'],
  ['a wall at 1920x1080 when 3840x2160 was asked', { wall: { output: [1920, 1080] } }, 'under the wall', { wallSize: '3840x2160' }],
]) {
  const { out } = await metal(page);
  const got = failed(marksOf(out.rows, o));
  check(`Metal wall, ${what}: fails ${want}, and nothing else`, !out.error && got === want, out.error ?? `failed: ${got}; ${marksOf(out.rows, o).filter(([, ok]) => !ok).map(([, , why]) => why).join(' | ')}`);
}
for (const [what, page, want] of [
  ['an app with no plate-minute message', { helper: { old: true } }, /Metal helper did not hand the app 60 frames.*unknown message plate-minute/],
  ['a page with no door to the app', { helper: { door: false } }, /Metal helper did not hand the app 60 frames.*no door/],
  ['a helper that never draws', { helper: { dies: 0 } }, /Metal helper did not hand the app 60 frames/],
  ['an app that never says the plate can feed a wall', { wall: { noPlate: true } }, /never said the plate can feed a wall/],
  ['a palette with no Send the show row', { wall: { noRow: true } }, /no Send the show row/],
  ['a wall that does not open', { wall: { neverOpens: true } }, /did not open within 10 s/],
]) {
  const { out } = await metal(page);
  check(`Metal wall, ${what}: the page stops and says so, with no rows`, want.test(out.error ?? '') && out.rows.length === 0, out.error ?? 'no error');
}
{
  // Memory, each process on its own line: megabytes at each minute of a 60-minute run.
  const line = (name, perHour, minutes = 60) => ({ name, points: Array.from({ length: minutes }, (_, i) => ({ t: 60 * (i + 1), v: 400 + perHour * (i + 1) / 60, ids: [7] })) });
  const three = (a, b, c) => processMemoryMark([line('WebContent', a), line('WebKit GPU', b), line('the helper', c)], 60);
  check('memory: three processes each under 50 MB an hour pass', three(49.9, 10, -5).ok === true, three(49.9, 10, -5).why);
  check('memory: one over the bar fails, though the three together shrank', three(-80, 51, -80).ok === false && /WebKit GPU \+51\.0 MB\/h/.test(three(-80, 51, -80).why), three(-80, 51, -80).why);
  check('memory: a long run with a process never read fails', processMemoryMark([line('WebContent', 0), { name: 'the helper', points: [] }], 60).ok === false && processMemoryMark([], 60).ok === false, processMemoryMark([line('WebContent', 0), { name: 'the helper', points: [] }], 60).why);
  check('memory: a long run that came back with twenty minutes of readings fails', processMemoryMark([line('WebContent', 0, 20)], 180).ok === false, processMemoryMark([line('WebContent', 0, 20)], 180).why);
  check('memory: a run asked for 20 minutes is too short to judge, and says so', processMemoryMark([line('WebContent', 500, 20)], 20).ok === true && /too short/.test(processMemoryMark([line('WebContent', 500, 20)], 20).why), processMemoryMark([line('WebContent', 500, 20)], 20).why);
  check('memory: growth in the first ten minutes alone is the warm-up, not a slope', processMemoryMark([{ name: 'WebContent', points: Array.from({ length: 60 }, (_, i) => ({ t: 60 * (i + 1), v: 400 + Math.min(i + 1, 9) * 20, ids: [7] })) }], 60).ok === true, processMemoryMark([{ name: 'WebContent', points: Array.from({ length: 60 }, (_, i) => ({ t: 60 * (i + 1), v: 400 + Math.min(i + 1, 9) * 20, ids: [7] })) }], 60).why);
  // Holes and restarts (a reviewing pass passed each of these before the mark asked for them).
  const one = (points, minutes) => processMemoryMark([{ name: 'the helper', points }], minutes);
  const flat = (minutes, change = (p) => p) => line('the helper', 0, minutes).points.map(change);
  check('memory: a reading of 0 MB, or one with no process id, is no reading', one(flat(60, (p) => ({ ...p, v: 0 })), 60).ok === false && one(flat(60, (p) => ({ ...p, ids: [] })), 60).ok === false && one(flat(60, ({ t, v }) => ({ t, v })), 60).ok === false && one(flat(60), 60).ok === true, one(flat(60, (p) => ({ ...p, v: 0 })), 60).why);
  check('memory: a helper no longer read after minute 45 of 180 fails, where its 36 readings alone fitted +0.0', one(flat(180, (p) => (p.t > 45 * 60 ? { ...p, v: null } : p)), 180).ok === false && /36 readings where 153 are owed/.test(one(flat(180, (p) => (p.t > 45 * 60 ? { ...p, v: null } : p)), 180).why), one(flat(180, (p) => (p.t > 45 * 60 ? { ...p, v: null } : p)), 180).why);
  check(`memory: ${MEMORY_READINGS_SHARE} of the minutes past the warm-up must be read: of 170, 153 pass and 152 fail`, MEMORY_READINGS_SHARE === 0.9 && one(flat(162), 180).ok === true && one(flat(161), 180).ok === false, one(flat(161), 180).why);
  {
    // 200 MB an hour, with the process replaced each hour: each one starts at 400 MB again.
    const saw = (ids) => Array.from({ length: 180 }, (_, i) => ({ t: 60 * (i + 1), v: 400 + 200 * ((i + 1) % 60) / 60, ids: ids(i + 1) }));
    const same = one(saw(() => [7]), 180), swapped = one(saw((m) => [7 + Math.floor(m / 60)]), 180);
    check('memory: a process replaced each hour hides 200 MB an hour from the slope, and fails because the process read first is gone', same.ok === true && swapped.ok === false && /process 7 was gone by 3600 s/.test(swapped.why), `${same.why} | ${swapped.why}`);
    check('memory: a process that joins the ones read first is not a replacement; one of two that leaves is', one(flat(60, (p) => (p.t > 1800 ? { ...p, ids: [7, 8] } : p)), 60).ok === true && one(flat(60, (p) => ({ ...p, ids: p.t > 1800 ? [8] : [7, 8] })), 60).ok === false, one(flat(60, (p) => ({ ...p, ids: p.t > 1800 ? [8] : [7, 8] })), 60).why);
  }
}

/*
  --wall refuses to start without a wall to open. The displays are given as
  the Mac's own report is parsed (macDisplays in scripts/display.mjs, fed the
  shape system_profiler prints), so a field this side reads under another name
  than that parser writes fails here and not on the night.
*/
{
  const laptop = { _name: 'Color LCD', spdisplays_connection_type: 'spdisplays_internal', spdisplays_main: 'spdisplays_yes', _spdisplays_pixels: '3456 x 2234', _spdisplays_resolution: '1728 x 1117 @ 120.00Hz' };
  const projector = { _name: 'Projector 4K', _spdisplays_pixels: '3840 x 2160', _spdisplays_resolution: '3840 x 2160 @ 60.00Hz' };
  const mac = (...ds) => macDisplays({ SPDisplaysDataType: [{ spdisplays_ndrvs: ds }] });
  const alone = wallDisplay(mac(laptop));
  check('--wall: a Mac with only its own display is refused, and told to plug the projector in', alone.ok === false && /needs a second display/.test(alone.why) && /plug the projector in/.test(alone.why) && /Color LCD/.test(alone.why), alone.why);
  const none = wallDisplay([]);
  check('--wall: no display read at all is refused (not a Mac, or the report failed)', none.ok === false && /no display could be read/.test(none.why), none.why);
  const mirrored = wallDisplay(mac(laptop, { ...projector, spdisplays_mirror: 'spdisplays_on' }));
  check('--wall: a second display that mirrors the laptop is refused, and says so', mirrored.ok === false && /mirrors/.test(mirrored.why), mirrored.why);
  const one = wallDisplay(mac(laptop, projector));
  check('--wall: one second display is the wall, named with its pixels and refresh', one.ok === true && one.display?.name === 'Projector 4K' && sizeOf(one.display.pixels)?.join('x') === '3840x2160' && one.display.hz === 60, `${one.why}; pixels ${one.display?.pixels}`);
  const two = wallDisplay(mac(laptop, projector, { ...projector, _name: 'Desk monitor', _spdisplays_pixels: '2560 x 1440', _spdisplays_resolution: '2560 x 1440 @ 60.00Hz' }));
  check('--wall: with two second displays the run starts and names neither as the wall', two.ok === true && two.display === null && two.displays.length === 2 && /the app chooses/.test(two.why), two.why);
}

console.log(fails ? `FAIL  ${fails} of the native soak page's checks` : 'ok  the native soak page asks for the stream only when told to, its show marks fail a page that stalls or goes silent, and its Metal marks fail a helper or a wall that falls short');
process.exit(fails ? 1 : 0);
