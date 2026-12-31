/**
 * Physics Lens settings section (`src/components/settings/PhysicsLensSection.tsx`, PLAN 34a-11).
 *
 * Exposes the 6 solver-driven liquid physics material lenses (`physicsLens`, `physicsLensType`,
 * `physicsLensDetail`) right beside Film Stock in Settings -> Effects, with identical card,
 * slider, radiogroup, and disabled-reason conventions (`npm run panel`, `npm run panelkinds`).
 */
import { Sparkles } from 'lucide-react';
import { PHYSICS_LENS_TYPES } from '../../types';
import { PHYSICS_LENS_HINTS } from '../../lib/physicsLens';
import { groupOf } from '../../lib/settingsMap';
import { settingDisabledReason } from '../../lib/settingGate';
import { Info } from '../Info';
import { LIT } from '../ui';
import { Slider } from './controls';
import type { SectionCtx } from './props';

export const PhysicsLensSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  const lensOff = settingDisabledReason('physicsLensDetail', settings) !== false;
  const activeType = Math.max(0, Math.min(PHYSICS_LENS_TYPES.length - 1, Math.round(settings.physicsLensType ?? 0)));

  return (
    <>
      {/* Physics Lens — solver-driven liquid material optics (PLAN 34a-11). */}
      {keep('physicslens') && (
      <section id="settings-physicslens" className={`${CARD} ${shown('physicslens') ? GRID : 'hidden'} ${focusSection === 'physicslens' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('physicslens')} data-section="physicslens">
        <h3 className={TITLE}>
          <Sparkles size={12} /> Physics Lens
        </h3>
        <Info>
          Six additional liquid-physics material worlds driven directly by the live fluid solver&apos;s velocity, shear, normals and optical height. Blend lightly over any house look (0.35–0.60) or drive to 1.0 as a full material showcase. At 0, nothing runs and every existing look is untouched.
        </Info>
        <Slider
          label="Physics Lens"
          value={settings.physicsLens ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ physicsLens: v })}
          settingKey="physicsLens"
        />
        <div className={`flex flex-col gap-2 mb-4 ${lensOff ? 'opacity-65' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] uppercase tracking-widest font-bold text-muted">Material</span>
            {lensOff && (
              <span className="text-[12px] text-text-2" data-disabled-reason="">needs Physics Lens above 0</span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Physics Lens Material">
            {PHYSICS_LENS_TYPES.map((name, i) => (
              <button
                role="radio"
                aria-checked={activeType === i}
                disabled={lensOff}
                key={name}
                onClick={() => onUpdate({ physicsLensType: i })}
                className={`py-2 rounded-lg text-[12px] uppercase tracking-wider font-bold border transition-colors disabled:cursor-not-allowed ${
                  activeType === i ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
                title={lensOff ? 'needs Physics Lens above 0' : PHYSICS_LENS_HINTS[i]}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <Slider
          label="Lens Detail"
          disabled={settingDisabledReason('physicsLensDetail', settings)}
          value={settings.physicsLensDetail ?? 0.5}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ physicsLensDetail: v })}
          settingKey="physicsLensDetail"
        />
      </section>
      )}
    </>
  );
};
