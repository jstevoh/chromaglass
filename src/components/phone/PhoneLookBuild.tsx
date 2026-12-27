import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { LookBuildPickers } from '../settings/LookBuildPickers';
import type { VisualizerSettings } from '../../types';

/**
 * Build a Look on the phone's Looks sheet and on the remote (PLAN 59-54): the
 * sheet's own pickers (settings/LookBuildPickers.tsx) at thumb size, behind
 * one row, because they are a screen long and the sheet is for playing.
 *
 * What was picked is held here until the settings say the same. The remote's
 * settings come back a round trip after a tap, so a second tap inside it read
 * the list as it was before the first and wrote over it: two dyes tapped
 * quickly kept one, and a dragged area jumped back to where it had been.
 */
export function PhoneLookBuild({ settings, onSetting, lookId, disabled = false }: {
  settings: Partial<VisualizerSettings>;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  lookId?: string | null;
  /** Grey and switch off the pickers when the remote has no live show (the fold itself stays openable). */
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState<Partial<VisualizerSettings>>({});
  const set = (patch: Partial<VisualizerSettings>) => { setHeld(h => ({ ...h, ...patch })); onSetting(patch); };
  // Let go of each once the settings carry it, and of everything when another look is on the plate.
  useEffect(() => {
    setHeld((h) => {
      const keys = (Object.keys(h) as (keyof VisualizerSettings)[]).filter(k => settings[k] !== h[k]);
      return keys.length === Object.keys(h).length ? h : Object.fromEntries(keys.map(k => [k, h[k]]));
    });
  }, [settings]);
  useEffect(() => setHeld({}), [lookId]);
  return (
    <div className="mt-3" data-testid="phone-look-build">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} data-testid="phone-look-build-toggle"
        className="flex min-h-[48px] w-full items-center justify-between rounded-lg border border-border bg-elevated px-3.5 py-2 text-left text-[14px] font-medium text-text active:bg-active">
        <span>Build a look</span>
        <ChevronDown size={18} className={`shrink-0 text-text-2 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1 rounded-lg border border-border bg-elevated/50 px-3 pb-3 pt-1">
          <p className="mt-2 text-[12px] leading-snug text-dim">The look's dyes, pours, liquids, the places on the dish its music works, and the picture it opens on.</p>
          <LookBuildPickers settings={{ ...settings, ...held }} onSetting={set} lookId={lookId} thumb disabled={disabled} testId="phone-build" />
        </div>
      )}
    </div>
  );
}
