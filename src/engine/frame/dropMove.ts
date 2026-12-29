/**
 * What a look does at the drop in the frame loop (PLAN 57-70; the moves
 * themselves are lib/dropMoves.ts).
 *
 * One `DropMoveState` per plate lives in `dropMoveRef` (engine/state.ts),
 * made once with `dropMoveNew`. Each active frame calls `step` once before
 * the solver's step loop — never once per solver step, so a frame that runs
 * two steps does not advance the ride twice — and passes the look's move,
 * amount and cover weight after faders and cords (`patch.layer(li)`). Every
 * move is stepped, `'none'` included, so a look changed mid-flood still gives
 * that liquid back at `FLOOD_ML_S`.
 *
 * Nothing is allocated per frame: the input record and each plate's scratch
 * settings copy are reused in place. While all three outputs are 0, `settings`
 * returns `base` unchanged and `hand` returns 0, so the solver sees today's
 * values bit for bit; the settings object itself is never written to.
 */
import { COVER_FULL_ML } from '../../lib/cover';
import { PIN_RANGE } from '../../lib/deskPins';
import { dropMoveNew, dropMoveStep, type DropMoveInput } from '../../lib/dropMoves';
import type { PatchBay } from '../../lib/sceneMap';
import type { VisualizerSettings } from '../../types';
import type { StepRefs } from './stepRefs';

const mlSpec = PIN_RANGE.get('liquidMl');
const stirSpec = PIN_RANGE.get('turbulenceScale');
const ML_MIN = mlSpec?.min ?? 1;
const ML_MAX = mlSpec?.max ?? 150;
const STIR_MIN = stirSpec?.min ?? 0;
const STIR_MAX = stirSpec?.max ?? 1;

export type DropMoveRefs = Pick<StepRefs, 'dropMoveRef' | 'songShapeRef' | 'songEventsRef' | 'barGridRef'>;

/** Per-frame drop move runner, made once inside `makeStep`. */
export function makeDropMove(refs: DropMoveRefs) {
  const { dropMoveRef, songShapeRef, songEventsRef, barGridRef } = refs;
  const scratch: VisualizerSettings[] = [];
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
        inp.move = layer.dropMove ?? 'none';
        inp.amount = layer.dropAmount ?? 1;
        inp.coverWeight = layer.coverWeight;
        dropMoveStep(st, inp);
      }
    },
    settings,
    wrap(patch: PatchBay): { layer(li: number): VisualizerSettings } {
      activePatch = patch;
      return wrapped;
    },
    hand(li: number): number {
      return dropMoveRef.current[li]?.out.hand ?? 0;
    },
  };
}
