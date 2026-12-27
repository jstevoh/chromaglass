import { Slider } from '../ui';
import { CameraTiller, TrapButton } from '../ui/CameraTiller';
import { tillerReadout } from '../../lib/videoLoopPlay';
import { pinSlider } from './PhoneUi';
import type { VisualizerSettings } from '../../types';

/*
  Every dial of the loop, in the order a hand reaches for them. The phone's
  Looks sheet leaves out the ones marked `more`, because its Settings holds
  them a tap away; the remote has no Settings of its own, so it draws them all
  (`all`, PLAN 35c-8: it had six of the thirteen, and the other seven could not
  be reached from it).
*/
const DIALS = [
  { key: 'feedbackZoom', label: 'Loop Zoom', rest: 0.9, step: 0.005, id: 'zoom', more: false },
  { key: 'feedbackTurn', label: 'Loop Turn', rest: 8, step: 0.5, id: 'turn', more: false },
  { key: 'feedbackDelay', label: 'Loop Delay', rest: 0.08, step: 0.001, id: 'delay', more: false },
  { key: 'feedbackPeaking', label: 'Loop Peaking', rest: 0, step: 0.05, id: 'peaking', more: false },
  { key: 'feedbackKey', label: 'Loop Key', rest: 0.6, step: 0.01, id: 'key', more: false },
  { key: 'feedbackGlass', label: 'Half Mirror', rest: 0, step: 0.05, id: 'glass', more: false },
  { key: 'feedbackGlassTurn', label: 'Mirror Turn', rest: 0, step: 1, id: 'glass-turn', more: true },
  { key: 'feedbackEdge', label: 'Loop Edge', rest: 0, step: 0.05, id: 'edge', more: true },
  { key: 'feedbackShiftX', label: 'Loop Slide', rest: 0, step: 0.005, id: 'slide', more: true },
  { key: 'feedbackShiftY', label: 'Loop Lift', rest: 0, step: 0.005, id: 'lift', more: true },
  { key: 'feedbackFocus', label: 'Loop Blur', rest: 1, step: 0.1, id: 'blur', more: true },
  { key: 'feedbackContrast', label: 'Loop Contrast', rest: 0, step: 0.05, id: 'contrast', more: true },
  { key: 'feedbackGain', label: 'Loop Gain', rest: 1.02, step: 0.01, id: 'gain', more: true },
  { key: 'feedbackHue', label: 'Loop Hue', rest: 7, step: 0.5, id: 'hue', more: true },
] as const;

/**
 * Video Feedback on the phone's Looks sheet (PLAN 59-19): the desk section's
 * settings (settings/VideoLoopSection.tsx) through the same ranges and
 * readouts. The dials after the first show only while the loop is up.
 */
export function PhoneVideoLoop({ settings, onSetting, all = false, disabled = false }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** Every dial, for the remote; without it, the six a thumb plays. */
  all?: boolean;
  /** Grey and switch off every control when the remote has no live show. */
  disabled?: boolean;
}) {
  const amount = settings.feedback ?? 0;
  return (
    <div className="mt-3" data-testid="phone-video-loop">
      <Slider label="Video Feedback" value={amount} {...pinSlider('feedback', amount)} step={0.05} onChange={v => onSetting({ feedback: v })} touch disabled={disabled} testId="phone-feedback-amount" />
      {amount > 0.001 && (
        <div className="mb-3 flex items-center gap-4" data-testid="phone-feedback-play">
          <CameraTiller settings={settings} onSetting={onSetting} size={128} disabled={disabled} testId="phone-feedback-tiller" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <TrapButton settings={settings} onSetting={onSetting} disabled={disabled} testId="phone-feedback-trap" className="w-full" />
            <p className="font-mono text-[12px] text-faint" data-testid="phone-feedback-tiller-readout">
              {tillerReadout(settings.feedbackZoom, settings.feedbackTurn)}
            </p>
            <p className="text-[12px] leading-snug text-dim">Drag to turn and zoom the camera; double-tap to centre. Trap holds the loop alone.</p>
          </div>
        </div>
      )}
      {amount > 0.001 && DIALS.filter(d => all || !d.more).map(d => {
        const v = settings[d.key] ?? d.rest;
        return <Slider key={d.key} label={d.label} value={v} {...pinSlider(d.key, v)} step={d.step} onChange={n => onSetting({ [d.key]: n })} touch disabled={disabled} testId={`phone-feedback-${d.id}`} />;
      })}
      <p className="-mt-3 text-[12px] leading-snug text-dim">A camera films the wall and its picture goes back on it: the liquid draws tunnels, spirals and mazes of itself.</p>
    </div>
  );
}
