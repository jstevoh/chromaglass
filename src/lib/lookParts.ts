/**
 * What a look's five parts are right now, for a picker to show (PLAN 59-54).
 *
 * Each part is the one set by hand in the look's settings (lib/lookBuild.ts)
 * or, where that is empty, the look's own: a built-in's tables, and for a
 * saved copy its origin's. Read from the settings and the tables alone, never
 * from what an engine has recorded (lookOrigin.ts, plateAreas.ts): the page
 * draws before the plate's frame takes a change up, and a plate in a worker
 * records in the worker, where the page cannot look.
 *
 * Apart from lookBuild.ts because types.ts spreads that file's defaults, and
 * the tables here reach the presets, which reach types.ts.
 */
import { lookBuildOf, type LookBuildSettings } from './lookBuild';
import { lookOrigin } from './lookOrigin';
import { PRESET_AREAS, type PlateArea } from './plateAreas';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS } from '../presetPlate';

export interface LookPartsShown {
  dyes: readonly number[];
  pours: readonly string[];
  liquids: readonly string[];
  areas: readonly PlateArea[];
  /** The built-in whose picture it opens on; '' for a look with none of its own (five plain pools). */
  opening: string;
  /** Which of them were set by hand. */
  byHand: { dyes: boolean; pours: boolean; liquids: boolean; areas: boolean; opening: boolean };
}

const own = <T,>(table: Record<string, T>, id: string): T | undefined => table[id] ?? table[lookOrigin(id)];

export function lookPartsShown(lookId: string | null | undefined, settings: Partial<LookBuildSettings>): LookPartsShown {
  const id = lookId ?? '';
  const b = lookBuildOf(settings);
  const origin = lookOrigin(id);
  // A named picture's areas are the look's when it makes none by hand (plateAreas.ts).
  const ownAreas = (b.opening ? PRESET_AREAS[b.opening] : own(PRESET_AREAS, id)) ?? [];
  return {
    dyes: b.dyes ?? own(PRESET_CONTRACTS, id) ?? [],
    pours: b.pours ?? own(PRESET_INJECT_STYLES, id) ?? ['drop'],
    liquids: b.liquids ?? own(PRESET_LIQUIDS, id) ?? [],
    areas: b.areas ?? ownAreas,
    opening: b.opening ?? (origin.startsWith('user-') ? '' : origin),
    byHand: { dyes: !!b.dyes, pours: !!b.pours, liquids: !!b.liquids, areas: !!b.areas, opening: !!b.opening },
  };
}
