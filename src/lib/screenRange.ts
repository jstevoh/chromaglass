/**
 * What the wall's screen can show above its white, and in what colours
 * (PLAN 52-3): an HDR, Display P3 canvas on a screen that has them, the
 * picture every screen has always had everywhere else.
 *
 * Light (52-2) carries unclipped light to one filmic finish, and on an
 * ordinary screen that finish has to put the lamp's own white under the
 * screen's to leave room for highlights. A screen with headroom (an XDR
 * laptop, an HDR monitor or television) can show light above its white
 * instead, so the finish there keeps the lamp at the screen's white and
 * gives the highlights the room the screen really has.
 *
 * **Chosen by the screen, not by the browser.** `configure()` with
 * `rgba16float` and `toneMapping: { mode: 'extended' }` succeeds on the dev
 * machine, whose panel is P3 but not HDR: a browser accepts the canvas
 * whether or not the screen behind it can show anything above white, and
 * on such a screen the extended range is clamped back to the white it
 * already had. What says the screen has headroom is the screen's own
 * report: the `(dynamic-range: high)` media query, which a browser answers
 * from the display (on a Mac, from the screen's potential EDR headroom), and
 * `(color-gamut: p3)` for its primaries. A browser's acceptance of the
 * canvas is asked as well, after the screen has said yes, because a browser
 * that ignores `toneMapping` would hand an HDR picture a screen it clamps
 * (WebGPUStage checks `getConfiguration()`); but it is never the reason.
 *
 * **How much headroom.** The web has no number for it: the media query
 * says only that there is some. A Mac reports a live figure natively
 * (`NSScreen.maximumExtendedDynamicRangeColorComponentValue`, which moves
 * with the brightness slider), and the browser clamps whatever is above it,
 * so an assumed figure that is too high flattens the top of a highlight and
 * one that is too low only leaves room unused. HDR_HEADROOM is one stop,
 * which an XDR panel has at any brightness short of its outdoor maximum and
 * an HDR10 television has by its definition. A figure reported by the
 * native app (`reported`) replaces it when there is one (13-native-7); the
 * owner's M5 Max is where the assumed figure is judged (docs/judging.md).
 *
 * **Where it stays SDR.** A phone (the controller in the hand, PLAN 52-3),
 * a projector's own window (`?cast`), `?screen=sdr`, and, frame by frame,
 * whenever something copies the canvas: a recording, the live stream, a
 * TV, NDI Out, a cast window, a draft render. A copy of an extended-range
 * canvas into an 8-bit picture is clamped by the browser at white, which
 * would cut every highlight flat in the very films the shoulder was made
 * for, so while one is taken the finish draws the ordinary picture
 * (`holdSdr`, and `screenDirect` for the painter's own routes).
 */

/** One stop above the screen's white: what is assumed of a screen that reports HDR and gives no figure. */
export const HDR_HEADROOM = 2;
/**
 * The most headroom the finish uses, whatever is reported. The curve meets
 * the screen's top at TONE_WHITE (eight lamps, physicalLight.ts), so the
 * top must stay well under eight for the shoulder to have a span; at four
 * the lamp's white sits two stops under the top, and a brighter screen
 * shows the same picture.
 */
export const SCREEN_TOP_MAX = 4;
/** Less reported headroom than this is not worth a canvas: a panel at its brightest has about none. */
export const HDR_MIN_HEADROOM = 1.25;

export type ScreenAsk = 'auto' | 'sdr' | 'hdr';

/** What a screen says about itself, gathered by `probeScreen` (or made up by a check). */
export interface ScreenProbe {
  /** `(dynamic-range: high)`. */
  dynamicHigh: boolean;
  /** `(color-gamut: p3)`. */
  gamutP3: boolean;
  /** A phone or a touch-first tablet, or the phone app. */
  phone: boolean;
  /** A projector's own window (`?cast`). */
  cast: boolean;
  /** `?screen=sdr` or `?screen=hdr` (the lab's and the owner's override), else auto. */
  ask: ScreenAsk;
  /** Headroom the native app reports for this screen, as a multiple of its white, or null. */
  reported: number | null;
}

/** What the wall's canvas is made for. */
export interface ScreenRange {
  /** An extended-range half-float canvas, the finish allowed above white. */
  hdr: boolean;
  /** Display P3 primaries (with `hdr` only: an 8-bit P3 canvas gains nothing over sRGB for a scene drawn in sRGB). */
  p3: boolean;
  /** The finish's top, as a multiple of the screen's white: 1 on SDR. */
  headroom: number;
  /** Why, in words, for the debug report. */
  why: string;
}

export const SDR_SCREEN: ScreenRange = { hdr: false, p3: false, headroom: 1, why: 'standard range' };

export function chooseScreenRange(p: ScreenProbe): ScreenRange {
  const sdr = (why: string): ScreenRange => ({ ...SDR_SCREEN, why });
  const top = (h: number | null) => Math.min(SCREEN_TOP_MAX, Math.max(1, h ?? HDR_HEADROOM));
  if (p.ask === 'sdr') return sdr('asked for standard range (?screen=sdr)');
  if (p.ask === 'hdr') return { hdr: true, p3: true, headroom: top(p.reported), why: 'asked for HDR (?screen=hdr)' };
  if (p.phone) return sdr('a phone stays standard range');
  if (p.cast) return sdr("a projector's window stays standard range");
  if (!p.dynamicHigh) return sdr(p.gamutP3 ? 'a P3 screen without HDR' : 'standard range');
  if (p.reported !== null && Number.isFinite(p.reported) && p.reported < HDR_MIN_HEADROOM) {
    return sdr(`the screen reports ${p.reported.toFixed(2)}x headroom`);
  }
  const reported = p.reported !== null && Number.isFinite(p.reported) ? p.reported : null;
  return {
    hdr: true,
    p3: p.gamutP3,
    headroom: top(reported),
    why: `HDR${p.gamutP3 ? ', P3' : ''}, ${reported !== null ? `${reported.toFixed(2)}x reported` : `${HDR_HEADROOM}x assumed`}`,
  };
}

/** The probe of this window's screen. Safe anywhere: without a window it reports an ordinary screen. */
export function probeScreen(): ScreenProbe {
  const none: ScreenProbe = { dynamicHigh: false, gamutP3: false, phone: false, cast: false, ask: 'auto', reported: null };
  if (typeof window === 'undefined') return none;
  const q = (m: string) => { try { return window.matchMedia?.(m).matches ?? false; } catch { return false; } };
  let params: URLSearchParams;
  try { params = new URLSearchParams(window.location.search); } catch { params = new URLSearchParams(); }
  const asked = params.get('screen');
  let phoneApp = false;
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    phoneApp = typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform() === true;
  } catch { /* not the app */ }
  return {
    dynamicHigh: q('(dynamic-range: high)'),
    gamutP3: q('(color-gamut: p3)'),
    // Coarse and no fine pointer beside it: a phone or a tablet, not a laptop with a touch screen.
    phone: phoneApp || (q('(pointer: coarse)') && !q('(any-pointer: fine)')),
    cast: params.get('cast') === 'true',
    ask: asked === 'sdr' || asked === 'hdr' ? asked : 'auto',
    reported: null,
  };
}

/*
  The holds: what copies the canvas says so here while it does, and the
  frame is finished in standard range until the last one lets go. Keyed by
  who holds, so two copies (a recording and the stream) do not release
  each other.
*/
const holds = new Set<string>();

/** Something that copies the canvas begins (`on`) or ends. */
export function holdSdr(key: string, on: boolean): void {
  if (on) holds.add(key); else holds.delete(key);
}

/** Whether anything is copying the canvas now. */
export function sdrHeld(): boolean { return holds.size > 0; }

/**
 * Whether this frame's last pass is one that finishes for the screen
 * (`pictureOut`, which knows the screen's top and primaries), straight into
 * the canvas: no projector's pass after it (its output is SDR, and its
 * windows are other screens), no camera finishing a Classic frame itself
 * (the camera's own end knows nothing of the screen; with the chain, the
 * chain finishes), not a draft render, and nothing copying the canvas.
 */
export function screenDirect(projector: boolean, camera: boolean, chain: boolean, draft: boolean, copied: boolean): boolean {
  return !projector && (!camera || chain) && !draft && !copied;
}

/** Linear sRGB (Rec. 709 primaries, D65) to linear Display P3: the CPU's twin of the matrix in p3Display (wgsl/physicalLight.ts). Each row sums to 1, so white stays white. */
export const P3_FROM_SRGB: readonly (readonly [number, number, number])[] = [
  [0.8224621, 0.1775380, 0.0],
  [0.0331941, 0.9668058, 0.0],
  [0.0170827, 0.0723974, 0.9105199],
];

/**
 * Rows of rgba16float read back (`row` bytes apart) as 8-bit RGBA, clamped at
 * white, opaque: what WebGPUStage.grabFrame hands a harness from an HDR
 * screen's canvas, the SDR picture's levels (above white is cut, as any
 * 8-bit copy cuts it).
 */
export function halfPixels(padded: Uint8Array, row: number, width: number, height: number): Uint8Array {
  const h = new Uint16Array(padded.buffer, padded.byteOffset, padded.byteLength >> 1);
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width * 4; x++) {
      const v = halfToFloat(h[(y * row) / 2 + x]);
      pixels[y * width * 4 + x] = x % 4 === 3 ? 255 : Math.round(Math.max(0, Math.min(1, v)) * 255);
    }
  }
  return pixels;
}

/** One IEEE half float, as a number. */
export function halfToFloat(h: number): number {
  const e = (h >> 10) & 0x1f, m = h & 0x3ff, sign = h & 0x8000 ? -1 : 1;
  if (e === 0) return sign * m * 2 ** -24;
  if (e === 31) return m ? NaN : sign * Infinity;
  return sign * (1 + m / 1024) * 2 ** (e - 15);
}
