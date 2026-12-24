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
  for (let i = 0; i < 150 && !(window.__cgLive && window.chromaglassMusic && window.chromaglassGo); i++) await sleep(200);
  const live = window.__cgLive;
  if (!live || !window.chromaglassMusic || !window.chromaglassGo) return JSON.stringify({ error: 'the page has no __cgLive, chromaglassMusic or chromaglassGo' });
  const dbg = () => { try { return window.chromaglassDebug && window.chromaglassDebug(); } catch { return null; } };
  for (let i = 0; i < 240; i++) { const d = dbg(); out.plateFrames = (d && d.webgpu && d.webgpu.frames) || 0; if (out.plateFrames > 60) break; await sleep(250); }
  if (!(out.plateFrames > 60)) return JSON.stringify({ ...out, error: 'the plate did not draw 60 frames in a minute' });
  const SONGS = ${J(songs)}, LOOKS = ${J(looks)}, STREAM = ${J(!!stream)};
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
    };
    lastFrames = frames;
    if (!STREAM) { out.rows.push(shown); continue; }
    const st = await live.state().catch((e) => ({ error: e.message }));
    if (!st) { out.rows.push({ ...shown, error: 'state() said nothing is live' }); continue; }
    const dest = (st && st.transport && st.transport.destinations || [])[0] || {};
    out.rows.push({
      ...shown, encoded: (st.frames || 0) - lastSent, skipped: st.skipped,
      phase: dest.phase, kbps: dest.kbps, dropped: dest.videoDropped, dropRuns: dest.dropRuns, reconnects: dest.reconnects, skew: dest.avSkewSeconds, behind: dest.secondsBehind,
      audioCodec: st.audioCodec, audioPackets: dest.audioPackets, audioQueue: st.audioQueue, error: st.error,
    });
    lastSent = st.frames || 0;
  }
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
