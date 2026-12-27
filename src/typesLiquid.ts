import type { Made } from './lib/strangerFile.ts';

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
  /** Optional maker block (docs/link.md, PLAN 61e-2 / 61b-3); kept apart from the shelf `id`. */
  made?: Made;
}
