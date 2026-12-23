import { Shapes } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { DRAWN_KINDS } from '../../lib/drawn';
import { settingDisabledReason } from '../../lib/settingGate';
import { Info } from '../Info';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Drawn Light (PLAN 59-20, lib/drawn.ts): shapes, lasers and tunnels thrown
  over the liquid by a second projector. The phone's Looks sheet draws the
  ones a thumb plays from the same list (phone/PhoneDrawn.tsx).
*/
export const DrawnSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  const kind = DRAWN_KINDS.find(k => k.id === settings.drawnKind) ?? DRAWN_KINDS[0];
  return (
    <>
    {keep('drawn') && (
    <section id="settings-drawn" className={`${CARD} ${shown('drawn') ? GRID : 'hidden'} ${focusSection === 'drawn' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('drawn')} data-section="drawn">
      <h3 className={TITLE}>
        <Shapes size={12} /> Drawn Light
      </h3>
      <Info>
        A second projector over the liquid, throwing what no dish makes: flat shapes, laser light, tunnels. The liquid can show round the figure (Drawn Ground) or be what it is made of (Drawn Liquid). The Kick, Snare and Hats Parts rest at 0 and are there for patch cords to play.
      </Info>
      <label className="mb-3 flex items-center gap-2 text-[12px] text-white/60">
        <span className="w-28 shrink-0">Figure</span>
        <select
          value={kind.id}
          onChange={(e) => onUpdate({ drawnKind: e.target.value })}
          className="flex-1 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-white/85"
          data-testid="drawn-kind"
          title={kind.hint}
        >
          {DRAWN_KINDS.map(k => <option key={k.id} value={k.id} title={k.hint}>{k.name}</option>)}
        </select>
      </label>
      <Slider label="Drawn Light" value={settings.drawnLight ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnLight: v })} settingKey="drawnLight" />
      <Slider label="Drawn Speed" disabled={settingDisabledReason('drawnSpeed', settings)} value={settings.drawnSpeed ?? 1} min={0} max={4} step={0.05}
        onChange={(v: number) => onUpdate({ drawnSpeed: v })} settingKey="drawnSpeed" />
      <Slider label="Drawn Count" disabled={settingDisabledReason('drawnCount', settings)} value={settings.drawnCount ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnCount: v })} settingKey="drawnCount" />
      <Slider label="Drawn Size" disabled={settingDisabledReason('drawnSize', settings)} value={settings.drawnSize ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnSize: v })} settingKey="drawnSize" />
      <Slider label="Drawn Colour" disabled={settingDisabledReason('drawnHue', settings)} value={settings.drawnHue ?? 30} min={0} max={360} step={5}
        onChange={(v: number) => onUpdate({ drawnHue: v })} settingKey="drawnHue" />
      <Slider label="Drawn Colour Spread" disabled={settingDisabledReason('drawnSpread', settings)} value={settings.drawnSpread ?? 1} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnSpread: v })} settingKey="drawnSpread" />
      <Slider label="Drawn Ground" disabled={settingDisabledReason('drawnGround', settings)} value={settings.drawnGround ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnGround: v })} settingKey="drawnGround" />
      <Slider label="Drawn Liquid" disabled={settingDisabledReason('drawnLiquid', settings)} value={settings.drawnLiquid ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnLiquid: v })} settingKey="drawnLiquid" />
      <Slider label="Drawn Glow" disabled={settingDisabledReason('drawnGlow', settings)} value={settings.drawnGlow ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnGlow: v })} settingKey="drawnGlow" />
      <Slider label="Drawn Twist" disabled={settingDisabledReason('drawnTwist', settings)} value={settings.drawnTwist ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnTwist: v })} settingKey="drawnTwist" />
      <Slider label="Kick Part" disabled={settingDisabledReason('drawnKick', settings)} value={settings.drawnKick ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnKick: v })} settingKey="drawnKick" />
      <Slider label="Snare Part" disabled={settingDisabledReason('drawnSnare', settings)} value={settings.drawnSnare ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnSnare: v })} settingKey="drawnSnare" />
      <Slider label="Hats Part" disabled={settingDisabledReason('drawnHats', settings)} value={settings.drawnHats ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ drawnHats: v })} settingKey="drawnHats" />
    </section>
    )}
    </>
  );
};
