import type { VisualizerSettings } from '../../types';
import { tillerReadout } from '../../lib/videoLoopPlay';
import { CameraTiller, TrapButton } from '../ui/CameraTiller';
import { TipPad } from '../ui/TipPad';

/**
 * The Motion sheet's pads (PLAN 18a-13j, 59-19c): the Tip pad when Tilt is off,
 * and, while Video Feedback is up, the camera's tiller and Trap button right
 * under it so a thumb on Motion can steer the loop too. Lives beside
 * `PhoneStage.tsx` so that file stays under its size bar.
 */
export function PhoneTipOrTiller({ settings, onSetting, tiltOn }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  tiltOn: boolean;
}) {
  const feedbackOn = (settings.feedback ?? 0) > 0.001;
  return (
    <>
      {!tiltOn && (
        <div className="mt-3 flex items-center gap-4" data-testid="phone-tip">
          <TipPad settings={settings} onSetting={onSetting} size={128} testId="phone-tip-pad" />
          <p className="min-w-0 text-[13px] leading-snug text-muted">Drag the dot toward an edge and the liquid runs there. Let go and the dish lies flat, and the liquid sloshes back.</p>
        </div>
      )}
      {feedbackOn && (
        <div className="mt-3 flex items-center gap-4" data-testid="phone-motion-tiller-row">
          <CameraTiller settings={settings} onSetting={onSetting} size={128} testId="phone-motion-tiller" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <TrapButton settings={settings} onSetting={onSetting} testId="phone-motion-trap" className="w-full" />
            <p className="font-mono text-[12px] text-faint" data-testid="phone-motion-tiller-readout">
              {tillerReadout(settings.feedbackZoom, settings.feedbackTurn)}
            </p>
            <p className="text-[12px] leading-snug text-muted">Drag to turn and zoom the feedback camera; double-tap to centre.</p>
          </div>
        </div>
      )}
    </>
  );
}
