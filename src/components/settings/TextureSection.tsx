import { Waves } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { settingDisabledReason } from '../../lib/settingGate';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Liquid Texture (PLAN 35c-8): what the dye itself looks like up close, its
  turbulence, grain, particles, lacing and air. It was half of Light Show Look, a
  24-control mix of the liquid's texture and the finished picture's grade; the
  picture's half stayed there under its old name and id.

  The sliders are `LookSections.tsx`'s own, moved verbatim: same keys, ranges and
  words, so a saved look, a pin and a MIDI map find them as before.
*/
export const TextureSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, backLook, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>
      {keep('texture') && (
      <section id="settings-texture" className={`${CARD} ${shown('texture') ? GRID : 'hidden'} ${focusSection === 'texture' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('texture')} data-section="texture">
        <h3 className={TITLE}>
          <Waves size={12} /> Liquid Texture
        </h3>
        <Slider
          label="Turbulence Scale"
          value={settings.turbulenceScale}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ turbulenceScale: v })}
          settingKey="turbulenceScale"
        />
        <Slider
          label="Turbulence Detail"
          value={settings.turbulenceDetail}
          min={1}
          max={4}
          step={1}
          onChange={(v: number) => onUpdate({ turbulenceDetail: Math.round(v) })}
          settingKey="turbulenceDetail"
        />
        {/*
          Dye carried by particles (H1). The grid keeps the body of colour and
          these add the structure a grid cannot hold, so it reads as detail
          appearing rather than as a different plate — and at 0 the solver
          allocates none of them, which is where every look made before this
          sits.
        */}
        <Slider
          label="Dye Particles"
          value={settings.particles ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ particles: v })}
          settingKey="particles"
        />
        <Slider
          label="Particle Colour"
          disabled={settingDisabledReason('particleMix', settings)}
          value={settings.particleMix ?? 0.6}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ particleMix: v })}
          settingKey="particleMix"
        />
        <Slider
          label="Granulation"
          value={settings.granulation ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ granulation: v })}
          settingKey="granulation"
        />
        {/* "Fineness", not "Size": the number is grain cells across the
            plate, so up is finer grain, not bigger. */}
        <Slider
          label="Grain Fineness"
          disabled={settingDisabledReason('grainScale', settings)}
          value={settings.grainScale ?? 320}
          min={20}
          max={1200}
          step={20}
          onChange={(v: number) => onUpdate({ grainScale: v })}
          settingKey="grainScale"
        />
        <Slider
          label="Dye Budget"
          value={settings.dyeBudget ?? 0.85}
          min={0.1}
          max={1.2}
          step={0.05}
          onChange={(v: number) => onUpdate({ dyeBudget: v })}
          settingKey="dyeBudget"
        />
        <Slider
          label="Lacing"
          value={settings.lacing ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ lacing: v })}
          settingKey="lacing"
        />
        <Slider
          label="Bubbles"
          value={settings.bubbles ?? 0.5}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbles: v })}
          settingKey="bubbles"
        />
        {/*
          How fast that air dissolves (PLAN 38b-2). Beside Bubbles because
          with no clock a look's bubbles leave only by the rim, a merge or
          this, so it is how fast the plate turns its air over.
        */}
        <Slider
          label="Bubble Melt"
          value={settings.bubbleMelt ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbleMelt: v })}
          settingKey="bubbleMelt"
        />
        {/*
          Where air comes from rather than how much the music lets in:
          bubbles the liquid gives up of itself (lib/bubbleGas.ts). It
          works with Bubbles at none, so it is its own slider.
        */}
        <Slider
          label="Fizz"
          value={settings.bubbleFizz ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbleFizz: v })}
          settingKey="bubbleFizz"
        />
        {/*
          What bubbles do by themselves on a level plate (PLAN 38h-20,
          lib/bubbleDrift.ts): wander toward the deeper, warmer or soapier
          liquid, and gather. Two dials, since a dish can have either alone.
        */}
        <Slider
          label="Bubble Drift"
          value={settings.bubbleDrift ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbleDrift: v })}
          settingKey="bubbleDrift"
        />
        <Slider
          label="Bubble Raft"
          value={settings.bubbleRaft ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbleRaft: v })}
          settingKey="bubbleRaft"
        />
        <Slider
          label="Bubble Wobble"
          value={settings.bubbleWobble ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbleWobble: v })}
          settingKey="bubbleWobble"
        />
        <Slider
          label="Layer Scale Variety"
          disabled={settingDisabledReason('layerScaleVariety', settings, { backLook: !!backLook })}
          value={settings.layerScaleVariety ?? 0.5}
          min={0}
          max={2}
          step={0.05}
          onChange={(v: number) => onUpdate({ layerScaleVariety: v })}
          settingKey="layerScaleVariety"
        />
        <Slider
          label="Boundary Glow"
          disabled={settingDisabledReason('boundaryContrast', settings, { backLook: !!backLook })}
          value={settings.boundaryContrast}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ boundaryContrast: v })}
          settingKey="boundaryContrast"
        />
      </section>
      )}
    </>
  );
};
