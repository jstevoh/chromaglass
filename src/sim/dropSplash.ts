/*
  A colour drop landing on a plate (PLAN 18c-2, 18c-3): `autoInject`'s
  default style, moved out of fluidSimulation.ts, which is at its size
  ceiling, with the splash it used to call.

  On a thin gap a drop is liquid: it brings its volume (lib/dropImpact.ts,
  `queueDrop`), which pushes the liquid already there aside into a collar and
  fills the middle with the drop's own colour, and its dye comes in with that
  volume over the next few steps (`stepPlateDrops`, drained by the sim's
  step). Before, it stamped its dye on top of what was there, a darker smudge
  where the reference opens a bright window (the owner's clip, 2026-11-13).

  How hard it lands is the height it fell (Drop Height, `dropHeight`): the
  crater it presses, and whether it splashes at all. A splash, a crown that
  throws satellites, needs K = We·Oh^−0.4 past Cossali's threshold, a fall of
  about 0.2 m for a 5 mm drop (`dropImpact`); below it, nothing is thrown.
  Before, any drop with an impact over 0.02 threw a random handful.

  And the ring of outward velocity the splash added round the drop is gone:
  a radial kick is curl-free, the pressure solve takes every curl-free part
  of the velocity out on the step it is laid, so it moved nothing but cost
  the writes (PLAN 18c-3). What pushes the liquid out now is the drop's
  volume, and on the old plate the splash's own squeeze pulse.

  Off a thin gap (the old plate, the CPU engine) there is no volume to push,
  so a drop is the stamp it always was.

  A bottle's drop is the same drop (PLAN 18c-10). The hand's Dropper, the
  phone's and the remote's drops, and the drops a held dropper lets go from
  a height, used to stamp their dye at once while the bottle's deposit
  poured the volume on its own: the colour was laid first and the drop's
  clear liquid then pushed it out into a ring, a darker collar round a
  window of the plate's own colour, where a real drop (ink, syrup, milk:
  the colour is in the liquid) opens a window of its own colour. Filmed on
  the owner's Mac, 2026-11-21: the hand's drops opened no window at all
  while the queue's opened one about three cells across, as the lab does.
  So `dropBottle` queues the bottle's drop with its liquid, and the deposit
  only tells the plate's other fields of it. And a stream held on the plate
  (`layStream`) lays its colour with its volume each step, the liquid's own
  concentration over the dome it pours, not a stamp beside a separate pour.
*/

import type { FluidSimulation } from './fluidSimulation';
import { GRID_SCALE } from './constants';
import {
  consumeTrickleDye, craterProfile, dropImpact, dropSlotFree, dropTrickle,
  queueDrop, stepDrops, tateDropAmount, DROP_TRICKLE, DROP_AMOUNT, DROP_DISC,
} from '../lib/dropImpact';
import { DISH_GAP_METRES } from '../lib/turntable';
import { pourShare, speciesOf, type Species } from '../lib/liquidProps';
import type { LiquidDeposit } from '../lib/liquidPhase';

/** A drop's dye over its disc, (1 − d/R)², at the cell (x, y), `amount` at its middle. */
function stamp(sim: FluidSimulation, x: number, y: number, R: number, amount: number, r: number, g: number, b: number): void {
  const S = sim.size;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const dd = Math.sqrt(dx * dx + dy * dy);
      if (dd > R) continue;
      const nx = Math.max(1, Math.min(S - 2, x + dx)), ny = Math.max(1, Math.min(S - 2, y + dy));
      sim.addDensity(nx, ny, amount * Math.pow(1 - dd / R, 2), r, g, b);
    }
}

/** The dye a stamp of radius R with `amount` at its middle lays in all. */
function stampMass(R: number, amount: number): number {
  let m = 0;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const dd = Math.sqrt(dx * dx + dy * dy);
      if (dd <= R) m += Math.pow(1 - dd / R, 2);
    }
  return m * amount;
}

/*
  The dye in a full column of drop liquid at `dye` 1 on an N grid: a drop's
  dye (the stamp's mass, as it always laid) over the column-cells of volume
  the queue pours for it, π(DROP_DISC·N)²/2 at DROP_AMOUNT. So a stream of
  the same bottle carries its colour at the same strength as its drops.
*/
export function dropColumnDye(N: number): number {
  const R = DROP_DISC * N;
  return stampMass(Math.round(3 * GRID_SCALE), 1) * DROP_AMOUNT / (Math.PI * R * R / 2);
}

/** Whether the plate takes liquid as volume now: a thin gap with its pour kernel built (pourReady). */
function pouring(sim: FluidSimulation): boolean {
  return sim.thinGap && !!sim.gpu?.pour && (sim.gpu.pourReady?.() ?? true);
}

/*
  Each dye in the liquid it dissolves in (PLAN 12-tv-loops-5s).

  What was reported: Clock Glass left to Evolve turned its purple water
  maroon, then brown, over the half hour. Its oils are dyed red, amber,
  cobalt, coral and teal and its water purple, and the hands that keep a
  dish going (Keep Full's dropper, the resting hand's feed, Evolve's drops)
  drew their colour from the whole palette and dropped it as water: five
  drops in six put an oil's colour into the water, where with the purple it
  stacks, as filters do, toward brown. A dish's dyes do not go where they
  will. The oils are coloured with oil-soluble dyes (Oil Red O, the Sudans)
  and the water with water-soluble ones (food dyes, the acid dyes), and
  each stays in its own liquid: the partition of a food dye into a mineral
  oil, or of a Sudan into water, is a part in thousands or less. So an
  artist's dropper of water carries the water's colour, and a bottle of oil
  one of the oils'. That is how the look is laid (lib/oilLay.ts: the first
  dye the water's, the rest each a body's), and how a hand's drop now goes
  in: a drop of water in the water's dye, a drop of oil (a bottle whose
  liquid will not mix with water, polarity −1) in its own colour when that
  is one of the oils', else in one of theirs, picked by where it lands so
  no dice are drawn. On a look whose oil and water are not dyed apart
  (seeds.dyedApart null) nothing changes.
*/
type Rgb = { r: number; g: number; b: number };
const same = (a: Rgb, r: number, g: number, b: number) => Math.abs(a.r - r) + Math.abs(a.g - g) + Math.abs(a.b - b) < 0.02;
/** The colour a drop of `what` (water when left out) at (x, y) carries on this dish, or null to keep (r, g, b). */
export function ownDye(sim: FluidSimulation, x: number, y: number, r: number, g: number, b: number, what?: LiquidDeposit): Rgb | null {
  const apart = sim.seeds.dyedApart;
  if (!apart) return null;
  if ((what?.polarity ?? 0) > -0.5) return same(apart.water, r, g, b) ? null : apart.water;
  for (const c of apart.oils) if (same(c, r, g, b)) return null;
  return apart.oils[Math.abs(Math.round(x) * 7 + Math.round(y) * 13) % apart.oils.length];
}

/*
  How strongly a water drop of the feeds is inked, as a share of the dye it
  was asked to carry (owner, 12-18: Clock Glass's violet, once it stopped
  browning, read flat beside the brown frames). On a look that records
  `inks` (seeds.dyedApart, Clock Glass's CLOCK_GLASS_INKS) the water drops
  take them in turn, strong, house, clear, as an artist's dropper is loaded
  full, half or not at all; the same purple at another strength is another
  shade of it by Beer-Lambert, and the clear drop dilutes where it lands. A
  liquid that will not mix with water (polarity -1) and every other look keep
  1. Called once per drop that lands, so a trickle held at the tip takes one
  strength when it falls, not one per call.
*/
/*
  Only the feeds' drops take a turn: Keep Full, the resting feed and Evolve
  mark theirs with feedDrops(true) ... feedDrops(false) round the one call
  that lays them. A performer's own dropper, a phone's or a remote's drop and
  the music's drops are the performer's colour at full strength: a clear
  drop every third press of the dropper would read as the dropper failing.
  A flag and not an argument, so layDrop's callers and autoInject keep their
  shape; set and cleared within one call, it never leaks to the next drop.
*/
let feeding = false;
/** Marks the drops laid until `feedDrops(false)` as a feed's, which take Clock Glass's strengths in turn. */
export function feedDrops(on: boolean): void { feeding = on; }

/** The share of its dye a drop of `what` (water when left out) carries on this dish. */
export function waterInk(sim: FluidSimulation, what?: LiquidDeposit): number {
  const apart = sim.seeds.dyedApart;
  const inks = apart?.inks;
  if (!feeding || !apart || !inks || inks.length === 0 || (what?.polarity ?? 0) <= -0.5) return 1;
  const t = apart.turn ?? 0;
  apart.turn = t + 1;
  return inks[t % inks.length];
}

/**
 * A drop of `amount` at the cell (x, y), of colour (r, g, b), `dye` the share
 * of it that is colour. `volume` false for a drop that brings none (a fresh
 * plate's lay). `what`, a bottle's liquid, comes in with the drop's volume.
 * True when the drop was queued to come in as volume.
 */
export function layDrop(sim: FluidSimulation, x: number, y: number, amount: number, r: number, g: number, b: number, dye: number, volume: boolean, what?: LiquidDeposit): boolean {
  const own = dye > 0 ? ownDye(sim, x, y, r, g, b, what) : null;
  if (own) { r = own.r; g = own.g; b = own.b; }
  const k = GRID_SCALE;
  const h = Math.max(0, Math.min(2, sim.dropHeight));
  // The crater it presses grows as the square root of the height (the speed
  // a fall reaches) and with the drop's size, as it always has.
  const e = Math.sqrt(h) * Math.min(1.5, amount / 5);
  // A drop from higher spreads thinner as it lands: a wider disc, the same dye.
  const spread = 1 + 0.6 * e;
  const dropR = Math.round(3 * k * spread);
  // Until the pour's kernel is built (behind the show), a drop is the stamp:
  // asking for it sooner compiles it on that frame, in the opening (pourReady).
  const pours = volume && amount > 0 && pouring(sim);
  const gap = Number.isFinite(sim.gpu?.coverMetres) && sim.gpu!.coverMetres! > 0
    ? sim.gpu!.coverMetres!
    : DISH_GAP_METRES;
  const stepMass = stampMass(Math.round(3 * k), amount * dye);
  if (pours && amount < DROP_TRICKLE && !what) {
    // Wait until any queue slot is free before accumulating/falling.
    if (!dropSlotFree(sim.drops)) return false;
    // The music's trickle holds both volume and dye at the tip until a Tate
    // drop of this liquid falls (`tateDropAmount`, 18c-13b), rather than stamping early.
    const fall = dropTrickle(sim.drops, amount, tateDropAmount(what), stepMass, r, g, b);
    if (!(fall > 0)) return false;
    const td = consumeTrickleDye(sim.drops);
    const queued = queueDrop(sim.drops, sim.size, x, y, fall, td.dye * waterInk(sim), td.r, td.g, td.b, sim.dtSeconds, null, null);
    const crater = craterProfile(fall, h, gap, null);
    if (crater.depth > 0) sim.applySquish(x, y, crater.radius, crater.depth, sim.dropFingering, !sim.thinGap, sim.thinGap ? 'press' : 'splash');
    return queued;
  }
  /*
    With every slot busy the drop is let go, not stamped. The slots fill
    only when drops keep coming and the plate takes no steps: Freeze the
    liquid, while the automation and the music still drop. A stamp there
    reached the frozen plate through the readback's flush and the colour
    kept arriving on a plate meant to stand still: `npm run moving` (Mac,
    soap-film) found its four-second freeze ending 1.2 to 1.9 s early,
    from when the sixteen slots had filled. Sixteen drops within one
    drop's five steps is not a show running.
  */
  if (pours && !dropSlotFree(sim.drops)) return false;
  // The drop lands: its strength of ink, here so a let-go drop takes no turn.
  if (volume && dye > 0) dye *= waterInk(sim, what);

  const S = sim.size;
  const inside = (px: number, py: number) => px >= 2 && px < S - 2 && py >= 2 && py < S - 2;
  const imp = e > 0.02 ? dropImpact(amount, h, gap, what) : null;

  // When Cossali's K exceeds threshold, some of the drop's rim pinches off into
  // satellites. Plan them first so their total share is subtracted from the
  // central drop rather than invented on top of it (PLAN 18c-13).
  const sats: Satellite[] = [];
  let satShare = 0;
  if (imp?.splashes) {
    const n = Math.round(imp.fingers * (0.2 + sim.rng.float() * 0.25));
    const targetShare = Math.min(0.25, 0.25 * Math.max(0, 1 - imp.Kc / imp.K));
    let totalWeight = 0;
    for (let q = 0; q < n; q++) {
      const a = sim.rng.angle();
      const dist = dropR * (1.4 + (1 + 5 * h) * sim.rng.float());
      const px = Math.round(x + Math.cos(a) * dist), py = Math.round(y + Math.sin(a) * dist);
      if (!inside(px, py)) continue;
      const sr = Math.max(1, Math.round((0.8 + sim.rng.float() * 1.2) * k * Math.min(1, 0.6 + 0.3 * e)));
      const weight = sr * sr;
      sats.push({ px, py, sr, a, weight });
      totalWeight += weight;
    }
    if (totalWeight > 0 && targetShare > 0) {
      satShare = targetShare;
      for (const s of sats) s.weight /= totalWeight;
    } else {
      sats.length = 0;
    }
  }

  const coreShare = 1 - satShare;
  const mass = stampMass(Math.round(3 * k), amount * dye);
  const sp = what ? speciesOf(what) : null;
  let queued = false;
  if (!pours) {
    stamp(sim, x, y, dropR, amount * coreShare * dye / (spread * spread), r, g, b);
  } else {
    // The same dye the stamp laid, brought in with the drop's volume.
    queued = queueDrop(sim.drops, S, x, y, amount * coreShare, mass * coreShare, r, g, b, sim.dtSeconds, sp, what ?? null);
  }
  if (e > 0.02) splash(sim, x, y, dropR, h, gap, amount, mass, r, g, b, pours, sats, satShare, sp, what, inside);
  return queued;
}

/**
 * A bottle's drop at the cell (x, y): `layDrop` with the bottle's liquid
 * `what` in its volume, then the bottle's deposit on a disc of `radius`
 * cells (`dose`, `seconds` as liquidPhase.deposit takes them), which pours
 * the volume itself only where the drop could not (PLAN 18c-10).
 */
export function dropBottle(sim: FluidSimulation, x: number, y: number, amount: number, r: number, g: number, b: number, dye: number, what: LiquidDeposit | undefined, radius: number, dose: number, seconds?: number): void {
  const queued = layDrop(sim, x, y, amount, r, g, b, dye, true, what);
  if (what) sim.liquid.deposit(x, y, radius, what, dose, seconds, !queued);
}

/**
 * One step of a stream held on the plate at the cell (x, y), a disc of `R`
 * cells: on a thin gap the bottle's liquid poured as volume, its colour
 * (`dye`, its strength against a drop's) laid with that volume over the same
 * dome, (1 − d²/R²); off one, the stamp (1 − d/R)² of `amount` it always
 * laid. `heat` over the stamp's disc either way, and the bottle's deposit
 * `what` at `k`. Returns the dye laid, for the hand's regulator.
 */
export function layStream(sim: FluidSimulation, x: number, y: number, R: number, amount: number, dye: number, cr: number, cg: number, cb: number, heat: number, what: LiquidDeposit | undefined, k: number): number {
  const N = sim.size, g = sim.gpu;
  const pours = pouring(sim) && k > 0;
  const rc = Math.max(1.5, R);
  const per = pours ? dropColumnDye(N) * dye * pourShare(rc / N, k, sim.dtSeconds, g!.coverMetres) : 0;
  if (pours) g!.pour!((x + 0.5) / N, (y + 0.5) / N, rc / N, pourShare(rc / N, k, sim.dtSeconds, g!.coverMetres), what ? speciesOf(what) : null, true, what);
  let laid = 0;
  // Off a thin gap `amount` and `heat` are a sixtieth's, so a step lays its share of them: half at 120 (46e-4), twice at thirty (46e-7b). sim/stepping.ts's `stepShare`, written out: stepping reaches the GPU's modules, which a node harness bundling this one (nativefingers) has none of.
  const share = Number.isFinite(sim.dtSeconds) && sim.dtSeconds > 0 ? Math.min(2, sim.dtSeconds * 60) : 1;
  const E = Math.ceil(Math.max(R, rc));
  for (let dy = -E; dy <= E; dy++)
    for (let dx = -E; dx <= E; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || nx >= N - 1 || ny < 1 || ny >= N - 1) continue;
      const d2 = dx * dx + dy * dy, w = R > 0 && d2 <= R * R ? (1 - Math.sqrt(d2) / R) ** 2 : 0;
      const a = pours ? per * Math.max(0, 1 - d2 / (rc * rc)) : amount * w * share;
      if (a > 0) { laid += a; sim.addDensity(nx, ny, a, cr, cg, cb); }
      if (heat > 0 && w > 0) sim.addTemp(nx, ny, heat * w * share);
    }
  if (pours && laid === 0 && x >= 1 && x < N - 1 && y >= 1 && y < N - 1) sim.addDensity(x, y, 0, cr, cg, cb);
  if (what) sim.liquid.deposit(x, y, R, what, k, sim.dtSeconds, !pours);
  return laid;
}

interface Satellite { px: number; py: number; sr: number; a: number; weight: number }

/*
  A drop landing from a height. It presses the film: on a thin gap the
  crater is the glass's bowl (squishDisc's thin `press`), and the flow that
  closing it makes carries the colour, with no drawn multiplies or pushes;
  on the old plate the `splash` stroke as it was. And past Cossali's
  threshold it throws satellites, droplets of the drop's own liquid and dye
  flung clear of the impact (already split out of the central drop above).
*/
function splash(
  sim: FluidSimulation,
  x: number, y: number, _dropR: number, h: number, gap: number,
  amount: number, mass: number, r: number, g: number, b: number,
  pours: boolean, sats: Satellite[], satShare: number, sp: Species | null, what: LiquidDeposit | undefined,
  inside: (px: number, py: number) => boolean,
): void {
  const S = sim.size;
  const crater = craterProfile(amount, h, gap, what);
  if (crater.depth > 0) sim.applySquish(x, y, crater.radius, crater.depth, sim.dropFingering, !sim.thinGap, sim.thinGap ? 'press' : 'splash');

  if (sats.length === 0 || !(satShare > 0)) return;
  for (const s of sats) {
    const frac = satShare * s.weight;
    const satDye = mass * frac;
    if (satDye > 0) {
      let wSum = 0;
      for (let dy = -s.sr; dy <= s.sr; dy++) {
        for (let dx = -s.sr; dx <= s.sr; dx++) {
          const dd = Math.sqrt(dx * dx + dy * dy);
          if (dd < s.sr && inside(s.px + dx, s.py + dy)) wSum += 1 - dd / s.sr;
        }
      }
      if (wSum > 0) {
        for (let dy = -s.sr; dy <= s.sr; dy++) {
          for (let dx = -s.sr; dx <= s.sr; dx++) {
            const dd = Math.sqrt(dx * dx + dy * dy);
            if (dd < s.sr && inside(s.px + dx, s.py + dy)) {
              sim.addDensity(s.px + dx, s.py + dy, satDye * (1 - dd / s.sr) / wSum, r, g, b);
            }
          }
        }
      }
    }
    if (pours) {
      const satW = (amount * frac / DROP_AMOUNT) * DROP_DISC * DROP_DISC;
      const satR = Math.max(s.sr / S, Math.sqrt(satW));
      const satTake = satW / (satR * satR);
      sim.gpu!.pour!((s.px + 0.5) / S, (s.py + 0.5) / S, satR, satTake, sp, true, what);
    }
  }
}

/** One solver step of the drops on their way in: their volume to the GPU's pour, their dye into the deltas. */
export function stepPlateDrops(sim: FluidSimulation): void {
  const g = sim.gpu;
  if (!g?.pour) return;
  const dq = sim.drops;
  stepDrops(dq, sim.size, (px, py, radius, share, k) => g.pour!(px, py, radius, share, dq.sp[k], true, dq.what[k] ?? undefined), (i, j, a, r, gg, b) => sim.addDensity(i, j, a, r, gg, b));
}
