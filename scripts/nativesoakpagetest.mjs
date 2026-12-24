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
import { looksSeen, pageQuestion, streamMark, verdict } from './nativesoakPage.mjs';

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
let fails = 0;
const check = (what, ok, why) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${why ? `: ${why}` : ''}`); if (!ok) fails++; };

/*
  The stand-in page. Its clock moves only when the question sleeps, and the
  plate draws thirty frames a second of that clock, so the minute rows'
  plateFps must come out at 30. Go changes the look the plate reports, so the
  rows' `plate` must follow the looks the question went to. The song ends
  every 100 s, so the question must move to the next one.
*/
function standIn() {
  let now = 0;
  const calls = { keysSet: 0, keysRemove: 0, start: [], state: 0, stop: 0 };
  let plate = 'classic', songAt = 0;
  const audio = {
    get currentTime() { return (now - songAt) / 1000; }, get ended() { return now - songAt > 100_000; },
    paused: false, currentSrc: 'https://x/music/a.mp3',
  };
  const window = {
    __cgLive: {
      keys: { set: async () => { calls.keysSet++; }, remove: async () => { calls.keysRemove++; } },
      start: async (o) => { calls.start.push(o); return { ok: true }; },
      state: async () => { calls.state++; return { frames: Math.floor(now / 1000 * 30), transport: { destinations: [{ phase: 'live', kbps: 6000, reconnects: 0 }] } }; },
      stop: async () => { calls.stop++; },
    },
    chromaglassMusic: (src) => { songAt = now; audio.currentSrc = `https://x${src}`; return { src }; },
    chromaglassGo: (id) => { plate = id; },
    chromaglassDebug: () => ({ webgpu: { frames: Math.floor(now / 1000 * 30) + 61 }, plate }),
  };
  const document = { querySelector: (q) => (q === 'audio' ? audio : null) };
  const performance = { now: () => now };
  const setTimeout = (fn, ms) => { now += ms; queueMicrotask(fn); };
  return { calls, window, document, performance, setTimeout };
}

async function ask(o) {
  const page = standIn();
  const body = pageQuestion({ minutes: 4, lookMinutes: 2, looks: ['classic', 'soap-film', 'lava-lamp'], songs: ['/music/a.mp3', '/music/b.mp3'], fps: 30, url: 'rtmp://127.0.0.1:1935/live', ...o });
  const run = new AsyncFunction('window', 'document', 'performance', 'setTimeout', body);
  const out = JSON.parse(await run(page.window, page.document, page.performance, page.setTimeout));
  return { out, calls: page.calls };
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

console.log(fails ? `FAIL  ${fails} of the native soak page's checks` : 'ok  the native soak page asks for the stream only when told to');
process.exit(fails ? 1 : 0);
