import { Repeat } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { settingDisabledReason } from '../../lib/settingGate';
import { tillerReadout } from '../../lib/videoLoopPlay';
import { Info } from '../Info';
import { CameraTiller, TrapButton } from '../ui/CameraTiller';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Video Feedback (PLAN 59-19, docs/filters-plan.md E1): the camera on the
  wall. A section of its own because it is an instrument with its own knobs,
  the camera's and the screen's, and is played: most of what a loop does it
  does in a narrow band of each. The phone's Looks sheet draws the ones a thumb
  plays (phone/PhoneVideoLoop.tsx).
*/
export const VideoLoopSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>
    {keep('videoloop') && (
    <section id="settings-videoloop" className={`${CARD} ${shown('videoloop') ? GRID : 'hidden'} ${focusSection === 'videoloop' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('videoloop')} data-section="videoloop">
      <h3 className={TITLE}>
        <Repeat size={12} /> Video Feedback
      </h3>
      <Info>
        A camera pointed at the wall it is shown on, so the plate is filmed with its own picture round it. Every trip round the loop comes back a little smaller, turned, blurred and recoloured, and the liquid draws tunnels, spirals and, with the screen&apos;s peaking up, mazes. The liquid covers the loop where it is bright (Loop Key): take the key to the end and the liquid is cut out, and what is in the loop lives on by itself.
      </Info>
      <Slider label="Video Feedback" value={settings.feedback ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ feedback: v })} settingKey="feedback" />
      <div className="col-span-full flex items-center gap-3">
        <CameraTiller
          settings={settings}
          onSetting={onUpdate}
          size={84}
          disabled={!!settingDisabledReason('feedbackZoom', settings)}
          testId="videoloop-tiller"
        />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <TrapButton
            settings={settings}
            onSetting={onUpdate}
            disabled={!!settingDisabledReason('feedbackKey', settings)}
            testId="videoloop-trap"
          />
          <p className="font-mono text-[12px] text-faint" data-testid="videoloop-tiller-readout">
            {tillerReadout(settings.feedbackZoom, settings.feedbackTurn)}
          </p>
          <p className="text-[12px] leading-snug text-muted">
            Drag to turn and zoom the camera; double-click to centre. Trap cuts the live plate out so the loop lives on by itself.
          </p>
        </div>
      </div>
      <Slider label="Loop Zoom" disabled={settingDisabledReason('feedbackZoom', settings)} value={settings.feedbackZoom ?? 0.9} min={0.6} max={1.25} step={0.005}
        onChange={(v: number) => onUpdate({ feedbackZoom: v })} settingKey="feedbackZoom" />
      <Slider label="Loop Turn" disabled={settingDisabledReason('feedbackTurn', settings)} value={settings.feedbackTurn ?? 8} min={-180} max={180} step={0.5}
        onChange={(v: number) => onUpdate({ feedbackTurn: v })} settingKey="feedbackTurn" />
      <Slider label="Loop Slide" disabled={settingDisabledReason('feedbackShiftX', settings)} value={settings.feedbackShiftX ?? 0} min={-0.25} max={0.25} step={0.005}
        onChange={(v: number) => onUpdate({ feedbackShiftX: v })} settingKey="feedbackShiftX" />
      <Slider label="Loop Lift" disabled={settingDisabledReason('feedbackShiftY', settings)} value={settings.feedbackShiftY ?? 0} min={-0.25} max={0.25} step={0.005}
        onChange={(v: number) => onUpdate({ feedbackShiftY: v })} settingKey="feedbackShiftY" />
      <Slider label="Loop Delay" disabled={settingDisabledReason('feedbackDelay', settings)} value={settings.feedbackDelay ?? 0.08} min={0.017} max={0.4} step={0.001}
        onChange={(v: number) => onUpdate({ feedbackDelay: v })} settingKey="feedbackDelay" />
      <Slider label="Loop Blur" disabled={settingDisabledReason('feedbackFocus', settings)} value={settings.feedbackFocus ?? 1} min={0} max={10} step={0.1}
        onChange={(v: number) => onUpdate({ feedbackFocus: v })} settingKey="feedbackFocus" />
      <Slider label="Loop Peaking" disabled={settingDisabledReason('feedbackPeaking', settings)} value={settings.feedbackPeaking ?? 0} min={0} max={2} step={0.05}
        onChange={(v: number) => onUpdate({ feedbackPeaking: v })} settingKey="feedbackPeaking" />
      <Slider label="Loop Contrast" disabled={settingDisabledReason('feedbackContrast', settings)} value={settings.feedbackContrast ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ feedbackContrast: v })} settingKey="feedbackContrast" />
      <Slider label="Loop Gain" disabled={settingDisabledReason('feedbackGain', settings)} value={settings.feedbackGain ?? 1.02} min={0.5} max={1.5} step={0.01}
        onChange={(v: number) => onUpdate({ feedbackGain: v })} settingKey="feedbackGain" />
      <Slider label="Loop Hue" disabled={settingDisabledReason('feedbackHue', settings)} value={settings.feedbackHue ?? 7} min={-60} max={60} step={0.5}
        onChange={(v: number) => onUpdate({ feedbackHue: v })} settingKey="feedbackHue" />
      <Slider label="Loop Key" disabled={settingDisabledReason('feedbackKey', settings)} value={settings.feedbackKey ?? 0.6} min={-1} max={1} step={0.01}
        onChange={(v: number) => onUpdate({ feedbackKey: v })} settingKey="feedbackKey" />
      <Slider label="Half Mirror" disabled={settingDisabledReason('feedbackGlass', settings)} value={settings.feedbackGlass ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ feedbackGlass: v })} settingKey="feedbackGlass" />
      <Slider label="Mirror Turn" disabled={settingDisabledReason('feedbackGlassTurn', settings)} value={settings.feedbackGlassTurn ?? 0} min={-180} max={180} step={1}
        onChange={(v: number) => onUpdate({ feedbackGlassTurn: v })} settingKey="feedbackGlassTurn" />
      <Slider label="Loop Edge" disabled={settingDisabledReason('feedbackEdge', settings)} value={settings.feedbackEdge ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ feedbackEdge: v })} settingKey="feedbackEdge" />
    </section>
    )}
    </>
  );
};
