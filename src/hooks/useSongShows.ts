import { useCallback, useEffect, useRef, useState } from 'react';
import type { SongMap, TrackIdentity } from '../lib/musicTypes';
import { songRefFromTrack, songLabel } from '../lib/songRef';
import { songDuration } from '../lib/songScore';
import { clearShowInterval, showInterval, showNow } from '../lib/showClock';
import { SONG_SHOW_TICK_MS, songShowTime, dueActions, describeWhat, describeWhen, sectionsAt, showFor, type FiredState, type SongAction, type SongClock, type SongShow } from '../lib/songShows';

/**
 * Runs a song's show while the song plays (see lib/songShows.ts).
 *
 * A show starts one of three ways: on its own when its song is identified and
 * "Follow songs" is on; by hand, from the Songs sheet, which starts its clock
 * now; or from the clip tool, which starts it on the first note. Either way the
 * song's look arrives first, whole, and then its actions fire as the clock,
 * the song map's sections and the kicks reach them.
 *
 * The hook owns no settings: it asks the app to do each thing (`perform`), so
 * a burst from a show is the same burst a pad fires.
 */

export interface SongShowStatus {
  showId: string | null;
  song: string | null;
  /** Seconds into the song, as the show counts them. */
  t: number;
  /** Started by hand (its own clock) rather than by the song being identified. */
  manual: boolean;
  /** The last thing that fired, for the sheet to show. */
  last: string | null;
}

export interface SongShowRuntime {
  status: SongShowStatus;
  /**
   * Start a show now: its look, then its actions from a clock that starts at
   * zero. `skip` leaves some kinds of action out (the clip tool pours its own
   * title and sign-off around its hold, so it skips the show's).
   */
  start: (showId: string, opts?: { skip?: string[]; duration?: number }) => void;
  stop: () => void;
  /**
   * The next time this show starts on its own (its song recognised, Follow
   * songs on), leave the plate's look as it is rather than fading to the
   * show's. For a show the score has just made by pinning its first cue: the
   * person pinned a burst on a chorus, not a look change, and the look playing
   * may be one no saved look matches (a slider moved, a fader ridden).
   */
  keepLook: (showId: string) => void;
}

interface Args {
  shows: SongShow[];
  follow: boolean;
  track: TrackIdentity | null;
  positionSec: number;
  /** The song's position read at the call (useMusicIntelligence's `positionNow`); `positionSec` when absent. */
  positionNow?: () => number;
  songMap: SongMap | null;
  /** Whether the song follower is sure of the place (`musicIntel.state.follow`); omitted or true when there is no follower. */
  sure?: boolean;
  isActive: boolean;
  /** Kicks since the plate started. */
  kicks: () => number;
  /** Put a song's look on the plate, faded over `fade` seconds. */
  applyLook: (show: SongShow, fade: number) => void;
  /** Do one action. */
  perform: (action: SongAction, show: SongShow) => void;
}

const IDLE: SongShowStatus = { showId: null, song: null, t: 0, manual: false, last: null };

export function useSongShows(a: Args): SongShowRuntime {
  const argsRef = useRef(a);
  argsRef.current = a;
  const [status, setStatus] = useState<SongShowStatus>(IDLE);
  const runRef = useRef<{
    show: SongShow;
    manual: boolean;
    startedAt: number;         // showNow() at t = 0, for a manual clock (lib/showClock.ts)
    kicksAtStart: number;
    fired: FiredState;
    trackIsrc: string | null;
    last: string | null;
  } | null>(null);

  const begin = useCallback((show: SongShow, manual: boolean, fromSec: number) => {
    const x = argsRef.current;
    runRef.current = {
      show, manual,
      startedAt: showNow() - fromSec * 1000,
      kicksAtStart: x.kicks(),
      fired: new Map(),
      trackIsrc: x.track?.isrc ?? null,
      last: null,
    };
    if (!keepLookRef.current.delete(show.id)) x.applyLook(show, manual ? 0 : 2);
    setStatus({ showId: show.id, song: songLabel(show.song), t: fromSec, manual, last: null });
  }, []);

  const skipRef = useRef<Set<string>>(new Set());
  /** How long the song is, when whoever started the show knows better than the song map (the clip tool does). */
  const durationRef = useRef<number | null>(null);
  const start = useCallback((showId: string, opts?: { skip?: string[]; duration?: number }) => {
    const show = argsRef.current.shows.find((s) => s.id === showId);
    skipRef.current = new Set(opts?.skip ?? []);
    durationRef.current = opts?.duration && opts.duration > 0 ? opts.duration : null;
    if (show) begin(show, true, 0);
  }, [begin]);

  const stop = useCallback(() => { runRef.current = null; setStatus(IDLE); }, []);

  const keepLookRef = useRef<Set<string>>(new Set());
  const keepLook = useCallback((showId: string) => { keepLookRef.current.add(showId); }, []);

  // Follow: the identified song has a show, and it is not the one running.
  useEffect(() => {
    if (!a.follow || !a.track) return;
    const show = showFor(a.shows, songRefFromTrack(a.track));
    const run = runRef.current;
    if (!show) return;
    if (run && run.show.id === show.id && run.trackIsrc === a.track.isrc) return;
    skipRef.current = new Set();
    durationRef.current = null;
    begin(show, false, Math.max(0, a.positionNow?.() ?? a.positionSec));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.follow, a.track?.isrc, a.shows]);

  // A followed song that changes or goes away takes its show with it.
  useEffect(() => {
    const run = runRef.current;
    if (run && !run.manual && run.trackIsrc !== (a.track?.isrc ?? null)) stop();
  }, [a.track?.isrc, stop]);

  // The same song back at its beginning (named before the band started, and now it has: lib/songSilence.ts; or
  // named again) has all of its show to come. What ran in the wait was played to a silent room, and without this
  // it stayed fired. The look is left: it is up already, unless somebody has since put up another.
  useEffect(() => {
    const run = runRef.current;
    if (run && !run.manual) { run.fired = new Map(); run.kicksAtStart = argsRef.current.kicks(); }
  }, [a.track?.identifiedAtMs]);

  /*
    The clock: every frame. It was ten times a second ("finer than any action
    needs"), reading a position set twice a second, so a section's action
    fired up to 0.6 s after the section began. That was fine for a zoom
    gliding over three seconds and not for a pour on the drop (PLAN 44f),
    which is a hit: it has to land on the frame the drop starts. A tick is a
    find, a filter and the scheduler over one song's actions, well under a
    tenth of a millisecond.

    And only while a show runs. At ten a second an idle timer cost nothing
    worth counting; at sixty, on every page whether or not any song has a
    show, it is sixty tasks a second on the main thread that the frame loop,
    the ear and the recorder share, for nothing. The Mac's checks that time
    the page (the live stream's clicks, the ear behind the wall) went red on
    the first run with the idle one, on a starved runner; that may not have
    been this timer, but there is no reason to keep it, so the effect waits
    for a show to begin and the timer goes when the show stops.
  */
  const running = status.showId !== null;
  useEffect(() => {
    if (!running) return;
    const timer = showInterval(() => {
      const run = runRef.current;
      const x = argsRef.current;
      if (!run || !x.isActive) return;
      // Keep the show in step with edits made while it runs.
      const found = x.shows.find((s) => s.id === run.show.id);
      if (!found) { stop(); return; }
      const current = skipRef.current.size ? { ...found, actions: found.actions.filter((act) => !skipRef.current.has(act.what.do)) } : found;
      run.show = current;
      const t = songShowTime(run, showNow(), x.positionSec, x.positionNow);
      const duration = songDuration(durationRef.current, x.track?.durationSec, current.song.durationSec, x.songMap?.durationSec);
      const clock: SongClock = {
        t, duration,
        ...sectionsAt(run.manual ? undefined : x.songMap?.sections, t),
        kicks: Math.max(0, x.kicks() - run.kicksAtStart),
        ...(run.manual || x.sure === undefined ? {} : { sure: x.sure }),
      };
      for (const action of dueActions(current, clock, run.fired)) {
        x.perform(action, current);
        run.last = `${describeWhen(action.when)}: ${describeWhat(action.what)}`;
      }
      // A manual run ends a little after its song would have.
      if (run.manual && duration !== null && t > duration + 2) { stop(); return; }
      setStatus((s) => (s.showId === current.id && Math.floor(s.t) === Math.floor(t) && s.last === run.last ? s
        : { showId: current.id, song: songLabel(current.song), t, manual: run.manual, last: run.last }));
    }, SONG_SHOW_TICK_MS, 'song-show');
    return () => clearShowInterval(timer);
  }, [stop, running]);

  return { status, start, stop, keepLook };
}
