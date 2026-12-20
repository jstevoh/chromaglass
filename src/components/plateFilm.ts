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

/** The page's film for one plate: its six acts, and the stop the component calls when the plate goes away. */
export function pageFilm(state: EngineState): { stop: () => void; acts: FilmActs } {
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
