/**
 * Evolve's hand on a resting dish, carried out on the plate (PLAN
 * 12-tv-loops-5g): the plan is `lib/restingDish.ts` (what an artist does to a
 * dish when nothing is playing, and why); this is the hand itself, once a
 * solver step after Evolve's own (`stepEvolve.ts`).
 *
 * Two things, both only while Evolve is on, the plate running and not
 * draining, and nothing heard:
 *
 *   - **Minding the dish.** Every look's dye leaves the plate on its own (the
 *     regulator's named fade, PLAN 18g, and the open rim), and with no music
 *     nothing put it back: the TV loops' Jellyfish Bloom drained to its navy
 *     ground by minute 18 and Chemical Clock's pools were gone in three. A
 *     person minding a dish tops it up with the dropper as it thins, and Keep
 *     Full (sim/keepFull.ts, PLAN 18a-22) is exactly that hand, measured on
 *     the Mac: so while the dish rests, Evolve runs it, whether or not the
 *     Keep Full switch is on. A wax lamp is the exception (below): its colour
 *     is in the wax, and a dropper of dye would colour the clear liquid round
 *     it, so the lamp is minded with wax.
 *   - **The artist's moves**, one at a time: a feed of fresh colour (blotted
 *     in where the dish is full; on a reaction's gel one pool of the stock it
 *     was laid from, lib/gelPool.ts), a drop of reagent on a reaction, a heat
 *     gun under a standing plate's floor, a tip of a flat one.
 *
 * Lava Lamp's wax. The lamp's colour is the wax's own (Oil Bodies; lib/
 * oilLay.ts LAVA_DYE), and in the TV loop of 2026-12-14 it went from crimson
 * to near-black blobs to nearly nothing over the half hour, the bare amber of
 * the lamp's liquid filling the frame. A drop of dye can only colour the
 * liquid round the wax. So the lamp's feed is a fresh piece of wax, laid as
 * the look lays its own (the oil's disc through the solver's mix, the dye in
 * it as the oil's share, `addOilDensity`), on the floor beside the lamp
 * where cold wax lies, and sparingly (WAX_LOW, WAX_EVERY_S: restingDish.ts says
 * why). The moves on a lamp are the heat gun's: the wax is worked, not added.
 *
 * Its own dice (`DICE.rest`), so a look's renders with music draw the same
 * numbers from Evolve's stream as they always did.
 */
import type { StepRefs } from './stepRefs';
import { PALETTE_RGB, harmonyColor } from '../../constants';
import { AREA_HEAT_RATE, musicDyeIn, reagentArea } from '../../lib/areaCords';
import { discHeat, type Disc } from '../../lib/areaDisc';
import { lookTarget as dyeLookTarget } from '../../lib/dyeTarget';
import { REST_X, REST_Y } from '../../lib/handTilt';
import { LAVA_DYE } from '../../lib/oilLay';
import { GEL_POOL_PEAK, GEL_POOL_R, GEL_SOAK_EVERY_S, GEL_SOAK_S, GEL_SOAK_TAU_S, gelFeeds, gelPlace, gelSoaks, layGelPool } from '../../lib/gelPool';
import { pickArea, pointInArea, type PlateArea } from '../../lib/plateAreas';
import {
  RestingHand, restDish, BLOT_FROM, BLOT_KEEP, BLOT_R, FEED_DROP_SHARE, HEAT_AMOUNT, HEAT_FLOOR, HEAT_R,
  REAGENT_DOSE, WAX_LOW, WAX_R, WAX_EVERY_S,
} from '../../lib/restingDish';
import { GRID_SCALE, GRID_SIZE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { dropBottle } from '../../sim/dropSplash';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import { KEEP_FULL_DROP, stepKeepFull } from '../../sim/keepFull';
import { areaSink, bottleDye, pourLiquid } from '../../sim/tools';
import { LIQUIDS_BY_ID } from '../../presetPlate';
import type { AreaSink } from '../../lib/areaCords';
import type { VisualizerSettings } from '../../types';

/** Where on the plate a move lands, in grid cells: written in place (no per-step objects). */
interface At { x: number; y: number }

/** The resting hand's step: made once in `makeStep`, called once a solver step after Evolve's. */
export function makeStepRest(refs: StepRefs) {
  const {
    fluidsRef, drainFrameRef, isAutomatedRef, isActiveRef, evolveLoudRef, autoEventsRef, handTiltRef,
    keepFullRef, areasOf, areaColor, harmonyOf,
  } = refs;
  const hand = new RestingHand();
  const at: At = { x: 0, y: 0 };
  const disc: Disc = { cx: 0, cy: 0, R: 0, size: GRID_SIZE, k: 0 };
  let sink: AreaSink | null = null, sinkOf: FluidSimulation | null = null;
  /** The feed's place, its area (or its colour where it has none), kept from its first drop for the two after it. */
  const feed = { x: 0, y: 0, area: null as PlateArea | null, rgb: { r: 1, g: 1, b: 1 } };
  /** The heat gun's place, kept while it is held. */
  const gun: At = { x: 0, y: 0 };
  let waxAt = -1e9;
  /** A reaction's pool soaking in: its place, its colour, its seconds left and since its last share. */
  const soak = { x: 0, y: 0, c: { r: 1, g: 1, b: 1 }, left: 0, since: 0 };
  const dishNow = restDish({ bzReaction: 0, plateUpright: 0 }, false);

  /** The lowest point of a standing plate near its floor, jittered along it, in grid cells (the solver's `downhill`, turned by the dish). */
  const floorPoint = (af: FluidSimulation, s: VisualizerSettings, out: At): void => {
    const t = (Number.isFinite(s.tiltDirection) ? s.tiltDirection as number : 180) * Math.PI / 180;
    const dx = Math.sin(t), dy = Math.cos(t);
    const c = Math.cos(af.plateAngle), sn = Math.sin(af.plateAngle);
    const gx = dx * c + dy * sn, gy = -dx * sn + dy * c;
    const reach = Math.abs(dx) * af.viewHalfW + Math.abs(dy) * af.viewHalfH;
    const across = Math.abs(dy) * af.viewHalfW + Math.abs(dx) * af.viewHalfH;
    const along = (DICE.rest.float() - 0.5) * 1.2 * across;
    out.x = (0.5 + gx * reach * HEAT_FLOOR - gy * along) * GRID_SIZE;
    out.y = (0.5 + gy * reach * HEAT_FLOOR + gx * along) * GRID_SIZE;
  };

  /** Somewhere for fresh colour: one of the look's dye places, else anywhere well inside the rim. */
  const feedPlace = (areas: PlateArea[] | null, out: At): PlateArea | null => {
    const dyeAreas = areas && areas.some((a) => !reagentArea(a)) ? areas.filter((a) => !reagentArea(a)) : null;
    if (dyeAreas) {
      const a = pickArea(dyeAreas, DICE.rest);
      const p = pointInArea(a, GRID_SIZE, DICE.rest, 0.8);
      out.x = p.x; out.y = p.y;
      return a;
    }
    const ang = DICE.rest.float() * Math.PI * 2, d = Math.sqrt(DICE.rest.float()) * 0.32 * GRID_SIZE;
    out.x = GRID_SIZE / 2 + Math.cos(ang) * d; out.y = GRID_SIZE / 2 + Math.sin(ang) * d;
    return null;
  };

  /** A fresh piece of the lamp's wax at (x, y) cells, `r` of the plate across, in colour `rgb`: as the look lays its own (lib/oilLay.ts). */
  const layWax = (af: FluidSimulation, x: number, y: number, r: number, rgb: { r: number; g: number; b: number }): void => {
    const n = GRID_SIZE, u = x / n, v = y / n;
    af.wait.oil(u, v, r);
    const R = Math.ceil(r * n) + 1;
    for (let j = Math.max(1, Math.floor(y - R)); j <= Math.min(n - 2, Math.ceil(y + R)); j++) {
      for (let i = Math.max(1, Math.floor(x - R)); i <= Math.min(n - 2, Math.ceil(x + R)); i++) {
        const oil = Math.max(0, Math.min(1, (r - Math.hypot((i + 0.5) / n - u, (j + 0.5) / n - v)) * n + 0.5));
        if (oil > 0) af.addOilDensity(i, j, LAVA_DYE * oil, rgb.r, rgb.g, rgb.b);
      }
    }
  };

  return (now: number, s: VisualizerSettings, simStepS: number): void => {
    const tilt = handTiltRef.current;
    const af = fluidsRef.current[0];
    if (!af || !isAutomatedRef.current || !isActiveRef.current || drainFrameRef.current !== 0) {
      if (hand.restS > 0 || tilt[REST_X] !== 0 || tilt[REST_Y] !== 0) { hand.letGo(); tilt[REST_X] = 0; tilt[REST_Y] = 0; }
      return;
    }
    const clear = af.seedMean === 0 && (s.phaseAmount ?? 0) > 0.002;
    const target = dyeLookTarget(af.seedMean, s.dyeBudget ?? 0.85, af.seedBudget);
    const fill = af.meanDensity / Math.max(0.06, target);
    const wax = (s.oilBodies ?? 0) >= 0.5 && (s.plateUpright ?? 0) > 0.001;
    /*
      A reaction's dish: every place the look touches is a reagent's
      (Chemical Clock's three activator places), and its colour is the
      indicator laid once in a still gel under the lamp. The first renders
      of the resting hand (the owner's MacBook Pro, 2026-12-14, 20 minutes
      at 768) showed what a dropper does there: the gel (Global Speed 0.027,
      Thick) never carries a drop off, so each sat where it fell at a
      dropper's strength, and through the lamp (light through dye, Beer and
      Lambert) a pool that strong is near black: hard-edged black discs, and
      the whole plate's grey fell to 35-38 by minute 16 where the untended
      dish read 57-63. A person tending a reaction doses its reagent and
      warms it; they do not drip concentrate into the gel. So a reaction's
      dish gets the reagent and the gun only, and no dropper (feed or
      minding). Laying fresh indicator at the gel's own strength is PLAN
      12-tv-loops-5n, and it is the reaction's feed (below): one pool of
      the stock the dish was laid from, the seed's own Gaussian at the
      seed's own peak on the seed's ring (lib/gelPool.ts says why), so the
      dish's turn has fresh colour to stir into swirls where it had only
      its wash.
    */
    const areas = areasOf(0);
    const reaction = !!areas && areas.length > 0 && areas.every(reagentArea);
    const dish = restDish(s, clear, dishNow);
    // A lamp's wax is minded below (sparingly, WAX_LOW), never fed as a move: the gun and the lamp's own cycle work what is there.
    if (wax) dish.feed = false;
    const n = hand.step(simStepS, evolveLoudRef.current, s.automateRate ?? 0.12, dish, DICE.rest);
    tilt[REST_X] = n.tiltX; tilt[REST_Y] = n.tiltY;
    if (hand.restS <= 0) return;

    // Minding: the dropper as the dish thins (Keep Full's hand), or the lamp's wax.
    if (wax) {
      if (fill < WAX_LOW && now - waxAt > WAX_EVERY_S) {
        waxAt = now;
        floorPoint(af, s, at);
        layWax(af, at.x, at.y, WAX_R, PALETTE_RGB[harmonyOf(0)[0] ?? 0] ?? { r: 1, g: 0.2, b: 0.2 });
        autoEventsRef.current.kept++;
      }
    } else if (!s.keepFull && !clear && !reaction) {
      autoEventsRef.current.kept += stepKeepFull(keepFullRef.current, fluidsRef.current, now, s);
    }

    if (n.begun) autoEventsRef.current.rested++;
    if (n.begun === 'feed') {
      if (reaction) {
        // A reaction's gel is fed one pool of its own stock where the ring is thinnest, soaked in below (no blot: a gel's indicator is in the gel, not on it), and only while it holds less than it was laid with (lib/gelPool.ts GEL_ROOM).
        if (gelFeeds(fill)) {
          gelPlace(af.readDensity, GRID_SIZE, DICE.rest.float(), at);
          soak.x = at.x; soak.y = at.y; soak.c = harmonyColor(harmonyOf(0), DICE.rest);
          soak.left = GEL_SOAK_S; soak.since = GEL_SOAK_EVERY_S;
        }
      } else {
        feed.area = feedPlace(areasOf(0), at);
        feed.x = at.x; feed.y = at.y;
        if (!feed.area) feed.rgb = harmonyColor(harmonyOf(0), DICE.rest);
        // Into a full dish the tissue first, so the fresh colour has room and is seen as itself.
        if (fill >= BLOT_FROM) af.thinPatch(feed.x, feed.y, BLOT_R * GRID_SIZE, BLOT_KEEP);
      }
    }
    // The pool soaking in: each quarter second a share 1 - e^(-dt/tau) of what each cell lacks of the stock (lib/gelPool.ts).
    if (!reaction || !gelSoaks(fill)) soak.left = 0;
    if (soak.left > 0) {
      soak.left -= simStepS; soak.since += simStepS;
      if (soak.since >= GEL_SOAK_EVERY_S) {
        layGelPool(af, soak.x, soak.y, soak.c, GEL_POOL_R, GEL_POOL_PEAK, af.readDensity, 1 - Math.exp(-soak.since / GEL_SOAK_TAU_S));
        soak.since = 0;
      }
    }
    if (n.drop && !wax && !reaction) {
      /*
        The area's dye and bottle, and its share of colour as every pour of
        an area's colour carries it (`musicDyeIn`: none in a reagent's place;
        the feed only picks dye places, so 1, but said where it lays). On a
        look with no dye places, the colour drawn at the feed's start.
      */
      const area = feed.area;
      const c = area ? areaColor(0, area) : feed.rgb;
      const liq = area ? LIQUIDS_BY_ID.get(area.liquid) : undefined;
      // Each drop a little off the last, as a hand's dropper wanders.
      const x = Math.round(feed.x + (DICE.rest.float() - 0.5) * 4 * GRID_SCALE);
      const y = Math.round(feed.y + (DICE.rest.float() - 0.5) * 4 * GRID_SCALE);
      dropBottle(af, x, y, KEEP_FULL_DROP * FEED_DROP_SHARE * bottleDye(liq), c.r, c.g, c.b, musicDyeIn(area),
        liq?.behaviour, Math.max(2, (liq?.injectRadius ?? 3) * GRID_SCALE), FEED_DROP_SHARE);
    }
    if (n.begun === 'reagent') {
      const areas = areasOf(0)?.filter(reagentArea) ?? [];
      if (areas.length > 0) {
        const a = pickArea(areas, DICE.rest);
        const p = pointInArea(a, GRID_SIZE, DICE.rest, 0.8);
        pourLiquid(af, a.liquid, p.x, p.y, REAGENT_DOSE);
      } else {
        feedPlace(null, at);
        pourLiquid(af, 'activator', at.x, at.y, REAGENT_DOSE);
      }
    }
    if (n.begun === 'heat') floorPoint(af, s, gun);
    if (n.heatS > 0) {
      if (sinkOf !== af) { sink = areaSink(af); sinkOf = af; }
      disc.cx = gun.x; disc.cy = gun.y; disc.R = HEAT_R * GRID_SIZE; disc.size = af.size;
      disc.k = AREA_HEAT_RATE * HEAT_AMOUNT * n.heatS;
      discHeat(sink!, disc);
    }
  };
}
