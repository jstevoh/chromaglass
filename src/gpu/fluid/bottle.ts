/**
 * A plate stood on edge is a bottle: its oil's tension is laid as the open
 * plate's is, whole, and its rim is glass (PLAN 59-37b, and 27f-9s, which
 * asked for the first half).
 *
 * What was reported (the owner, rating round four, 2026-12-23): "Lava lamp
 * honestly needs a big improvement. It's pretty terrible". Filmed in the
 * Mac app the next day (512², twenty seconds), the wax's edges were toothed
 * like a cog all the way round and crumbs of it lay about the plate; in the
 * lab at that grid it hung in sheets with holes in them.
 *
 * What was measured, in the lab on the lamp's own settings and its own lay
 * (scripts/lavaround.mjs's readings: Σc for the oil kept, and roundness,
 * 4πA/P² of each body weighted by its area; a scratch tool swapped one
 * source line at a time, on the MacBook Pro and, small, on software
 * Vulkan):
 *
 * The teeth were the clip. A sealed plate took its oil's force at the
 * cells, cut at SEALED_CELLS a step (constants.ts): the explicit force
 * overshoots an edge's short waves, and the clip is what bounded them, at
 * its own height. Half the clip nearly smoothed the edge and stretched the
 * blobs (256², roundness 0.631 → 0.522 on the small lay, 0.364 → 0.311 on
 * the look's), a quarter broke them up (0.429, 0.245), and a larger clip
 * made larger teeth. And the clip is in cells a step, so on 512² the same
 * blob in the same second was held to half the force 256² gave it: 0.434
 * and 0.244 there, the sheets. No number for the clip is right on two
 * grids.
 *
 * So a bottle's pull goes where the open thin gap's has gone since PLAN
 * 38e-2b: through the solve's faces, balanced against the pressure and
 * unclipped, on the semi-implicit step (wgsl/fluid/capFace.ts). Three
 * things had to come with it, each found by the run that failed without it.
 *
 * 1. The rim is glass (BOTTLE_RIM). seal.ts laid the weight inside a wall,
 *    but the gap's own solve kept the open rim, p = 0 past the circle. The
 *    clipped force never pressed hard enough to matter; the whole one is a
 *    pressure of σκ inside every body, and the solve let it drive liquid
 *    out through the rim beside the wax and in again elsewhere. The lip
 *    (carry.ts) holds the oil at the rim, so the wax was drawn into the
 *    rim's cells and packed there to seven times a cell's fill, where the
 *    runaway guard (oil.ts) destroyed it: 11% of the lamp's wax in eight
 *    seconds (128², Σc past 0.47 of the plate 209 → 550). With the rim's
 *    faces at a thousandth of their mobility the lamp kept Σc to 0.000% of
 *    what was laid over 120 s at 256², on both lays. At three thousandths
 *    and at three ten-thousandths it read the same (roundness 0.758 and
 *    0.724 beside 0.734, no wax on the wall); at three hundredths the small
 *    lay ended 21.5% short; and with the faces shut altogether the run
 *    failed, wax stuck to the wall and Σc far short (not traced). The wall
 *    under the old clipped force is worse than either alone (128², 6% lost
 *    in eight seconds, packed to 6.3), so the wall comes only with the
 *    faces.
 *
 * 2. The spread is the step's own (capFaces in passes.ts). The face scheme
 *    calms an edge's short waves by spreading the pull along it, as wide as
 *    S = MσΔt in cells³ needs (capSpreadFor), and on the open plate takes
 *    sixty's width at every rate so two drops join at one pace (capPaceOf,
 *    53-3k-1; measured there to hold with twice the room). A bottle has not
 *    that room. At thirty steps a second and S 293 the wax at sixty's width
 *    was breaking up within two seconds (128² driven to that S: 87% lost by
 *    four, the fastest face 33 cells a step) and at its own width was whole
 *    for twenty (0.000%, 6 cells a step); on 256² at thirty, roundness
 *    0.659 and 0.669 → 0.734 and 0.702, with fewer frayed ends. Why the
 *    bottle differs from the open plate is not traced; its wax carries
 *    SEALED_TENSION, four times the open plate's, and its weight moves it
 *    all the while.
 *
 * 3. A step carries so much tension and no more (BOTTLE_S_MOST,
 *    bottleMost). S goes as N³ and as the step's seconds, and past a point
 *    the edge breaks into cogs, then dust, whatever the spread. On 512²,
 *    the lamp's own lay, the tension scaled to set S (120 s each; 60 s at S
 *    293 and sixty): at sixty steps a second S 37, 73 and 146 kept Σc
 *    within 0.001%, whole, the edge smooth or a fine ripple, and 293 kept
 *    it too; at thirty, 37 and 73 held, 146 held with cog teeth at times,
 *    293 lost 83 to 88% and 585 was dust in ten seconds. On 256² at
 *    thirty, 73 held and 165 lost 60 to 64%. So at sixty a step carries
 *    150, half what was seen to hold there, and at a longer step less by
 *    its length: 75 at thirty, where 146 was the edge of it. Past that the
 *    pull is scaled down to what the step carries, the whole pull (the
 *    cells' and the faces' are one number), so the wax goes softer where
 *    the grid is finer than the step can follow, not to dust. In the lab
 *    the lamp's own S at sixty is 37 on 256² and 293 on 512²: at 512² its
 *    wax is drawn at half its tension, at 256² at all of it. Why the limit
 *    falls with the step's length and not only with S is not traced (PLAN
 *    59-37e); a guess is that the edge moves further in a longer step and
 *    the pull's history (capFace's step) is read at the cell it was laid
 *    in.
 *
 * Why not every sealed plate. A plate is sealed from any tilt at all
 * (fluid.ts), and the house looks that tip theirs (Gravity 0.05 to 0.4)
 * were made and approved on the clipped force with the rim open under the
 * gap. A bottle is the plate stood up, BOTTLE_UPRIGHT of the dial and over;
 * under it nothing here is read and the plate is main's to the bit.
 * Sweeping the dial across that line changes the oil's law in one step,
 * which a look that sits on either side never does.
 *
 * `npm run lavaround` holds the lamp to this, with a control for each of
 * the three; the lamp's cycle is `npm run lavacycle`.
 */

/** The Gravity dial (plateUpright) from which a sealed plate is a bottle: stood on edge, or within a tenth of it. */
export const BOTTLE_UPRIGHT = 0.9;

/**
 * What a bottle's rim faces keep of their mobility in the gap's solve
 * (hsPrep): a wall to the tension's pressure (the account above, 1).
 */
export const BOTTLE_RIM = 0.001;

/** The most MσΔt, in cells³, one step of a bottle's oil carries at BOTTLE_S_RATE steps a second (the account above, 3). */
export const BOTTLE_S_MOST = 150;

/** The step rate BOTTLE_S_MOST was measured at; a longer step carries less by its length (bottleMost). */
export const BOTTLE_S_RATE = 60;

/** Whether a sealed plate at this Gravity is a bottle (BOTTLE_UPRIGHT). */
export const bottleAt = (upright: number | undefined): boolean => (upright ?? 0) >= BOTTLE_UPRIGHT;

/**
 * The most MσΔt, in cells³, a bottle's step of this many seconds carries:
 * BOTTLE_S_MOST at sixty steps a second and faster, and at a longer step
 * that much less by the step's length (75 at thirty). A step with no
 * seconds given is sixty's.
 */
export function bottleMost(seconds: number | undefined): number {
  const dt = seconds !== undefined && seconds > 0 ? seconds : 1 / BOTTLE_S_RATE;
  return BOTTLE_S_MOST * Math.min(1, 1 / (BOTTLE_S_RATE * dt));
}
