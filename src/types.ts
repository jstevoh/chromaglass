import { VIDEO_SIGNAL_DEFAULTS, type VideoSignalSettings } from './typesVideo.ts';
import type { SourceName } from './lib/audioFeatures';
import type { HitFeature } from './lib/hitSource';
import type { NoteFeature } from './lib/noteVoices';
import type { ModulatorFeature } from './lib/modulators';
import { CUT_DEFAULTS, type CutSettings } from './lib/cutGels.ts';
import { SLIT_DEFAULTS, type SlitSettings } from './lib/slitScan.ts';

export const BLEND_MODES = ['screen', 'lighter', 'exclusion', 'multiply', 'overlay', 'filter'] as const;
export type BlendMode = (typeof BLEND_MODES)[number];
/** How a mixer row is laid over what is under it (lib/mixer.ts, `MixBlend`). */
export const MIX_BLENDS = ['own', 'screen', 'add', 'multiply', 'key'] as const;
export type MixBlend = (typeof MIX_BLENDS)[number];

/**
 * What a liquid writes into the plate's liquid field when it lands — see
 * `src/lib/liquidPhase.ts`, which is what turns these into forces that go on
 * acting rather than a shove at the moment of the drop.
 */
export interface LiquidBehaviour {
  /** Breaks the surface tension: liquid runs away from it while it is there. */
  soap?: number;
  /** Thicker than water: it crawls where it lies while the plate flows past. */
  body?: number;
  /** Feeds the Turing reaction. */
  reagent?: number;
  /** Refuses to let go of itself: a pool of it keeps its edge. */
  repel?: number;
  /*
    The two below are a different kind of number from the three above, and the
    difference is worth stating because it decides how they are stored.

    Soap, body and repel are **amounts**: how much of that property has been
    put here, they add up, and they saturate. Weight and polarity are **kinds**:
    what the liquid in this cell *is*. Two drops of oil in one place are not
    twice as oily — they are oil. So these mix toward the liquid that arrives
    instead of summing, and they decay back toward water, which is the carrier
    everything else is suspended in and therefore the zero of both scales.
  */
  /**
   * Denser than water, or lighter, as a fraction. Oil is about −0.12 and
   * syrup about +0.35. It decides which way a liquid goes when the plate is
   * tilted or rocked: heavy settles downhill, light rides up over it.
   */
  weight?: number;
  /**
   * How polar it is, against water. Water is 0, oil is about −0.9, silicone
   * lower still; a salt or sugar solution is positive.
   *
   * This is what makes repulsion *pairwise* — like dissolves like, so two
   * liquids mix in proportion to how close their polarities are and separate
   * in proportion to how far apart. `repel` above cannot say that: it is one
   * number per cell, so a pool refuses to mix with whatever it meets rather
   * than with a particular other liquid.
   */
  polarity?: number;
  /** Acid (+) or base (−), for a pH indicator in the dye. An amount: acid and base cancel. */
  acid?: number;
  /**
   * The BZ reaction's activator (bromous acid), into its gel: where it lands
   * the gel fires and a wave runs out from there, as a real dish of it does
   * where a silver wire touches it (PLAN 25i). Nothing without BZ Reaction on.
   */
  bz?: number;
  /**
   * Ferrofluid: how much of each drop goes into the dark liquid a magnet
   * pulls (the solver's second phase). That liquid never mixes with the dye;
   * the magnet, and the maze field, move it.
   */
  magnetic?: number;
  /**
   * A solvent: where it lands on a clear film (PLAN §20b) it lowers the film's
   * surface tension, the film is pulled away from it (Marangoni), and a hole
   * opens. Alcohol, at about 22 mN/m against water's 72, is the performer's
   * gesture for it. Soap does the same through its own `soap`.
   */
  solvent?: number;
  /*
    What the liquid *is*, in real units at room temperature (PLAN 18d), for
    the bottles that are a liquid of their own rather than something
    dissolved in the plate's. Water, the dyes, ink, soap, vinegar and washing
    soda carry none: each is a few percent of something in the plate's own
    clear liquid, and a dilute solution is as thick, as heavy and as bright
    as what it is dissolved in. The clear liquid itself is the look's
    Thickness (thinGapViscosity in src/gpu/fluid.ts).

    Only the viscosity is read so far: a miscible bottle carries it into
    the GPU's species field (src/lib/liquidProps.ts), and the thin gap's
    drag takes it from there. The density, tension and index ride along in
    the same field for 18d's next pieces (the tilt's buoyancy, alcohol's
    Marangoni burst, edges from refraction) and nothing reads them yet.
  */
  /** Dynamic viscosity, mPa·s (water 1.0). */
  viscosity?: number;
  /** Density, g/cm³ (water 1.00). */
  density?: number;
  /** Surface tension against air, mN/m (water 72.8). */
  tension?: number;
  /**
   * For a liquid that will not mix with water, the tension of its interface
   * with water, mN/m: what rounds an oil drop between the glasses, and the
   * one of these the oil's capillary force reads (PLAN 38e; lib/liquidProps.ts
   * interfacialTension, which falls back to Antonow's rule on `tension` for
   * a bottle without it).
   */
  interfacial?: number;
  /** Refractive index (water 1.333). */
  index?: number;
  /**
   * How strongly it scatters light, the reduced scattering coefficient
   * μs′ in 1/mm: whole milk's fat droplets about 2 (so a dish's depth of it
   * is opaque), a clear liquid 0. Read so far only to lay a scattering
   * liquid as a white body (lib/liquidColour.ts); the plate's own
   * scattering is PLAN 18j.
   */
  scatter?: number;
  /**
   * How much of the bottle is ethanol, and how much is anise oil dissolved
   * in it, each a volume fraction of the bottle (PLAN 48s). The solver
   * carries both where the bottle is poured, and wherever water has thinned
   * the ethanol past what holds the oil, the oil comes out as a white cloud
   * of micron droplets: the ouzo effect (lib/ouzo.ts has the measured curve).
   * Ethanol alone clouds nothing, and poured on a cloud dissolves it.
   */
  ethanol?: number;
  anise?: number;
  /** Bioluminescent dinoflagellates (PLAN 48c-1): seawater carrying plankton that glow when sheared. */
  plankton?: number;
  /**
   * A metal salt (cobalt, copper, iron, nickel) and sodium silicate, each a
   * share of the shelf bottle's strength (PLAN 48t, lib/garden.ts). Where
   * the two meet in the dish they precipitate at once as a solid wall that
   * the flow then has to go round: a chemical garden.
   */
  metal?: number;
  silicate?: number;
}

export interface LiquidType {
  id: string;
  name: string;
  /** The colour it pours: its own (`own`) until a dye is picked, then the dye in it. */
  color: string;
  /**
   * The liquid's own colour, with no dye in it: what a dish's depth of it
   * (6 mm, the rest gap before PLAN 38r; 38r-5) lets through of the lamp's light, per channel.
   * White is clear. A bottle without one is a dye (Ink, the owner's own),
   * and its colour is all it is. See lib/liquidColour.ts for how a dye
   * picked for it tints it.
   */
  own?: string;
  description: string;
  injectRadius: number;   // cells — how wide each drop spreads
  injectAmount: number;   // density injected per frame while held
  heatAmount: number;     // heat injected (drives buoyancy-based rise)
  /** What it does to the plate beyond colouring it. Absent = it is only a dye. */
  behaviour?: LiquidBehaviour;
}

export { DEFAULT_LIQUID_TYPES } from './bottles.ts';
export const LED_MODES = ['single', 'rainbow', 'ocean', 'fire', 'cyberpunk'] as const;
export type LedMode = (typeof LED_MODES)[number];
/**
 * Fluid solver grid: an edge length the solver runs at, or 'auto' to leave it
 * to the governor. There was a 'cpu' member here for the 192² JavaScript
 * solver; that solver went with the WebGL renderer in P7, and the option went
 * with it rather than quietly resolving to 256².
 */
export type SimResolution = 'auto' | number;
export const AUDIO_FEATURES = ['none', 'volume', 'bass', 'mid', 'treble', 'energy', 'timbre', 'complexity'] as const;
export type AudioFeature = (typeof AUDIO_FEATURES)[number];

export const ON_NEW_SONG_MODES = ['off', 'preset', 'random'] as const;
export type OnNewSongMode = (typeof ON_NEW_SONG_MODES)[number];

export const VISCOSITY_MODES = ['thick', 'thin'] as const;
export type ViscosityMode = (typeof VISCOSITY_MODES)[number];

export const MACRO_CAMERA_MODES = ['hold', 'follow', 'auto'] as const;
export type MacroCameraMode = (typeof MACRO_CAMERA_MODES)[number];
/** The two discrete viewing scales (PLAN 58-1): Regular (1..2×) and Macro (8..16× engine zoom, shown as 1..2×). */
export const PLATE_SCALES = ['regular', 'macro'] as const;
export type PlateScale = (typeof PLATE_SCALES)[number];

export const RENDER_STYLES = ['show', 'photo'] as const;
export type RenderStyle = (typeof RENDER_STYLES)[number];

/**
  The film stocks the show can be photographed on, by `stockType` index: the
  names the Film Stock control shows and the stocks the post pass draws
  (`stockOf` in wgsl/post.ts). One list for the control, the sanitiser and the
  shader, because Mono (4) was added to the control and the shader while the
  sanitiser kept its old cap of 3: every saved look, set list and phone patch
  with Mono loaded as Super 8.
*/
export const STOCK_TYPES = ['16mm', 'Slide', 'Faded', 'Super 8', 'Mono'] as const;

export interface AudioMappings {
  velocity: AudioFeature;
  density: AudioFeature;
  color: AudioFeature;
  rotation: AudioFeature;
  /**
   * Transient crossfade during a look fade (`blendLooks`): the departing
   * and arriving rotation routes and eased blend weight `k` in (0, 1).
   * Absent at both ends (`k <= 0` or `k >= 1`) and when both looks share
   * the same `rotation` route.
   */
  rotationFade?: { from: AudioFeature; to: AudioFeature; k: number };
}

/**
 * What the camera can tell the plate about the room, in the same shape the
 * music already uses: a feature, something to put it on, and how deep.
 */
export type SceneFeature =
  | 'none'
  /** How much is happening, against the room's own recent range. */
  | 'motion'
  /** Sudden, jerky, or rapidly changing movements (high frequency). */
  | 'motionHighFreq'
  /** Steady, sustained movement smoothed over time. */
  | 'motionOverTime'
  /** How spread out that motion is: one dancer, or the whole floor. */
  | 'spread'
  /** Where the motion is, 0..1 across the frame. */
  | 'centroidX' | 'centroidY'
  /** Which way the room is moving as a whole, −1..1, offset onto the travel. */
  | 'dirX' | 'dirY'
  /** How many people the sensor is holding, against the most it will hold. */
  | 'crowd'
  /** The room's light and its colour. */
  | 'brightness' | 'sceneHue';

/**
 * Where a patch takes its reading from.
 *
 * `room` and `film` are the same analysis over different pixels; `sound` is
 * the microphone or whatever is plugged into it. Absent means `room`, because
 * every mapping written before there was a choice was a room mapping.
 */
/**
 * What may drive a patch.
 *
 * The first three are sensors — the room, the film and the sound all report
 * what is happening. `shape` is the LFOs and envelopes: what was asked for
 * rather than what was noticed. See `lib/modulators.ts`.
 *
 * `bands` is the sound again, heard by name: the kick, the snare, the hats,
 * the overall level and eight bands, each against its own recent range
 * (`lib/audioFeatures.ts`). A second source rather than more features on
 * `sound` because two of the names collide: `sound`'s `bass` is the hook's
 * smoothed 30–250 Hz level trimmed by Sensitivity, and the named `bass` is the
 * same region ranged on its own, and a look saved with one must not quietly
 * start reading the other. It shares `sound`'s master, Sound Impact, because
 * it is the same microphone.
 *
 * `hits` is the microphone a third time, by its moments: how hard each
 * drum's last hit was, held and let fall over a quarter second, and the note
 * (`lib/hitSource.ts`). Its own source because its features are its own
 * names, and Sound Impact is its master too.
 */
export type PatchSource = 'room' | 'film' | 'sound' | 'bands' | 'hits' | 'notes' | 'shape';

/**
 * One patch cord: a thing that changes, on a thing it changes.
 *
 * `source` and `layer` are optional so that a look saved before either existed
 * loads as exactly what it was — a room mapping on every plate — with no
 * migration step to get wrong. Read them as `?? 'room'` and `?? 'all'` and the
 * old shape is a special case of the new one rather than a thing to convert.
 */
/**
 * What a hand does to the liquid (PLAN 25h, 38v-1, lib/areaCords.ts): warms
 * it, stirs it with a paddle, pours into it, picks which bottle pours, or
 * presses the glass down on it. A cord aimed at an area does it there; a cord
 * with no area does it to the whole plate, whose bottles are the look's dyes.
 * A cord aimed at an area can take nothing else.
 */
export type AreaTarget = 'areaHeat' | 'areaStir' | 'areaPour' | 'areaHue' | 'areaPress';

/**
 * A dial a cord can ride as a master (PLAN 38v-1, lib/areaCords.ts
 * `CORD_MASTERS`): the cord's reading is scaled by it, so one knob turns a
 * whole family of cords up or down. Sound Drive is the master of the music's
 * hands, Kick Bloom of the kick's pour.
 */
export type CordMaster = 'audioImpact' | 'kickBloom';

/**
 * Which of the music's hands a cord stands for (PLAN 38v-1, lib/musicCords.ts),
 * so the coarse wiring on the desk and the phone's sliders can find and turn
 * it. Absent on every other cord.
 */
/** The music's hands, by what each did (lib/musicCords.ts); the list is what a file may name. */
export const MUSIC_ROLES = ['pulse', 'heat', 'press', 'bloom', 'stream', 'swell', 'bottle', 'dose'] as const;
export type MusicRole = typeof MUSIC_ROLES[number];

/**
 * How a sound or band cord shapes its reading before it moves a setting or an
 * area (PLAN 30a): `follow` rides the reading directly (with `gain` applied),
 * while `gate` fires a shaped pulse when the gained reading crosses `threshold`.
 */
export type CordMode = 'follow' | 'gate';

export interface SceneMapping {
  /** Absent on anything saved before there was more than one source. */
  source?: PatchSource;
  /** A room/film feature, an audio one, a named source or an LFO/envelope ('shape'), depending on the source. */
  feature: SceneFeature | AudioFeature | SourceName | HitFeature | NoteFeature | ModulatorFeature;
  /**
   * Any numeric setting — the same list a MIDI fader can learn — or, on a
   * cord aimed at an area, what the hand does there (`AreaTarget`).
   */
  setting: keyof VisualizerSettings | AreaTarget;
  /** How far the feature moves it, as a share of the setting's travel. −1..1. */
  depth: number;
  /**
   * Which plate it lands on, or every one of them.
   *
   * Only meaningful for the settings the solver reads — how a layer moves and
   * evolves. A setting that describes the finished picture is global whatever
   * you aim it at, which is why the panel will not let you aim one.
   */
  layer?: number | 'all';
  /**
   * Which of the look's areas of the dish it works in (an index into its
   * `PRESET_AREAS`, lib/plateAreas.ts), or absent for the whole plate as
   * before. With one, `setting` is an `AreaTarget`: the hand works there and
   * the rest of the plate is left as the look has it (PLAN 25h).
   */
  area?: number;
  /**
   * Whether the cord rides its reading continuously (`'follow'`) or fires a
   * shaped pulse when the reading crosses `threshold` (`'gate'`, PLAN 30a).
   * Absent on a whole-plate cord reads as `'follow'` even if `threshold`,
   * `attack` or `release` are present; an area cord keeps `CordGate`'s rule.
   */
  mode?: CordMode;
  /**
   * Multiplier on the cord's reading before the threshold and before it rides
   * the setting (`0..1` after clamping, absent = 1; PLAN 30a). Lets a quiet
   * band or room hit cross its gate without moving the whole app's sensitivity.
   */
  gain?: number;
  /**
   * Custom frequency edges `[loHz, hiHz]` dragged on the live spectrum strip
   * for a `bands` cord (PLAN 30a). When present on a `bands` cord it wins over
   * `feature`; the panel still writes `feature` as the named band holding the
   * drag's middle so an older build falls back cleanly.
   */
  band?: [number, number];
  /**
   * The cord's gate (PLAN 25h / 30a): it opens when the gained reading
   * crosses `threshold` (0..1), rises to the hit's height over `attack`
   * seconds (2%–98% rise time) while open and falls over `release` (98%–2%
   * fall time) once the reading drops back. Read on whole-plate cords when
   * `mode === 'gate'` and on area cords (`CordGate`, lib/areaCords.ts).
   */
  threshold?: number;
  attack?: number;
  release?: number;
  /*
    How a hand acts (PLAN 38v-1, lib/areaCords.ts). Read only on a cord aimed
    at a hand (`AreaTarget`); absent, each is what the hand did before it had
    one, so a cord saved before reads as it did.
  */
  /** The hand's reach, as a share of its area's radius (the plate's half-width with no area): absent, the whole area. 0.02..1. */
  size?: number;
  /**
   * A pour that brings liquid from a dropper rather than washing dye over the
   * reach. Following, the dropper pours `volume` drops' worth a second at full;
   * gated, each hit lays a slug of `volume` drops' worth (lib/dropImpact.ts
   * `DROP_AMOUNT` each) and a dose of the bottle's own liquid.
   */
  volume?: number;
  /** How many drops a gated slug is split into, scattered over the reach (1..16). */
  drops?: number;
  /** How far the hand roams its area or the plate as it acts, 0 (its middle) to 1 (out to the reach). */
  wander?: number;
  /** Which bottle along the hand reaches for, after the one picked or in turn (a whole number). */
  bottle?: number;
  /** The dials this cord rides as masters (`CordMaster`), each scaling its reading. */
  masters?: CordMaster[];
  /** Which of the music's hands this cord is (`MusicRole`), for the desk's wiring and the phone. */
  role?: MusicRole;
  /** Optional bottle/reagent id poured by an areaPour cord (`38v-3`, e.g. `'soap'` or `'reagent'`). */
  liquid?: string;
  /**
   * Transient crossfade of a hand cord's reading during a look fade
   * (`lib/lookFade.ts` `crossfadePatches`, PLAN 38x-7): when two looks carry a
   * hand of the same `role` aimed at the same act and place with different
   * readings (a treble Bottle cord and a timbre Bottle cord), the fade carries
   * them as one cord whose depth walks linearly and whose reading blends `from`
   * weighted `1 - k` and `to` weighted `k`. Absent at both ends of the fade and
   * dropped by `sanitizePatch`.
   */
  readingFade?: {
    from: { source?: PatchSource; feature: SceneMapping['feature']; band?: [number, number]; gain?: number };
    to: { source?: PatchSource; feature: SceneMapping['feature']; band?: [number, number]; gain?: number };
    k: number;
  };
}

/** With Cut Gels', the slit-scan camera's (lib/cutGels.ts, lib/slitScan.ts, PLAN 59-20) and the video signal's, each kept beside what it shapes. */
export interface VisualizerSettings extends CutSettings, SlitSettings, VideoSignalSettings {
  // Sound Settings
  sensitivity: number;
  bassBoost: number;
  /** Learn the room's noise floor and dynamics, and normalise every band against them. */
  autoCalibrate: boolean;
  /** When a new song starts (a gap between tracks, or a different track identified): keep the look, switch to another preset, or roll a random one. */
  /*
    Film stock (F1, docs/filters-plan.md E6).

    Named apart from the `film*` settings, which drive the film *projector*
    that plays a video through the dye. This is what the whole show is
    photographed on.
  */
  stock: number;
  stockType: number;
  stockGrain: number;
  stockGrainSize: number;
  stockWeave: number;
  stockGate: number;
  /*
    Video feedback (docs/filters-plan.md E1, PLAN 59-19; gpu/videoLoop.ts): a
    camera on the wall, filming the plate with its own picture round it. Zoom,
    turn, hue and gain are each what one trip round the loop does, and a trip
    takes the delay.
  */
  feedback: number;           // how much of the wall is the loop: 0 off
  feedbackZoom: number;       // the picture's size when it comes back: under 1 it recedes, over 1 it comes at you
  feedbackTurn: number;       // the camera's turn on its axis, degrees a trip
  feedbackShiftX: number;     // the camera off centre, frame widths a trip
  feedbackShiftY: number;     // and frame heights
  feedbackDelay: number;      // seconds a trip
  feedbackFocus: number;      // the lens's blur, in 720ths of the frame height
  feedbackPeaking: number;    // the screen's overshoot at an edge: with blur, what draws the mazes
  feedbackContrast: number;   // how steep the screen is in its middle
  feedbackGain: number;       // brightness kept a trip
  feedbackHue: number;        // the colour knob, degrees a trip
  feedbackKey: number;        // how bright the plate must be to cover the loop; below 0, how dark; at either end it is cut out
  feedbackGlass: number;      // the half-silvered glass: a second, mirrored view folded in
  feedbackGlassTurn: number;  // that view's own turn, degrees
  onNewSong: OnNewSongMode;
  /*
    The song's title painted as ink, then swept away (PLAN 37x-10,
    lib/inkTitle.ts). `inkTitle` is the switch: when the identified song
    changes, its title and artist are poured into the dye at the solver's
    grid, and a wash (a real flow, added to the step's velocity) drifts and
    stirs them until the letters break up. `inkTitleColor` is '' for the
    look's own first colour or a '#rrggbb'; `inkTitleSize` runs from a small
    credit to the plate's width (a long title shrinks to fit);
    `inkTitleY` is where it lands, up the plate; `inkTitleSweep` is the
    wash: at 0.01 a drift that leaves it readable past six seconds, at 0.5
    read for three and gone by twelve, at 1 gone in two.
  */
  inkTitle: boolean;
  inkTitleColor: string;
  inkTitleSize: number;
  inkTitleY: number;
  inkTitleSweep: number;
  /*
    The logo melted at the start of a film or a stream (PLAN 37x-11,
    lib/logoMelt.ts): when the Live Show goes on air or the Record button
    starts a take, the ChromaGlass wordmark is poured big across the plate as
    thick ink, held for a couple of seconds, then rinsed through and stirred
    until it melts into the show's first colour. Off keeps today's films.
  */
  logoMelt: boolean;
  /*
    The Logo Reveal's hold, in beats (PLAN 37x-12, lib/logoReveal.ts): a
    press of Reveal logo (the desk's, the phone's, a MIDI pad's, the
    remote's) pours the loaded logo into the plate as thick ink, holds it
    this many beats at the beat clock's tempo, and lets it go on the next
    kick with three rods drawn through it that tear it into streaks. A song
    show's Reveal action names its own. 1 to 32; nothing happens until it is
    pressed. Unused by a press while Logo keep is on.
  */
  logoRevealBeats: number;
  /*
    Logo keep (PLAN 37x-12d, lib/logoReveal.ts): a press of Reveal logo
    holds the poured logo with no count at all, over the look that is
    playing, until the next look starts, and that look's arrival is what
    sweeps it away (the same three rods, at once, not on a kick). The owner
    asked for it for the gaps between songs at a client show: the logo up
    on a press, over the look that is playing, swept away by the next
    song's look. A beat count cannot do that, because a gap between songs has no tempo
    and no fixed length: the band tunes, someone talks, and the logo has to
    be there for all of it. The next look is a Go on the Perform desk or the
    sequencer moving on; a cut (a preset laid fresh) clears the plate and
    the logo with it. A song show's Reveal action keeps its own beats. Off
    keeps today's beat hold.
  */
  logoRevealKeep: boolean;
  /*
    The photosensitivity warning at the start of a show (PLAN 14r-7,
    lib/showWarning.ts): when the Live Show goes on air or the Record button
    starts a take, a short card over the top of the picture, on the screen
    and burned into the stream, for nine seconds. On by default: it is what
    stands in for the Flash Limit, which is off by default since the owner's
    call of 2026-11-29 (lib/outputConfig.ts). The show's, not a look's.
  */
  showWarning: boolean;
  /*
    Keep the dish full when it is left running (PLAN 18a-22, sim/keepFull.ts):
    when the dish runs below the amount its look is made with, a hand tops it
    up with the dropper, a real drop of the look's own bottle at a time where
    it has gone pale, until it reads full. The room's switch, not a look's
    (lookFade.ts RIG_KEYS), so a look change leaves it as it was. Off keeps
    today's plate.
  */
  keepFull: boolean;
  /** How much the beat clock runs ahead of the microphone: once it has locked onto the tempo, kicks fire from the clock, a little early, instead of waiting for the onset to be heard (0 = detection only). */
  beatPrediction: number;
  /** How far ahead of the heard onset a predicted kick fires, in ms — the microphone pipeline's latency plus any anticipation wanted. */
  beatLead: number;
  /** Input Delay (PLAN 54i-2), in ms: every gesture is laid this long after the moment it began (MIDI's driver stamp, else its arrival), so a performer meets one steady lag instead of a jittery shorter one. 0 = laid on arrival, as before. */
  inputDelay: number;
  globalSpeed: number;
  /**
   * Dye carried by particles (H1, docs/roadmap.md), 0–1.
   *
   * The dye lives in a grid that is resampled every solver step, so structure
   * finer than about eight cells is gone within a second — the oldest
   * measured shortfall in PLAN.md, and the reason a settled plate carries a
   * fifth of the fine detail filmed liquid does. A particle is not resampled:
   * it takes a colour once and carries it wherever the flow goes.
   *
   * This is how much of the picture they are, *on top of* the grid rather
   * than instead of it. At 0 none are allocated and the plate is exactly the
   * plate it was, which is why every look written before this still means
   * what it meant.
   */
  particles: number;
  /** How far a particle's colour is trusted against the grid's: 0–1, of `particles`. */
  particleMix: number;
  audioMappings: AudioMappings;
  
  // Squish Plate
  platePressure: number;
  /*
    The two glasses, and how they sit together (2026-09-21).

    A lightshow plate is a pair of clock glasses, not a pair of flats, and
    this modelled them as flats: the gap between them was one number for the
    whole plate. `plateCurve` gives it a shape — below zero they touch in the
    middle and open toward the rim, above zero the rim is the tight part and
    the liquid pools in the centre.

    `plateSpring` is how quickly they come back apart after a press, which
    used to be fixed at a twelfth of a second for the full travel, and is
    most of why pressing did not feel like much.
  */
  plateCurve: number;
  /** Grooved Glass, 0..1: winding channels pressed into the glass, which the liquid runs along (PLAN 59-9). 0 is plain glass. */
  glassGrooves: number;
  plateSpring: number;
  /*
    How hard the gap resists the flow through it (F).

    A thin film between two glasses is held back by its walls at 12μ/h² —
    Hele-Shaw, the same law the squeeze film already solves. Until this, only
    the squeeze knew about it: advection, diffusion and the projection were
    all depth-blind, so a plate with a dome on it flowed exactly like a flat
    one and `plateCurve` measured as doing nothing at every setting.

    It acts on the *variation* in the gap, so a plate at its nominal depth is
    dragged by exactly zero however high this is set, and zero switches it off
    entirely. What it makes visible is the dome, and the thin film left under
    a press.

    **It ships off, and that is a measurement rather than a preference.** A
    plate at nominal depth is untouched by construction — measured at 0.2% on
    this machine and 0.6% on CI — so the only thing it reaches on a look that
    sets no plate shape is the thin film under a press or a beat squeeze. An
    A/B across all thirty-two presets, flipping it inside one page load and
    alternating A,B,B,A so the plate's own ageing cancels, left twenty-six of
    them inside two points of flatness and three percent of dye. Six moved
    further, and repeating the two that moved most showed why that is not a
    result: `macro-bead` came back +47, +41, then **−24** points, its
    unchanged-setting baseline swinging 17% to 40% to 63% between runs. The
    one preset whose direction held across three runs, `lace-run`, is the one
    already carried as pathological — fifteen times the speed median, almost
    no dye on the glass.

    So: it cannot be shown to be safe on every look, and it costs nothing to
    leave off, because `plateCurve` was zero in all thirty-two presets when
    that was measured. Every look has a dome now (0.5, below), and this stays
    off with it: the A/B above was never repeated on the curved plate, so
    turning it on everywhere is its own measured change. Turn it up with the
    plate shape.
  */
  depthDrag: number;
  /*
    The Marangoni drop (PLAN 47g): the depth, in millimetres, of the water
    layer a poured surfactant drop spreads on. 0 is off, and the pour film
    spreads as it always has (38w-3, a surface on deep water). Above 0 the
    film's surface stress drags a layer of that depth outward, so the layer
    thins behind the front and heaps into a rim ahead of it, and the colour
    in the layer rides out with it (Jensen & Grotberg 1992). A shallower layer
    spreads slower and thins further. src/gpu/wgsl/fluid/layer.ts has the
    physics and what it leaves out.
  */
  layerDepth?: number;
  /*
    The plate as a Hele-Shaw cell (PLAN §18a, src/gpu/wgsl/thinGap.ts).

    A switch, 0 or 1. At 1 the flow between the glasses is solved as what it
    is: a thin layer whose velocity the glass drags back at 12ν/h², so a
    push lasts as long as the liquid and the gap say (seconds for water in the
    deep middle of the plate, a tenth of a second for a light oil, nothing for
    glycerine) instead of the one step the old speed clamp allowed; a
    pressure solve in which a tight gap carries less than an open one (the
    mobility h³/12μ); and an open rim, so what a press squeezes out leaves the
    dish across its edge and comes back when the glass lifts, where the old
    plate spread it as a uniform sink everywhere.

    It is on in every look. That breaks the rule that a new default keeps
    today's look (PLAN.md, Operating rules), and on purpose: the owner was asked (2026-10-03)
    whether to turn it on in no look yet, in Classic only, or in every look,
    knowing that every look would then move the thin-gap way before anyone
    had seen it at 60 fps, and picked every look, so that the Press draws the
    liquid back when it lifts wherever it is played. With it off, a press
    squeezed the liquid out into a sink spread over the whole plate, and on
    the lift about a third of it came back: "the release from pressing ends up
    wiping all the liquids down the drain" (the owner, 2026-10-04). That
    pick is the exception, not a new rule. Off is still here, a switch away,
    for any look that turns out to need the old plate (PLAN §18a), and no
    preset sets it, so this line is every look's.

    `gapThickness` is the liquid's viscosity for it, 0 to 1 on a log scale
    from water (1 mm²/s) to glycerine (about 1000): it sets how long a push
    lasts. It does nothing while Thin Gap is off.
  */
  thinGap: number;
  gapThickness: number;
  /*
    The liquid on the plate and the glass on it (PLAN 38r-5, lib/cover.ts).
    `liquidMl` is how much liquid is under the cover, in mL: 62.83 fills the
    0.1 m cover at today's 2 mm. A turn of it is liquid added (poured at the
    rim, drawn in under the glass) or wicked off there; the solver keeps the
    running total, which pours add to and a press past what the edge's
    meniscus holds spills from, so the dial is what you put in, not a
    reading of what is left. `coverWeight` is the cover glass in grams:
    157 is a 2 mm float glass (5 kg/m²). The gap is a result of the two,
    never set: the edge holds the glass up to 2σ sinθ/h, past that it sinks
    by Stefan's law and the liquid goes over the rim. The defaults are
    today's plate to the digit, so every look keeps its 2 mm.
  */
  liquidMl: number;
  coverWeight: number;
  /*
    The second phase, and the magnet under the glass (H7,
    docs/bubbles-plan.md B).

    A heavy liquid that will not mix with the dye and that a magnet can pull.
    The shapes the references show — spikes, labyrinths, lattices, chains —
    are not drawn: they fall out of a surface tension on one side and a
    magnetic pull on the other, and which one appears is a matter of how
    close and how strong the magnet is.

    `phaseScale` is the one control that carries the look from beads, through
    cells, to hand-sized domains. It sets the tension and the magnet's falloff
    together, because the two are never independently interesting.
  */
  /** How much of the second phase a pour lays down. 0 keeps it off the plate. */
  phaseAmount: number;
  /** Beads at 0, hands at 1. */
  phaseScale: number;
  /** How hard the phase refuses to blur into a grey wash. */
  phaseSharp: number;
  /** Where the hand is holding the magnet, across the plate. */
  magnetX: number;
  magnetY: number;
  /** How far below the glass. The control that matters most. */
  magnetHeight: number;
  magnetStrength: number;
  /** How far the magnet wanders on its own around (magnetX, magnetY). 0 holds it still. */
  magnetWalk: number;
  /**
    How big the hand's magnet is, 0 to 1: a button magnet at 0, a block the
    width of a palm at 1. The Magnet tool's, not the look's (lookFade's
    RIG_KEYS): it is the magnet in the performer's hand, as the tool's Amount
    is. 0.5 is the magnet the tool always was (lib/magnetSize.ts).
  */
  magnetSize: number;
  /*
    The liquids' own physics and chemistry (docs/physics-plan.md). All 0..1
    and off by default, so a look that does not ask for them is the look it
    always was.
  */
  /** Small eddies spun back up, which every grid solver smooths away (a look option: a thin film is heavily damped, so this is flair, not physics). */
  vorticityConfinement: number;
  /** Surface tension between oil and water: oil rounds into drops, threads break into beads, drops merge (Cahn–Hilliard with its capillary force). */
  oilTension: number;
  /**
    Oil Bodies: the oil and the water each keep their own colour, and a body's
    colour moves with it (the dye carried as the oil is, and levelled only
    through its own liquid). Needs Oil Tension, which is what puts oil on the
    plate. 0 is the plate as it was: one dye, blending across every edge.
  */
  oilBodies: number;
  /**
    Film Hold: the water film between two drops of oil pushes back as it
    thins (the disjoining pressure soap gives a film), so drops crowd edge to
    edge and sit inside one another without merging, until something presses
    harder than the film holds. Needs Oil Tension. 0 is the plate as it was:
    two drops merge the moment their edges meet.
  */
  filmHold: number;
  /**
    Oil Weight (PLAN 27f-9c): the oil's density against the water when cold,
    −1 to 1. Below 0 it is lighter and floats up a standing plate (−0.05 is
    the light mineral oil every oil look had); above 0 it is heavier and
    sinks, as a lava lamp's wax does. Every oil swells with heat more than
    water, so a warmed body of heavy oil turns light and rises
    (gpu/fluid/constants.ts OIL_RHO, OIL_EXPAND). Needs Oil Tension, and a
    standing plate (Gravity) for the weight to act.
  */
  oilWeight: number;
  /**
    Oil Thickness, 0..1 on the same scale as Thickness (10^(3t) mm²/s): how
    thick the oil itself is. The default, log10(50)/3 ≈ 0.566 (50 mm²/s), is the light
    mineral oil every oil look had; molten paraffin, a lava lamp's wax, is
    about 9 mm²/s at 60 °C (0.32). A drop in a Hele-Shaw gap rides the flow
    at 2/(1+λ) of its speed, λ its viscosity over the water's, so a thin
    oil is carried and sinks freely where a thick one lags
    (gpu/fluid/constants.ts oilNuOf, PLAN 38w-31). Needs Oil Tension.
  */
  oilThickness: number;
  /** Marangoni flow: soap lowers the surface tension and the surface streams away from it, carrying the dye (the milk-and-soap burst). */
  surfactantFlow: number;
  /**
   * Soap Breakdown (PLAN 38c-3): first-order loss of soap on the plate
   * (dΓ/dt = −k Γ in real seconds, shown as the half-life ln(2)/k), for soap
   * taken up by the oil's interface or washed through the trough. 0 is none
   * (all soap kept), the real dish and the default on every look.
   */
  soapBreakdown: number;
  /**
   * Alcohol Bursts (PLAN 42n-1): alcohol poured on a thin gap lowers the
   * surface tension as the measured ethanol–water mixture does, the surface
   * streams away from it carrying the dye (the burst a drop of spirit makes
   * on water), and it evaporates, much faster under a Blow (src/lib/alcohol.ts).
   * 1 is real alcohol, 2 twice its pull, 0 off: the default and every look's,
   * so an alcohol pour does what it did before.
   */
  alcoholBurst: number;
  /**
   * A clear film against the glass (PLAN §20b): 0 none; up, a clear oil film
   * that thick (1 is 0.86 of the gap) laid over the plate, which tears open
   * into a lace of holes by its own physics (dewetting: thin parts and the
   * dish's dust first, and wherever a drop of alcohol or soap lands). The
   * dyed water under it is the gap less the film, so it shows white on Lamp
   * Ground and the colour comes through the holes. Oil poured on it thickens
   * it. Moved while a film is on, the film is raised or lowered everywhere.
   */
  clearFilm?: number;
  /**
   * The clear film's own dye (PLAN 20b-13): an oil-soluble dye dissolved in
   * it, how much (0 clear, as it was laid). The lamp is filtered by it over
   * the film's own thickness (Beer–Lambert), so the lace takes the colour
   * where the film is whole, deeper where it is thick, and the holes show the
   * water's. On the black ground it is painted as the water's dye is.
   */
  clearFilmDye?: number;
  /** What one unit of the film's dye lets through (hex): the colour the lace takes at the dial's middle on a film thin enough to tear. */
  clearFilmDyeColor?: string;
  /** Dye makes the liquid heavier and heat lighter: on a plate that stands up, heavy dye sinks in fingers (Rayleigh–Taylor); flat, a pool of it slumps out along the lower glass, further the heavier it is (PLAN 18m). */
  solutalBuoyancy: number;
  /** How far the plate stands up, from flat on the projector (0) to upright on the wall (1): what gravity can do in it. */
  plateUpright: number;
  /**
   * Which way the tilted plate runs downhill, as a compass on the screen:
   * 0 toward the top, 90 right, 180 the bottom, 270 left. The camera looks
   * straight down, so this is which edge of the plate is propped up — held
   * where it is on the stage while the dish turns under it.
   */
  tiltDirection: number;
  /**
   * How far a tilt sloshes the liquid: the dish's own momentum (lib/slosh.ts,
   * PLAN 18a-13). Tipped one way and then the other, the colour runs downhill,
   * piles on the low edge, and the reversal sends a wave back across it that
   * rings off the rim and mixes. 0 (the default) is the plate as it was: the
   * gap's drag has no inertia, so a held tilt changes the level and nothing
   * else. It follows the tilt (Gravity and Tilt Direction, the phone's tilt)
   * wherever Gravity's value came from, never the sound directly (PLAN 18a-13e),
   * and never moves the frame.
   * Optional so a look saved before it reads as 0.
   */
  slosh?: number;
  /**
   * A hand tipping the flat plate on the projector, left and right (PLAN
   * 18a-13m): −1 to 1, 0 level. Up dips the right edge and the colour runs
   * right. Two knobs on a controller are what it is for. Not Gravity: the
   * plate stays flat on the lamp, and on a thin gap heavy dye slides down the
   * tip and light oil rises (lib/handTilt.ts says why it is that tilt, eased,
   * with a level middle). Added to the remote phone's tilt. A hand's alone:
   * never the sound's or Evolve's. Optional so a look saved before it reads
   * as level.
   */
  plateTiltX?: number;
  /** The same, top and bottom: up dips the top edge and the colour runs up the screen. */
  plateTiltY?: number;
  /** Heat diffusing faster than dye, as it does in water (about a hundred times): with Dye Weight, the double-diffusive salt fingers. */
  doubleDiffusion: number;
  /** The ferrofluid under a strong field: its magnetic particles repel each other and it breaks into a maze of stripes (Ohta–Kawasaki). */
  ferroLabyrinth: number;
  /** How fine the Labyrinth's stripes are: 0 is the maze as it always was, 1 a third its width, as fine as the grid holds. */
  mazeDetail: number;
  /** The ferrofluid pushes the dye aside where it goes: the colour leaves where the black grows and packs along its edge. 0 leaves the dye where it was, under the black. */
  phaseDisplace: number;
  /** The dye changes colour with acidity, like red cabbage: pink in acid, purple neutral, green in base. Pour Acid or Base. */
  phIndicator: number;
  /** The Belousov–Zhabotinsky reaction in a gel: excitable waves that curl into spirals, in ferroin red and blue. */
  bzReaction: number;
  /** A reagent diffusing into a gel precipitates in rings spaced ever wider (the Jablczynski law). */
  liesegang: number;
  /** Water Glass: the dish's water holds sodium silicate, and a metal salt poured in grows a chemical garden, a solid wall where the two meet that the flow then goes round (PLAN 48t). 0 is plain water. */
  waterGlass: number;
  /** Colour depth follows the gap between the glasses (Beer–Lambert): a press pales the dye under the palm, a deep pool saturates. */
  thicknessOptics: number;
  /** Dyes mixed across six bands of the spectrum rather than three: cleaner mixtures, and hue that shifts with depth. */
  spectralOptics: number;
  glassSmear: number;
  /** Direction the cover glass slides when Glass Smear moves it, degrees from +x counter-clockwise (PLAN 38u-17). */
  glassSmearAngle: number;
  rainDrip: number;
  viscosity: ViscosityMode;
  /*
    Hold Apart (PLAN 18d-6), 0 to 1: how hard two waters that differ only in
    their dye hold apart. 0 is real and every look's default: two dyes in the
    same water are one liquid with no edge to carry a tension, and they mix
    as dyes do (the dye's own diffusion, the flow's folding, the light taken
    out band by band). Past 0 the dial scales the stress a steep change of
    composition does carry (Korteweg's; gpu/fluid/constants.ts has the law
    and the numbers), up to a cooking oil's tension against water across a
    unit step of dye at 1: pools round, filaments draw back, colours keep to
    bodies. It replaces Polarity and Blob Surface Tension, the two dials
    whose product sized a push between unlike colours; a saved look that
    still carries either reads as 0 here.
  */
  holdApart: number;
  
  /*
    Heat Slide.

    `heatIntensity` and `boilingPoint` were here too, set by all thirty-two
    presets and read by nothing. See docs/bubbles-plan.md — the heat that
    exists is reachable through Buoyancy, and boiling is unbuilt.
  */
  evaporationRate: number;
  /** Clear carrier drying time in seconds (0 = Off, never dries; PLAN RM-F). */
  dryTime?: number;
  /** The projector lamp's thermal power (PLAN 36e-2): 0 is off (every look opens as today); up to 1 heats the dish under the lamp so a held finger blocking the fan's air boils the spot. */
  heat?: number;
  
  // Manual/Interaction
  airVelocity: number;
  vibrationFrequency: number;
  dropHeight?: number;        // how far a dropped liquid falls: 0 lays it on the plate, 1 splashes
  
  // Mixer
  layerCount: number;
  blendMode: BlendMode;
  twoProjectors: number;
  /*
    The projector bank (PLAN 51a, lib/projectorBank.ts): the operator's hands
    on the rig, not a look's (lookFade's RIG_KEYS). Each lamp is its variac,
    0 to VARIAC_MAX (4/3, 160 V on a 120 V lamp), 1 the rated voltage: light
    as v^3.4, colour temperature as v^0.42. A shutter is its vane, 0 open to
    1 shut, walked there in 80 ms. The crossfade is A at 0, B at 1, linear in
    light; it fades only with Two Projectors on a back plate. Defaults are
    today's picture. Each focus is its head's rack (PLAN 51b,
    lib/projectorFocus.ts), -1 to 1, 0 sharp: the first half either way the
    rack's real travel, past it a ramp to a melt. The focus dissolve (PLAN
    51c, lib/focusDissolve.ts) is how far a Go racks them out and back, on the
    same scale, 0 off. Decks (PLAN 51c-2, lib/deckDissolve.ts), a switch:
    on, with two projectors, a Go goes to the dark one and the crossfade
    carries the light over; 0 off, today's Go.
  */
  projLampA?: number;
  projLampB?: number;
  projShutterA?: number;
  projShutterB?: number;
  projCross?: number;
  projFocusA?: number;
  projFocusB?: number;
  projRack?: number;
  projDeck?: number;
  gooeyEffect: number; // For metaball-like blending
  rotationSpeed: number;
  /*
    The plate as a flywheel (2026-09-21).

    `rotationSpeed` is a motor: it asks for a speed and the plate holds it.
    These two make the plate something with mass that a flick can spin up and
    that then slows down on its own, which is what a real dish on a real
    turntable does.

    `spinDrag` is what the plate is resting on — 0 coasts for several seconds,
    1 stops it almost at once — and it is modulated by the look's own
    viscosity and plate pressure, so a syrupy dish squeezed flat drags more
    than a thin one barely touching.
  */
  spinDrag: number;
  /*
    Which way round, and how steadily.

    `spinDirection` is -1, 0 or +1: anticlockwise, opposed, or clockwise. Zero
    is what the plate always did and stays the default — the two plates turn
    opposite ways, which is where the shear between them comes from — so a
    look written before this reads exactly as it did. The other two turn every
    plate the same way, which is the projectionist's move: one dish driven,
    the whole wall going round together.

    `spinWander` is how much the motor drifts off the speed it was set. It
    multiplies the direction rather than the speed, so it crosses zero past
    about 0.45 and the plate turns back on itself now and then instead of
    only breathing — a hand on a dish is never a motor, and a plate that
    holds one speed for an hour reads as a screensaver.
  */
  spinDirection: number;
  spinWander: number;
  /** How hard a routed band of the music pushes the plate round. 0 is what every look had. */
  spinAudioDepth: number;
  /** How hard one flick hits, as a fraction of a turn a second. */
  spinImpulse: number;
  /*
    Auto Spin (PLAN.md §22, lib/turntable.ts): a motor of its own under the
    dish, on top of the look's Rotation Speed.

    `spinAuto` is 0 Off, 1 Rate, 2 Tempo. Off is the default and what every
    look had: nothing added. Rate turns the dish at `spinRpm` revolutions a
    minute, negative the other way round (Spin Direction still picks which
    plate goes which way). Tempo turns it once every `spinBeats` beats of the
    beat clock, locked to the beat, and at the Rate until a tempo is heard.

    The dish is what turns; the liquid follows it with the drag of its gap
    (seconds for water, a tenth of one for oil), and a spun dish is a
    centrifuge. What the picture does is the liquid's (the solver's swirl).
  */
  spinAuto?: number;
  spinRpm?: number;
  spinBeats?: number;
  centerGravity: number;
  ledPlatform: boolean;
  ledMode: LedMode;
  ledColor: string;
  ledSpeed: number;
  
  // Fluid Physics (High Fidelity)
  /** Interface sharpening: how hard a dye boundary resists the solver's own smearing. 0 = the old soft plate. */
  sharpness: number;
  /** Pigment separating into a fine speckle that travels with the dye. */
  granulation: number;
  /** How fine that speckle is: grain lattice cells across the plate. */
  grainScale: number;
  diffusionRate: number;
  buoyancy: number;
  advection: number;
  damping: number;
  heatDecay: number;

  /** Constant directional pull on heavy dye (0-1), simulating a steady tilt or wind for comet effects. */
  cometSpeed: number;
  /** Direction of the comet pull, in degrees. */
  cometAngle: number;
  
  // Automation
  /**
   * How much the plate breathes: surges of activity and rests between them.
   *
   * 0 is the flat plate — one rate, forever — which is what everything did
   * before this existed and what a look that does not ask for phrasing still
   * gets. Up, and the automation comes in gusts, the impulses land harder
   * during them, and the clock itself leans forward and back.
   */
  surge: number;
  /**
   * How much a running sequence plays each stage as a scene of a light show
   * (`lib/scenePacing.ts`, PLAN.md §10): swells opened by a pour, a press or
   * the next dyes, the plate left to rest between them, and from a half up the
   * light going down to near-black at each stage's end.
   *
   * 0 is today's plate exactly: nothing is planned and the clock and the
   * dimmer are untouched. It does nothing without a sequence playing, because
   * a scene is a stage; a stage may set it, and it survives a look change,
   * since it belongs to the set rather than to any one look.
   */
  pacing: number;
  /**
   * How far a paced scene follows the song's shape (`lib/songShape.ts`,
   * `lib/scenePacing.ts`, PLAN.md §10 step 2): a drop opens the scene's big
   * swell there and then, a build holds the planned swells back and winds the
   * plate up, a breakdown holds them and lets the plate settle. It rides on
   * Pacing: with Pacing at 0 there is no scene to shape.
   *
   * 0 is the scene exactly as planned from the seed, which is how every set
   * played before this existed. A room setting, like Pacing.
   */
  songFollow: number;
  automateRate: number;

  // Audio visual impact (0 = silent visuals, 1 = maximum reaction)
  audioImpact: number;

  // Light Show Look (rendering)
  turbulenceScale: number;    // amplitude of curl-noise octaves added to velocity field
  turbulenceDetail: number;   // number of curl-noise octaves (1-4)
  dyeIndexBoost: number;      // how many times the dye's measured refractive index rise the optical path takes, 1 to 4000 (the stand-in index the plate drew before sits at about 1500 to 3400, by the dye's colours); 1 is real, so a dye's Becke lines are faint unless boosted (PLAN 38u-10)
  boundaryContrast: number;   // the optical path's contrast (the fringes out of focus) and the back plate's painted rim; it drew a line where two dyes met until 18e-5, and now only shades that step in the closeup (18e-7)
  saturationBoost: number;    // final color grade saturation multiplier
  /** How solid the colour reads: 0 the dye's own tint, 1 an opaque, saturated body of colour even where it is thin. */
  colourBody?: number;
  /** Ben-Day dots: the finished picture printed as a comic, flat inks with the tints in even dots (the Roy look). 0 is off. */
  benDay?: number;
  /**
   * The ground the dye is seen on (PLAN 18b): 0 the dye painted as light over
   * black, as every look was drawn; 1 the lamp under the dish shining up
   * through it (Beer–Lambert), so clear liquid is the lamp's white and dense
   * dye saturates and then goes dark. Not in the photograph, which has paper.
   */
  lampGround?: number;
  dyeBudget: number;          // how full the plate runs (mean density the regulator holds); low = mostly clear glass with dye structures on it
  edgeRelief: number;         // meniscus at every blob edge: dark rim, refracted highlight (plate-wide, not just macro)
  /** The oil/water interface drawn as the step it really is, not the solver's few-cell band (PLAN 38w-15): 0 off, 1 sharp. */
  crispEdges?: number;
  /** The projector's focal plane across the gap (PLAN 18e): 0.5 is sharp in-focus, defocus shifts Becke lines. */
  projectorFocus?: number;
  lacing: number;             // pale filaments along a colour boundary, width set by the strain across it
  bubbles: number;            // trapped-air bubbles: how many the plate carries (0 = none; a few go a long way); they leave by the rim and merges, never a clock
  /** How fast trapped air dissolves into the liquid (PLAN 38b-2): 0 is nature's rate, nil on a show's clock; up, Henry's law with air's diffusivity scaled 1e6 to 1e11 times, very gentle to very extreme, the small bubbles melting first (lib/bubbles.ts meltFactor). */
  bubbleMelt?: number;
  plateRock: number;          // a hand tips the dish on the one and three, the heavier colour running downhill each way (lib/plateRock.ts)
  /**
   * How far the music may move the frame itself rather than the liquid
   * (lib/plateRock.ts): Plate Rock's cover glass sliding the whole picture,
   * the lamp following the rock, a kaleidoscope's turn and breath on the
   * beat. 0, the default, holds the frame still and leaves the music to the
   * liquid (the owner, 2026-10-11: watching the plate slide under the camera
   * on every kick was nauseating). Optional so a look saved before it reads
   * as the default.
   */
  frameSway?: number;
  lumia: number;              // a Wilfred lumia layer: lamps thrown off slowly turning bent metal (lib/lumia.ts), under the dye (or over it, by the Mixer's order), no beat, no dye
  chemistry: number;          // a reaction-diffusion field grows patterns that deposit dye — Boyle's bench, not a clock face
  chemistryPattern: number;
  chemistryWidth: number;
  turingPrint: number;        // the reaction drawn as starch's blue-black complex with it, in equilibrium, black on the lamp (26d); 0 deposits colour as the coral looks do
  turingInk: number;          // the print's colour: 0 is starch's own indigo (what a CIMA dish is), above 0 a hue round the wheel, as another indicator would make it (26d-3)
  turingDrift: number;        // how far the print's feed and kill wander across the plate over 30 to 90 s, so the pattern keeps changing once it has grown (26d-6); 0 is the constant map
  gelWheel: number;           // a rotating four-segment colour gel over the lamp (or over the lens, by the Mixer's order)
  gelSpeed: number;           // gel wheel turns per minute
  /*
    The moiré pack (PLAN 45a; lib/moire.ts, gpu/wgsl/plateMoire.ts): two
    printed transparencies on the stage, A under the glass (seen through the
    liquid) and B on the cover, B turned, slid and scaled against A.
  */
  moireAmount: number;        // how dense the sheets' ink is: 0 takes them off, 1 is a good print (2% through the ink)
  moireSheetA: string;        // the lower sheet's design (MOIRE_SHEETS)
  moireSheetB: string;        // the upper sheet's design
  moireAngle: number;         // the upper sheet's turn, degrees
  moireSpin: number;          // the upper sheet's spin, turns a minute (negative turns it back)
  moireSlide: number;         // the upper sheet slid sideways, in frame heights
  moireRatio: number;         // the upper sheet's line pitch against the lower's (1 the same print)
  moireDensity: number;       // lines per frame height on the lower sheet
  moireGap: number;           // each sheet's distance from the liquid, mm: the lens's defocus and the liquid's bend
  moireCurl: number;          // the one shape dial the designs share (sweep, starts, wave height, wiggle, twist)
  moireFlip: boolean;         // the upper sheet laid face down, mirrored: two spoke or spiral sheets cross into flowers
  filmMix: number;            // how strongly a loaded film loop or the camera shows through the dye
  filmKey: number;            // luminance below which the film is transparent (a black key)
  filmDrive: number;          // how hard the film's own motion stirs the liquid (0 = it is only a slide)
  filmImpact: number;         // master depth over every mapping, read from the film instead of the room
  filmZoom: number;           // the film's frame on the plate: 1 fills it (cover-fit), above crops in, below shows it smaller with black round it
  filmX: number;              // the film's frame slid across, in plate widths (0 centred)
  filmY: number;              // the film's frame slid up, in plate heights (0 centred)
  filmRing: number;           // 1: the video is the spinning LED platform under the dish, turning with LED Rotation Speed (PLAN 14ag-9); 0 off
  dimmer: number;             // master brightness, the house dimmer: 1 full, 0 blackout
  stageMode: number;          // 1: dark stage desk & phone that do not light the performer's face, 0: off
  /**
   * Screen dimmer for the desk and phone chrome in a dark room (PLAN 55-16):
   * 1 (100%, default) down to 0.25 (25%). Dims buttons, look chips, dye
   * swatches and panels so they do not pull eye adaptation from a dim wall,
   * while never dimming the plate itself.
   */
  deskBrightness: number;
  fingering: number;          // a press lifts into radial fingers (Saffman–Taylor, the unstable stroke); the press itself stays round (lib/squish.ts)
  beads: number;              // oil beads: hundreds of small dark-rimmed droplets riding the flow
  /*
    How far the beads go from dark-rimmed rings to drops (PLAN.md batch 3):
    each its own colour from the look's palette, a lens over what is under it
    (no highlight: a plate lit from beneath shows transmitted light), walls
    pressed flat where drops crowd, droplets round the big ones, and a drop
    that swallowed a smaller one still showing it. 0 is the rings exactly as they
    were, so every look made before this is the same picture.
  */
  beadDrops: number;
  dishSpread: number;         // each layer its own dish, spread apart like three projectors on one screen
  cells: number;              // fine cell network on the lead plate, strongest in the dish core
  /** A logo or title over the finished frame: opacity, where it sits and how big. */
  markMix: number;            // 0 = no mark on the wall, 1 = fully opaque
  markX: number;              // centre, 0..1 across the frame
  markY: number;              // centre, 0..1 up the frame
  markScale: number;          // width as a fraction of the frame; height follows the image's own aspect
  /*
    The mixer (lib/mixer.ts, docs/rig-plan.md R7): the pictures on the wall in
    one stack, in an order the operator picks, each with its own level and
    grade. The film's and the logo's levels are filmMix and markMix above,
    the gel wheel's and the lumia's gelWheel and lumia.

    `mixOrder` is the stack, bottom to top, as words: "led gel lumia front
    back film mark" is the order the shader always drew them in. The front
    plate does not move; the LED ring, the gel and the lumia under it are the
    lamp, and above it the ring and the lumia are beams and the gel a filter
    on the lens.

    Each grade is brightness (a gain), contrast (about mid-grey), saturation
    and hue in degrees, the CSS filter functions' definitions. At 1, 1, 1 and
    0 the shader skips it, so every look made before this is the same picture.
  */
  mixOrder: string;
  ledLevel: number;           // the LED ring: as the lamp, how much of it lights the glass; as a beam, how bright it is
  frontLevel: number;         // the front plate: 0 leaves the bare lamp
  backLevel: number;          // the back plate's opacity over what is under it
  ledBright: number; ledContrast: number; ledSat: number; ledHue: number;
  frontBright: number; frontContrast: number; frontSat: number; frontHue: number;
  backBright: number; backContrast: number; backSat: number; backHue: number;
  filmBright: number; filmContrast: number; filmSat: number; filmHue: number;
  markBright: number; markContrast: number; markSat: number; markHue: number;
  gelBright: number; gelContrast: number; gelSat: number; gelHue: number;
  lumiaBright: number; lumiaContrast: number; lumiaSat: number; lumiaHue: number;
  /*
    Each row's blend (lib/mixer.ts, `MixBlend`): `own` is the way the row
    always came in (the beams screened, the gel a filter, the film through
    the dye, the logo by its alpha, the back plate by `blendMode`); screen,
    add, multiply and key are the four a video mixer has on every channel.
    All `own`, so every look and rig made before this is the same picture.
  */
  ledBlend: MixBlend; gelBlend: MixBlend; lumiaBlend: MixBlend;
  backBlend: MixBlend; filmBlend: MixBlend; markBlend: MixBlend;
  /*
    Each row's fade time, in bars (lib/mixFade.ts): how long its take button
    (a pad, a tap) takes to bring it in or out; 0 is a cut. Two bars for
    every row: a time, not a picture, so no look draws differently for it.
  */
  ledFade: number; gelFade: number; lumiaFade: number; frontFade: number;
  backFade: number; filmFade: number; markFade: number;
  exposure: number;           // on the lamp ground the iris, a gain on the plate's light (irisGain, gpu/wgsl/plate/shared.ts, PLAN 12-tv-loops-5n-g); on black, dye below the plate's histogram floor reads as bare glass
  lampWarmth: number;         // halogen grade: the lamp's colour temperature, 0 = 6500 K, 1 = 5100 K (the old end), 3.75 = a 3200 K halogen; with a soft vignette
  transmission?: number;      // light through the dye: thin pale, thick deep (0 = the flat glow)
  layerScaleVariety: number;  // the second layer is viewed magnified with its own slow drift, so one frame carries two scales
  hueJourney: number;         // minutes per step of a slow walk through the preset's dyes (0 = the old random rotation); a set drifts hue over minutes
  beatSqueeze: number;        // the rhythm sheet: each kick presses a dent as wide as the sheet bends over the liquid (lib/squish.ts kickPress)
  /**
   * Press the Whole Glass (PLAN 38w-28): Beat Squeeze's kick bears on the
   * clock glass across the dish, one rigid piece down and back up
   * (lib/glassPress.ts), as a 1960s projectionist's hand did, rather than a
   * fingertip on the rhythm sheet. The whole picture breathes on the kick.
   * Off by default: every look keeps the sheet but Lava Pop (and Bass Drop,
   * whose Frame Sway already presses the glass).
   */
  kickGlass?: boolean;
  /**
   * Kick Bloom: how far each kick throws a ring of dye outward from the bass
   * spot, and the little push on each droplet. 1 is the ring every look has
   * always had; 0 is none. It is the kick's visible outward pulse, apart from
   * Beat Squeeze (the glass pressed, 0 on every look but Bass Drop) and Plate
   * Rock (the dish tipped); before this dial all three read alike and only
   * the first could be turned off.
   */
  kickBloom: number;
  /**
   * The melody walks across the plate (lib/melodyWalk.ts, PLAN 24.3-place):
   * each note the ear hears lets go of one drop of the look's liquid, low
   * notes on one side of the plate and high notes on the other, a harder
   * note a bigger drop. This is how big: 0 lays none (what every look had),
   * 1 a full drop. Fast readings only, a tenth of a second behind the note
   * while its pitch settles; a drum is not a note.
   */
  melodyWalk: number;
  /**
   * Accent the One: how far the kick's press (Beat Squeeze) and push (Plate
   * Rock) follow the kick's place in the bar, as a projectionist plays a
   * rhythm plate: the one pressed hardest, three lighter, two, four and the
   * "and" let go (lib/barGrid.ts). 0 is every kick alike, as it always was;
   * wherever the bar is not yet known, every kick is alike too.
   */
  beatAccent: number;
  backgroundLoop: number;     // the layers behind the lead run slower and calmer, a background loop the live plate plays over
  kaleidoscope: number;       // mirror the plate into 2..12 folds (0 = off), the four-fold dish of the reference stills
  /**
   * How fast the mirror rig turns, and which way.
   *
   * Was `u_time * 0.02` inside the shader: a constant, so the one thing a
   * hand wants to do with a kaleidoscope — speed it up into the chorus, stop
   * it dead, run it backwards — could not be done at all. Signed, and zero is
   * a still rig.
   */
  kaleidoSpin: number;
  /**
   * How much plate feeds each wedge.
   *
   * Was `rad * 0.72`, also a constant. Low pulls the plate's middle right in
   * and the pattern turns into a few enormous shapes; high takes in the rim
   * and it becomes fine and busy. The other half of playing one.
   */
  kaleidoZoom: number;
  dishVignette: number;       // the round edge of a projected dish: dark beyond the rim, its glass wall a thin dark line
  lightPlay: number;          // the closeup photographer's softbox above the glass, seen only by Fresnel reflection in a bubble's curved wall (PLAN 38h-7)
  lampMotion: number;         // how far the lamp wanders under the plate (and follows the plate's rock), so the light keeps moving across everything
  lampHotspot: number;        // the projector's hot-spot: brightest over the lamp, falling away toward the rim
  secondLamp: number;         // a second, cooler bulb beside the first, adding to one side of the hot spot (lampField)
  iridescence: number;        // thin-film colour running round bubble rims

  // Photograph — the macro shot of oil on water rather than the projected show
  renderStyle: RenderStyle; // 'photo': a lit paper backdrop, dye as transmission, drops as domes with a softbox in them
  paperA: string;             // the backdrop's two colours
  paperB: string;
  camera: number;             // the camera pass as a whole (0 = off): refraction, depth of field, bloom, chromatic aberration, the sensor's roll-off
  lensType: number;           // Lens Type index into LENS_TYPE_IDS (`lib/lensUi.ts`, 0 = 'classic' keeping today's projector and camera pixels bit for bit, PLAN 31f-4)
  lensOwn: string;            // an own Lens Type (Pro, PLAN 31f-5): its `*.lenses.json` entry as compact JSON, drawn in place of the built-in lensType; '' = none (`lib/lensFile.ts`)
  lensFNumber: number;        // explicit f-number override (0 = use the chosen Lens Type's nominal f-number; 0..22)
  lensDistortion: number;     // radial Brown–Conrady distortion scale (0 = rectilinear, 1 = real lens glass, up to 3x past real)
  lensDispersion: number;     // glass Abbe dispersion scale (0 = achromatic, 1 = real glass, up to 3x past real)
  prismAngle: number;         // multi-facet prism attachment turn in degrees (-180..180, active on prism lens)
  focus: number;              // the focal plane as a height: 0 the glass, 1 the tops of the thickest domes
  aperture: number;           // how fast things go soft away from the focal plane
  bloom: number;              // glow around the highlights
  chromaticAberration: number;// colour fringing at refracting edges and the frame's corners
  refraction: number;         // how much the dye and the bubbles bend what is under them
  microDroplets: number;      // satellite droplets on the glass, hundreds of tiny lenses
  thinFilm: number;           // interference colour where the dye runs thinnest
  filmPhysics: number;        // film colour, rainbow (0) to a soap film's own colours (1): Thin Film and bubble film
  lightModel: number;         // Light, 0..1: 0 Classic, the picture in display values, clamped at the lamp's white; above it Physical, unclipped light to one filmic finish, with that much of the screen kept above the lamp's white (lib/lightModel.ts, PLAN 52-2)
  soapFilm: number;           // the frame's draining soap film over the plate, its reflection 0 (off) to 1 (PLAN 32d)
  soapFilmRate: number;       // the film's seconds per show second: how fast it drains, swirls and is drawn again (32d)
  soapFilmAngle: number;      // degrees from straight on that the film is seen at: every band moves to a thicker film (32d)
  soapFilmTilt: number;       // the frame's tilt from flat, degrees: 90 hangs it (gravity along the film is g sin of it, 32h)
  glow: number;               // the water's bioluminescence, 0 (off) to 2: blue light where a stroke shears it past a threshold, tiring as it is spent (PLAN 48c)
  glowShear: number;          // the shear stress threshold, in millipascals (0.03 Pa = 30/s in seawater): lower and a gentle stir lights, higher and only a hard stroke does, and thicker liquids stress more (48c, 48c-2)
  glowRecharge: number;       // seconds the organisms take to refill their light once they have flashed (48c)
  glitter: number;            // glitter suspended in the liquid, 0 (none) to 1: flakes that ride the gap's flow, flip in its shear and glint (PLAN 47e)
  satellites: number;         // satellite bubbles, 0 (none) to 1: specks of air a foam holds in its borders, pushed out of the cells by surface energy, carried by the flow, slowly dissolving, each drawn as the small lens it is (PLAN 47b-8)
  lensStop: number;           // the lens's f-number, 1.4 to 22: wide open the glitter off the focal plane is big discs; stopped down, small discs and long star spikes (47d)
  sideLight: number;          // a coloured lamp low beside the dish, 0 (off) to 1: glints on the glitter, the dye's pigment and the walls facing it (47b-side)
  sideLightHue: number;       // the side lamp's colour as a hue, degrees (30 amber, 0 red, 320 magenta)
  sideLightAngle: number;     // where round the dish the side lamp stands, degrees from the right, counter-clockwise
  rays: number;               // the projector drawn by rays in the native Mac app (PLAN 52-13d, lib/rays.ts): 0 Off (the plate shader, everywhere else too), 1 Still, 2 Low, 3 High, 4 Max, the ray tracer's tiers cheapest first; needs a GPU that traces rays (M3 on) and the projector drawn by Metal
  raysLamp: number;           // the rays' lamp: 0 bright field, 1 dark field (only bent light reaches the lens), 2 dark field under azure and rose gels
  darkField: number;          // the lamp moved from the bulb to a ring outside the lens's pupil, 0 (bright field) to 1: level liquid goes black and only bent light (rims, borders, fronts) reaches the wall (47b)
  meniscus: number;           // a drop's edge as the half-round wall it is in the gap, half the gap wide: 0 the phase field's outline (every look before 47b-7), 1 the real wall, so two cells pressed together are two curved lenses back to back with a clear core (the foam's Plateau borders)
  foamOptics: number;         // a foam drawn by its own light, 0 (off) to 1: each bubble's cap a curved film mirroring a macro ring light and the borders round it, each border a liquid meniscus bending the dark-field ring into two lines (47b-12, wgsl/plateFoam.ts)
  waxGlow: number;            // Wax Glow (PLAN 59-37, gpu/wgsl/plate/wax.ts): the oil lit as a lava lamp's wax, a cloudy body, and how bright the bulb under it is, 0 off
  foamBorder: number;         // the foam's Plateau radius, 0 to 1 (6% of the plate): how wet the foam is, how far each bubble's corners are rounded and how wide its glassy borders stand
  backDepth: number;          // the back plate as the next layer down, 0 (level with the front) to 1 (75 mm below): under Dark Field its bent light adds to the front's, soft by the projector lens's own defocus at that depth; Focus A racked Down by it brings the back sharp (47b-11, lib/backDepth.ts)
  rheinberg: number;          // coloured gels in the dark-field ring, 0 (white: plain dark field) to 1 (deep gels): Rheinberg's light, the bend picks the colour
  rheinbergInner: number;     // the ring's inner gel as a hue, degrees: the colour a gentle bend turns in (330 pink)
  rheinbergOuter: number;     // the ring's outer gel as a hue, degrees: the colour only a steep bend reaches (205 blue)
  polariser: number;          // polarising sheets under the plate and at the projector's head, 0 (out) to 1 (in): the stretched liquid shows Michel-Levy colours (PLAN 31p-1)
  analyserAngle: number;      // the analyser's turn against the polariser, degrees: 90 crossed (dark field), 0 parallel (white field, complementary colours)
  quarterWave: number;        // quarter-wave plates with the sheets, 0 (plane: dark pinwheel arms where the stretch lines up with a sheet) to 1 (circular: colour bands only)
  birefringence: number;      // how strongly the liquid's stretch retards the light, 0 to 1 (400 nm per unit of the solver's strain rate at 1)
  dishStress: number;         // the moulded dish's own frozen stress between the sheets, 0 (none) to 1 (1200 nm at half its radius, rings tightening toward the moulding gate; PLAN 31p-3)
  cellophaneLayers: number;   // sheets of cellophane laid on the plate (0..6 whole layers, each 400 nm; PLAN 31p-3b)
  cellophaneAngle: number;    // slow axis of the cellophane roll in degrees (0..180; 45 lights between crossed plane sheets)
  tank: number;               // a tank of water seen through its side instead of the dish: 0 off, else the dye's glow (PLAN 47n)
  tankFeed: number;           // the nozzle's speed, cm/s: how fast dye is fed in at the surface (47n)
  tankWeight: number;         // how much heavier the dye is than water, %: what gravity pulls it down with (47n)
  tankNozzle: number;         // where the nozzle sits across the tank, 0..1 (a held finger carries it too) (47n)
  tankDrain: number;          // the share of the fed water drained through the floor, 0..1; the rest raises the level and the dye pools (47n)
  tankHue: number;            // the dye's glow, degrees of hue (47n)
  faradayHz: number;          // Shaker: the dish on a speaker, its drive's frequency in Hz; 0 is no shaker (PLAN 48f)
  faraday: number;            // Shake: the dish's peak acceleration, g; past the liquid's threshold it stands up in Faraday waves (48f)
  faradayHz2: number;         // Second Tone: optional second drive frequency, Hz (0 off; with Shake + Second Shake makes quasi-crystals, 48f-5)
  faraday2: number;           // Second Shake: peak acceleration of the second tone, g (48f-5)
  faradayRock: number;        // Rock: the strobe slipped off the waves, Hz 0..2, so crests and troughs trade places (0 holds them still) (48f-6)
  faradayGain: number;        // Strength: the projector's throw past the dye, 1 real water to 8, so the same waves bend more light (48f)
  vortexRings: number;        // Vortex Rings (PLAN 56-1b): 1 runs two smoke rings head on over the plate in 3D (sim/vortexRingsLayer.ts), 0 none
  vortexEdge: number;         // Edge: the Reynolds number the rings meet at, 0 (about 300: viscosity wins, the spin falls) to 1 (100,000: stretching wins, the spin rises)
  vortexSpeed: number;        // Ring Speed: the rings' circulation, 0.5 to 2 (raises the Reynolds number too); the bass adds to the next ring's
  vortexAngle: number;        // Collision Angle: each ring tipped this many degrees, opposite ways, 0 to 20, so they meet off axis
  vortexLight: number;        // Spin Light: how bright a ring's light is, 0 to 2, times its core's spin to the power 0.4
  vortexHold: number;         // Hold: 1 holds the rings where they are and fires none on its own (0 runs)
  vortexHueA: number;         // the first ring's dye, degrees of hue
  vortexHueB: number;         // the second ring's dye, degrees of hue
  glossiness: number;         // the dye surface's relief as the optics see it: 0 the real slope, 1 four times it (lights nothing)
  postBlurRadius: number;     // final gooey blur radius multiplier

  // Macro Closeup — magnified camera that chases a single bead of liquid
  plateScale: PlateScale;     // 'regular' (macroZoom = z, 1..2) or 'macro' (macroZoom = 8z, 8..16) (PLAN 58-1)
  macroMode: boolean;         // enable the tracking macro camera + micro-detail pass
  macroZoom: number;          // engine magnification: 1..2 in Regular, 8..16 in Macro
  /** How far the plate's speed follows the music rather than the look (lib/tempoPace.ts): 0 the look as written, 1 the music alone. */
  tempoSync: number;
  macroChase: number;         // camera follow speed (0 = drifting, 1 = whip-fast)
  macroHold: number;          // seconds spent on one bead before cutting to the next (Auto camera only)
  /**
   * Who moves the closeup camera (lib/macroCamera.ts): 'hold' sits on the
   * aim, 'follow' locks onto the liquid under the aim and rides with it,
   * 'auto' picks its own subjects and cuts between them. Absent is hold.
   */
  macroCamera?: MacroCameraMode;
  /** Where the closeup camera is aimed, across and up the plate (0-1). */
  macroAimX?: number;
  macroAimY?: number;
  macroSync: number;          // how much the closeup camera takes its cues from the music: cuts on kicks; its punch with the bass, push with the energy and tremor from the treble move the frame, so they also need Frame Sway (lib/macroCamera.ts)
  macroCells: number;         // paint-cell / bubble structure amount
  macroCellScale: number;     // cell size (small = many tiny cells)
  macroLacing: number;        // dark lacing filaments along dye boundaries
  macroDepth: number;         // the closeup camera's depth of field (it was also a drawn dome shading, contact shadow and paper grain until PLAN 38u-2)
  /** The dye finer than the grid in the closeup: carried over the frame without diffusion and added as detail below a cell (PLAN 47a-1, gpu/fineDye.ts), 0–1; 0 is the grid magnified. */
  macroFine: number;
  macroRelief: number;        // depth up close: the camera focused past the liquid (a shadowgraph of its curvature), and each cell's wall bending the light from beneath out of the lens (PLAN 38h-2)

  // The room — the camera read back as a sensor rather than shown as a slide.
  // Every one of these defaults to nothing happening: a look saved before the
  // sensor existed is the same look after it.
  sceneDrive: number;         // how hard the room's motion stirs the liquid (0 = off)
  sceneHands: number;         // how strongly the people the sensor holds press and blow on the plate (0 = off)
  sceneImpact: number;        // master depth over every patch whose source is the room
  soundImpact: number;        // master depth over every patch whose source is the sound
  /** Master depth over every patch driven by an LFO or an envelope. */
  shapeImpact: number;
  /** Cycle length in bars (0.25..16), shape index (`LFO_SHAPES`) and restart trigger (`LFO_TRIGGERS`) per LFO. */
  lfo1Bars: number; lfo1Shape: number; lfo1Restart: number;
  lfo2Bars: number; lfo2Shape: number; lfo2Restart: number;
  lfo3Bars: number; lfo3Shape: number; lfo3Restart: number;
  lfo4Bars: number; lfo4Shape: number; lfo4Restart: number;
  /** Attack and decay in seconds, and trigger source index (`ENVELOPE_TRIGGERS`) per envelope. */
  env1Attack: number; env1Decay: number; env1On: number;
  env2Attack: number; env2Decay: number; env2On: number;
  sceneMappings: SceneMapping[]; // a scene feature on any setting, with its own depth
  sceneDeadzone: number;      // motion below this is the room breathing, not a person
  sceneSmooth: number;        // how much the flow field is smoothed in time
  scenePeople: boolean;       // run the presence and tracking pass (off is cheaper)
  sceneMirror: boolean;       // flip left for right, for a camera facing the room

  // Solver
  simResolution: SimResolution;
}

export const DEFAULT_SETTINGS: VisualizerSettings = {
  ...CUT_DEFAULTS,
  ...SLIT_DEFAULTS,
  sensitivity: 0.4,
  bassBoost: 1.0,
  autoCalibrate: true,      // on by default — a fixed level can't serve every room
  stock: 0,                 // off: a look asks for film, it is not the default
  stockType: 0,             // 16mm reversal
  stockGrain: 0.5,
  stockGrainSize: 2,
  stockWeave: 0.6,
  stockGate: 0.35,
  feedback: 0,              // off, and nothing of the loop is built
  feedbackZoom: 0.9,
  feedbackTurn: 8,
  feedbackShiftX: 0,
  feedbackShiftY: 0,
  feedbackDelay: 0.08,
  feedbackFocus: 1,
  feedbackPeaking: 0,
  feedbackContrast: 0,
  feedbackGain: 1.02,
  feedbackHue: 7,
  feedbackKey: 0.6,
  feedbackGlass: 0,
  feedbackGlassTurn: 0,
  ...VIDEO_SIGNAL_DEFAULTS,  // off (typesVideo.ts)
  /*
    Keep, until the boundary can be trusted. This was 'preset', and the owner
    found on 2026-10-24 that it does not catch where songs start and end: it
    fires only on 1.8 s of quiet after 20 s of song, or when song ID (asked
    every 12 to 35 s) names a different track, so a crossfade or a gapless set
    never changes the look and a quiet bridge can. A look that changes at the
    wrong moment is worse on a wall than one that never changes, so a new song
    keeps the look unless someone asks for more. `npm run music` holds this.
  */
  onNewSong: 'off',
  // Off: no song is titled until Settings > Logo & Titles or the phone's Title switch turns it on (PLAN 37x-10).
  inkTitle: false,
  inkTitleColor: '',
  inkTitleSize: 0.5,
  inkTitleY: 0.5,
  inkTitleSweep: 0.5,
  logoMelt: false,
  logoRevealBeats: 8,
  logoRevealKeep: false,
  showWarning: true,
  keepFull: false,
  beatPrediction: 0.7,
  beatLead: 80,
  inputDelay: 0,
  /*
    Slower than it was, on purpose.

    This was 0.025 and every built-in look was tuned around it, and the plate
    read as hurried on a wall: a liquid light show is a thing people watch for
    minutes, and the reference footage the detail measurements come from moves
    far slower than this plate did. Every preset came down by the same factor
    (0.6) so the relative feel each was tuned with survives, and the Speed
    control's travel is cubed now so the slow end has somewhere to go —
    `curveOf` in `lib/midi.ts`.

    This is the *timestep*, not the step rate: the solver still takes sixty
    steps a second whatever this says, so a slower plate costs exactly what a
    fast one does. Making slow cheap is its own piece of work (docs/roadmap.md,
    H2b), and it is the largest saving measured so far.
  */
  globalSpeed: 0.01632,       // a slow viscous crawl, visibly moving (retuned for 38u-6)
  particles: 0,             // off: every look predates them, and they cost a pass
  particleMix: 0.6,
  audioMappings: {
    velocity: 'bass',
    density: 'bass',
    color: 'treble',
    rotation: 'none',
  },
  platePressure: 0.4,       // glass plate squeeze — drives radial spreading
  /*
    A shallow pair of clock glasses: about 3 mm of liquid in the middle and
    1 mm at the rim, where it was flat 2 mm (the owner, 2026-12-22: "let's
    simulate sizes/depths a little more accurately to the real thing so we
    can have varying depths that are more realistic", and the pick "Curve
    every dish a little").

    Why a curve is the real thing. A light show's plate is two watch glasses,
    the top one floating convex side down in the bottom one. Two spherical
    caps of radius R_b (bottom) and R_t (top) leave a gap that grows with the
    square of the distance from the middle, h(r) = h0 + r²/2·(1/R_t − 1/R_b)
    (PLAN 42a), and the shop's glasses are never one radius: a top glass a
    little flatter than the bottom one leaves the liquid pooled in the middle
    and the two glasses nearly touching at the rim. `gapRest` already draws
    that r², so the shape needs no new code, only a real amount of it.

    Why 0.5. The gap moves GAP_REST·curve either side of the cover's mean,
    DISH_GAP_METRES (2 mm) at this default, so 0.5 is +1 mm in the middle and
    −1 mm at the rim, the mean kept so the poured volume is the same. On the
    eight-inch glass (DISH_METRES, 20 cm) that is 2 mm less gap over a 10 cm
    radius, so 1/R_b − 1/R_t = 2·2 mm / (100 mm)² = 4·10⁻⁴ per mm: a bottom
    glass of 40 cm radius under a top one of about 48 cm, the top the flatter.
    Two glasses sold as one size differ by that much; Clock Glass (0.6), Splodascope (0.45) and Saffron Lace (0.2)
    keep their own curves, and the Plate Shape dial still ramps past any
    real pair either way.

    What stood in the way before. This was flat for two reasons, and both are
    gone. A domed plate measured 10–20% more inward flow than a flat one,
    reported from the front as a drain in the centre; part of that was a
    plate filled flat and then sprung toward the dome (fixed: the gap is laid
    in its shape), and the dome's own pull on oil to the deep middle is real
    (`domeCurve`, `npm run domedrift`). And a held Press on a dome never came
    to rest (38w-19): the old plate's squeeze pushed a depth-weighted flow
    whose curl piled up, fixed in `squeezeVelBuf` (`npm run heldpress`).
    The sign, for the record: **above zero the middle is deep and the rim
    tight**, below zero the glasses touch in the middle (`npm run depth`).
  */
  plateCurve: 0.5,
  glassGrooves: 0,
  depthDrag: 0,
  layerDepth: 0,            // off: the pour film on deep water, as before (PLAN 47g)
  thinGap: 1,               // on in every look: the owner's pick (2026-10-03), see the note above
  gapThickness: 0.45,       // a light mineral oil: a push lasts about a tenth of a second
  liquidMl: 62.83185307179587,     // A·2 mm under the 0.1 m cover (lib/cover.ts COVER_FULL_ML): today's gap
  coverWeight: 157.07963267948966, // a 2 mm float glass, 5 kg/m² (COVER_GLASS_G)
  plateSpring: 0.35,        // a press takes about a second to lift
  phaseAmount: 0,           // off: every existing look is a plate with no ferrofluid on it
  phaseScale: 0.4,
  phaseSharp: 0.35,
  magnetX: 0.5,
  magnetY: 0.5,
  magnetHeight: 0.25,
  magnetStrength: 0,
  magnetWalk: 0,            // still: a look that places its magnet keeps it there
  magnetSize: 0.5,          // the hand's magnet as it always was (lib/magnetSize.ts)
  vorticityConfinement: 0,
  oilTension: 0,
  oilBodies: 0,             // off: one dye across oil and water, as every look had it
  filmHold: 0,              // off: drops merge the moment they touch, as every look had it
  oilThickness: Math.log10(50) / 3, // 50 mm²/s, the light mineral oil every oil look had (constants.ts OIL_THICKNESS, the same double)
  oilWeight: -0.05,         // the light mineral oil every oil look had: it floats up a standing plate
  surfactantFlow: 0,
  soapBreakdown: 0,         // off: all soap kept on the plate, as in a closed dish (PLAN 38c-3)
  alcoholBurst: 0,          // off: alcohol thins the liquid and pulls no tension, as every look had it (PLAN 42n-1)
  clearFilm: 0,             // no film: the owner judges the lace before any look lays one (judging.md)
  clearFilmDye: 0,          // undyed: the film as every look has it, byte for byte (npm run lace, 8)
  clearFilmDyeColor: '#ffd21a', // a warm yellow, the owner's lace still's
  solutalBuoyancy: 0,
  plateUpright: 0,
  tiltDirection: 180,
  plateTiltX: 0,            // level: the hand's tip of the flat plate (lib/handTilt.ts)
  plateTiltY: 0,
  slosh: 0,                 // the plate as it was: a tilt changes the level and the liquid does not slop (lib/slosh.ts)
  doubleDiffusion: 0,
  ferroLabyrinth: 0,
  mazeDetail: 0,            // the maze as it always was (MAZE_PERIOD)
  phaseDisplace: 0,         // the dye stays where it was, under the black, as it always did
  phIndicator: 0,
  bzReaction: 0,
  liesegang: 0,
  waterGlass: 0,            // the dish's water is water: no silicate, no garden (PLAN 48t)
  thicknessOptics: 1,         // Beer–Lambert colour depth follows the gap on every look (18l-8a)
  spectralOptics: 0,
  // The cover glass is still until a hand or a cord slides it (PLAN 38u-11, 2026-11-14): the looks
  // that slid it carry the slide as a cord now (lib/glassSlide.ts), so 0 here is a still plate.
  glassSmear: 0,
  glassSmearAngle: 0,
  rainDrip: 0.0,
  viscosity: 'thick',
  holdApart: 0,             // real: two dyes in one water mix (PLAN 18d-6)
  evaporationRate: 0.003,   // very slow evaporation — colors persist
  airVelocity: 0.0,
  vibrationFrequency: 0.0,
  dropHeight: 0,
  layerCount: 1,
  blendMode: 'screen',
  twoProjectors: 0,
  projLampA: 1,
  projLampB: 1,
  projShutterA: 0,
  projShutterB: 0,
  projCross: 0.5,
  projFocusA: 0,
  projFocusB: 0,
  projRack: 0,
  projDeck: 0,
  gooeyEffect: 0.45,        // organic blob merging
  rotationSpeed: 0.0,       // no rotation — flat plate simulation
  spinDrag: 0.25,           // a flicked plate halves its speed in about a second
  spinDirection: 0,         // opposed: what every look did before there was a choice
  spinWander: 0,            // a motor holds its speed until it is asked not to
  spinAudioDepth: 0,        // the nine looks that route a band keep exactly what they had
  spinImpulse: 0.5,
  spinAuto: 0,              // off: no look turns its dish by itself unless it asks to
  spinRpm: 6,               // a slow turntable: a turn every ten seconds when Auto Spin is on
  spinBeats: 16,            // four bars of four a turn: 7.5 rpm at 120 bpm
  centerGravity: 0.0,
  ledPlatform: false,
  ledMode: 'rainbow',
  ledColor: '#FF0000',
  ledSpeed: 0.05,
  // Still off, and now for a better reason than before.
  //
  // The pass had a real bug in it: the gate that keeps it from carving holes
  // was read per channel, so where one dye met another at the same thickness
  // it read zero on both channels and cancelled the flux. A colour boundary is
  // what the pass is for, and it was the one boundary it could not touch. That
  // is fixed — the gate reads the thickness now, and `npm run plate` measures
  // a two-cell colour boundary narrowing by a third over two hundred steps
  // where before it did not move at all.
  //
  // What did not follow is a reason to turn it on. Three arms on one preset at
  // one frame time — 0, a half, full — come out flat: on Fillmore, where the
  // beads and the dish make the frame's structure stable enough to compare,
  // 0 / 0.5 / 1.0 give edge fractions of 8.7, 8.3 and 8.5 percent and p99
  // gradients of 55.5, 54.8 and 55.0. On Classic the same three arms spread
  // from 1.9 to 10.2, but so do two runs of identical settings, so that is the
  // preset's own drift rather than the setting.
  //
  // So it stays where the first measurement put it. It is a slider and it is on
  // CC15; a plate that wants it can have it, and the pass will now do something
  // when it is asked to.
  sharpness: 0,
  // Smooth by default (PLAN 38u-8, 2026-11-14): a dye in solution has no grain, and the speckle is
  // invented noise, so it is the performer's to turn up on the dial, not every look's ground.
  granulation: 0,
  grainScale: 110,
  diffusionRate: 0.0002,    // moderate diffusion — blobs spread naturally
  buoyancy: 0.45,
  advection: 0.45,
  damping: 0.97,
  heatDecay: 0.98,
  dryTime: 0,               // off: clear carrier stays wet unless set (PLAN RM-F)
  heat: 0,                  // off: every look opens as today, byte for byte (PLAN 36e-2)
  cometSpeed: 0.0,
  cometAngle: 0.0,
  // Enough to be felt without the plate ever looking like it is pulsing to a
  // beat it invented: a busy few seconds every ten or so, and genuinely quiet
  // in between.
  surge: 0.55,
  pacing: 0,
  songFollow: 0,
  automateRate: 0.12,
  audioImpact: 0.6,
  turbulenceScale: 0.5,     // visible multi-scale ripples and filaments
  turbulenceDetail: 3,      // low octave for blob motion + two higher for detail
  dyeIndexBoost: 1,         // the dye's real index: the owner's call for every look (38u-10)
  boundaryContrast: 0.45,   // the optical path's contrast; no line between two dyes (18e-5)
  saturationBoost: 1.45,    // counteracts muddy blending at boundaries
  colourBody: 0,            // the dye's own tint; up, a solid body of colour
  benDay: 0,
  lampGround: 0,            // dye as light on black, as every look is drawn; the owner picks which looks go on the lamp
  dyeBudget: 0.85,
  edgeRelief: 0.4,
  crispEdges: 0,            // off: the oil's edge drawn as the solver's band, as every look had it
  projectorFocus: 0.5,
  lacing: 0,
  /*
    No trapped air unless the look asks for it (PLAN 33q-4, the owner's
    choice, 2026-11-27: "too many bubbles in the looks"). Air is trapped
    when a second glass is laid or pressed onto the liquid: the clock-glass
    sandwich of a 1960s wet show, where the top glass closes over the water
    and a press or a kick shuts pockets under it. An open dish, a gel, a
    film in a frame or a reaction has no glass to close over the air, so
    those looks carried 0.2 here by inheritance, not by choice. So the base
    every look is laid on (LOOK_BASE in lib/lookFade.ts) has none, and the
    four looks that are the sandwich ask for their own: Lava Pop, Oil &
    Water, Clock Glass and Splodascope. The dial still turns it on in any
    look, on the desk, the phone and MIDI. `npm run lookair` counts them.
  */
  bubbles: 0,
  bubbleMelt: 0,            // nature's rate: a pocket between the glasses stays (PLAN 38b)
  plateRock: 0.45,
  frameSway: 0,             // the frame holds still; the music moves the liquid (lib/plateRock.ts)
  layerScaleVariety: 0.5,
  hueJourney: 3,
  beatSqueeze: 0.0,
  kickGlass: false,           // the kick a fingertip on the rhythm sheet, as every look had it
  kickBloom: 1,               // the ring each kick has always thrown
  melodyWalk: 0,              // off: no note lays a drop, as every look had it
  beatAccent: 0,            // off: every kick pressed alike, as every look had it
  backgroundLoop: 0.5,
  kaleidoscope: 0,
  kaleidoSpin: 0.02,        // the rate that used to be baked into the shader
  kaleidoZoom: 0.72,        // and the pull-in that was baked in beside it
  dishVignette: 0,
  lightPlay: 0.6,
  lampMotion: 0.5,
  lampHotspot: 0.35,
  secondLamp: 0,
  iridescence: 0.25,
  renderStyle: 'show',
  paperA: '#1e5fb8',
  paperB: '#f4c04a',
  camera: 0,
  lensType: 0,              // Classic overhead / today's camera: bit-for-bit identical to before Lens Type existed (PLAN 31f-4)
  lensOwn: '',              // no own lens: the built-in Lens Type draws, as before 31f-5
  lensFNumber: 0,           // Nominal: uses the chosen Lens Type's own f-number (and Aperture in camera)
  lensDistortion: 1,        // 1x the lens's real distortion (no-op on Classic)
  lensDispersion: 1,        // 1x the glass's real Abbe dispersion (no-op on Classic)
  prismAngle: 0,            // prism attachment straight ahead (degrees, active on Prism lens)
  focus: 0.55,
  aperture: 0.5,
  bloom: 0.4,
  chromaticAberration: 0.3,
  refraction: 0.6,
  microDroplets: 0,
  thinFilm: 0,
  filmPhysics: 0,           // the rainbow: the film every look was made with
  lightModel: 0,            // Classic: the picture every look was made with
  soapFilm: 0,              // no film in the frame: every look but Soap Film
  soapFilmRate: 1,
  soapFilmAngle: 0,
  soapFilmTilt: 90,
  glow: 0,                  // the water is dark: every look but the ones that glow
  glowShear: 30,
  glowRecharge: 8,
  glitter: 0,               // no glitter, and with Side Light 0 the lens pass does not run: every look as it was
  satellites: 0,            // none: with Glitter and Side Light 0 too the lens pass does not run
  lensStop: 4,
  sideLight: 0,
  sideLightHue: 30,
  sideLightAngle: 160,
  rays: 0,                  // Off: the plate shader draws every projector, as before 52-13d
  raysLamp: 0,              // bright field: dark field drops the dye's colour (lib/rays.ts, RAY_LAMP_DEFAULT)
  darkField: 0,
  meniscus: 0,
  foamOptics: 0,
  waxGlow: 0,
  foamBorder: 0.5,
  backDepth: 0,
  rheinberg: 0,
  rheinbergInner: 330,
  rheinbergOuter: 205,
  polariser: 0,             // no sheets in the beam: every look as it was, to the bit (the shader's branch)
  analyserAngle: 90,        // crossed, the classic: dark until the liquid moves
  quarterWave: 1,           // circular: the bands with no black lines through them (the owner dislikes thick black outlines)
  birefringence: 0.3,       // a Turbulence-0.35 stir in broad first- and second-order bands on the Mac (lib/polar.ts)
  dishStress: 0,            // the dish retards nothing: the sheets show the liquid alone, as before (the shader's branch; lib/polarDish.ts)
  cellophaneLayers: 0,      // no cellophane on the plate: today's look holds to the byte (PLAN 31p-3b)
  cellophaneAngle: 45,      // 45 degrees: bright first-order colour as soon as a sheet goes in, even with plane sheets crossed
  tank: 0,                  // the dish from above: every look but the tank's
  tankFeed: 1.5,
  tankWeight: 0.5,
  tankNozzle: 0.5,
  tankDrain: 1,
  tankHue: 205,
  faradayHz: 0,             // no shaker under the dish: every look until a performer turns it on
  faraday: 0,
  faradayHz2: 0,            // single-frequency drive by default
  faraday2: 0,
  faradayRock: 0,           // the strobe locked to the crest: the pattern stands
  faradayGain: 1,           // real water's light
  vortexRings: 0,           // no rings: every look but Vortex Rings
  vortexEdge: 0.88,         // Re about 50,000: the cores spin up about three times before they touch
  vortexSpeed: 1,
  vortexAngle: 0,
  vortexLight: 1,
  vortexHold: 0,
  vortexHueA: 325,          // pink and cyan, as the preview the owner approved (12-05)
  vortexHueB: 190,
  lumia: 0,
  chemistry: 0,
  chemistryPattern: 0,
  chemistryWidth: 0.5,
  turingPrint: 0,
  turingInk: 0,
  turingDrift: 0,
  gelWheel: 0,
  gelSpeed: 0.5,
  moireAmount: 0,
  moireSheetA: 'spokes',
  moireSheetB: 'spokes',
  moireAngle: 4,
  moireSpin: 0,
  moireSlide: 0,
  moireRatio: 1,
  moireDensity: 48,
  moireGap: 3,
  moireCurl: 0.3,
  moireFlip: true,
  filmMix: 0.7,
  filmKey: 0.18,
  // A film is a slide until it is asked to be a force: a look saved before
  // this existed shows the same picture and moves the same way.
  filmDrive: 0,
  filmImpact: 0,
  // The frame as it always landed: cover-fit, centred (PLAN 14ag).
  filmZoom: 1,
  filmX: 0,
  filmY: 0,
  // The video is not on the LED ring until someone puts it there (PLAN 14ag-9).
  filmRing: 0,
  lampWarmth: 0,
  transmission: 1,            // the dye's real depth (Beer–Lambert): thin washes pale, thick pools deep; at 0.5 until the dyes stopped being perfect filters (lib/dye.ts)
  dimmer: 1,
  // 100% by default so every existing desk keeps its look until turned down.
  deskBrightness: 1,
  fingering: 0,
  // A few. The plate is oil on water and the reference for the whole look is a
  // dish of it, which is hundreds of small dark-rimmed droplets — but this sat
  // at zero, so thirty of the thirty-two presets had none and the only hard
  // edges on those plates were the ones the dye happened to make. Low enough
  // that a preset which wants a clean wash still reads as one; Fillmore asks
  // for 0.8 when it wants a field of them.
  beads: 0.18,
  beadDrops: 0,             // rings: the look every preset was made with
  dishSpread: 0,
  cells: 0,
  markMix: 1,
  markX: 0.5,
  markY: 0.12,              // low, where a logo goes, and out of the plate's busy middle
  markScale: 0.22,
  // The mixer at the values that change nothing: the order the shader always
  // drew in, every level full and every grade skipped.
  mixOrder: 'led gel lumia front back film mark',
  ledLevel: 1,
  frontLevel: 1,
  backLevel: 1,
  ledBright: 1, ledContrast: 1, ledSat: 1, ledHue: 0,
  frontBright: 1, frontContrast: 1, frontSat: 1, frontHue: 0,
  backBright: 1, backContrast: 1, backSat: 1, backHue: 0,
  filmBright: 1, filmContrast: 1, filmSat: 1, filmHue: 0,
  markBright: 1, markContrast: 1, markSat: 1, markHue: 0,
  gelBright: 1, gelContrast: 1, gelSat: 1, gelHue: 0,
  lumiaBright: 1, lumiaContrast: 1, lumiaSat: 1, lumiaHue: 0,
  ledBlend: 'own', gelBlend: 'own', lumiaBlend: 'own',
  backBlend: 'own', filmBlend: 'own', markBlend: 'own',
  ledFade: 2, gelFade: 2, lumiaFade: 2, frontFade: 2, backFade: 2, filmFade: 2, markFade: 2,
  exposure: 0,
  glossiness: 0.0,          // flat, evenly-lit matte dye — no glass-sphere highlights
  postBlurRadius: 0.35,     // much lower than legacy blur — keeps fine structure
  plateScale: 'regular',    // default keeps today's whole-plate look (Regular at 1×)
  macroMode: false,         // off by default — the plate-wide light show is the base look
  // 1 is the whole plate, and the zoom is what takes you in: the camera picks
  // a bead somewhere past 1 and the closeup's own exposure, depth of field and
  // surface arrive over the travel rather than at a threshold. This shipped at
  // 4 with the slider inert unless `macroMode` was on, which made a control on
  // the desk — where there is no such switch — do nothing at all.
  macroZoom: 1.0,
  tempoSync: 0.5,            // halfway: the look keeps its character, the music sets the pace
  macroChase: 0.4,          // a steady follow with a short whip on each new bead
  macroHold: 5.0,
  macroCamera: 'hold',       // the camera goes where it is aimed, and nowhere else
  macroAimX: 0.5,
  macroAimY: 0.5,
  macroSync: 0.5,
  macroCells: 0,           // opt-in since 33g: the default closeup is the liquid, not packed cells
  macroCellScale: 0.5,
  macroLacing: 0,
  macroDepth: 0.5,
  macroRelief: 0.7,
  macroFine: 1,              // the owner asked for the closeup's fine detail (2026-11-13); 0 is the closeup before it
  sceneDrive: 0,            // the room does nothing to the plate until it is asked to
  sceneHands: 0,
  sceneImpact: 0.5,         // the depth room patches are read at once any are added
  // Sound starts at full, unlike the room's half and the film's nothing. Those
  // two are held back to protect looks that were saved before they existed; no
  // look has ever carried a sound patch, so there is nothing to protect — and a
  // source whose master starts at zero makes a patch you just made look broken.
  soundImpact: 1,
  shapeImpact: 1,
  lfo1Bars: 8, lfo1Shape: 0, lfo1Restart: 0,
  lfo2Bars: 2, lfo2Shape: 0, lfo2Restart: 0,
  lfo3Bars: 1, lfo3Shape: 1, lfo3Restart: 0,
  lfo4Bars: 0.25, lfo4Shape: 3, lfo4Restart: 0,
  env1Attack: 0.012, env1Decay: 0.28, env1On: 0,
  env2Attack: 0.09, env2Decay: 1.6, env2On: 0,
  sceneMappings: [],
  sceneDeadzone: 0.25,      // a lit room's own noise sits well under this
  sceneSmooth: 0.35,
  scenePeople: true,
  sceneMirror: true,        // a camera on the desk faces the room
  simResolution: 'auto',    // GPU at 384-512² where float render targets exist, else the CPU solver
  stageMode: 0,
};
