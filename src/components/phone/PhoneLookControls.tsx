import { FavPickToggle } from './PhoneFavorites';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { VisualizerSettings } from '../../types';
import { Slider, Toggle } from '../ui';
import { PhoneLens } from './PhoneLens';
import { PhoneKaleidoscope } from './PhoneKaleidoscope';
import { PhoneMoire } from './PhoneMoire';
import { PhoneCutGels } from './PhoneCutGels';
import { PhoneLookBuild } from './PhoneLookBuild';
import { PhoneSlitScan } from './PhoneSlitScan';
import { PhoneVideoLoop } from './PhoneVideoLoop';
import { PhoneVideoSignal } from './PhoneVideoSignal';
import { pinSlider } from './PhoneUi';

export interface PhoneLookControlsProps {
  lampGround: number;
  onLampGround: (v: number) => void;
  twoProjectors: number;
  onTwoProjectors: (v: number) => void;
  projectorFocus: number;
  onProjectorFocus: (v: number) => void;
  bubbleGlow: number;
  onBubbleGlow: (v: number) => void;
  bubbleTint: number;
  onBubbleTint: (v: number) => void;
  benDay: number;
  onBenDay: (v: number) => void;
  reaction: { on: boolean; pattern: number; width: number; print: number; ink: number; drift: number };
  onReaction: (patch: Partial<Pick<VisualizerSettings, 'chemistryPattern' | 'chemistryWidth' | 'turingPrint' | 'turingInk' | 'turingDrift'>>) => void;
  /** `lookId`: the look on the plate, for what Build a look calls "its own". */
  mixer: { settings: VisualizerSettings; onSetting: (patch: Partial<VisualizerSettings>) => void; lookId?: string | null };
}

/**
 * The Looks sheet's folded "Look controls" section (PLAN 55-3): stays
 * collapsed when the sheet opens so the looks themselves appear on the first
 * screen, and expands on tap to expose Lamp Ground, Moiré, Two Projectors,
 * Projector Focus, Lens Type, Dye Index Boost, Relief / 3D, Domain Size,
 * Drop Light, Heat, Fizz, Ben-Day Dots, Kaleidoscope and Reaction.
 */
export function PhoneLookControls(p: PhoneLookControlsProps) {
  const [open, setOpen] = useState(false);
  // Whether the Looks sheet opened on a printed or reacting plate: those sliders
  // stay for as long as the sheet is up, so taking them to 0 does not pull them
  // away from under the thumb.
  const [printing] = useState(() => p.benDay > 0.001);
  const [reacting] = useState(() => p.reaction.on);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        data-testid="phone-look-controls-toggle"
        className="mt-3 flex min-h-[48px] w-full items-center justify-between rounded-lg border border-border bg-elevated px-3.5 py-2 text-left text-[14px] font-medium text-text active:bg-active"
      >
        <span>Look controls</span>
        <ChevronDown size={18} className={`shrink-0 text-text-2 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1 rounded-lg border border-border bg-elevated/50 px-3 pb-3 pt-1" data-testid="phone-look-controls">
          <div className="mt-2">
            <Slider label="Lamp Ground" value={p.lampGround} {...pinSlider('lampGround', p.lampGround)} step={0.05} onChange={p.onLampGround}
              touch testId="phone-lamp-ground" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Black, or the lamp shining up through the dye: clear liquid white, deep dye dark.</p>
          </div>
          <PhoneLookBuild settings={p.mixer.settings} onSetting={p.mixer.onSetting} lookId={p.mixer.lookId} />
          <PhoneCutGels settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <PhoneSlitScan settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <PhoneMoire settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <PhoneKaleidoscope settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <PhoneVideoLoop settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <PhoneVideoSignal settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <div className="mt-3">
            <Slider label="Two Projectors" value={p.twoProjectors} {...pinSlider('twoProjectors', p.twoProjectors)} step={1} onChange={p.onTwoProjectors}
              touch testId="phone-two-projectors" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Each plate has its own lamp on the screen, so its clear parts wash the other's colour.</p>
          </div>
          <div className="mt-3">
            <Slider label="Projector Focus" value={p.projectorFocus} {...pinSlider('projectorFocus', p.projectorFocus)} step={0.05} onChange={p.onProjectorFocus}
              touch testId="phone-projector-focus" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">The lens's focus across the liquid: 50% is sharp; either way a bright and a dark line part at every edge.</p>
          </div>
          <div className="mt-3">
            <Slider label="Bubble Glow" value={p.bubbleGlow} {...pinSlider('bubbleGlow', p.bubbleGlow)} min={0} max={1} step={0.05} onChange={p.onBubbleGlow}
              touch testId="phone-bubble-glow" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Bubbles bend the lamp's light: turned up, it fills each dark ring and lands outside as a rim and a glow.</p>
          </div>
          <div className="mt-3">
            <Slider label="Bubble Tint" value={p.bubbleTint} {...pinSlider('bubbleTint', p.bubbleTint)} min={0} max={1} step={0.05} onChange={p.onBubbleTint}
              touch testId="phone-bubble-tint" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">The liquid a bubble leaves on the glass: turned up, its white middle takes the colour around it.</p>
          </div>
          {/* The room's light (lib/nightLamp.ts): the phone is what is in the hand on a sofa when the picture is too bright. */}
          <div className="mt-3">
            <Slider label="Night" value={p.mixer.settings.night ?? 0} {...pinSlider('night', p.mixer.settings.night ?? 0)} step={0.05}
              onChange={(v) => p.mixer.onSetting({ night: v })} touch testId="phone-night" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">For a dark room: less light and a warmer lamp, on every look until you turn it off.</p>
          </div>
          {/* The chemical clock by luminol light alone (wgsl/plateClockGlow.ts, PLAN 62-5). */}
          <div className="mt-3">
            <Slider label="Clock Glow" value={p.mixer.settings.clockGlow ?? 0} {...pinSlider('clockGlow', p.mixer.settings.clockGlow ?? 0)} step={0.05}
              onChange={(v) => p.mixer.onSetting({ clockGlow: v })} touch testId="phone-clock-glow" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Puts out the lamp and lights the chemical clock by its blue wave fronts alone.</p>
          </div>
          {/*
            The room's front row (lib/viewers.ts), beside the projector's own
            controls because it is the same kind of fact: about the wall and
            the seats, not about the look. The phone is what is in the hand at
            a load-in, standing where the front row will sit.
          */}
          <div className="mt-3">
            <Slider label="Closest Viewers" value={p.mixer.settings.closestViewers ?? 0} {...pinSlider('closestViewers', p.mixer.settings.closestViewers ?? 0)} step={1}
              onChange={(v) => p.mixer.onSetting({ closestViewers: v })} touch testId="phone-closest-viewers" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">How near the front row sits. Nearer narrows whole-glass presses and slows Frame Sway and the dish's motor; the flow in the liquid is not touched.</p>
          </div>
          <PhoneLens settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          <div className="mt-3">
            <Slider label="Dye Index Boost" value={p.mixer.settings.dyeIndexBoost ?? 1} {...pinSlider('dyeIndexBoost', p.mixer.settings.dyeIndexBoost ?? 1)} step={1} onChange={(v) => p.mixer.onSetting({ dyeIndexBoost: v })}
              touch testId="phone-dye-index-boost" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">How much the dye bends light: ×1 is real dye, too faint to see. Turn it up for the bright and dark lines at a dye&apos;s edge.</p>
          </div>
          {/* The look's opening (PLAN 59-55): how fresh it is each time, or the same one every night. */}
          <div className="mt-3">
            <Slider label="Opening Variety" value={p.mixer.settings.openingVariety ?? 0} {...pinSlider('openingVariety', p.mixer.settings.openingVariety ?? 0)} step={0.05}
              onChange={(v) => p.mixer.onSetting({ openingVariety: v })} touch testId="phone-opening-variety" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">How differently the look's first picture is set down each time it opens.</p>
            <Toggle label="Same Opening" on={!!p.mixer.settings.openingSame} onChange={on => p.mixer.onSetting({ openingSame: on })} testId="phone-opening-same" />
          </div>
          {/* The hand that rolls the top glass from kick to kick (lib/glassRoll.ts, PLAN 38w-36), and the switch it needs. */}
          <div className="mt-3">
            <Slider label="Glass Roll" value={p.mixer.settings.glassRoll ?? 0} {...pinSlider('glassRoll', p.mixer.settings.glassRoll ?? 0)} step={0.05}
              onChange={(v) => p.mixer.onSetting(v > 0 ? { glassRoll: v, kickGlass: true } : { glassRoll: v })} touch testId="phone-glass-roll" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">The kick&apos;s hand rolls the top glass round the dish and carries the drops past each other. Beat Squeeze is how hard it bears.</p>
          </div>
          {/* The ferrofluid drop's three dials (PLAN 29f): how much it beads up,
              the size it pours at, and where its corner light sits. */}
          <div className="mt-3">
            <Slider label="Relief / 3D" value={p.mixer.settings.macroRelief ?? 0.7} {...pinSlider('macroRelief', p.mixer.settings.macroRelief ?? 0.7)} step={0.05}
              onChange={(v) => p.mixer.onSetting({ macroRelief: v })} touch testId="phone-drop-bead" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">How much the ferrofluid drop beads up in the close-up, from flat to domed.</p>
          </div>
          {/* Fine Edges (PLAN 47a-3): the closeup's dye drawn with thin edges, beside the closeup's other dial here. */}
          <div className="mt-3">
            <Slider label="Fine Edges" value={p.mixer.settings.macroEdge ?? 0} {...pinSlider('macroEdge', p.mixer.settings.macroEdge ?? 0)} step={0.05}
              onChange={(v) => p.mixer.onSetting({ macroEdge: v })} touch testId="phone-fine-edges" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Thin dye edges in the close-up. To half: crisp threads and bands. Past half: soft rims become clear outlines.</p>
          </div>
          <div className="mt-3">
            <Slider label="Domain Size" value={p.mixer.settings.phaseScale ?? 0.4} {...pinSlider('phaseScale', p.mixer.settings.phaseScale ?? 0.4)} step={0.05}
              onChange={(v) => p.mixer.onSetting({ phaseScale: v })} touch testId="phone-drop-size" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">The size ferrofluid drops pour at on the plate.</p>
          </div>
          <div className="mt-3">
            <Slider label="Drop Light" value={p.mixer.settings.dropLight ?? 0} {...pinSlider('dropLight', p.mixer.settings.dropLight ?? 0)} step={1}
              onChange={(v) => p.mixer.onSetting({ dropLight: v })} touch testId="phone-drop-light" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Turns the light around the close-up drop from upper left, keeping its height.</p>
          </div>
          <div className="mt-3">
            <Slider label="Heat" value={p.mixer.settings.heat ?? 0} {...pinSlider('heat', p.mixer.settings.heat ?? 0)} step={0.05} onChange={(v) => p.mixer.onSetting({ heat: v })}
              touch testId="phone-heat" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">The projector lamp&apos;s heat in the dish: hold a finger on the glass to block the fan&apos;s air and boil the spot.</p>
          </div>
          <div className="mt-3">
            <Slider label="Fizz" value={p.mixer.settings.bubbleFizz ?? 0} {...pinSlider('bubbleFizz', p.mixer.settings.bubbleFizz ?? 0)} step={0.05} onChange={(v) => p.mixer.onSetting({ bubbleFizz: v })}
              touch testId="phone-fizz" />
            <p className="-mt-3 text-[12px] leading-snug text-dim">Bubbles the liquid makes by itself, like a fizzy drink: they grow on the glass and let go, most where Heat has warmed it.</p>
          </div>
          {(printing || p.benDay > 0.001) && (
            <div className="mt-3">
              <Slider label="Ben-Day Dots" value={p.benDay} {...pinSlider('benDay', p.benDay)} step={0.05} onChange={p.onBenDay}
                touch testId="phone-ben-day" />
              <p className="-mt-3 text-[12px] leading-snug text-dim">The plate printed as a comic: flat inks, black lines, the pale washes in dots.</p>
            </div>
          )}
          {(reacting || p.reaction.on) && (
            <div className="mt-3" data-testid="phone-reaction">
              <Slider label="Pattern" value={p.reaction.pattern} {...pinSlider('chemistryPattern', p.reaction.pattern)} step={0.05} onChange={(v) => p.onReaction({ chemistryPattern: v })}
                touch testId="phone-reaction-pattern" />
              <Slider label="Pattern Width" value={p.reaction.width} {...pinSlider('chemistryWidth', p.reaction.width)} step={0.01} onChange={(v) => p.onReaction({ chemistryWidth: v })}
                touch testId="phone-reaction-width" />
              <Slider label="Turing Print" value={p.reaction.print} {...pinSlider('turingPrint', p.reaction.print)} step={0.05} onChange={(v) => p.onReaction({ turingPrint: v })}
                touch testId="phone-turing-print" />
              <Slider label="Print Ink" value={p.reaction.ink} {...pinSlider('turingInk', p.reaction.ink)} step={0.01} onChange={(v) => p.onReaction({ turingInk: v })}
                touch testId="phone-turing-ink" />
              <Slider label="Print Drift" value={p.reaction.drift} {...pinSlider('turingDrift', p.reaction.drift)} step={0.05} onChange={(v) => p.onReaction({ turingDrift: v })}
                touch testId="phone-turing-drift" />
              <p className="-mt-3 text-[12px] leading-snug text-dim">The reaction growing on the plate: its pattern, the stripe's width, and starch in the dish, which prints it black on the lamp, or another indicator's colour.</p>
            </div>
          )}
        </div>
      )}
      {/* Starring looks for Shuffle (PLAN 14z-7), right above the looks it stars. */}
      <FavPickToggle />
    </>
  );
}
