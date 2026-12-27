/**
 * The plate's palette walk and the pours that lay from it (PLAN 50d-5d).
 *
 * Which dyes a plate pours from (`harmonyOf`, `areaDyeOf`, an area's Bottle
 * cord through `heldBottle`), where a look's liquids go (`layAreaLiquids`,
 * `doseArea`, `pourIntoArea`), a melody note's drop, the music's sink for
 * the cords, the working harmony a contract gives, Keep Full's hand and the
 * hands' lay options, and the seeded noise a look is laid with. The step's
 * parts (`frame/stepMusic.ts`, `frame/stepEvolve.ts`, `frame/stepDish.ts`,
 * `frame/stepHandover.ts`), the fold, the drain and the lays call them.
 *
 * They were closures in `components/LiquidVisualizer.tsx`, lent to the
 * mount one by one (`MountLends`, 50d-5c). They read nothing of React's:
 * every one reads boxes of the engine's state or its inbox. So they move
 * here word for word, at the component's own indent, and are made once per
 * plate by `makePlate` (`plate.ts`) from the state and the inbox, the way a
 * worker or the Mac helper will make them. Four lines changed, and only in
 * what made them: `useMemo(() => …, [])` around the noise is the same arrow
 * called once, `useCallback(…, [])` around the music's dice is the arrow
 * itself, and the two `useRef(…)` (Keep Full's hand, the lay options) are
 * `box(…)`. Each made them once before too; the component also made every
 * other closure here again on each render and dropped it (about twenty-five
 * of them, a few KB a render; `npm run enginestate` reads the render's bytes).
 *
 * `areaCycle` stays as it was, unread (PLAN 50g-2 says what to do with it).
 */
import { PALETTE_RGB, harmonyCycle } from '../constants';
import { musicDyeIn, type AreaSink, type LayOptions } from '../lib/areaCords';
import { lookTarget as dyeLookTarget, sparseDark as isSparseDark } from '../lib/dyeTarget';
import type { MelodyDrop, MelodyLine } from '../lib/melodyWalk';
import type { VoiceTool } from '../lib/noteVoices';
import { plateAreas, areaDye, areaFamily, pointInArea, pickArea, type PlateArea } from '../lib/plateAreas';
import { makeRng, showSeed } from '../lib/rng';
import { WORKING_DYES, dyesOnPlate } from '../presetPlate';
import { GRID_SIZE } from '../sim/constants';
import { DICE, harmonyWithin, windowOf } from '../sim/dice';
import type { FluidSimulation } from '../sim/fluidSimulation';
import { keepFullState } from '../sim/keepFull';
import { doseLiquid, pourLiquid } from '../sim/tools';
import { createNoise2D } from 'simplex-noise';
import type { StageClocks } from '../lib/stageClocks';
import { windOnFire } from '../lib/fireLamp';
import type { EngineInbox } from './mount';
import { box, type EngineState } from './state';

/** The plate's palette helpers, made once per plate from its state and inbox. */
export function makePalette(state: EngineState, inbox: EngineInbox, clocks: StageClocks) {
  const {
    fluidsRef, harmonyRef, harmonyLockRef, journeyRef, paletteWindowRef, presetContractRef, backDyesRef, areaHandsRef,
    areaBottlesRef, areasRef, injectStyleRef, plateLiquidsRef, musicDropsRef, bubblesRef,
  } = state;
  const { activeLayerRef, settingsRef } = inbox;
  /*
    The noise a look is laid with and the CPU turbulence stirs by.

    `createNoise2D()` with no argument builds its permutation table from
    `Math.random`, so Timbre Shifter's wash and every noise-driven stir
    was a different field on every page load, and no seed could reach it.
    Now the table is made from the show's seed — a generator of its own
    (`makeRng`), not a stream, because the field is a function of the seed
    alone and laying a look should not rebuild it — and made again when the
    seed changes (`setShowSeed`), behind the same function, so everything
    that was handed `noise2D` keeps the one it was handed.
  */
  const noise2D = (() => {
    let keyedOn = -1;
    let field: (x: number, y: number) => number = () => 0;
    return (x: number, y: number): number => {
      if (keyedOn !== showSeed()) { keyedOn = showSeed(); field = createNoise2D(makeRng(keyedOn, 'plate.noise').float); }
      return field(x, y);
    };
  })();
  /*
    The palette plate `layer` pours from. A palette the user pinned colours the
    front plate, and a back plate that follows it (whose harmony is the
    front's). A back plate given a look of its own keeps that look's dyes, lock
    or not: the owner stacked two looks on the two plates (2026-12-19) and
    every pairing came out one palette, because the lock painted the back as
    well, so the second look was only its motion. The two plates are two
    stacked dishes; the dye in each is its own.
  */
  const harmonyOf = (layer: number): number[] => {
    const own = layer >= 1 ? backDyesRef.current : null;
    return own ? own.harmony : harmonyRef.current;
  };
  const stylesOf = (layer: number): string[] => (layer >= 1 && backDyesRef.current ? backDyesRef.current.styles : injectStyleRef.current);
  const liquidsOf = (layer: number): string[] => (layer >= 1 && backDyesRef.current ? backDyesRef.current.liquids : plateLiquidsRef.current);
  /** A layer's areas of the dish: a back plate with a look of its own takes that look's. */
  const areasOf = (layer: number): PlateArea[] | null => (layer >= 1 && backDyesRef.current ? plateAreas(backDyesRef.current.id) : areasRef.current);
  /**
   * An area's dye (areaDye): on the front, from a palette lock if there is
   * one, else from the look's whole set, turned on by the journey's and the
   * sequencer's steps; on a back plate with a look of its own, from that
   * look's set, lock or not (see `harmonyOf`).
   * Not from the working harmony, which a hue journey narrows by one dye, so
   * two of three areas would share a colour.
   */
  const areaDyeOf = (layer: number, a: PlateArea, shift = 0, k = 0): number => {
    const own = layer >= 1 ? backDyesRef.current : null;
    const lock = harmonyLockRef.current;
    if (own) return areaDye(a, own.contract ?? own.harmony, shift, k);
    const lead = lock ? 0 : paletteWindowRef.current.lead + journeyRef.current.lead;
    return areaDye(a, lock ?? presetContractRef.current ?? harmonyRef.current, lead + shift, k);
  };
  /*
    The bottle an area's Bottle cord holds it to (PLAN 25h, AreaHands.picked),
    on that plate's own hands (PLAN 25h-3), or null: then the music's hands
    and the automation's pours there draw on the family as they did. Read here
    so a Bottle cord changes what is laid in its area whatever lays it, not
    only its own area's pours (which have it from AreaHands.bottle).
  */
  const heldBottle = (layer: number, a: PlateArea): number | null => {
    const i = areasOf(layer)?.indexOf(a) ?? -1;
    if (i < 0) return null;
    const hands = areaHandsRef.current.forLayer(layer);
    return hands ? hands.picked(i, a) : null;
  };
  const areaColor = (layer: number, a: PlateArea) => PALETTE_RGB[areaDyeOf(layer, a, 0, heldBottle(layer, a) ?? 0)];
  /**
   * The music's colour in an area: the Color route's cycle (colFor's), run
   * between the area's own dye and the next one, as its laid pool has them.
   * So the route still moves the colour on an area look, and a kick's ring
   * still shows as a colour against its pool, without the area taking on the
   * whole palette and becoming every other area.
   */
  /*
    Within the area's own family (PLAN 25h). An area with none set has the
    family its dye and the next, which is the pair this cycled before.
  */
  const areaCycle = (layer: number, a: PlateArea, t: number) => {
    const held = heldBottle(layer, a);
    if (held !== null) return PALETTE_RGB[areaDyeOf(layer, a, 0, held)];
    return harmonyCycle(areaFamily(a).map((_, k) => areaDyeOf(layer, a, 0, k)), t);
  };
  /** An area look's liquids, poured into its areas: `per` doses each, where it lays its pools. */
  const layAreaLiquids = (fluid: FluidSimulation, layer: number, areas: readonly PlateArea[], per: number) => {
    for (const a of areas) for (let i = 0; i < per; i++) {
      const p = pointInArea(a, GRID_SIZE, DICE.lay, 0.8);
      doseArea(fluid, layer, a, p.x, p.y, 1.2);
    }
  };
  /** One of a hand-off's palette pours on an area look: into an area, in its dye, with its liquid. */
  const pourIntoArea = (fluid: FluidSimulation, layer: number, areas: readonly PlateArea[], styles: string[]) => {
    const area = pickArea(areas, DICE.lay);
    const at = pointInArea(area, GRID_SIZE, DICE.lay, 0.7);
    const rx = Math.floor(at.x), ry = Math.floor(at.y);
    const color = areaColor(layer, area);
    fluid.autoInject(DICE.lay.pick(styles) ?? 'drop', rx, ry, 8.0, color.r, color.g, color.b, 0.5, false, musicDyeIn(area));
    fluid.addTemp(rx, ry, 1.2);
    doseArea(fluid, layer, area, rx, ry, 0.8);
  };
  /**
   * One note of the melody, let go as a drop (lib/melodyWalk.ts, PLAN
   * 24.3-place): a real dropper drop of the look's dye at the place its pitch
   * names, with a dose of the look's liquid (or the line's own, Oil and Water's
   * oil) where it lands, so neighbours merge or hold apart as the liquids do.
   * `gain` is Melody Walk; a harder note is a bigger drop. The dye is held
   * under the look's fill as every music pour is (`room`, the regulator of
   * PLAN 28d-A); the liquid has its own headroom (pourLiquid).
   */
  const layMelodyDrop = (fluid: FluidSimulation, layer: number, d: MelodyDrop, line: MelodyLine, gain: number, room: number, liquid?: string, tool?: VoiceTool) => {
    const x = Math.max(1, Math.min(GRID_SIZE - 2, Math.round(d.x * GRID_SIZE)));
    const y = Math.max(1, Math.min(GRID_SIZE - 2, Math.round(d.y * GRID_SIZE)));
    const vol = gain * (0.3 + 0.7 * d.strength * d.strength);
    // The pitch walks the line's dyes, low to high; a line with none walks the look's working set.
    const dyes = line.dyes && line.dyes.length > 0 ? line.dyes : harmonyOf(layer);
    const c = harmonyCycle(dyes, d.along * (dyes.length - 1));
    if (room > 0.001) {
      if (!tool || tool === 'dropper') fluid.autoInject('drop', x, y, 4.5 * vol * room, c.r, c.g, c.b, 0.5);
      else fluid.autoInject(tool, x, y, 4.5 * vol * room, c.r, c.g, c.b, 0.5);
    }
    fluid.addTemp(x, y, 0.5 * vol);
    if (liquid) pourLiquid(fluid, liquid, x, y, vol);
    else if (line.liquid) pourLiquid(fluid, line.liquid, x, y, vol);
    else doseLiquid(fluid, liquidsOf(layer), x, y, vol);
  };
  /** Pour into an area: its own liquid while the bottles are the look's, else one of the bottles picked. */
  const doseArea = (fluid: FluidSimulation, layer: number, a: PlateArea, x: number, y: number, strength: number) => {
    if (areaBottlesRef.current || (layer >= 1 && backDyesRef.current)) pourLiquid(fluid, a.liquid, x, y, strength);
    else doseLiquid(fluid, liquidsOf(layer), x, y, strength);
  };
  // Keep Full's hand (PLAN 18a-22, sim/keepFull.ts): built once, as everything it reads is a ref.
  const keepFullRef = box(keepFullState({ areasOf, areaColor, harmonyOf, liquidsOf }));
  /**
   * The working harmony for the current contract: the sequencer's window if
   * it set one, else the hue journey's window (one dye short of the contract,
   * so the walk is visible, and at most WORKING_DYES), else the whole set.
   */
  const harmonyFromContract = (contract: number[], journeyOn: boolean): number[] => {
    const pw = paletteWindowRef.current;
    const lead = pw.lead + journeyRef.current.lead;
    if (pw.size !== null) return windowOf(contract, pw.size, lead);
    if (journeyOn && contract.length >= 3) return windowOf(contract, dyesOnPlate(contract.length, true), lead);
    return contract.length <= WORKING_DYES ? windowOf(contract, null, lead) : harmonyWithin(contract);
  };
  /** A slug's scatter, drawn from the plate's music stream as the kick's bloom was. */
  const musicDice = () => DICE.music.float();
  /** The hands' lay options, refilled each step (no object a frame). */
  const layOptsRef = box<LayOptions>({ dice: musicDice, plate: null });
  /*
    A plate's sink for the music's cords (PLAN 38v-1): the area cords' own
    (sim/tools.ts areaSink) with a dropper and a dose. A dropper's drop is laid
    as every colour drop is (FluidSimulation.autoInject), in the look's own
    pour style while it pours and as a drop when a hit lets one go; on the
    sparse dark looks a held pour lays drops, not a spray's mist (28d-A, as the
    music's stream always did), and on a clear carrier's phase layer
    (Ferro Maze) it lays no dye at all. A slug's dose pours the bottle's own
    liquid: the area's, or one of the look's bench on the whole plate.
  */
  const layerOf = (af: FluidSimulation): number => {
    const i = fluidsRef.current.indexOf(af);
    return i >= 0 ? i : activeLayerRef.current;
  };
  const musicSink = (af: FluidSimulation, base: AreaSink): AreaSink => ({
    ...base,
    drop: (x, y, amount, c, slug) => {
      const st = settingsRef.current;
      if (af.seedMean === 0 && (st.phaseAmount ?? 0) > 0.002) return;
      const layer = layerOf(af);
      let style = slug ? 'drop' : (DICE.music.pick(stylesOf(layer)) ?? 'drop');
      if (!slug && (style === 'spray' || style === 'splatter')
        && isSparseDark(st.lampGround, dyeLookTarget(af.seedMean, st.dyeBudget ?? 0.85, af.seedBudget))) style = 'drop';
      af.autoInject(style, Math.round(x), Math.round(y), amount, c.r, c.g, c.b, Math.min(1, amount / 5));
      if (slug) musicDropsRef.current.push({ x, y });
    },
    dose: (x, y, strength, area) => {
      const layer = layerOf(af);
      if (area) doseArea(af, layer, area, x, y, strength);
      else doseLiquid(af, liquidsOf(layer), x, y, strength);
    },
    // The dish has one list of bubbles, whichever plate the hand works (57-25).
    stone: (x, y, gas) => bubblesRef.current.feedStone(x, y, gas),
    // Air on a fire: the same puff wakes a coal under it and bends the flames near it (lib/fireLamp.ts, PLAN 62-2).
    blow: base.blow && ((x, y, r, dx, dy, share) => {
      base.blow!(x, y, r, dx, dy, share);
      if ((settingsRef.current.fireLamp ?? 0) > 0.001) windOnFire(clocks.fire, x / af.size, y / af.size, dx, dy, share);
    }),
  });

  return {
    noise2D, harmonyOf, stylesOf, liquidsOf, areasOf, areaDyeOf, heldBottle, areaColor, layAreaLiquids, pourIntoArea,
    layMelodyDrop, doseArea, keepFullRef, harmonyFromContract, musicDice, layOptsRef, musicSink,
  };
}

/** What `makePalette` gives back. */
export type Palette = ReturnType<typeof makePalette>;
