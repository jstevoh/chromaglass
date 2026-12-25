/**
 * The parts of a look a person picks when building one (PLAN 59-54).
 *
 * What was asked. The owner, 2026-12-24: "Users should be able to access
 * everything for building their looks". Read off the code, a built-in look is
 * its settings plus five things written under its id that no control reached:
 * the dyes it works in (its contract), the styles its drops are poured in, the
 * liquids on its dish, the areas of the dish its hands work in, and the
 * picture it opens on. A saved look carried the first three as it found them
 * and the last two only by being a copy (lib/lookOrigin.ts, 59-53). "New"
 * cleared the plate and kept whatever the last look had of all five. So a look
 * could be copied and turned, and could not be built.
 *
 * What this is. Five settings, each a short string, each empty by default:
 *
 *   lookDyes     "2,7,12"            entries of the palette, in the look's order
 *   lookPours    "pour,drop"         the styles the automation's drops fall in
 *   lookLiquids  "water,water,soap"  the bottles laid on the dish and topped up
 *                                    (a bottle named twice is poured twice as often)
 *   lookAreas    "0.26,0.34,0.15,glycerine,mid,1+3;..."  or "none"
 *                                    each area's middle and radius (fractions of
 *                                    the plate), liquid, part of the music and
 *                                    dyes (places in the look's dyes)
 *   lookOpening  "galaxy"            the built-in whose opening picture it lays
 *
 * Empty means "as the look has it": a built-in's own tables, a saved look's
 * file, a copy's origin. So every look made before this plays as it did, and a
 * look that sets one part keeps the others.
 *
 * Why settings, and not more of a saved look's extras (engine/messages.ts
 * PresetExtras). A setting already reaches everything a look reaches: a saved
 * look's file, a sequence's stage, the wall's copy, the projector window, the
 * plate's worker, Undo, the phone. The extras reach an engine only when a look
 * is applied, and only from a saved look; nothing changes them on a live
 * plate, and a built-in has none, so a picker over them would have needed a
 * new act through every engine and a second place to save from. Why strings:
 * a setting is a number, a word or a colour everywhere it is cleaned, faded
 * and compared (lib/sanitizeSettings.ts), and a list would be the first that
 * is not.
 *
 * What a setting cannot do is say which look it is for at the moment a look is
 * applied: the app lays the plate before the look's settings reach the engine
 * (engine/lay.ts on the ferrofluid). So these ride with the ferrofluid's
 * amount in the look's phase (`lookPhase` here, sim/frameTypes.ts LookPhase),
 * which is handed to every act that lays or hands over a look.
 */
import { DEFAULT_LIQUID_TYPES } from '../bottles.ts';
import type { AreaBand, PlateArea } from './plateAreas.ts';

/*
  How many dyes the palette holds (constants.ts PALETTE). Written here and not
  imported: types.ts spreads this file's defaults, the node harnesses load
  types.ts as it stands, and constants.ts reaches the dice. `npm run lookbuild`
  holds the two numbers equal.
*/
export const PALETTE_SIZE = 24;

export interface LookBuildSettings {
  lookDyes: string;     // the look's dyes, palette entries "2,7,12"; '' the look's own
  lookPours: string;    // the pour styles, "pour,drop"; '' the look's own
  lookLiquids: string;  // the dish's liquids, "water,soap"; '' the look's own
  lookAreas: string;    // the dish's areas, or "none"; '' the look's own
  lookOpening: string;  // the built-in whose opening picture it lays; '' the look's own
}

export const LOOK_BUILD_DEFAULTS: LookBuildSettings = { lookDyes: '', lookPours: '', lookLiquids: '', lookAreas: '', lookOpening: '' };

export const LOOK_BUILD_KEYS = ['lookDyes', 'lookPours', 'lookLiquids', 'lookAreas', 'lookOpening'] as const;

/** The styles a look's drops fall in: every one a built-in names (`npm run lookbuild` holds the two lists equal). */
export const POUR_STYLES = ['drop', 'pour', 'streak', 'spray', 'splatter'] as const;
export const POUR_STYLE_NAMES: Record<string, string> = { drop: 'Drop', pour: 'Pour', streak: 'Streak', spray: 'Spray', splatter: 'Splat' };

/** The parts of the music an area can take, with the words the sheet uses for them. */
export const AREA_BANDS: readonly AreaBand[] = ['bass', 'mid', 'treble', 'any'];
export const AREA_BAND_NAMES: Record<AreaBand, string> = { bass: 'Bass', mid: 'Mids', treble: 'Hats', any: 'Any' };

/*
  The most of each. Dyes: the longest built-in contract is 7, and the working
  palette is drawn from the first few, so more only dilutes it. Liquids: the
  list is a bag the doses are drawn from, and six covers every built-in with
  room to weight one. Areas: the fullest built-in dish has four; past six the
  smallest area that still holds a pool no longer fits apart from the others.
*/
export const MAX_LOOK_DYES = 8;
export const MAX_LOOK_LIQUIDS = 6;
export const MAX_LOOK_AREAS = 6;
/** An area's radius, as a share of the plate's width: the smallest built-in pool to the largest. */
export const AREA_R_MIN = 0.05;
export const AREA_R_MAX = 0.3;

const LIQUID_IDS = new Set(DEFAULT_LIQUID_TYPES.map(l => l.id));
const STYLES = new Set<string>(POUR_STYLES);
const BANDS = new Set<string>(AREA_BANDS);

/** What the five strings say, each part null where the look keeps its own. */
export interface LookBuild {
  dyes: number[] | null;
  pours: string[] | null;
  liquids: string[] | null;
  /** An empty list: no areas at all. */
  areas: PlateArea[] | null;
  opening: string | null;
}

const words = (s: unknown): string[] => (typeof s === 'string' && s ? s.split(',') : []);

export function parseLookDyes(s: unknown): number[] | null {
  const out = words(s).map(Number);
  return out.length >= 1 && out.length <= MAX_LOOK_DYES && out.every(i => Number.isInteger(i) && i >= 0 && i < PALETTE_SIZE) ? out : null;
}

export function parseLookPours(s: unknown): string[] | null {
  const out = words(s);
  return out.length >= 1 && out.length <= POUR_STYLES.length && out.every(w => STYLES.has(w)) ? out : null;
}

export function parseLookLiquids(s: unknown): string[] | null {
  const out = words(s);
  return out.length >= 1 && out.length <= MAX_LOOK_LIQUIDS && out.every(w => LIQUID_IDS.has(w)) ? out : null;
}

// Four places: a built-in's finest is 0.5375, and a cell of the finest plate is 1/1024.
const num = (n: number) => String(Math.round(n * 10000) / 10000);

export function parseLookAreas(s: unknown): PlateArea[] | null {
  if (s === 'none') return [];
  if (typeof s !== 'string' || !s) return null;
  const out: PlateArea[] = [];
  for (const part of s.split(';')) {
    const f = part.split(',');
    if (f.length !== 6) return null;
    const [x, y, r] = f.slice(0, 3).map(Number);
    const dyes = f[5].split('+').map(Number);
    // Inside the dish: the plate is a disc, and a pool whose middle is off it is laid on nothing.
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1 && (x - 0.5) ** 2 + (y - 0.5) ** 2 <= 0.25)) return null;
    if (!(r >= AREA_R_MIN && r <= AREA_R_MAX) || !LIQUID_IDS.has(f[3]) || !BANDS.has(f[4])) return null;
    if (dyes.length < 1 || dyes.length > 3 || !dyes.every(d => Number.isInteger(d) && d >= 0 && d <= MAX_LOOK_DYES)) return null;
    out.push({ x, y, r, liquid: f[3], band: f[4] as AreaBand, dye: dyes[0], dyes });
  }
  return out.length >= 1 && out.length <= MAX_LOOK_AREAS ? out : null;
}

// An area that names no family lays its dye and the one after it (plateAreas.ts areaFamily), so that is what is written.
export const formatLookAreas = (areas: readonly PlateArea[]): string =>
  areas.length === 0 ? 'none' : areas.map(a => [num(a.x), num(a.y), num(a.r), a.liquid, a.band, (a.dyes && a.dyes.length ? a.dyes : [a.dye, a.dye + 1]).join('+')].join(',')).join(';');

/** A built-in's id, by its shape; a look that is gone lays as a plain plate (presetPlate.ts plateLook). */
export const parseLookOpening = (s: unknown): string | null => (typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,47}$/.test(s) ? s : null);

/** Whether a value may be kept for one of the five keys ('' always may). */
export function validLookBuild(key: string, value: string): boolean {
  if (value === '') return true;
  switch (key) {
    case 'lookDyes': return !!parseLookDyes(value);
    case 'lookPours': return !!parseLookPours(value);
    case 'lookLiquids': return !!parseLookLiquids(value);
    case 'lookAreas': return !!parseLookAreas(value);
    case 'lookOpening': return !!parseLookOpening(value);
    default: return false;
  }
}

export const isLookBuildKey = (key: string): key is keyof LookBuildSettings => (LOOK_BUILD_KEYS as readonly string[]).includes(key);

/** The five strings of a look's settings, read. */
export const lookBuildOf = (s: Partial<LookBuildSettings> | null | undefined): LookBuild => ({
  dyes: parseLookDyes(s?.lookDyes),
  pours: parseLookPours(s?.lookPours),
  liquids: parseLookLiquids(s?.lookLiquids),
  areas: parseLookAreas(s?.lookAreas),
  opening: parseLookOpening(s?.lookOpening),
});

/** The five strings alone, each '' where the settings say nothing: what the projector window hands its plate with a look. */
export const lookParts = (s: Partial<LookBuildSettings>): LookBuildSettings => ({
  lookDyes: s.lookDyes ?? '', lookPours: s.lookPours ?? '', lookLiquids: s.lookLiquids ?? '', lookAreas: s.lookAreas ?? '', lookOpening: s.lookOpening ?? '',
});

/**
 * What a look asks of the plate before its settings arrive: its ferrofluid
 * (how much, at what size), how its opening picture is set down (Opening
 * Variety and Same Opening, PLAN 59-55) and the five parts above. The app hands this to
 * every act that lays or hands over a look (handle.ts applyPreset, handoff).
 */
export const lookPhase = (s: Partial<LookBuildSettings> & { phaseAmount?: number; phaseScale?: number; openingVariety?: number; openingSame?: boolean }) => ({
  phaseAmount: s.phaseAmount ?? 0,
  phaseScale: s.phaseScale ?? 0.4,
  openingVariety: s.openingVariety ?? 0,
  openingSame: !!s.openingSame,
  ...lookParts(s),
});
