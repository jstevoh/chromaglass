/**
 * UI and settings helpers for the Lens Type picker and its dials (PLAN 31f-4).
 *
 * `VisualizerSettings` stores `lensType` as a stepped integer (`0` = `'classic'`,
 * `1` = `'standard'`, …) so MIDI learn, presets, `sanitizePatch` and
 * `blendLooks` handle it uniformly with `spinAuto` and `kaleidoscope`.
 * Index `0` is always `'classic'`, guaranteeing every preset saved before
 * `31f-4` reads as Classic overhead / today's camera.
 *
 * Kept free of runtime imports from `./lens` (type-only import stripped by
 * Node) because `midi.ts`, `readout.ts`, `settingGate.ts` and
 * `sanitizeSettings.ts` are loaded directly under `node --experimental-strip-types`.
 * When `31f-2` / `31f-3` add new lens specs to `src/lib/lens.ts`, register
 * their entries in `LENS_CATALOG` below (`31f-4b`).
 */

import type { LensTypeId } from './lens.ts';

export interface LensTypeOption {
  index: number;
  id: LensTypeId;
  label: string;
  isPrism: boolean;
  legacy: boolean;
}

const LENS_CATALOG: readonly Omit<LensTypeOption, 'index'>[] = [
  { id: 'classic', label: 'Classic', isPrism: false, legacy: true },
  { id: 'standard', label: 'Standard 50 mm', isPrism: false, legacy: false },
];

/** Ordered Lens Type IDs: index 0 is always `'classic'`, keeping today's look. */
export const LENS_TYPE_IDS: readonly LensTypeId[] = LENS_CATALOG.map((e) => e.id);

export const LENS_TYPE_MAX = Math.max(1, LENS_TYPE_IDS.length - 1);

/** UI options for the Lens Type picker on the desks, Settings sheet, and phone. */
export const LENS_TYPE_OPTIONS: readonly LensTypeOption[] = LENS_CATALOG.map((e, index) => ({
  ...e,
  index,
}));

/** Resolve a numeric setting index (or legacy string ID) to a valid index. */
export function lensTypeIndex(v: number | string | undefined): number {
  if (typeof v === 'string') {
    const idx = LENS_TYPE_IDS.indexOf(v as LensTypeId);
    return idx >= 0 ? idx : 0;
  }
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  const r = Math.round(v);
  return r < 0 ? 0 : r >= LENS_TYPE_IDS.length ? LENS_TYPE_IDS.length - 1 : r;
}

/** Resolve a numeric setting index (or string ID) to a `LensTypeId`. */
export function lensTypeIdAt(v: number | string | undefined): LensTypeId {
  return LENS_TYPE_IDS[lensTypeIndex(v)] ?? 'classic';
}

/** Cycle to the next Lens Type index (for the `'lens-type'` MIDI action). */
export function nextLensTypeIndex(v: number | undefined): number {
  return (lensTypeIndex(v) + 1) % LENS_TYPE_IDS.length;
}

/** Human-readable label for a `lensType` setting value. */
export function lensTypeLabelAt(v: number | string | undefined): string {
  return LENS_TYPE_OPTIONS[lensTypeIndex(v)]?.label ?? 'Classic';
}

/** True when `lensType` selects the legacy `'classic'` lens (no-op on today's look). */
export function isClassicLensType(v: number | string | undefined): boolean {
  return LENS_TYPE_OPTIONS[lensTypeIndex(v)]?.legacy ?? true;
}

/** True when `lensType` selects a multi-facet prism attachment. */
export function isPrismLensType(v: number | string | undefined): boolean {
  return LENS_TYPE_OPTIONS[lensTypeIndex(v)]?.isPrism ?? false;
}

/** Convert `lensFNumber` (`0` = nominal) to the optional `fNumber` override for `lib/lens.ts`. */
export function lensFNumberArg(v: number | undefined): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
}

/** Scale `chromaticAberration` by `lensDispersion` for non-classic lenses; classic stays untouched. */
export function lensChromaticArg(
  chromaticAberration: number | undefined,
  lensDispersion: number | undefined,
  lensType: number | string | undefined,
): number {
  const base = chromaticAberration ?? 0;
  if (isClassicLensType(lensType)) return base;
  const disp = typeof lensDispersion === 'number' && Number.isFinite(lensDispersion) ? Math.max(0, lensDispersion) : 1;
  return base * disp;
}
