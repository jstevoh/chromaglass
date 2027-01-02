import { FavStar } from '../ui/FavStar';
import { memo, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { groupedShippedLooks, type ShippedLookItem } from '../../lib/lookStills';
import { STACK_PAIRING_NOTE } from '../../lib/stackedLook';
import { isPackLocked } from '../../lib/tierGates';
import { PRESETS } from '../../presets';
import { STACKED_LOOKS } from '../../presetsStacked';
import { TierLockBadge, openTierLock } from '../TierLock';
import { LIT } from '../ui';

const lookNameById = new Map(PRESETS.map(p => [p.id, p.name]));
const stackPairById = new Map(
  STACKED_LOOKS.map(s => [
    s.id,
    {
      front: lookNameById.get(s.front) ?? s.front,
      back: lookNameById.get(s.back) ?? s.back,
    },
  ]),
);

/**
 * The desk's Looks grid (PLAN 34b-1).
 *
 * The phone has its Looks sheet, while the desk had only the document menu
 * (New, Save, and user-saved presets) and no visual picker for the shipped
 * looks. The folded desk of a narrow window draws this same grid: the old
 * overlay's `PresetMenu` that it had instead was deleted in 49c-2.
 * `looks-grid-open` in the desk header opens `looks-grid`, drawing one card
 * `looks-grid-<id>` per shipped preset from `groupedShippedLooks()`, each
 * showing the same lazy-loaded WebP still (`public/looks/<id>.webp`) as the
 * narrow menu and the phone sheet without running a solver to draw a card.
 *
 * The Stack view (`looks-view-stack`, PLAN 16a-stacks-c) gathers the stacked
 * looks on their own page with the pairing note explaining why two bright looks
 * under Two Projectors blow out pink-white.
 */
export const LooksGrid = memo(function LooksGrid({
  label = 'Looks',
  activeLookId,
  onSelectLook,
  open: controlledOpen,
  onClose,
}: {
  label?: string;
  activeLookId: string | null;
  onSelectLook: (id: string) => void;
  /** When provided, the caller (the header's look menu) owns opening and closing. */
  open?: boolean;
  onClose?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [view, setView] = useState<'all' | 'stack'>('all');
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const close = () => {
    setView('all');
    if (controlled) onClose?.();
    else setInternalOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setView('all');
        if (controlled) onClose?.();
        else setInternalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, controlled, onClose]);

  const groups = groupedShippedLooks();
  const stackedPresets = groups.find(g => g.label === 'Stacked')?.presets ?? [];

  const renderCard = (item: ShippedLookItem, showPairing = false) => {
    const active = item.id === activeLookId;
    const locked = isPackLocked(item.pack);
    const pair = showPairing ? stackPairById.get(item.id) : undefined;
    return (
      // The card and its star share this wrapper: the star is a button of its own over the still's corner, never inside the card's (ui/FavStar.tsx).
      <div key={item.id} className="relative flex min-w-0">
      <button
        type="button"
        aria-current={active ? 'true' : undefined}
        data-testid={`looks-grid-${item.id}`}
        onClick={() => {
          if (locked) openTierLock('moire', { itemName: item.name });
          else onSelectLook(item.id);
          close();
        }}
        title={item.description}
        className={`flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border p-2 text-left transition-colors ${
          active
            ? LIT
            : 'border-border bg-elevated text-text hover:bg-hover'
        }`}
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-black">
          <img
            src={item.still}
            loading="lazy"
            alt=""
            draggable={false}
            className="block h-full w-full object-cover"
          />
        </div>
        <div className="mt-2 flex w-full items-center justify-between gap-1.5">
          <span className="truncate text-[13px] font-medium">
            {item.name}
          </span>
          {locked && <TierLockBadge label="Home · Pro" />}
        </div>
        {pair && (
          <div className="mt-1 w-full truncate text-[12px] text-text-2">
            Front: {pair.front} · Back: {pair.back}
          </div>
        )}
      </button>
      <FavStar id={item.id} name={item.name} className="absolute right-3.5 top-3.5" />
      </div>
    );
  };

  return (
    <>
      {!controlled && (
        <button
          type="button"
          onClick={() => setInternalOpen(v => !v)}
          aria-expanded={open}
          aria-haspopup="dialog"
          title="Browse all looks"
          data-testid="looks-grid-open"
          className={`flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[13px] font-medium transition-colors ${
            open ? LIT : 'text-text-2 hover:bg-hover hover:text-text'
          }`}
        >
          <span>{label}</span>
          <span className="text-[12px]" aria-hidden="true">▾</span>
        </button>
      )}
      {open && createPortal(
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-6 backdrop-blur-sm"
          onClick={close}
        >
          <div
            role="dialog"
            aria-label="Looks"
            data-testid="looks-grid"
            onClick={e => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-[960px] flex-col overflow-hidden rounded-xl border border-border-strong bg-surface shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-[14px] font-medium text-text">Looks</span>
                <div
                  role="group"
                  aria-label="Looks view"
                  className="flex items-center gap-1 rounded-md border border-border bg-elevated p-0.5"
                >
                  {([['all', 'All'], ['stack', 'Stack']] as const).map(([v, text]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={view === v}
                      data-testid={`looks-view-${v}`}
                      onClick={() => setView(v)}
                      className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
                        view === v ? LIT : 'text-text-2 hover:bg-hover hover:text-text'
                      }`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close looks"
                data-testid="looks-grid-close"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[14px] text-text-2 hover:bg-hover hover:text-text"
              >
                ×
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {view === 'stack' ? (
                <div data-testid="looks-stack-page">
                  <div className="mb-2 px-1 text-[12px] font-medium uppercase tracking-wider text-muted">
                    Stack
                  </div>
                  <p
                    className="mb-4 max-w-[68ch] px-1 text-[13px] leading-relaxed text-text-2"
                    data-testid="looks-stack-note"
                  >
                    {STACK_PAIRING_NOTE}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {stackedPresets.map(item => renderCard(item, true))}
                  </div>
                </div>
              ) : (
                groups.map(g => (
                  <div key={g.label} className="mb-5 last:mb-0">
                    <div className="mb-2 px-1 text-[12px] font-medium uppercase tracking-wider text-muted">
                      {g.label}
                    </div>
                    {g.label === 'Stacked' && (
                      <p
                        className="mb-3 max-w-[68ch] px-1 text-[13px] leading-snug text-text-2"
                        data-testid="looks-stack-note"
                      >
                        {STACK_PAIRING_NOTE}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {g.presets.map(item => renderCard(item, false))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
});
