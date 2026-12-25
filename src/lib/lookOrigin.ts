/**
 * The built-in look a saved look was made from (PLAN 59-53).
 *
 * What was asked. The owner, 2026-12-24: "are all elements of how we build
 * looks available to users?", then "Users should be able to access everything
 * for building their looks", and of the saved copies in the picture that came
 * with the answer, "Why is everything blurry that are saved?".
 *
 * A saved look keeps its settings, dyes, pour styles and liquids, but much of
 * what a built-in look is lives in code under its id: the picture it opens on
 * (sim/fluidSimulation.ts layLook), the dish's areas, the dye level that
 * picture is held at, its ferrofluid's pour, its dice, Chemical Garden's pump,
 * the melody's line, a stack's back look. A saved look has an id of its own, so
 * it opened on five plain pools, held another amount of dye and ran without the
 * rest: of the 69 looks, 59 open on a picture of their own.
 *
 * `fromPreset` was already kept in the file (lib/userPresets.ts) for the
 * areas. Everything that reads behaviour by a look's id reads it through
 * `lookOrigin` here, so a copy runs on its origin's code with its own settings.
 *
 * Registered wherever a saved look is read or made (userPresets.ts) and, in an
 * engine that holds no saved looks of its own (the plate's worker, the
 * projector window), from the look's extras (engine/acts.ts). No imports: it
 * sits under presets.ts, which nearly everything here reaches.
 */
const ORIGINS = new Map<string, string>();

/** Record (or clear when null/empty) the built-in look a saved look came from. */
export function registerSavedPresetOrigin(presetId: string | null | undefined, fromPreset: string | null | undefined): void {
  if (!presetId) return;
  const origin = typeof fromPreset === 'string' ? fromPreset.trim() : '';
  if (origin && !origin.startsWith('user-')) ORIGINS.set(presetId, origin);
  else ORIGINS.delete(presetId);
}

/** The built-in look whose code a look runs on: a saved look's origin, otherwise the look itself. */
export const lookOrigin = (id: string): string => ORIGINS.get(id) ?? id;

/*
  The opening picture a look was given by hand (PLAN 59-54).

  A look's opening picture is the lay written under a built-in's id (the case
  for it in sim/fluidSimulation.ts layLook), its dice and the angle its dish is
  set down at. A copy takes its origin's. A look built from a blank plate has
  no origin, and a copy may want another look's picture under its own dyes, so
  the picture can be named apart from the origin (`lookOpening` in a look's
  settings, lib/lookBuild.ts). Only the picture follows it: the pump, the
  melody's line and the stack's back stay the origin's.

  Kept by id beside the origins, and for the same reason: the lay is asked for
  by id, sometimes long after the look was laid (a lost device lays it again),
  so the answer has to be there whenever the id is asked about. The engine
  records it each time it lays or takes a look's settings (engine/build.ts),
  and clears it when the look names none.
*/
const OPENINGS = new Map<string, string>();

/** Record (or clear when empty) the look whose opening picture `presetId` lays. */
export function registerLookOpening(presetId: string | null | undefined, opening: string | null | undefined): void {
  if (!presetId) return;
  if (opening) OPENINGS.set(presetId, opening);
  else OPENINGS.delete(presetId);
}

/** The opening picture a look names by hand, if it names one. */
export const namedOpening = (id: string): string | undefined => OPENINGS.get(id);

/** The look whose opening picture `id` lays: the one it names, else its origin, else itself. */
export const lookOpening = (id: string): string => OPENINGS.get(id) ?? lookOrigin(id);
