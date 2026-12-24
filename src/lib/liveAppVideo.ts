/**
 * The stream's picture made by the Mac app, not the page (PLAN.md 13-native-9c).
 *
 * Under the Metal plate (13-native-6g, on by default wherever the app carries
 * the helper) the page's canvas is empty: the plate is drawn by the app on a
 * layer under a transparent web view. A stream the page encoded read that
 * empty canvas and went out black. So on that path the page no longer
 * encodes video at all. It asks the app (`live.video`) to encode the wall's
 * own frames, the helper's IOSurfaces, through VideoToolbox, one session per
 * output at the page's sizes, rate and key spacing, on the stream's clock
 * (`t0Ago`: how long ago the page's clock started, so the app's frames and
 * the page's sound share one timeline). The app's packets join the page's
 * sound in the same RTMPS session (mac/…/SurfaceStreamer.swift).
 *
 * What only the page draws reaches the app as pictures laid over its frames:
 * the song's caption (37x-10j), the photosensitivity warning (14r-7) and the
 * stand-by card (54r-0c). The caption and warning are drawn once, at each
 * output's own size and at full strength, whenever their words change, and
 * after that only their strength is sent as they fade in and out: four
 * numbers a frame, not a picture a frame. The app multiplies the picture by
 * that strength, which is exactly what `drawSongCaption`'s `globalAlpha`
 * does on the page's own stage, since both draw every mark of the card at
 * one alpha over the plate. The stand-by card is a playing clip, so it is
 * sent as a JPEG each time the last one has been made, at most one being
 * made at a time per output: on a slow machine the card moves at the rate
 * the page can make it, and the app repeats the last one meanwhile.
 *
 * Kept beside liveStream.ts (53 KB, past the 40 KB line) rather than in it.
 */
import { drawSongCaption, songCaptionNow } from './songCaption';
import { drawShowWarning, showWarningNow } from './showWarning';
import { drawStandby, standbyFrameReady, standbyPicture } from './liveStandby';

export interface LiveAppVideoOutput { id: string; width: number; height: number; fit: 'cover' | 'contain'; videoBitrate: number }

/** What the app is asked to encode: the page's outputs, rate and key spacing, and its clock. */
export interface LiveAppVideoSpec {
  outputs: LiveAppVideoOutput[];
  fps: number;
  keySeconds: number;
  /** ms since the page's stream clock (LiveEncoder's t0) started, so the app stamps its frames on the same clock as the page's sound. */
  t0Ago: number;
}

export type LiveOverlayLayer = 'caption' | 'warning' | 'cover';

/** One picture over the app's frames; with no image, the last one sent for that layer and output keeps, at the new strength. */
export interface LiveAppOverlay { layer: LiveOverlayLayer; output: string; alpha: number; image?: Uint8Array }

/** The app's door, the native bridge's `live` members of these names (mac/…/bridge.js). */
export interface LiveAppVideoDoor {
  /** Resolves true once every output's encoder is made; rejects, or resolves otherwise, with why not. */
  video(spec: LiveAppVideoSpec): Promise<unknown>;
  videoStop(): Promise<unknown> | unknown;
  /** False when the layer or output is not one the door takes. */
  overlay(o: LiveAppOverlay): boolean;
}

/** The app's counts for one output, as its `state` reply carries them under `appVideo`. */
export interface LiveAppVideoCounts { id: string; encoded: number; keys: number; bytes: number; behind: number; repeats: number; failed: number; unwritten: number }

/** The app's counts out of a transport state's `appVideo`, for one output; null when it has none. */
export function appVideoCounts(appVideo: unknown, id: string): LiveAppVideoCounts | null {
  const list = (appVideo as { outputs?: unknown } | null | undefined)?.outputs;
  if (!Array.isArray(list)) return null;
  const o = list.find((x) => (x as { id?: unknown })?.id === id) as Partial<LiveAppVideoCounts> | undefined;
  if (!o) return null;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { id, encoded: n(o.encoded), keys: n(o.keys), bytes: n(o.bytes), behind: n(o.behind), repeats: n(o.repeats), failed: n(o.failed), unwritten: n(o.unwritten) };
}

/** The words a card is drawn from: when they change, a new picture; when only the strength does, a number. */
const keyOf = (lines: readonly string[]) => lines.join('\n');

/** The JPEG quality of the stand-by card: the platforms compress it again, and at 0.85 a 1080p card is about 150 KB. */
const COVER_QUALITY = 0.85;

/** A change in strength smaller than this is not sent: a 256-level picture cannot show it. */
const ALPHA_STEP = 1 / 256;

interface Card { key: string | null; alpha: number; making: boolean }
interface Out { spec: LiveAppVideoOutput; caption: Card; warning: Card; cover: Card; canvas: OffscreenCanvas | null }

export class LiveAppOverlays {
  private outs: Out[];
  /** For the checks: pictures and strengths sent, by layer, and pictures that could not be made. */
  readonly sent = { caption: 0, warning: 0, cover: 0, strengths: 0, failed: 0 };
  private closed = false;
  private door: LiveAppVideoDoor;

  constructor(door: LiveAppVideoDoor, outputs: LiveAppVideoOutput[]) {
    this.door = door;
    const card = (): Card => ({ key: null, alpha: 0, making: false });
    this.outs = outputs.map((spec) => ({ spec, caption: card(), warning: card(), cover: card(), canvas: null }));
  }

  /** On the stream's frame clock: what the page shows now, sent where it changed. */
  tick(): void {
    if (this.closed) return;
    const cap = songCaptionNow();
    const warn = showWarningNow();
    const standby = standbyPicture();
    for (const o of this.outs) {
      this.words(o, 'caption', o.caption, cap, drawSongCaption);
      this.words(o, 'warning', o.warning, warn, drawShowWarning);
      this.cover(o, standby);
    }
  }

  /** Every layer taken off (the stream stopping, or the app's picture ended). */
  clear(): void {
    for (const o of this.outs) {
      for (const layer of ['caption', 'warning', 'cover'] as const) {
        if (o[layer].alpha > 0) this.door.overlay({ layer, output: o.spec.id, alpha: 0 });
        o[layer].alpha = 0;
      }
    }
    this.closed = true;
  }

  private words(o: Out, layer: 'caption' | 'warning', c: Card, now: { lines: readonly string[]; alpha: number } | null,
    draw: (ctx: OffscreenCanvasRenderingContext2D, w: number, h: number, lines: string[], alpha: number) => void): void {
    if (c.making) return;
    if (!now || now.alpha <= 0 || now.lines.length === 0) {
      if (c.alpha > 0) { this.door.overlay({ layer, output: o.spec.id, alpha: 0 }); c.alpha = 0; this.sent.strengths++; }
      return;
    }
    const key = keyOf(now.lines);
    if (key === c.key) {
      if (Math.abs(now.alpha - c.alpha) < ALPHA_STEP) return;
      c.alpha = now.alpha;
      this.door.overlay({ layer, output: o.spec.id, alpha: c.alpha });
      this.sent.strengths++;
      return;
    }
    // New words: drawn at full strength on a clear canvas the output's size, then sent with the strength now.
    const { width, height } = o.spec;
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) { this.sent.failed++; return; }
    draw(ctx, width, height, [...now.lines], 1);
    c.making = true;
    void this.send(canvas.convertToBlob({ type: 'image/png' }), (image) => {
      c.key = key;
      // The strength when it was sent, not when it was asked: a fade that went on while it was made.
      const later = layer === 'caption' ? songCaptionNow() : showWarningNow();
      c.alpha = later && keyOf(later.lines) === key ? later.alpha : now.alpha;
      this.door.overlay({ layer, output: o.spec.id, alpha: c.alpha, image });
      this.sent[layer]++;
    }, () => { c.making = false; });
  }

  private cover(o: Out, v: HTMLVideoElement | null): void {
    const c = o.cover;
    if (!v) {
      if (c.alpha > 0) { this.door.overlay({ layer: 'cover', output: o.spec.id, alpha: 0 }); c.alpha = 0; this.sent.strengths++; }
      return;
    }
    if (c.making || !standbyFrameReady(v)) return;
    const { width, height } = o.spec;
    o.canvas ??= new OffscreenCanvas(width, height);
    const ctx = o.canvas.getContext('2d');
    if (!ctx) { this.sent.failed++; return; }
    drawStandby(ctx, v, width, height);
    c.making = true;
    void this.send(o.canvas.convertToBlob({ type: 'image/jpeg', quality: COVER_QUALITY }), (image) => {
      // Stand-by went off while the card was made: the layer stays off.
      if (!standbyPicture()) return;
      c.alpha = 1;
      this.door.overlay({ layer: 'cover', output: o.spec.id, alpha: 1, image });
      this.sent.cover++;
    }, () => { c.making = false; });
  }

  private async send(made: Promise<Blob>, then: (image: Uint8Array) => void, done: () => void): Promise<void> {
    try {
      const image = new Uint8Array(await (await made).arrayBuffer());
      if (!this.closed) then(image);
    } catch {
      this.sent.failed++;
    } finally {
      done();
    }
  }
}
