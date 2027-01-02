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
 *
 * Why a Metal arm (54r-1n-s2, 12-25): the show draws with the Metal plate, a
 * helper process whose frames go to the app's Metal layers and never through
 * the page, and under it the page draws nothing: its `webgpu.frames` stays 0
 * for the whole show. The soak therefore set CG_METAL_PLATE=0 and measured
 * the page plate, which is not the plate the room sees, and it could not look
 * at the projector's wall at all. With `metal: true` every reading of the
 * plate's frames is asked of the app instead (the `plate-minute` message,
 * PlateMinuteReport.swift): how many frames the helper handed over, the
 * longest time it handed none, and its memory. With `wall: true` the page
 * opens the projector's wall the way a person does, from the palette, and
 * reads the wall's own counts each minute (the bridge's `metalProjector.stats`,
 * which has carried them since 13-native-1h): frames presented, the display's
 * refresh, the wall's drawable size and the smallest picture the helper drew
 * for it in that minute.
 */

import { MEMORY_MB_PER_HOUR, SHORTEST_JUDGED_MINUTES, slopePerHour, WARMUP_MINUTES } from './soakmarks.mjs';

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
 * @param {boolean} [o.metal]     the plate is the Metal helper's: ask the app for its frames, not the page
 * @param {boolean} [o.wall]      open the projector's wall and read it each minute (only with `metal`)
 * @returns {string} the body of an async function, as `--check-eval` runs it
 */
export function pageQuestion({ minutes, lookMinutes, looks, songs, stream, key = 'nativesoak', url = '', width = 1920, height = 1080, fps, metal = false, wall = false }) {
  const J = JSON.stringify;
  return `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = { rows: [], songs: [], looks: [], stream: ${J(!!stream)}, metal: ${J(!!metal)} };
  const STREAM = ${J(!!stream)}, METAL = ${J(!!metal)}, WALL = ${J(!!(metal && wall))};
  // The app's own count of the Metal helper's frames (PlateMinuteReport.swift). Asked of the app's
  // message door directly, not through the bridge: it is a check's reading, and the bridge is the
  // contract the page and Electron's preload share. A door that refuses, or an app too old to know
  // the message, is an answer with an error in it, which the marks fail as "no reading".
  const minuteOf = async (reset) => {
    try {
      const door = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
      if (!door) return { error: 'this page has no door to the app' };
      return (await door.postMessage({ name: 'plate-minute', body: { reset: reset } })) || { error: 'the app said nothing' };
    } catch (e) { return { error: String((e && e.message) || e) }; }
  };
  // The stream's door is asked for only when the stream is: a show plays without it, and a page that had none would still play.
  const ready = () => window.chromaglassMusic && window.chromaglassGo && (window.__cgLive || !STREAM);
  for (let i = 0; i < 150 && !ready(); i++) await sleep(200);
  const live = window.__cgLive;
  if (!ready()) return JSON.stringify({ error: 'the page has no ' + (STREAM ? '__cgLive, ' : '') + 'chromaglassMusic or chromaglassGo' });
  const dbg = () => { try { return window.chromaglassDebug && window.chromaglassDebug(); } catch { return null; } };
  for (let i = 0; i < 240; i++) {
    if (METAL) { const m = await minuteOf(false); out.plateFrames = (m && m.plate && m.plate.frames) || 0; if (m && m.error) out.plateSaid = m.error; }
    else { const d = dbg(); out.plateFrames = (d && d.webgpu && d.webgpu.frames) || 0; }
    if (out.plateFrames > 60) break;
    await sleep(250);
  }
  if (!(out.plateFrames > 60)) return JSON.stringify({ ...out, error: METAL ? 'the Metal helper did not hand the app 60 frames in a minute' + (out.plateSaid ? ' (' + out.plateSaid + ')' : '') : 'the plate did not draw 60 frames in a minute' });
  // The wall (54r-1n-s2), opened as a person opens it: the palette's "Send the show" row, which is
  // what scripts/macshell-platewall.mjs does and for the same reason: a wall opened by a private
  // call would be a wall the show never opens. CG_METAL_PROJECTOR=1 only turns the choice on. Each
  // step that fails ends the soak with its own words: three hours measured with no wall up would
  // read as a soak of the wall.
  const projector = window.__CHROMAGLASS_NATIVE__ && window.__CHROMAGLASS_NATIVE__.metalProjector;
  if (WALL) {
    const fail = (error) => JSON.stringify({ ...out, error });
    if (!projector) return fail('no metalProjector on the bridge');
    let st = null;
    for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) { st = await projector.state().catch(() => null); if (st && st.byPlate) break; }
    if (!st || !st.byPlate) return fail('the app never said the plate can feed a wall (the helper did not open, or the Metal projector is not chosen)');
    await sleep(5000);
    const key = (k, o) => window.dispatchEvent(new window.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true }, o)));
    key('k', { ctrlKey: true });
    await sleep(400);
    if (!document.querySelector('[data-testid="palette-input"]')) { key('k', { metaKey: true }); await sleep(400); }
    const input = document.querySelector('[data-testid="palette-input"]');
    if (!input) return fail('the palette did not open');
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, 'send the show');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    await sleep(400);
    const row = document.querySelector('[data-testid="palette-row-open-wall"]');
    if (!row) return fail('the palette has no Send the show row');
    row.click();
    for (let end = performance.now() + 10000; performance.now() < end; await sleep(200)) { st = await projector.state().catch(() => null); if (st && st.open) break; }
    if (!st || !st.open) return fail('the wall did not open within 10 s of Send the show');
    out.wall = st;
    await sleep(3000);
  }
  const songName = (s) => (s ? String(s).split('/').pop() : '');
  const songPath = (s) => { try { return new URL(s).pathname; } catch { return String(s || ''); } };
  const SONGS = ${J(songs)}, LOOKS = ${J(looks)};
  let song = 0, lookAt = 0, lastSong = '', prevSrc = null;
  try {
    const before = document.querySelector('audio')?.currentSrc || null;
    const first = window.chromaglassMusic(SONGS[0]).src;
    prevSrc = before;
    out.songs.push({ t: 0, song: first });
    lastSong = songName(first);
  } catch (e) { out.songs.push({ t: 0, error: String(e) }); }
  if (STREAM) {
    try { await live.keys.set(${J(key)}, ${J(key)}); out.keychain = 'kept'; } catch (e) { out.keychain = 'refused: ' + e.message; }
    try {
      out.started = await live.start({ destinations: [{ name: 'soak', url: ${J(url)}, keyName: ${J(key)} }], width: ${Number(width)}, height: ${Number(height)}, fps: ${Number(fps)} });
    } catch (e) { out.startError = e.message; return JSON.stringify(out); }
  }
  const t0 = performance.now();
  const since = () => (performance.now() - t0) / 1000;
  let nextMinute = 60, lastFrames = (dbg()?.webgpu?.frames) || 0, lastSent = 0;
  // The minute's counts start here in the app too, and the wall's with them.
  if (METAL) await minuteOf(true);
  let wallAt = performance.now();
  if (WALL) await projector.stats(true).catch(() => null);
  // The watch (54r-1n-s). The 5 s pass below gives a minute's average, and an average hides a stall:
  // four seconds without a frame leave a minute at 28 fps of 30. With the stream on, the listener's
  // "no gap over 2 s" catches that from outside; a show has no listener, so the page watches itself.
  // Twice a second it reads the frame count and the level the plate's ear reports. Its stall is the
  // longest time that passed with no new frame, taken at every look and before the look resets it, so
  // a main thread held for three seconds reads as three seconds whether this timer or the frame's
  // wakes first afterwards; it reads up to half a second long, never short. Its heard counts the looks,
  // how many found the level changed from the look before (music moves it at every look; a paused
  // track, a dead ear or a stuck analyser hold it), the peak, and the looks that found no level at all.
  // road is the loudest sample those looks found on the song's own node, before the stream that carries
  // it to the ear (src/app/soundDoor.ts), and null while no look finds such a node with its context running: with the ear silent it
  // says on which side of that stream the sound was lost (54r-1n-s6).
  const soundState = () => { try { return window.chromaglassSound ? window.chromaglassSound() : null; } catch (e) { return { error: String(e) }; } };
  const watch = { on: true, stall: 0, reads: 0, moved: 0, peak: 0, deaf: 0, unread: 0, road: null, level: null, frames: lastFrames, at: performance.now() };
  (async () => {
    while (watch.on) {
      await sleep(500);
      const d = dbg(), t = performance.now();
      // A look that cannot read the count saw no new frame: a debug state that went away for three seconds is three seconds nobody can vouch for.
      const f = d && d.webgpu && typeof d.webgpu.frames === 'number' ? d.webgpu.frames : null;
      // The wall clock at the look that set the minute's longest stall, so the host can say whether that stall lay inside a memory probe it saw (PLAN 54r-1n-e): the stall ended at this look or is still running at it.
      if (t - watch.at > watch.stall) { watch.stall = t - watch.at; watch.stallAt = Date.now(); }
      if (f !== null && f !== watch.frames) { watch.frames = f; watch.at = t; }
      const v = d && d.heard && typeof d.heard.volume === 'number' ? d.heard.volume : null;
      watch.reads++;
      // A look that found no report at all is counted apart from one whose report held no level (54r-1n-s2a): on the
      // Metal plate the page's debug state is the helper's answer, and a helper launched without its debug switch
      // answers null for the whole run. The trial of 2027-01-01 read 119 of 119 looks with no level every minute and
      // could not say whether the helper was deaf or had simply never been asked; this count says which. It is counted
      // inside the no-level arm and changes nothing else: a level followed by no level is not a level that moved.
      if (v === null) { watch.deaf++; if (!d || typeof d !== 'object') watch.unread++; }
      else { if (watch.level !== null && v !== watch.level) watch.moved++; if (v > watch.peak) watch.peak = v; }
      watch.level = v;
      const s = soundState();
      if (s && s.road && s.road.peak !== null && s.road.peak >= (watch.road || 0)) watch.road = s.road.peak;
    }
  })();
  // Ninety seconds past the soak: the host counts its minutes from the first publish (or, with no stream, from the launch), and its last minute must land while the set still plays.
  // What is on the glass now is what the look gone to last had at the end of its time (looksMark).
  const readLook = () => {
    const last = out.looks[out.looks.length - 1];
    if (last && !last.heldAt) { const d = dbg(); last.held = d && d.plate; last.heldAt = Math.round(since()); }
  };
  while (since() < ${Number(minutes) * 60 + 90}) {
    await sleep(5000);
    // The song: when one ends (or stops after it began), the next, as a set plays on.
    // The app's own player (App.tsx's onEnded, with musicLoop on by default) usually advances
    // to the next shelf track before this 5 s pass wakes, leaving el.ended and el.paused false;
    // watching el.currentSrc (the same source a row's song.src reads) records those changes too
    // (PLAN 54r-1n-s9). prevSrc skips the brief window before el.load() swaps currentSrc after
    // chromaglassMusic was called so the old track is not logged a second time.
    const el = document.querySelector('audio');
    if (el && (el.ended || (el.paused && el.currentTime > 0))) {
      const before = el.currentSrc || null;
      song = (song + 1) % SONGS.length;
      try {
        window.chromaglassMusic(SONGS[song]);
        prevSrc = before;
        out.songs.push({ t: Math.round(since()), song: SONGS[song] });
        lastSong = songName(SONGS[song]);
      } catch (e) { out.songs.push({ t: Math.round(since()), error: String(e) }); }
    } else if (el && el.currentSrc && (prevSrc === null || el.currentSrc !== prevSrc)) {
      prevSrc = null;
      const nowSong = songName(el.currentSrc);
      if (nowSong && nowSong !== lastSong) {
        out.songs.push({ t: Math.round(since()), song: songPath(el.currentSrc) });
        lastSong = nowSong;
      }
    }
    // No Go in the last 15 s: the look would have no time to be read back.
    if (${Number(lookMinutes)} > 0 && since() - lookAt >= ${Number(lookMinutes) * 60} && since() < ${Number(minutes) * 60 + 75}) {
      readLook();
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
      // The wall clock as this row is written. The host cannot see the page's own clock, and it needs to know which seconds of its own this minute was, to say whether a memory probe it saw held the page in it (PLAN 54r-1n-e).
      at: Date.now(), stallAt: watch.stallAt,
      song: el ? { t: Math.round(el.currentTime), paused: el.paused, src: el.currentSrc.split('/').pop() } : null,
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, plate: d && d.plate,
      // The solver's grid, and how many times it has moved: a grid move builds a whole new solver, which is
      // what the WebKit leak hunt of 12-24 needed to see per minute (PLAN 54r-1n-h).
      gpuN: d && d.gpuN, gridMoves: d && d.gridMoves, rung: d && d.rung,
      stall: Math.round(watch.stall) / 1000,
      heard: { reads: watch.reads, moved: watch.moved, peak: Math.round(watch.peak * 1000) / 1000, deaf: watch.deaf, unread: watch.unread },
      // Each stage of the song's road as it stands at the minute, so a silent minute names the stage that
      // stopped: the three-hour soak of 12-24 had only a moving clock and a level of 0, and its clock ran
      // to 10,864 s on a song of 386 s, which the length beside it would have shown on the seventh row.
      sound: soundState(), road: watch.road === null ? null : Math.round(watch.road * 1e4) / 1e4,
    };
    lastFrames = frames;
    if (METAL) {
      // Under the helper the page's own count never moves, so the minute's pace and its longest
      // stall are the app's: frames the helper handed over in the seconds since the last asking,
      // and the longest time it handed none (PlateMinute.swift; it counts the silence up to this
      // asking, so a helper that stopped reads as its whole silence, and it carries the last
      // frame's time across the asking, so a stall over the turn of a minute is one stall). No
      // answer is no number: a null, which the marks fail, never a 0 that would pass as "no stall".
      const m = await minuteOf(true), p = (m && m.plate) || null, h = (m && m.helper) || null;
      const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
      const secs = p ? num(p.seconds) : null;
      shown.plateFps = p && secs > 0 && num(p.frames) !== null ? Math.round(p.frames / secs * 10) / 10 : null;
      shown.stall = p && num(p.gap) !== null ? Math.round(p.gap * 1000) / 1000 : null;
      shown.helper = {
        pid: h ? num(h.pid) : null, footprintMB: h && num(h.footprintMB) !== null ? Math.round(h.footprintMB * 10) / 10 : null,
        frames: p ? num(p.frames) : null, fed: p ? num(p.fed) : null, seconds: secs !== null ? Math.round(secs * 10) / 10 : null,
        presented: p ? num(p.presented) : null, vsyncs: p ? num(p.vsyncs) : null, repeats: p ? num(p.repeats) : null,
        ...(m && m.error ? { error: m.error } : {}),
      };
      if (WALL) {
        const now = performance.now();
        const s = await projector.stats(true).catch((e) => ({ error: String((e && e.message) || e) }));
        const st = (s && s.state) || {}, pr = (s && s.projector) || {}, rc = pr.receiver || {}, wl = pr.wall || {};
        shown.wall = {
          open: st.open === true, byPlate: st.byPlate === true, output: Array.isArray(st.output) ? st.output : null, hz: num(st.screenHz),
          seconds: Math.round((now - wallAt) / 100) / 10,
          presented: num(wl.presented), vsyncs: num(wl.vsyncs), repeats: num(wl.repeats), gpuErrors: num(wl.gpuErrors), dropped: num(wl.dropped),
          surfaces: num(rc.surfaces), drawn: rc.drawn || null, drawnLeast: rc.drawnLeast || null,
          ...(s && s.error ? { error: s.error } : {}),
        };
        wallAt = now;
      }
    }
    // The minute's counts start again; the frame last seen and its time stay, so a stall across the turn of a minute is still one stall.
    watch.stall = 0; watch.reads = 0; watch.moved = 0; watch.peak = 0; watch.deaf = 0; watch.unread = 0; watch.road = null;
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
  readLook();
  watch.on = false;
  // The wall is left as the soak found it: closed, so the next launch does not open onto the projector.
  if (WALL) out.wallClosed = await projector.close().then(() => true, (e) => String((e && e.message) || e));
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

/*
  Each look the soak went to, read back off the glass (54r-1n-p, 54r-1n-v).

  Every reading inside the look's time has to agree: each minute row written
  more than 10 s after the Go and no later than the next Go, and the end
  reading (`held` at `heldAt`, taken just before the next Go or when the set
  ends) when it is also more than 10 s after the Go. One matching row used to
  be enough, so Oil and Water asked for at 721 s, on the glass at 901 s and
  replaced by Classic from 961 s was still marked "3 of 3 seen".

  Three kinds of reading are not a loss:
  - A row within 10 s of the Go may still show the look that is leaving (it is
    dissolving); ten seconds, no more.
  - The row written at the exact moment of the next Go (`r.t === until`) may
    already show the next look (`next.id`), because the page runs `readLook()`,
    calls `chromaglassGo(next.id, 4)` and writes the minute row in the same
    pass. A row at `until` showing a third look is still a loss, and a row at
    `until` showing `next.id` does not count as a reading of `l` (so a look
    with only that row and no `held` stays not seen).
  - A reading that could not read the glass (`null` or `undefined`) says
    nothing either way; a look with no non-null reading at all stays not seen.

  `held` is read before the next Go runs, so it is never exempted at `until`.
  When any reading in the window shows another look, `lost` carries the
  earliest such reading (`{ t, plate }`) so `looksMark` can name what stood
  in the look's place and when that was first read.
*/
export function looksSeen(looks, rows) {
  return looks.map((l, i, all) => {
    const next = all[i + 1];
    const until = next?.t ?? Infinity;
    const readings = rows
      .filter((r) => r.t > l.t + 10 && r.t <= until && r.plate != null && !(r.t === until && next && r.plate === next.id && r.plate !== l.id))
      .map((r) => ({ t: r.t, plate: r.plate }));
    if (l.heldAt > l.t + 10 && l.held != null) readings.push({ t: l.heldAt, plate: l.held });
    readings.sort((a, b) => a.t - b.t);
    const lost = !l.error ? (readings.find((r) => r.plate !== l.id) ?? null) : null;
    return { ...l, seen: !l.error && readings.length > 0 && !lost, ...(lost ? { lost } : {}) };
  });
}

/*
  The minute rows alone miss a look when looks change about as often as rows
  are written: at one minute each, the only row inside a look's time is written
  in the same pass as the next Go and already shows the next look, so a run
  that changed every look read "0 of 21 seen" (54r-1n-p). The page now reads
  the glass just before each Go, and once when the set ends. A run that asked
  for no look changes has none to see. When a look was lost inside its time,
  the words name the look, what stood in its place and when that was first
  read (54r-1n-v).
*/
export function looksMark(looks, rows, minutes, lookMinutes) {
  const name = 'every look the soak went to was on the glass';
  if (lookMinutes === 0) return [name, true, 'no look changes asked (--look-minutes 0)'];
  const seen = looksSeen(looks, rows), unseen = seen.filter((l) => !l.seen);
  const first = unseen[0];
  return [name, minutes < 2 * lookMinutes || (seen.length > 0 && unseen.length === 0), `${seen.length - unseen.length} of ${seen.length} seen${first ? `; not ${first.id} at ${first.t} s${first.lost ? `: ${first.lost.plate} at ${first.lost.t} s` : ''}` : ''}`];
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
  // A stall that lay inside a memory probe the host saw on the app (heap or vmmap suspend the page for seconds: PLAN 54r-1n-e) is judged on what is left of it once the probe's seconds are taken out. `probe.stall` is the host's stamp (stampPageRows in nativesoakProbe.mjs, which first throws away any the page wrote): the seconds of this row's longest stall, by the wall clock the page gave for it, in which a probe was alive. A row without one is held to the bar alone, as before, and so is a stall in a probed minute that the probe did not cover.
  const held = (r) => (Number.isFinite(r.probe?.stall) && r.probe.stall > 0 ? r.probe.stall : 0);
  const bad = judged.filter((r) => !(read(r) && r.stall - held(r) <= STALL_SECONDS));
  const allowed = judged.filter((r) => read(r) && r.stall > STALL_SECONDS && r.stall - held(r) <= STALL_SECONDS);
  const worst = judged.reduce((m, r) => (r.stall > (m?.stall ?? -1) ? r : m), null);
  const ok = judged.length > 0 && bad.length === 0;
  return { ok, why: !judged.length ? 'no minute past the warm-up' : bad.length ? `${bad.length} of ${judged.length} minutes; ${bad.slice(0, 5).map((r) => `${read(r) ? r.stall + ' s' : 'no reading'} at ${r.t} s`).join(', ')}` : `longest ${worst?.stall} s, at ${worst?.t} s${allowed.length ? `; ${allowed.length} minute${allowed.length === 1 ? '' : 's'} over ${STALL_SECONDS} s lay inside a memory probe's hold` : ''}` };
}
export function soundMark(rows, warmup) {
  const judged = rows.filter((r) => r.t > warmup * 60);
  const heardIt = (h) => !!h && h.reads > 0 && h.peak > 0 && h.moved >= h.reads / 2;
  const bad = judged.filter((r) => !heardIt(r.heard));
  const ok = judged.length > 0 && bad.length === 0;
  const least = judged.reduce((m, r) => (r.heard && r.heard.moved / r.heard.reads < (m ? m.heard.moved / m.heard.reads : Infinity) ? r : m), null);
  return { ok, why: !judged.length ? 'no minute past the warm-up' : bad.length ? `${bad.length} of ${judged.length} minutes; ${bad.slice(0, 5).map((r) => (r.heard ? `moved ${r.heard.moved} of ${r.heard.reads}, peak ${r.heard.peak}, no level ${r.heard.deaf}${r.heard.unread > 0 ? ` (${r.heard.unread} of them found no debug report to read, so they say nothing of the ear)` : ''}` : 'no reading') + ` at ${r.t} s`).join('; ')}` : `the level moved at ${least.heard.moved} of ${least.heard.reads} looks in the stillest minute (${least.t} s)` };
}

/*
  What the app is launched with for the Metal plate, beside CG_METAL_PLATE=1:
  the Dawn build, the plate's bundle, and the helper's own query.

  The query is here because of what the first Metal trial found (2027-01-01,
  3 minutes, --show --metal at 3d58be6 on the show Mac, PLAN 54r-1n-s2a). The
  sound mark failed every minute: 119 looks of 119 found no level, while the
  song's own node peaked at 0.18 to 0.30 and the ear's context ran. The level
  is read from the page's debug state, and on the Metal plate that state is the
  helper's answer to an ask (src/components/plateWorker.ts). The helper's
  engine makes a debug report only when its own query carries `debug`, and its
  query is CG_HELPER_QUERY (scripts/dawnplate-host.mjs), not the page's
  CHROMAGLASS_QUERY. The soak set the page's and not the helper's, so every
  answer was null: the rows' plate, grid and rung were null beside the level.
  The mark had failed for want of a report, and said nothing of the ear.

  Dropping the mark on the Metal plate was the obvious way out and the wrong
  one: the helper hears only what the page sends it as `ear` lines
  (src/engine/macEar.ts), a road the page plate does not have, so a deaf
  helper is a fault this soak alone would see. So the helper is asked for its
  report, as scripts/sleepwake.mjs and scripts/helperlives.mjs ask it. `debug`
  alone: `lockstep` would step the engine once a frame, which is a check's
  pace and not a show's.

  What it costs is not measured here. With the switch the helper builds its
  pass list ten times a second for the status line (src/engine/debug.ts) and
  its whole report twice a second for the watch, which a show's helper never
  does; the page plate's soak has always paid the same on the page. A short
  run on the Mac reads the pace with it on before a long one is started.
*/
export const HELPER_QUERY = '?debug';
export function metalEnv({ dawnNode, plateBundle }) {
  return { CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: plateBundle, CG_HELPER_QUERY: HELPER_QUERY };
}

/*
  Everything the app is launched with, made here and not in nativesoak.mjs so
  that the test reads the very object the app gets: a line there that set the
  helper's query and a later one that took it away would both have passed a
  test of metalEnv alone. `shell` is the environment the soak was started in.
  What is taken out of it is what would change the show the app opens on: a
  projector choice left in the shell would open a wall the run did not ask
  for (CHROMAGLASS_WALL is the word the app's WallPermit asks for, PLAN
  13-native-1i: a launch that carries a check's question keeps off the
  projector unless the command sets it, and a --wall run is such a launch
  that wants the wall); and, as macshell's ask, a show key, port or assistant.
  A helper query left in the shell by a check, with its lockstep, is replaced
  by the soak's own on the Metal plate; the page plate launches no helper.
*/
export function appEnv({ shell, root, data, query, metal, wall, dawnNode = '', plateBundle = '' }) {
  const env = { ...shell, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_QUERY: query, CHROMAGLASS_BONJOUR: '0', CG_METAL_PLATE: metal ? '1' : '0', ...(metal ? metalEnv({ dawnNode, plateBundle }) : {}), ...(wall ? { CG_METAL_PROJECTOR: '1', CHROMAGLASS_WALL: '1' } : {}) };
  if (!wall) { delete env.CG_METAL_PROJECTOR; delete env.CHROMAGLASS_WALL; }
  for (const k of ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[k];
  return env;
}

/*
  Which soak the command line asked for, and the two watch marks as the rows
  the verdict takes. Both live here, not in nativesoak.mjs, because that file
  runs only on a Mac: a --show that left the stream on, or a show verdict
  that left the watch marks out, would otherwise first be found three hours
  into a soak. --show wins over everything: a show is never streamed.
  --metal plays the plate the show draws with and --wall puts it on the
  projector (54r-1n-s2); their marks are metalMarks, below.
*/
export function soakMode(argv) {
  const show = argv.includes('--show');
  // --wall is the Metal plate's wall, so it asks for the Metal plate; and the Metal plate is soaked
  // without the stream: the show has none, and what the stream sends while the helper draws has
  // never been read, so a streamed Metal soak would be judged by marks nobody has seen pass.
  const wall = argv.includes('--wall');
  const metal = wall || argv.includes('--metal');
  const stream = !show && !metal && !argv.includes('--no-stream');
  const base = show ? 'show mode: no stream, no recorder' : stream ? 'with the stream' : 'without the stream';
  return { show, stream, metal, wall, mode: base + (metal ? ', the Metal plate' : '') + (wall ? ', on the projector wall' : '') };
}
export function watchMarks(rows, warmup) {
  const stall = stallMark(rows, warmup), sound = soundMark(rows, warmup);
  return [
    [`no stall in the plate's drawing longer than ${STALL_SECONDS} s`, stall.ok, stall.why],
    ["every minute's sound reached the plate's ear, above zero and moving", sound.ok, sound.why],
  ];
}

/*
  The Metal plate's marks (54r-1n-s2), for `--metal` and `--wall`.

  What was wrong: the show soak passed or failed on the page plate
  (CG_METAL_PLATE=0), because the page could count only its own frames. The
  show draws with the Metal helper, and on a projector the helper's frames go
  to a second Metal layer the soak never opened. On 12-24 that wall was read
  by hand for ninety seconds at a time (3840x2160, about 58 presented of 60 a
  second), and twice it was found drawing at 1920x1080 within half a minute
  of opening while everything the soak read stayed green. Three hours of it
  had never been read.

  Each mark below reads the rows the page question wrote from the app's own
  counts, minute by minute past the warm-up, and each fails on a minute with
  no reading and on a run with no minute past the warm-up: none can pass by
  not having looked.

  The plate mark: the run was told to use the Metal plate AND every minute
  the app named a helper process that handed it frames. The second half is
  there because the app falls back to the page plate when the helper cannot
  open or dies (PlateFallback), and a soak that asked for Metal and measured
  the page would otherwise say "Metal" on the word of an environment variable.

  The pace mark: the helper's frames a second, from the app's count, against
  the bar the page plate's mark has always used (nine tenths of --fps).

  The stall mark is stallMark itself: in this mode the row's `stall` is the
  app's longest time with no frame from the helper, held to the same two
  seconds.

  The wall's frames: each minute the wall presented at least WALL_FRAME_SHARE
  of its display's refreshes. The refresh is what the display reported that
  minute unless the run named one (--wall-hz), in which case a display that
  came up slower fails: a 4K projector on the wrong cord links at 30 Hz, and
  a wall presenting 29 of 30 would pass a bar that only read the display. The
  share is the stream's (95% of the frames promised) and is not calibrated:
  the two readings on 12-24 were 57.9 and 59.9 of 60, so it sits just under
  what the wall did on its better and its worse day. A wall that is closed,
  or that the plate is not feeding, has no frames to count and fails.

  The wall's size: in every minute the smallest picture the helper drew for
  the wall was at least the wall's own drawable size in both directions, and
  that size never fell below the bar. The bar is the size the run named
  (--wall-size), else the display's pixels as the Mac listed them at launch,
  else the largest drawable the wall reported in the run. Smallest, not last:
  the fallback this is for (the governor dropping the plate to 1920x1080 on a
  3840x2160 wall, 13-native-1h-2h) can come and go inside a minute.

  Memory: the WebContent process, the WebKit GPU process and the helper are
  each fitted a least-squares line past soakmarks' ten-minute warm-up and
  held to its 50 MB an hour, each on its own, because a sum hides which
  process grows and lets one that shrinks pay for one that leaks. Under half
  an hour of readings past the warm-up says nothing about an hour's slope
  (soakmarks' rule): a run asked to be that short is said to be too short and
  passes, as the older memory mark does under an hour, and a run asked to be
  long that came back with too few readings fails.

  What a reviewing pass found these marks passing on, and what each now asks
  (2026-12-25; every one was shown by calling the mark with made rows):

  A run with minutes missing. Each mark judged the rows it was given, so 45
  rows of a 180-minute run passed all six, and one row that covered fourteen
  minutes passed on its average. The plate mark now counts: the rows past the
  warm-up must number at least the minutes asked less the warm-up, and a row
  that covers more than MINUTE_SECONDS_MOST is not a minute's reading (the
  page asks once a minute and its loop wakes every five seconds, so an honest
  row is 55 to 70 s; a page that was held up for minutes comes back with one
  long row, which is exactly the stall the soak is for). The wall's frames
  hold their own row to the same length.

  A wall with no plate on it. `presented` counts what the wall showed, and
  the rays can own the wall and present sixty a second while the plate's
  surfaces are turned away before they are counted (MetalProjector's
  pushSurface). The frames judged are now the fewer of the wall's presents and
  the plate's surfaces put on it, and a minute with no surface count fails.

  A display that halves its refresh mid-run. With no refresh named, each
  minute was held to the display's refresh in that minute, so a wall that fell
  from 60 Hz to 30 and presented 29.5 passed. The bar is now the refresh
  named, else the highest the display reported in the run (the host names the
  one the Mac listed at launch); a minute more than HZ_SLACK under it fails.
  The slack is one hertz because a display says 59.94 where the Mac's list
  says 60.

  A size that could not be read. A size asked for that is not a size fell
  through to "the largest the wall reported", so a typo passed a 1080p wall:
  it now fails, and the host refuses to start a wall with no size to hold.

  Memory with holes in it. Thirty readings were enough whatever the run's
  length, so a helper whose footprint stopped being read after minute 45 of
  180 passed at "+0.0 MB/h": nine tenths of the minutes past the warm-up must
  now have a reading. And a process that is replaced mid-run starts small
  again, which a line fitted across both reads as shrinking (200 MB an hour
  with an hourly restart fitted at +13.8): every reading now carries the
  process ids it summed, and one that was there at the first judged reading
  and is gone later fails the mark, since a slope across two processes says
  nothing about either. A process that appears only adds, which the slope
  already counts against the run.
*/
export const WALL_FRAME_SHARE = 0.95;
/** The longest a row may cover and still be one minute's reading, in seconds. */
export const MINUTE_SECONDS_MOST = 90;
/** How far under the refresh asked a display may report and still be that display (59.94 against 60). */
export const HZ_SLACK = 1;
/** The share of the minutes past the warm-up that must have a memory reading. */
export const MEMORY_READINGS_SHARE = 0.9;
/** '3840x2160' (the app's word for a size) as [3840, 2160]; null for anything else. */
export function sizeOf(s) {
  if (Array.isArray(s)) return s.length === 2 && s.every((v) => Number.isFinite(v) && v > 0) ? [s[0], s[1]] : null;
  const m = /^(\d+)\s*[x×]\s*(\d+)$/.exec(String(s ?? '').trim());
  return m && +m[1] > 0 && +m[2] > 0 ? [+m[1], +m[2]] : null;
}
/**
 * The display a `--wall` soak will put the wall on, from what the Mac says is
 * plugged in (readMacDisplays in scripts/display.mjs), asked before anything is
 * built or launched. Why it is asked at all: without a second display the app
 * has nowhere to open a wall, the page's Send the show row does nothing, and
 * the soak would stop a minute in with "the wall did not open", after the
 * build and under the Mac's lock; the brief asks that it refuse to start and
 * say why. A display that mirrors the laptop's is not a wall either (macOS
 * shows one picture on both, and the app is given one screen).
 *
 * With one display besides the laptop's, that one is the wall and its pixels
 * and refresh go in run.json and stand as the size bar. With several the app
 * chooses (ProjectorChoice.swift), and this side cannot know which, so no
 * display is named: the size bar is then --wall-size, or the largest size the
 * wall itself reports.
 * @param {{ name: string, internal: boolean, mirror: boolean, pixels: string|null, hz: number|null }[]} displays
 * @returns {{ ok: boolean, why: string, display: object|null, displays: object[] }}
 */
export function wallDisplay(displays) {
  const all = (displays ?? []).filter(Boolean);
  const say = (d) => `${d.name}${d.pixels ? `, ${d.pixels}` : ''}${d.hz ? ` at ${d.hz} Hz` : ''}`;
  if (!all.length) return { ok: false, why: 'no display could be read (system_profiler named none): --wall runs on a Mac with the projector plugged in', display: null, displays: [] };
  const second = all.filter((d) => !d.internal);
  if (!second.length) return { ok: false, why: `--wall needs a second display and this Mac has only its own (${all.map(say).join('; ')}): plug the projector in, turn it on, and start again`, display: null, displays: [] };
  const walls = second.filter((d) => !d.mirror);
  if (!walls.length) return { ok: false, why: `--wall needs a second display of its own and ${second.map((d) => d.name).join(', ')} mirrors the laptop's: turn mirroring off in Displays and start again`, display: null, displays: [] };
  if (walls.length > 1) return { ok: true, why: `${walls.length} displays besides the laptop's (${walls.map(say).join('; ')}): the app chooses which carries the wall`, display: null, displays: walls };
  return { ok: true, why: say(walls[0]), display: walls[0], displays: walls };
}
const past = (rows, warmup) => rows.filter((r) => r.t > warmup * 60);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const first = (bad, say) => bad.slice(0, 5).map(say).join('; ');

export function metalPlateMark(rows, warmup, asked, minutesAsked) {
  const judged = past(rows, warmup);
  const long = (r) => !(isNum(r.helper?.seconds) && r.helper.seconds > 0 && r.helper.seconds <= MINUTE_SECONDS_MOST);
  const helped = (r) => isNum(r.helper?.pid) && r.helper.pid > 0 && isNum(r.helper.frames) && r.helper.frames > 0 && !long(r);
  const bad = judged.filter((r) => !helped(r));
  // Not a number of minutes is no count to hold the rows to, and fails: the count cannot go quiet by being left out.
  const owed = isNum(minutesAsked) ? Math.max(1, Math.round(minutesAsked) - warmup) : Infinity;
  const ok = asked === true && judged.length >= owed && bad.length === 0;
  return { ok, why: asked !== true ? 'the run was not told to use the Metal plate' : !judged.length ? 'no minute past the warm-up' : judged.length < owed ? `${judged.length} minutes answered of the ${Number.isFinite(owed) ? owed : 'unnamed number'} asked past the warm-up` : bad.length ? `${bad.length} of ${judged.length} minutes with no helper frames; ${first(bad, (r) => `${r.helper?.error ?? (!isNum(r.helper?.frames) || !isNum(r.helper?.pid) ? 'no reading' : long(r) ? `one reading for ${r.helper.seconds ?? 'unknown'} s` : r.helper.frames + ' frames')} at ${r.t} s`)}` : `CG_METAL_PLATE=1, and helper ${[...new Set(judged.map((r) => r.helper.pid))].join(', ')} handed over frames in all ${judged.length} minutes` };
}
export function metalPaceMark(rows, warmup, fps) {
  const judged = past(rows, warmup);
  const bad = judged.filter((r) => !(isNum(r.plateFps) && r.plateFps >= 0.9 * fps));
  const slowest = judged.reduce((m, r) => (isNum(r.plateFps) && r.plateFps < (m?.plateFps ?? Infinity) ? r : m), null);
  const ok = judged.length > 0 && bad.length === 0;
  return { ok, why: !judged.length ? 'no minute past the warm-up' : bad.length ? `${bad.length} of ${judged.length} minutes; ${first(bad, (r) => `${isNum(r.plateFps) ? r.plateFps + ' fps' : 'no reading'} at ${r.t} s`)}` : `slowest ${slowest?.plateFps} fps, at ${slowest?.t} s` };
}
export function wallFramesMark(rows, warmup, hzAsked = null) {
  const judged = past(rows, warmup);
  const minute = (r) => isNum(r.wall?.seconds) && r.wall.seconds > 0 && r.wall.seconds <= MINUTE_SECONDS_MOST;
  // The plate's frames the wall showed: the fewer of what the wall presented and what the plate put on it.
  const rate = (r) => (isNum(r.wall?.presented) && isNum(r.wall?.surfaces) && isNum(r.wall?.seconds) && r.wall.seconds > 0 ? Math.min(r.wall.presented, r.wall.surfaces) / r.wall.seconds : null);
  const hz = (r) => (isNum(r.wall?.hz) && r.wall.hz > 0 ? r.wall.hz : null);
  const bar = isNum(hzAsked) && hzAsked > 0 ? hzAsked : judged.reduce((m, r) => Math.max(m, hz(r) ?? 0), 0);
  const good = (r) => r.wall?.open === true && r.wall.byPlate === true && minute(r) && rate(r) !== null && hz(r) !== null
    && hz(r) >= bar - HZ_SLACK && rate(r) >= WALL_FRAME_SHARE * Math.max(hz(r), bar);
  const bad = judged.filter((r) => !good(r));
  const say = (r) => (!r.wall ? 'no reading' : r.wall.error ? r.wall.error : r.wall.open !== true ? 'the wall was closed' : r.wall.byPlate !== true ? 'the plate was not feeding the wall' : rate(r) === null || hz(r) === null ? 'no count' : !minute(r) ? `one reading for ${r.wall.seconds} s` : hz(r) < bar - HZ_SLACK ? `the display at ${hz(r)} Hz, under ${bar}` : `${rate(r).toFixed(1)} of ${Math.max(hz(r), bar)} Hz (${r.wall.presented} presented, ${r.wall.surfaces} of the plate's surfaces)`) + ` at ${r.t} s`;
  const least = judged.reduce((m, r) => (rate(r) !== null && hz(r) !== null && rate(r) / hz(r) < (m ? rate(m) / hz(m) : Infinity) ? r : m), null);
  const ok = judged.length > 0 && bad.length === 0;
  return { ok, why: !judged.length ? 'no minute past the warm-up' : bad.length ? `${bad.length} of ${judged.length} minutes; ${first(bad, say)}` : `fewest ${rate(least).toFixed(1)} a second of ${hz(least)} Hz, at ${least.t} s` };
}
export function wallSizeMark(rows, warmup, sizeAsked = null) {
  const judged = past(rows, warmup);
  const outputs = judged.map((r) => sizeOf(r.wall?.output)).filter(Boolean);
  // A size asked for that cannot be read is no bar at all, and fails below: it never falls through to what the wall reported.
  const unread = sizeAsked !== null && sizeAsked !== undefined && !sizeOf(sizeAsked);
  const bar = unread ? null : sizeOf(sizeAsked) ?? (outputs.length ? outputs.reduce((m, o) => (o[0] * o[1] > m[0] * m[1] ? o : m)) : null);
  const covers = (a, b) => !!a && !!b && a[0] >= b[0] && a[1] >= b[1];
  const good = (r) => covers(sizeOf(r.wall?.output), bar) && covers(sizeOf(r.wall?.drawnLeast), sizeOf(r.wall?.output));
  const bad = judged.filter((r) => !good(r));
  const name = (v) => { const z = sizeOf(v); return z ? z.join('x') : 'no size'; };
  const ok = judged.length > 0 && !!bar && bad.length === 0;
  return { ok, why: !judged.length ? 'no minute past the warm-up' : unread ? `the size asked for (${JSON.stringify(sizeAsked)}) is not a size` : !bar ? 'the wall never said its size' : bad.length ? `${bad.length} of ${judged.length} minutes under ${bar.join('x')}; ${first(bad, (r) => `drew ${name(r.wall?.drawnLeast)} for a wall of ${name(r.wall?.output)} at ${r.t} s`)}` : `never under ${bar.join('x')} in ${judged.length} minutes` };
}
/**
 * @param {{ name: string, points: { t: number, v: number, ids: number[] }[] }[]} series  each process's megabytes, t in seconds, with the process ids the reading summed; a point with no megabytes or no id is no reading
 * @param {number} minutesAsked  how long the run was asked to be
 */
export function processMemoryMark(series, minutesAsked) {
  const owed = Math.max(SHORTEST_JUDGED_MINUTES, Math.ceil(MEMORY_READINGS_SHARE * (minutesAsked - WARMUP_MINUTES)));
  const fits = series.map(({ name, points }) => {
    const kept = points.filter((p) => isNum(p.t) && isNum(p.v) && p.v > 0 && Array.isArray(p.ids) && p.ids.length > 0 && p.t >= WARMUP_MINUTES * 60);
    const gone = kept.find((p) => kept[0].ids.some((id) => !p.ids.includes(id))) ?? null;
    return { name, n: kept.length, gone, was: gone ? kept[0].ids.filter((id) => !gone.ids.includes(id)) : [], slope: kept.length >= SHORTEST_JUDGED_MINUTES ? slopePerHour(kept) : null };
  });
  const say = fits.map((f) => `${f.name} ${f.gone ? `process ${f.was.join(', ')} was gone by ${f.gone.t} s, so no slope` : f.slope === null ? `not fitted (${f.n} readings past minute ${WARMUP_MINUTES})` : `${f.slope >= 0 ? '+' : ''}${f.slope.toFixed(1)} MB/h${f.n < owed ? ` on ${f.n} readings where ${owed} are owed` : ''}`}`).join(', ');
  if (minutesAsked < WARMUP_MINUTES + SHORTEST_JUDGED_MINUTES) return { ok: true, why: `too short to judge (${minutesAsked} minutes asked; a slope needs ${SHORTEST_JUDGED_MINUTES} past minute ${WARMUP_MINUTES}); ${say}` };
  const ok = fits.length > 0 && fits.every((f) => f.slope !== null && !f.gone && f.n >= owed && f.slope <= MEMORY_MB_PER_HOUR);
  return { ok, why: fits.length ? say : 'no process was read' };
}
/**
 * The Metal arm's marks as the rows the verdict takes.
 * @param {object} o
 * @param {object[]} o.rows        the page's minute rows
 * @param {number} o.warmup        minutes left out at the start
 * @param {number} o.fps           the soak's --fps
 * @param {boolean} o.asked        the launch set CG_METAL_PLATE=1
 * @param {boolean} o.wall         --wall
 * @param {string|number[]|null} [o.wallSize]  the size the wall must hold (--wall-size, or the display's pixels)
 * @param {number|null} [o.wallHz] the refresh the wall must hold (--wall-hz)
 * @param {{ name: string, points: { t: number, v: number }[] }[]} o.memory
 * @param {number} o.minutes       how long the run was asked to be
 */
export function metalMarks({ rows, warmup, fps, asked, wall, wallSize = null, wallHz = null, memory, minutes }) {
  const plate = metalPlateMark(rows, warmup, asked, minutes), pace = metalPaceMark(rows, warmup, fps), stall = stallMark(rows, warmup), mem = processMemoryMark(memory, minutes);
  const marks = [
    ['the plate drawn was the Metal plate', plate.ok, plate.why],
    [`the Metal plate drew at least ${0.9 * fps} fps every minute`, pace.ok, pace.why],
    [`no stall in the Metal helper's frames longer than ${STALL_SECONDS} s`, stall.ok, stall.why],
    [`memory: WebContent, the WebKit GPU process and the helper each grew at most ${MEMORY_MB_PER_HOUR} MB an hour`, mem.ok, mem.why],
  ];
  if (wall) {
    const frames = wallFramesMark(rows, warmup, wallHz), size = wallSizeMark(rows, warmup, wallSize);
    marks.push([`the wall presented at least ${Math.round(WALL_FRAME_SHARE * 100)}% of its display's refreshes every minute`, frames.ok, frames.why]);
    marks.push(["the wall's picture was never drawn under the wall's size", size.ok, size.why]);
  }
  return marks;
}
