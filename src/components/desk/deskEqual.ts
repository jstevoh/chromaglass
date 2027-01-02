import { MIX_CONTROLS, MIX_FADE_KEYS, MIX_MOVERS, MIX_SOURCE_INFO, blendKey } from '../../lib/mixer';
import { PANEL_BY_ID, drawnElsewhere, whereIs } from '../../lib/deskLayout';
import { PINNABLE } from '../../lib/deskPins';
import { settingDisabledReason } from '../../lib/settingGate';
import type { SceneMapping, VisualizerSettings } from '../../types';
import type { DeskProps } from './deskProps';
import type { PhoneStageProps } from '../phone/PhoneStage';
import type { SettingsPanelProps } from '../settings/props';
import { stageStatusEqual } from './stageMode';

/**
 * Per-panel prop comparators for `React.memo` on the desk and phone (PLAN 46h).
 *
 * `DeskProps` carries one `settings` object so the panel registry stays uniform,
 * which means `prev.p.settings !== next.p.settings` on every fader tick and every
 * step of a Go crossfade. Rather than splitting `DeskProps` into thirty panel
 * types, each panel compares only the fields of `DeskProps` and `VisualizerSettings`
 * it actually draws; everything else bails out before constructing child elements.
 */

export const SECTION_SETTING_KEYS = new Map<string, (keyof VisualizerSettings)[]>();
for (const s of PINNABLE) {
  SECTION_SETTING_KEYS.set(s.section, [...(SECTION_SETTING_KEYS.get(s.section) ?? []), s.key]);
}

/** Every setting read by `MixerPanel` and `ProjectorBank`. */
export const MIXER_SETTING_KEYS: readonly (keyof VisualizerSettings)[] = Array.from(new Set<keyof VisualizerSettings>([
  'mixOrder', 'blendMode', 'ledPlatform', 'layerCount', 'renderStyle', 'lampGround', 'twoProjectors',
  'projLampA', 'projLampB', 'projShutterA', 'projShutterB', 'projCross', 'projFocusA', 'projFocusB',
  'projRack', 'projDeck',
  ...Object.values(MIX_SOURCE_INFO).map(i => i.level),
  ...MIX_CONTROLS.map(c => c.key),
  ...MIX_FADE_KEYS,
  ...MIX_MOVERS.map(id => blendKey(id)),
]));

const AUDIO_INPUT_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'audioImpact', 'soundImpact', 'sensitivity', 'bassBoost', 'autoCalibrate',
  'beatPrediction', 'beatLead', 'inputDelay', 'onNewSong', 'lookShuffle', 'lookShuffleEvery', 'audioMappings',
];

const FILM_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'filmZoom', 'filmX', 'filmY', 'filmMix', 'filmKey', 'filmDrive', 'filmImpact', 'filmRing', 'mixOrder',
];

const PATCHES_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'layerCount', 'shapeImpact', 'audioImpact', 'kickBloom',
  'lfo1Bars', 'lfo1Shape', 'lfo1Restart',
  'lfo2Bars', 'lfo2Shape', 'lfo2Restart',
  'lfo3Bars', 'lfo3Shape', 'lfo3Restart',
  'lfo4Bars', 'lfo4Shape', 'lfo4Restart',
  'env1On', 'env1Attack', 'env1Decay',
  'env2On', 'env2Attack', 'env2Decay',
];

const ROOM_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'sceneDrive', 'sceneImpact', 'sceneHands', 'sceneDeadzone', 'sceneSmooth', 'scenePeople', 'sceneMirror',
];

const MARK_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'markMix', 'markScale', 'markX', 'markY', 'inkTitle', 'logoMelt', 'logoRevealBeats', 'logoRevealKeep', 'showWarning',
];

const SIMULATION_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'simResolution',
];

const LAYERS_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'layerCount', 'ledPlatform', 'ledMode', 'ledColor', 'ledSpeed',
  'centerGravity', 'cometSpeed', 'cometAngle', 'gooeyEffect', 'blendMode', 'twoProjectors',
];

// Cross-section reads: controls a section shows or greys on another section's
// claimed knob (directly or via `settingDisabledReason`, PLAN 46h-2).
const LOOK_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'stock', 'layerCount', 'renderStyle', 'plateScale', 'macroZoom', 'gooeyEffect',
];

// Liquid Texture was the liquid's half of Light Show Look (PLAN 35c-8) and took the gates that read these with it.
const TEXTURE_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'stock', 'layerCount', 'renderStyle', 'plateScale', 'macroZoom', 'gooeyEffect', 'projectorFocus', 'bubbleGlow', 'bubbleTint',
];

const SHOW_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'layerCount',
];

const CAMERA_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'renderStyle', 'plateScale', 'macroZoom', 'iridescence', 'lensType',
];

const MACRO_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'frameSway',
];

const SPIN_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'layerCount',
];

const OIL_EMBED_KEYS: readonly (keyof VisualizerSettings)[] = [
  'lampGround',
];

export function sameSettingsKeys(
  a: VisualizerSettings,
  b: VisualizerSettings,
  keys: readonly (keyof VisualizerSettings)[],
): boolean {
  if (a === b) return true;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}

/**
 * Every setting the phone's own surfaces read: `PhoneStage` and the leaves it hands the
 * whole settings object to (`PhoneMoire`, `PhoneShaker`, `PhoneVortex`, `PhoneInkTitle`,
 * `TipPad`, the Mixer sheet). `npm run deskmemo` reads those files and fails when one of
 * them reads a setting this list leaves out, because the first version of this list
 * (PLAN 46h) left out Glass Smear, the second Faraday and the show warning, and the phone
 * then drew old values until something else made it render. Settings no panel claims do
 * not need to be here: `sameSettingsBut` re-renders on those whoever reads them.
 */
export const PHONE_STAGE_SETTING_KEYS: readonly (keyof VisualizerSettings)[] = Array.from(new Set<keyof VisualizerSettings>([
  ...MIXER_SETTING_KEYS,
  ...AUDIO_INPUT_EMBED_KEYS,
  ...PATCHES_EMBED_KEYS,
  ...ROOM_EMBED_KEYS,
  'soapBreakdown', 'alcoholBurst', 'dryTime', 'filmRing',
  'moireSheetA', 'moireSheetB', 'moireAmount', 'moireAngle', 'moireSpin',
  'kaleidoscope', 'kaleidoSpin', 'kaleidoZoom',
  'cutGels', 'cutKind', 'cutSpeed', 'cutCount', 'cutSize', 'cutHue', 'cutSpread', 'cutLiquid', 'cutLift', 'cutKick', 'cutSnare', 'cutHats',
  'slitScan', 'slitShape', 'slitSpeed', 'slitReach', 'slitAt', 'slitSweep', 'slitTurn', 'slitFlash', 'slitGel', 'slitShut',
  'feedback', 'feedbackZoom', 'feedbackTurn', 'feedbackKey',
  'dyeIndexBoost', 'heat', 'macroRelief', 'macroEdge', 'phaseScale', 'dropLight',
  'faradayHz', 'faraday', 'faradayRock', 'faradayGain', 'faraday2', 'faradayHz2',
  'glow', 'glowShear', 'glowRecharge',
  'glassSmear', 'glassSmearAngle',
  'plateUpright', 'tiltDirection', 'plateTiltX', 'plateTiltY', 'plateSpring', 'slosh',
  'inkTitle', 'logoMelt', 'logoRevealBeats', 'logoRevealKeep', 'showWarning',
  'vortexRings', 'vortexSpeed', 'vortexAngle', 'vortexEdge', 'vortexHold', 'vortexLight', 'vortexHueA', 'vortexHueB',
  'automateRate', 'plateScale', 'macroZoom', 'spinRpm', 'spinBeats',
  'chemistryPattern', 'chemistryWidth', 'turingDrift', 'turingInk', 'turingPrint',
  'clearFilm', 'clearFilmDye', 'clearFilmArms', 'clearFilmPulse', 'clearFilmStars',
  'deskBrightness', 'closestViewers', 'night',
  'lensType', 'cameraShutter', 'lensFNumber', 'lensDistortion', 'lensDispersion', 'prismAngle',
  'stageMode',
  // These arrive as their own props too (`p.fingering`, `p.benDay`, ...), compared in
  // `phoneStageEqual`; listed so the list says everything the phone draws.
  'fingering', 'thinGap', 'layerDepth', 'magnetSize', 'projectorFocus', 'bubbleGlow', 'bubbleTint', 'benDay', 'songFollow', 'beatAccent',
]));

/**
 * Settings some panel claims: a knob's section (`PINNABLE`) or the Mixer. A change to
 * one of these can be told apart by who draws it; a change to anything else cannot.
 */
const CLAIMED = new Set<string>([...[...SECTION_SETTING_KEYS.values()].flat(), ...MIXER_SETTING_KEYS]);

/**
 * Equal unless a setting changed that `own` draws, or that no panel claims.
 *
 * The CHANGES review of PLAN 46h found three panels drawing old values, all of one
 * shape: a comparator that listed the settings a panel reads, and a panel that read one
 * more. A settings section is the whole `SettingsPanel` section (its switches and
 * pickers, the controls it shows or hides on another setting), not just its knobs, so a
 * list of what it reads is the list that falls behind. This turns the question round:
 * a body may skip a render only for a setting it is known not to draw, one claimed by
 * another panel. A fader ride or a Go fade moves claimed numbers, so the panels that do
 * not show them still bail out (the point of 46h); a switch, a picker or a setting added
 * next month re-renders everything that might show it, which costs a render and never
 * shows an old value.
 */
export function sameSettingsBut(
  a: VisualizerSettings,
  b: VisualizerSettings,
  own: ReadonlySet<string>,
): boolean {
  if (a === b) return true;
  const ar = a as unknown as Record<string, unknown>, br = b as unknown as Record<string, unknown>;
  for (const k in br) {
    if (Object.is(ar[k], br[k]) || (CLAIMED.has(k) && !own.has(k))) continue;
    if (k === 'sceneMappings' && sameSceneMappings(a.sceneMappings, b.sceneMappings)) continue;
    return false;
  }
  for (const k in ar) {
    if (!(k in br) && !(CLAIMED.has(k) && !own.has(k))) return false;
  }
  return true;
}

/** What a settings section draws, as far as anyone has listed it: its knobs and its embed extras. */
const SECTION_EMBED_KEYS: Record<string, readonly (keyof VisualizerSettings)[]> = {
  'audio-input': AUDIO_INPUT_EMBED_KEYS,
  film: FILM_EMBED_KEYS,
  patches: PATCHES_EMBED_KEYS,
  room: ROOM_EMBED_KEYS,
  mark: MARK_EMBED_KEYS,
  simulation: SIMULATION_EMBED_KEYS,
  layers: LAYERS_EMBED_KEYS,
  projectors: MIXER_SETTING_KEYS,
  look: LOOK_EMBED_KEYS,
  texture: TEXTURE_EMBED_KEYS,
  show: SHOW_EMBED_KEYS,
  camera: CAMERA_EMBED_KEYS,
  macro: MACRO_EMBED_KEYS,
  spin: SPIN_EMBED_KEYS,
  oil: OIL_EMBED_KEYS,
};
const sectionOwn = new Map<string, ReadonlySet<string>>();
export function sectionOwnKeys(id: string): ReadonlySet<string> {
  let own = sectionOwn.get(id);
  if (!own) {
    own = new Set<string>([...(SECTION_SETTING_KEYS.get(id) ?? []), ...(SECTION_EMBED_KEYS[id] ?? [])]);
    sectionOwn.set(id, own);
  }
  return own;
}

export function sameMixerSettings(a: VisualizerSettings, b: VisualizerSettings): boolean {
  return sameSettingsKeys(a, b, MIXER_SETTING_KEYS);
}

const PHONE_OWN: ReadonlySet<string> = new Set<string>(PHONE_STAGE_SETTING_KEYS);
const phoneOwn = new Map<string, ReadonlySet<string>>();

export function samePhoneStageSettings(
  a: VisualizerSettings,
  b: VisualizerSettings,
  tabPanels?: readonly string[],
  extraOwnKeys?: readonly (keyof VisualizerSettings)[],
): boolean {
  if (a === b) return true;
  // The phone's Tabs draw whole settings sections (and Rides/Recipe strips), so what they own joins the phone's.
  let own = PHONE_OWN;
  if ((tabPanels && tabPanels.length > 0) || (extraOwnKeys && extraOwnKeys.length > 0)) {
    const tag = `${tabPanels?.join('|') ?? ''}::${extraOwnKeys?.join(',') ?? ''}`;
    let cached = phoneOwn.get(tag);
    if (!cached) {
      const set = new Set<string>(PHONE_STAGE_SETTING_KEYS);
      if (tabPanels) for (const id of tabPanels) for (const k of sectionOwnKeys(id)) set.add(k);
      if (extraOwnKeys) for (const k of extraOwnKeys) set.add(String(k));
      cached = set;
      phoneOwn.set(tag, cached);
    }
    own = cached;
  }
  return sameSettingsBut(a, b, own);
}

/**
 * Two scene cords are the same when every field is: compared field by field over both
 * objects' keys, arrays (`masters`, `band`) element by element. The first version named
 * its seventeen fields and missed `liquid` (the bottle a hand cord pours, read by
 * `HandControls`), so changing it left the Room section and the phone showing the old
 * one; a field added to `SceneMapping` later would have gone the same way.
 */
function sameMapping(a: SceneMapping, b: SceneMapping): boolean {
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

function sameStringList(a: readonly (string | keyof VisualizerSettings)[], b: readonly (string | keyof VisualizerSettings)[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameElsewhere(a: DeskProps, b: DeskProps, id: string, keys: readonly (keyof VisualizerSettings)[]): boolean {
  if (a.layout === b.layout && sameStringList(a.rideKeys, b.rideKeys) && sameStringList(a.recipeKeys, b.recipeKeys)) {
    return true;
  }
  const strKeys = keys.map(String);
  const ma = drawnElsewhere(a.layout, id, strKeys, a.rideKeys.map(String), a.recipeKeys.map(String));
  const mb = drawnElsewhere(b.layout, id, strKeys, b.rideKeys.map(String), b.recipeKeys.map(String));
  if (ma.size !== mb.size) return false;
  for (const [k, v] of ma) if (mb.get(k) !== v) return false;
  return true;
}

export function cuesEqual(a: DeskProps, b: DeskProps): boolean {
  const aSide = whereIs(a.layout, 'cues') === 'left' || whereIs(a.layout, 'cues') === 'right';
  const bSide = whereIs(b.layout, 'cues') === 'left' || whereIs(b.layout, 'cues') === 'right';
  return aSide === bSide &&
    a.cues === b.cues &&
    a.setName === b.setName &&
    a.savedSets === b.savedSets &&
    a.songNow === b.songNow &&
    a.liveId === b.liveId &&
    a.nextId === b.nextId &&
    a.cuedLook === b.cuedLook &&
    a.liveLookId === b.liveLookId &&
    a.savedLooks === b.savedLooks &&
    a.fade === b.fade &&
    a.canBack === b.canBack &&
    a.onBack === b.onBack &&
    a.onGo === b.onGo &&
    a.goOn === b.goOn &&
    a.onGoOn === b.onGoOn &&
    a.onGoBar === b.onGoBar &&
    a.onCue === b.onCue &&
    a.onCueNow === b.onCueNow &&
    a.onAddToSet === b.onAddToSet &&
    a.onSetAction === b.onSetAction &&
    a.onItemAction === b.onItemAction &&
    a.onCueSaved === b.onCueSaved &&
    a.onSendSaved === b.onSendSaved &&
    a.onAddSavedToSet === b.onAddSavedToSet &&
    a.onFade === b.onFade;
}

function sameDisabledReasons(keys: readonly (keyof VisualizerSettings)[], a: DeskProps, b: DeskProps): boolean {
  if (a.settings === b.settings && !!a.backLook === !!b.backLook) return true;
  const ao = { backLook: !!a.backLook };
  const bo = { backLook: !!b.backLook };
  for (let i = 0; i < keys.length; i++) {
    if (settingDisabledReason(keys[i], a.settings, ao) !== settingDisabledReason(keys[i], b.settings, bo)) return false;
  }
  return true;
}

export function ridesEqual(a: DeskProps, b: DeskProps, sameNarrow = true): boolean {
  return sameNarrow &&
    whereIs(a.layout, 'rides') === whereIs(b.layout, 'rides') &&
    (whereIs(a.layout, 'mixer') !== null) === (whereIs(b.layout, 'mixer') !== null) &&
    sameStringList(a.rideKeys, b.rideKeys) &&
    a.automated === b.automated &&
    a.blackout === b.blackout &&
    a.midiName === b.midiName &&
    a.hasFilm === b.hasFilm &&
    a.hasMark === b.hasMark &&
    a.takes === b.takes &&
    a.backLook === b.backLook &&
    !!a.onGoBackPlate === !!b.onGoBackPlate &&
    a.ccFor === b.ccFor &&
    a.lookValueOf === b.lookValueOf &&
    a.onSetting === b.onSetting &&
    a.onAutomate === b.onAutomate &&
    a.onRideKeys === b.onRideKeys &&
    a.onDrain === b.onDrain &&
    a.settings.keepFull === b.settings.keepFull &&
    a.settings.automateRate === b.settings.automateRate &&
    sameSettingsKeys(a.settings, b.settings, a.rideKeys) &&
    sameDisabledReasons(a.rideKeys, a, b) &&
    sameMixerSettings(a.settings, b.settings);
}

export function recipeEqual(a: DeskProps, b: DeskProps): boolean {
  return (whereIs(a.layout, 'rides') !== null) === (whereIs(b.layout, 'rides') !== null) &&
    sameStringList(a.recipeKeys, b.recipeKeys) &&
    sameElsewhere(a, b, 'recipe', a.recipeKeys) &&
    a.automated === b.automated &&
    a.ccFor === b.ccFor &&
    a.lookValueOf === b.lookValueOf &&
    a.onSetting === b.onSetting &&
    a.onAutomate === b.onAutomate &&
    a.onRecipeKeys === b.onRecipeKeys &&
    a.onRandomise === b.onRandomise &&
    a.settings.keepFull === b.settings.keepFull &&
    a.settings.automateRate === b.settings.automateRate &&
    sameSettingsKeys(a.settings, b.settings, a.recipeKeys) &&
    sameDisabledReasons(a.recipeKeys, a, b);
}

export function bottlesEqual(a: DeskProps, b: DeskProps): boolean {
  return a.dyeBottles === b.dyeBottles &&
    a.behaviourBottles === b.behaviourBottles &&
    a.bottleId === b.bottleId &&
    a.dyeRoom === b.dyeRoom &&
    a.onBottle === b.onBottle;
}

export function dyesEqual(a: DeskProps, b: DeskProps): boolean {
  return a.dyeBottles === b.dyeBottles &&
    a.behaviourBottles === b.behaviourBottles &&
    a.bottleId === b.bottleId &&
    a.swatches === b.swatches &&
    a.dye === b.dye &&
    a.paletteLock === b.paletteLock &&
    a.palettes === b.palettes &&
    a.video === b.video &&
    a.onDye === b.onDye &&
    a.onPalette === b.onPalette &&
    a.onPicturePalette === b.onPicturePalette &&
    a.onImageDye === b.onImageDye &&
    a.onVideoDye === b.onVideoDye &&
    a.onSetting === b.onSetting &&
    (!a.video?.name || (a.settings.mixOrder === b.settings.mixOrder && a.settings.filmRing === b.settings.filmRing));
}

export function toolsEqual(a: DeskProps, b: DeskProps): boolean {
  return a.tool === b.tool &&
    a.toolAmount === b.toolAmount &&
    a.magnetSize === b.magnetSize &&
    a.onTool === b.onTool &&
    a.onToolAmount === b.onToolAmount &&
    a.toolMidi === b.toolMidi &&
    a.amountOf === b.amountOf &&
    a.onAmountFor === b.onAmountFor &&
    a.onMagnetSize === b.onMagnetSize &&
    a.onSetting === b.onSetting &&
    a.settings.slosh === b.settings.slosh &&
    a.settings.plateUpright === b.settings.plateUpright &&
    a.settings.tiltDirection === b.settings.tiltDirection &&
    a.settings.fingering === b.settings.fingering &&
    a.settings.thinGap === b.settings.thinGap;
}

export function knobsEqual(id: string, a: DeskProps, b: DeskProps): boolean {
  const keys = SECTION_SETTING_KEYS.get(id) ?? [];
  return sameElsewhere(a, b, id, keys) &&
    a.ccFor === b.ccFor &&
    a.lookValueOf === b.lookValueOf &&
    a.onSetting === b.onSetting &&
    a.onAutomate === b.onAutomate &&
    a.automated === b.automated &&
    a.onOpenSection === b.onOpenSection &&
    !!a.backLook === !!b.backLook &&
    (id !== 'oil' || (a.settings.lampGround === b.settings.lampGround && a.settings.clearFilmDye === b.settings.clearFilmDye)) &&
    (id !== 'camera' || a.settings.lensType === b.settings.lensType) &&
    sameSettingsKeys(a.settings, b.settings, keys) &&
    sameDisabledReasons(keys, a, b);
}

export function mixerBodyEqual(a: DeskProps, b: DeskProps): boolean {
  return a.hasFilm === b.hasFilm &&
    a.hasMark === b.hasMark &&
    a.takes === b.takes &&
    a.backLook === b.backLook &&
    !!a.onGoBackPlate === !!b.onGoBackPlate &&
    a.onSetting === b.onSetting &&
    sameMixerSettings(a.settings, b.settings);
}

export function sectionBodyEqual(id: string, a: DeskProps, b: DeskProps): boolean {
  if (a.sheetOpen !== b.sheetOpen) return false;
  if (a.sheetOpen) return true;
  if (a.renderSection !== b.renderSection) return false;
  return sameSettingsBut(a.settings, b.settings, sectionOwnKeys(id));
}

export function panelBodyEqual(id: string, a: DeskProps, b: DeskProps, sameNarrow = true): boolean {
  switch (id) {
    case 'cues': return cuesEqual(a, b);
    case 'rides': return ridesEqual(a, b, sameNarrow);
    case 'recipe': return recipeEqual(a, b);
    case 'bottles': return bottlesEqual(a, b);
    case 'dyes': return dyesEqual(a, b);
    case 'tools': return toolsEqual(a, b);
    case 'phone': return a.status.phone === b.status.phone;
    case 'live': return true;
    case 'ready': return true;
    case 'addons': return true;
    case 'score': return a.score === b.score && a.onSound === b.onSound;
    case 'songs': return a.screens.songs === b.screens.songs;
    case 'sequences': return a.screens.sequences === b.screens.sequences;
  }
  const spec = PANEL_BY_ID.get(id);
  if (!spec) return true;
  if (spec.kind === 'mixer') return mixerBodyEqual(a, b);
  if (spec.kind === 'knobs') return knobsEqual(id, a, b);
  return sectionBodyEqual(id, a, b);
}

export function phoneStageEqual(a: PhoneStageProps, b: PhoneStageProps): boolean {
  if (
    a.flashRule !== b.flashRule ||
    a.lookName !== b.lookName || a.lookSwatch !== b.lookSwatch || a.looks !== b.looks ||
    a.activeLookId !== b.activeLookId || a.lookSlot !== b.lookSlot ||
    a.onLook !== b.onLook || a.onRandomLook !== b.onRandomLook || a.onRevert !== b.onRevert ||
    a.onSaveLook !== b.onSaveLook || a.saveSuggestion !== b.saveSuggestion || a.replaceName !== b.replaceName ||
    a.onReplace !== b.onReplace || a.songName !== b.songName || a.existingLooks !== b.existingLooks ||
    a.onReplaceExisting !== b.onReplaceExisting || a.userLookIds !== b.userLookIds ||
    a.onDeleteLook !== b.onDeleteLook || a.onExportLook !== b.onExportLook ||
    a.onBackLook !== b.onBackLook || a.backLook !== b.backLook || a.onBackFollowsFront !== b.onBackFollowsFront ||
    a.tool !== b.tool || a.onTool !== b.onTool || a.amount !== b.amount || a.onAmount !== b.onAmount ||
    a.liquids !== b.liquids || a.selectedLiquidId !== b.selectedLiquidId || a.dyeRoom !== b.dyeRoom ||
    a.onLiquid !== b.onLiquid || a.dyeColors !== b.dyeColors || a.onDyeColor !== b.onDyeColor ||
    a.palettes !== b.palettes || a.paletteLock !== b.paletteLock || a.onPalette !== b.onPalette ||
    a.onImageDye !== b.onImageDye || a.onVideoDye !== b.onVideoDye || a.onPicturePalette !== b.onPicturePalette ||
    a.video !== b.video || a.playing !== b.playing || a.onPlay !== b.onPlay ||
    a.evolving !== b.evolving || a.onEvolve !== b.onEvolve || a.evolveSpeed !== b.evolveSpeed ||
    a.onEvolveSpeed !== b.onEvolveSpeed || a.layers !== b.layers || a.activeLayer !== b.activeLayer ||
    a.onLayer !== b.onLayer || a.onAddLayer !== b.onAddLayer || a.onRemoveLayer !== b.onRemoveLayer ||
    a.onClear !== b.onClear || a.onDrain !== b.onDrain || a.onSpin !== b.onSpin || a.onLucky !== b.onLucky ||
    a.spin !== b.spin || a.zoom !== b.zoom || a.onZoom !== b.onZoom ||
    a.plateScale !== b.plateScale || a.onPlateScale !== b.onPlateScale ||
    a.camera !== b.camera || a.onCamera !== b.onCamera || a.cameraShot !== b.cameraShot || a.tilt !== b.tilt ||
    a.audioSource !== b.audioSource || a.onAudioSource !== b.onAudioSource || a.onMusicFile !== b.onMusicFile ||
    a.tracks !== b.tracks || a.nowPlaying !== b.nowPlaying || a.musicPlaying !== b.musicPlaying ||
    a.onToggleMusic !== b.onToggleMusic || a.onTrack !== b.onTrack || a.soundDrive !== b.soundDrive ||
    a.onSoundDrive !== b.onSoundDrive || a.songLine !== b.songLine || a.score !== b.score ||
    a.mapLine !== b.mapLine || a.deaf !== b.deaf || a.readLevel !== b.readLevel || a.tempo !== b.tempo ||
    a.onTap !== b.onTap || a.onLink !== b.onLink || a.onLinkTransport !== b.onLinkTransport ||
    a.oscOut !== b.oscOut || a.onOscOut !== b.onOscOut || a.readTempo !== b.readTempo ||
    a.show !== b.show || a.songFollow !== b.songFollow || a.onSongFollow !== b.onSongFollow ||
    a.beatAccent !== b.beatAccent || a.onBeatAccent !== b.onBeatAccent ||
    a.fingering !== b.fingering || a.onFingering !== b.onFingering || a.thinGap !== b.thinGap ||
    a.onThinGap !== b.onThinGap || a.pressLift !== b.pressLift || a.onPressLift !== b.onPressLift ||
    a.magnetSize !== b.magnetSize || a.onMagnetSize !== b.onMagnetSize || a.benDay !== b.benDay ||
    a.onBenDay !== b.onBenDay || a.reaction !== b.reaction || a.onReaction !== b.onReaction ||
    a.lampGround !== b.lampGround || a.onLampGround !== b.onLampGround || a.twoProjectors !== b.twoProjectors ||
    a.onTwoProjectors !== b.onTwoProjectors || a.projectorFocus !== b.projectorFocus ||
    a.onProjectorFocus !== b.onProjectorFocus || a.bubbleGlow !== b.bubbleGlow ||
    a.onBubbleGlow !== b.onBubbleGlow || a.bubbleTint !== b.bubbleTint || a.onBubbleTint !== b.onBubbleTint || a.film !== b.film || a.onFilm !== b.onFilm ||
    a.slosh !== b.slosh || a.onSlosh !== b.onSlosh || a.barLine !== b.barLine ||
    a.onSettings !== b.onSettings || a.onSongs !== b.onSongs || a.onGuide !== b.onGuide ||
    a.onShortcuts !== b.onShortcuts || a.recording !== b.recording || a.onHide !== b.onHide ||
    a.onFullLayout !== b.onFullLayout || a.deskTabs !== b.deskTabs || a.onPlayScreen !== b.onPlayScreen ||
    a.onOpenAccount !== b.onOpenAccount || a.onMoreOpen !== b.onMoreOpen ||
    a.ambientMode !== b.ambientMode || a.onAmbientMode !== b.onAmbientMode || a.midiProps !== b.midiProps ||
    a.mixer.onSetting !== b.mixer.onSetting || a.mixer.hasFilm !== b.mixer.hasFilm ||
    a.mixer.hasMark !== b.mixer.hasMark || a.mixer.takes !== b.mixer.takes || a.mixer.backLook !== b.mixer.backLook ||
    !stageStatusEqual(a.stageStatus, b.stageStatus)
  ) return false;
  const tabPanels = a.deskTabs?.panels;
  const extraOwn = tabPanels && a.deskTabs?.own
    ? [
        ...(tabPanels.includes('rides') ? a.deskTabs.own.rideKeys : []),
        ...(tabPanels.includes('recipe') ? a.deskTabs.own.recipeKeys : []),
      ]
    : undefined;
  return sameMixerSettings(a.mixer.settings, b.mixer.settings)
    && samePhoneStageSettings(a.mixer.settings, b.mixer.settings, tabPanels, extraOwn);
}

/**
 * The docked Patches panel's `React.memo` comparator (PLAN 53-13-2b, re-carried from
 * Antigravity's #1403).
 *
 * The panel draws the patch bay from its own settings, the look's areas (`lookId`), the
 * focus and phone flags and two callbacks, and never from `earView`, `musicTime` or
 * `engineStatus`, which change many times a second while music plays and were
 * re-rendering the whole bay for nothing. #1403 skipped those, but its list also left out
 * the pins: the LFO rows' and masters' pin chips read `PinContext`, whose value is the
 * `pins` prop, so pinning LFO 1's Bars to the Perform desk from a docked Patches panel
 * moved the setting and left its chip dark until some other setting redrew the bay. App
 * builds `pins` as a fresh object every render (`{ perform, design, onPin }`), so the
 * comparison is of what it holds, not of the object, or the memo would never hold.
 * `readEar` is compared for the same reason a callback is: the bay's live readings call
 * it. `npm run deskmemo` holds both halves (a pin redraws, a meter tick does not).
 */
export function patchesEmbedEqual(a: SettingsPanelProps, b: SettingsPanelProps): boolean {
  const ap = a.pins, bp = b.pins;
  return a.lookId === b.lookId
    && a.backLook === b.backLook
    && a.focusSection === b.focusSection
    && a.phone === b.phone
    && a.onUpdate === b.onUpdate
    && a.onGoTo === b.onGoTo
    && a.readEar === b.readEar
    && (ap === bp || (!!ap && !!bp && ap.perform === bp.perform && ap.design === bp.design && ap.onPin === bp.onPin))
    && sameSettingsBut(a.settings, b.settings, sectionOwnKeys('patches'));
}
