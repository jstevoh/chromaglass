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
 *
 * One picker holds both families (31f-4b), because a show has one lens in
 * front of it at a time and the owner picks it by name, not by which pass
 * draws it. Each entry says where its glass sits: a projector head lens acts
 * on the projected show, a camera lens on the Photograph style and the
 * closeup, and Classic on both. A projector lens picked while the camera is
 * on leaves the camera at Classic (the camera photographs the plate, not the
 * wall the projector throws it on), and a camera lens on the projected show
 * leaves the projector at Classic: never a 100 mm macro's numbers pushed
 * through the projector pass as though it were a head lens.
 *
 * The order is a stored index (presets, MIDI, cords), so it only ever grows
 * at the end: a new type is appended, never inserted.
 */

import type { LensTypeId } from './lens.ts';

/** Where a Lens Type's glass sits: in front of the projector, the camera, or (Classic) both. */
export type LensActsOn = 'both' | 'projector' | 'camera';

export interface LensTypeOption {
  index: number;
  id: LensTypeId;
  label: string;
  isPrism: boolean;
  legacy: boolean;
  actsOn: LensActsOn;
}

// Labels match `PROJECTOR_LENS_SPECS` / `CAMERA_LENS_SPECS` in lib/lens.ts
// (`npm run lenstypes` holds the two lists equal, since this file may not
// import lens.ts at run time).
const LENS_CATALOG: readonly Omit<LensTypeOption, 'index'>[] = [
  { id: 'classic', label: 'Classic', isPrism: false, legacy: true, actsOn: 'both' },
  { id: 'standard', label: 'Standard 50 mm', isPrism: false, legacy: false, actsOn: 'camera' },
  { id: 'fast', label: 'Fast', isPrism: false, legacy: false, actsOn: 'projector' },
  { id: 'dome_fisheye', label: 'Dome fisheye', isPrism: false, legacy: false, actsOn: 'projector' },
  { id: 'vintage_singlet', label: 'Vintage singlet', isPrism: false, legacy: false, actsOn: 'projector' },
  { id: 'prism', label: 'Prism attachment', isPrism: true, legacy: false, actsOn: 'projector' },
  { id: 'macro_1_1', label: 'Macro 1:1', isPrism: false, legacy: false, actsOn: 'camera' },
  { id: 'petzval_swirl', label: 'Petzval swirl', isPrism: false, legacy: false, actsOn: 'camera' },
  { id: 'anamorphic_2x', label: 'Anamorphic 2×', isPrism: false, legacy: false, actsOn: 'camera' },
  { id: 'tilt_shift', label: 'Tilt-shift', isPrism: false, legacy: false, actsOn: 'camera' },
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

/** The lens the projected show draws through: the pick if it is a projector lens, else Classic. */
export function projectorLensIdAt(v: number | string | undefined): LensTypeId {
  const opt = LENS_TYPE_OPTIONS[lensTypeIndex(v)];
  return opt && opt.actsOn !== 'camera' ? opt.id : 'classic';
}

/** The lens the camera pass draws through: the pick if it is a camera lens, else Classic. */
export function cameraLensIdAt(v: number | string | undefined): LensTypeId {
  const opt = LENS_TYPE_OPTIONS[lensTypeIndex(v)];
  return opt && opt.actsOn !== 'projector' ? opt.id : 'classic';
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

/** The projector lens's dials as `lib/lens.ts` reads them (`ProjectorLensDials`), structurally. */
export interface ProjectorDialsOut { fNumber?: number; distortion?: number; dispersion?: number; prismAngle?: number }

/**
 * The settings' lens dials into the projector pass's terms, filled in place
 * (the painter calls this sixty times a second; PLAN 31f-4b). The Prism Turn
 * is stored in degrees, as the desk, phone and MIDI show it, and the pass
 * turns its facets in radians. `npm run lenstypes` hands the lab what this
 * gives, so a slip in the conversion shows as copies turned the wrong way.
 */
export function projectorDialsInto(
  out: ProjectorDialsOut,
  s: { lensFNumber?: number; lensDistortion?: number; lensDispersion?: number; prismAngle?: number },
): ProjectorDialsOut {
  out.fNumber = lensFNumberArg(s.lensFNumber);
  out.distortion = s.lensDistortion ?? 1;
  out.dispersion = s.lensDispersion ?? 1;
  out.prismAngle = ((s.prismAngle ?? 0) * Math.PI) / 180;
  return out;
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
