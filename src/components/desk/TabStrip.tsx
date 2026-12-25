import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Pencil, Plus, Copy, Trash2 } from 'lucide-react';
import { TAB_NAME_MAX, TABS_MAX } from '../../lib/deskTabs';
import type { TabEdit } from '../../hooks/useDeskLayout';
import { useEscape } from '../../hooks/useEscape';

/** Pixels of horizontal travel before a press becomes a reorder drag. */
const DRAG_THRESHOLD_PX = 6;
/** On an overflowing touch strip, hold this long before taking the swipe from scroll. */
const TOUCH_HOLD_MS = 250;

interface ChipRect {
  left: number;
  width: number;
}

interface ChipDrag {
  id: string;
  pointerId: number;
  pointerType: string;
  x0: number;
  y0: number;
  fromIndex: number;
  targetIndex: number;
  dx: number;
  moved: boolean;
  waitingHold: boolean;
  rects: ChipRect[];
  span: number;
  minDx: number;
  maxDx: number;
  order: string;
}

/**
 * Where a dragged chip lands given rects snapshotted before any transform.
 * Comparing the dragged chip's leading edge to each neighbour's midpoint keeps
 * the target monotonic and lets a shorter chip still reach either end when
 * clamped inside the strip.
 */
function tabDropIndex(rects: ChipRect[], fromIndex: number, dx: number): number {
  const from = rects[fromIndex];
  if (!from) return fromIndex;
  if (dx < 0) {
    const lead = from.left + dx;
    for (let i = 0; i < fromIndex; i++) {
      if (lead < rects[i].left + rects[i].width / 2) return i;
    }
  } else if (dx > 0) {
    const lead = from.left + from.width + dx;
    for (let i = rects.length - 1; i > fromIndex; i--) {
      if (lead > rects[i].left + rects[i].width / 2) return i;
    }
  }
  return fromIndex;
}

/** Horizontal slide for a resting chip opening the slot the dragged chip aims at. */
function tabChipShift(index: number, fromIndex: number, targetIndex: number, span: number): number {
  if (index === fromIndex || targetIndex === fromIndex) return 0;
  if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) return -span;
  if (fromIndex > targetIndex && index >= targetIndex && index < fromIndex) return span;
  return 0;
}

/**
 * The desk's tabs, and the editor that makes them the owner's.
 *
 * The chips were Build, Gig, Load-in, Sequence and Sound, fixed. The owner
 * asked (2026-10-27) for every tab to be a set of the same panels, to be
 * renamed, reordered, added and taken away, with three that ship as examples
 * (lib/deskTabs.ts). The chips are the switch they always were, and dragging
 * one along the strip reorders it beside the editor's arrows (8-tabs-c); the
 * pencil beside them opens the list of tabs to edit. Which panels a tab holds
 * is what it always was: + Panel (⌘P) puts one on the tab that is up, and a
 * panel's × takes it off, never losing a control, since every panel is in
 * the browser whichever tabs it is on.
 *
 * Double-clicking a chip still does not rename in place: a double click
 * mid-show must not leave a tab half renamed, and arrows stay in the editor
 * for a keyboard and a screen reader.
 */
export const TabStrip = memo(function TabStrip({ tabs, tab, onTab, onEdit, onAddPanel, editGroupLead, onEditingChange, height = 32, touch = false }: {
  tabs: { id: string; name: string }[];
  tab: string;
  onTab: (id: string) => void;
  onEdit: (e: TabEdit) => void;
  /** The panel browser, for the tab that is up. */
  onAddPanel?: () => void;
  /**
   * Optional control grouped beside the tab pencil as the desk's edit group
   * (PLAN 55-40: `+ Panel` and the pencil). Kept outside `data-testid="desk-tabs"`
   * so tab-iteration checks still see only tab chips inside it.
   */
  editGroupLead?: ReactNode;
  /** Fires when the pencil's edit mode opens or closes. */
  onEditingChange?: (editing: boolean) => void;
  height?: number;
  /** The phone's: 48 px to press, and the editor in its own sheet rather than hung under the pencil. */
  touch?: boolean;
}) {
  const [open, setOpen] = useState<{ top: number; left: number } | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; fromIndex: number; targetIndex: number; span: number } | null>(null);
  const pencil = useRef<HTMLButtonElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ChipDrag | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const suppressClickRef = useRef<string | null>(null);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const onEditRef = useRef(onEdit);
  onEditRef.current = onEdit;

  useEffect(() => { onEditingChange?.(open !== null); }, [open, onEditingChange]);
  useEffect(() => () => onEditingChange?.(false), [onEditingChange]);

  const cancelDrag = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    cleanupRef.current?.();
    cleanupRef.current = null;
    dragRef.current = null;
    setDrag(null);
  };

  useEffect(() => () => { cancelDrag(); }, []);

  // Cancel cleanly if the tab list changes externally (e.g. cloud sync) mid-drag.
  const orderKey = tabs.map(t => t.id).join('\0');
  useEffect(() => {
    if (dragRef.current && dragRef.current.order !== orderKey) cancelDrag();
  }, [orderKey]);

  const startChipDrag = (id: string, fromIndex: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    suppressClickRef.current = null;
    if (e.button !== 0 || tabsRef.current.length <= 1) return;
    const list = listRef.current;
    if (!list) return;
    const buttons = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    if (buttons.length !== tabsRef.current.length || !buttons[fromIndex]) return;
    cancelDrag();

    const rects: ChipRect[] = buttons.map(b => {
      const r = b.getBoundingClientRect();
      return { left: r.left, width: r.width };
    });
    const gap = rects.length > 1 ? Math.max(0, rects[1].left - (rects[0].left + rects[0].width)) : 0;
    const from = rects[fromIndex];
    const last = rects[rects.length - 1];
    const span = from.width + gap;
    const minDx = rects[0].left - from.left;
    const maxDx = last.left + last.width - (from.left + from.width);
    const scroller = scrollerRef.current;
    const overflows = !!scroller && scroller.scrollWidth > scroller.clientWidth + 1;
    const waitingHold = e.pointerType === 'touch' && overflows;

    const d: ChipDrag = {
      id,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      x0: e.clientX,
      y0: e.clientY,
      fromIndex,
      targetIndex: fromIndex,
      dx: 0,
      moved: false,
      waitingHold,
      rects,
      span,
      minDx,
      maxDx,
      order: tabsRef.current.map(t => t.id).join('\0'),
    };
    dragRef.current = d;

    const activate = () => {
      if (dragRef.current !== d || d.moved) return;
      d.waitingHold = false;
      d.moved = true;
      setDrag({ id: d.id, dx: d.dx, fromIndex: d.fromIndex, targetIndex: d.targetIndex, span: d.span });
    };

    const finish = (commit: boolean) => {
      if (dragRef.current !== d) return;
      const shouldCommit = commit && d.moved && tabsRef.current.map(t => t.id).join('\0') === d.order;
      const moved = d.moved;
      const by = d.targetIndex - d.fromIndex;
      cancelDrag();
      if (moved) suppressClickRef.current = d.id;
      if (shouldCommit && by !== 0) onEditRef.current({ op: 'move', id: d.id, by });
    };

    const onMove = (ev: PointerEvent) => {
      if (dragRef.current !== d || ev.pointerId !== d.pointerId) return;
      if (d.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
        finish(false);
        return;
      }
      const rawDx = ev.clientX - d.x0;
      const rawDy = ev.clientY - d.y0;
      if (!d.moved) {
        if (d.waitingHold) {
          if (Math.abs(rawDx) > DRAG_THRESHOLD_PX || Math.abs(rawDy) > DRAG_THRESHOLD_PX) finish(false);
          return;
        }
        if (d.pointerType === 'touch' && Math.abs(rawDy) > DRAG_THRESHOLD_PX && Math.abs(rawDy) > Math.abs(rawDx)) {
          finish(false);
          return;
        }
        if (Math.abs(rawDx) <= DRAG_THRESHOLD_PX) return;
        activate();
      }
      if (d.pointerType === 'touch' && ev.cancelable) ev.preventDefault();
      const clampedDx = Math.max(d.minDx, Math.min(d.maxDx, rawDx));
      const targetIndex = tabDropIndex(d.rects, d.fromIndex, clampedDx);
      d.dx = clampedDx;
      d.targetIndex = targetIndex;
      setDrag({ id: d.id, dx: clampedDx, fromIndex: d.fromIndex, targetIndex, span: d.span });
    };

    const onUp = (ev: PointerEvent) => {
      if (dragRef.current !== d || ev.pointerId !== d.pointerId) return;
      finish(true);
    };

    const onCancel = (ev: PointerEvent) => {
      if (dragRef.current !== d || ev.pointerId !== d.pointerId) return;
      finish(false);
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && d.moved) {
        ev.preventDefault();
        ev.stopPropagation();
        finish(false);
      }
    };

    const onBlur = () => finish(false);

    if (waitingHold) {
      holdTimerRef.current = setTimeout(() => {
        holdTimerRef.current = null;
        if (dragRef.current !== d) return;
        // Re-snapshot once the hold completes in case the strip settled during the press.
        const fresh = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')].map(b => {
          const r = b.getBoundingClientRect();
          return { left: r.left, width: r.width };
        });
        if (fresh.length === d.rects.length) {
          d.rects = fresh;
          const f = fresh[d.fromIndex];
          const l = fresh[fresh.length - 1];
          const g = fresh.length > 1 ? Math.max(0, fresh[1].left - (fresh[0].left + fresh[0].width)) : 0;
          d.span = f.width + g;
          d.minDx = fresh[0].left - f.left;
          d.maxDx = l.left + l.width - (f.left + f.width);
        }
        activate();
      }, TOUCH_HOLD_MS);
    }

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onBlur);
    cleanupRef.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onBlur);
    };
  };

  const toggle = () => {
    const r = pencil.current?.getBoundingClientRect();
    setOpen(o => (o ? null : { top: (r?.bottom ?? 48) + 6, left: Math.max(8, Math.min(window.innerWidth - 328, (r?.left ?? 8) - 140)) }));
  };
  const fill = touch && tabs.length <= 4;
  const tight = !touch;
  const canReorder = tabs.length > 1;
  const pencilButton = (
    <button
      ref={pencil}
      onClick={toggle}
      className={`inline-flex shrink-0 items-center justify-center text-muted transition-colors hover:bg-hover hover:text-text ${editGroupLead ? '' : 'rounded-md'} ${open ? 'bg-hover text-text' : ''}`}
      style={{ width: touch ? 48 : height, height: touch ? 48 : height }}
      title="Edit the tabs: rename, reorder, add or take one away"
      aria-label="Edit the tabs"
      aria-expanded={!!open}
      data-testid="tabs-edit"
    >
      <Pencil size={touch ? 18 : 14} />
    </button>
  );
  const strip = (
    <div className="flex min-w-0 items-center gap-1" data-testid="desk-tabs">
      {/* Half the header at most on the desk, where it is centred between two clusters; the sheet's width on the phone or when wrapped below 768 px. */}
      <div ref={scrollerRef} className={`min-w-0 overflow-x-auto scrollbar-hide ${touch ? 'flex-1' : 'max-w-full md:max-w-[min(52vw,720px)]'}`}>
        {/* Styled identically to ui/Segmented so resting tabs stay pixel-matched while chips can drag to reorder. */}
        <div
          ref={listRef}
          className={`${fill ? 'flex w-full min-w-0' : 'inline-flex'} items-center rounded-md border border-border bg-elevated p-0.5`}
          role="tablist"
          data-testid="mode-segmented"
          data-drop-index={drag ? drag.targetIndex : undefined}
        >
          {tabs.map((t, i) => {
            const isDragged = drag?.id === t.id;
            const shift = drag ? tabChipShift(i, drag.fromIndex, drag.targetIndex, drag.span) : 0;
            const style: CSSProperties = { height: height - 4 };
            if (isDragged) {
              style.transform = `translateX(${drag.dx}px)`;
            } else if (drag) {
              style.transform = shift ? `translateX(${shift}px)` : undefined;
              style.transitionProperty = 'color, background-color, border-color, transform';
              style.transitionDuration = '120ms';
            }
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                draggable={false}
                onPointerDown={startChipDrag(t.id, i)}
                onClick={(e) => {
                  if (suppressClickRef.current === t.id && e.detail > 0) {
                    suppressClickRef.current = null;
                    return;
                  }
                  onTab(t.id);
                }}
                style={style}
                data-testid={`mode-segmented-${t.id}`}
                data-dragging={isDragged ? 'true' : undefined}
                title={canReorder ? 'Drag along the strip to reorder' : undefined}
                className={`inline-flex select-none items-center gap-1.5 rounded-sm ${fill ? 'min-w-0 flex-1 justify-center px-1 text-[12px]' : tight ? 'px-2.5 text-[13px] xl:px-3.5' : 'px-4 text-[13px]'} font-medium ${drag ? '' : 'transition-colors duration-[120ms]'} ${
                  isDragged ? 'relative z-10 cursor-grabbing ring-1 ring-accent-border shadow-[0_4px_16px_rgba(0,0,0,.5)]' : ''
                } ${tab === t.id ? 'bg-lit text-on-lit' : 'text-muted hover:bg-hover hover:text-text-2'} ${canReorder && touch && fill ? 'touch-pan-y' : ''}`}
              >
                {t.name}
              </button>
            );
          })}
        </div>
      </div>
      {!editGroupLead && pencilButton}
      {!editGroupLead && open && createPortal(
        <TabEditor
          tabs={tabs}
          tab={tab}
          onEdit={onEdit}
          onAddPanel={onAddPanel ? () => { setOpen(null); onAddPanel(); } : undefined}
          onClose={() => setOpen(null)}
          at={touch ? null : open}
          pencilRef={pencil}
          touch={touch}
        />,
        document.body,
      )}
    </div>
  );
  if (!editGroupLead) return strip;
  return (
    <div className="flex min-w-0 items-center gap-2">
      {strip}
      <div
        className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-md border border-border-strong bg-elevated"
        data-testid="desk-edit-group"
      >
        {editGroupLead}
        <span className="h-4 w-px shrink-0 bg-border" aria-hidden="true" />
        {pencilButton}
      </div>
      {open && createPortal(
        <TabEditor
          tabs={tabs}
          tab={tab}
          onEdit={onEdit}
          onAddPanel={onAddPanel ? () => { setOpen(null); onAddPanel(); } : undefined}
          onClose={() => setOpen(null)}
          at={touch ? null : open}
          pencilRef={pencil}
          touch={touch}
        />,
        document.body,
      )}
    </div>
  );
});

function TabEditor({ tabs, tab, onEdit, onAddPanel, onClose, at, pencilRef, touch }: {
  tabs: { id: string; name: string }[];
  tab: string;
  onEdit: (e: TabEdit) => void;
  onAddPanel?: () => void;
  onClose: () => void;
  /** Hung under the pencil; null for the phone's sheet along the bottom. */
  at: { top: number; left: number } | null;
  pencilRef: RefObject<HTMLButtonElement | null>;
  touch: boolean;
}) {
  /** The tab whose Delete has been pressed once: the second press takes it away. */
  const [arm, setArm] = useState<string | null>(null);
  const [armReset, setArmReset] = useState(false);
  const editorRef = useRef<HTMLDivElement | null>(null);
  useEscape(onClose);
  // On desktop, close on pointerdown outside without mounting an invisible scrim over the header.
  useEffect(() => {
    if (!at) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (editorRef.current?.contains(t) || pencilRef.current?.contains(t)) return;
      // Let a click on "+ Panel here" in the deck land before edit mode closes.
      if ((t as Element | null)?.closest?.('[data-testid="deck-add"]')) {
        window.addEventListener('pointerup', () => setTimeout(onClose, 0), { once: true });
        return;
      }
      // Let clicks on Perform home ghosts snap panels without closing edit mode (PLAN 55-44).
      if ((t as Element | null)?.closest?.('[data-home-ghost]')) return;
      onClose();
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [at, onClose, pencilRef]);
  const row = touch ? 48 : 32;
  const btn = `inline-flex shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-text disabled:opacity-65 disabled:hover:bg-transparent`;
  const full = tabs.length >= TABS_MAX;
  return (
    <>
      {!at && <div className="fixed inset-0 z-[60] bg-black/30" onClick={onClose} data-testid="tabs-editor-scrim" />}
      <div
        ref={editorRef}
        className={`fixed z-[61] flex flex-col gap-1 border border-border-strong bg-elevated p-2 shadow-[0_20px_60px_rgba(0,0,0,.6)] ${at ? 'w-[min(320px,calc(100vw-16px))] rounded-lg' : 'inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-xl pb-6'}`}
        style={at ? { top: at.top, left: at.left } : undefined}
        role="dialog"
        aria-label="The tabs"
        data-testid="tabs-editor"
      >
        <p className="px-1 pb-1 text-[12px] font-bold uppercase tracking-widest text-muted">Tabs</p>
        {tabs.map((t, i) => (
          <div key={t.id} className="flex items-center gap-1" data-testid={`tabs-row-${t.id}`}>
            <NameField id={t.id} name={t.name} lit={t.id === tab} height={row} onRename={(name) => onEdit({ op: 'rename', id: t.id, name })} />
            <button className={btn} style={{ width: row, height: row }} disabled={i === 0} onClick={() => onEdit({ op: 'move', id: t.id, by: -1 })}
              aria-label={`Move ${t.name} left`} title="Move it left" data-testid={`tabs-up-${t.id}`}><ArrowLeft size={14} /></button>
            <button className={btn} style={{ width: row, height: row }} disabled={i === tabs.length - 1} onClick={() => onEdit({ op: 'move', id: t.id, by: 1 })}
              aria-label={`Move ${t.name} right`} title="Move it right" data-testid={`tabs-down-${t.id}`}><ArrowRight size={14} /></button>
            {arm === t.id ? (
              <button
                className="inline-flex shrink-0 items-center rounded-md bg-[var(--color-live)] px-2 text-[12px] font-medium text-white"
                style={{ height: row }}
                onClick={() => { setArm(null); onEdit({ op: 'delete', id: t.id }); }}
                data-testid={`tabs-delete-confirm-${t.id}`}
              >Delete</button>
            ) : (
              <button className={btn} style={{ width: row, height: row }} disabled={tabs.length <= 1} onClick={() => setArm(t.id)}
                aria-label={`Delete ${t.name}`} title="Take this tab away (its panels stay in the browser)" data-testid={`tabs-delete-${t.id}`}><Trash2 size={14} /></button>
            )}
          </div>
        ))}
        <div className="mt-1 flex flex-wrap gap-1 border-t border-border pt-2">
          <button className={`${btn} gap-1.5 px-2 text-[12px]`} style={{ height: row }} disabled={full} onClick={() => onEdit({ op: 'add' })} data-testid="tabs-add">
            <Plus size={14} /> New tab
          </button>
          <button className={`${btn} gap-1.5 px-2 text-[12px]`} style={{ height: row }} disabled={full} onClick={() => onEdit({ op: 'add', copyOf: tab })} data-testid="tabs-copy">
            <Copy size={14} /> Copy this tab
          </button>
          {onAddPanel && (
            <button className={`${btn} gap-1.5 px-2 text-[12px]`} style={{ height: row }} onClick={onAddPanel} data-testid="tabs-add-panel">
              <Plus size={14} /> Panel on this tab
            </button>
          )}
        </div>
        <p className="px-1 pt-1 text-[12px] leading-snug text-dim">
          A tab is a set of panels. Put one on the tab that is up with + Panel (⌘P); a panel taken off a tab is still in the browser. ⌘1 to ⌘9 go to the tabs in order.
        </p>
        {armReset ? (
          <button
            className="mt-1 self-start rounded-md bg-[var(--color-live)] px-2 text-[12px] font-medium text-white"
            style={{ height: row }}
            onClick={() => { setArmReset(false); onEdit({ op: 'reset-all' }); }}
            data-testid="tabs-reset-confirm"
          >
            Put back Perform, Sequence and Setup as they shipped
          </button>
        ) : (
          <button
            className="mt-1 self-start rounded-md px-2 text-[12px] text-muted transition-colors hover:bg-hover hover:text-text"
            style={{ height: row }}
            onClick={() => setArmReset(true)}
            data-testid="tabs-reset"
          >
            Put the shipped tabs back…
          </button>
        )}
      </div>
    </>
  );
}

/** A tab's name, renamed when the field is left or Enter is pressed: a name half typed is not a rename. */
function NameField({ id, name, lit, height, onRename }: { id: string; name: string; lit: boolean; height: number; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name);
  useEffect(() => { setDraft(name); }, [name]);
  const commit = () => { if (draft.trim() && draft !== name) onRename(draft); else setDraft(name); };
  return (
    <input
      value={draft}
      maxLength={TAB_NAME_MAX}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') { setDraft(name); } }}
      className={`min-w-0 flex-1 rounded-md border bg-surface px-2 text-[13px] text-text outline-none focus:border-accent-border ${lit ? 'border-accent-border' : 'border-border'}`}
      style={{ height }}
      aria-label={`Name of the ${name} tab`}
      data-testid={`tabs-name-${id}`}
    />
  );
}
