/*
  Mash-up: parts of two looks on one plate, and a re-roll of the colours alone
  (PLAN 10-mash; `npm run mashup`).

  What was asked. The owner, 2027-01-01, from a list of what other visualisers
  do that this one did not: "Mix parts of two looks, or re-roll just the
  colors. Our Randomize rolls everything at once." Randomise (lib/lucky.ts)
  draws some eighty-five settings in one press, so the only way to keep the
  liquid and change its light, or keep a look and change its dyes, was to
  turn the dials by hand.

  Why a mix is made of groups and not of single settings. A look is a real
  dish under a real lamp, and its settings lean on each other: a ferrofluid
  maze needs its magnet, an oil that sinks needs its weight and its tension, a
  reaction needs its chemistry, a pair of crossed polarisers is black unless
  the dish between them is stressed, a moiré sheet needs the lamp it lies on.
  Taking one setting from each look at random, as a genetic mix of numbers
  would, builds liquids that cannot exist: a maze with no field, crossed
  polarisers over plain water. So every setting a look owns belongs to exactly
  one of five groups, each of which is a thing a person could carry from one
  table to another whole:

    dish     the vessel and what is in it: the liquids and how they are poured,
             the glass and the gap, oil, soap and clear film, phase
             separation, the magnet and its fluid, the reactions, bubbles and
             foam, the tank, the heat the liquid feels, and the picture the
             dish opens on. It is one look's dish or the other's, never a
             blend, and the plate is adopted by that look's id, so what the
             engine lays and pours by id (presetPlate.ts) is that look's too.
    colours  what colour things are: the dyes, the backdrop's two papers, the
             LED's colour, the gel wheel, the lamp's warmth, the grade and
             the hues of the parts that carry one.
    motion   the hands and the table: speed, spin, tilt and rock, the air over
             the dish, the glass slid or rolled, the Faraday drive, what the
             beat does to the frame.
    light    the lamp, the optics between it and the wall, the lens and the
             camera, and everything done to the picture after the dish: gels,
             sheets, polarisers, film stock, feedback, the closeup.
    music    how sound and the room play it: the cords, their master depths,
             the LFOs and the envelopes.

  What never travels. The room's own settings (lookFade.ts's `isRoomKey`: the
  ear, the mixer, the projector bank, the film loop, the title) are not a
  look's, and the stack (`STACK_KEYS`: how many plates and projectors there
  are) is how the show is rigged tonight, which a Go keeps too (keepStack).

  The dyes are the one part that is written under a look's id and not in its
  settings (PRESET_CONTRACTS), so when the colours and the dish come from
  different looks the colours' dyes are written out as `lookDyes`, the setting
  that means "these dyes, picked by hand" (lookBuild.ts). Where the look that
  should give the colours has no dyes anyone can name (a Randomise roll that
  was never a look), the dyes can only follow the dish, and the mix says so by
  moving the colours group to the dish's side rather than claiming a mix it
  did not make.

  What this does not know: whether a given mix is beautiful. Two valid looks'
  groups make a possible liquid under a possible lamp, which is the claim
  `npm run mashup` holds; a dark field over a dish with no edges in it is
  possible and dull. The press is one roll with an Undo, like Randomise.
*/
import type { VisualizerSettings } from '../types';
import { COLOR_HARMONIES, COLOR_HARMONY_NAMES } from '../constants';
import { MAX_LOOK_DYES } from './lookBuild';
import { lookPartsShown } from './lookParts';
import { paperPair } from './lucky';
import { STACK_KEYS } from './stackedLook';

export const MASH_GROUPS = ['dish', 'colours', 'motion', 'light', 'music'] as const;
export type MashGroup = typeof MASH_GROUPS[number];

/** The groups as the toast and the pickers say them. */
export const MASH_GROUP_NAMES: Record<MashGroup, string> = { dish: 'liquid', colours: 'colours', motion: 'motion', light: 'light', music: 'music' };

type Key = keyof VisualizerSettings;
const keys = (s: string): readonly Key[] => s.trim().split(/\s+/) as Key[];

/**
 * Every setting a look owns, in the one group it travels with. `npm run
 * mashup` fails when a look's setting is in none or in two, so a new setting
 * is sorted here in the PR that adds it.
 */
export const MASH_KEYS: Record<MashGroup, readonly Key[]> = {
  dish: keys(`
    lookPours lookLiquids lookAreas lookOpening openingVariety openingSame
    particles particleMix platePressure plateCurve glassGrooves depthDrag layerDepth thinGap gapThickness plateUpright
    brushwork shearThinning shearThickening oddViscosity oilPartition stickSlip activeNematic liquidMl coverWeight plateSpring
    phaseAmount phaseScale phaseSharp phaseDisplace
    magnetX magnetY magnetHeight magnetStrength magnetWalk ferroLabyrinth mazeDetail
    vorticityConfinement oilTension oilBodies filmHold oilThickness oilWeight surfactantFlow soapBreakdown alcoholBurst
    clearFilm clearFilmDye clearFilmArms clearFilmPulse clearFilmStars
    solutalBuoyancy doubleDiffusion phIndicator bzReaction clockGlow liesegang waterGlass
    rainDrip viscosity holdApart evaporationRate gooeyEffect postBlurRadius sharpness granulation grainScale
    diffusionRate buoyancy advection damping heatDecay dryTime heat dyeBudget lacing
    bubbles bubbleMelt bubbleFizz bubbleDrift bubbleRaft bubbleWobble bubbleGlow filmStick filmPop microDroplets
    soapFilm soapFilmRate soapFilmAngle soapFilmTilt soapFilmLamp soapFilmElastic soapFilmThin
    glow glowShear glowRecharge inkWater meniscus foamCoarsen foamBorder foamOptics waxGlow
    tank tankFeed tankWeight tankNozzle tankDrain
    vortexRings vortexEdge vortexSpeed vortexAngle vortexLight vortexHold
    chemistry chemistryPattern chemistryWidth turingPrint turingDrift
    fingering beads beadDrops dishSpread cells
    physarum physarumSense dlaGrowth dlaBranching particleTracers tracerShimmer
  `),
  colours: keys(`
    lookDyes paperA paperB ledColor hueJourney gelWheel gelSpeed saturationBoost colourBody lampWarmth
    sideLightHue tankHue vortexHueA vortexHueB cutHue clearFilmDyeColor bubbleTint turingInk
  `),
  motion: keys(`
    globalSpeed wind windFlutter tiltDirection plateTiltX plateTiltY slosh glassSmear glassSmearAngle
    airVelocity vibrationFrequency dropHeight pourSweep
    rotationSpeed spinDrag spinDirection spinWander spinAudioDepth spinImpulse spinAuto spinRpm spinBeats centerGravity
    cometSpeed cometAngle surge automateRate turbulenceScale turbulenceDetail
    plateRock rockStyle rockDepth dropMove dropAmount frameSway beatSqueeze glassRoll kickGlass kickBloom
    melodyWalk beatAccent backgroundLoop tempoSync
    faradayHz faraday faradayHz2 faraday2 faradayRock faradayGain
  `),
  light: keys(`
    cutGels cutKind cutSpeed cutCount cutSize cutSpread cutLiquid cutLift cutKick cutSnare cutHats
    slitScan slitShape slitSpeed slitReach slitAt slitSweep slitTurn slitFlash slitGel slitShut
    physicsLens physicsLensType physicsLensDetail ssfrDroplets ssfrGloss photonCaustics causticDispersion subsurfaceGlow
    falloffMode falloffRadius falloffSoftness
    stock stockType stockGrain stockGrainSize stockWeave stockGate
    feedback feedbackZoom feedbackTurn feedbackShiftX feedbackShiftY feedbackDelay feedbackFocus feedbackPeaking
    feedbackContrast feedbackGain feedbackHue feedbackKey feedbackGlass feedbackGlassTurn feedbackEdge
    tape tapeTear tapeRoll tapeSmear tapeSnow tapeLines glitch colorizer colorizerBands colorizerTurn
    raster rasterLines rasterHeight rasterSmooth
    thicknessOptics spectralOptics ledPlatform ledMode ledSpeed dyeIndexBoost boundaryContrast benDay lampGround
    edgeRelief crispEdges projectorFocus layerScaleVariety kaleidoscope kaleidoSpin kaleidoZoom dishVignette
    lightPlay lampMotion lampHotspot secondLamp iridescence renderStyle
    camera lensType lensOwn cameraShutter lensFNumber lensDistortion lensDispersion prismAngle focus aperture
    bloom chromaticAberration refraction thinFilm filmPhysics lightModel glitter satellites lensStop
    sideLight sideLightGel sideLightAngle rays raysLamp darkField uvLamp uvFade fireLamp fireFlicker edgeLamp
    rheinberg rheinbergInner rheinbergOuter polariser analyserAngle quarterWave birefringence dishStress
    cellophaneLayers cellophaneAngle lumia lumiaSpeed
    moireAmount moireSheetA moireSheetB moireAngle moireSpin moireSlide moireRatio moireDensity moireGap moireCurl moireFlip
    filmDrive transmission exposure glossiness
    plateScale macroMode macroZoom macroChase macroHold macroCamera macroAimX macroAimY macroSync
    macroCells macroCellScale macroLacing macroDepth macroRelief dropLight macroFine macroEdge
  `),
  music: keys(`
    audioMappings sceneMappings audioImpact soundImpact shapeImpact sceneDrive sceneHands sceneImpact filmImpact
    lfo1Bars lfo1Shape lfo1Restart lfo2Bars lfo2Shape lfo2Restart lfo3Bars lfo3Shape lfo3Restart lfo4Bars lfo4Shape lfo4Restart
    env1Attack env1Decay env1On env2Attack env2Decay env2On
  `),
};

/** The stack: how the show is rigged, which no mix moves (stackedLook.ts). */
export const MASH_KEPT: readonly Key[] = STACK_KEYS;

const GROUP_OF = new Map<string, MashGroup>(MASH_GROUPS.flatMap(g => MASH_KEYS[g].map(k => [k as string, g] as [string, MashGroup])));
/** The group a setting travels with; undefined for the room's settings and the stack. */
export const mashGroupOf = (key: string): MashGroup | undefined => GROUP_OF.get(key);

/** One of the two looks: its id where it has one, and every setting it has. */
export interface MashParent { id: string | null; settings: VisualizerSettings }

export interface Mash {
  settings: VisualizerSettings;
  /** The look whose dish it is: the id the plate is adopted by. Null when the dish is a plate that was never a look. */
  dishId: string | null;
  /** The groups that did come from the second look, in `MASH_GROUPS` order. */
  take: MashGroup[];
}

const dyesOf = (p: MashParent): readonly number[] => lookPartsShown(p.id, p.settings).dyes;

/**
 * The first look with the second's `take` groups in place of its own.
 *
 * The dyes follow the colours, written out by hand where the dish is the
 * other look's; where the look giving the colours has none to name they
 * follow the dish, and `take` is returned as what was done.
 */
export function mashLooks(a: MashParent, b: MashParent, take: readonly MashGroup[]): Mash {
  const from = new Set(take);
  const dish = from.has('dish') ? b : a;
  let colours = from.has('colours') ? b : a;
  if (colours !== dish && dyesOf(colours).length === 0) {
    colours = dish;
    if (dish === b) from.add('colours'); else from.delete('colours');
  }
  const out = { ...a.settings } as Record<string, unknown>;
  for (const g of MASH_GROUPS) {
    if (!from.has(g)) continue;
    for (const k of MASH_KEYS[g]) out[k] = (b.settings as unknown as Record<string, unknown>)[k];
  }
  if (colours !== dish) out.lookDyes = dyesOf(colours).slice(0, MAX_LOOK_DYES).join(',');
  return { settings: out as unknown as VisualizerSettings, dishId: dish.id, take: MASH_GROUPS.filter(g => from.has(g)) };
}

/** The three groups a person sees change at once; motion and music are felt over a song. */
const SEEN: readonly MashGroup[] = ['dish', 'colours', 'light'];

/**
 * Which groups one press takes from the second look: each on a coin, drawn
 * again until something seen changes and something of the first look is left.
 * `locked`: the palette lock holds the dyes, so the colours stay. `dyesKnown`
 * false: the first look has no dyes to name, so its colours go with its dish.
 */
export function rollMash(rand: () => number, opts: { locked?: boolean; dyesKnown?: boolean } = {}): MashGroup[] {
  for (let tries = 0; tries < 64; tries++) {
    const from = new Set(MASH_GROUPS.filter(() => rand() < 0.5));
    if (opts.locked) from.delete('colours');
    else if (opts.dyesKnown === false) { if (from.has('dish')) from.add('colours'); else from.delete('colours'); }
    if (from.size < MASH_GROUPS.length && SEEN.some(g => from.has(g))) return MASH_GROUPS.filter(g => from.has(g));
  }
  return ['light'];
}

/** "its liquid and light", for the toast under the other look's name. */
export function mashSaid(take: readonly MashGroup[]): string {
  const names = take.map(g => MASH_GROUP_NAMES[g]);
  if (names.length === 0) return 'Nothing taken';
  const last = names.pop() as string;
  return `Its ${names.length ? `${names.join(', ')} and ${last}` : last}`;
}

export interface ColourRoll {
  /** Only settings of the colours group. */
  patch: Pick<VisualizerSettings, 'lookDyes' | 'paperA' | 'paperB'> & Partial<Pick<VisualizerSettings, 'ledColor'>>;
  /** The dyes' name on the palette picker ("Warm sunset"). */
  name: string;
}

/**
 * New colours and nothing else: another set of dyes that go together (the
 * palette picker's own harmonies, never the set on the plate now), two
 * backdrop papers a gap apart (Randomise's own pair, lucky.ts), and the LED's colour from the bottles on the
 * shelf where there are any. The liquid, its motion, its light and its music
 * are not read, so they cannot move.
 */
export function rollColours(dyesNow: readonly number[], rand: () => number, ledColors: readonly string[] = []): ColourRoll {
  const same = (h: readonly number[]) => h.length === dyesNow.length && h.every(d => dyesNow.includes(d));
  const choices = COLOR_HARMONIES.map((h, i) => i).filter(i => !same(COLOR_HARMONIES[i]));
  const pick = choices[Math.min(choices.length - 1, Math.floor(rand() * choices.length))];
  const patch: ColourRoll['patch'] = { lookDyes: COLOR_HARMONIES[pick].join(','), ...paperPair(rand) };
  if (ledColors.length) patch.ledColor = ledColors[Math.min(ledColors.length - 1, Math.floor(rand() * ledColors.length))];
  return { patch, name: COLOR_HARMONY_NAMES[pick] ?? '' };
}

/** The two part rolls beside Randomise: parts of another look, or the colours alone. */
export type RollKind = 'mash' | 'colours';
