import {
  DEFAULT_SETTINGS,
  DEFAULT_LIQUID_TYPES,
  BLEND_MODES,
  LED_MODES,
  MACRO_CAMERA_MODES,
  PLATE_SCALES,
  ON_NEW_SONG_MODES,
  LOOK_SHUFFLE_MODES,
  GO_ON_MODES,
  MIX_BLENDS,
  VISCOSITY_MODES,
  AUDIO_FEATURES,
  RENDER_STYLES,
  STOCK_TYPES,
  PHYSICS_LENS_TYPES,
  FALLOFF_MODES,
  type AudioFeature,
  type SceneMapping,
  type VisualizerSettings,
  type SimResolution,
} from '../types.ts';
import { PIN_RANGE, onStep } from './deskPins.ts';
import { SETTING_TRAVEL } from './sceneMap.ts';
import { isAreaTarget, cleanPlace, CORD_MASTERS, HAND_VOLUME_MAX } from './areaCords.ts';
import { MUSIC_ROLES, type CordMaster } from '../types';
import { VALID_MOIRE_SHEETS } from './moire.ts';
import { VALID_CUT_KINDS } from './cutGels.ts';
import { VALID_SLIT_SHAPES } from './slitScan.ts';
import { isLookBuildKey, validLookBuild } from './lookBuild.ts';
import { LENS_TYPE_IDS, lensTypeIndex } from './lensUi.ts';
import { MACRO_BASE_ZOOM, SCALE_ZOOM_MAX } from './plateScale.ts';
import { ROCK_STYLES } from './rockStyles.ts';
import { DROP_MOVE_IDS } from './dropMoves.ts';
import { idIn } from './strangerFile.ts';

const VALID_VISCOSITY = new Set<string>(VISCOSITY_MODES);
const VALID_BLEND_MODE = new Set<string>(BLEND_MODES);
const VALID_LED_MODE = new Set<string>(LED_MODES);
const VALID_MACRO_CAMERA = new Set<string>(MACRO_CAMERA_MODES);
const VALID_ROCK_STYLE = new Set<string>(ROCK_STYLES);
const VALID_DROP_MOVE = new Set<string>(DROP_MOVE_IDS);
const VALID_PLATE_SCALE = new Set<string>(PLATE_SCALES);
const VALID_ON_NEW_SONG = new Set<string>(ON_NEW_SONG_MODES);
const VALID_LOOK_SHUFFLE = new Set<string>(LOOK_SHUFFLE_MODES);
const VALID_GO_ON = new Set<string>(GO_ON_MODES);
const VALID_ROW_BLEND = new Set<string>(MIX_BLENDS);
const VALID_LIQUIDS = new Set<string>(DEFAULT_LIQUID_TYPES.map(l => l.id));
const VALID_AUDIO_FEATURES = new Set<string>(AUDIO_FEATURES);
const VALID_RENDER_STYLE = new Set<string>(RENDER_STYLES);
// The audio slots are the default's own, so a slot added to AudioMappings is kept too.
type AudioSlot = 'velocity' | 'density' | 'color' | 'rotation';
const AUDIO_SLOTS = Object.keys(DEFAULT_SETTINGS.audioMappings) as AudioSlot[];

// The numeric settings PIN_RANGE does not have, and the two it has narrower than
// what the app itself writes; these win over it. macroZoom keeps its full engine domain (1..16) here so saved Macro looks and
// legacy zooms > 2 survive sanitization before migration (PLAN 58-1), while
// PIN_RANGE exposes the 1..2 control range inside each scale. stockType's cap
// is the stock list's own length, so a stock added there is kept here too.
const EXTRA_NUMERIC_RANGES: Record<string, { min: number; max: number; step?: number }> = {
  stockType: { min: 0, max: STOCK_TYPES.length - 1, step: 1 },
  physicsLensType: { min: 0, max: PHYSICS_LENS_TYPES.length - 1, step: 1 },
  falloffMode: { min: 0, max: FALLOFF_MODES.length - 1, step: 1 },
  macroZoom: { min: 1, max: MACRO_BASE_ZOOM * SCALE_ZOOM_MAX },
  // The song title's three dials are drawn by the title's own panel, not the
  // registry, so a file could give one 1e308 (PLAN 61b-1): 0 to 1, as there.
  inkTitleSize: { min: 0, max: 1 },
  inkTitleY: { min: 0, max: 1 },
  inkTitleSweep: { min: 0, max: 1 },
  // The dial stops at 1.2, and the Sunburst stage of the shipped Fillmore East
  // asks for 1.3. A stage used to be read unclamped, so a copy of it saved as a
  // file must still come back as it was, without moving the dial's own travel.
  dyeBudget: { min: 0.1, max: 1.3 },
};

/**
 * What a cord may carry (types.ts `SceneMapping`), and nothing else. A cord is
 * copied whole once its fields are known to be good, and a field nobody asked
 * about was copied with it: a file could keep a megabyte of anything on a look
 * that way, for as long as the look was kept (PLAN 61b-1). `readingFade` is
 * left out on purpose: it is the fade's own scratch (PLAN 38x-7), never saved
 * nor taken from outside.
 */
const CORD_FIELDS = ['source', 'feature', 'setting', 'depth', 'layer', 'area', 'mode', 'gain', 'band', 'threshold', 'attack', 'release',
  'size', 'volume', 'drops', 'wander', 'at', 'bottle', 'masters', 'role', 'liquid'] as const satisfies readonly Exclude<keyof SceneMapping, 'readingFade'>[];
/** The highest plate a cord may name. The app has two; the rest is room for more. */
const CORD_LAYER_MOST = 7;

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Sanitize an incoming patch against the settings registry (DEFAULT_SETTINGS).
 *
 * S14n / PLAN.md §14n:
 * - Drops unknown keys
 * - Enforces default's typeof
 * - Rejects non-finite numbers (NaN, Infinity)
 * - Clamps finite numbers to the setting's valid min..max range (and respects step if defined)
 * - Restricts strings to known enums or valid bounded formats
 * - Keeps simResolution as 'auto' or integer grid between 64 and 2048
 * - Validates audioMappings and sceneMappings structure
 */
export function sanitizePatch(raw: unknown): Partial<VisualizerSettings> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const patch = raw as Record<string, unknown>;
  const out: Partial<VisualizerSettings> = {};

  for (const [key, value] of Object.entries(patch)) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) continue; // Drop unknown and inherited keys
    const def = (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[key];

    // Special case: simResolution ('auto' | number)
    if (key === 'simResolution') {
      if (value === 'auto') {
        out.simResolution = 'auto';
      } else if (typeof value === 'number' && Number.isFinite(value) && value >= 64 && value <= 2048) {
        out.simResolution = Math.round(value);
      }
      continue;
    }

    // Special case: lensType accepts either its stepped index or a LensTypeId string from older/hand-edited JSON
    if (key === 'lensType') {
      if (typeof value === 'string') {
        if ((LENS_TYPE_IDS as readonly string[]).includes(value)) out.lensType = lensTypeIndex(value);
        continue;
      }
    }

    // Number settings
    if (typeof def === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) continue; // Drop NaN, Infinity, strings, etc.
      const spec = EXTRA_NUMERIC_RANGES[key] ?? PIN_RANGE.get(key);
      if (spec) {
        let clamped = Math.max(spec.min, Math.min(spec.max, value));
        if (spec.step) clamped = onStep(spec, clamped);
        (out as Record<string, unknown>)[key] = clamped;
      } else {
        (out as Record<string, unknown>)[key] = value;
      }
      continue;
    }

    // Boolean settings
    if (typeof def === 'boolean') {
      if (typeof value === 'boolean') {
        (out as Record<string, unknown>)[key] = value;
      }
      continue;
    }

    // String settings
    if (typeof def === 'string') {
      if (typeof value !== 'string') continue;
      if (key === 'viscosity') {
        if (VALID_VISCOSITY.has(value)) out.viscosity = value as VisualizerSettings['viscosity'];
      } else if (key === 'blendMode') {
        if (VALID_BLEND_MODE.has(value)) out.blendMode = value as VisualizerSettings['blendMode'];
      } else if (key === 'ledMode') {
        if (VALID_LED_MODE.has(value)) out.ledMode = value as VisualizerSettings['ledMode'];
      } else if (key === 'moireSheetA' || key === 'moireSheetB') {
        if (VALID_MOIRE_SHEETS.has(value)) (out as Record<string, unknown>)[key] = value;
      } else if (key === 'cutKind') {
        if (VALID_CUT_KINDS.has(value)) out.cutKind = value;
      } else if (key === 'slitShape') {
        if (VALID_SLIT_SHAPES.has(value)) out.slitShape = value;
      } else if (key === 'macroCamera') {
        if (VALID_MACRO_CAMERA.has(value)) out.macroCamera = value as VisualizerSettings['macroCamera'];
      } else if (key === 'rockStyle') {
        if (VALID_ROCK_STYLE.has(value)) out.rockStyle = value as VisualizerSettings['rockStyle'];
      } else if (key === 'dropMove') {
        if (VALID_DROP_MOVE.has(value)) out.dropMove = value as VisualizerSettings['dropMove'];
      } else if (key === 'plateScale') {
        if (VALID_PLATE_SCALE.has(value)) out.plateScale = value as VisualizerSettings['plateScale'];
      } else if (key === 'onNewSong') {
        if (VALID_ON_NEW_SONG.has(value)) out.onNewSong = value as VisualizerSettings['onNewSong'];
      } else if (key === 'lookShuffle') {
        if (VALID_LOOK_SHUFFLE.has(value)) out.lookShuffle = value as VisualizerSettings['lookShuffle'];
      } else if (key === 'goOn') {
        if (VALID_GO_ON.has(value)) out.goOn = value as VisualizerSettings['goOn'];
      } else if (key.endsWith('Blend')) {
        if (VALID_ROW_BLEND.has(value)) (out as Record<string, unknown>)[key] = value;
      } else if (key === 'paperA' || key === 'paperB' || key === 'ledColor' || key === 'clearFilmDyeColor') {
        if (HEX_COLOR_REGEX.test(value)) (out as Record<string, unknown>)[key] = value;
      } else if (key === 'inkTitleColor') {
        // '' is the look's own first colour (PLAN 37x-10), else a colour.
        if (value === '' || HEX_COLOR_REGEX.test(value)) out.inkTitleColor = value;
      } else if (key === 'mixOrder') {
        if (value.length <= 64 && /^[a-z ]+$/.test(value)) out.mixOrder = value;
      } else if (key === 'lensOwn') {
        // An own lens travels as its file entry (lib/lensFile.ts, PLAN 31f-5),
        // longer than the 64-character cap below; the frame reads it through
        // the same range holds as a file, so only its size and shape are kept here.
        if (value === '' || (value.length <= 2048 && value.startsWith('{'))) out.lensOwn = value;
      } else if (isLookBuildKey(key)) {
        // The parts of a look picked by hand (lib/lookBuild.ts): longer than the cap below, and held to what each can say.
        if (validLookBuild(key, value)) out[key] = value;
      } else if (key === 'renderStyle') {
        if (VALID_RENDER_STYLE.has(value)) out.renderStyle = value as VisualizerSettings['renderStyle'];
      } else if (value.length <= 64) {
        (out as Record<string, unknown>)[key] = value;
      }
      continue;
    }

    // Object settings: audioMappings
    if (key === 'audioMappings' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
      const am = value as Record<string, unknown>;
      const sanitizedAm: Partial<Record<AudioSlot, AudioFeature>> = {};
      for (const slot of AUDIO_SLOTS) {
        if (typeof am[slot] === 'string' && VALID_AUDIO_FEATURES.has(am[slot] as string)) {
          sanitizedAm[slot] = am[slot] as AudioFeature;
        }
      }
      if (Object.keys(sanitizedAm).length > 0) {
        out.audioMappings = { ...DEFAULT_SETTINGS.audioMappings, ...sanitizedAm };
      }
      continue;
    }

    // Object settings: sceneMappings
    if (key === 'sceneMappings' && Array.isArray(value)) {
      const validMappings = value.filter(m =>
        m && typeof m === 'object' && !Array.isArray(m) &&
        (m.source === undefined || idIn(m.source) !== undefined) &&
        idIn(m.feature) !== undefined &&
        typeof m.setting === 'string' &&
        /*
          A cord on a setting, or a cord aimed at an area with one of the
          hand's four acts there (lib/areaCords.ts, PLAN 25h). An area with
          a setting, or an act with no area, is neither, and is dropped
          rather than read as the other.
        */
        /*
          Or, with no area, one of the hand's acts on the whole plate (PLAN
          38v-1): the music's own hands are those.
        */
        (m.area === undefined
          ? Object.prototype.hasOwnProperty.call(SETTING_TRAVEL, m.setting) || isAreaTarget(m.setting)
          : Number.isInteger(m.area) && m.area >= 0 && m.area < 8 && isAreaTarget(m.setting)) &&
        typeof m.depth === 'number' && Number.isFinite(m.depth) &&
        (m.layer === undefined || m.layer === 'all' || (typeof m.layer === 'number' && Number.isFinite(m.layer))) &&
        (m.mode === undefined || m.mode === 'follow' || m.mode === 'gate') &&
        (m.band === undefined || (Array.isArray(m.band) && m.band.length === 2 &&
          typeof m.band[0] === 'number' && typeof m.band[1] === 'number' &&
          Number.isFinite(m.band[0]) && Number.isFinite(m.band[1]) &&
          m.band[0] > 0 && m.band[1] > m.band[0])) &&
        [m.gain, m.threshold, m.attack, m.release, m.size, m.volume, m.drops, m.wander, m.bottle].every(v => v === undefined || (typeof v === 'number' && Number.isFinite(v)))
      ).map(m => {
        const out = Object.fromEntries(Object.entries(m).filter(([k]) => (CORD_FIELDS as readonly string[]).includes(k))) as unknown as SceneMapping;
        out.depth = Math.max(-100, Math.min(100, m.depth));
        if (typeof m.layer === 'number') out.layer = Math.max(0, Math.min(CORD_LAYER_MOST, Math.round(m.layer)));
        if (m.gain !== undefined) out.gain = Math.max(0, Math.min(10, m.gain));
        if (m.band !== undefined) {
          const lo = Math.max(20, Math.min(20000, m.band[0]));
          const hi = Math.max(lo + 1, Math.min(20000, m.band[1]));
          out.band = [lo, hi];
        }
        // The gate's three, each in its range: a threshold is a share of the reading, the times are seconds.
        if (m.threshold !== undefined) out.threshold = Math.max(0, Math.min(1, m.threshold));
        if (m.attack !== undefined) out.attack = Math.max(0, Math.min(10, m.attack));
        if (m.release !== undefined) out.release = Math.max(0, Math.min(10, m.release));
        // How a hand acts (38v-1), each in its range; masters and a role only from their own lists.
        if (m.size !== undefined) out.size = Math.max(0.02, Math.min(1, m.size));
        if (m.volume !== undefined) out.volume = Math.max(0, Math.min(HAND_VOLUME_MAX, m.volume));
        if (m.drops !== undefined) out.drops = Math.max(1, Math.min(16, Math.round(m.drops)));
        if (m.wander !== undefined) out.wander = Math.max(0, Math.min(1, m.wander));
        if (m.at !== undefined) {
          const at = cleanPlace(m.at);
          if (at) out.at = at; else delete out.at;
        }
        if (m.bottle !== undefined) out.bottle = Math.max(-8, Math.min(8, Math.round(m.bottle)));
        if (m.masters !== undefined) {
          const ms = Array.isArray(m.masters) ? (m.masters as unknown[]).filter((k): k is CordMaster => CORD_MASTERS.some(c => c.key === k)) : [];
          if (ms.length) out.masters = [...new Set(ms)]; else delete out.masters;
        }
        if (m.role !== undefined && !(MUSIC_ROLES as readonly unknown[]).includes(m.role)) delete out.role;
        if (m.liquid !== undefined && !VALID_LIQUIDS.has(m.liquid)) delete out.liquid;
        return out;
      }).slice(0, 32);
      out.sceneMappings = validMappings;
      continue;
    }
  }

  return out;
}
