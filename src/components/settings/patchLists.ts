import React from 'react';
import { SceneFeature, PatchSource, AudioFeature, SceneMapping, VisualizerSettings } from '../../types';
import { MODULATOR_FEATURES, modulatorLabel, type ModulatorSettingsSlice } from '../../lib/modulators';
import { SOURCE_NAMES, type BandSource } from '../../lib/audioFeatures';
import { HIT_FEATURES, HIT_FEATURE_LABELS } from '../../lib/hitSource';
import { NOTE_FEATURES, NOTE_FEATURE_LABELS } from '../../lib/noteVoices';
import { MUSIC_SOURCE_LABELS } from '../../lib/midi';
import { isAreaTarget } from '../../lib/areaCords';
import { PATCH_TARGETS } from '../../lib/sceneMap';
import { SETTINGS_SECTIONS } from '../../lib/settingsMap';
import type { SectionCtx } from './props';

/*
  What a patch can listen to and be plugged into (PLAN 19ai-9, moved from
  SettingsPanel.tsx verbatim). The patch bay reads all of it; Plate Spin's audio
  follow reads the sound's features too, which is why it is not in the bay's file.
*/

/** What the room can be read for, in the order they are worth reaching for. */
export const SCENE_FEATURES: [SceneFeature, string][] = [
  ['motion', 'How busy'],
  ['motionHighFreq', 'How sudden'],
  ['motionOverTime', 'How busy, lately'],
  ['crowd', 'How many'],
  ['spread', 'How spread out'],
  ['centroidX', 'Where — across'],
  ['centroidY', 'Where — up'],
  ['dirX', 'Which way — across'],
  ['dirY', 'Which way — up'],
  ['brightness', 'How light'],
  ['sceneHue', 'What colour'],
];

/** What the sound can be read for. The same features the four fixed selects use. */
export const AUDIO_FEATURES: [AudioFeature, string][] = [
  ['volume', 'How loud'],
  ['bass', 'Bass'],
  ['mid', 'Mid'],
  ['treble', 'Treble'],
  ['energy', 'Energy'],
  ['timbre', 'Timbre'],
  ['complexity', 'Complexity'],
];

/** What a patch can listen to, and what each one is called. */
export const PATCH_SOURCES: [PatchSource, string][] = [
  ['room', 'Room'],
  ['film', 'Film'],
  ['sound', 'Sound'],
  // The sound again, by name: the kick, the snare, the hats and the bands
  // (`bands` in types.ts says why it is a source of its own).
  ['bands', 'Bands'],
  // And its hits and its note (`lib/hitSource.ts`): how hard each drum's
  // last hit was, falling over a quarter second. Same microphone, same master.
  ['hits', 'Hits'],
  // MIDI notes as voices (`lib/noteVoices.ts`): velocity, pitch and held.
  ['notes', 'Notes'],
  // The odd one out, and last for that reason: the other three report what is
  // happening in the room, and this one is a shape you asked for.
  ['shape', 'Shapes'],
];

/**
 * The features a source offers.
 *
 * The room and the film are the same analysis over different pixels, so they
 * offer the same list. The sound offers its own seven, and switching between
 * them has to change the list — "how many people" is not something a microphone
 * can tell you.
 */
export const featuresFor = (source: PatchSource, settings?: ModulatorSettingsSlice): [string, string][] =>
  source === 'sound' ? AUDIO_FEATURES
    : source === 'bands' ? SOURCE_NAMES.map(f => [f, MUSIC_SOURCE_LABELS[f]] as [string, string])
    : source === 'hits' ? HIT_FEATURES.map(f => [f, HIT_FEATURE_LABELS[f]] as [string, string])
    : source === 'notes' ? NOTE_FEATURES.map(f => [f, NOTE_FEATURE_LABELS[f]] as [string, string])
    : source === 'shape' ? MODULATOR_FEATURES.map(f => [f, modulatorLabel(f, settings)] as [string, string])
    : SCENE_FEATURES;

/**
 * What a patch may be plugged into. One list, in `sceneMap`, so the dropdown
 * and the fold cannot come to disagree about what is patchable.
 */
export const sceneTargets = PATCH_TARGETS;

/**
 * The same list, by the section each control is shown in.
 *
 * Eighty-odd controls in one flat dropdown, in the order they happened to be
 * registered, was a list read top to bottom every time a patch was aimed.
 * Grouped the way the rail is, "the lamp" is a place in the menu, and each
 * group is alphabetical because a select has no search box.
 */
export const TARGET_GROUPS = SETTINGS_SECTIONS
  .map(sec => ({
    id: sec.id,
    name: sec.name,
    targets: sceneTargets.filter(t => t.section === sec.id).sort((a, b) => a.label.localeCompare(b.label)),
  }))
  .filter(g => g.targets.length > 0);

/** Field-by-field comparison of one patch cord (`masters` and `band` arrays included). */
export function sameMapping(a: SceneMapping, b: SceneMapping): boolean {
  if (a === b) return true;
  const ar = a as unknown as Record<string, unknown>, br = b as unknown as Record<string, unknown>;
  for (const k in ar) if (!(k in br) && ar[k] !== undefined) return false;
  for (const k in br) {
    const x = ar[k], y = br[k];
    if (Object.is(x, y)) continue;
    if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return false;
  }
  return true;
}

function sameSceneMappings(a?: SceneMapping[], b?: SceneMapping[]): boolean {
  if (a === b) return true;
  const al = a?.length ?? 0, bl = b?.length ?? 0;
  if (al !== bl) return false;
  for (let i = 0; i < al; i++) {
    if (!sameMapping(a![i], b![i])) return false;
  }
  return true;
}

function samePatchesSettings(a: VisualizerSettings, b: VisualizerSettings): boolean {
  if (a === b) return true;
  return a.layerCount === b.layerCount
    && a.shapeImpact === b.shapeImpact
    && a.lfo1Bars === b.lfo1Bars && a.lfo1Shape === b.lfo1Shape && a.lfo1Restart === b.lfo1Restart
    && a.lfo2Bars === b.lfo2Bars && a.lfo2Shape === b.lfo2Shape && a.lfo2Restart === b.lfo2Restart
    && a.lfo3Bars === b.lfo3Bars && a.lfo3Shape === b.lfo3Shape && a.lfo3Restart === b.lfo3Restart
    && a.lfo4Bars === b.lfo4Bars && a.lfo4Shape === b.lfo4Shape && a.lfo4Restart === b.lfo4Restart
    && a.env1On === b.env1On && a.env1Attack === b.env1Attack && a.env1Decay === b.env1Decay
    && a.env2On === b.env2On && a.env2Attack === b.env2Attack && a.env2Decay === b.env2Decay
    && sameSceneMappings(a.sceneMappings, b.sceneMappings);
}

/**
 * Memo comparator for `PatchesSection` (PLAN 30a-4).
 *
 * When the Settings sheet is open on another section (`!shown('patches')`),
 * `PatchesSection` stays mounted with `hidden` off screen; re-rendering it on
 * unrelated setting rides or sheet updates re-synced ~105 `<input>` attributes
 * per render (~1,200 DOM writes/s on a fader ride). Skipping renders while
 * hidden, and skipping renders when visible unless the bay's own settings,
 * pins, areas, or focus changed (ignoring fresh `readEar` / `goTo` closures),
 * keeps DOM writes at zero while no cord changes.
 */
export function patchesSectionEqual(prev: { c: SectionCtx }, next: { c: SectionCtx }): boolean {
  const a = prev.c, b = next.c;
  const aKeep = a.keep('patches'), bKeep = b.keep('patches');
  if (!aKeep && !bKeep) return true;
  if (aKeep !== bKeep) return false;
  const aShown = a.shown('patches'), bShown = b.shown('patches');
  if (!aShown && !bShown) {
    return a.embed === b.embed && a.CARD === b.CARD && a.GRID === b.GRID && a.TITLE === b.TITLE;
  }
  if (aShown !== bShown) return false;
  const ap = a.pins, bp = b.pins;
  return a.embed === b.embed
    && (a.focusSection === 'patches') === (b.focusSection === 'patches')
    && a.CARD === b.CARD && a.GRID === b.GRID && a.TITLE === b.TITLE
    && a.onUpdate === b.onUpdate
    && a.lookAreas === b.lookAreas && a.areaColours === b.areaColours
    && !!a.readEar === !!b.readEar
    && (ap === bp || (!!ap && !!bp && ap.perform === bp.perform && ap.design === bp.design && ap.onPin === bp.onPin))
    && samePatchesSettings(a.settings, b.settings);
}

/**
 * Stable per-cord callbacks and ear-reading getter backed by refs, so
 * memoised strips, area pickers and hand controls skip re-renders when a
 * sibling cord or unrelated bay state changes.
 */
export function usePatchCordCallbacks(
  mappings: SceneMapping[] | undefined,
  onUpdate: (patch: Partial<VisualizerSettings>) => void,
  readEar: SectionCtx['readEar'],
) {
  const latestRef = React.useRef({ mappings, onUpdate });
  latestRef.current = { mappings, onUpdate };
  const readEarRef = React.useRef(readEar);
  readEarRef.current = readEar;
  const readEarStable = React.useCallback(() => readEarRef.current?.() ?? null, []);
  const cacheRef = React.useRef<{
    band: Map<number, (band: [number, number] | undefined, feature: BandSource) => void>;
    area: Map<number, (area: number | undefined) => void>;
    patch: Map<number, (idx: number, patch: Partial<SceneMapping>) => void>;
  }>({ band: new Map(), area: new Map(), patch: new Map() });
  const bandHandler = (idx: number) => {
    let fn = cacheRef.current.band.get(idx);
    if (!fn) {
      fn = (band, feature) => {
        const list = latestRef.current.mappings ?? [];
        const cur = list[idx];
        if (!cur) return;
        const next = [...list];
        const { band: _oldBand, ...rest } = cur;
        next[idx] = band ? { ...rest, band, feature } : { ...rest, feature };
        latestRef.current.onUpdate({ sceneMappings: next });
      };
      cacheRef.current.band.set(idx, fn);
    }
    return fn;
  };
  const areaHandler = (idx: number) => {
    let fn = cacheRef.current.area.get(idx);
    if (!fn) {
      fn = (area) => {
        const list = latestRef.current.mappings ?? [];
        const cur = list[idx];
        if (!cur) return;
        const next = [...list];
        const { area: _drop, layer: _layer, ...rest } = cur;
        next[idx] = area === undefined
          // Off its area a hand works the whole plate (38v-1), so it stays a hand.
          ? { ...rest, layer: cur.layer ?? 'all' }
          : { ...rest, area, setting: isAreaTarget(cur.setting) ? cur.setting : 'areaStir' };
        latestRef.current.onUpdate({ sceneMappings: next });
      };
      cacheRef.current.area.set(idx, fn);
    }
    return fn;
  };
  const patchHandler = (idx: number) => {
    let fn = cacheRef.current.patch.get(idx);
    if (!fn) {
      fn = (cordIdx, patch) => {
        const list = latestRef.current.mappings ?? [];
        const cur = list[cordIdx];
        if (!cur) return;
        const next = [...list];
        next[cordIdx] = { ...cur, ...patch };
        latestRef.current.onUpdate({ sceneMappings: next });
      };
      cacheRef.current.patch.set(idx, fn);
    }
    return fn;
  };
  return { readEarStable, bandHandler, areaHandler, patchHandler };
}
