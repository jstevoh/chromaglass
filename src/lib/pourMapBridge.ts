/**
 * High-resolution pixel-accurate pour bridge (`src/lib/pourMapBridge.ts`).
 *
 * Connects poured images (`injectImage`) and Logo Reveals (`stepLogoReveal`)
 * to `WebGPUPourMapPass` in `WebGPUPostChain` without allocating per-frame
 * objects or importing GPU/DOM modules into the pure simulation layer.
 *
 * When a user pours an image or triggers a Logo Reveal, the solver still lays
 * physical dye onto the fluid grid as before, AND this bridge records the
 * full-resolution source picture so `WebGPUPourMapPass` can initialize a
 * Lagrangian Reference-Map (`X(p, t)`) that transfers the image pixel-for-pixel
 * and then advects it smoothly along the live Navier-Stokes velocity field.
 */
import type { LogoArt } from './logoMelt';
import type { PixelBytes } from './pixelBox';

export type PourMapMode = 'image' | 'logo';

export interface PourMapSeed {
  seq: number;
  mode: PourMapMode;
  /** Either raw RGBA pixels (`ImageData` / `PixelBytes`) or a `LogoArt` carrying `source` / `pixels`. */
  pixels?: PixelBytes | ImageData;
  logo?: LogoArt;
  /** True when row 0 of the source is the top edge (logos); false when already bottom-first (`uprightPicture`). */
  flipY: boolean;
  /** Dish rotation angle (radians) at the instant of the pour, so the image lands upright on screen. */
  angle: number;
  /** Aspect-preserving centered box in upright plate UV `[minX, minY, sizeX, sizeY]`. */
  boxMin: readonly [number, number];
  boxSize: readonly [number, number];
}

export interface PourMapState {
  active: boolean;
  seed: PourMapSeed | null;
  clearSeq: number;
  /** True while a Logo Reveal is in its thick-pad `'hold'` phase (locks Reference-Map crisp until release rods fire). */
  holding: boolean;
}

const state: PourMapState = {
  active: false,
  seed: null,
  clearSeq: 0,
  holding: false,
};

let nextSeq = 1;

/** Maximum share of the upright plate a poured still's dye and sharp pass share (PLAN 37x-12e-l). */
export const POUR_BOX_MAX_W = 0.62;
export const POUR_BOX_MAX_H = 0.56;

/** Width clamp and maximum height of the upright plate a Logo Reveal's inks and sharp pass share (PLAN 37x-12e-l). */
export const LOGO_BOX_MIN_W = 0.18;
export const LOGO_BOX_MAX_W = 0.68;
export const LOGO_BOX_MAX_H = 0.54;

/** Compute a centered, aspect-preserving box inside `[maxW, maxH]` of the visible plate `[0.15..0.85]`. */
export function fitBox(aspect: number, maxW: number, maxH: number): { boxMin: [number, number]; boxSize: [number, number] } {
  const a = Number.isFinite(aspect) && aspect > 0.05 ? aspect : 1;
  let w = maxW;
  let h = w / a;
  if (h > maxH) {
    h = maxH;
    w = h * a;
  }
  return {
    boxMin: [0.5 - w * 0.5, 0.5 - h * 0.5],
    boxSize: [w, h],
  };
}

/**
 * Compute a centered, aspect-preserving box for a Logo Reveal inside the
 * clamped width `[LOGO_BOX_MIN_W, LOGO_BOX_MAX_W]` and `LOGO_BOX_MAX_H`,
 * shared by `logoRevealInks` and `seedPourLogo` so dye and sharp pass agree
 * on every shape (PLAN 37x-12e-l).
 */
export function fitLogoBox(aspect: number, widthFraction: number): { boxMin: [number, number]; boxSize: [number, number] } {
  return fitBox(aspect, Math.min(LOGO_BOX_MAX_W, Math.max(LOGO_BOX_MIN_W, widthFraction)), LOGO_BOX_MAX_H);
}

/** Queue a full-resolution poured image (`injectImage`, already bottom-row-first from `uprightPicture`). */
export function seedPourImage(pixels: ImageData | PixelBytes, angle = 0): void {
  const w = pixels.width;
  const h = pixels.height;
  if (!(w > 0 && h > 0)) return;
  const { boxMin, boxSize } = fitBox(w / h, POUR_BOX_MAX_W, POUR_BOX_MAX_H);
  // Copy bytes so a reused buffer cannot mutate mid-upload.
  const copy = new Uint8ClampedArray(pixels.data);
  state.seed = {
    seq: nextSeq++,
    mode: 'image',
    pixels: { width: w, height: h, data: copy },
    flipY: false,
    angle: Number.isFinite(angle) ? angle : 0,
    boxMin,
    boxSize,
  };
  state.holding = false;
  state.active = true;
}

/** Queue a full-resolution Logo Reveal (`stepLogoReveal`, top-row-first `LogoArt`). */
export function seedPourLogo(art: LogoArt, widthFraction = 0.56, angle = 0): void {
  if (!art.source && !art.pixels) return;
  const { boxMin, boxSize } = fitLogoBox(art.aspect, widthFraction);
  state.seed = {
    seq: nextSeq++,
    mode: 'logo',
    logo: art,
    flipY: true,
    angle: Number.isFinite(angle) ? angle : 0,
    boxMin,
    boxSize,
  };
  state.holding = true;
  state.active = true;
}

/** Update whether a Logo Reveal is currently on its thick hold pad (`phase === 'hold'`). */
export function setPourLogoHolding(holding: boolean): void {
  if (state.seed?.mode === 'logo') state.holding = holding;
}

/** Mark the active pour as fully dissolved into the underlying fluid (called by `WebGPUPourMapPass`). */
export function retirePourMap(seq: number): void {
  if (state.seed && state.seed.seq === seq) {
    state.active = false;
    state.holding = false;
  }
}

/** Immediately clear any active HD pour (e.g. plate clear / preset cut). */
export function clearPourMap(): void {
  if (!state.active && !state.seed) return;
  state.active = false;
  state.holding = false;
  state.seed = null;
  state.clearSeq++;
}

/** Fast check for `engine/frame/draw.ts` to decide whether the post chain needs to run. */
export function pourMapActive(): boolean {
  return state.active;
}

/** Read current pour state (zero allocations). */
export function readPourMapState(): Readonly<PourMapState> {
  return state;
}
