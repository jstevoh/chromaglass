/**
 * Areas of the dish: the few places a look's hands work, each with its own
 * liquid, its own dye and its own part of the music.
 *
 * Why this exists. The owner, of Velvet Underground, Lumia and Cell Bloom and
 * of the looks in general: underwhelming, with one area of interest, where a show
 * wants several in different parts of the canvas. Read off the code, every
 * look was built to have one:
 *
 *   - Every look's music works from the middle of the dish. The kick's ring
 *     of dye, the burst on the velocity route, the pulse on the density route
 *     and Beat Squeeze's press were all centred on the plate's middle, and the
 *     mid's orbiting stream circled it.
 *   - 29 of the 41 looks set Center Gravity, the concave dish that slides
 *     heavy dye toward the middle, and the dish turns about the middle.
 *   - Nothing made one part of the plate different from another for long. A
 *     look's liquids (soap, glycerine, silicone) were laid as fifteen spots
 *     anywhere and topped up wherever the automation's drops happened to land,
 *     so each was spread thin over the whole glass; the drops' colour was a
 *     fresh pick from the look's dyes each time.
 *
 * So a plate settled into one wash with one busy middle. Velvet Underground was
 * the plainest case: four pools 33 cells wide laid nearly on top of each other,
 * bass routed to both the burst and the pulse at the middle, Center Gravity 0.35.
 *
 * What a projectionist does instead is work a few places on one dish: a thick
 * pool in one corner that holds its colour, a well of soap they keep touching
 * on the beat, a spot they flick drops into. The places look different because
 * different liquids are in them, and those liquids already behave as
 * themselves in the solver (lib/liquidPhase.ts): glycerine's body thickens the
 * film so its pool moves slowly and keeps its edge, soap breaks the surface
 * tension so what rides the surface is carried off it and holes open, syrup is
 * heavy and drags where it settles, silicone makes cells. Nothing here paints
 * a region: an area is only where the look pours a liquid and its dye, and
 * where its share of the music lands. What then happens in it is the plate's
 * physics.
 *
 * An area lives in the dish's frame (grid fractions), as everything laid in
 * the dish does: it turns with the glass, and so does the hand that tends it.
 * At these looks' motor speeds a turn takes minutes.
 *
 * A look with no areas listed plays exactly as before: every caller falls back
 * to the middle and to the anywhere-at-all it always used, and draws its dice
 * in the same order.
 */
import { lookOrigin, namedOpening, registerSavedPresetOrigin } from './lookOrigin';
import type { Rng } from './rng';
import { MOIRE_LOOKS } from '../presetsMoire';
import { STACK_BASE } from '../presetsStacked';
import { KIND_BASE } from '../presetsKinds';
import { CUT_LOOKS, LOGO_STENCIL_LOOK } from '../presetsCut';
import { VIDEO_BASE } from '../presetsVideo';

/** Which of the music's hands land in an area. `any` takes whatever no area claims. */
export type AreaBand = 'bass' | 'mid' | 'treble' | 'any';

export interface PlateArea {
  /** Where its middle is, as fractions of the plate (0..1, the dish's frame). */
  x: number;
  y: number;
  /** Its radius as a fraction of the plate's width. */
  r: number;
  /** The liquid poured and topped up there (a DEFAULT_LIQUID_TYPES id). */
  liquid: string;
  /**
   * Its dye: an index into the look's dyes (its contract), not a palette
   * entry, so a palette lock still decides the colour and a hue journey or the
   * sequencer's steps turn every area's dye on together (areaDye). Each area
   * of a look has a different one.
   */
  dye: number;
  /**
   * Its colour family (PLAN 25h): indices into the look's dyes, the area's own
   * bottles, which its pours, its laid pool and the music's colour there are
   * drawn from. The first is `dye`. Absent, the family is `dye` and the dye
   * after it, which is what an area poured before families existed (its pool's
   * second colour and the Color route's cycle both took `dye + 1`), so a look
   * that gives none lays and plays exactly as before. One look's families do
   * not share a dye (`npm run plate`), so one look holds two or three palettes.
   */
  dyes?: readonly number[];
  /** The part of the music that works here. */
  band: AreaBand;
  /** How much dye the look lays there, against a full pool at 1 (default). */
  fill?: number;
}

/**
 * The looks built on areas, by built-in id (as the dye's seed is; saved
 * looks remember the built-in they came from via `registerSavedPresetOrigin`
 * so `plateAreas` falls back to that id, PLAN 25h-5).
 * `npm run plate` checks each entry: a look that exists, liquids that exist,
 * a dye inside its set, inside the dish, and areas apart from each other.
 */
export const PRESET_AREAS: Record<string, PlateArea[]> = {
  /*
    Velvet Underground: three pools apart on deep violet, each its own liquid.
    Top left, a thick glycerine pool of magenta that the mid's stream circles
    and folds round its edge. Right, a well of soap and raspberry where the
    bass lands: each kick drops soap into it and pushes, and the soap carries
    the dye off its surface into a ring. Low in the middle, syrup and
    ultramarine settled under the others, glittering with the treble.
  */
  /*
    Each pool has a family of its own now (PLAN 25h): the glycerine magenta
    and lavender, the soap raspberry and coral, the syrup ultramarine and
    purple. Before, each pool's second colour was the next pool's first, so
    all three pools drew on one palette of three.
  */
  'velvet-underground': [
    { x: 0.26, y: 0.34, r: 0.15, liquid: 'glycerine', dye: 1, dyes: [1, 3], band: 'mid' },
    { x: 0.73, y: 0.42, r: 0.14, liquid: 'soap', dye: 2, dyes: [2, 4], band: 'bass' },
    { x: 0.47, y: 0.73, r: 0.14, liquid: 'syrup', dye: 0, dyes: [0, 5], band: 'treble' },
  ],
  /*
    Jellyfish Bloom (25b-6): its four bells, which its seed lays (OWN_SEED_AREAS)
    and used to scatter at random across the top half, now sit here, each with
    a part of the music. The two side bells take the mids; the lowest, in the
    middle, takes the bass, so Beat Squeeze's press and the kick's ring land on
    it and it contracts and sends out a pulse; the top one takes the hats, which
    ruffle its fringe. Each bell keeps the colour it was laid in (the look's
    dyes in order); the pulsing bell's family adds the teal its pulse carries
    out, and the top bell's the icy blue of its fringe. Milk, the look's bottle that carries something (water
    carries no property): a bell is a translucent body in the teal water.
  */
  'jellyfish-bloom': [
    { x: 0.2, y: 0.31, r: 0.085, liquid: 'milk', dye: 0, dyes: [0], band: 'mid' },
    { x: 0.4, y: 0.42, r: 0.085, liquid: 'milk', dye: 1, dyes: [1, 4], band: 'bass' },
    { x: 0.6, y: 0.22, r: 0.085, liquid: 'milk', dye: 2, dyes: [2, 5], band: 'treble' },
    { x: 0.8, y: 0.31, r: 0.085, liquid: 'milk', dye: 3, dyes: [3], band: 'mid' },
  ],
  /*
    Bass Drop (25b-3): every kick fell in the middle (Beat Squeeze 0.8 and
    Center Gravity 0.4 on one point). Three soap wells now, all on the bass,
    so successive kicks take them in turn (areaForBand) and a four-on-the-
    floor leaves three bruises that bleed into each other: crimson, the blues,
    magenta on ice.
  */
  'bass-drop': [
    { x: 0.3, y: 0.36, r: 0.13, liquid: 'soap', dye: 0, dyes: [0, 1], band: 'bass' },
    { x: 0.7, y: 0.36, r: 0.13, liquid: 'soap', dye: 3, dyes: [3, 4], band: 'bass' },
    { x: 0.5, y: 0.7, r: 0.13, liquid: 'soap', dye: 2, dyes: [2, 5], band: 'bass' },
  ],
  /*
    Cell Bloom: a closeup look, so its areas are where its camera is. It
    followed one pool (follow mode locks onto the liquid nearest its aim and
    rides it, never cutting away), and at its 3.5x zoom its Paint Cells were
    never drawn at all: at Cell Size 0.32 a cell is too small on screen to
    resolve (plate.ts, resolved: the coarse cells start at 3.9x and are
    whole at 7.8x), measured in the lab as a plain magenta frame. Now three
    small pools sit round the middle of the plate inside one closeup frame,
    the camera holds on the middle, and the dish's turn carries the pools
    round under it: silicone and magenta-to-amber (where the bass lands),
    oil and lavender (the mids), silicone and ultramarine (the treble).
  */
  'cell-bloom': [
    { x: 0.5, y: 0.425, r: 0.05, liquid: 'silicone', dye: 0, dyes: [0, 3], band: 'bass' },
    { x: 0.565, y: 0.5375, r: 0.05, liquid: 'oil', dye: 1, dyes: [1], band: 'mid' },
    { x: 0.435, y: 0.5375, r: 0.05, liquid: 'silicone', dye: 2, dyes: [2], band: 'treble' },
  ],
  /*
    Embers (62-2): what stands over the fires (lib/fireLamp.ts, FLAMES). A
    broad fold of amber syrup over the hearth, a smaller crimson one over the
    second fire, and two oils apart from them, whose bodies hold no ink at all
    and are the brightest things in the dish. The fires walk and the pools do
    not, so each is lit, then dark, then lit again from another side.
  */
  'embers': [
    { x: 0.4, y: 0.5, r: 0.1, liquid: 'syrup', dye: 0, dyes: [0, 1], band: 'bass', fill: 0.4 },
    { x: 0.66, y: 0.43, r: 0.075, liquid: 'syrup', dye: 2, dyes: [2, 3], band: 'mid', fill: 0.35 },
    { x: 0.57, y: 0.62, r: 0.055, liquid: 'oil', dye: 4, dyes: [4], band: 'treble', fill: 0.3 },
  ],
  /*
    Edge Light (62-4): three oils of three sizes, apart from one another, each
    a closed rim with black in it and black round it.
  */
  'edge-light': [
    { x: 0.41, y: 0.45, r: 0.085, liquid: 'oil', dye: 0, dyes: [0], band: 'bass', fill: 0.12 },
    { x: 0.64, y: 0.41, r: 0.055, liquid: 'oil', dye: 1, dyes: [1], band: 'mid', fill: 0.12 },
    { x: 0.57, y: 0.61, r: 0.065, liquid: 'oil', dye: 2, dyes: [2, 3], band: 'treble', fill: 0.12 },
  ],
  /*
    Poster, 1969 (PLAN 25b-4, 28i-3b): three hard-edged poster shapes apart on
    the glass, so the bass and snare work separate shapes rather than one
    middle stain. Left, a milk shape on the bass whose bottle the lead's note
    picks (PLAN 25i): orange, ultramarine or purple, so the kick pours and
    the melody colours; right, an ultramarine-and-purple ink shape on the
    mids; low in the middle, an amber milk shape on the treble.
  */
  'poster-1969': [
    { x: 0.28, y: 0.36, r: 0.14, liquid: 'milk', dye: 0, dyes: [0, 3, 4], band: 'bass' },
    { x: 0.72, y: 0.38, r: 0.14, liquid: 'ink', dye: 3, dyes: [3, 4], band: 'mid' },
    { x: 0.48, y: 0.72, r: 0.13, liquid: 'milk', dye: 2, dyes: [2], band: 'treble' },
  ],
  /*
    Milk Marbling (PLAN 25b-5, 28i-3b): its own seed lays the pale milk ground
    and four food-colouring spots (OWN_SEED_AREAS). Three of those spots take
    the music's hands here: top left, a soap spot (yellow and amber) that the
    kick touches to send colour running; top right, a milk spot (blue and
    magenta) that the snare's paddle combs; low middle, ultramarine and teal.
  */
  'milk-marble': [
    { x: 0.37, y: 0.37, r: 0.09, liquid: 'soap', dye: 0, dyes: [0, 1], band: 'bass' },
    { x: 0.63, y: 0.37, r: 0.09, liquid: 'milk', dye: 2, dyes: [2, 3], band: 'mid' },
    { x: 0.50, y: 0.63, r: 0.09, liquid: 'milk', dye: 4, dyes: [4, 5], band: 'treble' },
  ],
  /*
    Red Cabbage (PLAN 25i-2, 28i-3b): an acid well on the left where the snare
    drops acid (blooming pink in the indicator) and a base well on the right
    where the kick drops base (turning green); where the two fronts meet across
    the middle they cancel back to violet.
  */
  'red-cabbage': [
    { x: 0.31, y: 0.44, r: 0.14, liquid: 'acid', dye: 0, dyes: [0], band: 'mid' },
    { x: 0.69, y: 0.56, r: 0.14, liquid: 'base', dye: 1, dyes: [1], band: 'bass' },
  ],
  /*
    Chemical Clock (PLAN 25i): three places in the gel the kick touches,
    one each kick in turn (areaForBand), as a projectionist touches a dish
    of the reaction with a wire. The kick's own beat dose there is a drop of
    the activator (the bottle, bottles.ts): the gel fires and a ring runs
    out from it. A touch inside a ring still passing is in gel that has not
    recovered and fires nothing (the Oregonator's refractory tail), so the
    places pace themselves no faster than the gel can. Its own seed lays the
    plate (OWN_SEED_AREAS): the areas are only where the music touches it.
  */
  'chemical-clock': [
    { x: 0.3, y: 0.34, r: 0.12, liquid: 'activator', dye: 0, dyes: [0], band: 'bass' },
    { x: 0.7, y: 0.38, r: 0.12, liquid: 'activator', dye: 1, dyes: [1], band: 'bass' },
    { x: 0.5, y: 0.7, r: 0.12, liquid: 'activator', dye: 2, dyes: [2], band: 'bass' },
  ],
  /*
    Night Rings (62-5): two places in the gel, one for the kick and one for the
    snare, a quarter of the plate apart and within 0.28 of the middle on both
    axes so both rings are seen starting in the frame.
  */
  'night-rings': [
    { x: 0.34, y: 0.40, r: 0.12, liquid: 'activator', dye: 0, dyes: [0], band: 'bass' },
    { x: 0.66, y: 0.58, r: 0.12, liquid: 'activator', dye: 1, dyes: [1], band: 'mid' },
  ],
  /*
    Tide Pool: the two drums' places. The kick
    presses the pool behind, lower left; the snare presses the one in front,
    upper right, 0.7 of the dish's radius away, so the two drums are told
    apart by where they land as well as by depth. Its own lay puts a body of
    each plate's largest size under each (lib/tideLay.ts, OWN_SEED_AREAS), so
    a drum always has a shape to press and never bare paper. The liquid is
    oil because the bodies are: the lay has poured it already, so nothing
    more is dosed here (engine/lay.ts), which would thin a wash to a hole.
  */
  'tide-pool': [
    { x: 0.335, y: 0.585, r: 0.16, liquid: 'oil', dye: 0, dyes: [0, 5], band: 'bass' },
    { x: 0.655, y: 0.415, r: 0.13, liquid: 'oil', dye: 2, dyes: [2, 3], band: 'mid' },
  ],
  /*
    Saffron Lace (after the owner's lace still, 2026-11-07): the colour under
    a yellow film, laid as pools on the lamp's white rather than as a ground,
    because yellow over a lavender ground filters to amber (presets.ts says
    the arithmetic). Right, a wide wash of lavender laid thin (fill), so the
    film over it stays yellow and its holes show lilac; it pours glycerine,
    whose body holds the wash in its place, and the mids land there. Left, cobalt with icy-blue drops, where the bass
    lands and soap is poured: each kick there opens holes in the film over
    it. Low in the middle, coral, where the treble drops oil, which joins the
    film and thickens it, so the lace there tears again from fresh. The
    fills were read off the lab (scratch renders, 2026-11-07): at a full pool
    the lavender drew violet-blue, the cobalt navy and the coral red, each
    under a film that darkened them further.
  */
  // Galaxy (presetsSpiral.ts, PLAN 59-60): the core, and one place out on an arm. Both glycerine: soap tears the film and oil thickens it.
  /*
    Windblown: its strokes are its own seed's (OWN_SEED_AREAS, sim/paintLay.ts),
    and these are where the music's hands reach the open paint between the
    rooted clumps (sim/tufts.ts): the blue sweep, the peach one and the grass.
  */
  'windblown': [
    { x: 0.47, y: 0.40, r: 0.08, liquid: 'glycerine', dye: 1, dyes: [1, 0], band: 'mid', fill: 0.2 },
    { x: 0.58, y: 0.56, r: 0.08, liquid: 'glycerine', dye: 2, dyes: [2], band: 'treble', fill: 0.2 },
    { x: 0.38, y: 0.60, r: 0.07, liquid: 'glycerine', dye: 3, dyes: [3, 6], band: 'bass', fill: 0.2 },
  ],
  'spiral-galaxy': [
    { x: 0.5, y: 0.5, r: 0.08, liquid: 'glycerine', dye: 1, dyes: [1, 4], band: 'bass', fill: 0.3 },
    { x: 0.5, y: 0.73, r: 0.06, liquid: 'glycerine', dye: 3, dyes: [3], band: 'mid', fill: 0.12 },
  ],
  'saffron-lace': [
    { x: 0.71, y: 0.48, r: 0.16, liquid: 'glycerine', dye: 0, dyes: [0], band: 'mid', fill: 0.2 },
    { x: 0.28, y: 0.44, r: 0.09, liquid: 'soap', dye: 1, dyes: [1, 3], band: 'bass', fill: 0.28 },
    { x: 0.46, y: 0.6, r: 0.07, liquid: 'oil', dye: 2, dyes: [2], band: 'treble', fill: 0.3 },
  ],
};

// A look of the moiré pack has its house look's areas, as it has its dyes
// and its dish (presetPlate.ts, PLAN 45a): its cords are the house look's.
for (const m of MOIRE_LOOKS) if (PRESET_AREAS[m.from]) PRESET_AREAS[m.id] = PRESET_AREAS[m.from];
// So has one with gels or card on the glass, or filmed through a slit (presetsCut.ts, PLAN 59-20).
for (const m of [...CUT_LOOKS, LOGO_STENCIL_LOOK]) if (PRESET_AREAS[m.from]) PRESET_AREAS[m.id] = PRESET_AREAS[m.from];
// A stacked look's front plate is its front look's (presetsStacked.ts), and a video look's or a kind look's is its house look's.
for (const [id, front] of [...STACK_BASE, ...VIDEO_BASE, ...KIND_BASE]) if (PRESET_AREAS[front]) PRESET_AREAS[id] = PRESET_AREAS[front];
/*
  Lace Mandala (PLAN 59-47): Saffron Lace's dish laid for a mirror. The owner in round five
  (2026-12-24): "kinda boring and not reactive to the music", and it lost to Iron Mandala,
  which "reacts to the music better". Every hand the music has on the house look acts in its
  soap pool, left of the dish's middle, and an eight-way mirror shows one slice of the dish, a
  sixteenth of a turn wide, opening on the right over the lavender wash: the rig, at a turn in
  167 s, brings the slice round to the soap pool about 75 s in. For the first minute the music
  pressed a place the mirror was not looking at. Iron Mandala answers because Ferro Paint's
  magnet and press are at the dish's middle, which every slice holds at every turn.

  So the pool the music presses sits on the mirror's axis, and is wide (0.15 against the soap's
  0.09) so the palm's push reaches the first ring. It is area 1, the index every hand of the
  house look acts in, and it is the lavender wash with the bass on it; the soap goes out to the
  left with the mids and the coral below the middle. The soap was tried at the middle first, and
  the owner liked that film, but there it lay partly under the wash, and pools may not overlap
  (`npm run plate`). Moved clear, five ways, the mirror opened on the soap standing alone: a flat
  brown disc for eight seconds, whatever dye it was given. The wash at the middle opens on an
  eight-petal flower instead.

  Filmed in the Mac app to the round's steady song (2026-12-25, 33 hits): the picture is carried
  2.15x as far after a hit as before it, against 1.12x (`npm run beatlock`), 69% of it a slide,
  and reelreader's read of the picture on the sound's hits goes from faint (0.04% of the light)
  to strong (0.54%). The middle still goes to a soft brown patch by 18 s (59-47b). Not taken: a
  palm at the middle with the dish left as it was read 2.11x and went soft there after 14 s;
  soap dropped there on the kick, or Kick Bloom back at 0.3, grew a dark green blob.

  Until `plateAreas(presetId, laidFor)` checked `laidFor` before `presetId` (PLAN 59-47b),
  `FluidSimulation.layLook` called `plateAreas('saffron-lace', 'lace-mandala')` and laid Saffron
  Lace's dyes while `engine/lay.ts` poured the liquids and `engine/acts.ts` pressed the bass on
  Lace Mandala's areas, so the mirror's wedge swept off the right-hand lavender wash by ~16 s
  into empty yellow water with pale lines.
*/
PRESET_AREAS['lace-mandala'] = [
  { x: 0.79, y: 0.52, r: 0.10, liquid: 'soap', dye: 1, dyes: [1, 3], band: 'mid', fill: 0.28 },
  { x: 0.5, y: 0.5, r: 0.12, liquid: 'glycerine', dye: 0, dyes: [0], band: 'bass', fill: 0.2 },
  { x: 0.62, y: 0.78, r: 0.08, liquid: 'oil', dye: 2, dyes: [2], band: 'treble', fill: 0.3 },
];

/**
 * Looks whose areas take the music and the area cords but whose plate is laid
 * by the look's own seed, which puts its shapes in those places (Jellyfish
 * Bloom's bells, Milk Marbling's pale milk dish and food-colouring spots),
 * rather than as pools (layAreas).
 */
export const OWN_SEED_AREAS: ReadonlySet<string> = new Set(['jellyfish-bloom', 'milk-marble', 'chemical-clock', 'night-rings', 'tide-pool', 'windblown']);

// The registry of the built-in each saved look came from is lib/lookOrigin.ts (PLAN 59-53).
export { registerSavedPresetOrigin };

/*
  Areas a look was given by hand (PLAN 59-54): the places a person building a
  look put on the dish, each with its liquid, its dyes and its part of the
  music (`lookAreas` in the look's settings, lib/lookBuild.ts). Kept by id as
  the origins are (lib/lookOrigin.ts), because the lay and the music ask by id.
  An empty list is a look that was told to have none, which is not the same as
  a look that says nothing and so takes its origin's.
*/
const BUILT_AREAS = new Map<string, PlateArea[]>();

/** Record the areas a look was given by hand (an empty list: none at all), or clear them with null. */
export function registerBuiltAreas(presetId: string | null | undefined, areas: PlateArea[] | null | undefined): void {
  if (!presetId) return;
  if (areas) BUILT_AREAS.set(presetId, areas);
  else BUILT_AREAS.delete(presetId);
}

/**
 * The areas of a look, or null for a look built the old way.
 *
 * Asked with one id (the engine, for where the music lands and where liquids
 * are topped up; the sheet, for the patch bay's picker): the areas the look
 * was given by hand, else those of the opening picture it names, else its own
 * or its origin's.
 *
 * Asked by the lay with two (`presetId` the look whose picture is being laid,
 * `laidFor` the look it is laid for): the hand-made areas are laid as pools
 * only when the look names no opening picture. A look that names one opens on
 * that picture as written (using that named look's own areas before its base
 * picture's), and its hand-made areas are then only where its music works.
 * When it names none, a look with areas of its own (or its origin's) lays
 * those before the base picture's, so a derived look whose dish was re-laid
 * for a mirror (Lace Mandala over Saffron Lace, PLAN 59-47, 59-47b) does not
 * lay its house look's dyes under its own liquids and press.
 * Laid for nobody (`''`), the answer is the picture's own areas as written:
 * Jellyfish Bloom's seed puts its four bells there by number, and a copy with
 * its areas taken away or made over still opens on four bells.
 */
export const plateAreas = (presetId: string | null | undefined, laidFor?: string | null): PlateArea[] | null => {
  if (!presetId) return null;
  const look = laidFor ?? presetId;
  const named = namedOpening(look);
  const built = BUILT_AREAS.get(look);
  if (built && !(laidFor && named)) return built.length ? built : null;
  if (!laidFor && named) return PRESET_AREAS[named]?.length ? PRESET_AREAS[named] : null;
  if (laidFor) {
    // A look laid with an opening picture named by hand (or its own origin)
    // lays that look's areas before the base picture's (e.g. lace-mandala over saffron-lace).
    const owner = named ?? lookOrigin(laidFor);
    if (PRESET_AREAS[owner]?.length) return PRESET_AREAS[owner];
  }
  if (PRESET_AREAS[presetId]?.length) return PRESET_AREAS[presetId];
  const origin = lookOrigin(presetId);
  return origin && PRESET_AREAS[origin]?.length ? PRESET_AREAS[origin] : null;
};

/**
 * The angle a look's dish is set down at, radians: `drawn` (the plate's dice,
 * a new one each night with the show's seed), or square for a look with areas.
 *
 * A look's areas are places on the glass and are laid in the plate's own
 * frame, so the turned picture turns them with it, and the look's words
 * (Red Cabbage's acid well on the left and its base well on the right,
 * Poster's shape on the left) were true only on a night the dice came up
 * near nought. Filmed on the owner's Mac, 2026-10-31, Red Cabbage's pink
 * stood on the right and its green on the left: the chemistry was right
 * and the dish was upside down. A projectionist sets a dish with places
 * the way the plan has them, so a look with areas is set square; every
 * other look keeps the dice's angle (still drawn, so nothing after it in
 * the stream moves).
 */
export const layAngle = (presetId: string, drawn: number): number => (plateAreas(presetId) ? 0 : drawn);

/**
 * The areas a band works in: those that claim it, else those that claim
 * `any`, else all of them. A look need not give every band a place; the
 * band then shares the look's general places rather than going to the middle.
 */
export function areasForBand(areas: readonly PlateArea[], band: Exclude<AreaBand, 'any'>): PlateArea[] {
  const own = areas.filter(a => a.band === band);
  if (own.length) return own;
  const any = areas.filter(a => a.band === 'any');
  return any.length ? any : [...areas];
}

/**
 * The one area a band's next event lands in. With several, successive events
 * take them in turn (`n` is the band's own count), so kicks move between a
 * look's wells rather than all striking the same one, without drawing dice.
 */
export function areaForBand(areas: readonly PlateArea[], band: Exclude<AreaBand, 'any'>, n: number): PlateArea {
  const list = areasForBand(areas, band);
  return list[((Math.floor(n) % list.length) + list.length) % list.length];
}

/**
 * An area's dye as a palette index. `dyes` is the set it is read from: the
 * look's own dyes, or a palette lock's when one is on (the lock wins outright,
 * as everywhere). `lead` is how far a hue journey or the sequencer has
 * stepped: every area's dye turns on by it together, so the areas keep
 * different colours while the journey walks them.
 *
 * Not the working harmony the rest of the automation draws from. A hue
 * journey (on by default) works from one dye fewer than the look has, so an
 * area read through it wraps onto another's: Velvet Underground's soap well
 * and syrup pool came out the same colour on every step (the check-skeptic,
 * working the window through by hand).
 */
export function areaDye(a: PlateArea, dyes: readonly number[], lead = 0, k = 0): number {
  const n = dyes.length;
  if (n === 0) return 0;
  const fam = areaFamily(a);
  const i = Math.floor(fam[((Math.floor(k) % fam.length) + fam.length) % fam.length] + lead);
  return dyes[((i % n) + n) % n];
}

/** An area's colour family, as indices into the look's dyes (`dyes`, else `dye` and the next). */
export function areaFamily(a: PlateArea): readonly number[] {
  return a.dyes && a.dyes.length > 0 ? a.dyes : [a.dye, a.dye + 1];
}

/** An area's middle in grid cells. */
export const areaCentre = (a: PlateArea, size: number): { x: number; y: number } => ({ x: a.x * size, y: a.y * size });

/**
 * A point inside an area, in grid cells: uniform over its disc (√ of the draw,
 * so the rim gets its share), kept off the plate's edge. Two draws.
 */
export function pointInArea(a: PlateArea, size: number, rng: Pick<Rng, 'float'>, spread = 1): { x: number; y: number } {
  const ang = rng.float() * Math.PI * 2;
  const d = Math.sqrt(rng.float()) * a.r * spread * size;
  const x = Math.max(2, Math.min(size - 3, a.x * size + Math.cos(ang) * d));
  const y = Math.max(2, Math.min(size - 3, a.y * size + Math.sin(ang) * d));
  return { x, y };
}

/**
 * Which area the automation's next drop goes to: each with the weight of its
 * area (r²), so a big pool is tended more often than a small well. One draw.
 */
export function pickArea(areas: readonly PlateArea[], rng: Pick<Rng, 'float'>): PlateArea {
  let total = 0;
  for (const a of areas) total += a.r * a.r;
  let t = rng.float() * total;
  for (const a of areas) { t -= a.r * a.r; if (t <= 0) return a; }
  return areas[areas.length - 1];
}
