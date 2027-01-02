/**
 * The phone app's TV-ear page (`/?tvear=1`).
 *
 * Opened from More → "Listen for a TV" inside the phone apps (or whenever
 * `window.__tvNear` is installed for checks). Loads no engine and no plate:
 * `main.tsx` routes `?tvear` here before the show's gate, like `TvLink.tsx`.
 *
 * The phone is the TV's ear first: in the iPhone and Android apps the native
 * `TvNear` plugin owns the microphone, runs the ear, and sends eight numbers
 * thirty times a second over UDP plus the `still` heartbeat so listening carries
 * on with the screen off. Never a sample of the sound leaves the phone. When a
 * check seam (`window.__tvNear`) exposes no native listener, it falls back to
 * `lib/tvEarListen.ts`. The room's profile (`lib/tvRoomCalib.ts`) is worked out
 * here and kept here, but applied by whichever ear is listening: the page gives
 * it to the app's own listener with Listen, takes it away for the ten seconds of
 * a calibration run and builds the run from that listener's unshaped readings.
 * It may also pick the look and change the TV's three
 * settings (`songs`, `facts`, `lamp`). It never touches the liquid and shows no
 * prices, store links, or account controls.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mic, MicOff, Tv } from 'lucide-react';
import { LIT } from '../ui';
import { goPlay } from '../../lib/appLink';
import {
  TV_NEAR_LAMP_MAX,
  TV_NEAR_LAMP_MIN,
  TV_NEAR_LAMP_STEP,
  TV_NEAR_MESSAGES,
  TvNearClient,
  getTvNearPlatform,
  getTvNearPlugin,
  type TvNearFacts,
  type TvNearFound,
  type TvNearNotice,
  type TvNearSnapshot,
} from '../../lib/tvNear';
import {
  TvEarListenError,
  startTvEarListening,
  type TvEarListenErrorCode,
  type TvEarListener,
} from '../../lib/tvEarListen';
import type { TvEarReading } from '../../lib/tvEar.mjs';
import { NIGHT_MAX, nightReadout } from '../../lib/nightLamp';
import {
  TV_CALIB_DURATION_MS,
  TV_CALIB_QUIET_RATIO,
  clearRoomCalibration,
  computeRoomCalibration,
  loadRoomCalibration,
  saveRoomCalibration,
  type RoomCalibrationProfile,
  type RoomCalibrationSample,
} from '../../lib/tvRoomCalib';

const FACTS_OPTIONS: { value: TvNearFacts; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 1, label: 'As a song starts' },
  { value: 2, label: 'Always' },
];

const EMPTY_LEVEL: TvEarReading = { level: 0, bass: 0, mid: 0, treble: 0, hit: 0 };

function messageForNotice(notice: TvNearNotice): string {
  switch (notice) {
    case 'replaced': return TV_NEAR_MESSAGES.replaced;
    case 'version': return TV_NEAR_MESSAGES.version;
    case 'gone': return TV_NEAR_MESSAGES.gone;
    case null: return '';
  }
}

type TvEarUiError = TvEarListenErrorCode | 'interrupted' | 'not-foreground';

function messageForMicError(code: TvEarUiError): string {
  switch (code) {
    case 'mic-refused': return TV_NEAR_MESSAGES.micRefused;
    case 'no-mic': return TV_NEAR_MESSAGES.noMic;
    case 'mic-busy': return TV_NEAR_MESSAGES.micBusy;
    case 'audio-blocked': return TV_NEAR_MESSAGES.audioBlocked;
    case 'interrupted': return TV_NEAR_MESSAGES.interrupted;
    case 'not-foreground': return TV_NEAR_MESSAGES.notForeground;
    case 'not-https': return TV_NEAR_MESSAGES.notHttps;
  }
}

function parseNativeListenError(err: unknown): TvEarUiError {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('mic-refused')) return 'mic-refused';
  if (msg.includes('no-mic')) return 'no-mic';
  if (msg.includes('not-foreground')) return 'not-foreground';
  if (msg.includes('audio-blocked')) return 'audio-blocked';
  return 'mic-busy';
}

export default function PhoneTvEar(): React.ReactElement {
  const clientRef = useRef<TvNearClient | null>(null);
  const listenerRef = useRef<TvEarListener | null>(null);
  const listeningRef = useRef(false);
  // Numbers each Listen start so a slow microphone answer from an earlier
  // Listen-Stop-Listen sequence stops itself instead of staying open.
  const genRef = useRef(0);
  const [pluginMissing, setPluginMissing] = useState(false);
  const [snap, setSnap] = useState<TvNearSnapshot>({
    phase: 'idle',
    tvs: [],
    linkedTv: null,
    lastTv: null,
    lastGood: null,
    shown: null,
    notice: null,
    noneAfterWait: false,
  });
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<TvEarUiError | null>(null);
  const [meter, setMeter] = useState<TvEarReading>(EMPTY_LEVEL);
  const platform = getTvNearPlatform();
  const [calib, setCalib] = useState<RoomCalibrationProfile | null>(() => loadRoomCalibration());
  const [calibSynced, setCalibSynced] = useState(false);
  const [calibState, setCalibState] = useState<{ active: boolean; phase: 'quiet' | 'sweep'; progress: number; remainingSec: number }>({
    active: false,
    phase: 'quiet',
    progress: 0,
    remainingSec: TV_CALIB_DURATION_MS / 1000,
  });
  // A run that gathered nothing saves nothing, and says so until the next run
  // or Reset (see `handleStartCalibration`).
  const [calibEmpty, setCalibEmpty] = useState(false);
  const calibRef = useRef<RoomCalibrationProfile | null>(calib);
  calibRef.current = calib;
  const calibRunRef = useRef<{
    active: boolean;
    startedAt: number;
    timer: ReturnType<typeof setInterval> | null;
    quiet: RoomCalibrationSample[];
    music: RoomCalibrationSample[];
  }>({ active: false, startedAt: 0, timer: null, quiet: [], music: [] });

  const cancelCalibration = useCallback(() => {
    const run = calibRunRef.current;
    if (run.timer) {
      clearInterval(run.timer);
      run.timer = null;
    }
    run.active = false;
    run.quiet = [];
    run.music = [];
    setCalibState({ active: false, phase: 'quiet', progress: 0, remainingSec: TV_CALIB_DURATION_MS / 1000 });
  }, []);

  // One reading of the room, before any profile shaped it, into the run that is
  // on: the first part of the ten seconds is the quiet room, the rest the music.
  // Both ears end here, the page's own through `onRawMeasure` and the app's
  // listener through the `raw` of each level it tells.
  const addCalibSample = useCallback((raw: RoomCalibrationSample) => {
    const run = calibRunRef.current;
    if (!run.active) return;
    const progress = Math.min(1, (Date.now() - run.startedAt) / TV_CALIB_DURATION_MS);
    const sample = { level: raw.level, bass: raw.bass, mid: raw.mid, treble: raw.treble };
    if (progress < TV_CALIB_QUIET_RATIO) run.quiet.push(sample);
    else run.music.push(sample);
  }, []);

  const stopListening = useCallback(() => {
    cancelCalibration();
    listeningRef.current = false;
    const active = listenerRef.current;
    listenerRef.current = null;
    active?.stop();
    const client = clientRef.current;
    if (client?.hasNativeListening()) {
      void client.stopNativeListening();
    } else {
      void client?.setAwake(false);
    }
    setListening(false);
    setMeter(EMPTY_LEVEL);
  }, [cancelCalibration]);

  useEffect(() => {
    const plugin = getTvNearPlugin();
    if (!plugin) {
      setPluginMissing(true);
      return;
    }
    const client = new TvNearClient(plugin);
    clientRef.current = client;
    const unsub = client.subscribe((next) => {
      setSnap(next);
      if (next.phase !== 'linked' && listeningRef.current) {
        cancelCalibration();
        listeningRef.current = false;
        const active = listenerRef.current;
        listenerRef.current = null;
        active?.stop();
        setListening(false);
        setMeter(EMPTY_LEVEL);
      }
    });
    const unsubLevel = client.subscribeLevel((reading) => {
      if (!listeningRef.current) return;
      setMeter(reading);
      // The app's own listener is the only ear that hears in the apps, so a
      // calibration run there is made of what it tells, ten times a second
      // (about thirty-five readings of the quiet room and sixty-five of the
      // music; the profile is made of medians, which that is plenty for). Only
      // the unshaped reading counts: the four numbers beside it have been
      // through the profile whenever one was still on its way out.
      if (reading.raw) addCalibSample(reading.raw);
    });
    const unsubListening = client.subscribeListening((ev) => {
      if (ev.active) {
        listeningRef.current = true;
        setListening(true);
        return;
      }
      // A run cannot outlive the ear it is made from: one that a phone call
      // cut short would otherwise end on its timer and save a profile made of
      // the part it heard.
      cancelCalibration();
      if (listeningRef.current) {
        listeningRef.current = false;
        setListening(false);
        setMeter(EMPTY_LEVEL);
      }
      if (ev.reason === 'interrupted') {
        setMicError('interrupted');
      }
    });
    // When returning from a locked screen or another app, ask the native
    // plugin directly in case an interruption happened while the web view slept.
    const onVisibility = () => {
      if (document.visibilityState !== 'visible' || !client.hasNativeListening()) return;
      void client.getNativeListeningState().then((state) => {
        if (!state || clientRef.current !== client) return;
        if (state.active) {
          listeningRef.current = true;
          setListening(true);
        } else {
          cancelCalibration();
          if (listeningRef.current) {
            listeningRef.current = false;
            setListening(false);
            setMeter(EMPTY_LEVEL);
          }
          if (state.reason === 'interrupted') {
            setMicError('interrupted');
          }
        }
      });
    };
    document.addEventListener('visibilitychange', onVisibility);
    void client.startFinding();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelCalibration();
      listeningRef.current = false;
      listenerRef.current?.stop();
      listenerRef.current = null;
      unsubLevel();
      unsubListening();
      unsub();
      clientRef.current = null;
      void client.dispose();
    };
  }, [cancelCalibration, addCalibSample]);

  // The app's own listener sends measures to the TV by itself, so the profile
  // has to be with it, not here: whenever it listens, it holds the saved profile,
  // or none while a calibration run is on (a run made of readings the last
  // profile had gated would measure that profile, not the room). This one place
  // covers a run's start, its end, Cancel, Reset and a new profile. The page's
  // own ear asks for the same thing each measure (`getCalibration` below).
  useEffect(() => {
    if (!listening) return;
    clientRef.current?.setNativeCalibration(calibState.active ? null : calib);
  }, [listening, calib, calibState.active]);

  const startListening = useCallback(() => {
    const client = clientRef.current;
    if (!client || snap.phase !== 'linked' || listeningRef.current) return;
    setMicError(null);
    listeningRef.current = true;
    // Remember which Listen tap started this request so a late answer cannot
    // overwrite or stop a newer listener handle.
    const gen = ++genRef.current;
    setListening(true);

    if (client.hasNativeListening()) {
      // The profile goes with the call, so the first measure the TV is sent is
      // already shaped; none when Calibrate is what started the listener.
      void client.startNativeListening(snap.linkedTv?.name, calibRunRef.current.active ? null : calibRef.current)
        .then(() => {
          // There is one native listener: a stale resolution must stop it only
          // when nobody is listening (or the link is gone), never over a newer tap.
          if (!listeningRef.current || clientRef.current?.snapshot().phase !== 'linked') {
            void client.stopNativeListening();
          }
        })
        .catch((err: unknown) => {
          if (gen !== genRef.current || !listeningRef.current) return;
          stopListening();
          setMicError(parseNativeListenError(err));
        });
      return;
    }

    // Web check seam fallback: call startTvEarListening synchronously from the tap.
    // A web view's microphone ends when the screen sleeps, so keep the screen awake here.
    void client.setAwake(true);
    let lastDraw = 0;
    void startTvEarListening({
      send: (eightBytes) => {
        clientRef.current?.sendMeasure(eightBytes);
      },
      onRawMeasure: addCalibSample,
      getCalibration: () => (calibRunRef.current.active ? null : calibRef.current),
      onMeasure: (reading) => {
        const now = performance.now();
        if (now - lastDraw >= 30) {
          lastDraw = now;
          setMeter(reading);
        }
      },
      onStateError: (code) => {
        if (!listeningRef.current) return;
        stopListening();
        setMicError(code);
      },
    })
      .then((handle) => {
        if (gen !== genRef.current || !listeningRef.current || clientRef.current?.snapshot().phase !== 'linked') {
          handle.stop();
          return;
        }
        listenerRef.current = handle;
      })
      .catch((err: unknown) => {
        if (gen !== genRef.current || !listeningRef.current) return;
        stopListening();
        const code = err instanceof TvEarListenError ? err.code : 'mic-busy';
        setMicError(code);
      });
  }, [snap.phase, snap.linkedTv?.name, stopListening, addCalibSample]);

  const handleToggleListen = () => {
    const client = clientRef.current;
    if (!client || snap.phase !== 'linked') return;
    if (listeningRef.current) {
      stopListening();
      return;
    }
    startListening();
  };

  const calibSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCalibSyncFlag = useCallback(() => {
    if (calibSyncTimerRef.current) {
      clearTimeout(calibSyncTimerRef.current);
      calibSyncTimerRef.current = null;
    }
    setCalibSynced(false);
  }, []);

  useEffect(() => () => {
    if (calibSyncTimerRef.current) {
      clearTimeout(calibSyncTimerRef.current);
      calibSyncTimerRef.current = null;
    }
  }, []);

  const handleSyncCalibration = () => {
    if (!calib || snap.phase !== 'linked') return;
    clientRef.current?.sendCalibration(calib);
    if (calibSyncTimerRef.current) clearTimeout(calibSyncTimerRef.current);
    setCalibSynced(true);
    calibSyncTimerRef.current = setTimeout(() => {
      calibSyncTimerRef.current = null;
      setCalibSynced(false);
    }, 2200);
  };

  const handleStartCalibration = () => {
    if (snap.phase !== 'linked') return;
    clearCalibSyncFlag();
    setCalibEmpty(false);
    cancelCalibration();
    const run = calibRunRef.current;
    run.active = true;
    run.startedAt = Date.now();
    run.quiet = [];
    run.music = [];
    setCalibState({ active: true, phase: 'quiet', progress: 0, remainingSec: TV_CALIB_DURATION_MS / 1000 });
    // The run is on before the listener is started, so a listener that
    // Calibrate itself starts is given no profile from its first measure.
    if (!listeningRef.current) startListening();
    run.timer = setInterval(() => {
      if (!run.active) return;
      const elapsed = Date.now() - run.startedAt;
      const progress = Math.min(1, elapsed / TV_CALIB_DURATION_MS);
      if (progress >= 1) {
        const quiet = run.quiet;
        const music = run.music;
        cancelCalibration();
        // A run that heard nothing of the quiet room, or nothing of the music,
        // has measured nothing, and `computeRoomCalibration` answers it with a
        // floor of 2% and a neutral EQ all the same. Saved, that replaced a
        // good profile with an empty one (the second review of the screen-off
        // listener: in the apps the page's own ear gathered no readings at
        // all). So nothing is saved, the profile from before stays, and the
        // page says why.
        if (quiet.length === 0 || music.length === 0) {
          setCalibEmpty(true);
          return;
        }
        const result = computeRoomCalibration(quiet, music);
        saveRoomCalibration(result);
        setCalib(result);
        return;
      }
      setCalibState({
        active: true,
        phase: progress < TV_CALIB_QUIET_RATIO ? 'quiet' : 'sweep',
        progress,
        remainingSec: Math.max(0, (TV_CALIB_DURATION_MS - elapsed) / 1000),
      });
    }, 100);
  };

  const handleResetCalibration = () => {
    clearCalibSyncFlag();
    setCalibEmpty(false);
    cancelCalibration();
    clearRoomCalibration();
    setCalib(null);
  };

  const handleLinkTv = (tv: TvNearFound) => {
    clearCalibSyncFlag();
    stopListening();
    setMicError(null);
    void clientRef.current?.link(tv);
  };

  const handleTakeBack = () => {
    clearCalibSyncFlag();
    stopListening();
    setMicError(null);
    void clientRef.current?.takeBack();
  };

  const handleUnlink = () => {
    clearCalibSyncFlag();
    stopListening();
    setMicError(null);
    void clientRef.current?.unlink();
  };

  const noticeText = micError ? messageForMicError(micError) : messageForNotice(snap.notice);
  const shown = snap.shown;
  const linked = snap.phase === 'linked' && shown !== null;
  const connecting = snap.phase === 'hello';

  return (
    <div
      data-cg-tvear=""
      className="min-h-[100dvh] w-full bg-neutral-950 text-neutral-100 px-4 py-5 flex justify-center"
      style={{
        paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="w-full max-w-md flex flex-col gap-5">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (linked || connecting) handleUnlink();
              else goPlay();
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 bg-neutral-900 px-3.5 text-sm text-neutral-200 active:bg-neutral-800"
          >
            <ArrowLeft size={16} />
            <span>{linked || connecting ? 'TVs' : 'Back'}</span>
          </button>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-300">
            <Tv size={16} />
            <span>TV Ear</span>
          </span>
          <div className="w-[72px]" aria-hidden="true" />
        </header>

        {pluginMissing && (
          <p
            data-testid="tv-ear-message"
            role="alert"
            className="rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm leading-relaxed text-amber-100"
          >
            Open ChromaGlass in the phone app to listen for a TV on this Wi-Fi.
          </p>
        )}

        {!pluginMissing && noticeText && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 flex flex-col gap-3"
          >
            <p data-testid="tv-ear-message" className="text-sm leading-relaxed text-amber-100">
              {noticeText}
            </p>
            {snap.notice === 'replaced' && snap.lastTv && !micError && (
              <button
                type="button"
                data-testid="tv-ear-again"
                onClick={handleTakeBack}
                className="min-h-11 w-full rounded-lg bg-neutral-100 px-4 text-sm font-medium text-neutral-950 active:scale-[0.99]"
              >
                Take it back
              </button>
            )}
          </div>
        )}

        {!pluginMissing && snap.phase === 'idle' && (
          <section className="flex flex-col gap-3">
            <h1 className="text-xl font-medium tracking-tight">Listen for a TV</h1>
            <p className="text-sm text-neutral-400">
              Tap your ChromaGlass TV on this Wi-Fi to send it the beat.
            </p>
            {snap.tvs.length > 0 ? (
              <div className="flex flex-col gap-2">
                {snap.tvs.map((tv) => (
                  <button
                    key={tv.id}
                    type="button"
                    data-testid="tv-ear-tv"
                    onClick={() => handleLinkTv(tv)}
                    className="flex min-h-14 w-full items-center justify-between rounded-xl border border-white/15 bg-neutral-900 px-4 text-left text-base font-medium text-neutral-100 active:bg-neutral-800"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Tv size={18} className="shrink-0 text-neutral-400" />
                      <span className="truncate">{tv.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : snap.noneAfterWait ? (
              <p
                data-testid="tv-ear-none"
                className="rounded-xl border border-white/10 bg-neutral-900/70 px-4 py-4 text-sm leading-relaxed text-neutral-300"
              >
                {TV_NEAR_MESSAGES.none}
              </p>
            ) : (
              <p className="rounded-xl border border-white/10 bg-neutral-900/60 px-4 py-4 text-sm text-neutral-400">
                Looking for ChromaGlass TVs on this Wi-Fi…
              </p>
            )}
          </section>
        )}

        {!pluginMissing && connecting && snap.linkedTv && (
          <section className="rounded-2xl border border-white/10 bg-neutral-900/70 px-4 py-6 text-center">
            <h1 data-testid="tv-ear-name" className="text-xl font-medium text-neutral-100">
              {snap.linkedTv.name}
            </h1>
            <p className="mt-2 text-sm text-neutral-400">Connecting…</p>
          </section>
        )}

        {!pluginMissing && linked && snap.linkedTv && shown && (
          <>
            <section className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-neutral-900/80 p-4">
              <div className="flex items-center justify-between gap-2">
                <h1 data-testid="tv-ear-name" className="truncate text-xl font-medium text-neutral-100">
                  {snap.linkedTv.name}
                </h1>
              </div>

              <div className="flex items-stretch gap-3">
                <button
                  type="button"
                  data-testid="tv-ear-listen"
                  aria-pressed={listening}
                  onClick={handleToggleListen}
                  className={`flex min-h-16 flex-1 items-center justify-center gap-2.5 rounded-xl border px-5 text-lg font-semibold transition-colors active:scale-[0.99] ${
                    listening
                      ? LIT
                      : 'border-border bg-elevated text-text-2 active:bg-active'
                  }`}
                >
                  {listening ? <MicOff size={22} /> : <Mic size={22} />}
                  <span>{listening ? 'Stop' : 'Listen'}</span>
                </button>

                <div
                  data-testid="tv-ear-level"
                  aria-label="Sound level"
                  aria-valuenow={Math.round(meter.level * 100)}
                  className="flex w-28 shrink-0 flex-col justify-center gap-1.5 rounded-xl border border-white/10 bg-neutral-950 px-3 py-2"
                >
                  <LevelBar label="L" value={meter.level} active={listening} hit={meter.hit > 0.12} />
                  <LevelBar label="B" value={meter.bass} active={listening} />
                  <LevelBar label="M" value={meter.mid} active={listening} />
                  <LevelBar label="T" value={meter.treble} active={listening} />
                </div>
              </div>

              <p className="text-xs leading-relaxed text-neutral-400">
                {TV_NEAR_MESSAGES.privacy}
              </p>
              {listening && (
                <p className="text-xs font-medium text-amber-200/90">
                  {!clientRef.current?.hasNativeListening()
                    ? TV_NEAR_MESSAGES.keepOpen
                    : platform === 'android' ? TV_NEAR_MESSAGES.screenOffAndroid : TV_NEAR_MESSAGES.screenOffIos}
                </p>
              )}

              <div className="mt-1 flex flex-col gap-2 rounded-xl border border-white/10 bg-neutral-950/70 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-neutral-200">Room calibration (10s)</div>
                    <div data-testid="tv-ear-calib-summary" className="truncate text-[11px] text-neutral-400">
                      {calib ? calib.summary : 'Measures noise floor + speaker bass/treble'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {!calibState.active ? (
                      <button
                        type="button"
                        data-testid="tv-ear-calibrate"
                        onClick={handleStartCalibration}
                        className="min-h-9 rounded-lg border border-white/15 bg-neutral-900 px-2.5 text-xs font-medium text-neutral-100 active:bg-neutral-800"
                      >
                        {calib ? 'Recalibrate' : 'Calibrate'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="tv-ear-calib-cancel"
                        onClick={cancelCalibration}
                        className="min-h-9 rounded-lg border border-amber-300/40 bg-amber-300/10 px-2.5 text-xs font-medium text-amber-100"
                      >
                        Cancel
                      </button>
                    )}
                    {calib && !calibState.active && (
                      <button
                        type="button"
                        data-testid="tv-ear-calib-sync"
                        onClick={handleSyncCalibration}
                        className="min-h-9 rounded-lg border border-amber-300/35 bg-amber-300/10 px-2.5 text-xs font-medium text-amber-100 active:bg-amber-300/20"
                      >
                        {calibSynced ? 'Synced ✓' : 'Sync to TV'}
                      </button>
                    )}
                    {calib && !calibState.active && (
                      <button
                        type="button"
                        data-testid="tv-ear-calib-reset"
                        onClick={handleResetCalibration}
                        className="min-h-9 rounded-lg border border-white/10 bg-neutral-900 px-2 text-xs text-neutral-400 active:bg-neutral-800"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                {calibEmpty && !calibState.active && (
                  <p data-testid="tv-ear-calib-empty" className="text-[11px] leading-snug text-amber-200/90">
                    {TV_NEAR_MESSAGES.calibHeardNothing}
                  </p>
                )}
                {calibState.active && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px] text-amber-200">
                      <span data-testid="tv-ear-calib-phase">
                        {calibState.phase === 'quiet'
                          ? '1/2 · Keep room quiet…'
                          : '2/2 · Play music at normal volume…'}
                      </span>
                      <span className="font-mono tabular-nums">{calibState.remainingSec.toFixed(1)}s</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-amber-300 transition-[width] duration-100"
                        style={{ width: `${Math.round(calibState.progress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="flex flex-col gap-2.5">
              <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                Looks
              </div>
              <div className="grid grid-cols-2 gap-2">
                {shown.looks.map((lookName, idx) => {
                  const selected = idx === shown.look;
                  return (
                    <button
                      key={`${idx}-${lookName}`}
                      type="button"
                      data-testid="tv-ear-look"
                      aria-pressed={selected}
                      onClick={() => clientRef.current?.setLook(idx)}
                      className={`min-h-12 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors active:scale-[0.98] ${
                        selected
                          ? 'border-neutral-100 bg-neutral-100 text-neutral-950'
                          : 'border-white/12 bg-neutral-900 text-neutral-200 active:bg-neutral-800'
                      }`}
                    >
                      <span className="line-clamp-2">{lookName}</span>
                    </button>
                  );
                })}
              </div>
              {shown.locked && (
                <p
                  data-testid="tv-ear-locked"
                  className="rounded-xl border border-white/10 bg-neutral-900/70 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-300"
                >
                  {TV_NEAR_MESSAGES.locked}
                </p>
              )}
            </section>

            <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-neutral-900/60 p-4">
              {!shown.locked && (
                <button
                  type="button"
                  role="switch"
                  data-testid="tv-ear-songs"
                  aria-checked={Boolean(shown.songs)}
                  onClick={() => clientRef.current?.setSongs(!shown.songs)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 text-left text-sm font-medium text-neutral-100 active:bg-neutral-800"
                >
                  <span>New look each song</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      shown.songs ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {shown.songs ? 'On' : 'Off'}
                  </span>
                </button>
              )}

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                  Song info
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {FACTS_OPTIONS.map((opt) => {
                    const active = shown.facts === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        data-testid={`tv-ear-facts-${opt.value}`}
                        aria-pressed={active}
                        onClick={() => clientRef.current?.setFacts(opt.value)}
                        className={`min-h-11 rounded-lg border px-2 text-xs font-medium leading-tight transition-colors ${
                          active
                            ? 'border-neutral-100 bg-neutral-100 text-neutral-950'
                            : 'border-white/12 bg-neutral-950/60 text-neutral-300 active:bg-neutral-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-2">
                <span className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-neutral-500">
                  <span>Lamp</span>
                  <span className="font-mono tabular-nums text-neutral-200">{shown.lamp}</span>
                </span>
                <input
                  type="range"
                  data-testid="tv-ear-lamp"
                  min={TV_NEAR_LAMP_MIN}
                  max={TV_NEAR_LAMP_MAX}
                  step={TV_NEAR_LAMP_STEP}
                  value={shown.lamp}
                  onChange={(e) => clientRef.current?.setLamp(Number(e.target.value))}
                  className="h-11 w-full accent-neutral-100"
                />
              </label>

              {shown.night !== undefined && (
                <label className="flex flex-col gap-2">
                  <span className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-neutral-500">
                    <span>Night (warm gel)</span>
                    <span className="font-mono tabular-nums text-amber-200">
                      {nightReadout(shown.night)}
                    </span>
                  </span>
                  <input
                    type="range"
                    data-testid="tv-ear-night"
                    min={0}
                    max={NIGHT_MAX}
                    step={0.1}
                    value={shown.night}
                    onChange={(e) => clientRef.current?.setNight(Number(e.target.value))}
                    className="h-11 w-full accent-amber-300"
                  />
                </label>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function LevelBar({
  label,
  value,
  active,
  hit = false,
}: {
  label: string;
  value: number;
  active: boolean;
  hit?: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-3 font-mono text-[10px] text-neutral-500">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
        <div
          className={`h-full rounded-full transition-[width] duration-75 ${
            hit ? 'bg-amber-300' : active ? 'bg-neutral-100' : 'bg-neutral-600'
          }`}
          style={{ width: `${active ? Math.round(clamped * 100) : 0}%` }}
        />
      </div>
    </div>
  );
}
