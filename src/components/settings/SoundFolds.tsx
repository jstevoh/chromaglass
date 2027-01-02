import React, { useEffect, useState } from 'react';
import type { OscOutLabel } from '../../lib/oscOut';
import type { DawBridgeStatus } from '../../lib/dawBridge';
import type { LinkStatus } from '../../lib/tempo';

/*
  Foldable groups for Settings → Sound (sound-section-depth).

  Settings' Sound section ran to 3.54 screens at 900×860 (`qa` holds every
  section under 3), because one-time setup rows sat permanently open beside
  the sources and the controls a performer actually rides during a show.

  Two folds live here, styled after `MusicHandsFold` (`HandControls.tsx`):
  - `OtherProgramsFold`: Ableton Link, the ChromaGlass Bridge plugin (DAW),
    and OSC out. Closed by default with a status line on its header ("All off",
    "Link on", etc.); opens itself whenever one of them is on or in trouble
    (an error or unexpected stop — not a licence lock, which would hold the
    group open on every free/Home machine with a show server), or when the
    Settings search matches what sits inside it.
  - `SetupFold`: Input Delay and On a New Song, both set up once and left
    alone during a show. Closed by default; opens itself when Settings search
    matches what sits inside it.

  Both hide their body with `hidden` rather than unmounting, so every
  `data-testid` stays in the DOM and appears immediately when opened. When
  `alwaysOpen` is true (a desk panel, `embed`), children render directly so
  the panel shows the same controls unchanged.
*/

const OTHER_PROGRAMS_HAY =
  'other programs ableton link bitwig traktor aum daw bridge plugin logic live vst au osc out resolume vdmx touchdesigner vj';

const SETUP_HAY =
  'input delay lag controller pad on a new song random look keep crossfade setup set up shuffle every timer drop starred favorites favourites stars';

/** Read Settings' search input without changing `SettingsPanel.tsx` or `SectionCtx`. */
export function useSettingsSearchQuery(disabled: boolean): string {
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (disabled || typeof document === 'undefined') { setQuery(''); return; }
    const panel = document.querySelector('[data-testid="settings-panel"]');
    const input = panel?.querySelector('[data-testid="settings-search"]') as HTMLInputElement | null;
    if (!panel || !input) return;
    const sync = () => setQuery(input.value.trim().toLowerCase());
    sync();
    const onInput = () => sync();
    // Clicking the Clear button resets React's controlled value without firing `input`.
    const onClick = (e: Event) => {
      const target = e.target as Element | null;
      if (target?.closest('[aria-label="Clear the search"]')) {
        setTimeout(sync, 0);
      }
    };
    input.addEventListener('input', onInput);
    panel.addEventListener('click', onClick);
    return () => {
      input.removeEventListener('input', onInput);
      panel.removeEventListener('click', onClick);
    };
  }, [disabled]);
  return disabled ? '' : query;
}

export function matchesOtherPrograms(q: string): boolean {
  if (!q) return false;
  if (q.includes('osc out') || q.includes('ableton link') || q.includes('other programs') || q.includes('daw bridge')) return true;
  const words = q.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every(w => OTHER_PROGRAMS_HAY.includes(w));
}

export function matchesSetup(q: string): boolean {
  if (!q) return false;
  if (q.includes('input delay') || q.includes('new song') || q.includes('random look') || q.includes('set up') || q.includes('shuffle')) return true;
  const words = q.split(/\s+/).filter(Boolean);
  // "input" alone usually means the audio interface picker, not Input Delay.
  if (words.length === 1 && words[0] === 'input') return false;
  return words.length > 0 && words.every(w => SETUP_HAY.includes(w));
}

export function otherProgramsSummary({
  link,
  audioSource,
  dawStatus,
  oscOut,
}: {
  link?: LinkStatus;
  audioSource?: string;
  dawStatus?: DawBridgeStatus;
  oscOut?: OscOutLabel | null;
}): { line: string; activeOrTrouble: boolean } {
  const parts: string[] = [];
  if (link?.available && link.on) parts.push('Link on');
  if (dawStatus?.error) parts.push('DAW error');
  else if (audioSource === 'daw' || dawStatus?.on) parts.push('DAW on');
  if (oscOut?.on) parts.push('OSC on');
  else if (oscOut?.says.startsWith('off (')) parts.push('OSC stopped');
  return {
    line: parts.length ? parts.join(' \u00b7 ') : 'All off',
    activeOrTrouble: parts.length > 0,
  };
}

export function OtherProgramsFold({
  link,
  audioSource,
  dawStatus,
  oscOut,
  searchQuery,
  alwaysOpen,
  children,
}: {
  link?: LinkStatus;
  audioSource?: string;
  dawStatus?: DawBridgeStatus;
  oscOut?: OscOutLabel | null;
  searchQuery: string;
  alwaysOpen: boolean;
  children: React.ReactNode;
}) {
  const { line, activeOrTrouble } = otherProgramsSummary({ link, audioSource, dawStatus, oscOut });
  const [open, setOpen] = useState(activeOrTrouble);
  useEffect(() => {
    if (activeOrTrouble) setOpen(true);
  }, [activeOrTrouble]);
  if (alwaysOpen) return <>{children}</>;
  const expanded = open || matchesOtherPrograms(searchQuery);
  return (
    <div className="flex flex-col gap-1.5" data-testid="other-programs-group">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={expanded}
        data-testid="other-programs-fold"
        className="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-left transition-colors hover:bg-white/10"
      >
        <span className="text-[12px] font-medium text-text">Other programs</span>
        <span className="flex min-w-0 items-center gap-2 text-[12px]">
          <span className="truncate text-dim" data-testid="other-programs-summary">{line}</span>
          <span className="shrink-0 text-text-2">{expanded ? 'Fold' : 'Open'}</span>
        </span>
      </button>
      <div className={expanded ? 'flex flex-col gap-2 pl-1' : 'hidden'}>
        {children}
      </div>
    </div>
  );
}

export function SetupFold({
  summary,
  searchQuery,
  alwaysOpen,
  children,
}: {
  summary: string;
  searchQuery: string;
  alwaysOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (alwaysOpen) return <>{children}</>;
  const expanded = open || matchesSetup(searchQuery);
  return (
    <div className="mb-2 flex flex-col gap-1.5" data-testid="sound-setup-group">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={expanded}
        data-testid="sound-setup-fold"
        className="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-left transition-colors hover:bg-white/10"
      >
        <span className="text-[12px] font-medium text-text">Input delay, new songs &amp; Shuffle</span>
        <span className="flex min-w-0 items-center gap-2 text-[12px]">
          <span className="truncate text-dim" data-testid="sound-setup-summary">{summary}</span>
          <span className="shrink-0 text-text-2">{expanded ? 'Fold' : 'Open'}</span>
        </span>
      </button>
      <div className={expanded ? 'flex flex-col gap-1 pl-1' : 'hidden'}>
        {children}
      </div>
    </div>
  );
}
