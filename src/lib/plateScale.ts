import type { PlateScale, VisualizerSettings } from '../types.ts';

/**
 * Two discrete plate scales — Regular and Macro — each with a short 1× to 2×
 * zoom inside it (PLAN 58-1).
 *
 * The engine keeps reading `macroZoom` as the magnification it always has:
 * Regular at zoom z drives `macroZoom = z` (1..2), and Macro at zoom z drives
 * `macroZoom = 8z` (8..16, today's closeup until 58-3 gives Macro its own
 * solver). Going between Regular and Macro is a cut, never a ramp through the
 * 2× to 8× gap that neither scale draws well.
 *
 * Every surface (settings, desks, MIDI, remote, phone, presets, sequencer,
 * Lucky) reads and writes through these helpers so the two values stay
 * coupled in one place instead of drifting apart.
 */

export const SCALE_ZOOM_MIN = 1;
export const SCALE_ZOOM_MAX = 2;
/** Magnification factor of Macro zoom 1× on today's single-solver engine. */
export const MACRO_BASE_ZOOM = 8;
/** Multiplicative step for + / − and wheel inside a mode (1 → 1.2 → 1.44 → 1.73 → 2). */
export const SCALE_ZOOM_STEP = 1.2;

export type ScaleState = Pick<Partial<VisualizerSettings>, 'plateScale' | 'macroZoom'>;

export interface ScalePatch {
  plateScale: PlateScale;
  macroZoom: number;
  macroMode: boolean;
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

/** Hold a short control zoom to [1, 2]. */
export function clampScaleZoom(z: number): number {
  if (!Number.isFinite(z)) return SCALE_ZOOM_MIN;
  return Math.max(SCALE_ZOOM_MIN, Math.min(SCALE_ZOOM_MAX, z));
}

/** Which scale a settings snapshot is in, inferring from `macroZoom` when `plateScale` is absent. */
export function plateScaleOf(s: ScaleState | undefined): PlateScale {
  if (s?.plateScale === 'macro' || s?.plateScale === 'regular') return s.plateScale;
  return (s?.macroZoom ?? 1) > SCALE_ZOOM_MAX ? 'macro' : 'regular';
}

/** The 1×..2× zoom inside the current scale. */
export function scaleZoomOf(s: ScaleState | undefined): number {
  const scale = plateScaleOf(s);
  const mz = typeof s?.macroZoom === 'number' && Number.isFinite(s.macroZoom)
    ? s.macroZoom
    : (scale === 'macro' ? MACRO_BASE_ZOOM : SCALE_ZOOM_MIN);
  return round2(clampScaleZoom(scale === 'macro' ? mz / MACRO_BASE_ZOOM : mz));
}

/** The engine's `macroZoom` for a scale and its 1×..2× control zoom. */
export function macroZoomForScale(scale: PlateScale, zoom: number): number {
  const z = round2(clampScaleZoom(zoom));
  return scale === 'macro' ? round2(MACRO_BASE_ZOOM * z) : z;
}

/** Hold an engine `macroZoom` strictly inside `scale` (Regular 1..2, Macro 8..16). */
export function clampZoomToScale(scale: PlateScale, rawMacroZoom: number): number {
  const lo = scale === 'macro' ? MACRO_BASE_ZOOM : SCALE_ZOOM_MIN;
  const hi = scale === 'macro' ? MACRO_BASE_ZOOM * SCALE_ZOOM_MAX : SCALE_ZOOM_MAX;
  if (!Number.isFinite(rawMacroZoom)) return lo;
  return round2(Math.max(lo, Math.min(hi, rawMacroZoom)));
}

/** Patch setting the 1×..2× zoom inside the current scale (never crosses modes). */
export function withScaleZoom(s: ScaleState | undefined, zoom: number): ScalePatch {
  const plateScale = plateScaleOf(s);
  const macroZoom = macroZoomForScale(plateScale, zoom);
  return { plateScale, macroZoom, macroMode: macroZoom > 1.05 };
}

/** Patch switching between Regular and Macro as a cut, preserving the 1×..2× zoom inside the mode. */
export function withPlateScale(s: ScaleState | undefined, plateScale: PlateScale): ScalePatch {
  const macroZoom = macroZoomForScale(plateScale, scaleZoomOf(s));
  return { plateScale, macroZoom, macroMode: macroZoom > 1.05 };
}

/** Step the 1×..2× zoom inside the current mode (+ / − keys, chip buttons, mouse wheel). */
export function stepScaleZoom(s: ScaleState | undefined, dir: 1 | -1, amount = 1): ScalePatch {
  const plateScale = plateScaleOf(s);
  const z = scaleZoomOf(s);
  const next = z * Math.pow(dir > 0 ? SCALE_ZOOM_STEP : 1 / SCALE_ZOOM_STEP, amount);
  const macroZoom = macroZoomForScale(plateScale, next);
  return { plateScale, macroZoom, macroMode: macroZoom > 1.05 };
}

/**
 * Map a saved look or built-in preset into `(plateScale, macroZoom, macroMode)`.
 *
 * When `plateScale` is absent:
 * - `macroZoom <= 2` loads as Regular at that zoom (clamped to 1..2).
 * - `macroZoom > 2` loads as Macro at `macroZoom / 8` (clamped to 1..2).
 */
export function migrateLegacyScale(raw: { plateScale?: unknown; macroZoom?: unknown; macroMode?: unknown }): ScalePatch {
  const mz = typeof raw.macroZoom === 'number' && Number.isFinite(raw.macroZoom) ? raw.macroZoom : SCALE_ZOOM_MIN;
  if (raw.plateScale === 'regular' || raw.plateScale === 'macro') {
    const scale: PlateScale = raw.plateScale;
    const z = scale === 'macro' ? mz / MACRO_BASE_ZOOM : mz;
    const macroZoom = macroZoomForScale(scale, z);
    return { plateScale: scale, macroZoom, macroMode: macroZoom > 1.05 };
  }
  if (mz > SCALE_ZOOM_MAX) {
    const macroZoom = macroZoomForScale('macro', mz / MACRO_BASE_ZOOM);
    return { plateScale: 'macro', macroZoom, macroMode: true };
  }
  const macroZoom = macroZoomForScale('regular', mz);
  return { plateScale: 'regular', macroZoom, macroMode: macroZoom > 1.05 };
}

/** True when a zoom jump crosses the Regular/Macro gap and must cut in one frame rather than ramp. */
export function isScaleCut(fromZoom: number, toZoom: number): boolean {
  return (fromZoom <= 2.5 && toZoom >= 7) || (fromZoom >= 7 && toZoom <= 2.5);
}
