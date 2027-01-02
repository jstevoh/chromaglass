import { useState, useEffect, useRef, useCallback } from 'react';
import type { RoomCalibration } from '../lib/audioCalibration';
import { SoundLevels, smoothLevels } from '../lib/soundLevels';
import { AudioFeatures, ANALYSER_FFT_SIZE, ANALYSER_SMOOTHING } from '../lib/audioFeatures';
import { EarClock, onWallAsk, onPlateFrame } from '../lib/earClock';
import { connectSides, type EarSides } from '../lib/earSides';
import { EarWorklet } from '../lib/earWorkletNode';
import { heardClockOf, type EarPortMaker } from '../lib/tapClock';
import { pumpShowIntervals } from '../lib/showClock';
import { handSounds, listenForHands } from '../lib/handSounds';
import { installLiveConsole, setLiveAudio } from '../lib/liveShow';
import { canUseHomeFeature } from '../lib/tierGates';
import { createEarView, earNews, type EarView } from './useEarView';
import { inputFacts, publishInputFacts } from './useInputFacts';

// The reading's shape lives in lib/ since PLAN 50d-5d, so the engine can hold one; re-exported for every reader of it here.
export type { AudioData } from '../lib/audioData';
import type { AudioData } from '../lib/audioData';

/*
  The arithmetic that turns an analyser frame into these numbers lives in
  lib/soundLevels.ts, where a song render runs the same code on the song's own
  samples (PLAN.md §6). This hook owns the AnalyserNode, the frame loop and the
  React state, and nothing else: what it computes is what it computed before
  the move, step for step, and `npm run render` holds the offline side to it.

  What changed since is *who asks* for a reading (lib/earClock.ts, PLAN.md
  §14a): the window's own frames first, as always, then the projector's frame
  asks and a worker's timer while those frames have stopped, so the show keeps
  hearing while its window is hidden behind the wall.
*/

/**
 * The worker's timer, as source rather than a file: a blob needs no chunk
 * fetched, so it starts on a venue with no internet as well (PLAN.md §14h),
 * and it is four lines.
 */
const TICK_WORKER = 'let t=null;onmessage=e=>{clearInterval(t);t=e.data>0?setInterval(()=>postMessage(0),e.data):null;};';
const TICK_MS = 16;

/*
  How often the ear tells React what it heard (PLAN.md §14f).

  Every reading used to be React state: `setAudioData` sixty times a second
  or more (and more again while the wall's asks and the worker's tick were
  both reading), and each one re-rendered the whole App, with its desks, its
  panels and the plate's component, about seventy times a second with a band
  playing, measured under `?debug` before this change. Nothing that renders
  needs that: the meters, the desk's level, the song-change watch and the
  track picker all read a level a person looks at or a gap of seconds. The
  one reader that does need every reading, the plate, never needed React for
  it: it read the prop through an effect into a ref, so it heard each
  reading one frame late, after the render that carried it had committed.

  So the ear keeps two things. `live` is a ref holding every reading the
  moment it is made, and the plate (and the cast feed) read it on their own
  clocks. `view` is the same reading published at most every EAR_VIEW_MS,
  for what renders. 100 ms is ten a second: faster than a meter needs to look
  alive, and slow enough that a render is no longer a per-frame cost.

  It was React state on this hook until PLAN.md 46f, so each of those ten
  rendered the App that calls it, shell and desks and all: 14.3 ms at the
  median on the owner's Mac, 5.4 s of a 34 s profile with the band playing.
  Now it is a store (hooks/useEarView.ts) that the few components showing a
  level subscribe to, each for the part it shows, and the App renders for
  none of them.
*/
const EAR_VIEW_MS = 100;

export interface Ear {
  /**
   * The show's analysis is running and hearing, published at most ten times
   * a second, for the meters and readouts: a store, read with `useEarView`
   * by the component that shows a part of it, so nothing above that
   * component renders for a reading (PLAN.md 46f). Stable for the hook's life.
   */
  view: EarView;
  /**
   * Every reading, the moment it is made, for readers on their own clock (the
   * plate's frame, the cast feed). Null while the ear is off. Reading it
   * never renders anything.
   */
  live: { readonly current: AudioData | null };
  /**
   * Called with every reading as it is made, on the ear's own clock, which
   * keeps reading while the window is hidden behind the wall (§14a) and page
   * timers are held to one a second. For a feed that has to keep up with the
   * sound without re-rendering anything (the cast's audio). Returns the
   * unsubscribe.
   */
  onReading: (fn: (a: AudioData) => void) => () => void;
  /**
   * The plate's news of the ear: `fn` is called when there is something new
   * to `hear`, and once more when the ear stops (it then hears nothing).
   * Ten times a second as the view publishes, which is all a plate on this
   * page needs: its frame asks for the reading itself and the news covers
   * the moments between frames. With `every`, at each reading as it is made
   * (PLAN 50d-5e-6b): a plate in a worker cannot ask, so what it is told is
   * all it hears, and ten a second drew its bands in steps of up to 100 ms
   * while the page's plate moved every frame.
   */
  news: (fn: () => void, every?: boolean) => () => void;
  /**
   * A port for the ear on the audio clock to post its readings to as well
   * (PLAN 50d-5e-6: the wall's engine in a worker, which then hears the hits
   * from the audio thread, not from this page's thread ten times a second).
   * `make` is asked for a fresh port each time a worklet starts (a port is
   * transferred, so a restarted ear needs a new one) and at once if one is
   * running; null from it lends nothing. Returns the unsubscribe, which takes
   * the port back. `make` is handed the System audio tap's heard clock when
   * the ear is listening to the tap (PLAN 54i-13a, `tapClock.ts`), so the
   * Mac's reader can stamp each line with when the Mac heard it.
   */
  earPorts: (make: EarPortMaker) => () => void;
  /**
   * Listening, but nothing is arriving: the audio context is suspended or
   * interrupted (a phone call on iOS, a page that has not been touched yet),
   * or no reading has landed for half a second. The desk and the phone say so,
   * because a plate that has gone deaf still moves and nobody can tell by
   * looking at it.
   */
  deaf: boolean;
  /** For `?debug` and `npm run ears`: readings by who offered them, and the context's state. */
  debug: () => { reads: Record<'frame' | 'ask' | 'tick', number>; recent: { driver: 'frame' | 'ask' | 'tick'; at: number }[]; state: string; currentTime: number; sampleRate: number; deaf: boolean; published: number } | null;
}

export function useAudioAnalyzer(
  stream: MediaStream | null,
  isActive: boolean,
  sensitivity: number = 1.0,
  bassBoost: number = 1.0,
  autoCalibrate: boolean = true,
  calibrateNonce: number = 0,
  /**
   * The stream is a microphone in the room, which hears the operator's own
   * clicks and taps: onsets in the moment of one are not the music's
   * (lib/handSounds.ts). False for a song, the band, the drone or a shared tab.
   */
  hearsRoom: boolean = false,
  /**
   * A context to analyse in, instead of one of the ear's own: the Mac app's
   * System audio source (lib/systemTap.ts) makes its stream in a context and
   * hands it here, so the source and its analysis are one output stream to
   * the Mac rather than two. The ear never closes a context it was handed
   * (its owner does); it may resume it on a gesture, as it does its own.
   * Null for every other source.
   */
  sharedContext: AudioContext | null = null,
): Ear {
  const [earView] = useState(createEarView);
  const liveRef = useRef<AudioData | null>(null);
  /*
    The live stream's console in the Mac app (PLAN.md 37x-4b; the panel is
    37x-4d): `window.__cgLive.start({ url, keyName })` streams the plate's
    canvas and this stream, the one the show hears, whichever source it is
    (lib/liveStream.ts; the panel and the console share lib/liveShow.ts). Installed from here because this hook is where the
    show's sound and the plate meet; App.tsx is at its size ceiling. A Home
    or Pro licence, asked at each start (Pro only until the owner moved it to
    Home on 2026-11-15, PLAN.md 23.21, beside Home's drop to $29); absent on the website, where there is no RTMPS
    client to hand the packets to (`installLiveConsole` does nothing there).
  */
  const streamRef = useRef<MediaStream | null>(stream);
  streamRef.current = stream;
  useEffect(() => {
    installLiveConsole({
      canvas: () => document.getElementById('liquid-canvas') as HTMLCanvasElement | null,
      audio: () => streamRef.current,
      allowed: () => canUseHomeFeature(),
    });
  }, []);
  // A source chosen on air reaches the stream at once, not at the next Go (37x-4f-2). Does nothing with no stream running.
  useEffect(() => { setLiveAudio(stream); }, [stream]);
  const publishedAtRef = useRef(-Infinity);
  /** How many readings React has been told, for `npm run renders` (ten a second, and not none). */
  const publishedRef = useRef(0);
  const listenersRef = useRef(new Set<(a: AudioData) => void>());
  const [deaf, setDeaf] = useState(false);
  const deafRef = useRef(false);
  const earRef = useRef<EarClock | null>(null);
  const tickerRef = useRef<Worker | null>(null);
  /** The ear on the audio clock (lib/earWorklet.ts, PLAN 54i-3), once it has started; null reads on frames. */
  const workletRef = useRef<EarWorklet | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);
  /** Who wants the worklet's readings on a port of their own (`earPorts`), each asked for one as a worklet starts. */
  const portMakersRef = useRef(new Set<EarPortMaker>());
  // Live trims are read from refs inside the analysis loop: rebuilding the
  // AudioContext every time a slider moves would glitch the audio and throw
  // away the room calibration mid-song.
  const paramsRef = useRef({ sensitivity, bassBoost, autoCalibrate, hearsRoom });
  paramsRef.current = { sensitivity, bassBoost, autoCalibrate, hearsRoom };
  // Marked whatever is listening, so a microphone chosen mid-show knows the
  // gesture that chose it. Four listeners on the window and a short list.
  useEffect(() => listenForHands(window), []);
  const audioContextRef = useRef<AudioContext | null>(null);
  /** Whether the ear made the context it holds (and so closes it), or was handed it. */
  const ownsContextRef = useRef(true);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const sidesRef = useRef<EarSides | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const stopAudio = useCallback(() => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    onWallAsk(null);
    onPlateFrame(null);
    tickerRef.current?.terminate();
    tickerRef.current = null;
    unlistenRef.current?.();
    unlistenRef.current = null;
    earRef.current = null;
    workletRef.current?.stop();
    workletRef.current = null;
    // Unplug the nodes before letting go: closing a context of the ear's own
    // frees them, but a context it was handed stays open, and an analyser left
    // in it is pulled every quantum until the source changes (a restart on
    // Recalibrate would leave one more each time).
    sidesRef.current?.disconnect();
    analyzerRef.current?.disconnect();
    if (audioContextRef.current && ownsContextRef.current) audioContextRef.current.close();
    audioContextRef.current = null;
    analyzerRef.current = null;
    sidesRef.current = null;
    liveRef.current = null;
    publishedAtRef.current = -Infinity;
    earView.publish(null);
    publishInputFacts(null);
    deafRef.current = false;
    setDeaf(false);
  }, []);

  const startAudio = useCallback(async () => {
    if (!stream) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext: AudioContext = sharedContext ?? new AudioContextClass();
      ownsContextRef.current = !sharedContext;
      audioContextRef.current = audioContext;

      const analyzer = audioContext.createAnalyser();
      // 1024-point FFT → 512 frequency bins.
      // At 48 kHz that's ~47 Hz per bin — much better bass resolution than the
      // old 256 FFT (which gave ~188 Hz/bin and only 128 bins total).
      // Let the AnalyserNode do its own time-constant smoothing (0.6 is gentle).
      // Both values now live in audioFeatures.ts (the same 1024 and 0.6), because
      // the offline song analysis emulates this node and has to use exactly
      // these: a render heard through a different window would react to a
      // different song from the one the show hears.
      analyzer.fftSize = ANALYSER_FFT_SIZE;
      analyzer.smoothingTimeConstant = ANALYSER_SMOOTHING;
      analyzerRef.current = analyzer;

      const source = audioContext.createMediaStreamSource(stream);
      // One channel for both ears, the analyser here and the worklet below: the
      // mean of the two sides, or the louder one where the mean would halve the
      // sound or cancel it (PLAN 14g-1a, lib/earSides.ts).
      const sides = connectSides(audioContext, source);
      sides.output.connect(analyzer);
      sidesRef.current = sides;

      const binCount = analyzer.frequencyBinCount; // 512
      const frequencyData = new Uint8Array(binCount);
      const timeDomainData = new Uint8Array(binCount);
      const floatData = new Float32Array(binCount);

      // ── Room calibration ────────────────────────────────────────
      // The room tracker fits the analyser's dB window to the space; the
      // per-feature ranges then map each band onto its own learned floor and
      // ceiling, so a band that is quiet in this room still drives the visuals
      // across their full travel. Both are inside `SoundLevels`, one per audio
      // context, so a restart (a new stream, the recalibrate button) starts
      // them fresh.
      const levels = new SoundLevels(audioContext.sampleRate, binCount);
      let lastFrame = performance.now() / 1000;
      // One analyser of named sources per audio context: it learns this
      // stream's ranges and thresholds, so a restart (a new stream, the
      // recalibrate button) starts it fresh along with the room tracker.
      const features = new AudioFeatures();

      const ear = new EarClock();
      earRef.current = ear;
      /*
        The onsets on the audio clock (PLAN 54i-3, lib/earWorklet.ts): a
        worklet beside the analyser hears every sample and finds the hits
        every 5 ms, stamped with when they were heard, where the frame-read
        ear stamped them with whichever frame came next (up to 17 ms late at
        60 frames a second, 33 at 30, and a 30 ms hat between two 30 fps reads
        never heard). While it is hearing, each read below takes its latest
        reading instead of reading the analyser's spectrum itself; until it
        starts, wherever worklets are missing, and whenever it falls silent
        for a quarter second, the ear reads on frames exactly as before.
        `?earframes` keeps it off: the control `npm run onsettime` compares.
      */
      if (!new URLSearchParams(window.location.search).has('earframes')) {
        void EarWorklet.start(audioContext, sides.output, handSounds, () => paramsRef.current.hearsRoom).then((w) => {
          if (earRef.current === ear) {
            workletRef.current = w;
            if (w) for (const make of portMakersRef.current) { const port = make(heardClockOf(audioContext)); if (port) w.lend(port); }
          } else w?.stop();
        });
      }
      // Kick onsets this ear reported, for `npm run clicks` beside what it swallowed.
      let kicksHeard = 0, lastKickAt: number | null = null;
      // `npm run onsettime`: every kick and hat onset's time, and which ear heard it (?debug only).
      const debugEar = new URLSearchParams(window.location.search).has('debug');
      const onsetTimes = { kick: [] as number[], hats: [] as number[], clocked: 0, frames: 0 };
      const onsetLog = debugEar ? (r: { onsets: Record<string, { hit: boolean; at: number | null }> }, clocked: boolean) => {
        if (clocked) onsetTimes.clocked++; else onsetTimes.frames++;
        for (const k of ['kick', 'hats'] as const) {
          const o = r.onsets[k];
          if (o.hit && o.at !== null) { onsetTimes[k].push(o.at); if (onsetTimes[k].length > 4096) onsetTimes[k].shift(); }
        }
      } : null;
      const update = (frameTs?: number) => {
        const analyser = analyzerRef.current;
        if (!analyser) return;

        const { sensitivity: sens, bassBoost: bBoost, autoCalibrate: autoCal, hearsRoom: room } = paramsRef.current;
        const nowSec = performance.now() / 1000;
        const dt = Math.max(0, Math.min(0.25, nowSec - lastFrame));
        lastFrame = nowSec;
        sides.listen(dt);

        // ── Fit the analyser's window to the room ─────────────────
        // Do this before reading the byte data so the spectrum this frame is
        // already scaled to the space the app is listening in.
        // The float spectrum is read every frame now, not only when calibrating:
        // the named sources are read from it rather than from the byte data
        // below, because the byte data is scaled into the room tracker's
        // window, which moves as the room is learned, and a band's level (and
        // so its flux) would move with it. Decibels are the same whatever the
        // window. Reading both in one frame smooths once: the node applies its
        // time constant once per render quantum however many reads there are.
        analyser.getFloatFrequencyData(floatData);
        analyser.getByteTimeDomainData(timeDomainData);
        // The worklet's reading while it hears (its hits already stamped on
        // this clock, and the hand's taken out); the analyser's otherwise.
        const worklet = workletRef.current;
        const clocked = worklet && audioContext.state === 'running' && worklet.live(nowSec) ? worklet.readings.takeOrHold() : null;
        const reading = clocked ?? features.update(
          { bins: floatData, timeDomainData, scale: 'db', sampleRate: audioContext.sampleRate, fftSize: analyser.fftSize },
          nowSec,
          room && handSounds.covers(nowSec),
        );
        // A stage between songs is not silent (`bandStopped.ts`); the worklet's readings say so themselves.
        if (!clocked) reading.live = room;
        if (onsetLog) onsetLog(reading, clocked !== null);
        if (reading.onsets.kick.hit) { kicksHeard++; lastKickAt = nowSec; }
        const win = levels.calibrate(floatData, dt, autoCal);
        if (autoCal) {
          analyser.minDecibels = win.minDb;
          analyser.maxDecibels = win.maxDb;
        } else if (analyser.minDecibels !== -100 || analyser.maxDecibels !== -30) {
          analyser.minDecibels = -100;
          analyser.maxDecibels = -30;
        }

        analyser.getByteFrequencyData(frequencyData);
        const raw = levels.levels(frequencyData, timeDomainData, dt, { sensitivity: sens, bassBoost: bBoost, autoCalibrate: autoCal });
        const calibration: RoomCalibration | null = raw.calibration;

        // ── Exponential smoothing (per-feature) ──────────────────
        // Smoothed against the last reading, not the last one React was
        // shown: the smoothing is per reading, and the plate hears every one.
        const next: AudioData = {
          frequencyData,
          timeDomainData,
          ...smoothLevels(liveRef.current, raw),
          calibration,
          features: reading,
          frameTs,
        };
        liveRef.current = next;
        // A listener runs inside the ear's frame; one that throws must not
        // take the frame loop down with it (it would stop re-arming).
        for (const fn of listenersRef.current) {
          try { fn(next); } catch (err) { console.error('ChromaGlass: a listener to the ear threw', err); }
        }
        /*
          On a schedule, not "a tenth of a second since the last": readings
          come on frames, so the last would publish on the first frame past
          100 ms, which at 30 frames a second is the fourth (three are 99.99
          ms) and seven and a half a second, and a slow Mac draws about that.
          Stepping the mark by EAR_VIEW_MS keeps ten a second at any frame
          rate of ten or more; it never falls more than one step behind now,
          so a stall does not buy a burst after it.
        */
        const now = performance.now();
        const due = publishedAtRef.current;
        if (now - due >= EAR_VIEW_MS) {
          publishedAtRef.current = Number.isFinite(due) ? Math.max(due + EAR_VIEW_MS, now - EAR_VIEW_MS) : now;
          publishedRef.current++;
          earView.publish(next);
          // Read again each time, not once at the start: a device whose rate is
          // changed under the show keeps its track and changes its settings.
          publishInputFacts(inputFacts(stream, sides.clip.clipping, sides.hum.hz));
        }
        if (deafRef.current && audioContext.state === 'running') { deafRef.current = false; setDeaf(false); }
      };

      /*
        The three ways in (lib/earClock.ts). The frame loop is the one that ran
        alone before; the other two only read while it has stopped.
      */
      /*
        One reading a frame, taken by whichever of the ear's own frame and
        the plate's (earClock's plateFrame) comes first in it; the other is
        the same timestamp and passes. The first call has no frame, and
        reads.
      */
      let lastFrameTs: number | undefined;
      const readOnFrame = (ts?: number) => {
        if (earRef.current !== ear) return;
        if (ts !== undefined && ts === lastFrameTs) return;
        lastFrameTs = ts;
        if (ear.offer('frame', performance.now())) update(ts);
      };
      const frame = (ts?: number) => {
        if (earRef.current !== ear) return;
        readOnFrame(ts);
        animationFrameRef.current = requestAnimationFrame(frame);
      };
      onPlateFrame(readOnFrame);
      onWallAsk((now) => { if (earRef.current === ear && ear.offer('ask', now, document.hidden)) update(); });
      try {
        const url = URL.createObjectURL(new Blob([TICK_WORKER], { type: 'text/javascript' }));
        const ticker = new Worker(url);
        URL.revokeObjectURL(url);
        ticker.onmessage = () => {
          if (earRef.current !== ear) return;
          const now = performance.now();
          // Drive due show intervals on the worker's unthrottled tick as well
          // (PLAN.md 14a-timers): Chrome holds a covered show window's own
          // setInterval to about one a second, which would step a 4 s look
          // fade four times instead of gliding.
          pumpShowIntervals(now);
          if (ear.offer('tick', now, document.hidden)) update();
        };
        ticker.postMessage(TICK_MS);
        tickerRef.current = ticker;
      } catch { /* no workers: the frames and the wall's asks still read */ }
      // `npm run ears` stops the tick for its control (the ear as it was)
      // and reaches the context to suspend it. Only under ?debug.
      if (new URLSearchParams(window.location.search).has('debug')) {
        const w = window as unknown as { __earTick?: (on: boolean) => void; __earContext?: AudioContext };
        w.__earTick = (on) => tickerRef.current?.postMessage(on ? TICK_MS : 0);
        w.__earContext = audioContext;
        // `npm run clicks`: the gestures marked, the kicks this ear swallowed in their moments and the ones it heard.
        (window as unknown as { __hands?: () => unknown }).__hands = () => ({
          marks: handSounds.count, swallowed: features.swallowed.kick + (workletRef.current?.readings.swallowed.kick ?? 0), kicks: kicksHeard, lastKickAt, hearsRoom: paramsRef.current.hearsRoom,
        });
        (window as unknown as { __onsets?: () => unknown }).__onsets = () => ({
          kick: onsetTimes.kick.slice(), hats: onsetTimes.hats.slice(), clocked: onsetTimes.clocked, frames: onsetTimes.frames,
          worklet: !!workletRef.current, hops: workletRef.current?.readings.hops ?? 0,
        });
      }

      /*
        A context that is not running hears nothing, and the analyser hands
        back the same silence every read, which looks like a quiet room rather
        than a fault. Chrome starts one suspended on a page nobody has touched
        (a remembered microphone at load), iOS interrupts one for a phone call.
        Ask for it back when it stops, and again on the next touch, which is
        the gesture Chrome's autoplay rule waits for (a mouse's press, a finger's
        lift).
      */
      const revive = () => { if (audioContext.state !== 'running' && audioContext.state !== 'closed') void audioContext.resume().catch(() => {}); };
      // A finger's pointerdown does not count as a gesture for this (the spec
      // grants it on the finger's lift), a mouse's does: listen for all of them.
      const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;
      audioContext.addEventListener('statechange', revive);
      for (const g of GESTURES) window.addEventListener(g, revive, true);
      unlistenRef.current = () => {
        audioContext.removeEventListener('statechange', revive);
        for (const g of GESTURES) window.removeEventListener(g, revive, true);
      };
      revive();

      /*
        The watchdog, on a clock of its own. Not on the worker's tick: while
        the tick runs it reads whenever nothing else does, so the ear it was
        watching could never be stale, and if the tick died the watchdog died
        with it (check-skeptic found both). A page timer is held to about one
        a second while the window is hidden, which is often enough to say
        "not hearing" and is only read on a desk someone is looking at.
      */
      let staleRun = 0;
      const watch = window.setInterval(() => {
        if (earRef.current !== ear) return;
        // Stale twice running, so a visible window coming out of one long task
        // does not flash "not hearing" for the frame before it reads again.
        staleRun = ear.stale(performance.now()) ? staleRun + 1 : 0;
        const deafNow = audioContext.state !== 'running' || staleRun >= 2;
        if (deafNow !== deafRef.current) { deafRef.current = deafNow; setDeaf(deafNow); }
      }, 250);
      const unlisten = unlistenRef.current;
      unlistenRef.current = () => { unlisten?.(); window.clearInterval(watch); };

      frame();
    } catch (error) {
      console.error('Error accessing audio source:', error);
    }
  }, [stream, calibrateNonce, sharedContext]);

  useEffect(() => {
    if (isActive) {
      startAudio();
    } else {
      stopAudio();
    }
    return () => { stopAudio(); };
  }, [isActive, startAudio, stopAudio]);

  const debug = useCallback(() => {
    const ear = earRef.current;
    const ctx = audioContextRef.current;
    if (!ear || !ctx) return null;
    // The clock beside the state: "running" means the context asked for an
    // output stream, and currentTime says whether the device answered
    // (lib/systemTap.ts, the desktop check's system-audio line).
    return { reads: { ...ear.reads }, recent: ear.recent.slice(), state: ctx.state, currentTime: ctx.currentTime, sampleRate: ctx.sampleRate, deaf: deafRef.current, published: publishedRef.current };
  }, []);

  const onReading = useCallback((fn: (a: AudioData) => void) => {
    const set = listenersRef.current;
    set.add(fn);
    return () => { set.delete(fn); };
  }, []);

  // Every reading or the view's ten a second, and the stop with either (`earNews`, useEarView.ts).
  const news = useCallback((fn: () => void, every?: boolean) => earNews(earView.view, onReading, fn, every), [earView, onReading]);

  const earPorts = useCallback((make: EarPortMaker) => {
    portMakersRef.current.add(make);
    const w = workletRef.current;
    const port = w ? make(heardClockOf(audioContextRef.current)) : null;
    if (w && port) w.lend(port);
    return () => {
      portMakersRef.current.delete(make);
      // The worklet holds one lent port: taken back, and lent again to whoever else asked (one plate does today).
      const cur = workletRef.current;
      if (!cur) return;
      cur.lend(null);
      for (const m of portMakersRef.current) { const p = m(heardClockOf(audioContextRef.current)); if (p) cur.lend(p); }
    };
  }, []);

  return { view: earView.view, live: liveRef, onReading, news, earPorts, deaf: deaf && isActive, debug };
}
