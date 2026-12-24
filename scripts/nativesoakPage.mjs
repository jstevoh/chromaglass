/**
 * The page's half of the native soak (scripts/nativesoak.mjs): the one long
 * question the app runs through `--check-eval` (ShowWindow.swift `runCheck`).
 * It plays the set (songs in turn, Go through the looks), starts the stream
 * unless told not to, reads the plate and the stream once a minute and gives
 * its rows back at the end.
 *
 * Why it lives in its own module: nativesoak.mjs runs only on a Mac (it builds
 * and launches the Swift app), so nothing in the cloud could read what the
 * question does. Here it is a plain function of its settings, and
 * `npm run nativesoakpage` runs it in Node against a stand-in page, with the
 * stream on and off, so the stream-off arm's claim ("live.start is never
 * called, and the plate, the looks and the songs are still read every
 * minute") has a check that runs on every machine.
 *
 * Why a stream-off arm at all (54r-1n-g, 12-24): the owner's first show and
 * the 12-30 rehearsal are live in a room on a projector, neither streamed nor
 * recorded. The native soak always streamed, so what it measured was the show
 * plus the stream, and memory that grows only while streaming (the stand-by
 * picture every tick, 13-native-9c-2; the sound path, PR 2082) could not be
 * told from memory the show itself keeps. With `stream: false` the page never
 * asks for the key or the stream, and the soak measures the show alone.
 */

/**
 * @param {object} o
 * @param {number} o.minutes      how long the set plays once the plate draws
 * @param {number} o.lookMinutes  minutes between Gos (0: never Go)
 * @param {string[]} o.looks      the looks, in the order they are played
 * @param {string[]} o.songs      the songs, in turn
 * @param {boolean} o.stream      start the stream (and so read its state each minute)
 * @param {string} [o.key]        the stream key's name in the keychain
 * @param {string} [o.url]        the listener's RTMP address
 * @param {number} [o.width]
 * @param {number} [o.height]
 * @param {number} o.fps
 * @returns {string} the body of an async function, as `--check-eval` runs it
 */
export function pageQuestion({ minutes, lookMinutes, looks, songs, stream, key = 'nativesoak', url = '', width = 1920, height = 1080, fps }) {
  const J = JSON.stringify;
  return `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = { rows: [], songs: [], looks: [], stream: ${J(!!stream)} };
  const STREAM = ${J(!!stream)};
  // The stream's door is asked for only when the stream is: a show plays without it, and a page that had none would still play.
  const ready = () => window.chromaglassMusic && window.chromaglassGo && (window.__cgLive || !STREAM);
  for (let i = 0; i < 150 && !ready(); i++) await sleep(200);
  const live = window.__cgLive;
  if (!ready()) return JSON.stringify({ error: 'the page has no ' + (STREAM ? '__cgLive, ' : '') + 'chromaglassMusic or chromaglassGo' });
  const dbg = () => { try { return window.chromaglassDebug && window.chromaglassDebug(); } catch { return null; } };
  for (let i = 0; i < 240; i++) { const d = dbg(); out.plateFrames = (d && d.webgpu && d.webgpu.frames) || 0; if (out.plateFrames > 60) break; await sleep(250); }
  if (!(out.plateFrames > 60)) return JSON.stringify({ ...out, error: 'the plate did not draw 60 frames in a minute' });
  const SONGS = ${J(songs)}, LOOKS = ${J(looks)};
  let song = 0, lookAt = 0;
  try { out.songs.push({ t: 0, song: window.chromaglassMusic(SONGS[0]).src }); } catch (e) { out.songs.push({ t: 0, error: String(e) }); }
  if (STREAM) {
    try { await live.keys.set(${J(key)}, ${J(key)}); out.keychain = 'kept'; } catch (e) { out.keychain = 'refused: ' + e.message; }
    try {
      out.started = await live.start({ destinations: [{ name: 'soak', url: ${J(url)}, keyName: ${J(key)} }], width: ${Number(width)}, height: ${Number(height)}, fps: ${Number(fps)} });
    } catch (e) { out.startError = e.message; return JSON.stringify(out); }
  }
  const t0 = performance.now();
  const since = () => (performance.now() - t0) / 1000;
  let nextMinute = 60, lastFrames = (dbg()?.webgpu?.frames) || 0, lastSent = 0;
  // The watch (54r-1n-s). The 5 s pass below gives a minute's average, and an average hides a stall:
  // four seconds without a frame leave a minute at 28 fps of 30. With the stream on, the listener's
  // "no gap over 2 s" catches that from outside; a show has no listener, so the page watches itself.
  // Twice a second it reads the frame count and the level the plate's ear reports. Its stall is the
  // longest time that passed with no new frame, taken at every look and before the look resets it, so
  // a main thread held for three seconds reads as three seconds whether this timer or the frame's
  // wakes first afterwards; it reads up to half a second long, never short. Its heard counts the looks,
  // how many found the level changed from the look before (music moves it at every look; a paused
  // track, a dead ear or a stuck analyser hold it), the peak, and the looks that found no level at all.
  const watch = { on: true, stall: 0, reads: 0, moved: 0, peak: 0, deaf: 0, level: null, frames: lastFrames, at: performance.now() };
  (async () => {
    while (watch.on) {
      await sleep(500);
      const d = dbg(), t = performance.now();
      // A look that cannot read the count saw no new frame: a debug state that went away for three seconds is three seconds nobody can vouch for.
      const f = d && d.webgpu && typeof d.webgpu.frames === 'number' ? d.webgpu.frames : null;
      if (t - watch.at > watch.stall) watch.stall = t - watch.at;
      if (f !== null && f !== watch.frames) { watch.frames = f; watch.at = t; }
      const v = d && d.heard && typeof d.heard.volume === 'number' ? d.heard.volume : null;
      watch.reads++;
      if (v === null) watch.deaf++;
      else { if (watch.level !== null && v !== watch.level) watch.moved++; if (v > watch.peak) watch.peak = v; }
      watch.level = v;
    }
  })();
  // Ninety seconds past the soak: the host counts its minutes from the first publish (or, with no stream, from the launch), and its last minute must land while the set still plays.
  while (since() < ${Number(minutes) * 60 + 90}) {
    await sleep(5000);
    // The song: when one ends (or stops after it began), the next, as a set plays on.
    const el = document.querySelector('audio');
    if (el && (el.ended || (el.paused && el.currentTime > 0))) {
      song = (song + 1) % SONGS.length;
      try { window.chromaglassMusic(SONGS[song]); out.songs.push({ t: Math.round(since()), song: SONGS[song] }); } catch (e) { out.songs.push({ t: Math.round(since()), error: String(e) }); }
    }
    if (${Number(lookMinutes)} > 0 && since() - lookAt >= ${Number(lookMinutes) * 60}) {
      lookAt = since();
      const id = LOOKS[(out.looks.length + 1) % LOOKS.length];
      try { window.chromaglassGo(id, 4); out.looks.push({ t: Math.round(since()), id }); } catch (e) { out.looks.push({ t: Math.round(since()), id, error: String(e) }); }
    }
    if (since() < nextMinute) continue;
    nextMinute += 60;
    const d = dbg();
    const frames = (d && d.webgpu && d.webgpu.frames) || 0;
    const shown = {
      t: Math.round(since()), plateFps: Math.round((frames - lastFrames) / 6) / 10,
      song: el ? { t: Math.round(el.currentTime), paused: el.paused, src: el.currentSrc.split('/').pop() } : null,
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, plate: d && d.plate,
      // The solver's grid, and how many times it has moved: a grid move builds a whole new solver, which is
      // what the WebKit leak hunt of 12-24 needed to see per minute (PLAN 54r-1n-h).
      gpuN: d && d.gpuN, gridMoves: d && d.gridMoves, rung: d && d.rung,
      stall: Math.round(watch.stall) / 1000,
      heard: { reads: watch.reads, moved: watch.moved, peak: Math.round(watch.peak * 1000) / 1000, deaf: watch.deaf },
    };
    lastFrames = frames;
    // The minute's counts start again; the frame last seen and its time stay, so a stall across the turn of a minute is still one stall.
    watch.stall = 0; watch.reads = 0; watch.moved = 0; watch.peak = 0; watch.deaf = 0;
    if (!STREAM) { out.rows.push(shown); continue; }
    const st = await live.state().catch((e) => ({ error: e.message }));
    if (!st) { out.rows.push({ ...shown, error: 'state() said nothing is live' }); continue; }
    const dest = (st && st.transport && st.transport.destinations || [])[0] || {};
    out.rows.push({
      ...shown, encoded: (st.frames || 0) - lastSent, skipped: st.skipped,
      phase: dest.phase, kbps: dest.kbps, dropped: dest.videoDropped, dropRuns: dest.dropRuns, reconnects: dest.reconnects, skew: dest.avSkewSeconds, behind: dest.secondsBehind,
      audioCodec: st.audioCodec, audioReader: st.audioReader, audioError: st.audioError, audioPackets: dest.audioPackets, audioQueue: st.audioQueue, error: st.error,
    });
    lastSent = st.frames || 0;
  }
  watch.on = false;
  if (STREAM) {
    out.stopped = await live.stop().then(() => true, (e) => e.message);
    out.removed = await live.keys.remove(${J(key)}).then(() => true, () => false);
  }
  return JSON.stringify(out);
`;
}

/*
  The soak's verdict, here beside the question so the cloud can test it
  (scripts/nativesoakpagetest.mjs). With the stream off, a mark that reads the
  stream is null: not judged, printed as such, and left out. Every other mark
  passes only on a real true: a mark written as `x && list.length` that comes
  out 0, or one that comes out undefined, fails rather than passing for not
  being false. With the stream on, null fails too, so a stream mark cannot go
  quiet by accident.
*/
export const streamMark = (stream, ok) => (stream ? ok : null);
export function verdict(marks, stream) {
  return marks.every(([, ok]) => ok === true || (!stream && ok === null));
}

// Each look the soak went to, read back off the glass: a row more than 10 s
// after its Go, and no later than the next Go, must show that look's id.
export function looksSeen(looks, rows) {
  return looks.map((l, i, all) => {
    const until = all[i + 1]?.t ?? Infinity;
    return { ...l, seen: !l.error && rows.some((r) => r.t > l.t + 10 && r.t <= until && r.plate === l.id) };
  });
}

/*
  Show mode's two marks (54r-1n-s), judged from the page's own rows because a
  show has nothing else: no listener counting frames, no decoded sound.

  The stall mark: no minute past the warm-up held a stretch of more than
  STALL_SECONDS with no new frame. Two seconds is the bar the stream's "no gap
  over 2 s" mark has always used, so a soak in show mode is held to what a
  streamed one was. The watch reads up to half a second long, so the mark errs
  strict, never loose.

  The sound mark: in every minute past the warm-up the level the plate's ear
  reported was above zero at some look and moved at half the looks or more. A
  look that found no level counts as one where it did not move, so a few such
  looks (the debug state away for a moment at a look change) do not fail a
  minute of music, and a minute of them does. It is scale-free on purpose: the ear's `volume` has
  no unit the soak could hold a bar to, and scripts/ears.mjs judges a playing
  band the same way, by the level differing from read to read. Half is not a
  measured bar: music moves the level at nearly every look and a silent or
  stuck ear at none, so anything between tells them apart, and half leaves room
  for the seconds between two songs. What it does not say: that sound left the
  Mac's speakers. The level is what the plate will draw from, which is what a
  show needs of it; the room's sound is the sound desk's.

  A row with no reading fails, and so does a run with no row past the warm-up:
  neither mark can pass by not having looked.

  What the stall mark does not say: that the frames had a picture in them. The
  count goes up on every frame the plate submits, a frame its painter declined
  (a black plate) included, and show mode has no stream whose keyframe could be
  looked at. That is written down as 54r-1n-s5.
*/
export const STALL_SECONDS = 2;
export function stallMark(rows, warmup) {
  const judged = rows.filter((r) => r.t > warmup * 60);
  // A minute counts only if the watch looked in it and wrote a number. A row
  // whose watch never woke carries a stall of 0 (nothing was ever late, because
  // nothing was ever asked), and a null compares as 0 too, so either would pass
  // a run in which the plate was never read at all (the check's review found
  // both, 54r-1n-s). The looks are counted beside the sound's level, in heard.reads.
  const read = (r) => typeof r.stall === 'number' && Number.isFinite(r.stall) && r.heard?.reads > 0;
  const bad = judged.filter((r) => !(read(r) && r.stall <= STALL_SECONDS));
  const worst = judged.reduce((m, r) => (r.stall > (m?.stall ?? -1) ? r : m), null);
  const ok = judged.length > 0 && bad.length === 0;
  return { ok, why: !judged.length ? 'no minute past the warm-up' : bad.length ? `${bad.length} of ${judged.length} minutes; ${bad.slice(0, 5).map((r) => `${read(r) ? r.stall + ' s' : 'no reading'} at ${r.t} s`).join(', ')}` : `longest ${worst?.stall} s, at ${worst?.t} s` };
}
export function soundMark(rows, warmup) {
  const judged = rows.filter((r) => r.t > warmup * 60);
  const heardIt = (h) => !!h && h.reads > 0 && h.peak > 0 && h.moved >= h.reads / 2;
  const bad = judged.filter((r) => !heardIt(r.heard));
  const ok = judged.length > 0 && bad.length === 0;
  const least = judged.reduce((m, r) => (r.heard && r.heard.moved / r.heard.reads < (m ? m.heard.moved / m.heard.reads : Infinity) ? r : m), null);
  return { ok, why: !judged.length ? 'no minute past the warm-up' : bad.length ? `${bad.length} of ${judged.length} minutes; ${bad.slice(0, 5).map((r) => (r.heard ? `moved ${r.heard.moved} of ${r.heard.reads}, peak ${r.heard.peak}, no level ${r.heard.deaf}` : 'no reading') + ` at ${r.t} s`).join('; ')}` : `the level moved at ${least.heard.moved} of ${least.heard.reads} looks in the stillest minute (${least.t} s)` };
}

/*
  Which soak the command line asked for, and the two watch marks as the rows
  the verdict takes. Both live here, not in nativesoak.mjs, because that file
  runs only on a Mac: a --show that left the stream on, or a show verdict
  that left the watch marks out, would otherwise first be found three hours
  into a soak. --show wins over everything: a show is never streamed.
*/
export function soakMode(argv) {
  const show = argv.includes('--show');
  const stream = !show && !argv.includes('--no-stream');
  return { show, stream, mode: show ? 'show mode: no stream, no recorder' : stream ? 'with the stream' : 'without the stream' };
}
export function watchMarks(rows, warmup) {
  const stall = stallMark(rows, warmup), sound = soundMark(rows, warmup);
  return [
    [`no stall in the plate's drawing longer than ${STALL_SECONDS} s`, stall.ok, stall.why],
    ["every minute's sound reached the plate's ear, above zero and moving", sound.ok, sound.why],
  ];
}
