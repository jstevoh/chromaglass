import { withMusicRoute } from './musicCords.ts';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import { MOIRE_LOOKS } from '../presetsMoire';
import { DROPPER_COLORS } from '../constants';
import { DIFFUSION_CEILING } from './deskPins';
import { stream } from './rng';
import { GLASS_TRAVEL, withGlassSlide } from './glassSlide';
import { macroZoomForScale, plateScaleOf } from './plateScale.ts';

/**
 * The backdrop's two colours, which have to be two.
 *
 * Rolled independently they came up the same colour once in every seventeen
 * photo looks — `#FF0000`/`#FF0000`, `#0000FF`/`#0000FF` — and in photo mode
 * the backdrop is `mix(paperA, paperB, g)` across the whole frame, so an
 * identical pair is a flat saturated field with no gradient in it at all.
 * With the dye thin on top, that is the reported "the entire plate goes to a
 * single colour", and the yellow screen that filled the view: 1.6% of every
 * roll — often enough to hit inside a set, rare enough that twelve rolls of
 * `npm run evolve` missed it.
 *
 * Every hand-authored look pairs two colours that differ — blue into pale
 * blue, teal into orange, amber into red-orange — because the pair *is* the
 * gradient. So the second is drawn only from the colours far enough from the
 * first to read as one.
 */
const PAPER_GAP = 90;

const rgbOf = (hex: string): [number, number, number] =>
  [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

export const paperPair = (rand: () => number): { paperA: string; paperB: string } => {
  const paperA = DROPPER_COLORS[Math.floor(rand() * DROPPER_COLORS.length)];
  const [ar, ag, ab] = rgbOf(paperA);
  const far = DROPPER_COLORS.filter((hex) => {
    const [r, g, b] = rgbOf(hex);
    return Math.hypot(r - ar, g - ag, b - ab) >= PAPER_GAP;
  });
  // The palette is wide enough that this never empties; a palette edited down
  // to near-neighbours should give a dull backdrop rather than throw.
  const pool = far.length ? far : DROPPER_COLORS;
  return { paperA, paperB: pool[Math.floor(rand() * pool.length)] };
};

/*
  Now and then, a pair of the moiré pack's sheets (PLAN 45a-14).

  The owner, 2026-11-11, after Randomise stopped keeping the sheets of the look
  before it: "for the sheets - now and then is fine". So a roll lays a pair
  one time in sixteen, the same share the pack has in the look pickers
  (lib/lookPick.ts: the pack weighs two looks against thirty-one), and only on
  a copy that has the pack: the caller asks tierGates, this lib does not.

  The pair is never rolled sheet by sheet. Each is the whole stage of one of
  the pack's looks, its two designs, their pitch, turn, spin, slide, gap and
  curl, which were set by hand so the fringes read at the plate's scale: two
  designs and a density picked independently would land on a pitch that beats
  into a grey wash or into fringes wider than the dish. A key that look leaves
  out goes to its default rather than to whatever the plate had.

  And the lamp is the one the sheets are seen by. A sheet is a filter on the
  lamp's light (plateTransmit): over a look that paints its dye as light on
  black the bare glass is black and the fringes vanish, so every pack look
  sets Lamp Ground 1, and a sheet over a dark LED ring draws near black (the
  trap 45a found under Cell Bloom's violet ring), so the ring goes off, as it
  is in Classic, the look most of the pack is laid over.

  Both draws are taken on every roll, owned or not, so having the pack does
  not change any other setting a seeded roll lands on.
*/
export const LUCKY_SHEETS_CHANCE = 1 / 16;
const SHEET_KEYS = ['moireAmount', 'moireSheetA', 'moireSheetB', 'moireAngle', 'moireSpin', 'moireSlide',
  'moireRatio', 'moireDensity', 'moireGap', 'moireCurl', 'moireFlip'] as const;

const sheetsRoll = (rand: () => number, owned: boolean): Partial<VisualizerSettings> => {
  const roll = rand(), which = rand();
  if (!owned || roll >= LUCKY_SHEETS_CHANCE || !MOIRE_LOOKS.length) return {};
  const stage = MOIRE_LOOKS[Math.floor(which * MOIRE_LOOKS.length)].settings;
  const out: Partial<VisualizerSettings> = { lampGround: 1, ledPlatform: false };
  for (const k of SHEET_KEYS) Object.assign(out, { [k]: stage[k] ?? DEFAULT_SETTINGS[k] });
  return out;
};

/**
 * One roll of the dice: a complete look, made up on the spot.
 *
 * "Randomise the look", and what `onNewSong: 'random'` reaches for. It lived
 * inside `App.tsx` as an object literal in a click handler, which is the
 * reason it is here now: **nothing could check it.** Two of its eighty-odd
 * ranges had drifted out of step with the looks it replaces, and neither
 * showed up as a failure anywhere — they showed up as somebody watching the
 * plate and saying the random looks had stopped working.
 *
 * The drift is the predictable kind. A roll is a third list of what a setting
 * may be, beside the presets and the desk's own ranges, and it is the one
 * nobody edits when a range changes. Tuning every preset's speed to 0.6 of
 * what it was left this reaching half as far again as the fastest thing it
 * could replace; putting a ceiling on dye diffusion left this rolling ten
 * times over it, which washes the dye into an even film and reads as the dye
 * being gone.
 *
 * `npm run panel` now holds a thousand rolls against the desk's declared
 * range for every setting either of them names.
 *
 * `rand` is injected so that check can be deterministic; everything else
 * takes the show's `show.lucky` stream (lib/rng.ts). Seeded, though it is a
 * button a person presses, because what it rolls goes straight onto the
 * plate: with `?seed=` the same presses give the same looks, which is what
 * lets a session that found something good be played again. It is not a
 * `plate.` stream, so laying a look does not restart it — restarting would
 * hand anyone who presses Lucky after each new look the same roll every time.
 */
export function luckyLook(
  current: VisualizerSettings,
  ledColors: string[],
  rand: () => number = stream('show.lucky').float,
  // Whether this copy has the moiré pack (canUseMoirePack): a roll may lay its sheets.
  moirePack = false,
): VisualizerSettings {
  const blendModes: ('screen' | 'lighter' | 'exclusion' | 'multiply' | 'overlay')[] = ['screen', 'lighter', 'exclusion', 'multiply', 'overlay'];
  const ledModes: ('single' | 'rainbow' | 'ocean' | 'fire' | 'cyberpunk')[] = ['single', 'rainbow', 'ocean', 'fire', 'cyberpunk'];
  const audioFeatures: ('none' | 'volume' | 'bass' | 'mid' | 'treble' | 'energy' | 'timbre' | 'complexity')[] = ['none', 'volume', 'bass', 'mid', 'treble', 'energy', 'timbre', 'complexity'];
  const randomFeature = () => audioFeatures[Math.floor(rand() * audioFeatures.length)];

  const look: VisualizerSettings = {
    /*
      Everything this roll does not have an opinion about, kept.

      It used to hand `setSettings` a bare object literal, and a literal that
      names 85 of the 118 settings leaves the other 33 `undefined`. Nothing
      caught it: they are all read as `settings.x ?? default` somewhere
      downstream, so instead of a crash they quietly went to their defaults —
      which for beads, cells, lacing, granulation, sharpness, dish spread and
      fingering means **off**. A roll randomised the whole plate and stripped
      out its texture in the same movement, and the only symptom was that
      random looks felt bare.

      `onNewSong` went with them, so the first random look was also the last
      one: reset to undefined, it reads as 'off', and the thing that asks for
      a new look on a new song had switched itself off.
    */
    ...current,
    // The comic print is the Roy look's and its own control's, and a roll
    // is a new look: rolled from Roy it would still be printed.
    benDay: 0,
    // Starch in the dish is Turing Print's (PLAN 26d): kept, a roll that turns
    // Chemistry on would print the rolled look's whole plate black and white.
    turingPrint: 0,
    // The print's ink goes with it (PLAN 26d-3): left at a hue, the next look
    // that turns the print on would inherit a colour nobody chose for it.
    turingInk: 0,
    // And its drift (PLAN 26d-6) goes with it for the same reason: it is the print's.
    turingDrift: 0,
    /*
      The moiré pack's sheets (PLAN 45a) come off, as the comic print does.

      A roll keeps everything it does not name, and it named nothing of the
      sheets', so once a moiré look had been on the plate (opened on, shuffled
      to on the phone, brought by a new song) every Randomise after it was a
      new liquid seen through the same two sheets. The owner's report of
      2026-11-11, "the randomize button picks the moiré patterns way too
      frequently", is that: not a roll choosing them, a roll never taking them
      away. The sheets are a look's choice, made by hand for that look's lamp
      (the pack's looks set Lamp Ground 1, because a sheet over a dark LED
      ring draws black), and a rolled lamp and LED ring under them is the trap
      45a found. Taking the ink off leaves the designs and the turn where they
      were, so a hand that turns the Moiré Sheets fader up gets the same pair
      back. And a copy without the pack can never keep sheets this way. A
      copy with it gets a pair now and then, laid with their lamp (sheetsRoll).
    */
    moireAmount: 0,
    // And no gels, card or slit-scan camera (PLAN 59-20): a roll is of the liquid, and any of them left over it would hide what was rolled.
    cutGels: 0,
    slitScan: 0,
    // Video feedback (PLAN 59-19) comes off for the same reason: its key is set
    // to one look's brightness, and over a rolled plate it is all or nothing.
    feedback: 0,
    // And the old video machines (PLAN 59-19b), which are a look and not a seasoning.
    tape: 0, glitch: 0, colorizer: 0, raster: 0,
    // Lamp Ground (PLAN 18b) is kept: a roll is a variation on the look on
    // the plate, and which ground it is seen on is that look's choice.
    // Clear Film (PLAN §20b) is kept as the lamp is: it is liquid on the
    // dish, and a roll that drew it off would fill the lace back in.
    // The projector lamp's heat (PLAN 36e-2) is played by hand with a hold on the glass, not rolled.
    heat: 0,
    dryTime: 0,
    sensitivity: rand() * 0.8 + 0.2,
    /*
      1 to 2, not 0.5 to 2. No preset sets this — it is an ear setting, so
      the desk's own range is the authority, and the desk starts at 1. A roll
      below that put the plate on a value no fader could reach or get back
      to: pin bass boost after such a roll and the first touch jumps.
      Found by the check below, not by anyone looking.
    */
    bassBoost: 1 + rand(),
    autoCalibrate: current.autoCalibrate,
    /*
      The looks run between 0.0072 and 0.27, and thirty of the thirty-two
      sit below 0.037; the median is 0.018. This range used to be
      0.012–0.06 — a median of 0.036, twice a typical look's — which was
      merely generous until every preset was scaled to 0.6 of its old
      speed, and then it was a roll that reliably came out faster than
      anything it could replace.

      The looks have been scaled twice now — 0.6, and 0.7 again when they
      still opened too fast — and this range has followed both times.
      `npm run panel` holds it to the looks' own median rather than to a
      remembered number, so it cannot drift again without saying so.
    */
    globalSpeed: 0.005 + rand() * 0.0202,
    audioMappings: { velocity: randomFeature(), density: randomFeature(), color: randomFeature(), rotation: randomFeature() },
    // The glass rests and a roll that slides it does so on its cord (PLAN 38u-11, lib/glassSlide.ts):
    // the same draw as the dial it used to set, so the stream after it rolls what it always did.
    platePressure: rand(), glassSmear: 0, sceneMappings: withGlassSlide(current.sceneMappings, rand() / GLASS_TRAVEL), rainDrip: rand(),
    // Hold Apart stays at its real 0 on a roll (PLAN 18d-6: two dyes in one water mix; the dial is a hand's). The draw that
    // rolled Polarity is still taken, and Blob Surface Tension's below, so the stream after each rolls what it always did.
    viscosity: rand() > 0.5 ? 'thick' : 'thin', holdApart: rand() * 0,
    evaporationRate: rand() * 0.05,
    airVelocity: rand() * 0.5, vibrationFrequency: rand(),
    layerCount: rand() > 0.5 ? 2 : 1,
    blendMode: blendModes[Math.floor(rand() * blendModes.length)],
    gooeyEffect: rand(),
    /*
      Rotation, kept near the range the looks actually use.

      This rolled to 0.1, which is eight times the highest of the
      thirty-two shipped looks (0.012) and about thirty times the median. The
      dice are meant to explore, but a plate turning eight times faster than
      anything anybody tuned is the other half of the spinning square that has
      now been reported three times — the first half being a zoom that should
      have been held and was not. Twice the looks' top leaves room to surprise
      without leaving the vocabulary.

      Since PLAN 22j the dial's bottom tenth no longer stirs the middle, it
      only turns the dish (at a thousandth of a radian a second at most), and
      the looks were moved up the dial to keep their turn: most now sit
      between 0.02 and 0.2, a turn every few hours to one every three minutes. The
      dice keep to that, not to the three fast music looks above it.
    */
    rotationSpeed: rand() * 0.2,
    centerGravity: rand(),
    ledPlatform: rand() > 0.5,
    ledMode: ledModes[Math.floor(rand() * ledModes.length)],
    ledColor: ledColors[Math.floor(rand() * ledColors.length)],
    ledSpeed: rand() * 0.5,
    
    /*
      A tenth of what it was, which is the ceiling every look is now under.
      Dye diffusion costs a full solver pass whatever rate it is given, and
      above the ceiling it takes more structure out of the plate than it
      puts in — at 0.002 it washes the dye into an even film, which reads
      as the dye having gone. One roll in four takes none at all, which is
      both sharper and a whole pass cheaper.
    */
    diffusionRate: rand() < 0.25 ? 0 : rand() * DIFFUSION_CEILING,
    buoyancy: rand(), advection: rand() * 0.8 + 0.2,
    damping: rand() * 0.1 + 0.9, heatDecay: rand() * 0.1 + 0.9,
    automateRate: rand() * 0.2,
    audioImpact: current.audioImpact,
    turbulenceScale: rand() * 0.7,
    turbulenceDetail: 1 + Math.floor(rand() * 4),
    boundaryContrast: rand() * 0 + rand() * 0.7,   // the first draw was Blob Surface Tension's (PLAN 18d-6, above)
    saturationBoost: 1.0 + rand() * 0.8,
    dyeBudget: 0.4 + rand() * 0.6,
    edgeRelief: rand() * 0.8,
    // Air one roll in five, and a few bubbles when it comes, not the plate
    // full: a roll is not a look made for air (PLAN 33q-4). It was four in
    // five at 0.2 to 1. Halved again on 2026-12-26 ("fewer and quieter", sim/lookAir.ts).
    bubbles: rand() < 0.8 ? 0 : 0.05 + rand() * 0.1,
    plateRock: rand() * 0.9,
    layerScaleVariety: rand(),
    macroSync: rand(),
    hueJourney: rand() < 0.7 ? 1 + Math.round(rand() * 8) * 0.5 : 0,
    beatSqueeze: rand(),
    backgroundLoop: rand(),
    kaleidoscope: rand() < 0.2 ? [2, 4, 6][Math.floor(rand() * 3)] : 0,
    /*
      A dish edge, not a blackout.

      This rolled 0.4 to 1.0 in three rolls out of ten, and at the top of that
      range the vignette closes the dish to a pinhole: measured over forty
      random looks, six came out dark or covered, and `dishVignette` separated
      those six from the rest by five standard deviations — 0.905 against 0.052
      — with nothing else within one and a half. One roll in seven was a dark
      screen, which is a bad thing to press in front of a room.

      No hand-authored look uses this at all: every preset leaves it at zero,
      and the one that names it sets 0.0. So the range it was rolling was one
      nobody had ever chosen. It is the same fault as the backdrop's two
      colours being rolled independently — a randomiser reaching outside what
      any real look does — and it gets the same answer: keep it inside the
      range that reads as the round edge of a projected dish.
    */
    dishVignette: rand() < 0.3 ? 0.15 + rand() * 0.3 : 0,
    lightPlay: 0.3 + rand() * 0.7,
    lampMotion: rand(),
    lampHotspot: rand() * 0.7,
    secondLamp: rand() < 0.35 ? 0.4 + rand() * 0.6 : 0,
    iridescence: rand() * 0.6,
    renderStyle: rand() < 0.25 ? 'photo' : 'show',
    ...paperPair(rand),
    camera: rand() < 0.4 ? 0.5 + rand() * 0.5 : 0,
    focus: rand(),
    aperture: rand() * 0.8,
    bloom: rand() * 0.7,
    chromaticAberration: rand() * 0.6,
    refraction: 0.3 + rand() * 0.7,
    microDroplets: rand() < 0.4 ? rand() : 0,
    thinFilm: rand() < 0.4 ? rand() : 0,
    // The other projectors come out one roll in five, one at a time
    lumia: rand() < 0.2 ? 0.4 + rand() * 0.6 : 0,
    // Its metal at its own pace: a roll starts from the settings in hand, and a dial left at 0 would deal a lumia that stands still. Not rolled, so every later draw of a seed is the one it was.
    lumiaSpeed: 1,
    chemistry: rand() < 0.15 ? 0.5 + rand() * 0.5 : 0,
    gelWheel: rand() < 0.2 ? 0.4 + rand() * 0.6 : 0,
    gelSpeed: 0.2 + rand() * 1.5,
    lampWarmth: rand() < 0.3 ? rand() * 0.8 : 0,
    exposure: rand() < 0.25 ? rand() * 0.8 : 0,
    filmMix: current.filmMix,
    filmKey: current.filmKey,
    filmZoom: current.filmZoom,
    filmX: current.filmX,
    filmY: current.filmY,
    filmRing: current.filmRing,
    glossiness: rand() < 0.8 ? 0 : rand() * 0.4,
    postBlurRadius: rand() * 0.7,
    // Stay inside the current scale (PLAN 58-1): Lucky never crosses between
    // Regular (1..2×) and Macro (8..16×).
    ...(() => {
      const plateScale = plateScaleOf(current);
      const z = plateScale === 'macro'
        ? 1 + rand() * 0.5
        : (rand() < 0.25 ? 1.2 + rand() * 0.8 : 1);
      const macroZoom = macroZoomForScale(plateScale, z);
      return { plateScale, macroZoom, macroMode: macroZoom > 1.05 };
    })(),
    macroChase: 0.35 + rand() * 0.65,
    macroHold: 2.5 + rand() * 7,
    macroCells: 0,
    macroCellScale: 0.25 + rand() * 0.7,
    macroLacing: 0,
    macroDepth: 0.25 + rand() * 0.6,
    macroRelief: 0.4 + rand() * 0.6,
    simResolution: current.simResolution,
    ...sheetsRoll(rand, moirePack),
  };
  /*
    The roll's wiring, on the music's cords (PLAN 38v-1): the routes it rolls
    are what the look's pulse, press and bottle cords read, as they were what
    the music's old hands read. Without this a roll kept the last look's
    cords and its rolled routes moved nothing.
  */
  let maps = look.sceneMappings;
  for (const r of ['density', 'velocity', 'color', 'rotation'] as const) maps = withMusicRoute({ ...look, sceneMappings: maps }, r, look.audioMappings[r], null);
  return { ...look, sceneMappings: maps };
}
