/**
 * Mixer MIDI pad actions moved out of `App.tsx` (PLAN 19ai-8, size budget) so
 * `App()`'s action switch can add `lens-type` without growing `App.tsx`.
 * A type guard over `MixAction`, so `tsc` still proves exhaustiveness, and
 * explicit `case 'mix-fade-…': fadeRow('…')` arms so `rowfade` finds them in
 * `appSource`.
 */
import type { MixMover, MixSource } from '../lib/mixer';

export type MixAction =
  | 'mix-raise-led' | 'mix-raise-back' | 'mix-raise-film' | 'mix-raise-mark'
  | 'mix-raise-gel' | 'mix-raise-lumia'
  | 'mix-blend-led' | 'mix-blend-gel' | 'mix-blend-lumia'
  | 'mix-blend-back' | 'mix-blend-film' | 'mix-blend-mark'
  | 'mix-fade-led' | 'mix-fade-gel' | 'mix-fade-lumia' | 'mix-fade-front'
  | 'mix-fade-back' | 'mix-fade-film' | 'mix-fade-mark';

const RAISE_MOVERS: Partial<Record<MixAction, MixMover>> = {
  'mix-raise-led': 'led',
  'mix-raise-back': 'back',
  'mix-raise-film': 'film',
  'mix-raise-mark': 'mark',
  'mix-raise-gel': 'gel',
  'mix-raise-lumia': 'lumia',
};

const BLEND_MOVERS: Partial<Record<MixAction, MixMover>> = {
  'mix-blend-led': 'led',
  'mix-blend-gel': 'gel',
  'mix-blend-lumia': 'lumia',
  'mix-blend-back': 'back',
  'mix-blend-film': 'film',
  'mix-blend-mark': 'mark',
};

export function askMixAction(
  action: string,
  raiseMix: (m: MixMover) => void,
  stepBlend: (m: MixMover) => void,
  fadeRow: (s: MixSource) => void,
): action is MixAction {
  const k = action as MixAction;
  const r = RAISE_MOVERS[k];
  if (r) { raiseMix(r); return true; }
  const b = BLEND_MOVERS[k];
  if (b) { stepBlend(b); return true; }
  switch (action) {
    case 'mix-fade-led': fadeRow('led'); return true;
    case 'mix-fade-gel': fadeRow('gel'); return true;
    case 'mix-fade-lumia': fadeRow('lumia'); return true;
    case 'mix-fade-front': fadeRow('front'); return true;
    case 'mix-fade-back': fadeRow('back'); return true;
    case 'mix-fade-film': fadeRow('film'); return true;
    case 'mix-fade-mark': fadeRow('mark'); return true;
    default: return false;
  }
}