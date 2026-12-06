import { Slider } from '../ui';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import { askRingsFire } from '../../lib/ringsFire';
import { VORTEX_ON_HOLD } from '../../lib/vortexHold';
import type { VisualizerSettings } from '../../types';

/**
 * The Vortex Rings look's controls on the phone (PLAN 56-1b), the desk's own
 * (settings/MotionSections.tsx) shared, not forked: Fire, Hold, Edge, Ring
 * Speed, Collision Angle, Spin Light and the two rings' dyes. Shown while
 * the look's rings are on.
 */
export function PhoneVortex({ settings, onSetting, onFire = askRingsFire }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** Fire the rings: on the show's own screen at once, from a remote through its action. */
  onFire?: () => void;
}) {
  // On hold (lib/vortexHold.ts, PLAN 56-1k): not drawn.
  if (VORTEX_ON_HOLD || (settings.vortexRings ?? 0) < 0.5) return null;
  const pin = (k: keyof VisualizerSettings, val: number) => {
    const r = PIN_RANGE.get(k);
    const min = r?.min ?? 0;
    const max = r?.max ?? 1;
    return { min, max, display: readSetting(k, val, min, max), midiKey: `setting:${k}` };
  };
  const held = (settings.vortexHold ?? 0) > 0.5;
  const v = (k: keyof VisualizerSettings, d: number) => (settings[k] as number | undefined) ?? d;
  return (
    <div className="mt-3" data-testid="phone-vortex">
      <div className="flex gap-2">
        <button onClick={onFire} data-testid="phone-vortex-fire"
          className="min-h-11 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[13px] text-text-2 active:bg-active">
          Fire
        </button>
        <button onClick={() => onSetting({ vortexHold: held ? 0 : 1 })} aria-pressed={held} data-testid="phone-vortex-hold"
          className={`min-h-11 flex-1 rounded-lg border px-3 py-2 text-[13px] active:bg-active ${held ? 'border-accent bg-accent/15 text-text' : 'border-white/10 bg-white/5 text-text-2'}`}>
          Hold
        </button>
      </div>
      <Slider label="Edge" value={v('vortexEdge', 0.88)} {...pin('vortexEdge', v('vortexEdge', 0.88))} step={0.01}
        onChange={(x) => onSetting({ vortexEdge: x })} touch testId="phone-vortex-edge" />
      <Slider label="Ring Speed" value={v('vortexSpeed', 1)} {...pin('vortexSpeed', v('vortexSpeed', 1))} step={0.05}
        onChange={(x) => onSetting({ vortexSpeed: x })} touch testId="phone-vortex-speed" />
      <Slider label="Collision Angle" value={v('vortexAngle', 0)} {...pin('vortexAngle', v('vortexAngle', 0))} step={1}
        onChange={(x) => onSetting({ vortexAngle: x })} touch testId="phone-vortex-angle" />
      <Slider label="Spin Light" value={v('vortexLight', 1)} {...pin('vortexLight', v('vortexLight', 1))} step={0.05}
        onChange={(x) => onSetting({ vortexLight: x })} touch testId="phone-vortex-light" />
      <Slider label="Ring Dye A" value={v('vortexHueA', 325)} {...pin('vortexHueA', v('vortexHueA', 325))} step={5}
        onChange={(x) => onSetting({ vortexHueA: x })} touch testId="phone-vortex-hue-a" />
      <Slider label="Ring Dye B" value={v('vortexHueB', 190)} {...pin('vortexHueB', v('vortexHueB', 190))} step={5}
        onChange={(x) => onSetting({ vortexHueB: x })} touch testId="phone-vortex-hue-b" />
    </div>
  );
}
