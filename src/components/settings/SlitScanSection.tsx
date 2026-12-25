import { Aperture } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { SLIT_SHAPES } from '../../lib/slitScan';
import { settingDisabledReason } from '../../lib/settingGate';
import { Info } from '../Info';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  The slit-scan camera (PLAN 59-20, gpu/slitScan.ts). The phone's Looks sheet
  draws the ones a thumb plays (phone/PhoneSlitScan.tsx).
*/
export const SlitScanSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  const kind = SLIT_SHAPES.find(k => k.id === settings.slitShape) ?? SLIT_SHAPES[0];
  return (
    <>
    {keep('slitscan') && (
    <section id="settings-slitscan" className={`${CARD} ${shown('slitscan') ? GRID : 'hidden'} ${focusSection === 'slitscan' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('slitscan')} data-section="slitscan">
      <h3 className={TITLE}>
        <Aperture size={12} /> Slit-Scan
      </h3>
      <Info>
        A camera with a narrow slit where its shutter should be films the liquid while its film runs past without stopping, so every row of film is a different moment. Shown in perspective the film is a corridor of liquid running away from you, the newest at the rim, made the way the star gate in 2001 was shot. Slit Sweep carries the slit across the liquid; Slit Flash, Slit Gel and Slit Shutter rest at 0 and are there for patch cords to play.
      </Info>
      <label className="mb-3 flex items-center gap-2 text-[12px] text-white/60">
        <span className="w-28 shrink-0">Slit</span>
        <select
          value={kind.id}
          onChange={(e) => onUpdate({ slitShape: e.target.value })}
          className="flex-1 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-white/85"
          data-testid="slit-shape"
          title={kind.hint}
        >
          {SLIT_SHAPES.map(k => <option key={k.id} value={k.id} title={k.hint}>{k.name}</option>)}
        </select>
      </label>
      <Slider label="Slit-Scan" value={settings.slitScan ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitScan: v })} settingKey="slitScan" />
      <Slider label="Slit Speed" disabled={settingDisabledReason('slitSpeed', settings)} value={settings.slitSpeed ?? 1} min={0} max={4} step={0.05}
        onChange={(v: number) => onUpdate({ slitSpeed: v })} settingKey="slitSpeed" />
      <Slider label="Slit Reach" disabled={settingDisabledReason('slitReach', settings)} value={settings.slitReach ?? 0.7} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitReach: v })} settingKey="slitReach" />
      <Slider label="Slit Place" disabled={settingDisabledReason('slitAt', settings)} value={settings.slitAt ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitAt: v })} settingKey="slitAt" />
      <Slider label="Slit Sweep" disabled={settingDisabledReason('slitSweep', settings)} value={settings.slitSweep ?? 0.5} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitSweep: v })} settingKey="slitSweep" />
      <Slider label="Slit Turn" disabled={settingDisabledReason('slitTurn', settings)} value={settings.slitTurn ?? 0} min={-1} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitTurn: v })} settingKey="slitTurn" />
      <Slider label="Slit Flash" disabled={settingDisabledReason('slitFlash', settings)} value={settings.slitFlash ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitFlash: v })} settingKey="slitFlash" />
      <Slider label="Slit Gel" disabled={settingDisabledReason('slitGel', settings)} value={settings.slitGel ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitGel: v })} settingKey="slitGel" />
      <Slider label="Slit Shutter" disabled={settingDisabledReason('slitShut', settings)} value={settings.slitShut ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ slitShut: v })} settingKey="slitShut" />
    </section>
    )}
    </>
  );
};
