import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Info, Pin } from 'lucide-react';
import { createPortal } from 'react-dom';
import { VisualizerSettings } from '../../types';
import { curveOf, handValueAt, travelOf } from '../../lib/midi';
import { PIN_RANGE, type DeskSurface } from '../../lib/deskPins';
import { LIT } from '../ui';
import { PaceTrack } from '../ui/Pace';
import { readSetting } from '../../lib/readout';
import { helpFor } from '../../lib/controlHelp';
import { useControlTip } from '../ui/ControlTip';
import { usePortalBody } from '../portalBody';

/*
  The two controls every section draws (PLAN 19ai-9, moved from SettingsPanel.tsx
  verbatim): the pin button that puts a control on a desk, and the slider that
  carries it. Here rather than in a section's file because all ten use them.
*/

/**
 * Pinning a control onto a desk.
 *
 * Every slider in this panel offers a 24 px pin button that opens a menu to
 * put the control on Rides or Recipe (PLAN 55-26: replaces the cryptic "Ri" /
 * "Re" chips). It stays on the control itself because the moment you want a
 * fader out where you can reach it is the moment you are looking at it.
 *
 * Passed through a context rather than a prop, because it has to reach
 * eighty-six call sites and threading it would have meant eighty-six edits
 * every time the shape changed.
 */
export interface PinApi {
  perform: (keyof VisualizerSettings)[];
  design: (keyof VisualizerSettings)[];
  onPin: (desk: DeskSurface, key: keyof VisualizerSettings, on: boolean) => void;
}
export const PinContext = React.createContext<PinApi | null>(null);

export const PinChips = React.memo(function PinChips({ settingKey }: { settingKey: keyof VisualizerSettings }) {
  const api = React.useContext(PinContext);
  const body = usePortalBody();
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ right: number; top?: number; bottom?: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const view = body.ownerDocument.defaultView ?? window;
    const above = r.bottom + 96 > view.innerHeight && r.top > 96;
    setPos({
      right: Math.max(8, view.innerWidth - r.right),
      ...(above ? { bottom: view.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
    });
  }, [open, body]);

  useEffect(() => {
    if (!open) return;
    const doc = body.ownerDocument;
    const view = doc.defaultView ?? window;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    doc.addEventListener('pointerdown', onDown, true);
    view.addEventListener('keydown', onKey, true);
    view.addEventListener('scroll', onScroll, true);
    view.addEventListener('resize', onResize);
    return () => {
      doc.removeEventListener('pointerdown', onDown, true);
      view.removeEventListener('keydown', onKey, true);
      view.removeEventListener('scroll', onScroll, true);
      view.removeEventListener('resize', onResize);
    };
  }, [open, body]);

  if (!api) return null;
  // Only what a desk can actually draw. A chip on a control the strip would
  // drop on the next reload is a button that lies.
  if (!PIN_RANGE.has(String(settingKey))) return null;
  const onPerform = api.perform.includes(settingKey);
  const onDesign = api.design.includes(settingKey);
  const pinned = onPerform || onDesign;
  const where = onPerform && onDesign ? 'Rides and Recipe' : onPerform ? 'Rides' : onDesign ? 'Recipe' : '';
  const tip = pinned ? `Pinned to ${where}. Click to change.` : 'Pin to Rides or Recipe';
  const item = (desk: DeskSurface, name: string) => {
    const on = desk === 'perform' ? onPerform : onDesign;
    return (
      <button
        key={desk}
        type="button"
        role="menuitemcheckbox"
        aria-checked={on}
        onClick={() => { api.onPin(desk, settingKey, !on); setOpen(false); }}
        title={on ? `On ${name}. Click to take it off.` : `Put this on ${name}`}
        data-testid={`pin-${desk}-${String(settingKey)}`}
        className={`flex min-h-[28px] w-full items-center justify-between gap-3 rounded-sm px-2.5 py-1 text-left text-[13px] transition-colors ${
          on ? LIT : 'text-text-2 hover:bg-hover hover:text-text'
        }`}
      >
        <span>{name}</span>
        {on && <Check size={13} aria-hidden="true" />}
      </button>
    );
  };
  return (
    <span className="hidden items-center sm:flex pointer-coarse:hidden" data-testid={`pins-${String(settingKey)}`}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={pinned ? `Pinned to ${where}` : 'Pin to Rides or Recipe'}
        title={tip}
        data-testid={`pin-menu-${String(settingKey)}`}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
          pinned
            ? LIT
            : 'border-white/15 text-dim hover:border-white/40 hover:text-text'
        }`}
      >
        <Pin size={12} aria-hidden="true" />
      </button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label="Pin to desk"
          data-testid={`pin-menu-list-${String(settingKey)}`}
          style={{ position: 'fixed', right: pos.right, top: pos.top, bottom: pos.bottom }}
          className="z-[80] flex min-w-[124px] flex-col gap-0.5 rounded-md border border-border-strong bg-elevated p-1 shadow-lg"
        >
          {item('perform', 'Rides')}
          {item('design', 'Recipe')}
        </div>,
        body,
      )}
    </span>
  );
});

/**
 * A labelled range. Lives outside the panel: defined inside it, it was a new
 * component type on every render, so every slider remounted on every change
 * and a drag died after its first step. `disabled` is the reason the control
 * cannot do anything with the current settings; it is shown greyed with that
 * reason as its tooltip.
 */
/**
 * `curve` bends the travel without touching the value.
 *
 * A control whose useful range is all at one end is a control with no
 * resolution where it is played. Speed is the case: thirty of thirty-two
 * looks sit in the bottom 27% of its 0–0.3 range, and the median at 10% of
 * the way along, so the whole of the plate's usable tempo was a centimetre of
 * the throw. At `curve: 3` half the travel is 0.0375 and the slow end gets
 * the bottom third.
 *
 * The stored setting is unchanged — only where the handle sits for it — so
 * looks, patches and song cues written before this mean exactly what they
 * meant. The curve comes from `LEARNABLE_SETTINGS` so the phone, a MIDI
 * fader and its LED ring all bend the same way; see `curveOf` in `midi.ts`.
 */
export const Slider = React.memo(({ label, value, min, max, step, onChange, icon: Icon, disabled, muted, settingKey }: { label: string; value: number | undefined; min: number; max: number; step: number; onChange: (v: number) => void; icon?: React.ComponentType<{ size?: number }>; disabled?: string | false; muted?: string | false; settingKey?: keyof VisualizerSettings }) => {
  const safeValue = value ?? 0;
  const curve = settingKey ? curveOf(settingKey) : 1;
  // What the control does, as the desk's hover card says it (PLAN.md 8j); a
  // tap on the name opens it where there is no hover.
  const line = helpFor(settingKey);
  const greyed = !!(disabled || muted);
  const tip = useControlTip({ name: label, help: line, value: disabled ? undefined : readSetting(String(settingKey ?? ''), safeValue, min, max), disabled: !!disabled, hint: muted || undefined });
  return (
    <div ref={el => { tip.anchor.current = el; }} {...tip.bind} className={`mb-3 flex min-w-0 flex-col gap-1 ${greyed ? 'opacity-65' : ''}`} title={muted || disabled || undefined} data-disabled={disabled ? 'true' : undefined} data-muted={muted ? 'true' : undefined} data-slider="">
      {tip.card}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        {/*
          The rail beside this pane is sentence case and so is every control
          on both desks; only in here was a control's own name shouted. Two
          type conventions touching each other reads as two different
          programs, and the shouting one was the one describing eighty
          controls. Section headings keep their uppercase eyebrow, which the
          rail's category headers share — that is a level, not a label.

          Labels wrap at word boundaries instead of truncating in the two-column
          Settings drawer and Patches envelope cards (PLAN 55-13c: 19 slider
          labels and all four Envelope Attack/Decay rows were cut in 49-96 px
          label columns). Keeping the header row `flex-wrap` with default
          `min-width: auto` on the label container lets short labels stay on one
          line beside the pin button and readout, multi-word labels wrap cleanly
          onto two lines at spaces, and any single word wider than the leftover
          column push the pin and readout onto a second line instead of clipping
          or breaking mid-word.
        */}
        <div className={`flex max-w-full flex-1 items-center gap-1.5 text-[13px] font-medium leading-tight ${greyed ? 'text-dim' : 'text-text-2'}`}>
          {Icon && <span className="shrink-0"><Icon size={14} /></span>}
          {line ? (
            <button
              type="button"
              onClick={tip.toggle}
              className="inline-flex min-h-6 min-w-6 max-w-full items-center gap-1 text-left pointer-coarse:min-h-[44px]"
            >
              <span>{label}</span>
              <Info size={12} className="hidden shrink-0 text-white/45 pointer-coarse:inline" aria-hidden />
            </button>
          ) : (
            <span>{label}</span>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {settingKey && <PinChips settingKey={settingKey} />}
          {/*
            Keep the readout badge compact when disabled ("Off") so long
            prerequisite sentences never crush the slider's name or collide
            with the next column's P/D chips; the reason sits on its own
            line below (H6-02).
          */}
          <span className={`min-w-[44px] rounded-md bg-white/[0.06] px-1.5 py-0.5 text-center font-mono text-[12px] font-medium tabular-nums ${greyed ? 'text-dim' : 'text-text'}`}>
            {disabled ? 'Off' : readSetting(String(settingKey ?? ''), safeValue, min, max)}
          </span>
        </div>
      </div>
      {typeof disabled === 'string' && disabled && (
        <p className="text-[12px] leading-snug text-text-2" data-disabled-reason="">{disabled}</p>
      )}
      <PaceTrack settingKey={settingKey} at={Math.max(0, Math.min(1, (curve === 1 ? (safeValue - min) / Math.max(1e-9, max - min) : travelOf(safeValue, min, max, curve))))}>
        <input
          type="range"
          min={curve === 1 ? min : 0}
          max={curve === 1 ? max : 1}
          step={curve === 1 ? step : 0.001}
          value={curve === 1 ? safeValue : travelOf(safeValue, min, max, curve)}
          disabled={!!disabled}
          aria-label={label}
          onChange={(e) => {
            const raw = parseFloat(e.target.value);
            if (curve === 1) { onChange(raw); return; }
            // Three figures, not the setting's step: see handValueAt.
            onChange(handValueAt(raw, min, max, curve));
          }}
          className={`set-range ${muted ? 'is-muted' : ''}`}
          style={{ '--fill': `${Math.round(100 * (curve === 1 ? (safeValue - min) / Math.max(1e-9, max - min) : travelOf(safeValue, min, max, curve)))}%` } as React.CSSProperties}
        />
      </PaceTrack>
    </div>
  );
});
