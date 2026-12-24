/**
 * The desk's film on the Mac app's Metal plate (PLAN 13-native-6b-3b): the
 * page's half, which says what the film is doing so the app can do the same.
 *
 * On the Mac app's helper the page's film frames cannot cross: the wire
 * drops a bitmap (`macWire.ts`), and a 4K film at thirty frames a second as
 * JSON would be a gigabyte a minute. Since 6b-3 the app decodes a film
 * itself into IOSurfaces the helper opens on its own device
 * (FilmFrames.swift, `scripts/dawnplate-film.mjs`), but only the one the
 * `--film` flag names. The desk plays its film in the page's `<video>`
 * (`plateFilm.ts`), which stays the film's clock: useFilmSense reads its
 * pixels, the desk shows its name, and a file the owner picks plays there.
 * So the app follows it. Each page frame `makeFilmFollow` reads the
 * `<video>` (`lookOf`) and, when something changed, says so in a `filmPlay`
 * the app keeps (`MAC_APP_WORDS`), and FilmFollow.swift opens the same film,
 * pauses, seeks and sets the rate to match.
 *
 * Which film: a file the owner picked has, on the page, only an object URL
 * the app cannot open; but the app's own open panel handed the page that
 * file (ShowWindow.swift's `runOpenPanelWith`), so the app knows its path,
 * and the page says its name and size, which find it (`named`, set by
 * `loadFilmFile`). A film by address (the show server's, 44k-13) goes by
 * its address, which the app opens itself. A camera goes by its track's label,
 * the device's own name, by which the app opens the same camera itself; a
 * window by its kind alone, since the only window the Mac app's page can film is
 * the one the app's own picker captured (13-native-6b-3e, FilmCapture.swift,
 * `filmAppWindow.ts`). Both are live: no time, no rate and no pause to follow,
 * so they are read as paused at nought, and only a new source or the beat sends
 * a line. Nothing at all: `src` null, and the app closes its film.
 *
 * When it says so: on a new film, on a pause or a play, on a new rate, on a
 * jump of the film's time the play itself would not make (a seek, and the
 * loop's wrap back to the start), and once a second while a film is shown
 * (`beat`) so the app, which compares its own time and seeks past a quarter
 * second, never drifts further than a second's worth of the two clocks'
 * difference. The beat runs while paused too: a paused film's line is the one
 * most likely to be its last for a long while, so an app that missed it (or
 * found its file only later) hears it again within a second. A page frame
 * with nothing new sends nothing: at sixty frames a second that is about one
 * line a second while a film is shown and none while none is, against the
 * sixty a frame-by-frame time would cost.
 *
 * Pure (no DOM): the box is read through `FilmBoxRead`, the clock is the
 * caller's, so `npm run enginewire` drives it with made-up looks.
 */
import type { FilmPlaySrc, ToWorker } from './workerLane';

/** The line the app keeps (`MAC_APP_WORDS`). */
export type FilmPlay = Extract<ToWorker, { type: 'filmPlay' }>;

/** What the page's film is doing at one page frame (`at`, the page's clock in ms). */
export interface FilmLook { src: FilmPlaySrc; paused: boolean; time: number; rate: number; at: number }

/** The parts of the page's film box (state.ts's `filmRef`) read here. */
export interface FilmBoxRead {
  kind: string;
  video: { paused: boolean; currentTime: number; playbackRate: number; currentSrc: string } | null;
  named?: { name: string; size: number } | null;
  /** The camera's or window's stream, whose video track names a camera. */
  stream?: { getVideoTracks(): { label: string }[] } | null;
}

/** The film the box holds, as the app can open it again (see the header). */
export function lookOf(f: FilmBoxRead, at: number): FilmLook {
  const v = f.video;
  if (f.kind === 'camera') return { src: { kind: 'camera', label: f.stream?.getVideoTracks()[0]?.label ?? '' }, paused: true, time: 0, rate: 1, at };
  if (f.kind === 'window') return { src: { kind: 'window' }, paused: true, time: 0, rate: 1, at };
  if (f.kind !== 'file' || !v) return { src: null, paused: true, time: 0, rate: 1, at };
  const src: FilmPlaySrc = f.named ? { kind: 'file', name: f.named.name, size: f.named.size }
    : /^https?:\/\//.test(v.currentSrc) ? { kind: 'url', url: v.currentSrc } : null;
  return { src, paused: v.paused, time: v.currentTime, rate: v.playbackRate, at };
}

const sameSrc = (a: FilmPlaySrc, b: FilmPlaySrc) => {
  if (a === b) return true;
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'file') return b.kind === 'file' && a.name === b.name && a.size === b.size;
  if (a.kind === 'url') return b.kind === 'url' && a.url === b.url;
  if (a.kind === 'camera') return b.kind === 'camera' && a.label === b.label;
  return true;   // a window: the one the app captured
};

/** Why a look was sent (`counts`), for the checks and the app's report. */
export type FilmWhy = 'first' | 'src' | 'pause' | 'rate' | 'seek' | 'beat';

/**
 * Reads each page frame's look and gives the line to send, or null (see the
 * header). `beat` ms between lines while a film is shown; `jump` seconds of the
 * film's time off where its play would have taken it reads as a seek.
 */
export function makeFilmFollow({ beat = 1000, jump = 0.5 }: { beat?: number; jump?: number } = {}) {
  let last: FilmLook | null = null;
  const counts: Record<FilmWhy, number> = { first: 0, src: 0, pause: 0, rate: 0, seek: 0, beat: 0 };
  const whyOf = (l: FilmLook): FilmWhy | null => {
    if (!last) return 'first';
    if (!sameSrc(last.src, l.src)) return 'src';
    if (!l.src) return null;
    if (last.paused !== l.paused) return 'pause';
    if (last.rate !== l.rate) return 'rate';
    const ran = last.paused ? 0 : last.rate * (l.at - last.at) / 1000;
    if (Math.abs(l.time - (last.time + ran)) > jump) return 'seek';
    if (l.at - last.at >= beat) return 'beat';
    return null;
  };
  return {
    counts,
    read(l: FilmLook): FilmPlay | null {
      const why = whyOf(l);
      if (!why) return null;
      counts[why]++;
      last = l;
      return { type: 'filmPlay', src: l.src, paused: l.paused, time: Math.round(l.time * 1000) / 1000, rate: l.rate };
    },
    /** A new engine (or none): the next look is sent whatever it is. */
    reset() { last = null; },
  };
}
