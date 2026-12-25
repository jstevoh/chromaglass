/**
 * The film's page parts (PLAN 50d-5d-1).
 *
 * The plate's film (Film on the desk: a file, a link, a window, the camera)
 * plays in a `<video>` this page makes on the document, from a stream the
 * browser's capture or camera hands it. The frame only reads what is left in
 * the engine's `filmRef` (`engine/frame/room.ts`); making the element,
 * opening a capture and stopping it are the page's, so when the handle's acts
 * moved into the engine (`engine/acts.ts`) these six stayed here, and the
 * component hands them to `makeActs` as `page.film`. A worker's page keeps
 * them the same way and sends the frames on. Moved verbatim from the
 * component (`filmVideo`, `stopFilm` and the six acts).
 */
import type { FilmActs } from '../engine/handle';
import type { EngineState } from '../engine/state';
import { captureFilmCamera, captureFilmWindow } from '../lib/filmCapture';

/** The two boxes of the engine's state that are the film: what plays, and who to tell when a capture is taken away. */
export type FilmBoxes = Pick<EngineState, 'filmRef' | 'filmEndedRef'>;

/** Where a visualizer keeps its film's boxes between one plate and the next: empty until its first plate is made. */
export interface FilmKeep { boxes: FilmBoxes | null }

/*
  The film outlives the plate's engine (PLAN 13-native-6b-14i-2).

  What was reported: a film playing on the plate stopped at the take-back.
  When the Mac app takes the plate back from its helper, the visualizer
  mounts a fresh plate on the page's own engine (`LiquidVisualizer`'s
  wrapper, 13-native-6b-14i). The plate that went away stopped its film as
  it unmounted (rightly, when a plate really goes: a camera must not stay
  open behind a closed Preview), and the fresh one made a fresh engine
  state, whose film box is empty. So the wall came back with no picture,
  while the Film panel, whose state is App()'s and was not touched, still
  showed the film as playing. Measured by `npm run metalpage` (line 17b) on
  the built page before this: the film's element was emptied once at the
  take-back and left paused with no source, and the new plate held no film
  (kind `none`).

  Why the boxes are kept, and the film not loaded again: the plan's words
  were "hand the film's file and time to the new plate", which a reload and
  a seek would do for a file, with a gap while it loads and a frame or so
  of drift. But a film is as often a captured window or the camera, and
  those cannot be handed as a file and a time at all: the stream was given
  by the browser's picker to this page once, and asking again puts a picker
  in front of an operator in the middle of a show. The `<video>` element,
  its stream and its object URL are the page's, not the engine's; the
  engine only reads what is left in the box, every frame, on whichever
  thread it runs (`engine/frame/present.ts`, the worker's page pump in
  `plateWorkerPictures.ts`, `engine/macFilm.ts` for the Mac helper), and
  holds nothing of its own that says a film began. So the visualizer keeps
  the two boxes and each plate's state carries them: the same
  element plays on through the remount, at its own time, and the new engine
  finds it in its box on its first frame as it would a film loaded a moment
  ago. A capture's closures (`captureFilmWindow`'s `stop` and `getEnded`),
  made by the plate that went, still close over these boxes, so a window
  taken away after the take-back is still told to the panel.

  `keep` is the visualizer's (one for the wall, another for the Preview's
  draft: two plates never share a film). The first plate made finds it
  empty and leaves its own boxes there; every later one has them put into
  its state in place of its own, here, before anything has read the state's
  film: the component calls this as it makes its film, ahead of the plate,
  the worker's boxes, the acts and the mount, which all take the state
  after. It is put in place, and the state not made around it, because the
  component takes its state by handing `makeEngineState` itself to
  `useState` (`npm run enginestate` holds it to that: a closure there is
  made again on every render, bytes a frame for nothing), so there is no
  call to hand the boxes through. For the same reason the component reads
  the film as `state.filmRef`, never a name it took from the state before
  this ran. React's StrictMode runs an initialiser twice in development:
  the second time the state's boxes are the kept ones already. Without a
  `keep` (`npm run enginestate` renders a plate with no wrapper) nothing
  is kept or changed and the plate stops its own film as before.
*/
export function keptFilm(state: EngineState, keep?: FilmKeep): FilmBoxes {
  if (!keep) return state;
  if (!keep.boxes) keep.boxes = { filmRef: state.filmRef, filmEndedRef: state.filmEndedRef };
  else { state.filmRef = keep.boxes.filmRef; state.filmEndedRef = keep.boxes.filmEndedRef; }
  return keep.boxes;
}

/** The page's film over its two boxes: its six acts, and the stop its owner calls when the film's plate goes away for good. */
export function pageFilm(state: FilmBoxes): { stop: () => void; acts: FilmActs } {
  const { filmRef, filmEndedRef } = state;
  const filmVideo = () => {
    const f = filmRef.current;
    if (!f.video) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
      f.video = v;
    }
    return f.video;
  };
  const stopFilm = () => {
    const f = filmRef.current;
    // Drop the listener before stopping the tracks. `stop()` does not fire
    // `ended` by specification, but a stream taken away underneath us and one
    // we put down deliberately must not run the same callback: the second
    // would tell the panel a source had failed when it had merely been
    // switched off.
    filmEndedRef.current = null;
    if (f.stream) { f.stream.getTracks().forEach(t => t.stop()); f.stream = null; }
    if (f.url) { URL.revokeObjectURL(f.url); f.url = null; }
    if (f.video) { f.video.pause(); f.video.removeAttribute('src'); f.video.srcObject = null; }
    f.kind = 'none';
    f.named = null;
  };
  return {
    stop: stopFilm,
    acts: {
      loadFilmFile: async (file: File) => {
        stopFilm();
        const f = filmRef.current;
        const v = filmVideo();
        f.url = URL.createObjectURL(file);
        v.src = f.url;
        f.kind = 'file';
        // The Mac app opens the same file in its own decoder (13-native-6b-3b): an object URL is no path it can open, the picked file's name and size find it.
        f.named = { name: file.name, size: file.size };
        try { await v.play(); } catch { /* autoplay policy: plays on the next gesture */ }
      },
      loadFilmUrl: async (url: string) => {
        stopFilm();
        const v = filmVideo();
        // Not kept in `f.url`: that is for an object URL `stopFilm` revokes.
        v.src = url;
        filmRef.current.kind = 'file';
        try { await v.play(); } catch { /* autoplay policy: plays on the next gesture */ }
      },
      /*
        Film from a window.

        The same projector, fed by whatever else is on this machine: a browser
        tab playing a film off the Internet Archive, a media player, a slide
        deck, another copy of this app. The frames arrive through the browser's
        own capture, which is why this reaches things a URL cannot — a
        cross-origin video can be played in a page but not read back into a
        texture on the GPU, and almost nothing on the web sends the header that would
        allow it. A window has no origin.

        Nothing is requested until the button is pressed, and the browser's
        picker, not this app, decides what is shared.
      */
      startFilmWindow: (onEnded?: () => void, onBlank?: () => void) =>
        captureFilmWindow({ film: filmRef.current, video: filmVideo, stop: stopFilm, setEnded: cb => { filmEndedRef.current = cb; }, getEnded: () => filmEndedRef.current }, onEnded, onBlank),
      startFilmCamera: (deviceId = '', onEnded) =>
        captureFilmCamera({ film: filmRef.current, video: filmVideo, stop: stopFilm, setEnded: cb => { filmEndedRef.current = cb; }, getEnded: () => filmEndedRef.current }, deviceId, onEnded),
      clearFilm: () => stopFilm(),
      filmVideoEl: () => (filmRef.current.kind === 'none' ? null : filmRef.current.video),
    },
  };
}
