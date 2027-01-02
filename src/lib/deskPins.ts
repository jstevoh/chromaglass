/**
 * Everything a desk is allowed to put a fader on.
 *
 * The desks used to ride `LEARNABLE_SETTINGS` — the forty a MIDI control can
 * be taught — and that was the whole of what could reach a strip. The settings
 * panel meanwhile draws eighty-six sliders. So a fader that exists in the app,
 * that you can see and drag, could not be put on the surface you actually play
 * the show from: the answer to "I want Refraction out where I can reach it"
 * was "open Settings, scroll, and find it again next song".
 *
 * This is one list of what a control *is* — its label, its range, and the
 * settings section it lives in — used by everything that would otherwise keep
 * its own: Perform's rides, Design's recipe, the pin chips in the settings
 * panel, the patch bay, the phone's sliders and a sequence stage's glides. MIDI
 * is the other half of it: its forty-odd come from `LEARNABLE_SETTINGS`.
 *
 * **One range per setting, and it is the sheet's.** This used to say the
 * opposite — that a fader wants the musically useful part of a control's travel
 * and the panel wants all of it, so the two should differ. What that bought, in
 * practice, was Speed at 0–0.3 on the sheet, 0.005–0.3 on a fader, 0.005–0.6
 * on the phone and 0.005–0.15 in a sequence stage: four ideas of one control,
 * so the same position meant a different speed depending on which surface a
 * hand was on, and a value set on one could not be reached from another. The
 * sheet's ranges have since been cut to the useful part (Speed stops at 0.3
 * because the timestep stops growing near 0.21), so there is nothing left for a
 * second range to be for. Every surface rides the sheet's, and `npm run panel`
 * reads the sheet's own source to hold them to it.
 *
 * **A control that only takes whole steps says so.** The kaleidoscope's folds
 * are five buttons on the sheet, and the octaves of turbulence detail and the
 * layer count are whole numbers there. A fader swept across any of them wrote
 * everything in between, which the sheet cannot show: the renderer rounds 3.4
 * folds to three, a count the sheet does not offer, and a layer count between
 * one and two is read as one in some places and two in others. `step` is how a
 * surface knows to land on a step.
 *
 * `scripts/panel.mjs` reads the panel's own source and fails if a slider
 * appears there with no entry here, with a different range from the one here,
 * or an entry here names a section that does not exist — the lists cannot
 * drift in silence.
 */

import { LEARNABLE_SETTINGS, curveOf, travelOf, handValueAt } from './midi.ts';
import { MIX_CONTROLS } from './mixer.ts';
import { FADE_CONTROLS } from './mixFade.ts';
import type { VisualizerSettings } from '../types.ts';

/**
 * The most dye diffusion any look is given. It is defined in
 * `panelLearnable.ts`, with what it measured, beside the control whose top it
 * is (PLAN 35c-9); passed on from here because this is where `lucky.ts` reads
 * it.
 */
export { DIFFUSION_CEILING } from './panelLearnable.ts';

export interface DeskSpec {
  key: keyof VisualizerSettings;
  label: string;
  min: number;
  max: number;
  /** Which settings section it is shown in, so a picker can group by it. */
  section: string;
  /**
   * Set only on a control that takes whole steps (folds, octaves, layers): the
   * size of one. Every surface that can move it lands on a step.
   */
  step?: number;
  /**
   * Set only on a dial widened past where the looks live: the width its
   * travel had before, which Evolve's wander is still a fifth of (see
   * `wanderSpan` on `LEARNABLE_SETTINGS` in `midi.ts`).
   */
  wanderSpan?: number;
}

/** Where each of the MIDI forty is shown in the panel. */
const SECTION_OF: Record<string, string> = {
  dimmer: 'master',
  stageMode: 'master',
  deskBrightness: 'master',
  closestViewers: 'master',
  night: 'master',
  audioImpact: 'audio-input',
  pourSweep: 'interaction',
  automateRate: 'automation',
  globalSpeed: 'master',
  dyeBudget: 'texture',
  turbulenceScale: 'texture',
  plateRock: 'tilt',
  rockDepth: 'tilt',
  dropAmount: 'tilt',
  frameSway: 'look',
  slosh: 'tilt',
  plateTiltX: 'tilt',
  faradayHz: 'tilt',
  faraday: 'tilt',
  faradayHz2: 'tilt',
  faraday2: 'tilt',
  faradayRock: 'tilt',
  faradayGain: 'tilt',
  vortexRings: 'tilt', vortexEdge: 'tilt', vortexSpeed: 'tilt', vortexAngle: 'tilt', vortexLight: 'tilt', vortexHold: 'tilt', vortexHueA: 'tilt', vortexHueB: 'tilt',
  plateTiltY: 'tilt',
  beatSqueeze: 'show',
  glassRoll: 'show',
  kickBloom: 'show',
  melodyWalk: 'show',
  beatAccent: 'show',
  fingering: 'show',
  beads: 'show',
  beadDrops: 'show',
  dishSpread: 'show',
  cells: 'show',
  bubbles: 'texture',
  bubbleMelt: 'texture',
  bubbleFizz: 'texture',
  bubbleWobble: 'texture',
  bubbleDrift: 'texture',
  bubbleRaft: 'texture',
  saturationBoost: 'look',
  colourBody: 'look',
  edgeRelief: 'look',
  crispEdges: 'look',
  projectorFocus: 'look',
  bubbleGlow: 'look',
  bubbleTint: 'look',
  lacing: 'texture',
  benDay: 'look',
  lightPlay: 'lamp',
  lampMotion: 'lamp',
  lampHotspot: 'lamp',
  secondLamp: 'lamp',
  lampGround: 'lamp',
  heat: 'lamp',
  iridescence: 'lamp',
  camera: 'camera',
  lensType: 'camera',
  cameraShutter: 'camera',
  lensFNumber: 'camera',
  lensDistortion: 'camera',
  lensDispersion: 'camera',
  prismAngle: 'camera',
  focus: 'camera',
  aperture: 'camera',
  bloom: 'camera',
  lightModel: 'camera',
  rays: 'camera',
  raysLamp: 'camera',
  markMix: 'mark',
  markX: 'mark',
  markY: 'mark',
  markScale: 'mark',
  // Drawn with the logo it holds; it had no line here and so was filed under Light Show Look.
  logoRevealBeats: 'mark',
  inkTitleSize: 'mark',
  inkTitleY: 'mark',
  inkTitleSweep: 'mark',
  sharpness: 'look',
  particles: 'texture',
  particleMix: 'texture',
  granulation: 'texture',
  dyeIndexBoost: 'look',
  macroZoom: 'macro',
  macroSync: 'macro',
  macroChase: 'macro',
  hueJourney: 'show',
  openingVariety: 'show',
  backgroundLoop: 'show',
  dishVignette: 'show',
  lumia: 'lamp',
  lumiaSpeed: 'lamp',
  chemistry: 'reactions',
  chemistryPattern: 'reactions',
  chemistryWidth: 'reactions',
  turingPrint: 'reactions',
  turingInk: 'reactions',
  turingDrift: 'reactions',
  waterGlass: 'reactions',
  particleTracers: 'reactions',
  tracerShimmer: 'reactions',
  physarum: 'reactions',
  physarumSense: 'reactions',
  dlaGrowth: 'reactions',
  dlaBranching: 'reactions',
  gelWheel: 'lamp',
  cutGels: 'cutgels', cutSpeed: 'cutgels', cutCount: 'cutgels', cutSize: 'cutgels', cutHue: 'cutgels', cutSpread: 'cutgels', cutLiquid: 'cutgels', cutLift: 'cutgels', cutKick: 'cutgels', cutSnare: 'cutgels', cutHats: 'cutgels',
  slitScan: 'slitscan', slitSpeed: 'slitscan', slitReach: 'slitscan', slitAt: 'slitscan', slitSweep: 'slitscan', slitTurn: 'slitscan', slitFlash: 'slitscan', slitGel: 'slitscan', slitShut: 'slitscan',
  moireAmount: 'moire',
  moireAngle: 'moire',
  moireSpin: 'moire',
  feedback: 'videoloop',
  feedbackZoom: 'videoloop',
  feedbackTurn: 'videoloop',
  feedbackShiftX: 'videoloop',
  feedbackShiftY: 'videoloop',
  feedbackDelay: 'videoloop',
  feedbackFocus: 'videoloop',
  feedbackPeaking: 'videoloop',
  feedbackContrast: 'videoloop',
  feedbackGain: 'videoloop',
  feedbackHue: 'videoloop',
  feedbackKey: 'videoloop',
  feedbackGlass: 'videoloop',
  feedbackGlassTurn: 'videoloop',
  feedbackEdge: 'videoloop',
  tape: 'signal',
  tapeTear: 'signal',
  tapeRoll: 'signal',
  tapeSmear: 'signal',
  tapeSnow: 'signal',
  tapeLines: 'signal',
  glitch: 'signal',
  colorizer: 'signal',
  colorizerBands: 'signal',
  colorizerTurn: 'signal',
  raster: 'signal',
  rasterLines: 'signal',
  rasterHeight: 'signal',
  rasterSmooth: 'signal',
  beatLead: 'audio-input',
  inputDelay: 'audio-input',
  lookShuffleEvery: 'audio-input',
  filmDrive: 'film',
  // The video's framing (PLAN 14ag), learnable in midi.ts, drawn in Video.
  filmZoom: 'film', filmX: 'film', filmY: 'film', filmRing: 'film',
  // The four masters, with the patch bay they pull down.
  filmImpact: 'film',
  soundImpact: 'audio-input',
  shapeImpact: 'patches',
  lfo1Bars: 'patches', lfo1Shape: 'patches', lfo1Restart: 'patches',
  lfo2Bars: 'patches', lfo2Shape: 'patches', lfo2Restart: 'patches',
  lfo3Bars: 'patches', lfo3Shape: 'patches', lfo3Restart: 'patches',
  lfo4Bars: 'patches', lfo4Shape: 'patches', lfo4Restart: 'patches',
  env1Attack: 'patches', env1Decay: 'patches', env1On: 'patches',
  env2Attack: 'patches', env2Decay: 'patches', env2On: 'patches',
  sceneImpact: 'room',
  sceneDrive: 'room',
  sceneHands: 'room',
  kaleidoscope: 'kaleidoscope',
  kaleidoSpin: 'kaleidoscope',
  kaleidoZoom: 'kaleidoscope',
  mazeDetail: 'ferro',
  magnetSize: 'ferro',
  filmPhysics: 'camera',
  soapFilm: 'special',
  soapFilmRate: 'special',
  soapFilmAngle: 'special',
  soapFilmTilt: 'special',
  soapFilmLamp: 'special',
  soapFilmElastic: 'special',
  soapFilmThin: 'special',
  glow: 'special',
  glowShear: 'special',
  glowRecharge: 'special',
  glitter: 'special',
  lensStop: 'special',
  sideLight: 'lamp',
  sideLightHue: 'lamp',
  sideLightGel: 'lamp',
  sideLightAngle: 'lamp',
  darkField: 'darkfield',
  uvLamp: 'darkfield',
  uvFade: 'darkfield',
  fireLamp: 'darkfield',
  edgeLamp: 'darkfield',
  clockGlow: 'darkfield',
  fireFlicker: 'darkfield',
  inkWater: 'darkfield',
  foamOptics: 'darkfield',
  foamBorder: 'darkfield',
  backDepth: 'darkfield',
  rheinberg: 'darkfield',
  rheinbergInner: 'darkfield',
  rheinbergOuter: 'darkfield',
  polariser: 'darkfield',
  analyserAngle: 'darkfield',
  quarterWave: 'darkfield',
  birefringence: 'darkfield',
  dishStress: 'darkfield',
  cellophaneLayers: 'darkfield',
  cellophaneAngle: 'darkfield',
  tank: 'special',
  tankFeed: 'special',
  tankWeight: 'special',
  tankNozzle: 'special',
  tankDrain: 'special',
  tankHue: 'special',
  phaseDisplace: 'ferro',
  oilBodies: 'oil',
  filmHold: 'oil',
  meniscus: 'oil',
  filmStick: 'oil',
  filmPop: 'oil',
  foamCoarsen: 'oil',
  satellites: 'oil',
  oilWeight: 'oil',
  oilThickness: 'oil',
  waxGlow: 'oil',
  soapBreakdown: 'oil',
  alcoholBurst: 'oil',
  clearFilm: 'oil',
  clearFilmDye: 'oil', clearFilmArms: 'oil', clearFilmPulse: 'oil', clearFilmStars: 'oil',
  thinGap: 'squish',
  gapThickness: 'squish',
  shearThinning: 'squish', shearThickening: 'squish', oddViscosity: 'squish', oilPartition: 'squish', stickSlip: 'squish', activeNematic: 'squish', wind: 'squish', windFlutter: 'squish', brushwork: 'squish',
  liquidMl: 'squish', coverWeight: 'squish', dryTime: 'squish',
  glassSmear: 'squish',
  glassSmearAngle: 'squish',
  layerDepth: 'squish',
  pacing: 'automation',
  songFollow: 'automation',
  spinRpm: 'spin',
  spinAuto: 'spin',
  spinBeats: 'spin',
  twoProjectors: 'layers',
  // The projector bank (PLAN 51a), drawn at the top of the Mixer.
  projLampA: 'mixer', projLampB: 'mixer', projShutterA: 'mixer', projShutterB: 'mixer', projCross: 'mixer', projFocusA: 'mixer', projFocusB: 'mixer', projRack: 'mixer', projDeck: 'mixer',
  // The mixer's channel strips, all in its own section.
  ...Object.fromEntries(MIX_CONTROLS.map(c => [String(c.key), 'mixer'])),
  // And each row's fade time (lib/mixFade.ts), beside its strip.
  ...Object.fromEntries(FADE_CONTROLS.map(c => [String(c.key), 'mixer'])),
  // Moved from FROM_PANEL (PLAN 35c-9):
  turbulenceDetail: 'texture', grainScale: 'texture', layerScaleVariety: 'texture', boundaryContrast: 'texture',
  glossiness: 'look', postBlurRadius: 'look',
  chromaticAberration: 'camera', refraction: 'camera', microDroplets: 'camera', thinFilm: 'camera',
  gelSpeed: 'lamp', lampWarmth: 'lamp', transmission: 'lamp', exposure: 'lamp', thicknessOptics: 'lamp', spectralOptics: 'lamp',
  moireSlide: 'moire', moireRatio: 'moire', moireDensity: 'moire', moireGap: 'moire', moireCurl: 'moire',
  stock: 'stock', stockGrain: 'stock', stockGrainSize: 'stock', stockWeave: 'stock', stockGate: 'stock',
  physicsLens: 'physics', physicsLensDetail: 'physics',
  ssfrDroplets: 'darkfield', ssfrGloss: 'darkfield', photonCaustics: 'darkfield', causticDispersion: 'darkfield', subsurfaceGlow: 'darkfield', falloffRadius: 'darkfield', falloffSoftness: 'darkfield',
  filmMix: 'film', filmKey: 'film',
  macroHold: 'macro', macroAimX: 'macro', macroAimY: 'macro', macroCells: 'macro', macroCellScale: 'macro', macroLacing: 'macro', macroDepth: 'macro', macroRelief: 'macro', dropLight: 'macro', macroFine: 'macro', macroEdge: 'macro',
  platePressure: 'squish', plateCurve: 'squish', glassGrooves: 'squish', depthDrag: 'squish', plateSpring: 'squish', rainDrip: 'squish',
  phaseAmount: 'ferro', phaseScale: 'ferro', phaseSharp: 'ferro', magnetStrength: 'ferro', magnetHeight: 'ferro', magnetX: 'ferro', magnetY: 'ferro', magnetWalk: 'ferro', ferroLabyrinth: 'ferro',
  tempoSync: 'master',
  vorticityConfinement: 'physics', solutalBuoyancy: 'physics', doubleDiffusion: 'physics', evaporationRate: 'physics', heatDecay: 'physics', diffusionRate: 'physics', buoyancy: 'physics', advection: 'physics', damping: 'physics',
  oilTension: 'oil', surfactantFlow: 'oil', holdApart: 'oil',
  plateUpright: 'tilt', tiltDirection: 'tilt',
  phIndicator: 'reactions', bzReaction: 'reactions', liesegang: 'reactions',
  airVelocity: 'interaction', vibrationFrequency: 'interaction', dropHeight: 'interaction',
  surge: 'automation',
  rotationSpeed: 'spin', spinImpulse: 'spin', spinDrag: 'spin', spinDirection: 'spin', spinWander: 'spin', spinAudioDepth: 'spin',
  ledSpeed: 'layers', centerGravity: 'layers', cometSpeed: 'layers', cometAngle: 'layers', gooeyEffect: 'layers',
};

const FROM_MIDI: DeskSpec[] = LEARNABLE_SETTINGS.map(s => ({ ...s, section: SECTION_OF[String(s.key)] ?? 'look' }));

/**
 * The rest of the panel: pinnable controls MIDI does not learn. Only setup,
 * calibration, logo placement and the structural plate count stay here (PLAN
 * 35c-9). Every slider a hand rides is among the learnable rows, the panel's
 * own in `panelLearnable.ts`, which says why each of these nine was left out.
 */
const FROM_PANEL: DeskSpec[] = [
  { key: 'sensitivity', label: "Sensitivity", min: 0.1, max: 3, section: 'audio-input' },
  { key: 'bassBoost', label: "Bass Boost", min: 0.25, max: 5, section: 'audio-input', wanderSpan: 2 },
  { key: 'beatPrediction', label: "Beat Prediction", min: 0, max: 1, section: 'audio-input' },
  { key: 'sceneDeadzone', label: "Deadzone", min: 0, max: 1, section: 'room' },
  { key: 'sceneSmooth', label: "Smoothing", min: 0, max: 1, section: 'room' },
  { key: 'markScale', label: "Logo Size", min: 0.03, max: 1, section: 'mark' },
  { key: 'markX', label: "Logo Across", min: 0, max: 1, section: 'mark' },
  { key: 'markY', label: "Logo Up", min: 0, max: 1, section: 'mark' },
  { key: 'layerCount', label: "Layers", min: 1, max: 2, section: 'layers', step: 1 },
];

/** Everything that can be pinned to a desk, what MIDI learns first. */
export const PINNABLE: DeskSpec[] = [...FROM_MIDI, ...FROM_PANEL];

export const PIN_RANGE = new Map<string, DeskSpec>(PINNABLE.map(s => [String(s.key), s]));

/**
 * A setting's value as how far along its own control it sits (0 to 1), and back.
 *
 * For a surface that draws its own native slider rather than one of the
 * shared ones (the Design sheet's Evolve Speed), so that it still takes the
 * registry's range and the setting's curve instead of a copy of either: when
 * Evolve Speed went on to 3 (PLAN 27h-1), that sheet was the one place left
 * stopping at 1 on a straight throw.
 */
export function travelOfKey(key: keyof VisualizerSettings, value: number | undefined): number {
  const s = PIN_RANGE.get(String(key));
  return s ? travelOf(value ?? s.min, s.min, s.max, curveOf(key)) : value ?? 0;
}
export function valueOfKey(key: keyof VisualizerSettings, at: number): number {
  const s = PIN_RANGE.get(String(key));
  return s ? handValueAt(at, s.min, s.max, curveOf(key)) : at;
}

/**
 * Where a value lands on a control that only takes whole steps; on any other
 * control, where it already is.
 *
 * Counted from the bottom of the travel rather than from zero, so a control
 * whose steps start at 1 (octaves, layers) lands on 1, 2, 3 rather than on the
 * half-steps between them, and clamped, because rounding the top step up must
 * not carry a value past the end.
 */
export function onStep(spec: { min: number; max: number; step?: number }, value: number): number {
  if (!spec.step) return value;
  const at = spec.min + Math.round((value - spec.min) / spec.step) * spec.step;
  return at < spec.min ? spec.min : at > spec.max ? spec.max : at;
}

/** The same for a setting named by its key, for code that holds only the key. */
export const onSettingStep = (key: string, value: number): number => {
  const spec = PIN_RANGE.get(key);
  return spec ? onStep(spec, value) : value;
};

/** Which desk a pin is for. */
export type DeskSurface = 'perform' | 'design';

/**
 * What Design's recipe starts as: the controls a look is actually built from.
 *
 * It used to be a constant inside the bench, which is why the bench could not
 * be changed — the eight were the right eight and also the only eight.
 *
 * The owner (2026-11-07): "the recipe box only has two controls?" The first
 * eight are the owner's, and six of them (Speed, Turbulence, Soap Bursts, Beat
 * Squeeze, Macro Zoom, Evolve Speed) are rides too. Since a tab could hold
 * both strips, one control is drawn in one place (`drawnElsewhere` in
 * deskLayout.ts) and the Rides keep theirs, so on the Perform tab that ships
 * the Recipe drew Swirl and Gravity and a line saying where the rest were.
 * The rule is right; the strip was a copy of the other one. The six after
 * the owner's eight are look-building controls that no ride and no panel on
 * Perform's deck already has: the oil's tension, the bubbles, the colour's
 * saturation and sheen, the lamp's warmth and the hue's journey. On Perform
 * the Recipe draws eight of its own again, and on a tab without the Rides it
 * draws all fourteen, two short of `MAX_PINS` so a pick still fits.
 * `npm run desklayout` counts them.
 */
export const DEFAULT_RECIPE: (keyof VisualizerSettings)[] = [
  // Granulation is off the strip: it made a few jagged cuts in the dye and
  // read as a fault. The physics dials in its place each do something large.
  'globalSpeed', 'turbulenceScale', 'vorticityConfinement', 'plateUpright',
  'surfactantFlow', 'beatSqueeze', 'macroZoom', 'automateRate',
  'oilTension', 'bubbles', 'saturationBoost', 'iridescence', 'lampWarmth', 'hueJourney',
];

/*
  What a performer rides. Each has to pass three tests: it shows on any look
  within a second, pulling it back undoes it, and it does something no other
  ride does.

  Dimmer (intensity), Speed (motion), Turbulence (calm glass to boiling),
  Beat Press (the kick squeezes the glass), Plate Rock (the kick tips the
  plate and it sloshes back), Soap Bursts (the dye blown apart on the beat),
  Zoom (a dive into the liquid), and Evolve Speed (how far the show wanders
  on its own; raising it from zero switches Random Evolve on).

  Swirl and Gravity were here and are not now, though Choose still has both.
  Swirl only spins up eddies a look already has, so on a calm one it did
  next to nothing. Gravity pours the dye down the plate and pulling it back
  does not bring the dye up again: it is a scene change, not a ride.
*/
export const DEFAULT_RIDES: (keyof VisualizerSettings)[] = [
  'dimmer', 'globalSpeed', 'turbulenceScale', 'beatSqueeze', 'plateRock', 'surfactantFlow', 'macroZoom', 'automateRate',
];

/**
 * How many a strip will hold before it stops being a surface you can read.
 *
 * 14 until 2026-11-07, when the Recipe that ships grew to fourteen (35c-6) and
 * so was full the day it shipped: Choose answered a pick with "A strip holds
 * 14. Take one off first", which `npm run qa`'s recipe pick (Refraction onto
 * the Recipe) caught on the Mac. Sixteen leaves the shipped Recipe room for two
 * picks; on the Rides sixteen one-line rows are 400 px, still a strip read at
 * a glance, and the Recipe's knobs are four rows of four.
 * `npm run desklayout` asks that each strip that ships leaves room for a pick.
 */
export const MAX_PINS = 16;

const KEYS: Record<DeskSurface, string> = {
  perform: 'chromaglass-ride-keys',
  design: 'chromaglass-recipe-keys',
};

/*
  The defaults each desk has shipped with before, so a strip saved as one of
  them is read as never chosen.

  The strip used to be written to storage the first time a desk opened,
  whether or not anyone had chosen anything, so everyone who had ever opened
  the Perform desk kept the rides it shipped with that day, and a new default
  set never reached them (reported: "I'm not seeing any new performance
  controls"). A strip is now stored only when it differs from the defaults,
  and one that matches a set the app used to ship is the defaults.
*/
const SHIPPED: Record<DeskSurface, string[][]> = {
  perform: [
    ['dimmer', 'audioImpact', 'globalSpeed', 'automateRate', 'beatSqueeze', 'macroZoom'],
    ['dimmer', 'globalSpeed', 'automateRate', 'vorticityConfinement', 'plateUpright', 'surfactantFlow', 'beatSqueeze', 'macroZoom'],
  ],
  design: [
    ['globalSpeed', 'turbulenceScale', 'audioImpact', 'beatSqueeze', 'bloom', 'granulation', 'macroZoom', 'automateRate'],
    ['globalSpeed', 'turbulenceScale', 'vorticityConfinement', 'plateUpright', 'surfactantFlow', 'beatSqueeze', 'macroZoom', 'automateRate'],
  ],
};
const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every(k => b.includes(k));

export function loadPins(desk: DeskSurface, fallback: (keyof VisualizerSettings)[]): (keyof VisualizerSettings)[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEYS[desk]) ?? 'null');
    if (Array.isArray(saved)) {
      if (SHIPPED[desk].some(set => sameSet(saved, set))) return fallback;
      // A key saved by an older build may no longer exist; dropping it here
      // rather than at render time means the strip and this list agree about
      // how many things are on it.
      return saved.filter((k: string) => PIN_RANGE.has(k));
    }
  } catch { /* private window */ }
  return fallback;
}

/** Stored only when it is a choice: the defaults are not written, so a new set of them reaches this desk. */
export function savePins(desk: DeskSurface, keys: (keyof VisualizerSettings)[], defaults: readonly (keyof VisualizerSettings)[]): void {
  try {
    if (sameSet(keys.map(String), defaults.map(String))) localStorage.removeItem(KEYS[desk]);
    else localStorage.setItem(KEYS[desk], JSON.stringify(keys));
  } catch { /* private window */ }
}

/** Add or remove one, keeping the order a strip was built in. */
export function togglePin(
  keys: (keyof VisualizerSettings)[],
  key: keyof VisualizerSettings,
  on: boolean,
): (keyof VisualizerSettings)[] {
  if (on) return keys.includes(key) ? keys : [...keys, key].slice(0, MAX_PINS);
  return keys.filter(k => k !== key);
}
