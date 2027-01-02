import { Contrast, Sparkles } from 'lucide-react';
import { FALLOFF_MODES } from '../../types';
import { FALLOFF_MODE_HINTS } from '../../lib/opticFX';
import { settingDisabledReason } from '../../lib/settingGate';
import { groupOf } from '../../lib/settingsMap';
import { Info } from '../Info';
import { LIT } from '../ui';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Dark Field & Polarisers (PLAN 35c-8): what is put in the light's path so the
  liquid shows what plain light does not, the ring of light and its gels, a foam's
  own optics, the crossed sheets. It made Lamp & Light 32 controls long; the lamps,
  their colour and the exposure stayed there.

  The sliders are `LookSections.tsx`'s own, moved verbatim: same keys, ranges and
  words, so a saved look, a pin and a MIDI map find them as before.
*/
export const DarkFieldSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>
      {keep('darkfield') && (
      <section id="settings-darkfield" className={`${CARD} ${shown('darkfield') ? GRID : 'hidden'} ${focusSection === 'darkfield' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('darkfield')} data-section="darkfield">
        <h3 className={TITLE}>
          <Contrast size={12} /> Dark Field &amp; Polarisers
        </h3>
        {/* Dark field and Rheinberg light (PLAN 47b): the lamp moved to a ring
            outside the lens's pupil, so level liquid goes black and only light
            the liquid bends reaches the wall; two gels in the ring, and the
            bend picks which one. The gels while the ring is lit. */}
        <Slider label="Dark Field" value={settings.darkField ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ darkField: v })}
          settingKey="darkField"
        />
        {(settings.darkField ?? 0) > 0.001 && (
          <>
            <Slider label="Ring Colour" value={settings.rheinberg ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ rheinberg: v })}
              settingKey="rheinberg"
            />
            <Slider label="Inner Hue" value={settings.rheinbergInner ?? 330} min={0} max={360} step={5} onChange={(v: number) => onUpdate({ rheinbergInner: v })}
              settingKey="rheinbergInner"
            />
            <Slider label="Outer Hue" value={settings.rheinbergOuter ?? 205} min={0} max={360} step={5} onChange={(v: number) => onUpdate({ rheinbergOuter: v })}
              settingKey="rheinbergOuter"
            />
            {/* The back plate as the next layer down (PLAN 47b-11): its borders glow through the black cells, soft by the lens's defocus at that depth. */}
            <Slider label="Back Depth" value={settings.backDepth ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ backDepth: v })}
              settingKey="backDepth"
            />
          </>
        )}
        {/* The black light (PLAN 62-1): the white lamp crossfades to a 365 nm tube by 1, and past 1 is more tubes. */}
        <Slider label="UV Lamp" value={settings.uvLamp ?? 0} min={0} max={3} step={0.05} onChange={(v: number) => onUpdate({ uvLamp: v })}
          settingKey="uvLamp"
        />
        {(settings.uvLamp ?? 0) > 0.001 && (
          <Slider label="Dye Fade" value={settings.uvFade ?? 0} min={0} max={1.0} step={0.01} onChange={(v: number) => onUpdate({ uvFade: v })}
            settingKey="uvFade"
          />
        )}
        {/* A fire for a lamp (PLAN 62-2): crossfaded in by 1, more fuel past it; and the dish of black water it is seen through. */}
        <Slider label="Firelight" value={settings.fireLamp ?? 0} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ fireLamp: v })}
          settingKey="fireLamp"
        />
        {(settings.fireLamp ?? 0) > 0.001 && (
          <Slider label="Flicker" value={settings.fireFlicker ?? 1} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ fireFlicker: v })}
            settingKey="fireFlicker"
          />
        )}
        <Slider label="Black Water" value={settings.inkWater ?? 0} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ inkWater: v })}
          settingKey="inkWater"
        />
        {/* Lamps round the dish and none under it (PLAN 62-4): crossfaded in by 1, more light past it. */}
        <Slider label="Edge Lamps" value={settings.edgeLamp ?? 0} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ edgeLamp: v })}
          settingKey="edgeLamp"
        />
        {/* The chemical clock by luminol light alone (PLAN 62-5): crossfaded to activator wave fronts on black. */}
        <Slider label="Clock Glow" value={settings.clockGlow ?? 0} min={0} max={1} step={0.05} onChange={(v: number) => onUpdate({ clockGlow: v })}
          settingKey="clockGlow"
        />
        {/* Foam Optics (PLAN 47b-12): a foam drawn by its own light, bubble caps
            mirroring the ring light and borders bending the dark-field ring;
            its Plateau radius while it is on. */}
        <Slider label="Foam Optics" value={settings.foamOptics ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ foamOptics: v })}
          settingKey="foamOptics"
        />
        {(settings.foamOptics ?? 0) > 0.001 && (
          <Slider label="Foam Border" value={settings.foamBorder ?? 0.5} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ foamBorder: v })}
            settingKey="foamBorder"
          />
        )}
        {/* Polarised light (PLAN 31p-1): a polariser under the plate and an
            analyser at the lens; the liquid shows Michel-Levy colours where its
            flow stretches it. The analyser and the liquid's strength while the
            sheets are in. */}
        <Slider label="Polarisers" value={settings.polariser ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ polariser: v })}
          settingKey="polariser"
        />
        {(settings.polariser ?? 0) > 0.001 && (
          <>
            <Slider label="Analyser" value={settings.analyserAngle ?? 90} min={0} max={180} step={5} onChange={(v: number) => onUpdate({ analyserAngle: v })}
              settingKey="analyserAngle"
            />
            <Slider label="Quarter Wave" value={settings.quarterWave ?? 1} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ quarterWave: v })}
              settingKey="quarterWave"
            />
            <Slider label="Birefringence" value={settings.birefringence ?? 0.3} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ birefringence: v })}
              settingKey="birefringence"
            />
            {/* The dish's own frozen moulding stress (PLAN 31p-3): rings round the gate, a pale wall, the cross with plane sheets. */}
            <Slider label="Dish Stress" value={settings.dishStress ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ dishStress: v })}
              settingKey="dishStress"
            />
            {/* Cellophane sheets laid on the plate (PLAN 31p-3b): 400 nm per layer, stacked to climb the orders, turned to swing the colours. */}
            <Slider label="Cellophane" value={settings.cellophaneLayers ?? 0} min={0} max={6} step={1} onChange={(v: number) => onUpdate({ cellophaneLayers: Math.round(v) })}
              settingKey="cellophaneLayers"
            />
            {(settings.cellophaneLayers ?? 0) > 0 && (
              <Slider label="Cellophane Angle" value={settings.cellophaneAngle ?? 45} min={0} max={180} step={5} onChange={(v: number) => onUpdate({ cellophaneAngle: v })}
                settingKey="cellophaneAngle"
              />
            )}
          </>
        )}
        {/* Real-physics 3D optics, chromatic photon caustics, dipole SSS & optical bench spatial falloffs (PLAN 34a-20). */}
        <div className="col-span-full pt-3 mt-1 border-t border-white/[0.07]">
          <h4 className="text-[12px] uppercase tracking-widest font-bold text-text-2 mb-2 flex items-center gap-1.5">
            <Sparkles size={12} /> 3D Optics, Caustics &amp; Spatial Falloffs
          </h4>
          <Info>
            Curvature-flow 3D liquid droplets (Snell refraction, Beer-Lambert absorption &amp; GGX gloss), 65,536-ray forward chromatic photon caustics, and wavelength-separated dipole subsurface scattering, localized with optical bench field envelopes.
          </Info>
          <Slider
            label="3D Droplets"
            value={settings.ssfrDroplets ?? 0}
            min={0}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ ssfrDroplets: v })}
            settingKey="ssfrDroplets"
          />
          <Slider
            label="Droplet Gloss"
            disabled={settingDisabledReason('ssfrGloss', settings)}
            value={settings.ssfrGloss ?? 0.65}
            min={0}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ ssfrGloss: v })}
            settingKey="ssfrGloss"
          />
          <Slider
            label="Photon Caustics"
            value={settings.photonCaustics ?? 0}
            min={0}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ photonCaustics: v })}
            settingKey="photonCaustics"
          />
          <Slider
            label="Prism Spread"
            disabled={settingDisabledReason('causticDispersion', settings)}
            value={settings.causticDispersion ?? 0.45}
            min={0}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ causticDispersion: v })}
            settingKey="causticDispersion"
          />
          <Slider
            label="Subsurface Glow"
            value={settings.subsurfaceGlow ?? 0}
            min={0}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ subsurfaceGlow: v })}
            settingKey="subsurfaceGlow"
          />
          <div className="flex flex-col gap-2 mb-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] uppercase tracking-widest font-bold text-muted">Optical Zone</span>
            </div>
            <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Optical Zone">
              {FALLOFF_MODES.map((name, i) => {
                const activeMode = Math.max(0, Math.min(FALLOFF_MODES.length - 1, Math.round(settings.falloffMode ?? 0)));
                return (
                  <button
                    role="radio"
                    aria-checked={activeMode === i}
                    key={name}
                    onClick={() => onUpdate({ falloffMode: i })}
                    className={`py-2 rounded-lg text-[12px] uppercase tracking-wider font-bold border transition-colors ${
                      activeMode === i ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                    title={FALLOFF_MODE_HINTS[i]}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <Slider
            label="Zone Reach"
            disabled={settingDisabledReason('falloffRadius', settings)}
            value={settings.falloffRadius ?? 0.55}
            min={0.05}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ falloffRadius: v })}
            settingKey="falloffRadius"
          />
          <Slider
            label="Zone Feather"
            disabled={settingDisabledReason('falloffSoftness', settings)}
            value={settings.falloffSoftness ?? 0.35}
            min={0.05}
            max={1.0}
            step={0.05}
            onChange={(v: number) => onUpdate({ falloffSoftness: v })}
            settingKey="falloffSoftness"
          />
        </div>
      </section>
      )}
    </>
  );
};
