import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { LookBuildPickers } from '../settings/LookBuildPickers';
import type { VisualizerSettings } from '../../types';

/**
 * Build a Look on the phone's Looks sheet and on the remote (PLAN 59-54): the
 * sheet's own pickers (settings/LookBuildPickers.tsx) at thumb size, behind
 * one row, because they are a screen long and the sheet is for playing.
 */
export function PhoneLookBuild({ settings, onSetting, lookId }: {
  settings: Partial<VisualizerSettings>;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  lookId?: string | null;
}) {
  const [open, setOpen] = useState(false);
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
          <LookBuildPickers settings={settings} onSetting={onSetting} lookId={lookId} thumb testId="phone-build" />
        </div>
      )}
    </div>
  );
}
