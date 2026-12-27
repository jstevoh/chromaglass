import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';
import type { VisualizerSettings } from '../../types';

/** The four machines, each with its dials while it is up. The ones marked `more` are the remote's (`all`): the phone has them in its Settings, and the remote has no Settings (PLAN 35c-8). */
const MACHINES = [
  { key: 'tape', label: 'Worn Tape', step: 0.05, dials: [
    { key: 'tapeTear', label: 'Tape Tear', rest: 0.35, step: 0.05, more: false },
    { key: 'tapeSmear', label: 'Colour Smear', rest: 0.6, step: 0.05, more: false },
    { key: 'tapeSnow', label: 'Tape Snow', rest: 0.3, step: 0.05, more: false },
    { key: 'tapeRoll', label: 'Tape Roll', rest: 0, step: 0.01, more: true },
    { key: 'tapeLines', label: 'Tube Lines', rest: 0.4, step: 0.05, more: true },
  ] },
  { key: 'glitch', label: 'Lost Sync', step: 0.05, dials: [] },
  { key: 'colorizer', label: 'Colouriser', step: 0.05, dials: [
    { key: 'colorizerBands', label: 'Colour Steps', rest: 7, step: 1, more: false },
    { key: 'colorizerTurn', label: 'Colour Turn', rest: 0, step: 1, more: false },
  ] },
  { key: 'raster', label: 'Scan Relief', step: 0.05, dials: [
    { key: 'rasterLines', label: 'Relief Lines', rest: 90, step: 1, more: false },
    { key: 'rasterHeight', label: 'Relief Height', rest: 0.2, step: 0.01, more: false },
    { key: 'rasterSmooth', label: 'Relief Smooth', rest: 0, step: 0.05, more: false },
  ] },
] as const;

/**
 * Analogue Video on the phone's Looks sheet and the remote (PLAN 59-19b): the
 * desk section's settings (settings/VideoSignalSection.tsx) through the same
 * ranges and readouts. A machine's own dials show only while it is up.
 */
export function PhoneVideoSignal({ settings, onSetting, all = false, disabled = false }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** Every dial, for the remote. */
  all?: boolean;
  /** Grey and switch off every control when the remote has no live show. */
  disabled?: boolean;
}) {
  return (
    <div className="mt-3" data-testid="phone-video-signal">
      {MACHINES.map(m => {
        const amount = settings[m.key] ?? 0;
        return (
          <div key={m.key}>
            <Slider label={m.label} value={amount} {...pinSlider(m.key, amount)} step={m.step} onChange={v => onSetting({ [m.key]: v })} touch disabled={disabled} testId={`phone-signal-${m.key}`} />
            {amount > 0.001 && m.dials.filter(d => all || !d.more).map(d => {
              const v = settings[d.key] ?? d.rest;
              return <Slider key={d.key} label={d.label} value={v} {...pinSlider(d.key, v)} step={d.step} onChange={n => onSetting({ [d.key]: n })} touch disabled={disabled} testId={`phone-signal-${d.key}`} />;
            })}
          </div>
        );
      })}
      <p className="-mt-3 text-[12px] leading-snug text-dim">Old video machines on the picture: a worn tape, a broken signal, a colouriser, and scan lines the light lifts into a landscape.</p>
    </div>
  );
}
