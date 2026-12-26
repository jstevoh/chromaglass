import { FlaskConical } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { Info } from '../Info';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Glow, Film & Tank (PLAN 35c-8): four liquids that are not dye in a dish, a soap
  film in a frame, plankton that flash where they are stirred, glitter, and heavy
  dye falling through a tank. They were at the foot of Lens, which is what the
  camera does, and Lens was 32 controls long for it.

  The sliders are `LookSections.tsx`'s own, moved verbatim: same keys, ranges and
  words, so a saved look, a pin and a MIDI map find them as before.
*/
export const SpecialSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>
      {keep('special') && (
      <section id="settings-special" className={`${CARD} ${shown('special') ? GRID : 'hidden'} ${focusSection === 'special' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('special')} data-section="special">
        <h3 className={TITLE}>
          <FlaskConical size={12} /> Glow, Film &amp; Tank
        </h3>
        {/* The frame's own soap film over the plate (PLAN 32d): a film with a
            thickness that drains under gravity, is blown about by the plate's
            flow, goes black from the top and is drawn again. Its colour is its
            thickness's, seen in reflection. Drain Rate runs its clock; Film
            Angle is where it is seen from (every band moves thicker). */}
        <Slider label="Soap Film" value={settings.soapFilm ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ soapFilm: v })}
          settingKey="soapFilm"
        />
        {(settings.soapFilm ?? 0) > 0.001 && (
          <>
            <Slider label="Drain Rate" value={settings.soapFilmRate ?? 1} min={0.25} max={8} step={0.25} onChange={(v: number) => onUpdate({ soapFilmRate: v })}
              settingKey="soapFilmRate"
            />
            <Slider label="Film Angle" value={settings.soapFilmAngle ?? 0} min={0} max={70} step={1} onChange={(v: number) => onUpdate({ soapFilmAngle: v })}
              settingKey="soapFilmAngle"
            />
            <Slider label="Frame Tilt" value={settings.soapFilmTilt ?? 90} min={0} max={90} step={1} onChange={(v: number) => onUpdate({ soapFilmTilt: v })}
              settingKey="soapFilmTilt"
            />
            {/* 59-50: the film's own lamp, with the iris closed for it, and a film
                drawn thinner, in its first orders (lib/soapLamp.ts, freshFilm). */}
            <Slider label="Film Lamp" value={settings.soapFilmLamp ?? 1} min={1} max={64} step={1} onChange={(v: number) => onUpdate({ soapFilmLamp: v })}
              settingKey="soapFilmLamp"
            />
            <Slider label="Film Stretch" value={settings.soapFilmElastic ?? 0} min={0} max={100} step={1} onChange={(v: number) => onUpdate({ soapFilmElastic: v })}
              settingKey="soapFilmElastic"
            />
            <Slider label="Thinner Film" value={settings.soapFilmThin ?? 0} min={0} max={300} step={10} onChange={(v: number) => onUpdate({ soapFilmThin: v })}
              settingKey="soapFilmThin"
            />
            {/* 59-50b: how hard the plate's flow stirs the film (at 1 it is
                wound to one colour in seconds), and the film's own colour in
                place of the photograph's grade (lib/soapLamp.ts, soapFilmLut). */}
            <Slider label="Film Stir" value={settings.soapFilmStir ?? 1} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ soapFilmStir: v })}
              settingKey="soapFilmStir"
            />
            <Slider label="Film Colour" value={settings.soapFilmColour ?? 0} min={0} max={1} step={0.05} onChange={(v: number) => onUpdate({ soapFilmColour: v })}
              settingKey="soapFilmColour"
            />
          </>
        )}
        {/* The water's glow (PLAN 48c): plankton in the plate's water flash
            blue where a stroke shears it past Glow Shear, and spend their
            light doing it, refilling over Glow Recharge seconds. It is
            light the liquid makes, so it shows with the lamp low; the
            music's hands (Patches) make the strokes. */}
        <Slider label="Glow" value={settings.glow ?? 0} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ glow: v })}
          settingKey="glow"
        />
        {(settings.glow ?? 0) > 0.001 && (
          <>
            <Slider label="Glow Shear" value={settings.glowShear ?? 30} min={5} max={200} step={1} onChange={(v: number) => onUpdate({ glowShear: v })}
              settingKey="glowShear"
            />
            <Slider label="Glow Recharge" value={settings.glowRecharge ?? 8} min={0.5} max={60} step={0.5} onChange={(v: number) => onUpdate({ glowRecharge: v })}
              settingKey="glowRecharge"
            />
          </>
        )}
        {/* Glitter suspended in the liquid, and while there is any the lens's
            stop (PLAN 47e, 47d): the specks ride the gap's flow at their own
            depth, flip in its shear and glint in the side lamp; off the focal
            plane (Projector Focus) they are discs of the aperture's shape,
            and in focus a bright one is a six-pointed star. */}
        <Slider label="Glitter" value={settings.glitter ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ glitter: v })}
          settingKey="glitter"
        />
        {(settings.glitter ?? 0) > 0.001 && (
          <Slider label="Lens Stop" value={settings.lensStop ?? 4} min={1.4} max={22} step={0.1} onChange={(v: number) => onUpdate({ lensStop: v })}
            settingKey="lensStop"
          />
        )}
        {/* The tank seen through its side instead of the dish from above
            (PLAN 47n): heavy dye falls from a nozzle at the surface, thins to
            a thread as gravity speeds it and runs along the floor. Tank is
            its glow; the rest are the nozzle's feed and place, the dye's
            weight, the floor's drain and the dye's colour. */}
        <Slider label="Tank" value={settings.tank ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ tank: v })}
          settingKey="tank"
        />
        <Info>
          Switches the view to a dark-water tank seen from the side: starts black until the falling dye plume spreads from the top nozzle over several seconds.
        </Info>
        {(settings.tank ?? 0) > 0.001 && (
          <>
            <Slider label="Feed" value={settings.tankFeed ?? 1.5} min={0} max={6} step={0.1} onChange={(v: number) => onUpdate({ tankFeed: v })}
              settingKey="tankFeed"
            />
            <Slider label="Dye Weight %" value={settings.tankWeight ?? 0.5} min={0.05} max={3} step={0.05} onChange={(v: number) => onUpdate({ tankWeight: v })}
              settingKey="tankWeight"
            />
            <Slider label="Nozzle" value={settings.tankNozzle ?? 0.5} min={0} max={1} step={0.01} onChange={(v: number) => onUpdate({ tankNozzle: v })}
              settingKey="tankNozzle"
            />
            <Slider label="Drain" value={settings.tankDrain ?? 1} min={0} max={1} step={0.05} onChange={(v: number) => onUpdate({ tankDrain: v })}
              settingKey="tankDrain"
            />
            <Slider label="Glow Hue" value={settings.tankHue ?? 205} min={0} max={360} step={1} onChange={(v: number) => onUpdate({ tankHue: v })}
              settingKey="tankHue"
            />
          </>
        )}
      </section>
      )}
    </>
  );
};
