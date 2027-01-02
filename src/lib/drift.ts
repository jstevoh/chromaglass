import type { VisualizerSettings } from '../types';
import { PINNABLE, PIN_RANGE } from './deskPins';
import { STRUCTURE } from './lookFade';
import { MIX_KEYS } from './mixer';
import { stream } from './rng';

/**
 * Evolve, as a slow wander rather than a new look every few minutes.
 *
 * "Random Evolve" used to mean two unrelated things. One was the automation
 * that drops dye and blows air, which is what the Evolve Speed slider rides.
 * The other was a *whole new look* rolled at a song boundary — fifty-five
 * settings replaced at once, which is a cut, not an evolution. Nothing in
 * between existed: the plate either held perfectly still in its settings or
 * jumped somewhere else entirely.
 *
 * This is the in-between: what Evolve may move, in which groups, and how far.
 * Every dial it moves stays *around where the look already is* rather than
 * walking away from it: each one is held inside a window either side of the
 * value the look had when evolving started, so an hour of this wanders the
 * mood without ever arriving somewhere the look was not. When and which way
 * is lib/slowEvolve.ts: one move at a time, glided over half a minute to a
 * minute and a half at the default Evolve Speed (the dial scales it), steered by the song's sections and its loudness over the
 * last half minute, or by a slow clock when nothing is playing.
 */

/**
 * What a drift is allowed to touch.
 *
 * Excluded by category, and the categories matter more than the list:
 *
 *   **Structure** has no halfway — `layerCount` 1.4 is not a plate and a half
 *   — so `lookFade` already holds these rather than fading them, and drifting
 *   them would be worse than fading them.
 *
 *   **The light and finish stack** is held out deliberately, and not because
 *   it would look bad. Both unexplained flat plates in `docs/roadmap.md` were
 *   found with several of these high at once — the second was 100% of the
 *   frame at rgb(255,0,255) with saturationBoost 1.80, lumia 0.88, secondLamp
 *   0.83 and gelWheel 0.70. Until that is understood, an automation that
 *   wanders into the same corner on its own is an automation that will
 *   eventually be blamed for it. They stay on the desk, under a hand.
 *
 *   **The ear and the inputs** are calibration, not look: how loud the room
 *   is, how hard a camera drives the plate. Drifting them changes what the
 *   show *responds to*, which is a decision rather than a mood.
 *
 *   **The mark** is a brand, **the closeup** is a camera move, and **where
 *   the magnet sits** is the performer's hand.
 *
 *   **Stepped dials** jump rather than drift, so a nudge is a cut.
 */
const LIGHT_STACK = new Set([
  'saturationBoost', 'bloom', 'lumia', 'lumiaSpeed', 'gelWheel', 'secondLamp', 'dimmer',
  'exposure', 'transmission', 'iridescence', 'thicknessOptics', 'spectralOptics',
  // The comic print (the Roy look): half a print is neither, so it moves
  // only by hand.
  'benDay',
  // The ground the dye is seen on (PLAN 18b) turns the picture over, black
  // to the lamp's white: a choice for a look, made by hand.
  'lampGround',
  // Starch in the dish (PLAN 26d): the reaction printed black on white or
  // deposited in the look's colours, a choice for a look, made by hand.
  'turingPrint',
  // And the colour it prints in: an indicator is chosen, not wandered to.
  'turingInk',
  // And how far its chemistry wanders: a look's choice, and Evolve's own slow
  // changes would be a second clock on a clock already slow (PLAN 26d-6).
  'turingDrift',
  // The projector lens's focal plane (PLAN 18e): 0.5 is sharp focus on the
  // plate, so drifting it around 0.5 would defocus looks that ship sharp.
  'projectorFocus',
  'bubbleGlow',
  'bubbleTint',
  // The dye's index (PLAN 38u-10): ×1 is the dye's measured strength, and
  // anything past it a boost the performer chooses; Evolve wandering it would
  // put bright and dark lines at every edge of a look that ships real.
  'dyeIndexBoost',
]);
const CALIBRATION = new Set([
  'audioImpact', 'automateRate', 'sensitivity', 'bassBoost', 'beatPrediction',
  'beatLead', 'inputDelay', 'lookShuffleEvery', 'filmDrive', 'filmImpact', 'filmMix', 'filmKey', 'soundImpact',
  'shapeImpact', 'sceneDrive', 'sceneHands', 'sceneImpact', 'sceneDeadzone',
  'sceneSmooth', 'camera',
  'lfo1Bars', 'lfo1Shape', 'lfo1Restart', 'lfo2Bars', 'lfo2Shape', 'lfo2Restart',
  'lfo3Bars', 'lfo3Shape', 'lfo3Restart', 'lfo4Bars', 'lfo4Shape', 'lfo4Restart',
  'env1Attack', 'env1Decay', 'env1On', 'env2Attack', 'env2Decay', 'env2On',
  // How the show follows the music, not what the look is (lib/tempoPace.ts).
  'tempoSync',
  // The set's shape, not the look's (lib/scenePacing.ts): a nudge across its
  // half would switch a sequence's dark endings on or off mid-set.
  'pacing',
  // How the set follows the song, not what the look is (lib/scenePacing.ts).
  'songFollow',
  // Where the nearest viewers sit is the room's, not the look's (lib/viewers.ts):
  // Evolve wandering it would make the same kick a wide press in one bar and a
  // narrow one in the next, for no reason anybody in the room could see.
  'closestViewers',
  // Nor how dark the room is (lib/nightLamp.ts).
  'night',
]);
/*
  **What moves the whole picture** is never Evolve's (the owner, 2026-10-11:
  the plate and the camera moving in x and y with the sound, and a press on
  the beat, made him feel sick). Liquids and what they do are the show; the
  frame holds still. These dials each move the whole image or the whole dish
  as one: the cover glass's rock and the Frame Sway beside it, the beat's
  press and its accent, the kaleidoscope's spin and pull, the turntable and
  everything that turns it, the plate's spring back after a press, the lamp
  swinging over the plate, and the film gate's weave. A look that has them
  keeps them exactly where it set them; a hand can still move them. Evolve
  only never does, so an hour of evolving cannot walk a still look into one
  that sways.
*/
export const FRAME_MOTION: ReadonlySet<string> = new Set([
  'plateRock', 'frameSway', 'beatSqueeze', 'beatAccent', 'kaleidoSpin', 'kaleidoZoom',
  'spinRpm', 'rotationSpeed', 'spinImpulse', 'spinWander', 'spinAudioDepth', 'spinDrag',
  'plateSpring', 'lampMotion', 'stockWeave',
  // Where the feedback camera points (PLAN 59-19): every copy in the loop moves at once.
  'feedbackZoom', 'feedbackTurn', 'feedbackShiftX', 'feedbackShiftY', 'feedbackGlassTurn',
  // The tape's vertical hold and the relief's lift (PLAN 59-19b): the whole picture moves.
  'tapeRoll', 'rasterHeight', 'rasterLines',
  // The liquid under the cover and the cover's weight (PLAN 38r-5) set the whole dish's gap as one,
  // and a wander down either spills liquid over the rim for good: a hand's, never Evolve's.
  'liquidMl', 'coverWeight',
  // And the glasses' own curve (Plate Shape), for the same reason and because glass does not bend:
  // a wander of it reshapes the gap under the whole plate at once, and since every look is dished
  // (0.5, PLAN 42a-1) the "a look's zero is off" rule no longer kept Evolve off it.
  'plateCurve',
  // The same for the grooves in the glass (PLAN 59-9): another pair of glasses, not a drift.
  'glassGrooves',
]);
/*
  And what Evolve does itself, so it does not also wander: the palette moves at
  the song's sections now (lib/slowEvolve.ts), so the hue journey's pace is
  left where the look set it, and Surge is how Evolve's own hands bunch into
  gusts. Directions (which way the plate leans, where comets come from) are a
  hand's choice: a fifth of their travel is seventy degrees, a turn and not a
  mood.
*/
const EVOLVE_OWN = new Set(['hueJourney', 'surge', 'tiltDirection', 'cometAngle', 'glassSmearAngle']);
const NOT_THE_LOOK = new Set([
  // Opening Variety (PLAN 59-55) is read once, when a look is laid: a wander changes nothing on the glass and leaves the person's dial somewhere else.
  'openingVariety',
  'markMix', 'markScale', 'markX', 'markY',
  // Light (PLAN 52-2): how the picture is developed, not what is on the plate. A wander through 0 would swap Physical for Classic and rebuild the chain under nobody's hand.
  'lightModel',
  // Rays (PLAN 52-13d): which renderer draws the projector, and its lamp. A wander would start and stop the ray tracer mid-song.
  'rays', 'raysLamp',
  // The projector bank (PLAN 51a): the operator's lamps, shutters and crossfade; a wandered lamp is the wall amber or overdriven.
  'projLampA', 'projLampB', 'projShutterA', 'projShutterB', 'projCross', 'projFocusA', 'projFocusB', 'projRack', 'projDeck',
  // Where the video sits on the plate (PLAN 14ag): a hand frames it, nothing wanders it.
  'filmZoom', 'filmX', 'filmY', 'filmRing',
  // The song's title as ink (PLAN 37x-10): where it lands and how fast it goes are the show's, never a wander.
  'inkTitleSize', 'inkTitleY', 'inkTitleSweep',
  'macroHold', 'macroCells', 'macroCellScale', 'macroLacing', 'macroDepth',
  'macroRelief', 'dropLight', 'macroFine', 'macroEdge', 'macroSync', 'macroChase',
  // How far the music moves the frame (lib/plateRock.ts): a wander would
  // start the frame sliding under the viewer by itself, the very thing the
  // owner turned off (2026-10-11).
  'frameSway',
  // How far a tilt sloshes the liquid (lib/slosh.ts): the owner's hand on the
  // tilt, like the direction above, and a dial that would set the plate
  // slopping by itself in a look that was still.
  'slosh',
  // The Tilt knobs (lib/handTilt.ts): a wander would tip a still plate and
  // drain its heavy colour to one edge with nobody touching it.
  'plateTiltX', 'plateTiltY',
  // Film Hold (PLAN 28k): a merge cannot be undone, so a wander down would
  // tear a look's crowd of drops into a few blobs for good, and up adds
  // nothing to a look without one. The look's own number, held.
  'filmHold',
  // Pour Sweep (PLAN 59-20f): how full a look's middle stays after its pours is the look's own, held.
  'pourSweep',
  // Meniscus (PLAN 47b-7): the wall's shape is the gap's, not a mood; held.
  'meniscus',
  // Sticky Films and Film Popping (PLAN 47z-6, 47z-7): a raft that has gathered and a film that
  // has burst do not come back when the dial wanders down again; held, for the reason below.
  'filmStick',
  'filmPop',
  // Foam Coarsening (PLAN 53-21): a cell that has given its gas away is gone
  // for good, so a wander up would eat a look's foam with nobody asking; held.
  'foamCoarsen',
  // Satellites (PLAN 47b-8): what is in the foam, as Glitter is what is in the dish; held.
  'satellites',
  // Oil Weight (PLAN 27f-9c): a lava lamp's wax runs its cycle only while it
  // is heavier than the liquid cold and lighter warm; a wander would float it
  // to the top of the bottle or sink it for good with nobody touching it. The
  // look's own number, held. Oil Thickness (PLAN 38w-31) likewise: how freely
  // that wax sinks and rises is its thinness, so a wander would stall the cycle.
  'oilWeight', 'oilThickness', 'waxGlow',
  // Soap Breakdown (PLAN 38c-3): 0 is conservation, and turning it up lets
  // soap clear off the plate at a chosen half-life; Evolve must not start a
  // loss by itself.
  'soapBreakdown',
  // Alcohol Bursts (PLAN 42n-1): 0 on every look; a wander would start alcohol pulling the tension on a look that never asked.
  'alcoholBurst',
  // Dry Time (PLAN RM-F): 0 keeps the clear carrier wet; Evolve must not dry a look's plate by itself.
  'dryTime',
  // How much of a burst each kick throws (Kick Bloom): the owner's hand, as
  // Frame Sway is. It is 1 on every look so none changes, and a wander would
  // walk a look off the amount it ships with and into the dye-free calm of 0
  // with nobody touching it; it also joined Evolve's pool of dials and moved
  // which one it reached for, so `npm run slowevolve`'s answer-in-half-a-minute
  // check read 63.5 s with this dial in the pool and passes without it.
  'kickBloom',
  // How loosely the top glass sits (Rock Depth, lib/coverLean.ts): it shades the whole picture with the rock, so a hand's.
  'rockDepth',
  // How strongly the look's At the Drop move fires (lib/dropMoves.ts): the performer's choice, so Evolve must not walk a look off 1 (or up to 2, past the solver's twice-cost bar) with nobody asking.
  'dropAmount',
  // How far the kick's hand rolls the glass (Glass Roll, PLAN 38w-36): the performer's hand, and it answers the music by its own cord.
  'glassRoll',
  // What the oil beads are made of (Drops, PLAN 38h-16bq): 1 is dyed oil, 0 is clear, and every look
  // is dyed now. While the default was 0, the "a look's zero is off" rule kept Evolve away from it; at 1
  // a wander down would bleach a look's beads toward clear oil with nobody asking, and a clear bead is
  // the thin empty circle the owner found distracting. How many beads there are (Oil Beads) still drifts.
  'beadDrops',
  // The melody's drops (Melody Walk): the look's own, 0 on every look but the
  // ones written for it. A wander would switch the notes on in a look that
  // has no line for them, and walk the two that do off their size.
  'melodyWalk',
  // The projector lamp's heat (PLAN 36e-2): played by hand with a hold on the glass, not drifted by Evolve.
  'heat',
  // The cover glass sliding (Glass Smear, PLAN 38u-11): the owner chose a glass that is still until a
  // hand or a cord moves it (2026-11-14), and every look rests it at 0 with its slide on a cord
  // (lib/glassSlide.ts). A wander up would slide the glass with nobody touching it, the very thing
  // that was taken out.
  'glassSmear',
  // Granulation (PLAN 38u-8): smooth by default, because a dye in solution has no grain and the
  // speckle is invented noise. The owner kept the dial for the performer to turn up; Evolve walking
  // it up from 0 would lay the speckle over every look by itself, which is the default taken back.
  'granulation',
  // Hold Apart (PLAN 18d-6): 0 is real, two dyes in one water mixing as dyes do, and the owner chose that
  // for every look (2026-11-27) with the dial kept for a hand to turn past real. Evolve walking it up
  // from 0 would put a tension between the colours of every look by itself, which is the default taken back.
  'holdApart',
  // Evolve moves the camera's aim itself, as a camera move (App.tsx).
  'macroAimX', 'macroAimY',
  /*
    Where the magnet sits is the performer's hand, not the mood. A magnet the
    Magnet tool sets down stays there until the look places its own somewhere
    (LiquidVisualizer, magnetFor), and a drift of Magnet Across or Up is the
    look placing it: under Evolve the magnet left in a corner would have
    jumped back to the middle at the first nudge, which is the very thing the
    owner asked to be rid of. How far it walks when nobody has it still drifts.
  */
  'magnetX', 'magnetY',
  // And how big that hand's magnet is (Magnet Size): the performer's choice.
  'magnetSize',
  // Bubble Melt (PLAN 38b-2): its first step off zero is a million times
  // nature, so a nudge would start a look's bubbles melting by themselves.
  'bubbleMelt',
  // Fizz: the same. Off is a liquid with no gas in it, and a look that was
  // built still would start to bubble over by itself at the first nudge.
  'bubbleFizz',
  // Bubble Wobble (PLAN 38h-16ax): off is a plate whose merges and pops are quiet,
  // and Evolve walking off it would set bubbles pulling the eye by themselves.
  'bubbleWobble',
  // Bubble Drift and Bubble Raft (PLAN 38h-20): off is a plate whose bubbles
  // stay where the liquid puts them, and a nudge would set them walking.
  'bubbleDrift', 'bubbleRaft',
  // The clear film (PLAN §20b): moving it pours clear oil over the dish or
  // draws it off, so a wander would fill the lace's holes back in by itself.
  'clearFilm',
  // And its dye (PLAN 20b-13): a dye dissolved in the oil does not thin or deepen by itself.
  'clearFilmDye',
  // Nor its arms and the music's strikes on them (PLAN 59-60): off is a film with no galaxy in it.
  'clearFilmArms', 'clearFilmPulse', 'clearFilmStars',
  /*
    The frame's soap film (PLAN 32d) keeps its own clock: it drains, goes
    black and is dipped again on the film's physics, and that cycle is its
    evolving. Soap Film is whether a frame hangs in front of the plate at all
    (a wander would fade the frame out of a look built on it), Film Angle is
    the hand holding the frame, and Drain Rate is the film's clock. Joining
    the pool also moved which dials Evolve reached for, as Kick Bloom's did:
    `npm run slowevolve`'s full-speed pace read 5.69 %/s with these three in
    it (a granulation glide drawn the length of its reach in 6 s) and 4.20
    without (PLAN 10-8d-3).
  */
  'soapFilm', 'soapFilmRate', 'soapFilmAngle', 'soapFilmTilt', 'soapFilmLamp', 'soapFilmElastic', 'soapFilmThin',
  /* The water's glow (PLAN 48c) is a light the look turns on, not a tint to drift. */
  'glow', 'glowShear', 'glowRecharge',
  /*
    The glitter, the lens and the side lamp (PLAN 47e, 47d, 47b-side) are the
    photographer's: what is in the dish, the stop the lens is set to, and a
    lamp put down beside it. A wander would pour glitter in and out of a look
    or walk a lamp round the dish under nobody's hand, and leaving them out
    keeps the pool, and so Evolve's pace, as it was (PLAN 10-8d-3).
  */
  'glitter', 'lensStop', 'sideLight', 'sideLightHue', 'sideLightGel', 'sideLightAngle',
  /*
    The tank's side view (PLAN 47n) for the same reason: Tank is whether the
    picture is a tank at all, and its nozzle, feed and dye are the
    performer's hand on it. Left out of the pool, Evolve reaches for the
    dials it reached for before (they were not in it, being new).
  */
  'tank', 'tankFeed', 'tankWeight', 'tankNozzle', 'tankDrain', 'tankHue',
  /*
    The dish on a speaker (PLAN 48f): whether there is a shaker and how
    hard it shakes are the performer's and the music's (through its cord),
    never a wander of Evolve's; and how the strobe rocks it and how
    strongly its light reads are the performer's look of it (48f-6).
  */
  'faradayHz', 'faraday', 'faradayHz2', 'faraday2', 'faradayRock', 'faradayGain',
  /*
    Cut Gels and the slit-scan camera (PLAN 59-20): the pieces are composed
    and the hand's, where a camera stands is its operator's, and the parts are
    the music's.
  */
  'cutGels', 'cutSpeed', 'cutCount', 'cutSize', 'cutHue', 'cutSpread', 'cutLiquid', 'cutLift', 'cutKick', 'cutSnare', 'cutHats',
  'slitScan', 'slitSpeed', 'slitReach', 'slitAt', 'slitSweep', 'slitTurn', 'slitFlash', 'slitGel', 'slitShut',
  /*
    Vortex Rings (PLAN 56-1b): whether there are rings and whether they are
    held are the performer's; Evolve wandering Edge or the rings' speed would
    change the physics under a collision the room is watching. The dyes too:
    a ring's colour is its identity through a collision.
  */
  'vortexRings', 'vortexHold', 'vortexEdge', 'vortexSpeed', 'vortexAngle', 'vortexLight', 'vortexHueA', 'vortexHueB',
  /*
    Polarised light (PLAN 31p-1): the sheets are put into the beam and the
    analyser turned by a hand at the projector. Wandering in, the sheets
    would black the plate out under nobody's hand (crossed, a still plate
    is dark); left out, the pool and Evolve's pace are as they were.
  */
  'polariser', 'analyserAngle', 'quarterWave', 'birefringence', 'dishStress', 'cellophaneLayers', 'cellophaneAngle',
  /*
    Dark field and its ring (PLAN 47b) for the same reason: the lamp is moved
    by a hand at the projector, and wandering in it would black every level
    part of the plate out under nobody's hand.
  */
  'darkField', 'uvLamp', 'uvFade', 'fireLamp', 'fireFlicker', 'inkWater', 'edgeLamp', 'clockGlow', 'rheinberg', 'rheinbergInner', 'rheinbergOuter', 'backDepth', 'foamOptics', 'foamBorder',
  /*
    Water Glass (PLAN 48t) is what the dish was filled with: it is read when
    the first salt lands, so a wander would change nothing on the plate it
    was laid with and fill the next with silicate under nobody's hand.
  */
  'waterGlass',
  /*
    Lens Type and its optical dials (PLAN 31f-4) choose the hardware glass on
    the camera/projector rather than liquid mood on the dish; leaving them out
    keeps Evolve from swapping lens models or drifting optical dials under
    nobody's hand and keeps its dial pool as it was.
  */
  'lensType', 'cameraShutter', 'lensFNumber', 'lensDistortion', 'lensDispersion', 'prismAngle',
  // The mixer is the operator's desk: a grade that wandered on its own would
  // be a film going grey under nobody's hand.
  ...MIX_KEYS.map(String),
]);


/** Dials that move in whole steps, where a nudge would be a jump. */
const isStepped = (key: string): boolean => {
  const spec = PIN_RANGE.get(key);
  return !!spec && typeof (spec as { step?: number }).step === 'number';
};

export const DRIFTABLE: readonly string[] = PINNABLE
  .map(s => String(s.key))
  .filter(k =>
    !(STRUCTURE as ReadonlySet<string>).has(k) && !LIGHT_STACK.has(k) && !CALIBRATION.has(k) &&
    !NOT_THE_LOOK.has(k) && !FRAME_MOTION.has(k) && !EVOLVE_OWN.has(k) && !isStepped(k));

/**
 * The dials Evolve moves together, a few at a time.
 *
 * The owner, 2026-10-11: Evolve should "focus on more slowly changing
 * settings (as opposed to directly reacting to frequency and bouncing
 * around)" and "slowly change the visuals in creative and interesting ways".
 * Two unrelated dials nudged every six seconds read as noise: the eye cannot
 * follow a change of grain and of magnet height at once, and by the time it
 * has seen one there are two more. A move is a handful of dials that belong
 * to one idea (the oil thickening and slowing, the glass going glossier and
 * sharper, the chemistry coming up), all going the same way at once over the
 * better part of a minute, so it reads as one thing happening to the dish.
 *
 * Each dial carries its sign under *livelier*: +1 when more of it is more
 * going on, -1 when more of it calms the dish (a heavier drag, a softer
 * blur, a tauter skin, a magnet held further off). The music's mood picks the
 * way (lib/slowEvolve.ts), and the sign turns that into each dial's way.
 *
 * Any dial Evolve may move that no theme names falls into the last one, so a
 * new setting is still wandered without anyone remembering to list it here.
 */
export const THEMES: readonly { name: string; keys: Readonly<Record<string, 1 | -1>> }[] = (() => {
  const named: { name: string; keys: Record<string, 1 | -1> }[] = [
    { name: 'flow', keys: { globalSpeed: 1, advection: 1, turbulenceScale: 1, vorticityConfinement: 1, damping: 1, depthDrag: -1, platePressure: 1, airVelocity: 1, gooeyEffect: -1 } },
    { name: 'dye', keys: { dyeBudget: 1, colourBody: 1, diffusionRate: 1, granulation: 1, grainScale: -1, layerScaleVariety: 1, boundaryContrast: 1, particles: 1, particleMix: 1 } },
    { name: 'surface', keys: { cells: 1, lacing: 1, bubbles: 1, beads: 1, beadDrops: 1, microDroplets: 1, oilTension: 1, surfactantFlow: 1, fingering: 1, dropHeight: 1, edgeRelief: 1, oilBodies: 1 } },
    { name: 'heat', keys: { buoyancy: 1, solutalBuoyancy: 1, doubleDiffusion: 1, heatDecay: 1, centerGravity: -1, plateUpright: 1, evaporationRate: 1, vibrationFrequency: 1 } },
    { name: 'glass', keys: { glossiness: 1, refraction: 1, chromaticAberration: 1, thinFilm: 1, focus: 1, aperture: 1, sharpness: 1, postBlurRadius: -1, lampWarmth: 1, lampHotspot: 1, lightPlay: 1, dishVignette: -1, gelSpeed: 1, glassSmear: -1, backgroundLoop: 1 } },
    { name: 'chemistry', keys: { chemistry: 1, chemistryPattern: 1, chemistryWidth: 1, phIndicator: 1, bzReaction: 1, liesegang: 1 } },
    { name: 'ferrofluid', keys: { phaseAmount: 1, phaseScale: 1, phaseSharp: 1, magnetStrength: 1, magnetHeight: -1, magnetWalk: 1, ferroLabyrinth: 1, mazeDetail: 1, phaseDisplace: 1, gapThickness: 1, filmPhysics: 1 } },
    { name: 'film', keys: { stock: 1, stockGrain: 1, stockGrainSize: 1, stockGate: 1 } },
    { name: 'signal', keys: { tape: 1, tapeTear: 1, tapeSmear: 1, tapeSnow: 1, tapeLines: 1, glitch: 1, colorizer: 1, colorizerBands: 1, colorizerTurn: 1, raster: 1, rasterSmooth: 1 } },
    { name: 'video', keys: { feedback: 1, feedbackDelay: 1, feedbackFocus: 1, feedbackPeaking: 1, feedbackContrast: 1, feedbackGain: 1, feedbackHue: 1, feedbackKey: 1, feedbackGlass: 1, feedbackEdge: 1 } },
  ];
  const ok = new Set(DRIFTABLE);
  for (const t of named) for (const k of Object.keys(t.keys)) if (!ok.has(k)) delete t.keys[k];
  const taken = new Set(named.flatMap(t => Object.keys(t.keys)));
  const rest: Record<string, 1 | -1> = {};
  for (const k of DRIFTABLE) if (!taken.has(k)) rest[k] = 1;
  return [...named, { name: 'texture', keys: rest }].filter(t => Object.keys(t.keys).length > 0);
})();

/**
 * Where a dial may go: inside a fifth of its travel either side of the value
 * the look set, and only if the look set it at all.
 *
 * Returns null for a dial Evolve must leave alone on this look.
 *
 * A look that set something to zero switched it off. Leave it off. Drifting
 * a dial a hair off zero is not a small change to that dial — it is switching
 * a feature on at a value too small to see, and several of them are modes
 * rather than amounts. `dishSpread` at 0.003 turned the plate from filling the
 * frame into a disc inscribed in its height and took 48% of the picture with
 * it; that is fixed in the shader now, but it was found by the drift walking
 * into it, and the next one like it should not need finding twice. Turning
 * something on is a decision, and it belongs to a hand.
 *
 * The one exception: a look with ferrofluid and a magnet under it has the
 * magnet's walk *implied*, since a still magnet is the only reason that
 * ferrofluid sits still. So on such a look the walk wanders around a gentle
 * middle even if the look never set one.
 */
export function dialWindow(key: string, current: VisualizerSettings, anchor: VisualizerSettings):
  { now: number; was: number; lo: number; hi: number; span: number } | null {
  const spec = PIN_RANGE.get(key);
  if (!spec) return null;
  const { min, max } = spec;
  // A widened dial wanders by its old width, not its new one (`wanderSpan`).
  const span = spec.wanderSpan ?? max - min;
  const read = (s: VisualizerSettings) => {
    const v = s[key as keyof VisualizerSettings];
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  };
  const now = read(current);
  let was = read(anchor);
  if (now === undefined || was === undefined) return null;
  if (key === 'magnetWalk' && (anchor.phaseAmount ?? 0) > 0.002 && (anchor.magnetStrength ?? 0) > 0) {
    was = Math.max(was, 0.5);
  }
  if (was === 0) return null;
  return { now, was, span, lo: Math.max(min, was - span * 0.2), hi: Math.min(max, was + span * 0.2) };
}

/**
 * One move's targets: up to `dials` of a theme's dials that are in play on
 * this look, each sent to a place in its window.
 *
 * `lean` is the music's mood for this move, -1 (calmer) to 1 (livelier), and
 * `reach` how much of the window a move may use (the Evolve Speed). Where in
 * the window each dial goes is mostly the lean, through the dial's sign, and
 * partly its own roll, so two moves in the same mood are not the same move.
 * A target that lands within a hair of where the dial already is goes the
 * other way instead: a move nobody can see is a move wasted.
 */
export function moveTargets(
  theme: { keys: Readonly<Record<string, 1 | -1>> },
  current: VisualizerSettings,
  anchor: VisualizerSettings,
  lean: number,
  reach: number,
  rand: () => number = stream('show.drift').float,
  dials = 3,
): Record<string, number> {
  const live = Object.keys(theme.keys).filter(k => dialWindow(k, current, anchor));
  // A shuffle by the stream, so which few of a theme's dials move is the seed's.
  for (let i = live.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [live[i], live[j]] = [live[j], live[i]];
  }
  const out: Record<string, number> = {};
  const r = Math.max(0, Math.min(1, reach));
  for (const k of live.slice(0, dials)) {
    const w = dialWindow(k, current, anchor)!;
    let place = theme.keys[k] * Math.max(-1, Math.min(1, lean)) * 0.7 + (rand() * 2 - 1) * 0.45;
    place = Math.max(-1, Math.min(1, place));
    const half = place >= 0 ? w.hi - w.was : w.was - w.lo;
    let to = w.was + Math.sign(place) * Math.abs(place) * half * r;
    if (Math.abs(to - w.now) < w.span * 0.02 * r) {
      const other = place >= 0 ? w.was - w.lo : w.hi - w.was;
      to = w.was - Math.sign(place || 1) * Math.max(0.3, Math.abs(place)) * other * r;
    }
    out[k] = Math.max(w.lo, Math.min(w.hi, to));
  }
  return out;
}
