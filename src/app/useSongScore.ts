import { useCallback, useEffect, useRef, useMemo, type RefObject, type Dispatch, type SetStateAction } from 'react';
import { askLogoReveal } from '../lib/logoReveal';
import { AUTOMATION_EPSILON, hasActiveAutomation, sampleLanesAt, toggleAutomationLane, type AutomationLane } from '../lib/automationLanes';
import { clearShowInterval, showInterval } from '../lib/showClock';
import { SONG_SHOW_TICK_MS, type SongAction, type SongLook, type SongShow, titleRows, showFor, type ActionWhen, type ActionWhat, newId, pourGesture } from '../lib/songShows';
import { setSongCueSink } from './songCue';
import { publishScore, publishScorePosition, publishSongs, setSongsDoor, showBrief, bumpSongMemory } from './songShowNow';
import { showSongTitle } from './songTitle';
import { showSongCaption } from '../lib/songCaption';
import { unhandled } from '../lib/unhandled';
import { clampZoomToScale, plateScaleOf } from '../lib/plateScale.ts';
import { useSongShows } from '../hooks/useSongShows';
import { showSure } from '../lib/followedPlace';
import { PRESETS } from '../presets';
import type { SongScoreProps, SongScoreSequence } from '../components/SongScore';
import { sameSong, songLabel, type SongRef } from '../lib/songRef';
import { songDuration } from '../lib/songScore';
import { useSongSequencerNow } from './useSongSequences';
import type { RemoteScore, RemoteScoreMap } from '../lib/remoteProtocol';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { MidiAction } from '../lib/midi';
import type { VisualizerSettings } from '../types';
import type { MusicIntelResult } from '../hooks/useMusicIntelligence';
import type { useUserPresets } from '../hooks/useUserPresets';

/**
 * A song's show while it plays (`hooks/useSongShows.ts`): its actions done
 * through the same moves a pad or a key makes, and the score the Songs panel
 * draws, with the cues pinned to it.
 */
interface SongScoreDeps {
  wallRef: RefObject<LiquidVisualizerHandle | null>;
  goLookNow: (presetId: string, seconds?: number) => void;
  runActionRef: RefObject<((a: MidiAction) => void) | null>;
  setSettings: Dispatch<SetStateAction<VisualizerSettings>>;
  glideSetting: (key: keyof VisualizerSettings, to: number, seconds: number, atEnd?: Partial<VisualizerSettings> | undefined) => void;
  songShows: SongShow[];
  followSongs: boolean;
  designing: boolean;
  renderHold: boolean;
  musicIntel: MusicIntelResult;
  isActive: boolean;
  currentSong: SongRef | null;
  songShowsRef: RefObject<SongShow[]>;
  setSongShows: (next: SongShow[]) => void;
  activePresetId: string | null;
  pinnedPresetId: string | null;
  userPresets: ReturnType<typeof useUserPresets>;
  tempoLabel: { source: string | null; bpm: number; taps: number; };
}

/**
 * The look playing, as a song's show names one: a saved look, or a built-in
 * (Classic when neither is known). A show made for the song playing (a cue
 * pinned on the score, a song Listen named) takes the look that is up, so
 * that starting it changes nothing on the plate.
 */
export function lookPlaying(activePresetId: string | null, pinnedPresetId: string | null, saved: readonly { id: string; name: string }[]): SongLook {
  const lookId = activePresetId ?? pinnedPresetId ?? 'classic';
  const mine = saved.find(u => u.id === lookId);
  const preset = PRESETS.find(q => q.id === lookId) ?? PRESETS.find(q => q.id === 'classic');
  return mine ? { kind: 'saved', id: mine.id, name: mine.name } : { kind: 'preset', id: preset?.id ?? 'classic', name: preset?.name };
}

/** How many actions the owner's assistant may add to one song's show (PLAN 44f). */
const ASSISTANT_SONG_ACTIONS = 24;

export function useSongScore({
  wallRef, goLookNow, runActionRef, setSettings, glideSetting, songShows, followSongs, designing,
  renderHold, musicIntel, isActive, currentSong, songShowsRef, setSongShows, activePresetId,
  pinnedPresetId, userPresets, tempoLabel,
}: SongScoreDeps) {
  // ── Songs: the runtime ──────────────────────────────────────────
  /** Do one of a song's actions, through the same moves a pad or a key makes. */
  const performSongAction = useCallback((action: SongAction, show: SongShow) => {
    const a = action.what;
    const v = wallRef.current;
    switch (a.do) {
      case 'look': goLookNow(a.look.id, a.fade); break;
      case 'drain': runActionRef.current?.('drain'); break;
      case 'clear': runActionRef.current?.('clear'); break;
      case 'seed': runActionRef.current?.('seed'); break;
      case 'burst': v?.applyGesture({ tool: 'press', x: 0.5, y: 0.5, layer: 0, amount: 1 }); break;
      case 'zoom': {
        setSettings(p => {
          const scale = plateScaleOf(p);
          const mz = clampZoomToScale(scale, a.zoom);
          glideSetting('macroZoom', mz, a.over, { plateScale: scale, macroMode: mz > 1.05 });
          return p;
        });
        break;
      }
      case 'kaleidoscope': setSettings(p => ({ ...p, kaleidoscope: a.folds })); break;
      case 'dyes': v?.stepDyes(); break;
      case 'blackout': glideSetting('dimmer', 0, a.over); break;
      case 'lights-up': glideSetting('dimmer', 1, a.over); break;
      case 'set': glideSetting(a.key, a.value, a.over); break;
      // The corner caption (app/songTitle.ts, 37x-10j); the ink's rows ride along, dormant, since the ink was shelved (37x-10m).
      case 'title': showSongTitle(show.song, { rows: titleRows(show.song), colour: 'contrast' }); break;
      // The show's name in the corner as the song ends. It was poured as ink
      // until the owner shelved the poured words (37x-10m): on a busy look the
      // flow smeared the word before it could be read, as it did the titles.
      case 'signoff': showSongCaption({ artist: '', title: 'ChromaGlass' }); break;
      // The Logo Reveal (PLAN 37x-12, lib/logoReveal.ts): the loaded logo, held the action's beats; with no logo loaded the frame lets it go.
      case 'logo': askLogoReveal(a.beats); break;
      // A drop of this dye, as a pad's Drop lays it (lib/songShows.ts pourGesture).
      case 'pour': v?.applyGesture(pourGesture(a, (x, y) => v.wallToPlate(x, y, 0, true))); break;
      // A show that names something this build cannot do says so, rather
      // than running the stage and appearing to have done it.
      default: unhandled("a song show's action", a);
    }
  }, [glideSetting, goLookNow]);

  const songRuntime = useSongShows({
    shows: songShows,
    // Not while a look is being built: Design is where settings are chosen by hand.
    // Nor while a song is being rendered: the render plays the look on the plate (hooks/useSongRender.ts).
    follow: followSongs && !designing && !renderHold,
    track: musicIntel.state.track,
    positionSec: musicIntel.state.positionSec,
    positionNow: musicIntel.positionNow,
    songMap: musicIntel.state.songMap,
    // A section cue waits while the follower has lost the place (PLAN 28g-7):
    // fired on the guess clock it lands in the wrong part of the song. Time
    // cues and the countdown keep time regardless (lib/songShows.ts dueActions).
    sure: showSure(musicIntel.state.follow, musicIntel.state.songMap),
    isActive,
    kicks: () => wallRef.current?.kicks() ?? 0,
    applyLook: (show, fade) => goLookNow(show.look.id, fade),
    perform: performSongAction,
  });
  const songRuntimeRef = useRef(songRuntime);
  songRuntimeRef.current = songRuntime;

  /*
    The score (PLAN 28h): the song as a timeline, its show's cues on it, and
    the nudge. One set of props for the desk's Score panel and the phone's Play
    sheet, so a cue pinned on either lands in the same song show.

    A cue pinned to a song that has no show yet makes one, named for the look
    that is playing, for the song's next play. It starts at once (Follow
    songs) without fading to that look: the person pinned a burst on a chorus,
    not a look change, and the plate may be a look no saved one matches (a
    slider moved, a fader ridden), which a fade would take back.
  */
  const currentShow = useMemo(() => showFor(songShows, currentSong), [songShows, currentSong]);
  const pinScoreCue = useCallback((when: ActionWhen, what: ActionWhat, idPrefix = 'act') => {
    if (!currentSong) return;
    const action: SongAction = { id: newId(idPrefix), when, what };
    const shows = songShowsRef.current;
    const existing = showFor(shows, currentSong);
    if (existing) { setSongShows(shows.map(s => (s.id === existing.id ? { ...s, actions: [...s.actions, action] } : s))); return; }
    const look = lookPlaying(activePresetId, pinnedPresetId, userPresets.presets);
    const id = newId('song');
    songRuntimeRef.current.keepLook(id);
    setSongShows([...shows, { id, song: currentSong, look, actions: [action] }]);
  }, [currentSong, setSongShows, activePresetId, pinnedPresetId, userPresets.presets]);
  /*
    The owner's assistant's song actions (PLAN 44f, app/songCue.ts) land as a
    pinned cue does. With no song playing there is no show to put it in, and
    the assistant is told so rather than the action being kept for a song
    nobody named. Its actions carry ids of their own (`asst-`), and it adds
    no more than ASSISTANT_SONG_ACTIONS to one song's show: one in a loop must
    not grow the saved shows without end, nor stack a hundred pours on one
    second of the song (the guard paces the adding, not the firing).
  */
  const pinRef = useRef(pinScoreCue);
  pinRef.current = pinScoreCue;
  const songRef = useRef(currentSong);
  songRef.current = currentSong;
  useEffect(() => {
    setSongCueSink((when, what) => {
      if (!songRef.current) return 'no song is playing: the action goes into the show of the song playing now';
      const mine = showFor(songShowsRef.current, songRef.current)?.actions.filter(x => x.id.startsWith('asst-')).length ?? 0;
      if (mine >= ASSISTANT_SONG_ACTIONS) return `the assistant has already added ${ASSISTANT_SONG_ACTIONS} actions to this song's show`;
      pinRef.current(when, what, 'asst');
      return null;
    });
    return () => setSongCueSink(null);
  }, [songShowsRef]);
  const removeScoreCue = useCallback((actionId: string) => {
    setSongShows(songShowsRef.current.map(s => (s.actions.some(a => a.id === actionId) ? { ...s, actions: s.actions.filter(a => a.id !== actionId) } : s)));
  }, [setSongShows]);
  const { nudgePosition, nudgeToSection, resetNudge, forgetSongMap, saveAutomationLanes, positionNow } = musicIntel;

  /*
    The owner's assistant reads the song shows and drives them through the
    Songs panel's own callbacks (app/songShowNow.ts, PLAN 44k-5): Run and
    Stop, a cue taken off the score, the score's nudges. A nudge says why not
    where the score's button would do nothing in silence (no song, or a song
    with no map to find a section in).
  */
  const { showId: runningId, song: runningSong, manual: runningManual } = songRuntime.status;
  const currentShowId = currentShow?.id ?? null;
  useEffect(() => {
    publishSongs({
      follow: followSongs, current: currentShowId, shows: songShows.map(showBrief),
      running: runningId ? { showId: runningId, song: runningSong, manual: runningManual } : null,
    });
  }, [followSongs, currentShowId, songShows, runningId, runningSong, runningManual]);
  const trackRef = useRef(musicIntel.state.track);
  trackRef.current = musicIntel.state.track;
  const mapRef = useRef(musicIntel.state.songMap);
  mapRef.current = musicIntel.state.songMap;
  const currentIdRef = useRef(currentShowId);
  currentIdRef.current = currentShowId;
  const toggleAutomationLaneById = useCallback((laneId: string, enabled: boolean) => {
    const cur = mapRef.current;
    if (!cur?.automationLanes?.length) return;
    saveAutomationLanes(toggleAutomationLane(cur.automationLanes, laneId, enabled));
  }, [saveAutomationLanes]);

  /*
    Play drawn automation lanes with the song (PLAN 34e). Only runs when at
    least one lane is switched on and holds points, so songs without lanes
    pay no timer at all. Re-applies only keys that moved past AUTOMATION_EPSILON.
  */
  const currentShowRef = useRef(currentShow);
  currentShowRef.current = currentShow;
  const lanesActive = followSongs && !designing && !renderHold && isActive
    && hasActiveAutomation(musicIntel.state.songMap?.automationLanes);
  const lastLaneValRef = useRef<Record<string, number>>({});
  useEffect(() => {
    lastLaneValRef.current = {};
  }, [musicIntel.state.songMap?.isrc, lanesActive]);
  useEffect(() => {
    if (!lanesActive) return;
    const timer = showInterval(() => {
      const m = mapRef.current;
      const lanes = m?.automationLanes;
      if (!m || !lanes?.length) return;
      const duration = songDuration(trackRef.current?.durationSec, currentShowRef.current?.song.durationSec, m.durationSec);
      const patch = sampleLanesAt(lanes, positionNow(), duration);
      const changed: Partial<VisualizerSettings> = {};
      let any = false;
      const activeKeys = new Set<string>();
      for (const [k, v] of Object.entries(patch)) {
        if (typeof v !== 'number') continue;
        activeKeys.add(k);
        const prev = lastLaneValRef.current[k];
        if (prev === undefined || Math.abs(v - prev) > AUTOMATION_EPSILON) {
          (changed as Record<string, number>)[k] = v;
          lastLaneValRef.current[k] = v;
          any = true;
        }
      }
      for (const k of Object.keys(lastLaneValRef.current)) {
        if (!activeKeys.has(k)) delete lastLaneValRef.current[k];
      }
      if (any) setSettings(p => ({ ...p, ...changed }));
    }, SONG_SHOW_TICK_MS, 'song-lanes');
    return () => clearShowInterval(timer);
  }, [lanesActive, positionNow, setSettings]);

  useEffect(() => {
    const noSong = () => (trackRef.current ? null : 'no song is playing: a nudge moves the song\'s clock');
    setSongsDoor({
      shows: () => songShowsRef.current,
      current: () => currentIdRef.current,
      remove: removeScoreCue,
      pin: pinScoreCue,
      start: (id) => songRuntimeRef.current.start(id),
      stop: () => songRuntimeRef.current.stop(),
      running: () => songRuntimeRef.current.status.showId !== null,
      nudge: (kind) => noSong() ?? (mapRef.current ? (nudgeToSection(kind), null) : 'the song has no map yet, so its sections are not known: nudge by seconds'),
      nudgeBy: (sec) => noSong() ?? (nudgePosition(sec), null),
      resetNudge: () => noSong() ?? (resetNudge(), null),
      hearAgain: forgetSongMap,
      setLaneEnabled: toggleAutomationLaneById,
    });
    return () => setSongsDoor(null);
  }, [songShowsRef, removeScoreCue, pinScoreCue, nudgeToSection, nudgePosition, resetNudge, forgetSongMap, toggleAutomationLaneById]);
  useEffect(() => { bumpSongMemory(); }, [musicIntel.state.songMap]);
  const seqNow = useSongSequencerNow();
  const laneSequence = useMemo<SongScoreSequence | null>(() => {
    const running = seqNow.sequenceId ? seqNow.sequences.find(q => q.id === seqNow.sequenceId) ?? null : null;
    const forSong = currentSong ? seqNow.sequences.find(q => sameSong(q.song, currentSong)) ?? null : null;
    const chosen = running ?? forSong;
    if (!chosen || chosen.stages.length === 0) return null;
    const isRunning = running?.id === chosen.id;
    return {
      name: chosen.name,
      loop: chosen.loop,
      running: isRunning && seqNow.running,
      activeStageIndex: isRunning ? seqNow.stageIndex : null,
      stages: chosen.stages,
    };
  }, [seqNow, currentSong]);

  const scoreProps = useMemo<SongScoreProps>(() => ({
    songName: currentSong ? songLabel(currentSong) : null,
    map: musicIntel.state.songMap,
    phase: !musicIntel.state.track ? 'none'
      : musicIntel.state.songMap ? 'ready'
      : musicIntel.state.analyzing ? 'analyzing'
      : musicIntel.state.recording ? 'hearing' : 'unmapped',
    positionSec: musicIntel.state.positionSec,
    nudgeSec: musicIntel.state.nudgeSec,
    bpm: tempoLabel.bpm,
    durationSec: songDuration(musicIntel.state.track?.durationSec, currentShow?.song.durationSec, musicIntel.state.songMap?.durationSec),
    show: currentShow,
    sequence: laneSequence,
    // The song's clock, which a followed show and the sequencer's section
    // stages read. A show started by hand keeps its own (PLAN 28h-4).
    onNudge: nudgePosition,
    onNudgeToSection: nudgeToSection,
    onResetNudge: resetNudge,
    onPin: pinScoreCue,
    onRemoveCue: removeScoreCue,
    onSaveLanes: saveAutomationLanes,
    onToggleLane: toggleAutomationLaneById,
  }), [currentSong, musicIntel.state.songMap, musicIntel.state.track, musicIntel.state.analyzing, musicIntel.state.recording,
    musicIntel.state.positionSec, musicIntel.state.nudgeSec, tempoLabel.bpm, currentShow, laneSequence, nudgePosition, nudgeToSection, resetNudge, pinScoreCue, removeScoreCue, saveAutomationLanes, toggleAutomationLaneById]);

  // Compact score snapshot for the remote phone (PLAN 28h-5): keep only what `scoreOf` reads (no `chroma`),
  // and publish `positionSec` separately so 2 Hz playhead ticks delta as a single number.
  const remoteMap = useMemo<RemoteScoreMap | null>(() => {
    const m = musicIntel.state.songMap;
    if (!m) return null;
    const n = 160;
    const src = m.energyCurve;
    const energyCurve = src.length <= n ? src : Array.from({ length: n }, (_, i) => {
      const a = Math.floor((i / n) * src.length);
      const b = Math.max(a + 1, Math.floor(((i + 1) / n) * src.length));
      let sum = 0;
      for (let j = a; j < b; j++) sum += src[j] ?? 0;
      return Math.round((sum / (b - a)) * 1000) / 1000;
    });
    return {
      isrc: m.isrc,
      durationSec: m.durationSec,
      sections: m.sections,
      energyCurve,
      ...(m.automationLanes?.length ? { automationLanes: m.automationLanes } : {}),
    };
  }, [musicIntel.state.songMap]);
  const remoteScore = useMemo<RemoteScore>(() => ({
    songName: scoreProps.songName,
    phase: scoreProps.phase,
    nudgeSec: scoreProps.nudgeSec,
    bpm: scoreProps.bpm,
    durationSec: scoreProps.durationSec,
    map: remoteMap,
    show: scoreProps.show,
  }), [scoreProps.songName, scoreProps.phase, scoreProps.nudgeSec, scoreProps.bpm, scoreProps.durationSec, remoteMap, scoreProps.show]);
  useEffect(() => { publishScore(remoteScore); }, [remoteScore]);
  useEffect(() => { publishScorePosition(scoreProps.positionSec); }, [scoreProps.positionSec]);

  return {
    songRuntime, songRuntimeRef, scoreProps,
  };
}
