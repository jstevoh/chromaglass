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
 * The film's kind goes as a `film` command whenever the page's box says
 * another, which the captures change on their own (a window closed, a camera
 * unplugged: `lib/filmCapture.ts`); the poured video's frames go as
 * `picture`s for the `pour`, and a null one when the video pauses, so the
 * worker stops pouring a frame the page's own plate would no longer read. A poured still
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
 * A thread that takes no bitmap (`bitmaps`, PLAN 13-native-6c): the Mac
 * app's Dawn helper is another process, a bitmap cannot cross to it, and its
 * wire (`engine/macWire.ts`) dropped every one this made. Until 6c the page
 * made them all the same: `npm run metalpage` counted 109 in three seconds of
 * a film and a poured video playing with the app's door on the page, each a
 * copy of a video frame made on the page's thread and thrown away at the
 * door, beside a helper drawing the plate on the same GPU. So for such a
 * thread nothing here makes a bitmap: not of the film's frames or the pour's,
 * not of a still or the mark. `without` is told what it goes without, and its
 * owner says it once, so a film missing from the Mac's plate still reads as
 * "not carried yet" and not as a fault. The film's kind is words and goes as
 * before; the videos go on playing where they play, because who plays a film
 * for the helper is its surface lane's to say (13-native-6b-3), not this
 * file's.
 *
 * The mark is the second exception (PLAN 37x-12e). Reveal logo did nothing
 * in the Mac app (the owner, 2026-12-23), and one of its three causes was
 * here: the helper never had the logo. A logo is one small picture sent
 * once, not a film's sixty frames a second, so it can cross as what the wire
 * does carry, a line of text: its pixels, read on the page at no more than
 * MARK_PIXELS (and never more than the picture has), as base64 in a `pixels`
 * picture. The size sent is the picture's own shape rounded to whole
 * pixels, so the logo's width over its height arrives within half a pixel
 * of its short side. The engine pours the reveal and the melt from those
 * pixels (`engine/workerPictures.ts`, `lib/logoMelt.ts`), and since
 * 13-native-6c-4 the watermark is drawn from them too. `without` is told
 * "the mark" only when the pixels could not be read.
 *
 * A still poured goes the same way (13-native-6c-4), for the same reason: it
 * is one picture, sent once, on a press. Its bytes are already in hand (the
 * desk pours an `ImageData`), so nothing is read; it is made no larger than
 * POUR_PIXELS (by `lib/pixelBox.ts`) and its rows keep the order they came in,
 * which the desk has turned for the grid. The logo poured with words goes in
 * its own command (`plateWorker.ts` `pourText`), read by `logoPixels`
 * at the pour's size.
 *
 * The film is the first exception (13-native-6b-3b): the Mac app decodes it itself,
 * so to such a thread each pump says instead what the film is doing, when
 * that changed (`filmPlay`, `engine/macFilm.ts`). A camera or a picked window
 * the app opens itself too (13-native-6b-3e); only a film it cannot open (an
 * unnamed blob) is told to `without`.
 */
import type { LiquidVisualizerHandle } from '../engine/handle';
import type { EngineState } from '../engine/state';
import type { FilmKind } from '../engine/messages';
import type { ToWorker } from '../engine/workerLane';
import { lookOf, makeFilmFollow } from '../engine/macFilm';
import { bytesToB64, type PictureRef } from '../engine/messages';
import type { LogoArt } from '../lib/logoMelt';
import { shrinkPixels, sizeWithin, type PixelBytes } from '../lib/pixelBox';

type Post = (m: ToWorker, transfer?: Transferable[]) => void;

/** One video's frames on their way: the last one sent, the one being made, which video. */
interface Stream { shown: number; busy: boolean; gen: number }
const freshStream = (): Stream => ({ shown: -1, busy: false, gen: 0 });

/** The frames a video has presented, or its time where the browser keeps no count. */
const shownOf = (v: HTMLVideoElement) => {
  const n = v.getVideoPlaybackQuality?.().totalVideoFrames ?? 0;
  return n > 0 ? n : v.currentTime;
};

/** What a thread that takes no bitmap goes without, by name, for its owner to say once. */
export type PictureWithout = 'the film\'s frames' | 'the poured video\'s frames' | 'the mark';

/**
 * The most pixels of a mark sent as pixels (see the header): a square of 512
 * a side, or the same area in the logo's own shape. The reveal needs a
 * quarter of that (it lays the logo 0.6 of the plate across on a grid of 256
 * to 512 cells, 150 to 300 of them), and until 13-native-6c-4 a quarter was
 * what went. The watermark is drawn on the picture and not on the grid: at
 * its first size, 0.22 of a wall 3840 pixels wide, it is 845 of them across,
 * where a logo twice as wide as high came 362 and now comes 724. As base64
 * it is at most 1.4 MB, one line, once per logo.
 */
export const MARK_PIXELS = 512 * 512;

/**
 * The most pixels of a picture that is poured: a still, and the logo poured
 * with words. The pour lays one colour a cell, about 320 by 200 cells at the
 * finest grid, so a square of 256 a side holds as many as it reads. As
 * base64 at most 350 KB, one line, once a press.
 */
export const POUR_PIXELS = 256 * 256;

/** Reads a picture's pixels at a size (RGBA rows, top first, colour not multiplied by its alpha), or null where it cannot. */
export type PixelReader = (source: CanvasImageSource, width: number, height: number) => { width: number; height: number; data: Uint8ClampedArray | Uint8Array } | null;

/** The page's reader: a canvas of that size. Null with no document, and for a picture a canvas will not give back (one from another origin). */
export const readPixels: PixelReader = (source, width, height) => {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(source, 0, 0, width, height);
    return { width, height, data: g.getImageData(0, 0, width, height).data };
  } catch { return null; }
};

/** Bytes as the wire carries them (`PictureRef`'s `pixels`). */
const asPixels = (px: PixelBytes): PictureRef => ({ kind: 'pixels', width: px.width, height: px.height, rgba: bytesToB64(px.data) });

/** A picture a canvas can draw, as `pixels` of its own shape holding no more than `most`; null where it cannot be read. */
export function picturePixels(source: CanvasImageSource, width: number, height: number, most: number, read: PixelReader = readPixels): PictureRef | null {
  const to = sizeWithin(width, height, most), px = read(source, to.width, to.height);
  return px && asPixels(px);
}

/**
 * A logo as `pixels` holding no more than `most`, or null where it has
 * nothing to read. Its height is the picture's own and its width follows from
 * the logo's `aspect`, which is what the pour lays it at; a picture that
 * keeps no size (an SVG drawn to fit) is read at `most` pixels of that shape.
 * One that is pixels already is only made smaller.
 */
export function logoPixels(logo: LogoArt, most: number, read: PixelReader = readPixels): PictureRef | null {
  if (!logo.source) return logo.pixels ? asPixels(shrinkPixels(logo.pixels, most)) : null;
  const it = logo.source as { naturalHeight?: number; videoHeight?: number; height?: unknown };
  const own = it.naturalHeight || it.videoHeight || (typeof it.height === 'number' ? it.height : 0);
  const height = own || Math.sqrt(most / logo.aspect);
  return picturePixels(logo.source, height * logo.aspect, height, most, read);
}

/**
 * The page's side of the pictures (see the header). `bitmaps` says whether
 * the open thread takes a bitmap (a worker does, the Mac app's helper does
 * not); `without` hears what was not made for one that does not; `read`
 * reads the mark's pixels for such a thread (the page's canvas, or a
 * stand-in where a check has none).
 */
export function makePagePictures(
  post: Post, boxes: Pick<EngineState, 'filmRef' | 'videoPourRef'>, live: () => boolean,
  bitmaps: () => boolean = () => true, without: (what: PictureWithout) => void = () => { /* nobody to tell */ },
  read: PixelReader = readPixels,
) {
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
    if (!bitmaps()) {
      // As pixels (the header): no larger than MARK_PIXELS, never larger than the picture is.
      const picture = picturePixels(m.source, m.width, m.height, MARK_PIXELS, read);
      if (!picture) { without('the mark'); return; }
      post({ type: 'picture', at: now(), use: 'mark', picture });
      return;
    }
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
    if (f.kind !== filmSent) { filmSent = f.kind; stop(film); post({ type: 'command', at: now(), source: 'desk', command: { op: 'film', kind: f.kind } }); }
    const fv = f.video;
    const carried = bitmaps();
    // On a thread that takes no bitmap the app opens the film itself, if the page can name it.
    const look = carried ? null : lookOf(f, now());
    const play = look ? follow.read(look) : null;
    if (play) post(play);
    if (f.kind !== 'none' && fv && fv.readyState >= 2 && fv.videoWidth > 0) {
      if (!carried) { if (!look?.src) without('the film\'s frames'); }
      else offer(film, fv, (bitmap) => post({ type: 'picture', at: now(), use: 'film', picture: { kind: 'bitmap', bitmap, width: bitmap.width, height: bitmap.height } }, [bitmap]));
    }
    const pv = videoPourRef.current;
    if (pv && !pv.paused && pv.readyState >= 2 && pv.videoWidth > 0) {
      const source = `${handed}:${pv.currentSrc || 'stream'}`;
      if (!carried) without('the poured video\'s frames');
      else offer(pour, pv, (bitmap) => { pourSent = true; post({ type: 'picture', at: now(), use: 'pour', source, picture: { kind: 'bitmap', bitmap, width: bitmap.width, height: bitmap.height } }, [bitmap]); });
    } else if (pourSent || pour.busy) {
      pourSent = false;
      stop(pour);
      post({ type: 'picture', at: now(), use: 'pour', source: '', picture: null });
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
      if (!bitmaps()) {
        post({ type: 'picture', at: now(), use: 'image', picture: asPixels(shrinkPixels(imageData, POUR_PIXELS)) });
        return;
      }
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
