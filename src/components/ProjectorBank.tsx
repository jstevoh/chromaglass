import type { ReactNode } from 'react';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import { Slider, LIT } from './ui';
import { PIN_RANGE } from '../lib/deskPins';
import { readSetting } from '../lib/readout';
import { bankHasTwo } from '../lib/projectorBank';
import { darkDeck } from '../lib/deckDissolve';

/**
 * The projector bank, drawn (PLAN 51a, lib/projectorBank.ts): each
 * projector's lamp and shutter, and the A/B crossfade, at the top of the
 * Mixer, so it is on the desk's Mixer sheet, Settings → Live → Mixer, the
 * phone's Mix sheet and the remote at once (MixerPanel's one-component rule).
 *
 * The lamp is a slider, the variac's knob; the shutter is a button, because
 * a vane is swung in or out (the frame walks it there in 80 ms), and a fader
 * learned to it on a controller holds it part way. B and the crossfade are
 * drawn only when there is a B (`bankHasTwo`: Two Projectors, a back plate on
 * its own blend, the lamp ground). A row that would do nothing is worse than
 * none (a control that lies).
 *
 * Each projector's Focus sits under its lamp (PLAN 51b, lib/projectorFocus.ts):
 * the head's rack, sharp at the middle, so a knob learned to it rests sharp
 * and either way softens.
 *
 * Focus Dissolve sits last, under both (PLAN 51c, lib/focusDissolve.ts): how
 * far a Go racks the projectors it changes out and back, the look changing
 * behind the blur; 0 a Go fades as it always has.
 *
 * Decks sits beside the crossfade it drives (PLAN 51c-2, lib/deckDissolve.ts),
 * a button for the same reason the shutters are: it is a switch, on or off.
 * Lit, each Go with a fade goes to the dark projector and the crossfade
 * carries the light to it, so it is drawn only where there is a B to go to.
 */
export interface ProjectorBankProps {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  touch?: boolean;
  chips?: (key: keyof VisualizerSettings) => ReactNode;
  /** Grey and switch off every control when the remote has no live show. */
  disabled?: boolean;
  testId?: string;
}

type BankKey = 'projLampA' | 'projLampB' | 'projShutterA' | 'projShutterB' | 'projCross' | 'projFocusA' | 'projFocusB' | 'projRack' | 'projDeck';

const valueOf = (s: VisualizerSettings, k: BankKey): number => {
  const v = s[k];
  return typeof v === 'number' && Number.isFinite(v) ? v : DEFAULT_SETTINGS[k] as number;
};

export function ProjectorBank({ settings, onSetting, touch = false, chips, disabled = false, testId = 'bank' }: ProjectorBankProps) {
  // The plate's own question (lib/projectorBank.ts), on the look's Lamp Ground: a film in the lamp raises the plate's, which the panel cannot see.
  const two = bankHasTwo(settings, Math.round(settings.layerCount ?? 1), settings.renderStyle === 'photo' ? 0 : settings.lampGround ?? 0);
  const decksOn = two && valueOf(settings, 'projDeck') > 0.5;
  const nextDeck = darkDeck(valueOf(settings, 'projCross')) === 0 ? 'A' : 'B';
  const slider = (k: BankKey, label: string) => {
    const spec = PIN_RANGE.get(k) ?? { min: 0, max: 1 };
    const v = valueOf(settings, k);
    return (
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <div className="min-w-0 flex-1">
          <Slider label={label} value={v} min={spec.min} max={spec.max} step={0.01}
            display={readSetting(k, v, spec.min, spec.max)}
            onChange={n => onSetting({ [k]: n })}
            midiKey={`setting:${k}`} touch={touch} disabled={disabled} testId={`${testId}-${k}`} resetTo={DEFAULT_SETTINGS[k] as number} />
        </div>
        {chips && <div className="pt-0.5">{chips(k)}</div>}
      </div>
    );
  };
  const toggle = (k: 'projShutterA' | 'projShutterB' | 'projDeck', title: string, on: string, off: string) => {
    const lit = valueOf(settings, k) > 0.5;
    return (
      <button type="button" aria-pressed={lit} disabled={disabled} onClick={() => onSetting({ [k]: lit ? 0 : 1 })}
        title={title} data-testid={`${testId}-${k}`}
        className={`mt-4 shrink-0 rounded-md border px-2 text-[12px] font-medium transition-colors disabled:opacity-65 ${touch ? 'h-12 min-w-[64px]' : 'h-7 min-w-[52px]'} ${
          lit ? LIT : 'border-border text-text-2 enabled:hover:bg-hover'
        }`}>
        {lit ? on : off}
      </button>
    );
  };
  const shutter = (k: 'projShutterA' | 'projShutterB', name: string) =>
    toggle(k, `${name}'s shutter: a vane over the lens, ${valueOf(settings, k) > 0.5 ? 'shut; press to open' : 'open; press to shut'}`, 'Shut', 'Open');
  // Decks (PLAN 51c-2, lib/deckDissolve.ts): a Go to the dark projector, the crossfade carrying the light over.
  const decks = () => toggle('projDeck', valueOf(settings, 'projDeck') > 0.5
    ? 'Decks on: each Go with a fade goes to the dark projector, and the crossfade carries the light to it; press for a Go on the spot'
    : 'Decks off: a Go changes the projectors where they are; press to send each Go to the dark projector, the crossfade carrying the light', 'Decks', 'Decks');
  return (
    <div className="rounded-lg border border-border px-2 pb-1 pt-1" data-testid={testId} data-two={two ? '1' : '0'}>
      <div className={`${touch ? 'text-[14px]' : 'text-[13px]'} font-medium text-text`}>Projectors</div>
      <div className="flex items-start gap-2">{slider('projLampA', two ? 'Lamp A' : 'Lamp')}{shutter('projShutterA', two ? 'Projector A' : 'The projector')}</div>
      {slider('projFocusA', two ? 'Focus A' : 'Focus')}
      {two ? (
        <>
          <div className="flex items-start gap-2">{slider('projLampB', 'Lamp B')}{shutter('projShutterB', 'Projector B')}</div>
          {slider('projFocusB', 'Focus B')}
          <div className="flex items-start gap-2">{slider('projCross', 'A/B Crossfade')}{decks()}</div>
          {decksOn && (
            <p
              data-testid={`${testId}-dark`}
              data-deck={nextDeck}
              className={`${touch ? 'text-[13px]' : 'text-[12px]'} pb-1 leading-snug text-text-2`}
            >
              Projector {nextDeck} is dark: the next look goes there.
            </p>
          )}
        </>
      ) : (
        <p className={`${touch ? 'text-[13px]' : 'text-[12px]'} pb-1 leading-snug text-muted`}>
          A second projector, its own lamp and focus and an A/B crossfade come with Two Projectors, a back plate on its own blend, and the lamp ground.
        </p>
      )}
      {slider('projRack', 'Focus Dissolve')}
    </div>
  );
}
