import { Slider } from '../ui';
import { pinSlider } from './PhoneUi';
import { settingDisabledReason } from '../../lib/settingGate';
import { DRAWN_KINDS } from '../../lib/drawn';
import type { VisualizerSettings } from '../../types';

/**
 * Drawn Light on the phone's Looks sheet (PLAN 59-20): the desk's list of
 * figures and its dials (settings/DrawnSection.tsx), cut to what a thumb
 * plays. The figure and its light are always here, so one can be laid over any
 * look; the rest come with it once it is up, less the ones its figure has no use for. The glow and the three parts,
 * which patch cords play, are in Settings on the phone as on the desk.
 */
export function PhoneDrawn({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  const light = settings.drawnLight ?? 0;
  const speed = settings.drawnSpeed ?? 1, count = settings.drawnCount ?? 0.5, size = settings.drawnSize ?? 0.5;
  const hue = settings.drawnHue ?? 30, spread = settings.drawnSpread ?? 1, twist = settings.drawnTwist ?? 0.5;
  const ground = settings.drawnGround ?? 0, liquid = settings.drawnLiquid ?? 0;
  return (
    <div className="mt-3" data-testid="phone-drawn">
      <label className="mb-3 flex flex-col gap-1 text-[12px] text-dim">
        <span className="text-[13px] font-medium text-text">Drawn Light</span>
        <select
          value={settings.drawnKind ?? 'shapes'}
          onChange={e => onSetting({ drawnKind: e.target.value })}
          className="h-11 min-w-0 rounded-lg border border-border-strong bg-elevated px-2 text-[16px] text-text"
          data-testid="phone-drawn-kind"
          aria-label="Drawn figure"
        >
          {DRAWN_KINDS.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </label>
      <Slider label="Drawn Light" value={light} {...pinSlider('drawnLight', light)} step={0.05} onChange={v => onSetting({ drawnLight: v })} touch testId="phone-drawn-light" />
      {light > 0 && (
        <>
          <Slider label="Drawn Speed" value={speed} {...pinSlider('drawnSpeed', speed)} step={0.05} onChange={v => onSetting({ drawnSpeed: v })} touch testId="phone-drawn-speed" />
          <Slider label="Drawn Count" value={count} {...pinSlider('drawnCount', count)} step={0.05} onChange={v => onSetting({ drawnCount: v })} touch testId="phone-drawn-count" />
          <Slider label="Drawn Size" value={size} {...pinSlider('drawnSize', size)} step={0.05} onChange={v => onSetting({ drawnSize: v })} touch testId="phone-drawn-size" />
          <Slider label="Drawn Colour" value={hue} {...pinSlider('drawnHue', hue)} step={5} onChange={v => onSetting({ drawnHue: v })} touch testId="phone-drawn-hue" />
          <Slider label="Drawn Colour Spread" value={spread} {...pinSlider('drawnSpread', spread)} step={0.05} onChange={v => onSetting({ drawnSpread: v })} touch testId="phone-drawn-spread" />
          <Slider label="Drawn Ground" value={ground} {...pinSlider('drawnGround', ground)} step={0.05} onChange={v => onSetting({ drawnGround: v })} touch testId="phone-drawn-ground" />
          {!settingDisabledReason('drawnLiquid', settings) && <Slider label="Drawn Liquid" value={liquid} {...pinSlider('drawnLiquid', liquid)} step={0.05} onChange={v => onSetting({ drawnLiquid: v })} touch testId="phone-drawn-liquid" />}
          {!settingDisabledReason('drawnTwist', settings) && <Slider label="Drawn Twist" value={twist} {...pinSlider('drawnTwist', twist)} step={0.05} onChange={v => onSetting({ drawnTwist: v })} touch testId="phone-drawn-twist" />}
        </>
      )}
      <p className="-mt-3 text-[12px] leading-snug text-dim">A second projector over the liquid: shapes, lasers and tunnels, with the liquid round them or inside them.</p>
    </div>
  );
}
