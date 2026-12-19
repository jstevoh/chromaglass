/**
 * The pictures for an engine in a worker (PLAN 50d-5e-2): the page's half.
 * The worker's half, and why pictures go as transferred bitmaps, is
 * `engine/workerPictures.ts`.
 *
 * The film plays where it played: in the `<video>` the page's film parts
 * make (`plateFilm.ts`, the component's own, which also stops it when the
 * plate goes away), from a file, a link, the camera or a window. The poured
 * video plays in the desk's own `<video>`, handed over by `pourVideo` as the
 * page's plate takes it (`engine/acts.ts`), into the same box the page's
 * plate keeps it in (`videoPourRef`), so `__cgVideo` on the page says what
 * it said. What changes is who reads them: each page frame (`pump`), and
 * before each frame the projector asks for, a frame a video has shown since
 * the last one sent goes across as an `ImageBitmap`, transferred.
 *
 * "Shown since": `getVideoPlaybackQuality().totalVideoFrames`, the frames
 * the video has presented, where the browser keeps it; else its time. Its
 * time moves on every page frame while it plays, so a 30 fps film on a 60 Hz
 * page would go across twice a frame of it; the count moves once. One bitmap
 * is made at a time for each video (`createImageBitmap` is a task later): a
 * page frame that finds the last one still being made sends nothing, and the
 * next sends the frame the video is on by then.
 *
 * The film's kind goes on the host's lane (`film`) whenever the page's box
 * says another, which the captures change on their own (a window closed, a
 * camera unplugged: `lib/filmCapture.ts`); the poured video's frames go on
 * it (`pour`), and a null when the video pauses, so the worker stops
 * pouring a frame the page's own plate would no longer read. A poured still
 * (`injectImage`) and the mark (`loadMark`) go once, as `picture` messages.
 *
 * Nothing goes while no worker is open (`live`): the videos' frames are
 * pumped only from an open worker's page frames, a still poured then is
 * dropped (the page's plate before its canvas is up has no liquid to pour it
 * on either), and the mark is kept and sent when one opens. A worker closing
 * (`closed`) drops any frame still being made for it. A worker made again
 * (`opened`) is told the film's kind and given the mark again; the videos'
 * next frames follow by themselves.
 *
 * On the Mac app's helper (`onMac`, 13-native-6b-3b) the film's frames are
 * not made at all: a bitmap cannot cross the app's wire (`macWire.ts`), and
 * the app decodes the film itself. Each pump says instead what the film is
 * doing, when that changed (`filmPlay`, `engine/macFilm.ts`).
 */
import type { LiquidVisualizerHandle } from '../engine/handle';
import type { EngineState } from '../engine/state';
import type { ToWorker, FilmKind } from '../engine/workerLane';
import { lookOf, makeFilmFollow } from '../engine/macFilm';

type Post = (m: ToWorker, transfer?: Transferable[]) => void;

/** One video's frames on their way: the last one sent, the one being made, which video. */
interface Stream { shown: number; busy: boolean; gen: number }
const freshStream = (): Stream => ({ shown: -1, busy: false, gen: 0 });

/** The frames a video has presented, or its time where the browser keeps no count. */
const shownOf = (v: HTMLVideoElement) => {
  const n = v.getVideoPlaybackQuality?.().totalVideoFrames ?? 0;
  return n > 0 ? n : v.currentTime;
};

/** The page's side of the pictures (see the header). */
export function makePagePictures(post: Post, boxes: Pick<EngineState, 'filmRef' | 'videoPourRef'>, live: () => boolean, onMac: () => boolean = () => false) {
  const { filmRef, videoPourRef } = boxes;
  const film = freshStream(), pour = freshStream();
  let filmSent: FilmKind = 'none';
  let pourSent = false;
  /** Which video the pour was handed (each hand-over a new one, as the page's plate forgets the last's source). */
  let handed = 0;
  let mark: { source: CanvasImageSource; width: number; height: number } | null = null;
  const now = () => performance.now();
  /** The film's transport for the Mac app (see the header). */
  const follow = makeFilmFollow();

  /** Makes the video's current frame a bitmap and gives it to `send`, unless one is being made or none is new. */
  const offer = (s: Stream, v: HTMLVideoElement, send: (b: ImageBitmap) => void) => {
    if (s.busy) return;
    const shown = shownOf(v);
    if (shown === s.shown) return;
    s.shown = shown;
    s.busy = true;
    const gen = s.gen;
    createImageBitmap(v).then((b) => {
      s.busy = false;
      if (gen !== s.gen || !live()) { b.close(); return; }   // stopped, handed another video, or the worker closed meanwhile
      send(b);
    }, () => { s.busy = false; });
  };
  const stop = (s: Stream) => { s.gen++; s.busy = false; s.shown = -1; };

  const sendMark = () => {
    const m = mark;
    if (!m || !live()) return;
    // An SVG with no size of its own will not make a bitmap at its own size: ask for the size the page gave.
    createImageBitmap(m.source as ImageBitmapSource)
      .catch(() => createImageBitmap(m.source as ImageBitmapSource, { resizeWidth: Math.max(1, Math.round(m.width)), resizeHeight: Math.max(1, Math.round(m.height)) }))
      .then((bitmap) => {
        if (mark !== m || !live()) { bitmap.close(); return; }
        post({ type: 'picture', at: now(), use: 'mark', picture: { kind: 'bitmap', bitmap, width: m.width, height: m.height } }, [bitmap]);
      }, () => { /* a picture the browser will not decode: no mark, as on the page */ });
  };

  /** Each page frame, and before each frame ask: the film's kind if it changed, and the videos' new frames. */
  const pump = () => {
    const f = filmRef.current;
    if (f.kind !== filmSent) { filmSent = f.kind; stop(film); post({ type: 'film', kind: f.kind }); }
    const fv = f.video;
    const mac = onMac();
    if (mac) { const play = follow.read(lookOf(f, now())); if (play) post(play); }
    if (!mac && f.kind !== 'none' && fv && fv.readyState >= 2 && fv.videoWidth > 0) {
      offer(film, fv, (bitmap) => post({ type: 'picture', at: now(), use: 'film', picture: { kind: 'bitmap', bitmap, width: bitmap.width, height: bitmap.height } }, [bitmap]));
    }
    const pv = videoPourRef.current;
    if (pv && !pv.paused && pv.readyState >= 2 && pv.videoWidth > 0) {
      const source = `${handed}:${pv.currentSrc || 'stream'}`;
      offer(pour, pv, (bitmap) => { pourSent = true; post({ type: 'pour', frame: { bitmap, source } }, [bitmap]); });
    } else if (pourSent || pour.busy) {
      pourSent = false;
      stop(pour);
      post({ type: 'pour', frame: null });
    }
  };

  const acts: Pick<LiquidVisualizerHandle, 'injectImage' | 'pourVideo' | 'stopPourVideo' | 'loadMark' | 'clearMark'> = {
    injectImage: (imageData) => {
      /*
        Its bytes as they are, no premultiplying and no colour conversion on
        the way. The worker reads them back through a 2D canvas, which keeps
        colour premultiplied: the alpha and the opaque colour come back to the
        byte, the colour under alpha to within a level of colour × alpha, which
        is what the pour lays (`npm run engineworker` line 14).
      */
      if (!live()) return;
      void createImageBitmap(imageData, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then((bitmap) => {
        if (!live()) { bitmap.close(); return; }
        post({ type: 'picture', at: now(), use: 'image', picture: { kind: 'bitmap', bitmap, width: bitmap.width, height: bitmap.height } }, [bitmap]);
      });
    },
    // As the page's plate takes it (`engine/acts.ts`, PLAN 14ab-1): a hand-over, called once; the same video again only makes sure it plays.
    pourVideo: (video) => {
      if (videoPourRef.current === video) {
        if (video.paused) video.play().catch(() => { /* plays on the next gesture */ });
        return;
      }
      videoPourRef.current?.pause();
      videoPourRef.current = video;
      handed++;
      stop(pour);
      video.play().catch(() => { /* plays on the next gesture */ });
    },
    stopPourVideo: () => {
      videoPourRef.current?.pause();
      videoPourRef.current = null;
      stop(pour);
      pourSent = false;
      post({ type: 'command', at: now(), source: 'desk', command: { op: 'stopFilm' } });
    },
    loadMark: (source, width, height) => { mark = { source, width, height }; sendMark(); },
    clearMark: () => { mark = null; post({ type: 'command', at: now(), source: 'desk', command: { op: 'clearMark' } }); },
  };

  return {
    acts,
    pump,
    /** A new worker: told the film's kind on the next pump, and given the mark again. */
    opened: () => { filmSent = 'none'; pourSent = false; stop(film); stop(pour); follow.reset(); sendMark(); },
    /** The worker gone: a frame still being made for it is dropped when it is done. */
    closed: () => { pourSent = false; stop(film); stop(pour); follow.reset(); },
  };
}
