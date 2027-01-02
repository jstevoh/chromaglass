/**
 * Mirror fold limits for the kaleidoscope (`kaleidoscope` setting).
 *
 * The display shader (`src/gpu/wgsl/plate/mirrors.ts` and `plateFields.ts`,
 * `kaleido`: `0 = off, else 2..12`) has always folded up to 12 wedges, but the
 * UI buttons, MIDI learn range, song-action dropdown and help text stopped at
 * 8 (PLAN 59-34). A 12-way Saffron Lace was the finest still in that round and
 * could not be dialled from any surface.
 *
 * Kept here with no imports so the shader uniform packer, MIDI/pin registry,
 * song shows, desks, Settings and phone all read one limit without pulling
 * `src/gpu` into UI code or needing a build step under Node strip-types.
 */

export const KALEIDO_MIN_FOLDS = 2;
export const KALEIDO_MAX_FOLDS = 12;
export const KALEIDO_FOLD_STEP = 2;

/** Every fold count offered by the picker: Off (0), then even counts from 2 to 12. */
export const KALEIDO_FOLD_OPTIONS: readonly number[] = Array.from(
  { length: Math.floor(KALEIDO_MAX_FOLDS / KALEIDO_FOLD_STEP) + 1 },
  (_, i) => i * KALEIDO_FOLD_STEP,
);
