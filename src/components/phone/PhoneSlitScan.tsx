import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';
import { settingDisabledReason } from '../../lib/settingGate';
import { SLIT_SHAPES } from '../../lib/slitScan';
import type { VisualizerSettings } from '../../types';

/* In the order a hand reaches for them. The Looks sheet leaves out the ones marked `more`, which its Settings holds a tap away; the remote has no Settings, so it draws them all. */
const DIALS = [
  { key: 'slitSpeed', label: 'Slit Speed', rest: 1, step: 0.05, more: false },
  { key: 'slitReach', label: 'Slit Reach', rest: 0.7, step: 0.05, more: false },
  { key: 'slitAt', label: 'Slit Place', rest: 0.5, step: 0.05, more: true },
  { key: 'slitSweep', label: 'Slit Sweep', rest: 0.5, step: 0.05, more: false },
  { key: 'slitTurn', label: 'Slit Turn', rest: 0, step: 0.05, more: false },
  { key: 'slitFlash', label: 'Slit Flash', rest: 0, step: 0.05, more: true },
  { key: 'slitGel', label: 'Slit Gel', rest: 0, step: 0.05, more: true },
  { key: 'slitShut', label: 'Slit Shutter', rest: 0, step: 0.05, more: true },
] as const;

/**
 * The slit-scan camera on the phone's Looks sheet (PLAN 59-20): the desk
 * section's settings (settings/SlitScanSection.tsx).
 */
export function PhoneSlitScan({ settings, onSetting, all = false, disabled = false }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** Every dial, for the remote. */
  all?: boolean;
  /** Grey and switch off every control when the remote has no live show. */
  disabled?: boolean;
}) {
  const amount = settings.slitScan ?? 0;
  return (
    <div className="mt-3" data-testid="phone-slit-scan">
      <label className="mb-3 flex flex-col gap-1 text-[12px] text-dim">
        <span className="text-[13px] font-medium text-text">Slit shape</span>
        <select
          value={settings.slitShape ?? SLIT_SHAPES[0].id}
          disabled={disabled}
          onChange={e => onSetting({ slitShape: e.target.value })}
          className="h-11 min-w-0 rounded-lg border border-border-strong bg-elevated px-2 text-[16px] text-text disabled:opacity-65"
          data-testid="phone-slit-shape"
        >
          {SLIT_SHAPES.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </label>
      <Slider label="Slit-Scan" value={amount} {...pinSlider('slitScan', amount)} step={0.05} onChange={v => onSetting({ slitScan: v })} touch disabled={disabled} testId="phone-slit-scan-amount" />
      {amount > 0.001 && DIALS.filter(d => (all || !d.more) && !settingDisabledReason(d.key, settings)).map(d => {
        const v = settings[d.key] ?? d.rest;
        return <Slider key={d.key} label={d.label} value={v} {...pinSlider(d.key, v)} step={d.step} onChange={n => onSetting({ [d.key]: n })} touch disabled={disabled} testId={`phone-${d.key}`} />;
      })}
      <p className="-mt-3 text-[12px] leading-snug text-dim">A camera films the liquid through a slit, and its film runs away from you as a tunnel.</p>
    </div>
  );
}
