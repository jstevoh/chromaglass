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
 */
import { looksSeen, pageQuestion, soakMode, soundMark, stallMark, STALL_SECONDS, streamMark, verdict, watchMarks } from './nativesoakPage.mjs';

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
  'none' (a page with no `heard` in its debug state). `blind: [from, to]` is a
  page whose debug state cannot be read between those times, though it draws.
*/
function standIn({ stall = null, heard = 'music', live = true, blind = null } = {}) {
  let now = 0, seq = 0;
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
    if (heard === 'held') return 0.42;
    if (heard === 'gap' && now % 60_000 >= 40_000 && now % 60_000 < 50_000) return 0;
    return 0.3 + 0.2 * Math.sin(now / 700);
  };
  const window = {
    chromaglassMusic: (src) => { songAt = now; audio.currentSrc = `https://x${src}`; return { src }; },
    chromaglassGo: (id) => { plate = id; },
    chromaglassDebug: () => { if (blind && now >= blind[0] && now < blind[1]) throw new Error('no debug state'); return ({ webgpu: { frames: Math.floor(drawn() / 1000 * 30) + 61 }, plate, ...(heard === 'none' ? {} : { heard: { volume: level(), energy: 0 } }) }); },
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

async function ask({ page: fault, ...o }) {
  const page = standIn(fault);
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
  /*
    The looks mark (nativesoak.mjs): each look gone to must be the plate on a
    row more than 10 s after the Go and before the next. Go every two minutes
    here: at one, the Go and the minute's row fall in the same pass, which is
    the false fail of 1-minute looks the mark already has (54r-1n-p), not what
    this check is about.
  */
  const seen = looksSeen(out.looks, out.rows).filter((l) => l.seen);
  check('stream off: Go every two minutes, and each look is on a row after it', out.looks.length >= 2 && seen.length === out.looks.length, `${seen.length} of ${out.looks.length}: ${out.looks.map((l) => `${l.id}@${l.t}`).join(' ')}`);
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
for (const [heard, what] of [['silent', 'a silent page'], ['held', 'a page whose level never moves'], ['none', 'a page that reports no level']]) {
  const { out } = await ask({ stream: false, page: { heard } });
  const sound = soundMark(out.rows, W), stall = stallMark(out.rows, W);
  check(`show, ${what}: the sound mark fails, and the stall mark does not`, sound.ok === false && stall.ok === true, sound.why);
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

console.log(fails ? `FAIL  ${fails} of the native soak page's checks` : 'ok  the native soak page asks for the stream only when told to, and its show marks fail a page that stalls or goes silent');
process.exit(fails ? 1 : 0);
