import type { ReactNode } from 'react';
import { Bulb } from './Playful';
import { LAMP_WARMTH_MAX } from '../../lib/lampKelvin';

/*
  The track wrapper the slider surfaces share (the desk's and Settings'
  `Slider`, the phone's `TouchSlider`, the remote's `Slider`).

  Until 2026-12-22 it also drew a snail at the slow end and a hare at the
  fast end of the six pace controls (Master Speed, Evolve Speed, the gel
  wheel's and the macro camera's chase, the kaleidoscope's and the moiré
  sheet's spin; PLAN 35d), with a second snail under the middle stop of the
  two spins. The owner, looking at the desk and the phone: "the sliders are
  different for speed: fix that, the sliders should all be the same". They
  were different in three ways a glance catches. The two pictograms took
  about 40 px out of the track, so Speed's thumb travelled less than its
  neighbours' and its ends did not line up with the column above and below;
  the spins' middle snail hung below the track and pushed the row taller;
  and the animals turned from grey to white as the thumb reached an end, a
  second thing on the row changing that no other slider has. So a pace
  control now draws the same bare track as every other slider, and says how
  fast by its readout, as they do. The cubed travel of Speed (`curveOf` in
  `lib/midi.ts`) stays: it is how the hand reaches the slow looks, not how
  the slider looks, and every surface and a MIDI fader share it.

  Lamp Warmth keeps its bulb (PLAN 35e): it is not a pace, and its glow is
  the grade's colour temperature, which the readout's number does not show.
  Its travel is the setting with no curve, so `at` is the warmth over its
  top. Every other setting is returned as it was, so each surface can wrap
  its track without asking which it is.
*/
export function PaceTrack({ settingKey, at, children }: { settingKey: string | null | undefined; at: number; children: ReactNode }) {
  if (settingKey !== 'lampWarmth') return <>{children}</>;
  return (
    <div className="flex items-center gap-2" data-lamp="">
      <Bulb warmth={at * LAMP_WARMTH_MAX} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
