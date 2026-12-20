/**
 * Chemical gardens in the gap (PLAN 48t): a metal salt poured into water
 * glass grows a solid wall where the two meet, and the liquid then has to
 * flow round what it grew.
 *
 * What it is. Water glass is sodium silicate dissolved in water: clear,
 * a little syrupy, and alkaline. A solution of a metal salt (cobalt
 * chloride, copper sulphate, iron chloride, nickel sulphate) meeting it
 * precipitates the metal's silicate at once, as a gel membrane right at the
 * line where the two liquids touch. Dropped as a crystal into a jar it grows
 * the tubes and towers of a school chemistry set. Pushed into water glass
 * between two plates of glass it grows flat: a confined chemical garden
 * (Haudin, Cartwright, Brau and De Wit, PNAS 2014, "Spiral precipitation
 * patterns in confined chemical gardens"; Haudin, Cartwright and De Wit,
 * J. Phys. Chem. C 2015, the phase diagram of the patterns). What makes the
 * picture is that the precipitate is a solid: where it has grown the liquid
 * can no longer pass, so the salt still coming in has to find its way round
 * what it already built, and the wall grows wherever it finds silicate
 * next. A precipitate that only clogs the gap partly, and so raises the
 * drag there, is enough on its own to make the front finger (Nagatsu,
 * Ishii, Matsuda and De Wit, Phys. Rev. Lett. 2014, "Hydrodynamic fingering
 * instability induced by a precipitation reaction").
 *
 * What the solver carries (src/gpu/fluid/core.ts, `garden`). One field,
 * carried with the colour by the same conserving face carry as every poured
 * liquid, so its numbers are amounts a column holds (moles a litre times the
 * share of the column):
 *
 *   r  the torn membrane: precipitate a rupture broke (GARDEN_TEAR_PA),
 *      carried on with the salt and no longer a wall
 *   g  the metal ion
 *   b  the silicate
 *   a  the precipitate
 *
 * The precipitate is carried too, and that was measured, not assumed. The
 * first build kept it in a field of its own that nothing moved, since a
 * solid does not flow: and a salt held pouring into one place grew a filled
 * disc, perfectly round, because the wall it built could only thicken where
 * it stood. A fresh precipitate in a gap is a gel, not a rock, and the
 * liquid behind it pushes it on (Nagatsu's fingering is that: the gel the
 * front makes is carried and piles up where the flow slows). Carried, the
 * wall is shoved hardest where it is thinnest, the salt breaks through
 * there, and the same pour grows lobes that branch inward into an
 * eight-petalled flower in twelve seconds of show (`npm run garden`). The
 * four-hundredfold drag still holds it nearly still where it has sealed the
 * gap, so a grown garden stays where it grew.
 *
 * Once a step (`gardenReact` in src/gpu/wgsl/fluid/garden.ts, the same rule
 * as `gardenStep` below) the metal and the silicate a cell holds react one
 * for one into precipitate, at a rate that is effectively instant: a
 * precipitation like this one is over in milliseconds where the two meet,
 * far inside a step, and is limited by what meets, so the step takes
 * 1 − e^(−k Δt) of the lesser of the two. What is taken from each is
 * exactly what the precipitate gains, so metal plus precipitate and
 * silicate plus precipitate are each kept to the float until either crosses
 * the open rim.
 *
 * What the precipitate does. Three things, each from its own number, each given
 * to the solver and the plate through the species' own channels
 * (`gardenView`), so neither the thin solve nor the plate has a new read:
 *
 *  - the drag. A precipitate membrane is a gel whose permeability is
 *    nothing beside the gap's own h²/12 (a few times 10⁻⁷ m² at 2 mm): to
 *    the flow a sealed cell is a wall. Darcy's law in the column, then,
 *    with the column's drag raised by GARDEN_LN_DRAG in ln once it holds
 *    GARDEN_SEAL of precipitate (± its grain, GARDEN_GRAIN) and in proportion below that, added to
 *    the poured liquids' ln viscosity, which is what the thin solve's
 *    drag and its mobility already read (hsPrep): so the pressure carries
 *    the flow round what grew, as it carries it round a pool of glycerine.
 *    A thousand times the drag, not the solve's whole headroom (its ln
 *    is clamped at 9): GARDEN_LN_DRAG says why it was four hundred for a
 *    while, and what took it back.
 *  - the index. The membrane is a silica gel, about n 1.40 against water's
 *    1.333 where it fills the gap; a column it seals has its index raised
 *    by GARDEN_DN, on the species' index channel, so its walls bend the
 *    lamp's light at their edges as any step of index does (the derive
 *    pass, the traced caustics).
 *  - the scattering. The gel is turbid, not clear: GARDEN_SCATTER, a
 *    reduced scattering coefficient in 1/mm on milk's channel (PLAN 18j),
 *    half of whole milk's, so a sealed wall reads as a translucent film of
 *    its own over the colour the salt brought, not as white paint.
 *
 * The colour is the salt's own: the dye a metal salt is poured with stays
 * where its precipitate has stopped the flow, and a garden of several salts
 * is several colours, as a real one is (cobalt blue, copper teal, iron
 * rust, nickel green). The precipitate's own colour against its solution's
 * (cobalt chloride is pink, its silicate blue) is owed (PLAN 48t-3).
 *
 * The membrane's rupture (PLAN 48t-2, GARDEN_TEAR_PA below): a real one
 * breaks where the pressure behind it passes its strength, and the break,
 * healed at once by fresh precipitate, is what runs a front out into
 * Haudin's fingers, worms and spirals. The first build's walls only
 * thickened and were pushed, so its patterns were the drag's alone (lobes
 * and short fingers, Nagatsu's) and a garden stopped as a round flower.
 *
 * What is left out, and owed. The torn branches still run along the grid's
 * axes (PLAN 48t-6). And a single
 * stoichiometry for every metal (one silicate for one metal ion: CoSiO₃),
 * and no buoyancy of its own.
 */

/** The silicate a full column of the Water Glass bottle holds, mol/L: water glass diluted for a garden (Haudin 2014 used 0.5 to 6.25 M). */
export const SILICATE_MOLAR = 1.25;

/** The metal ion a full column of a Metal Salt bottle holds, mol/L (Haudin 2014 used 0.05 to 1 M cobalt chloride). */
export const METAL_MOLAR = 0.5;

/** How fast the meeting metal and silicate become precipitate, 1/s: a step takes 1 − e^(−k Δt) of the lesser (instant at the scale of a step). */
export const GARDEN_RATE = 10;

/** The precipitate a column holds once it is sealed, mol/L times the share: a tenth of the salt's own strength. */
export const GARDEN_SEAL = 0.05;

/*
  How much precipitate a column needs before it seals varies cell to cell,
  ± this share of GARDEN_SEAL, fixed per cell for the life of the plate (a
  hash of the cell, `gardenGrain`). A real membrane is a gel of grains and
  pores, never even, and the walls grow out of its weak places. Without it
  the lab's four gardens came out square: a thousandfold jump in drag across
  a square grid's faces favours the grid's own axes, the lattice anisotropy
  every grown pattern on a grid shows (DLA's diamonds), and four salts
  dropped at once grew four rounded squares with four-lobed hearts. With
  ±60% the same drops grow ragged stars whose walls branch inward, as Haudin's
  do. Fixed in place, so it never flickers: the same cell is as weak on
  every frame.
*/
export const GARDEN_GRAIN = 0.6;

/** The seal's grain at a cell, 1 ± GARDEN_GRAIN: the GPU's `gardenView` hashes the cell the same way, to the bit. */
export function gardenGrain(x: number, y: number): number {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return 1 + GARDEN_GRAIN * (((h & 0xffffff) / 16777216) * 2 - 1);
}

/*
  The narrowest dome a pour's salt is laid over, cells: narrower, it is laid
  this wide with a share of the column (gpu/fluid/inputs.ts layGarden, PLAN
  48t-5).

  Why two and not one. A dome is laid by the cells whose middles it covers,
  and a dome a cell wide covers one middle or four, as the pour falls on a
  cell's middle or its corner. One cell was the first try, and the salt a
  slow pour landed then hung on where in the cell it fell: in the lab (128²,
  0.1 mL/s, two seconds) 0.60 of what it poured at a corner, 0.27 at a
  middle, 0.38 and 0.40 between; and the look's pump falls on a middle. Two
  cells cover a ring of middles wherever the pour falls: 0.60 to 0.66 at
  0.1 mL/s, 0.56 to 0.59 at the pump's 0.25 (1.5 cells: 0.50 to 0.61). The
  rest of a pour is the flow's to carry: the column is laid in place, and
  the salt it pushes aside is the salt already there.
*/
export const GARDEN_DOME_CELLS = 2;

/*
  The membrane's strength, Pa: the pressure across a sealed column that
  tears it (PLAN 48t-2; gardenReact in src/gpu/wgsl/fluid/garden.ts).

  What a membrane does. The precipitate where the salt meets the silicate is
  a skin of gel, and the salt still coming in presses on it from inside.
  Where the skin holds, the salt has to go round; where the push passes
  what the skin can bear, it splits, the salt spurts through the split,
  and the moment that spurt touches silicate it grows a skin of its own.
  Break, spurt, heal, again and again at the place pushed hardest: that is
  how a real garden grows its long fingers, its worms and, where the break
  keeps moving round the front, its spirals (Haudin, Cartwright, Brau and
  De Wit, PNAS 2014). A wall that only thickens, as the first build's did,
  grows lobes and short fingers and then stops.

  The push is the one the flow itself measures. Between two glasses a
  liquid moves by Darcy's law, u = −(h²/12μ)∇p, so the pressure across a
  column of width Δx is 12μ·drag·|u|·Δx/h², the column's own drag times
  the speed the solve let through it: no new field, and the solve's own
  pressure, not a picture of where the wall should break.

  Where. Only on the front: a sealed column with silicate beside it, the
  skin between the salt and what it has not reached. A wall between two
  pockets of salt holds the same liquid on both sides and has nothing to
  burst into.

  The number. Nobody has measured a silicate membrane's bursting pressure
  in a gap; it was set by the pattern it grows, against what the pump
  pushes. In the lab (128², Chemical Garden's step, the look's pump at
  0.25 mL/s, nothing torn) the walls round a growing garden carry about
  40 Pa at their middle and up to 160 Pa where they are pushed hardest,
  falling as the garden widens (the same flow spread round a longer wall).
  At 100 Pa the hardest-pushed parts of the front break, the salt runs out
  through them, and the round flower becomes ragged branching arms.

  The flaw. A membrane is not equally strong everywhere, and the front's
  is new each time it forms, so its weak places are not where the last
  one's were: the strength a step compares against is GARDEN_TEAR_PA times
  a flaw drawn fresh for each column each step, 1 ± GARDEN_GRAIN (the
  seal's grain hash at a cell moved by the step's count).
*/
export const GARDEN_TEAR_PA = 100;

/*
  ln of a sealed column's drag over the liquid's: a thousand times.

  It was a thousand, then four hundred, and is a thousand again. A thousand
  first broke the plate (PLAN 48t-8). Filmed on
  the Mac, Chemical Garden's pump left running went flat grey at 80 s with
  nothing torn and to a white negative with grid lattices at 159 s with the
  tear on, with no NaN and no lost device. In the lab (128², the look's own
  step, the pump's own needles and flow; `npm run gardenpump`) the salt
  piled past what its column can hold: 4.7 columns of salt in one column
  ten seconds in, where the same pump into a dish with no silicate (no
  walls) held every column at its height. The thin solve lost liquid at the
  walls: the net flow out of an open cell boxed in by sealed ones came out
  at −0.22 a step, a sink, against −0.002 with no walls, so the pump's salt
  went into the pockets between a garden's walls and never came out, and
  the plate drew columns no gap can hold. The solve's coarse faces take a
  jump in series (hsCoarsen in wgsl/thinGap.ts), but a pocket walled in a
  thousand times tighter than its neighbours is a mode its cycles barely
  reach.

  What was tried first, in the solve, and did not hold: more V-cycles (78
  piled cells at five seconds with two, 65 with four, 23 with eight, about
  thirty dispatches a cycle; sixteen still piled by ten seconds); eight more
  fine sweeps after the cycles (none piled in one run, 3.3 columns in the
  next, the pile chaotic in the warm start); a prolongation that gives a
  wall's other side no share of the coarse correction (2.9 columns at ten
  seconds, 3.0 with the sweeps too). A solve that carries a thousandfold
  jump is owed (PLAN 48t-9).

  So the drag the solve conserves. The same pump for sixty seconds, the
  worst column against its height: a hundred 1.00 to 1.02, three hundred
  1.00 to 1.02, five hundred 1.02 to 1.03, seven hundred 1.09 at ten
  seconds and 1.88 at forty, a thousand 4.7 at ten (scratch runs on the
  branch before main's forces at their true strength, #1153). After it,
  `npm run gardenpump`'s thirty seconds read 1.030 at four hundred and
  1.055 at five hundred against its 1.05. And the walls must still be
  walls (`npm run garden` 4: sealed columns slower than a fifth of the
  salt): 0.195 at four hundred, 0.211 at five hundred, 0.30 at a hundred.
  Four hundred is where both hold, and a membrane's real permeability is
  far below either (a gel against the gap's h²/12), so nothing here is
  closer to the chemistry or further from it: the eye sees a wall either
  way. Both lines sit within a few hundredths of their bars at every drag
  tried, so the solve's own fix (48t-9) is what takes this back to a
  thousand.

  That fix (PLAN 48t-9, gpu/fluid/thinSolve.ts and gpu/wgsl/thinKrylov.ts):
  each V-cycle is now a direction of a flexible conjugate gradient, so the
  pressure levels of the pockets a garden's walls close off, which a
  V-cycle barely moves, are taken out a few at a time, and a live garden's
  plate takes GARDEN_CYCLES more cycles for them. At a thousand,
  `npm run gardenpump` reads 1.006 (plain V-cycles at the same count 2.37),
  and the walls hold tighter than they ever did at four hundred: `npm run
  garden` 4 reads 0.138 of the salt's speed (0.236 at four hundred on
  main), 8's walls kept from tearing 0.192 against its old bar 0.2, and 5's
  ring 0.45 against its old 0.4 (2026-12-17, cloud lab).
*/
export const GARDEN_LN_DRAG = Math.log(1000);

/** The rise of a sealed column's index over the liquid's: a silica gel's n 1.40 or so against water's 1.333, over part of the gap. */
export const GARDEN_DN = 0.04;

/** A sealed column's reduced scattering, 1/mm: a turbid gel, half of whole milk's. */
export const GARDEN_SCATTER = 1.0;

/** How sealed a column is, 0 to 1, from the precipitate it holds and its grain (gardenGrain; 1, the mean, when not given). */
export function gardenSealed(precipitate: number, grain = 1): number {
  return Math.min(1, Math.max(0, precipitate) / (GARDEN_SEAL * grain));
}

/**
 * One step of the reaction in a column that holds `metal` and `silicate`
 * (amounts, mol/L times the share of the column) over `seconds`: what each
 * loses, which is what the column's precipitate gains. The GPU's
 * `gardenReact` is this, line for line.
 */
export function gardenStep(metal: number, silicate: number, seconds: number, rate = GARDEN_RATE): number {
  const m = Math.max(0, metal), s = Math.max(0, silicate);
  return Math.min(m, s) * (1 - Math.exp(-rate * Math.max(0, seconds)));
}

/**
 * The step's settings for the garden: Water Glass, the dish's own water as
 * that share of the bottle's silicate (0, none, on every look but the
 * garden's, so a plate with no garden on it carries nothing).
 */
export function gardenWater(waterGlass: number | undefined): number {
  return Number.isFinite(waterGlass) ? Math.min(1, Math.max(0, waterGlass as number)) : 0;
}
