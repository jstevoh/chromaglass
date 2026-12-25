// The remote's slider and action tile, moved out of RemoteControl.tsx (PLAN 19ai, the size ratchet).
import type { ComponentType, PointerEvent as ReactPointerEvent } from 'react';
import { Info } from 'lucide-react';
import type { VisualizerSettings } from '../types';
import { PIN_RANGE } from '../lib/deskPins';
import { helpFor } from '../lib/controlHelp';
import { curveOf, handValueAt, travelOf } from '../lib/midi';
import { readSetting } from '../lib/readout';
import { useControlTip } from './ui/ControlTip';
import { PaceTrack } from './ui/Pace';

/**
 * Defined at module level on purpose: a component created inside the render
 * body gets a new identity on every state message from the laptop, which
 * remounts the slider under the thumb that is dragging it.
 *
 * The travel is not written here. It is the setting's one range, from the
 * registry every other surface reads: this page had Speed at 0.005–0.6, twice
 * the sheet's top, and the macro zoom stopping at 12 where the sheet goes to
 * 16, so the same thumb position meant a different plate from the phone.
 */
export function Slider({ label, field, step, format, value, connected, onDrag, onChange }: {
  label: string;
  field: keyof VisualizerSettings;
  step: number;
  format?: (v: number) => string;
  value: number | undefined;
  connected: boolean;
  onDrag: (field: keyof VisualizerSettings, dragging: boolean) => void;
  onChange: (field: keyof VisualizerSettings, v: number) => void;
}) {
  const { min, max } = PIN_RANGE.get(String(field)) ?? { min: 0, max: 1 };
  const current = value ?? min;
  // The same bent travel as the desk and a MIDI fader — Speed's is cubed, so
  // the slow end where the looks live gets the bottom third of a throw that
  // is shorter here than anywhere else. See `curveOf` in `lib/midi.ts`.
  const curve = curveOf(field);
  const at = curve === 1 ? current : travelOf(current, min, max, curve);
  const travel = curve === 1 ? (current - min) / (max - min) : at;
  const display = format ? format(current) : readSetting(String(field), current, min, max);
  /*
    The remote's own sliders keep whole names, so this was the last surface
    without the card that says what each control moves on the plate (PLAN.md
    8j-1). It shares `useControlTip` and `helpFor` with the desk faders and
    Play's `TouchSlider`: a mouse hover or keyboard focus brings the card up
    after `TIP_DELAY_MS`, and on a phone (or a direct click) the name itself
    is a 48 px button that toggles the card with the live value.
  */
  const line = helpFor(field);
  const tip = useControlTip({ name: label, help: line, value: display });
  return (
    <div ref={(el) => { tip.anchor.current = el; }} {...tip.bind} className="mb-5">
      {tip.card}
      <div className="mb-2 flex items-baseline justify-between gap-2">
        {line ? (
          <button
            type="button"
            onClick={tip.toggle}
            onContextMenu={(e) => e.preventDefault()}
            aria-expanded={tip.open}
            aria-describedby={tip.open ? tip.id : undefined}
            data-info="name"
            /*
              48 px tall, the touch rule (`npm run remotemix`), taken from the
              margins so the row keeps its spacing; the slider below sits over
              the lower overlap, matching `ui/index.tsx`'s Mixer slider.
            */
            className="-mx-3 -my-3.5 inline-flex min-h-12 select-none items-center gap-1.5 px-3 py-3.5 text-left text-[12px] font-bold uppercase tracking-[0.2em] text-text-2 [-webkit-touch-callout:none]"
          >
            <span>{label}</span>
            <Info size={13} className="shrink-0 text-dim" aria-hidden />
          </button>
        ) : (
          <span className="text-[12px] font-bold uppercase tracking-[0.2em] text-text-2">{label}</span>
        )}
        <span className="shrink-0 font-mono text-xs text-dim">{display}</span>
      </div>
      <PaceTrack settingKey={field} at={Math.max(0, Math.min(1, travel))}>
        <input
          id={`remote-${String(field)}`}
          type="range"
          min={curve === 1 ? min : 0}
          max={curve === 1 ? max : 1}
          step={curve === 1 ? step : 0.001}
          value={at}
          disabled={!connected}
          onPointerDown={() => onDrag(field, true)}
          onPointerUp={() => onDrag(field, false)}
          onPointerCancel={() => onDrag(field, false)}
          onChange={(e) => {
            const raw = parseFloat(e.target.value);
            if (curve === 1) { onChange(field, raw); return; }
            onChange(field, handValueAt(raw, min, max, curve));
          }}
          className="remote-slider h-11 w-full cursor-pointer disabled:opacity-65 md:h-12"
          style={{ ['--fill' as string]: `${travel * 100}%` }}
        />
      </PaceTrack>
    </div>
  );
}
