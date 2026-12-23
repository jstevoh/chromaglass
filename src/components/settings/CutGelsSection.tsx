import { Shapes } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { CUT_KINDS } from '../../lib/cutGels';
import { settingDisabledReason } from '../../lib/settingGate';
import { Info } from '../Info';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Cut Gels (PLAN 59-20, lib/cutGels.ts): pieces of gel and card a hand moves
  on the glass. The phone's Looks sheet draws the ones a thumb plays from the
  same list (phone/PhoneCutGels.tsx).
*/
export const CutGelsSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  const kind = CUT_KINDS.find(k => k.id === settings.cutKind) ?? CUT_KINDS[0];
  return (
    <>
    {keep('cutgels') && (
    <section id="settings-cutgels" className={`${CARD} ${shown('cutgels') ? GRID : 'hidden'} ${focusSection === 'cutgels' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('cutgels')} data-section="cutgels">
      <h3 className={TITLE}>
        <Shapes size={12} /> Cut Gels
      </h3>
      <Info>
        Pieces of coloured gel, or black card with holes in it, lying on the glass and moved by hand while the lamp shines through. Gel takes colour out of the light, so two pieces crossed make a third colour, and a piece lifted off the glass goes soft and large. Cut Kick, Cut Snare and Cut Hats rest at 0 and are there for patch cords to play.
      </Info>
      <label className="mb-3 flex items-center gap-2 text-[12px] text-white/60">
        <span className="w-28 shrink-0">Pieces</span>
        <select
          value={kind.id}
          onChange={(e) => onUpdate({ cutKind: e.target.value })}
          className="flex-1 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-white/85"
          data-testid="cut-kind"
          title={kind.hint}
        >
          {CUT_KINDS.map(k => <option key={k.id} value={k.id} title={k.hint}>{k.name}</option>)}
        </select>
      </label>
      <Slider label="Cut Gels" value={settings.cutGels ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutGels: v })} settingKey="cutGels" />
      <Slider label="Cut Speed" disabled={settingDisabledReason('cutSpeed', settings)} value={settings.cutSpeed ?? 1} min={0} max={4} step={0.05}
        onChange={(v: number) => onUpdate({ cutSpeed: v })} settingKey="cutSpeed" />
      <Slider label="Cut Count" disabled={settingDisabledReason('cutCount', settings)} value={settings.cutCount ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutCount: v })} settingKey="cutCount" />
      <Slider label="Cut Size" disabled={settingDisabledReason('cutSize', settings)} value={settings.cutSize ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutSize: v })} settingKey="cutSize" />
      <Slider label="Cut Colour" disabled={settingDisabledReason('cutHue', settings)} value={settings.cutHue ?? 30} min={0} max={360} step={5}
        onChange={(v: number) => onUpdate({ cutHue: v })} settingKey="cutHue" />
      <Slider label="Cut Colour Spread" disabled={settingDisabledReason('cutSpread', settings)} value={settings.cutSpread ?? 1} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutSpread: v })} settingKey="cutSpread" />
      <Slider label="Cut Liquid" disabled={settingDisabledReason('cutLiquid', settings)} value={settings.cutLiquid ?? 1} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutLiquid: v })} settingKey="cutLiquid" />
      <Slider label="Cut Lift" disabled={settingDisabledReason('cutLift', settings)} value={settings.cutLift ?? 0.15} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutLift: v })} settingKey="cutLift" />
      <Slider label="Cut Kick" disabled={settingDisabledReason('cutKick', settings)} value={settings.cutKick ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutKick: v })} settingKey="cutKick" />
      <Slider label="Cut Snare" disabled={settingDisabledReason('cutSnare', settings)} value={settings.cutSnare ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutSnare: v })} settingKey="cutSnare" />
      <Slider label="Cut Hats" disabled={settingDisabledReason('cutHats', settings)} value={settings.cutHats ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ cutHats: v })} settingKey="cutHats" />
    </section>
    )}
    </>
  );
};
