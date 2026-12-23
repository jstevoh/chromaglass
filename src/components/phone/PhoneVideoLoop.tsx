import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';
import type { VisualizerSettings } from '../../types';

/** What a thumb plays of the loop, in the order a hand reaches for them; the rest (slide, blur, contrast, gain, hue, the mirror's turn) is in Settings, on the phone as on the desk. */
const DIALS = [
  { key: 'feedbackZoom', label: 'Loop Zoom', rest: 0.9, step: 0.005, id: 'zoom' },
  { key: 'feedbackTurn', label: 'Loop Turn', rest: 8, step: 0.5, id: 'turn' },
  { key: 'feedbackDelay', label: 'Loop Delay', rest: 0.08, step: 0.001, id: 'delay' },
  { key: 'feedbackPeaking', label: 'Loop Peaking', rest: 0, step: 0.05, id: 'peaking' },
  { key: 'feedbackKey', label: 'Loop Key', rest: 0.6, step: 0.01, id: 'key' },
  { key: 'feedbackGlass', label: 'Half Mirror', rest: 0, step: 0.05, id: 'glass' },
] as const;

/**
 * Video Feedback on the phone's Looks sheet (PLAN 59-19): the desk section's
 * settings (settings/VideoLoopSection.tsx) through the same ranges and
 * readouts. The dials after the first show only while the loop is up.
 */
export function PhoneVideoLoop({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  const amount = settings.feedback ?? 0;
  return (
    <div className="mt-3" data-testid="phone-video-loop">
      <Slider label="Video Feedback" value={amount} {...pinSlider('feedback', amount)} step={0.05} onChange={v => onSetting({ feedback: v })} touch testId="phone-feedback-amount" />
      {amount > 0.001 && DIALS.map(d => {
        const v = settings[d.key] ?? d.rest;
        return <Slider key={d.key} label={d.label} value={v} {...pinSlider(d.key, v)} step={d.step} onChange={n => onSetting({ [d.key]: n })} touch testId={`phone-feedback-${d.id}`} />;
      })}
      <p className="-mt-3 text-[12px] leading-snug text-dim">A camera films the wall and its picture goes back on it: the liquid draws tunnels, spirals and mazes of itself.</p>
    </div>
  );
}
