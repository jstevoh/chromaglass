import { Grid3x3 } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { MOIRE_SHEETS } from '../../lib/moire';
import { Info } from '../Info';
import { Toggle } from '../ui';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Moiré Sheets (PLAN 45a): the moiré pack's two printed transparencies on the
  stage. The phone's Looks sheet draws the same controls from the same lists
  (phone/PhoneMoire.tsx), and both move on every plan: the pack was a $15
  add-on with a minute's try until the owner made it free (45a-2).

  Its own section rather than a Mixer row: a row can be stacked anywhere, and
  these two sheets have a place, one under the glass where the projector sees
  it through the liquid and one on the cover, which is what makes the liquid
  draw itself into the fringes.
*/
export const MoireSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  const sheetPicker = (side: 'moireSheetA' | 'moireSheetB', label: string, title: string, set: (v: string) => void) => (
    <label className="mb-3 flex items-center gap-2 text-[12px] text-white/60">
      <span className="w-28 shrink-0">{label}</span>
      <select
        value={settings[side] ?? 'spokes'}
        onChange={(e) => set(e.target.value)}
        className="flex-1 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-white/85"
        data-testid={`moire-${side === 'moireSheetA' ? 'lower' : 'upper'}`}
        title={title}
      >
        {MOIRE_SHEETS.map(s => <option key={s.id} value={s.id} title={s.hint}>{s.name}</option>)}
      </select>
    </label>
  );
  return (
    <>
    {keep('moire') && (
    <section id="settings-moire" className={`${CARD} ${shown('moire') ? GRID : 'hidden'} ${focusSection === 'moire' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('moire')} data-section="moire">
      <h3 className={TITLE}>
        <Grid3x3 size={12} /> Moiré Sheets
      </h3>
      <Info>
        Two printed transparencies on the stage, one under the glass and one on the cover. The light goes through both, and two line patterns multiplied make slow fringes far larger than their lines: turn the upper sheet a few degrees and bars, stars and flowers sweep across the plate. The lower sheet is seen through the liquid, so every drop bends its lines and shows up magnified in the fringes.
      </Info>
      {sheetPicker('moireSheetA', 'Lower sheet', 'The sheet under the glass, seen through the liquid', (v) => onUpdate({ moireSheetA: v }))}
      {sheetPicker('moireSheetB', 'Upper sheet', 'The sheet laid on the cover glass, the one a hand turns', (v) => onUpdate({ moireSheetB: v }))}
      {/* Face down: the same print mirrored, which crosses two spoke or spiral sheets into diamonds and flowers. */}
      <div className="mb-3">
        <Toggle
          label="Flip the upper sheet face down"
          on={settings.moireFlip ?? true}
          onChange={(v) => onUpdate({ moireFlip: v })}
          testId="moire-flip"
        />
      </div>
      <Slider label="Moiré Sheets" value={settings.moireAmount ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ moireAmount: v })} settingKey="moireAmount" />
      <Slider label="Moiré Turn" value={settings.moireAngle ?? 4} min={-180} max={180} step={0.1}
        onChange={(v: number) => onUpdate({ moireAngle: v })} settingKey="moireAngle" />
      <Slider label="Moiré Spin (rpm)" value={settings.moireSpin ?? 0} min={-30} max={30} step={0.1}
        onChange={(v: number) => onUpdate({ moireSpin: v })} settingKey="moireSpin" />
      <Slider label="Moiré Slide" value={settings.moireSlide ?? 0} min={-0.5} max={0.5} step={0.005}
        onChange={(v: number) => onUpdate({ moireSlide: v })} settingKey="moireSlide" />
      <Slider label="Moiré Scale" value={settings.moireRatio ?? 1} min={0.5} max={2} step={0.005}
        onChange={(v: number) => onUpdate({ moireRatio: v })} settingKey="moireRatio" />
      <Slider label="Moiré Lines" value={settings.moireDensity ?? 48} min={4} max={400} step={1}
        onChange={(v: number) => onUpdate({ moireDensity: v })} settingKey="moireDensity" />
      <Slider label="Moiré Gap (mm)" value={settings.moireGap ?? 3} min={0} max={20} step={0.1}
        onChange={(v: number) => onUpdate({ moireGap: v })} settingKey="moireGap" />
      <Slider label="Moiré Curl" value={settings.moireCurl ?? 0.3} min={0} max={1} step={0.01}
        onChange={(v: number) => onUpdate({ moireCurl: v })} settingKey="moireCurl" />
    </section>
    )}
    </>
  );
};
