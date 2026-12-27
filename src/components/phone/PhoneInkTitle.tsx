import { Slider, SwitchPill } from '../ui';
import { readSetting } from '../../lib/readout';
import { askLogoReveal, LOGO_REVEAL_BEATS, LOGO_REVEAL_BEATS_MAX, LOGO_REVEAL_BEATS_MIN } from '../../lib/logoReveal';
import { showShowWarning } from '../../lib/showWarning';
import type { VisualizerSettings } from '../../types';

/**
 * The phone's Title switch (PLAN 37x-10): each new song's credit put up as
 * the corner caption (37x-10j) when a song starts. The same setting as the
 * desk's "Song titles" (Logo & Titles), bound to `inkTitle`. Until
 * 2026-11-12 a Caption / Ink choice sat under it, and the ink's Sweep; the
 * owner shelved the ink then (37x-10m, "this poured option never really
 * worked"), so both are gone and a title is always the caption. Shared by
 * the phone's own layout (the More sheet) and the remote's Controls during
 * a live set, where the Live Show is run from (CLAUDE.md: the phone shares,
 * never forks). Under it, the Logo melt switch (`logoMelt`, PLAN 37x-11):
 * the logo poured at the start of a stream or a recording. And under that the
 * Show warning switch (`showWarning`, PLAN 14r-7): the photosensitivity card
 * at the same two moments. Between them, the Logo Reveal (PLAN 37x-12): the
 * loaded logo poured as thick ink, held Logo hold's beats, then let go on a
 * kick (or, with Logo keep, until the next look); the desk's Reveal logo, Logo hold
 * and Logo keep (Settings → Logo & Titles).
 */
export function PhoneInkTitle({ settings, onSetting, disabled = false, testId = 'phone-ink-title', hasMark = false, onReveal = askLogoReveal, onWarn = showShowWarning }: {
  settings: Partial<Pick<VisualizerSettings, 'inkTitle' | 'logoMelt' | 'logoRevealBeats' | 'logoRevealKeep' | 'showWarning'>> | null | undefined;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  disabled?: boolean;
  testId?: string;
  /** Whether a logo is loaded (the Mixer's mark): without one there is nothing to reveal. */
  hasMark?: boolean;
  /** Reveal the logo: on the show's own screen at once, from a remote through its action. */
  onReveal?: () => void;
  /** Put the photosensitivity warning up now: on the show's own screen at once, from a remote through its action. */
  onWarn?: () => void;
}) {
  const beats = settings?.logoRevealBeats ?? LOGO_REVEAL_BEATS;
  const on = !!settings?.inkTitle;
  const melt = !!settings?.logoMelt;
  const keep = !!settings?.logoRevealKeep;
  // On unless the show says off: a phone reading a display from before the switch sees it as the display draws it.
  const warn = settings?.showWarning !== false;
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid={testId}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onSetting({ inkTitle: !on })}
        disabled={disabled}
        data-testid={`${testId}-switch`}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left disabled:opacity-65"
      >
        <span className="flex flex-col">
          <span className="text-[13px] font-semibold text-text">Song titles</span>
          <span className="text-[12px] text-dim">Each new song&apos;s credit in the corner, then gone</span>
        </span>
        <SwitchPill on={on} />
      </button>
      {/* The logo melted at the start of a film or stream (PLAN 37x-11): the desk's "Melt the logo at the start". */}
      <button
        type="button"
        role="switch"
        aria-checked={melt}
        onClick={() => onSetting({ logoMelt: !melt })}
        disabled={disabled}
        data-testid={`${testId}-logo`}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left disabled:opacity-65"
      >
        <span className="flex flex-col">
          <span className="text-[13px] font-semibold text-text">Logo melt</span>
          <span className="text-[12px] text-dim">The logo poured as ink when the stream, a recording or a song film starts, then melted away</span>
        </span>
        <SwitchPill on={melt} />
      </button>
      {/* The Logo Reveal (PLAN 37x-12): the desk's Reveal logo and Logo hold. */}
      <button
        type="button"
        onClick={() => onReveal()}
        disabled={disabled || !hasMark}
        data-testid={`${testId}-reveal`}
        className="min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-[13px] text-text-2 active:bg-active disabled:opacity-65"
      >
        <span className="flex flex-col">
          <span className="font-semibold text-text">Reveal logo</span>
          <span className="text-[12px] text-dim">{!hasMark ? 'Load a logo on the desk first (Logo & Titles)' : keep ? 'Poured into the liquid, held until the next look sweeps it away' : 'Poured into the liquid, held, then carried off on the next kick'}</span>
        </span>
      </button>
      <Slider label="Logo hold" value={beats} min={LOGO_REVEAL_BEATS_MIN} max={LOGO_REVEAL_BEATS_MAX} step={1}
        display={readSetting('logoRevealBeats', beats, LOGO_REVEAL_BEATS_MIN, LOGO_REVEAL_BEATS_MAX)} midiKey="setting:logoRevealBeats"
        onChange={(x) => onSetting({ logoRevealBeats: x })} touch disabled={disabled} testId={`${testId}-hold`} />
      {/* Logo keep (PLAN 37x-12d): the desk's "Logo keep", held until the next look instead of Logo hold's beats. */}
      <button
        type="button"
        role="switch"
        aria-checked={keep}
        onClick={() => onSetting({ logoRevealKeep: !keep })}
        disabled={disabled}
        data-testid={`${testId}-keep`}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left disabled:opacity-65"
      >
        <span className="flex flex-col">
          <span className="text-[13px] font-semibold text-text">Logo keep</span>
          <span className="text-[12px] text-dim">Reveal logo holds it until the next look starts, which sweeps it away</span>
        </span>
        <SwitchPill on={keep} />
      </button>
      {/* The photosensitivity warning at a show's start (PLAN 14r-7): the desk's "Show warning". */}
      <button
        type="button"
        role="switch"
        aria-checked={warn}
        onClick={() => onSetting({ showWarning: !warn })}
        disabled={disabled}
        data-testid={`${testId}-warning`}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left disabled:opacity-65"
      >
        <span className="flex flex-col">
          <span className="text-[13px] font-semibold text-text">Show warning</span>
          <span className="text-[12px] text-dim">A photosensitivity warning across the top when the stream or a recording starts</span>
        </span>
        <SwitchPill on={warn} />
      </button>
      {/* Putting the warning up on demand (PLAN 14r-8): works whatever Show warning says. */}
      <button
        type="button"
        onClick={() => onWarn()}
        disabled={disabled}
        data-testid={`${testId}-warn`}
        className="min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-[13px] text-text-2 active:bg-active disabled:opacity-65"
      >
        <span className="flex flex-col">
          <span className="font-semibold text-text">Warn</span>
          <span className="text-[12px] text-dim">Put the photosensitivity warning up now for nine seconds</span>
        </span>
      </button>
    </div>
  );
}
