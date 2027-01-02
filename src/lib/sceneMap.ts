/**
 * The patch bay: what changes, onto what it changes.
 *
 * Three sources — the room camera, the film projector and the sound — and any
 * numeric setting to land on, per patch, per plate. A modular synth's idea,
 * and the reason it is worth having here is that the alternative kept being
 * *nearly* enough: first the room was the only thing that could ride a
 * setting, then the film could too but only in lockstep with the room, and
 * each time the missing thing was not a feature but a routing.
 *
 * Lives out here rather than in the visualizer because it is arithmetic and
 * nothing else — no DOM, no WebGL, no React — which is what lets
 * `scripts/scene.mjs` drive it with readings it made up. It earns that: summing
 * several sources, holding each one's staleness separately, folding per layer
 * and clamping to a setting's travel is four chances to be subtly wrong, and
 * none of them would look like a bug on a plate. They would look like "that's
 * a bit much".
 *
 * ## What a patch may aim at
 *
 * Every patch may aim at a setting globally. Only some may aim at *one plate*,
 * and that is not a rule invented here: the solver takes a settings object per
 * layer, so a setting it reads can differ per layer, and a setting only the
 * render pass reads cannot. `PER_LAYER` is that list, and `scripts/panel.mjs`
 * reads the solver's own source to check it has not drifted — because the
 * failure otherwise is a dropdown that offers a choice doing nothing at all.
 */

import { ROOM_STALE_MS } from './roomStir.ts';
import { getSceneValue, type SceneReading } from './sceneSense.ts';
import { getAudioValue, type AudioFeatureKey } from '../constants.ts';
import { BandRange, SOURCE_NAMES, sourceValue, type SourceName } from './audioFeatures.ts';
import { CordGate, gated, isHandCord, masterGain, type MasterGains } from './areaCords.ts';
import { bassBoostGain, bassRouteValue } from './squish.ts';
import type { ModulatorFeature, Modulators } from './modulators';
import { isClassFeature, type HitSource } from './hitSource.ts';
import type { AudioData } from '../hooks/useAudioAnalyzer';
import type { PatchSource, SceneFeature, SceneMapping, VisualizerSettings } from '../types';
import { PINNABLE } from './deskPins.ts';
import { MIX_FADE_KEYS } from './mixer.ts';
import { BAY_NUMS, B_ATTACK, B_DEPTH, B_GAIN, B_RELEASE, B_THRESH, PictureFold, readBayNums, type LiveCord } from './bayNumbers.ts';

/**
 * What a patch may be plugged into.
 *
 * Every control the settings panel draws, less the dials that decide how hard
 * the sources themselves ride — letting a source ride its own master is a loop
 * nobody asked for — and less the layer count, which a patch changing sixty
 * times a second would thrash rather than modulate.
 *
 * It used to be the forty MIDI can learn, which meant less than half the app
 * could be patched at all and the ones left out were most of the physics:
 * viscosity, damping, buoyancy, advection. Drawing from `PINNABLE` instead
 * takes it to eighty-one and costs nothing, because that list already had to
 * exist for the desk's pin chips.
 */
/*
  Pacing is left out because nothing would hear the patch. Patches are folded
  into the settings the plate draws with, inside the visualizer; the sequencer
  plans each scene from the settings the app holds, so a room, sound or LFO
  patch on Pacing would show in the bay and change nothing. And if it did, a
  sixty-hertz wobble across the half that turns on dark endings would move it
  under a plan made when the stage was entered.
*/
// Follow the Song the same: the sequencer reads it from the app's settings.
// And the Mixer rows' fade times (lib/mixFade.ts): App reads one when its row's
// take button is pressed, from the app's settings, so a patch on it would show
// in the bay and change nothing.
/*
  Thin Gap is a solver mode, not an amount (PLAN §18a): a patch riding it
  would switch the plate's physics every time the sound crossed half, so it
  is held by hand, a pad or a desk, and its Thickness is what a patch rides.
  Clear Film (PLAN §20b) likewise: moving it pours clear oil over the whole
  dish or draws it off, so a patch riding the beat would fill the lace's
  holes in on every bar. A pour is a hand's gesture.
  Two Projectors (PLAN §18b-10) switches the rig between one lamp and two, so
  a patch or LFO must not flip it mid-song.
  Video on LED Ring (PLAN 14ag-9) moves the video under the dish; a hand's
  choice, the same way.
  The projector bank's lamps, shutters and crossfade (PLAN 51a) are the
  operator's hands on the rig, as the house dimmer is: a cord riding a
  shutter or the crossfade on the beat would flash the wall between
  projectors. Whether a lamp may follow the sound (a colour organ) is 51a-2.
*/
const NOT_A_TARGET = new Set(['filmDrive', 'filmImpact', 'soundImpact', 'shapeImpact', 'layerCount', 'pacing', 'songFollow', 'thinGap', 'clearFilm', 'twoProjectors', 'filmRing',
  'projLampA', 'projLampB', 'projShutterA', 'projShutterB', 'projCross', 'projFocusA', 'projFocusB', 'projRack', 'projDeck',
  'lfo1Bars', 'lfo1Shape', 'lfo1Restart', 'lfo2Bars', 'lfo2Shape', 'lfo2Restart',
  'lfo3Bars', 'lfo3Shape', 'lfo3Restart', 'lfo4Bars', 'lfo4Shape', 'lfo4Restart',
  'env1Attack', 'env1Decay', 'env1On', 'env2Attack', 'env2Decay', 'env2On',
  // And the film's dye (PLAN 20b-13): dye dissolved in the oil does not come and go on the beat.
  'clearFilmDye',
  // Nor whether it is a galaxy (PLAN 59-60): the beat plays Film Pulse and Film Stars on the arms, not the arms.
  'clearFilmArms',
  // Nor the tank (PLAN 47n): whether the picture is a tank or the dish is the whole frame, never the beat's. Its feed, dye and nozzle are cords.
  'tank',
  // Vortex Rings (PLAN 56-1b): the rings on or held is a performer's call, never the beat's; the kick fires them through the layer itself.
  'vortexRings', 'vortexHold',
  // Cut Gels and Slit-Scan (PLAN 59-20): on or off is a hand's; the beat plays the pieces' three parts and the slit's lamp. Nor where the slit camera stands, points or how far it sees: the sound moving the whole picture.
  'cutGels', 'slitScan', 'slitReach', 'slitAt', 'slitSweep', 'slitTurn',
  // A hand's alone (midi.ts PATCH_MASTERS): the room never moves the frame.
  'frameSway',
  // How loosely the top glass sits (lib/coverLean.ts): set by a hand; the rock it shows already hears the song.
  'rockDepth',
  // Drop Amount scales a look's move at the drop (lib/dropMoves.ts); the move already hears the song's drops, so it is set by a hand rather than modulated on the beat.
  'dropAmount',
  // A hand's alone too: the tilt is the owner's, and a kick routed to Slosh would be the sound rocking the liquid (lib/slosh.ts).
  'slosh',
  // And the Tilt knobs (lib/handTilt.ts): the plate tipped on the beat is the sound moving the whole picture.
  'plateTiltX', 'plateTiltY',
  // Clear carrier drying time (PLAN RM-F): a set pace in seconds, not modulated on the beat.
  'dryTime',
  // Lens Type switches the optical lens rig, never flicked on a beat (its dials are patchable, e.g. prism turn).
  'lensType',
  // Where the feedback camera points (PLAN 59-19): on the beat, every copy in the loop jumps at once, the sound moving the whole picture.
  'feedbackZoom', 'feedbackTurn', 'feedbackShiftX', 'feedbackShiftY', 'feedbackGlassTurn',
  // And the tape's vertical hold and the relief's lift: the whole picture moving.
  'tapeRoll', 'rasterHeight', 'rasterLines',
  'stageMode',
  // Desk brightness dims the UI chrome, never modulated on the beat.
  'deskBrightness',
  // Closest Viewers says where the room's front row sits (lib/viewers.ts): a fact
  // about the room, and a cord riding it would widen and narrow every press on the beat.
  'closestViewers',
  // Night is how dark the room is (lib/nightLamp.ts), and a cord on it would pulse the whole picture's light on the beat.
  'night',
  ...MIX_FADE_KEYS.map(String)]);

export const PATCH_TARGETS = PINNABLE.filter(s =>
  !String(s.key).startsWith('scene') && !NOT_A_TARGET.has(String(s.key)));

/**
 * How far each setting a patch may ride can travel: the setting's one range,
 * the same on the sheet, a desk and a fader, so "half depth" means the same
 * thing whichever hand is on it. `step` is there for the controls that only
 * take whole steps, which a patch lands on a step like everything else does.
 */
export const SETTING_TRAVEL: Partial<Record<keyof VisualizerSettings, { min: number; max: number; step?: number }>> =
  Object.fromEntries(PATCH_TARGETS.map(s => [s.key, { min: s.min, max: s.max, step: s.step }]));

/**
 * The settings that can mean something different on one plate than on another.
 *
 * Twenty-two, and the number is not a choice — it is whatever
 * `FluidSimulation.step` reads off the settings object it is handed, because
 * that object is the only thing about a layer that can differ. Everything else
 * is either done once over the finished picture (bloom, the camera, the output
 * grade) or read from the global fold in the render loop rather than per layer
 * (beat squeeze, plate rock, rotation).
 *
 * They are the right ones for the job: speed, turbulence and its detail, evolve
 * rate, dye budget, and most of the physics — viscosity's damping,
 * buoyancy, advection, diffusion, surface tension. How a plate moves and how it
 * evolves, which is exactly what you would want a film driving on one layer
 * while the bass drives another.
 *
 * Sound Drive was one of them while the step multiplied its stir by the
 * analyser's energy times that dial. The step takes no sound now (PLAN 38u-4:
 * the music's stir is a cord on Turbulence, lib/stir.ts), so it reads Sound
 * Drive nowhere and a plate of its own for it would be a choice that does
 * nothing; a cord can still be aimed at one plate, which is the real control.
 *
 * Written out rather than derived at runtime because it decides what a dropdown
 * offers, and checked against the solver's own source by `scripts/panel.mjs` in
 * both directions: nothing here that the solver ignores (a choice that does
 * nothing is worse than no choice), and nothing the solver reads left off. The
 * first version of this list was written from memory and was wrong six ways out
 * of twenty-seven; the check is the only reason that was ever noticed.
 */
export const PER_LAYER: ReadonlySet<string> = new Set([
  'advection', 'airVelocity', 'backgroundLoop',
  'buoyancy', 'centerGravity', 'cometSpeed', 'cometAngle', 'damping', 'diffusionRate',
  'dimmer', 'dyeBudget', 'evaporationRate', 'glassSmear', 'glassSmearAngle', 'globalSpeed', 'heat', 'heatDecay', 'holdApart',
  // The two glasses are this plate's own pair: their dome and how fast a
  // press on them lifts. Each layer is a separate dish.
  'plateCurve', 'glassGrooves', 'plateSpring', 'depthDrag',
  // The water layer under a poured drop (PLAN 47g): each plate's own dish.
  'layerDepth',
  // Whether the plate is a thin gap, and its liquid's thickness (PLAN §18a),
  // shear thinning (PLAN 53-17), two-way DST jamming + odd viscosity (PLAN 34a-15),
  // oil/water dye partitioning + stick-slip glass kinematics (PLAN 34a-17),
  // and live Beris–Edwards active nematic Q-tensor coupling (PLAN 34a-18).
  'thinGap', 'gapThickness', 'shearThinning', 'shearThickening', 'oddViscosity', 'oilPartition', 'stickSlip', 'activeNematic',
  // The wind over the liquid, its slow gusts and its quick flutter, each for a different part of the sound.
  'wind', 'windFlutter', 'brushwork',
  // The liquid under this plate's cover and the cover's weight (PLAN 38r-5).
  'liquidMl', 'coverWeight',
  // The liquids' own physics (docs/physics-plan.md): each plate's solver.
  'vorticityConfinement', 'oilTension', 'oilBodies', 'filmHold', 'pourSweep', 'meniscus', 'filmStick', 'filmPop', 'foamCoarsen', 'oilWeight', 'oilThickness', 'surfactantFlow', 'soapBreakdown', 'alcoholBurst', 'solutalBuoyancy', 'plateUpright', 'tiltDirection', 'doubleDiffusion', 'ferroLabyrinth', 'mazeDetail', 'phaseDisplace', 'bzReaction', 'liesegang',
  // The clear film (PLAN §20b): the front plate's solver lays it; a back
  // plate is handed 0 until the display can draw one there (20b-5). Its galaxy with it.
  'clearFilm', 'clearFilmPulse', 'clearFilmStars',
  /*
    The second phase and its magnet (H7). Each layer is a separate dish with
    its own phase field, so each can have its own domains and its own magnet —
    which at plate scale is the two-magnet rig the plan asks for, and at macro
    is simply the front plate's hand.
  */
  'phaseScale', 'phaseSharp',
  'magnetX', 'magnetY', 'magnetHeight', 'magnetStrength',
  // `particles` and not `particleMix`: each plate has its own solver and its
  // own population, so the amount is that plate's. How far their colour is
  // trusted is read by the render pass, which sees one picture.
  'particles',
  'platePressure', 'rainDrip', 'rotationSpeed', 'sharpness', 'turbulenceDetail',
  'turbulenceScale', 'vibrationFrequency',
]);
const PER_LAYER_KEYS = Array.from(PER_LAYER);

/** Everything a patch can be plugged into on one side. */
export interface PatchContext {
  room: SceneReading | null;
  film: SceneReading | null;
  sound: AudioData | null;
  /**
   * The LFOs and envelopes.
   *
   * The odd one out here, and deliberately: room, film and sound all answer
   * "what is happening out there", and this answers "what did you ask for".
   * The bay does not care — a source is a source — which is the whole reason
   * adding it was a day's work rather than a rewrite.
   */
  shape: Modulators | null;
  /**
   * The hits and the note (`hitSource.ts`): how hard each drum's last hit
   * was, held and let fall. The same microphone as `sound` and `bands`, so
   * the same master, Sound Impact.
   */
  hits?: HitSource | null;
  /** MIDI notes as voices (`noteVoices.ts`): velocity, pitch and held in 0..1. */
  notes?: { value: (feature: string) => number } | null;
  /** Master depth per source, so a whole source can be pulled down on a fader. */
  roomImpact: number;
  filmImpact: number;
  soundImpact: number;
  shapeImpact: number;
  /**
   * What each dial a cord can ride as a master is worth this frame (PLAN
   * 38v-1, lib/areaCords.ts `CORD_MASTERS`): Sound Drive over the music's
   * hands, Kick Bloom over the kick's pour. A cord names the ones it rides
   * (`masters`); absent here, every master is 1.
   */
  masters?: MasterGains;
  /** Bass Boost, laid as a gain on a cord reading the bass rather than in its reading (PLAN 27g); absent, the reading as the analyser has it. */
  bassBoost?: number;
}

const sourceOf = (m: SceneMapping): PatchSource => m.source ?? 'room';
type SettingCord = SceneMapping & { setting: keyof VisualizerSettings };
const NAMED: ReadonlySet<string> = new Set(SOURCE_NAMES);
const layerOf = (m: SceneMapping): number | 'all' => m.layer ?? 'all';

const validBand = (b: unknown): b is readonly [number, number] =>
  Array.isArray(b) && b.length === 2 && Number.isFinite(b[0]) && Number.isFinite(b[1]) && b[0] > 0 && b[1] > b[0];

const standaloneBands = new WeakMap<SceneMapping, BandRange>();
function cordBandRange(m: SceneMapping): BandRange {
  let b = standaloneBands.get(m);
  if (!b) {
    b = new BandRange();
    standaloneBands.set(m, b);
  }
  return b;
}

/*
  A reading's scratch: what `sourceReading` answers in (`value`, `impact`)
  and the one number of the cord's it reads, its gain, written there by the
  caller (NaN where the cord has none). The patch bay writes the gain from
  the numbers it read off the cord once (`BAY_NUMS`, PLAN 50c-7d-3), so the
  fold's frame does not read it off the cord: a fraction read off a cord
  literal is a new boxed number on every read, and a fraction handed to a
  call V8 does not inline is one too.
*/
interface ReadingOut { value: number; impact: number; gain: number }
const cordScratch: ReadingOut = { value: 0.5, impact: 0.5, gain: 0.5 };

/**
 * Is this source saying anything right now?
 *
 * A camera reading that stopped arriving is not the room any more, and the
 * same is true of a film that was switched off — both carry the time they were
 * taken. Sound has no such stamp: the analyser either hands over a frame or
 * hands over null, and a null is already "nothing to say".
 */
function liveValue(
  ctx: PatchContext,
  m: SceneMapping,
  now: number,
  bandRange: BandRange | null | undefined,
  out: ReadingOut,
): boolean {
  if (!sourceReading(ctx, m, now, bandRange, out)) return false;
  /*
    The dials the cord rides as masters (38v-1), on its source's own master.
    Not on a gated hand's: the hands gate the reading times its impact
    (lib/areaCords.ts AreaHands.step), so a master turned down there would
    lift the gate's threshold over the kicks instead of making each bloom
    smaller; the hands put a gated cord's masters on what passes the gate.
    The fold here gates the bare value and puts the impact on after, so it
    can take them in the impact.
  */
  if (m.masters && m.masters.length > 0 && !(gated(m) && isHandCord(m))) out.impact *= masterGain(m, ctx.masters);
  // Bass Boost on a cord on the kick, where the masters go and for their reason (areaCords.ts kickBoost, PLAN 19ak-48).
  // Nothing made here: the fold reads every cord every frame (`npm run eargc`).
  if (m.feature === 'kickHit' && sourceOf(m) === 'hits' && ctx.bassBoost !== undefined && !(gated(m) && isHandCord(m))) out.impact *= bassBoostGain(ctx.bassBoost);
  return true;
}

function sourceReading(
  ctx: PatchContext,
  m: SceneMapping,
  now: number,
  bandRange: BandRange | null | undefined,
  out: ReadingOut,
): boolean {
  const source = sourceOf(m);
  const feature = m.feature;
  if (source === 'sound') {
    if (ctx.soundImpact <= 0 || !ctx.sound) return false;
    /*
      Bass Boost as a gain (PLAN 27g, 38v-1): the analyser's bass carries the
      slider as a multiplier, which pins a cord reading it at its ceiling at
      2x and up (the press held flat, the kicks moving nothing: `npm run
      bassboost`). The music's hands took it back off the bass and laid it on
      the force when they were the frame loop's own; now they are cords, every
      cord on the bass does, given the slider (absent, the reading as it was).
    */
    const boosted = feature === 'bass' && ctx.bassBoost !== undefined;
    let value = boosted ? bassRouteValue(ctx.sound.bass, ctx.bassBoost) : getAudioValue(ctx.sound, feature as AudioFeatureKey);
    const gain = out.gain;
    if (Number.isFinite(gain)) {
      value = Math.min(1, Math.max(0, value * gain));
    }
    out.value = value;
    out.impact = ctx.soundImpact * (boosted ? bassBoostGain(ctx.bassBoost) : 1);
    return true;
  }
  // The sound by name (or a dragged `[loHz, hiHz]` band, PLAN 30a): read raw
  // from the analyser's reading of this frame, no smoothing, because a mapping
  // on the kick or a band is meant to move with it. On the laptop's second
  // screen (`StageMirror` in CastDisplay.tsx) the projector mirrors `#liquid-canvas`
  // directly and shows the laptop's fold; a standalone network `CastReceiver`
  // rebuilds `AudioData` from the wire (`CastAudio`) with no spectrum behind it,
  // so `bands` cords (fixed or dragged) read nothing there while `sound` cords
  // fold and gate from the wire levels (PLAN 30a-1).
  if (source === 'bands') {
    const reading = ctx.sound?.features;
    if (ctx.soundImpact <= 0 || !reading) return false;
    let value: number;
    if (validBand(m.band)) {
      value = (bandRange ?? cordBandRange(m)).read(reading, m.band);
    } else {
      if (!NAMED.has(feature)) return false;
      value = sourceValue(reading, feature as SourceName);
    }
    const gain = out.gain;
    if (Number.isFinite(gain)) {
      value = Math.min(1, Math.max(0, value * gain));
    }
    out.value = value;
    out.impact = ctx.soundImpact;
    return true;
  }
  // The hits, read as `bands` is: nothing to say with no reading this frame
  // (the source has let its values fall by then anyway).
  if (source === 'hits') {
    if (ctx.soundImpact <= 0 || !ctx.hits || !ctx.sound?.features) return false;
    // A note is a name (hitSource.ts noteClass): Sound Impact at zero still
    // silences it, but turned half down it would read as another note.
    let value = ctx.hits.value(feature);
    const named = isClassFeature(feature);
    const gain = out.gain;
    if (!named && Number.isFinite(gain)) {
      value = Math.min(1, Math.max(0, value * gain));
    }
    out.value = value;
    out.impact = named ? 1 : ctx.soundImpact;
    return true;
  }
  if (source === 'notes') {
    if (!ctx.notes) return false;
    out.value = ctx.notes.value(feature);
    out.impact = 1;
    return true;
  }
  // Shapes have no staleness: an LFO is never out of date, and an envelope
  // that has not been fired reads zero, which is already "nothing to say".
  if (source === 'shape') {
    if (ctx.shapeImpact <= 0 || !ctx.shape) return false;
    out.value = ctx.shape.value(feature as ModulatorFeature);
    out.impact = ctx.shapeImpact;
    return true;
  }
  const reading = source === 'film' ? ctx.film : ctx.room;
  const impact = source === 'film' ? ctx.filmImpact : ctx.roomImpact;
  if (impact <= 0 || !reading || !reading.ready) return false;
  if (now - reading.at > ROOM_STALE_MS) return false;
  out.value = getSceneValue(reading, feature as SceneFeature);
  out.impact = impact;
  return true;
}

/**
 * One cord's reading this frame times its source's master, or null when the
 * source has nothing to say: what the fold below rides a setting by, for a
 * cord aimed at an area (lib/areaCords.ts), which is a hand in one place
 * rather than a setting and so is not folded here.
 *
 * `band` is the caller's own `BandRange` for a dragged band: `AreaHands` keeps
 * one per cord, as it keeps its gate, because a range that is made new reads 0
 * on its first read and a look fade (lookFade.ts `crossfadePatches`) builds
 * every cord's object again each frame. Without it the reading falls back to a
 * range per mapping object (`cordBandRange`), which is right for a one-off
 * read and for a cord object that is held, and wrong across a fade (the review
 * of #511).
 */
export function cordReading(ctx: PatchContext, m: SceneMapping, now: number = performance.now(), band?: BandRange | null): number | null {
  if (!m || m.feature === 'none') return null;
  cordScratch.gain = m.gain ?? NaN;
  if (!liveValue(ctx, m, now, band, cordScratch)) return null;
  return cordScratch.value * cordScratch.impact;
}

/** A cord the fold rides: aimed at a setting, not at an area (`AreaTarget`s are not settings) or the motor's music cord (`role: 'spin'`, read by `frame/house.ts`). */
const onSetting = (m: SceneMapping): m is SceneMapping & { setting: keyof VisualizerSettings } =>
  m.area === undefined && !!SETTING_TRAVEL[m.setting as keyof VisualizerSettings] && m.role !== 'spin';

interface BayCordState {
  source: PatchSource;
  hasBand: boolean;
  bandLo: number;
  bandHi: number;
  feature: string;
  setting: keyof VisualizerSettings;
  layer: number | 'all';
  mode: string;
  gate: CordGate;
  band: BandRange | null;
  seen: boolean;
}

/**
 * The patch bay, folded.
 *
 * A class rather than a function because it holds its own scratch: folding
 * produces one settings object for the picture and one per plate, and
 * allocating four of those sixty times a second to throw them away is the kind
 * of thing that shows up as a stutter long before it shows up as a bug.
 *
 * `out[0]` is the global fold — everything aimed at no layer in particular —
 * and `out[1 + i]` is layer `i`, which is the global fold plus whatever was
 * aimed at that plate. When nothing applies, the entries *are* `base` rather
 * than a copy of it, so the ordinary case costs a few comparisons.
 */
export class PatchBay {
  /** [global, layer 0, layer 1, …]. Entries alias `base` when nothing folded. */
  readonly out: VisualizerSettings[];
  private readonly scratch: VisualizerSettings[];
  /**
   * Per-cord gate envelope and dragged-band range (PLAN 30a), held in order so
   * matching the first unseen entry with the same key fields keeps twin cords
   * distinct without building key strings, Maps, or iterators per step (PLAN 53-13-1).
   */
  private readonly cords: BayCordState[] = [];
  private readonly live: LiveCord[] = [];
  private liveCount = 0;
  private readonly touched: Uint8Array;
  private readonly readingScratch: ReadingOut = { value: 0.5, impact: 0.5, gain: 0.5 };
  /** The setting cords' numbers by place in the folded lists, `BAY_NUMS` a cord (`readBayNums`); grown, never shrunk. */
  private nums = new Float64Array(8 * BAY_NUMS);
  /** The cord object each place's numbers were read off. */
  private readonly numsOf: (SceneMapping | undefined)[] = [];
  private lastNow: number | null = null;
  private lastGlobalBase: VisualizerSettings | null = null;
  private readonly dirtyKeys: (keyof VisualizerSettings)[][];
  private readonly dirtyCounts: Int32Array;
  private readonly gPrevDirty: (keyof VisualizerSettings)[] = [];
  private gPrevCount = 0;
  private readonly layerBase: (VisualizerSettings | null)[];
  private readonly layerGlobalBase: (VisualizerSettings | null)[];
  private readonly layerMine: (VisualizerSettings | null | undefined)[];
  /** The picture's fold on numbers (lib/bayNumbers.ts, PLAN 50c-7d-3). */
  private readonly picture = new PictureFold();
  /** Each layer's fold on numbers (lib/bayNumbers.ts, PLAN 50c-7d-3a). */
  private readonly layerFolds: PictureFold[];

  constructor(base: VisualizerSettings, maxLayers = 3) {
    const slots = maxLayers + 1;
    this.scratch = Array.from({ length: slots }, () => ({ ...base }));
    this.out = this.scratch.map(() => base);
    this.touched = new Uint8Array(Math.max(1, maxLayers));
    this.dirtyKeys = Array.from({ length: slots }, () => []);
    this.dirtyCounts = new Int32Array(slots);
    this.layerBase = Array.from({ length: maxLayers }, () => null);
    this.layerGlobalBase = Array.from({ length: maxLayers }, () => null);
    this.layerMine = Array.from({ length: maxLayers }, () => undefined);
    this.layerFolds = Array.from({ length: maxLayers }, () => new PictureFold());
  }

  /** The picture: everything not aimed at one plate. */
  get global(): VisualizerSettings { return this.out[0]; }
  /** How plate `i` should move. */
  layer(i: number): VisualizerSettings { return this.out[Math.min(this.out.length - 1, 1 + Math.max(0, i))]; }

  /*
    The next live cord's slot, kept and written in place, its numbers written
    by the caller (PLAN 50c-7d-3): a fraction handed to a call V8 does not
    inline is a new boxed number, so the value, impact and depth go on the
    slot's own fields rather than through arguments.
  */
  private nextLive(m: SettingCord): LiveCord {
    let slot = this.live[this.liveCount];
    if (!slot) {
      slot = { m, value: 0.5, impact: 0.5, depth: 0.5 };
      this.live[this.liveCount] = slot;
    } else {
      slot.m = m;
    }
    this.liveCount++;
    return slot;
  }

  private collectCord(
    m: SceneMapping,
    /** The cord's place in the folded lists, where its numbers are held. */
    at: number,
    ctx: PatchContext,
    layers: number,
    now: number,
    dt: number,
  ): boolean {
    /*
      A cord aimed at an area is a hand there (lib/areaCords.ts), not a
      setting, and is turned away before anything reads its depth (PLAN
      50c-7d-2). Each look writes its cords as literals with the keys each
      needs, so a read of `m.depth` meets a dozen shapes and V8 reads it
      through its generic path, which hands back a field holding a fraction
      as a new boxed number on every read (as 50c-7c-8 found in the hands).
      The depth was read first, so every hand cord in the list paid a box a
      frame only to be turned away by the line after it: Classic's five
      beat hands (#1399) took the fold from 198 to 326 B a frame. Both lines
      only return false, so their order changes nothing the fold computes.
    */
    if (!m || m.feature === 'none' || !onSetting(m)) return false;
    const o = at * BAY_NUMS;
    if (this.numsOf[at] !== m) {
      if (this.nums.length < o + BAY_NUMS) {
        const grown = new Float64Array(2 * (o + BAY_NUMS));
        grown.set(this.nums);
        this.nums = grown;
      }
      readBayNums(m, this.nums, o);
      this.numsOf[at] = m;
    }
    const nums = this.nums;
    const depth = nums[o + B_DEPTH];
    if (!depth) return false;
    const where = layerOf(m);
    // A patch aimed at a plate that is not on the stage tonight is simply
    // not applied. Silently, because layer count is a property of the look
    // and an operator who drops to one layer has not made a mistake.
    if (where !== 'all' && where >= layers) return false;
    const src = sourceOf(m);
    const isSoundCord = src === 'sound' || src === 'bands' || (src === 'hits' && !isClassFeature(m.feature));
    const isGated = isSoundCord && m.mode === 'gate';
    const hasDragBand = src === 'bands' && validBand(m.band);
    let state: BayCordState | undefined;
    if (isGated || hasDragBand) {
      const mode = m.mode ?? 'follow';
      const bandLo = hasDragBand ? m.band![0] : 0;
      const bandHi = hasDragBand ? m.band![1] : 0;
      for (let i = 0; i < this.cords.length; i++) {
        const s = this.cords[i];
        if (
          !s.seen &&
          s.source === src &&
          s.setting === m.setting &&
          s.layer === where &&
          s.mode === mode &&
          s.hasBand === hasDragBand &&
          (hasDragBand ? (s.bandLo === bandLo && s.bandHi === bandHi) : s.feature === m.feature)
        ) {
          state = s;
          break;
        }
      }
      if (!state) {
        state = {
          source: src,
          hasBand: hasDragBand,
          bandLo,
          bandHi,
          feature: m.feature,
          setting: m.setting,
          layer: where,
          mode,
          gate: new CordGate(),
          band: hasDragBand ? new BandRange() : null,
          seen: true,
        };
        this.cords.push(state);
      } else {
        state.seen = true;
        if (hasDragBand && !state.band) state.band = new BandRange();
      }
    }
    this.readingScratch.gain = nums[o + B_GAIN];
    const ok = liveValue(ctx, m, now, state?.band, this.readingScratch);
    if (isGated && state) {
      const impact = ok ? this.readingScratch.impact : ctx.soundImpact;
      if (impact <= 0) return false;
      // The gate's inputs written on it, as the hands write theirs (`CordGate.stepIn`): a gated cord here is
      // `mode: 'gate'`, which `gated` reads as gated, so this is `step`'s gated path on the numbers held.
      const gate = state.gate;
      gate.x = ok ? this.readingScratch.value : 0;
      gate.th = nums[o + B_THRESH];
      gate.attack = nums[o + B_ATTACK];
      gate.release = nums[o + B_RELEASE];
      gate.stepIn(dt, true);
      const l = this.nextLive(m);
      l.value = gate.env;
      l.impact = impact;
      l.depth = depth;
      if (where === 'all') return true;
      this.touched[where] = 1;
      return false;
    }
    if (!ok) return false;
    const l = this.nextLive(m);
    l.value = this.readingScratch.value;
    l.impact = this.readingScratch.impact;
    l.depth = depth;
    if (where === 'all') return true;
    this.touched[where] = 1;
    return false;
  }

  fold(
    base: VisualizerSettings,
    ctx: PatchContext,
    layerCount: number,
    /** Passed in rather than read here, so staleness and gates can be tested without a clock. */
    now: number = performance.now(),
    /**
     * Patches that belong to the rig rather than the look: sound learn's
     * mappings (`soundLearn.ts`), which live in the MIDI map and so ride
     * whatever look is up. Folded after the look's own, by the same
     * arithmetic, so a learned kick on Turbulence and a look's patch on
     * Turbulence add and clamp exactly as two patches in one look do.
     */
    extra?: readonly SceneMapping[],
    /**
     * A plate's own look, by layer, or nothing where the plate follows the
     * front (PLAN.md §16a). Only its `PER_LAYER` keys are read: those are how
     * that plate's solver moves, and every other key is the picture, which
     * there is one of. It is the plate's *base*, not a patch over it, so the
     * look's patches ride it exactly as they ride the front: a kick on
     * Turbulence aimed at every plate adds to the back plate's own
     * Turbulence, not to the front's. The back look's own patches are not
     * folded; the patch bay is the front look's, and aims at plates by index.
     */
    plates?: readonly (VisualizerSettings | null | undefined)[],
  ): void {
    const dt = this.lastNow === null ? 0 : Math.max(0, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const layers = Math.max(1, Math.min(this.scratch.length - 1, layerCount));
    for (let i = 0; i < this.out.length; i++) this.out[i] = base;

    let anyOwn = false;
    if (plates) for (let i = 0; i < layers; i++) if (plates[i]) anyOwn = true;

    const own = base.sceneMappings;
    const ownLen = own ? own.length : 0;
    const extraLen = extra ? extra.length : 0;
    if (ownLen === 0 && extraLen === 0 && !anyOwn) {
      this.cords.length = 0;
      for (let i = 0; i < this.live.length; i++) this.live[i].m = null;
      this.liveCount = 0;
      return;
    }

    // One pass to find what is actually live, so a patch list with nothing
    // plugged in on the other end costs a walk and no copying.
    for (let i = 0; i < this.cords.length; i++) this.cords[i].seen = false;
    for (let i = 0; i < layers; i++) this.touched[i] = 0;
    this.liveCount = 0;
    let anyGlobal = false;
    if (own) {
      for (let i = 0; i < ownLen; i++) {
        if (this.collectCord(own[i], i, ctx, layers, now, dt)) anyGlobal = true;
      }
    }
    if (extra) {
      for (let i = 0; i < extraLen; i++) {
        if (this.collectCord(extra[i], ownLen + i, ctx, layers, now, dt)) anyGlobal = true;
      }
    }
    let write = 0;
    for (let i = 0; i < this.cords.length; i++) {
      const s = this.cords[i];
      if (s.seen) this.cords[write++] = s;
    }
    this.cords.length = write;
    for (let i = this.liveCount; i < this.live.length; i++) this.live[i].m = null;
    if (this.liveCount === 0 && !anyOwn) return;

    // The picture first: the global fold is what a layer fold starts from, so
    // a patch on "all" reaches every plate through it rather than being
    // applied twice.
    const g = this.scratch[0];
    this.gPrevCount = 0;
    if (anyGlobal) {
      this.foldPicture(g, base);
      this.out[0] = g;
    }
    const pictureFor = this.out[0];

    for (let i = 0; i < layers; i++) {
      this.out[1 + i] = pictureFor;
      const mine = plates?.[i] ?? null;
      if (!this.touched[i] && !mine) {
        this.layerBase[i] = null;
        continue;
      }
      const layerFold = this.layerFolds[i];
      layerFold.rideLayer(this.live, this.liveCount, i, base, mine, anyGlobal ? this.picture : null, PER_LAYER, SETTING_TRAVEL);
      const s = this.scratch[1 + i];
      const slot = 1 + i;
      if (this.layerBase[i] === pictureFor && this.layerGlobalBase[i] === base && this.layerMine[i] === mine) {
        const sDst = s as unknown as Record<string, unknown>;
        const picSrc = pictureFor as unknown as Record<string, unknown>;
        const mineSrc = mine ? (mine as unknown as Record<string, unknown>) : null;
        const lKeys = this.dirtyKeys[slot];
        const lCount = this.dirtyCounts[slot];
        for (let k = 0; k < lCount; k++) {
          const key = lKeys[k];
          if (layerFold.writes(key)) continue;
          sDst[key] = (mineSrc && PER_LAYER.has(key) && key in mineSrc) ? mineSrc[key] : picSrc[key];
        }
        if (anyGlobal) {
          for (let k = 0; k < this.gPrevCount; k++) {
            const key = this.gPrevDirty[k];
            if (layerFold.writes(key)) continue;
            if (mineSrc && PER_LAYER.has(key) && key in mineSrc) continue;
            sDst[key] = picSrc[key];
          }
          const gKeys = this.dirtyKeys[0];
          const gCount = this.dirtyCounts[0];
          for (let k = 0; k < gCount; k++) {
            const key = gKeys[k];
            if (layerFold.writes(key)) continue;
            if (mineSrc && PER_LAYER.has(key) && key in mineSrc) continue;
            sDst[key] = picSrc[key];
          }
        }
      } else {
        Object.assign(s, pictureFor);
        this.layerBase[i] = pictureFor;
        this.layerGlobalBase[i] = base;
        this.layerMine[i] = mine;
        if (mine) {
          // The global fold again, from this plate's own solver settings: what
          // the picture's fold put on a `PER_LAYER` key it put on the front's
          // value, so that key goes back to this plate's look and the patches
          // aimed at every plate ride it from there. Keys the picture reads
          // stay as the picture folded them.
          const into = s as unknown as Record<string, unknown>;
          const from = mine as unknown as Record<string, unknown>;
          for (let k = 0; k < PER_LAYER_KEYS.length; k++) {
            const key = PER_LAYER_KEYS[k];
            if (key in from) into[key] = from[key];
          }
        }
      }
      this.dirtyCounts[slot] = layerFold.write(s, this.dirtyKeys[slot], SETTING_TRAVEL);
      this.out[1 + i] = s;
    }
  }

  /**
   * The picture's fold: `base` with every live cord aimed at every plate
   * ridden onto it, into `g`, the bay's own copy, which already holds `base`
   * but for the keys last frame's fold wrote (`dirtyKeys[0]`). Folded on
   * numbers and each setting written once (lib/bayNumbers.ts `PictureFold`,
   * PLAN 50c-7d-3, which says why); a key written this frame is not restored
   * first, since the write replaces it, and every other key last frame wrote
   * is. The layer folds read `g` and the dirty keys as `ride` left them.
   */
  private foldPicture(g: VisualizerSettings, base: VisualizerSettings): void {
    const picture = this.picture;
    picture.ride(this.live, this.liveCount, base, SETTING_TRAVEL);
    const gDst = g as unknown as Record<string, unknown>;
    if (this.lastGlobalBase === base) {
      const gSrc = base as unknown as Record<string, unknown>;
      const keys = this.dirtyKeys[0];
      const count = this.dirtyCounts[0];
      for (let d = 0; d < count; d++) {
        const key = keys[d];
        this.gPrevDirty[d] = key;
        if (!picture.writes(key)) gDst[key] = gSrc[key];
      }
      this.gPrevCount = count;
    } else {
      Object.assign(g, base);
      this.lastGlobalBase = base;
    }
    this.dirtyCounts[0] = picture.write(g, this.dirtyKeys[0], SETTING_TRAVEL);
  }
}
