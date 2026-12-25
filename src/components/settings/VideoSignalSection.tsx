import { Tv } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { settingDisabledReason } from '../../lib/settingGate';
import { Info } from '../Info';
import { Slider } from './controls';
import type { SectionCtx } from './props';

/*
  Analogue Video (PLAN 59-19b): four old machines on one wire, each with its
  amount and its own knobs under it. One section, because they are played
  against each other: a relief of a colourised plate, on a worn tape.
*/
export const VideoSignalSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>
    {keep('signal') && (
    <section id="settings-signal" className={`${CARD} ${shown('signal') ? GRID : 'hidden'} ${focusSection === 'signal' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('signal')} data-section="signal">
      <h3 className={TITLE}>
        <Tv size={12} /> Analogue Video
      </h3>
      <Info>
        The plate put down a video cable and through the machines of the seventies: a worn tape on an old set, a set that loses its sync, so stretches of the picture lean away and their colours run, a colouriser that gives each step of brightness its own colour, and a scan processor whose beam is lifted by the light, so the liquid stands up as a landscape of lines.
      </Info>
      <Slider label="Worn Tape" value={settings.tape ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ tape: v })} settingKey="tape" />
      <Slider label="Tape Tear" disabled={settingDisabledReason('tapeTear', settings)} value={settings.tapeTear ?? 0.35} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ tapeTear: v })} settingKey="tapeTear" />
      <Slider label="Tape Roll" disabled={settingDisabledReason('tapeRoll', settings)} value={settings.tapeRoll ?? 0} min={-1} max={1} step={0.01}
        onChange={(v: number) => onUpdate({ tapeRoll: v })} settingKey="tapeRoll" />
      <Slider label="Colour Smear" disabled={settingDisabledReason('tapeSmear', settings)} value={settings.tapeSmear ?? 0.6} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ tapeSmear: v })} settingKey="tapeSmear" />
      <Slider label="Tape Snow" disabled={settingDisabledReason('tapeSnow', settings)} value={settings.tapeSnow ?? 0.3} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ tapeSnow: v })} settingKey="tapeSnow" />
      <Slider label="Tube Lines" disabled={settingDisabledReason('tapeLines', settings)} value={settings.tapeLines ?? 0.4} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ tapeLines: v })} settingKey="tapeLines" />
      <Slider label="Lost Sync" value={settings.glitch ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ glitch: v })} settingKey="glitch" />
      <Slider label="Colouriser" value={settings.colorizer ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ colorizer: v })} settingKey="colorizer" />
      <Slider label="Colour Steps" disabled={settingDisabledReason('colorizerBands', settings)} value={settings.colorizerBands ?? 7} min={2} max={16} step={1}
        onChange={(v: number) => onUpdate({ colorizerBands: v })} settingKey="colorizerBands" />
      <Slider label="Colour Turn" disabled={settingDisabledReason('colorizerTurn', settings)} value={settings.colorizerTurn ?? 0} min={-180} max={180} step={1}
        onChange={(v: number) => onUpdate({ colorizerTurn: v })} settingKey="colorizerTurn" />
      <Slider label="Scan Relief" value={settings.raster ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ raster: v })} settingKey="raster" />
      <Slider label="Relief Lines" disabled={settingDisabledReason('rasterLines', settings)} value={settings.rasterLines ?? 90} min={24} max={240} step={1}
        onChange={(v: number) => onUpdate({ rasterLines: v })} settingKey="rasterLines" />
      <Slider label="Relief Height" disabled={settingDisabledReason('rasterHeight', settings)} value={settings.rasterHeight ?? 0.2} min={0} max={0.6} step={0.01}
        onChange={(v: number) => onUpdate({ rasterHeight: v })} settingKey="rasterHeight" />
      <Slider label="Relief Smooth" disabled={settingDisabledReason('rasterSmooth', settings)} value={settings.rasterSmooth ?? 0} min={0} max={1} step={0.05}
        onChange={(v: number) => onUpdate({ rasterSmooth: v })} settingKey="rasterSmooth" />
    </section>
    )}
    </>
  );
};
