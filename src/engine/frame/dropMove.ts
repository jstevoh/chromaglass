/**
 * What a look does at the drop in the frame loop (PLAN 57-70; the moves
 * themselves are lib/dropMoves.ts).
 *
 * One `DropMoveState` per plate lives in `dropMoveRef` (engine/state.ts),
 * made once with `dropMoveNew`. Each active frame calls `step` once before
 * the solver's step loop — never once per solver step, so a frame that runs
 * two steps does not advance the ride twice — and passes the plate's own
 * `dropMove` and `dropAmount` from `platesScratchRef` (falling back to `patch.layer(li)` while a back plate
 * follows the front) alongside `layer.coverWeight` after faders and cords.
 * Those two keys are read from `platesScratchRef` rather than added to
 * `PER_LAYER` because `npm run panel` holds `PER_LAYER` to settings
 * `FluidSimulation.step` reads itself, and `frame/fold.ts` already fills
 * `platesScratchRef.current[1]` with `backLookRef.current.base(...)` every
 * frame. Every move is stepped, `'none'` included, so a look changed mid-flood
 * or mid-stir still gives that liquid or stir back at `FLOOD_ML_S` or
 * `STIR_DIAL_S`.
 *
 * Nothing is allocated per frame: the input record, each plate's scratch
 * settings copy and each plate's clamped hand lift are reused in place. While
 * all three outputs are 0, `settings` returns `base` unchanged and `hand`
 * returns 0, so the solver sees today's values bit for bit; the settings
 * object itself is never written to. When `liquidMl + out.liquidMl` hits the
 * dial cap (`ML_MAX`), `hand` scales with the liquid that was really added so
 * the cover glass does not lift for liquid the cap took away.
 */
import { COVER_FULL_ML, HAND_PA, weightPressure } from '../../lib/cover';
import { PIN_RANGE } from '../../lib/deskPins';
import { FLOOD_ML, dropMoveNew, dropMoveStep, type DropMoveInput } from '../../lib/dropMoves';
import type { PatchBay } from '../../lib/sceneMap';
import type { VisualizerSettings } from '../../types';
import type { StepRefs } from './stepRefs';

const mlSpec = PIN_RANGE.get('liquidMl');
const stirSpec = PIN_RANGE.get('turbulenceScale');
const ML_MIN = mlSpec?.min ?? 1;
const ML_MAX = mlSpec?.max ?? 150;
const STIR_MIN = stirSpec?.min ?? 0;
const STIR_MAX = stirSpec?.max ?? 1;

export type DropMoveRefs = Pick<StepRefs, 'dropMoveRef' | 'platesScratchRef' | 'songShapeRef' | 'songEventsRef' | 'barGridRef'>;

/** Per-frame drop move runner, made once inside `makeStep`. */
export function makeDropMove(refs: DropMoveRefs) {
  const { dropMoveRef, platesScratchRef, songShapeRef, songEventsRef, barGridRef } = refs;
  const scratch: VisualizerSettings[] = [];
  const hands: number[] = [];
  const inp: DropMoveInput = {
    move: 'none',
    amount: 1,
    time: 0,
    dt: 0,
    barSeconds: 2,
    section: 'quiet',
    lastDrop: null,
    events: null,
    coverWeight: 0,
  };
  let activePatch: PatchBay | null = null;
  const settings = (li: number, base: VisualizerSettings): VisualizerSettings => {
    const out = dropMoveRef.current[li]?.out;
    if (!out || (out.liquidMl === 0 && out.turbulenceScale === 0)) return base;
    const dst = (scratch[li] ??= {} as VisualizerSettings);
    Object.assign(dst, base);
    if (out.liquidMl !== 0) {
      const ml = Number.isFinite(base.liquidMl) ? base.liquidMl : COVER_FULL_ML;
      dst.liquidMl = Math.max(ML_MIN, Math.min(ML_MAX, ml + out.liquidMl));
    }
    if (out.turbulenceScale !== 0) {
      dst.turbulenceScale = Math.max(STIR_MIN, Math.min(STIR_MAX, (base.turbulenceScale ?? 0) + out.turbulenceScale));
    }
    return dst;
  };
  const wrapped = {
    layer(li: number): VisualizerSettings {
      return settings(li, activePatch!.layer(li));
    },
  };
  return {
    step(count: number, patch: PatchBay, dt: number): void {
      const states = dropMoveRef.current;
      const plates = platesScratchRef.current;
      const shape = songShapeRef.current.now;
      const bar = barGridRef.current.now;
      inp.time = shape.time;
      inp.dt = dt;
      inp.barSeconds = bar.period > 0 ? bar.period * bar.beats : 2;
      inp.section = shape.section;
      inp.lastDrop = shape.lastDrop;
      inp.events = songEventsRef.current;
      for (let li = 0; li < count; li++) {
        const st = (states[li] ??= dropMoveNew());
        const layer = patch.layer(li);
        const own = plates[li] ?? layer;
        inp.move = own.dropMove ?? 'none';
        inp.amount = own.dropAmount ?? 1;
        inp.coverWeight = layer.coverWeight;
        dropMoveStep(st, inp);
        const ml = Number.isFinite(layer.liquidMl) ? layer.liquidMl : COVER_FULL_ML;
        const added = st.out.liquidMl > 0 ? Math.max(0, Math.min(ML_MAX, ml + st.out.liquidMl) - ml) : 0;
        hands[li] = added > 0 ? -Math.min(1, added / FLOOD_ML) * weightPressure(layer.coverWeight) / HAND_PA : 0;
      }
      if (hands.length > count) hands.length = count;
    },
    settings,
    wrap(patch: PatchBay): { layer(li: number): VisualizerSettings } {
      activePatch = patch;
      return wrapped;
    },
    hand(li: number): number {
      const st = dropMoveRef.current[li];
      return st && st.out.hand !== 0 ? (hands[li] ?? 0) : 0;
    },
  };
}
