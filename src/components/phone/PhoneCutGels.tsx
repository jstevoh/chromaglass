import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';
import { settingDisabledReason } from '../../lib/settingGate';
import { CUT_KINDS } from '../../lib/cutGels';
import type { VisualizerSettings } from '../../types';

/* In the order a hand reaches for them. The Looks sheet leaves out the ones marked `more`, which its Settings holds a tap away; the remote has no Settings, so it draws them all. */
const DIALS = [
  { key: 'cutSpeed', label: 'Cut Speed', rest: 1, step: 0.05, more: false },
  { key: 'cutCount', label: 'Cut Count', rest: 0.5, step: 0.05, more: false },
  { key: 'cutSize', label: 'Cut Size', rest: 0.5, step: 0.05, more: false },
  { key: 'cutHue', label: 'Cut Colour', rest: 30, step: 5, more: false },
  { key: 'cutSpread', label: 'Cut Colour Spread', rest: 1, step: 0.05, more: false },
  { key: 'cutLiquid', label: 'Cut Liquid', rest: 1, step: 0.05, more: false },
  { key: 'cutLift', label: 'Cut Lift', rest: 0.15, step: 0.05, more: true },
  { key: 'cutKick', label: 'Cut Kick', rest: 0, step: 0.05, more: true },
  { key: 'cutSnare', label: 'Cut Snare', rest: 0, step: 0.05, more: true },
  { key: 'cutHats', label: 'Cut Hats', rest: 0, step: 0.05, more: true },
] as const;

/**
 * Cut Gels on the phone's Looks sheet (PLAN 59-20): the desk section's
 * settings (settings/CutGelsSection.tsx). The pieces and how much of them are
 * always here, so they can be laid over any look; the rest come with them.
 */
export function PhoneCutGels({ settings, onSetting, all = false, disabled = false }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** Every dial, for the remote. */
  all?: boolean;
  /** Grey and switch off every control when the remote has no live show. */
  disabled?: boolean;
}) {
  const amount = settings.cutGels ?? 0;
  return (
    <div className="mt-3" data-testid="phone-cut-gels">
      <label className="mb-3 flex flex-col gap-1 text-[12px] text-dim">
        <span className="text-[13px] font-medium text-text">Cut pieces</span>
        <select
          value={settings.cutKind ?? CUT_KINDS[0].id}
          disabled={disabled}
          onChange={e => onSetting({ cutKind: e.target.value })}
          className="h-11 min-w-0 rounded-lg border border-border-strong bg-elevated px-2 text-[16px] text-text disabled:opacity-65"
          data-testid="phone-cut-kind"
        >
          {CUT_KINDS.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </label>
      <Slider label="Cut Gels" value={amount} {...pinSlider('cutGels', amount)} step={0.05} onChange={v => onSetting({ cutGels: v })} touch disabled={disabled} testId="phone-cut-gels-amount" />
      {amount > 0.001 && DIALS.filter(d => (all || !d.more) && !settingDisabledReason(d.key, settings)).map(d => {
        const v = settings[d.key] ?? d.rest;
        return <Slider key={d.key} label={d.label} value={v} {...pinSlider(d.key, v)} step={d.step} onChange={n => onSetting({ [d.key]: n })} touch disabled={disabled} testId={`phone-${d.key}`} />;
      })}
      <p className="-mt-3 text-[12px] leading-snug text-dim">Coloured gel or black card on the glass, moved by hand while the lamp shines through.</p>
    </div>
  );
}
