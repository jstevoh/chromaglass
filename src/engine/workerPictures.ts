/**
 * The pictures an engine in a worker is sent (PLAN 50d-5e-2): the worker's
 * half. The page's half is `components/plateWorkerPictures.ts`.
 *
 * On the page the engine reads its pictures from the page's own objects: the
 * film and the poured video are `<video>` elements it reads a frame of every
 * frame, a poured picture is the `ImageData` the desk made, the mark is the
 * logo's `<img>`. A worker has no `<video>` and no `<img>`, and an element
 * cannot cross to it. So the videos play on the page, as they did, and the
 * page sends each new frame it shows as an `ImageBitmap`, transferred, which
 * is a handle to the decoded frame and not a copy of its pixels (`messages.ts`
 * says why pictures go by reference: a film's frame is a megabyte at the
 * grid's size, four as JSON, sixty times a second). The still and the mark
 * go the same way, once. What arrives is put where the engine's frame reads
 * its picture, so the frame itself is the page's with one more branch each
 * (`frame/draw.ts`, `frame/room.ts`, `gpu/plateUniforms.ts`):
 *
 *   - the film's frame (`picture` with `use: 'film'`) into `filmRef`'s
 *     `frame`, copied up once into each plate by the draw. Whether a film is on,
 *     and which kind, comes as the `film` command (50d-5e-2b);
 *   - the poured video's frame (`use: 'pour'`) into `pourFrameRef`, poured
 *     every frame until the next arrives or the page takes it back (a null
 *     picture) when its video pauses, as the page's pour reads its video only
 *     while it plays;
 *   - a still (`use: 'image'`) drawn into a scratch canvas and read back as
 *     the `ImageData` the handle's `injectImage` takes (the CPU's pour of a
 *     picture, `lib/videoFlow.ts` `pourPictureCpu`). A 2D canvas keeps colour
 *     premultiplied, so where the still is not opaque its colour comes back
 *     within a level of colour × alpha, which is what the pour lays by. To a
 *     thread that takes no bitmap (the Mac app's helper) it comes as `pixels`
 *     (PLAN 13-native-6c-4), which are those bytes already, and is poured
 *     from them with no canvas asked for;
 *   - the mark (`use: 'mark'`) handed to the handle's `loadMark` as its
 *     source, with the size the page gave for it. As `pixels` (PLAN 37x-12e)
 *     it goes in `markRef` as pixels with no source: the reveal and the melt
 *     read those, and since 13-native-6c-4 so does the watermark, whose
 *     texture is written from the bytes (`gpu/pixels.ts`).
 *
 * A film's or a pour's bitmap is closed when the next one takes its place:
 * each holds a decoded frame, thirty a second, and the collector would let
 * dozens of them stand. The film's copy is made at once by `setSource`
 * (`copyExternalImageToTexture` reads its source when it is called), so a
 * frame closed after its upload is never read again. The mark is not closed:
 * it is the source the post chain's finish lays over the frame and may read
 * again when it is built.
 *
 * The Mac app's helper (13-native-6b-3) is the one engine sent a film as a
 * surface instead: the app decodes the film into IOSurfaces
 * (`mac/…/FilmFrames.swift`) and names each new frame's surface, and the
 * helper, which can open a surface on its own device, hands this module the
 * way to (`surface`, `scripts/dawnplate-host.mjs`). The frame is then a
 * `HostPicture` in the same `filmRef.frame`, and the draw blits it across on
 * the GPU (`WebGPUPlate.setSourceTexture`): no pixel of the film reaches the
 * CPU. A web worker is given no `surface` and drops such a message, as before.
 */
import { pixelsFrom, type FilmKind, type PictureMsg } from './messages';
import type { FilmFrame, HostPicture } from '../sim/frameTypes';
import type { EngineState } from './state';

/** What the worker keeps of the pictures it was sent, for the checks (`__cgVideo` in the worker's global). */
/*
  Whether the draw has a film frame it has not copied up yet (13-native-6b-3c).
  The film's box is refilled for each frame (below), so the box alone cannot
  say a frame is new: the same box comes back sixty times a second. Its count
  `n` steps by one with each refill, and the draw remembers the box and the
  count it last copied. It lives here, beside the refill it reads, and the
  draw calls it rather than keeping its own copy of the rule, so the engine's
  harness (`npm run enginewire`) runs the very test the draw runs. A plain
  function over three values: nothing is made per frame.
*/
export function filmFrameIsNew(frame: FilmFrame, up: FilmFrame | null, upN: number): boolean {
  return frame !== up || frame.n !== upN;
}

export interface WorkerPicturesSeen {
  /** Frames of each kind that arrived. */
  got: { image: number; mark: number; film: number; pour: number };
  /** The last still as the engine was handed it: its size, and its bytes when it is small (a check's, 64×64 or less). */
  image: { width: number; height: number; bytes: number[] | null } | null;
  /** The mark as the engine holds it: the aspect it was given and its bitmap's size. */
  mark: { aspect: number; width: number; height: number } | null;
  /** The last film frame's size. */
  filmSize: [number, number] | null;
  /** Film frames the draw had copied up by the time the next one came (`frame/draw.ts` clears `fresh`). */
  filmCopied: number;
}

interface PictureActs {
  injectImage: (imageData: ImageData) => void;
  loadMark: (source: CanvasImageSource, width: number, height: number) => void;
}

/**
 * Opens a surface the Mac app named (`PictureRef`'s `surface`) as a picture
 * the plate can draw: the helper's, null where surfaces cannot be opened.
 */
export type SurfaceOpener = (ref: { id: number; width: number; height: number }) => HostPicture | null;

/** The worker's side of the pictures (see the header). */
export function makeWorkerPictures(
  state: Pick<EngineState, 'filmRef' | 'pourFrameRef' | 'markRef' | 'videoPourReadsRef'>,
  acts: PictureActs,
  surface?: SurfaceOpener,
) {
  const { filmRef, pourFrameRef, markRef } = state;
  const seen: WorkerPicturesSeen = { got: { image: 0, mark: 0, film: 0, pour: 0 }, image: null, mark: null, filmSize: null, filmCopied: 0 };
  let scratch: OffscreenCanvasRenderingContext2D | null = null;

  /** A still's pixels as the handle's `injectImage` takes them: drawn and read back at its own size. */
  const pixelsOf = (b: ImageBitmap): ImageData | null => {
    if (!scratch || scratch.canvas.width !== b.width || scratch.canvas.height !== b.height) {
      scratch = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true });
    }
    if (!scratch) return null;
    scratch.clearRect(0, 0, b.width, b.height);
    scratch.drawImage(b, 0, 0);
    return scratch.getImageData(0, 0, b.width, b.height);
  };

  /*
   * A film frame let go because the film went off: a surface's helper is told
   * so, since it counts an undrawn frame as dropped otherwise, and a film
   * switched off is not a frame the plate failed to keep up with.
   */
  const shut = (p: ImageBitmap | HostPicture) => { if ((p as HostPicture).kind === 'host') (p as HostPicture).close(true); else p.close(); };

  const filmFrame = (b: ImageBitmap | HostPicture) => {
    const f = filmRef.current;
    if (f.kind === 'none') { shut(b); return; }   // the film went off while its last frame was on its way
    /*
      One box for the film's frames while it plays (13-native-6b-3c): a film
      sends thirty or sixty frames a second, and each one used to bring a new
      box here and a new size pair in `seen`, garbage the worker's collector
      then swept in the middle of a show. The box is refilled instead, and
      its `n` moves on, which is how the draw (`frame/draw.ts`) tells a new
      frame from the one it copied up: it used to go by the box itself.
      The size pair is replaced only when the film's size changes, which a
      reader of `seen` (the checks, across the lane) sees the same.
    */
    const box = f.frame;
    if (box) {
      if (!box.fresh) seen.filmCopied++;
      box.picture.close();
      box.picture = b;
      box.fresh = true;
      box.n++;
    } else f.frame = { picture: b, fresh: true, source: '', n: 1 };
    const size = seen.filmSize;
    if (!size || size[0] !== b.width || size[1] !== b.height) seen.filmSize = [b.width, b.height];
  };

  return {
    seen,
    /** A `picture` message. Only bitmaps reach a web worker; a film's surface is the Mac helper's (13-native-6b-3, the header). */
    picture(m: PictureMsg) {
      if (m.use === 'pour') {
        // A pour's surface would need the CPU's read the pour takes of its
        // picture, and no host sends one yet: dropped, as a still's is below.
        if (!m.picture) this.pour(null);
        else if (m.picture.kind === 'bitmap') this.pour({ bitmap: m.picture.bitmap as ImageBitmap, source: m.source });
        return;
      }
      const p = m.picture;
      if (p.kind === 'surface') {
        // Only the film comes as a surface: a still and the mark are read
        // once, on the CPU's side or the chain's, and still go as bitmaps.
        const h = m.use === 'film' && surface ? surface(p) : null;
        if (!h) return;
        seen.got.film++;
        filmFrame(h);
        return;
      }
      if (p.kind === 'pixels') {
        /*
          A picture for a thread that takes no bitmap: the Mac app's helper.
          Reveal logo poured nothing there (the owner, 2026-12-23) because the
          logo never left the page; it comes as its pixels, once, small
          (`components/plateWorkerPictures.ts` says how small), and so does a
          still poured (PLAN 13-native-6c-4). One cut short on the way is
          none, and not a torn one.

          The mark is put in its box as pixels and no source, and marked new,
          so the next frame gives it to the plate's texture and the chain's.
          Until 6c-4 it was marked old and drawn by the reveal and the melt
          only, because both uploads took what a canvas can draw. The handle's
          `loadMark` is still not asked, for that reason: what it takes is a
          canvas's picture.

          The still goes to the handle's own `injectImage`, which wants an
          `ImageData` and reads a width, a height and bytes from it. Those
          are what came, and Node has no `ImageData` to put them in.
        */
        const px = m.use === 'film' ? null : pixelsFrom(p);
        if (!px) return;
        if (m.use === 'image') {
          seen.got.image++;
          seen.image = { width: px.width, height: px.height, bytes: px.width * px.height <= 4096 ? Array.from(px.data) : null };
          acts.injectImage(px as unknown as ImageData);
          return;
        }
        seen.got.mark++;
        markRef.current = { source: null, pixels: px, aspect: px.width / px.height, dirty: true };
        seen.mark = { aspect: px.width / px.height, width: px.width, height: px.height };
        return;
      }
      if (p.kind !== 'bitmap') return;
      const b = p.bitmap as ImageBitmap;
      seen.got[m.use]++;
      if (m.use === 'film') { filmFrame(b); return; }
      if (m.use === 'mark') {
        acts.loadMark(b, p.width, p.height);
        seen.mark = { aspect: markRef.current?.aspect ?? 0, width: b.width, height: b.height };
        return;
      }
      const data = pixelsOf(b);
      b.close();
      if (!data) return;
      seen.image = { width: data.width, height: data.height, bytes: data.width * data.height <= 4096 ? Array.from(data.data) : null };
      acts.injectImage(data);
    },
    /** The film on or off, and which kind (the `film` command): off drops the frame it held. */
    film(kind: FilmKind) {
      const f = filmRef.current;
      f.kind = kind;
      if (kind === 'none' && f.frame) { shut(f.frame.picture); f.frame = null; }
    },
    /** The poured video's next frame, or null: its video paused or stopped. */
    pour(frame: { bitmap: ImageBitmap; source: string } | null) {
      // One box while the video pours, as the film's above: the pour reads
      // it afresh every frame (`frame/room.ts`), never by the box itself.
      const was = pourFrameRef.current;
      was?.picture.close();
      if (!frame) pourFrameRef.current = null;
      else if (was) { was.picture = frame.bitmap; was.fresh = true; was.source = frame.source; }
      else pourFrameRef.current = { picture: frame.bitmap, fresh: true, source: frame.source };
      if (frame) seen.got.pour++;
    },
    /** The mark taken off (`clearMark`). */
    clearMark() { seen.mark = null; },
    /** The worker closing: every frame it holds let go. */
    close() {
      filmRef.current.frame?.picture.close();
      filmRef.current.frame = null;
      pourFrameRef.current?.picture.close();
      pourFrameRef.current = null;
    },
    /** What the page's `__cgVideo` says of its plate, said of this one (`lib/checkHooks.ts`). */
    report() {
      const f = filmRef.current;
      return {
        pour: pourFrameRef.current?.source ?? null, film: null, filmKind: f.kind,
        pourReads: state.videoPourReadsRef.current, ...seen,
      };
    },
  };
}
