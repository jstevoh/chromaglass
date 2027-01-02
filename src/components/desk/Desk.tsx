import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Download, LogIn, Maximize2, MonitorUp, User } from 'lucide-react';
import { MadeCredit } from '../MadeFields';
import type { Made } from '../../lib/strangerFile';
import { getFlashGuardRule, subscribeFlashGuardRule } from '../../lib/flashGuard';
import { Button, LIT, PanelFrame, Segmented, Tag } from '../ui';
import { useScrollEdges } from '../ui/ScrollCue';
import { LensCap } from '../ui/Playful';
import { PanelGuard } from '../PanelGuard';
import { MidiFooterReadout } from '../MidiActivity';
import { LaptopRemoteButton } from './LaptopRemote';
import { RecordControls } from './RecordControls';
import { DeskHeader } from './DeskHeader';
import { DeskPlateHint } from './DeskPlateHint';
import { WallPreviewStrip } from './WallPreviewStrip';
import { LooksGrid } from './LooksGrid';
import { LEFT_WIDTH, PanelBody, RIDES_WIDTH, panelMeta } from './DeskPanels';
import { panelBodyEqual } from './deskEqual';
import { PanelBrowser } from './PanelBrowser';
import { PanelWindow, loadReopenPanels, openPanelWindow, saveReopenPanels } from './PanelWindow';
import {
  PANEL_BY_ID, closePanel, collapseAll, dockPanel, floatPanel, openPanels,
  placeFloating, raiseFloating, restoreClosedPanel, snapshotPanelSpot, toggleCollapsed, whereIs,
  type DeskLayout, type Slot,
} from '../../lib/deskLayout';
import { DEFAULT_TABS, homeGhostsForLayout, homeInsertIndex, snapToPerformHome } from '../../lib/deskTabs';
import { HomeGhost, findHomeGhostHit, interleaveGhosts, type HomeGhostItem } from './HomeGhost';
import { getEffectiveTier } from '../../lib/tierGates';
import { ACCOUNTS_ON, useSignedIn } from '../../lib/useSignedIn';
import { useEscape } from '../../hooks/useEscape';
import { matchesShortcut } from '../../lib/shortcuts';
import type { DeskProps } from './deskProps';
import { LiveFor } from './LiveFor';
import { WallTestBar } from './WallTestBar';
import { openWallWindow } from '../../app/projectorNow';
import { readEngineStatus } from '../../lib/readout';
import { StageStatusStrip } from './StageStatusStrip';
import { buildStageStatus, countMissingCues, isStageMode } from './stageMode';
import { hypot } from '../../lib/hypot';

/**
 * The desk (Desk v2, the owner's design of 2026-10-10).
 *
 * There were two: Perform, the cue list and the rides around a preview of the
 * wall, and Design, the bottles, dyes and recipe around the plate being
 * built. Each was a fixed screen, and everything else (the room camera, the
 * corner pin, the physics) was in a sheet that covered the plate, one section
 * at a time. This is one desk whose cells are filled from a layout
 * (lib/deskLayout.ts): every panel, the old desks' columns and every settings
 * section, can be docked in a column or the deck, floated over the plate,
 * folded or closed, and Build, Gig and Load-in are three arrangements of the
 * same panels. Switching between them changes what is on screen and never a
 * value.
 *
 * The plate is a `position: fixed` canvas that must never be re-parented (a
 * remount takes the GPU context and the show restarts, mid-song), so the desk
 * lays out around an empty box and the canvas is painted over it. That box is
 * in the same place in the tree in every layout, so the plate is measured
 * again rather than rebuilt when the columns around it change. Anything that
 * has to be drawn over the plate (a floating panel, a menu, the browser) is
 * drawn into the body, above the plate's layer, not inside the desk.
 */

/**
 * One height for every uncollapsed deck with panels (PLAN 55-36). Knobs
 * decks already took 268 px; keeping Sequence and Setup at 236 px shifted
 * the plate's bottom edge by 32 px on every tab switch.
 */
const DECK_H = 232;
const STRIP_H = 34;
/**
 * The row of the deck panels' names (55-39), 28 px. Beside a column it is a
 * grid row of its own over the plate and the left column, not a row inside
 * the deck: see `namesApart` for why.
 */
const DECK_NAMES_H = 28;
const SCREENS = new Set(['songs', 'sequences']);
const FLEX_COLUMN_PANELS = new Set(['cues', 'rides', 'recipe', 'audio-input']);
const COLUMN_W = { left: LEFT_WIDTH, right: RIDES_WIDTH } as const;
const PLATE_MODE_OPTIONS = [['live', 'Wall'], ['preview', 'Preview']] as const;
const DEFAULT_RECORD_CHOICE = { video: true, take: false };
const NOOP = () => {};

interface PanelSlotActions {
  onFloat: (id: string) => void;
  onDock: (id: string) => void;
  onPopOut: (id: string) => void;
  onPopIn: (id: string) => void;
  onCollapse: (id: string) => void;
  onClose: (id: string, closePop?: boolean) => void;
  onGripDown: (id: string, e: React.PointerEvent) => void;
  onHeaderDown: (id: string, e: React.PointerEvent) => void;
  onResizeDown: (id: string, e: React.PointerEvent) => void;
  onTitleMenu: (id: string, e: React.MouseEvent) => void;
}
/**
 * One left and one right column width for a window size across every tab
 * (PLAN 55-36): the widest a shipped default tab asks (`columnWidth`), at least
 * the column's own minimum, and capped at 28% of the window. Sizing per active
 * tab shifted the plate and Save by up to 91 px when switching between Perform,
 * Sequence and Setup.
 */
const DEFAULT_COLUMN_ASK = {
  left: Math.max(LEFT_WIDTH, ...DEFAULT_TABS.flatMap(t => t.layout.left).map(id => PANEL_BY_ID.get(id)?.columnWidth ?? 0)),
  right: Math.max(RIDES_WIDTH, ...DEFAULT_TABS.flatMap(t => t.layout.right).map(id => PANEL_BY_ID.get(id)?.columnWidth ?? 0)),
} as const;
const DEFAULT_SIDE_ASK = Math.max(RIDES_WIDTH, DEFAULT_COLUMN_ASK.left, DEFAULT_COLUMN_ASK.right);

const columnWidth = (slot: 'left' | 'right', windowW: number): number =>
  Math.max(COLUMN_W[slot], Math.min(Math.round(windowW * 0.28), DEFAULT_COLUMN_ASK[slot]));

/** What is being dragged by its grip, and where the pointer is. */
interface Drag { id: string; x: number; y: number; x0: number; y0: number; moved: boolean; snappingHome?: boolean }

export function Desk(p: DeskProps) {
  const l = p.layout;
  const signedIn = useSignedIn();
  const signedOut = ACCOUNTS_ON && !signedIn;
  const set = p.onLayout;
  const [windowSize, setWindowSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const windowW = windowSize.w;
  const windowH = windowSize.h;
  useEffect(() => {
    const on = () => setWindowSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const [browser, setBrowser] = useState<{ top: number; right: number } | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** Tab hides every floating panel and shows them again: a look at the plate under them. */
  const [floatsHidden, setFloatsHidden] = useState(false);
  // A panel floated, or another layout, shows them again: hidden floats are
  // easy to forget, and a panel just floated that does not appear reads as broken.
  useEffect(() => { setFloatsHidden(false); }, [l.floating.length, p.tab]);
  /**
   * A floating panel being moved or resized, held here until the hand lets
   * go. Written to the layout on every pointer move it re-rendered the whole
   * app and wrote storage sixty times a second, mid-show.
   */
  const [gesture, setGesture] = useState<{ id: string; x: number; y: number; w: number; h: number } | null>(null);
  const [editMode, setEditMode] = useState(false);
  const browserButton = useRef<HTMLButtonElement | null>(null);
  const plateBoxRef = useRef<HTMLDivElement | null>(null);
  const setPlateEl = useCallback((el: HTMLDivElement | null) => {
    plateBoxRef.current = el;
    if (typeof p.plateRef === 'function') p.plateRef(el);
    else if (p.plateRef && typeof p.plateRef === 'object') (p.plateRef as { current: HTMLDivElement | null }).current = el;
  }, [p.plateRef]);
  const deckScroll = useScrollEdges('x', [l.deck.join('|'), l.deckCollapsed, editMode, windowW]);
  /*
    Brings a deck panel whole into view (a click on its name, 55-39). The
    target is clamped to the deck's furthest scroll, and that furthest scroll
    moves under the scroll itself: once the deck leaves its start, the ‹
    button comes in at its left and takes 28 px of the scroller's width, so
    the scroller's clientWidth drops (1224 to 1196 px at 1280×800) and its
    furthest scroll grows by the same 28. A target clamped before the scroll
    stops 28 px short, and at 1280×800 Film, the last panel, stayed 20 px past
    the deck's right edge (`npm run deskreach`'s 55-39 line). So once the
    smooth scroll has ended, it measures again and finishes the move if the
    panel is still cut: once, since the second scroll starts from a deck
    whose buttons are already where they will stay.
  */
  const scrollDeckPanel = useCallback((id: string, again = true) => {
    const box = deckScroll.ref.current;
    const el = box?.querySelector<HTMLElement>(`[data-panel="${CSS.escape(id)}"]`);
    if (!box || !el) return;
    const pad = 44;
    const left = el.offsetLeft;
    const right = left + el.offsetWidth;
    const viewL = box.scrollLeft;
    const viewR = viewL + box.clientWidth;
    if (left >= viewL + (viewL > 0 ? pad : 0) && right <= viewR - (right < box.scrollWidth ? pad : 0)) return;
    const target = Math.max(0, Math.min(box.scrollWidth - box.clientWidth, left - (box.clientWidth - el.offsetWidth) / 2));
    box.scrollTo({ left: target, behavior: 'smooth' });
    if (!again) return;
    // `scrollend` where the browser has it; a timer past a smooth scroll's
    // length where it does not (Safari before 18.2), whichever comes first.
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      box.removeEventListener('scrollend', finish);
      clearTimeout(timer);
      requestAnimationFrame(() => scrollDeckPanel(id, false));
    };
    const timer = setTimeout(finish, 900);
    box.addEventListener('scrollend', finish);
  }, [deckScroll.ref]);
  /*
    A newly docked panel lands where it can be seen (PLAN 55-5): if the deck
    already overflows (or adding this panel overflows it), dock as the first
    panel of the visible row rather than two screens off to the right; unfold
    the deck and panel if hidden, scroll it into view, and flash its title once.
  */
  const [flashId, setFlashId] = useState<string | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (flashTimerRef.current) clearTimeout(flashTimerRef.current); }, []);
  const triggerDockFlash = useCallback((id: string) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashId(null);
    requestAnimationFrame(() => {
      setFlashId(id);
      flashTimerRef.current = setTimeout(() => setFlashId(cur => (cur === id ? null : cur)), 1200);
    });
  }, []);
  const stacked = windowW < 768;
  const dockToDeck = useCallback((x: DeskLayout, id: string): DeskLayout => {
    if (!PANEL_BY_ID.has(id)) return x;
    const spec = PANEL_BY_ID.get(id);
    const panelW = (w: number) => (stacked ? Math.min(w, Math.max(220, windowW - 72)) : w);
    const newW = panelW(spec?.deckWidth ?? 266);
    const existing = x.deck.filter(pid => pid !== id);
    const naturalW = existing.reduce((sum, pid) => sum + panelW(PANEL_BY_ID.get(pid)?.deckWidth ?? 266), 16 + 8 * existing.length);
    const box = deckScroll.ref.current;
    const isFull = box
      ? (box.scrollWidth > box.clientWidth + 2 || naturalW + newW > box.clientWidth)
      : (naturalW + newW > windowW);
    let index: number | undefined;
    if (isFull && box && existing.length > 0) {
      const panels = [...box.querySelectorAll<HTMLElement>(':scope > [data-panel]')];
      const firstVisible = panels.find(el => el.offsetLeft >= box.scrollLeft - 16)
        ?? panels.find(el => el.offsetLeft + el.offsetWidth > box.scrollLeft);
      const visId = firstVisible?.getAttribute('data-panel');
      const idx = visId ? existing.indexOf(visId) : -1;
      index = idx >= 0 ? idx : 0;
    } else if (isFull) {
      index = 0;
    }
    const docked = dockPanel(x, id, 'deck', index);
    const unfolded = docked.deckCollapsed ? { ...docked, deckCollapsed: false } : docked;
    return unfolded.collapsed.includes(id)
      ? { ...unfolded, collapsed: unfolded.collapsed.filter(c => c !== id) }
      : unfolded;
  }, [deckScroll.ref, stacked, windowW]);
  const prevDeckRef = useRef<{ tab: string; deck: string[] }>({ tab: p.tab, deck: l.deck });
  useEffect(() => {
    const prev = prevDeckRef.current;
    prevDeckRef.current = { tab: p.tab, deck: l.deck };
    if (prev.tab !== p.tab) return;
    const added = l.deck.filter(id => !prev.deck.includes(id));
    if (added.length !== 1) return;
    const id = added[0];
    triggerDockFlash(id);
    requestAnimationFrame(() => scrollDeckPanel(id));
  }, [p.tab, l.deck, scrollDeckPanel, triggerDockFlash]);
  const liveRule = useSyncExternalStore(subscribeFlashGuardRule, getFlashGuardRule, getFlashGuardRule);
  const heldRule = p.status.flashRule !== undefined ? p.status.flashRule : liveRule;

  // ── Panels in their own windows (PLAN.md 8g) ────────────────────────
  /*
    Beside the layout, never in it: the panel keeps its place on the desk,
    where a card says it is out and brings it back, and a reload (which has no
    window to put it in) finds it where it always was, with a header button to
    reopen them in one click (8g-2). Switching layouts leaves it in its
    window: the second display is the point; bringing it back after its place
    has gone docks it in the deck (8g-3).
  */
  const [popped, setPopped] = useState<Record<string, Window>>({});
  const poppedRef = useRef(popped);
  poppedRef.current = popped;
  const [reopenIds, setReopenIds] = useState<string[]>(() => loadReopenPanels(id => PANEL_BY_ID.has(id)));
  const reopenIdsRef = useRef(reopenIds);
  reopenIdsRef.current = reopenIds;
  const closingAllRef = useRef(false);
  const openAtPanelSize = (id: string): Window | null => {
    const spec = PANEL_BY_ID.get(id);
    if (!spec) return null;
    // At about the size it is drawn now, the header included.
    const r = document.querySelector(`[data-panel="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    return openPanelWindow(id, spec.name, { w: (r?.width ?? 400) + 16, h: Math.max(r?.height ?? 0, 480) + 16 });
  };
  const popOut = (id: string) => {
    if (!PANEL_BY_ID.has(id)) return;
    const win = openAtPanelSize(id);
    setReopenIds(ids => (ids.includes(id) ? ids.filter(x => x !== id) : ids));
    // Blocked (a browser set to refuse windows): floated instead, which is
    // still off the desk's grid, rather than a click that does nothing.
    if (!win) { set(x => floatPanel(x, id)); return; }
    const next = { ...poppedRef.current, [id]: win };
    poppedRef.current = next;
    saveReopenPanels(Object.keys(next));
    setPopped(next);
  };
  const popIn = (id: string, dockIfMissing = true) => {
    if (closingAllRef.current) return;
    const cur = poppedRef.current;
    const win = cur[id];
    if (id in cur) {
      const { [id]: _gone, ...rest } = cur;
      poppedRef.current = rest;
      saveReopenPanels(Object.keys(rest));
      setPopped(rest);
    }
    if (win && !win.closed) win.close();
    if (dockIfMissing && !whereIs(slotRef.current.l, id)) {
      set(x => (whereIs(x, id) ? x : dockToDeck(x, id)));
    }
  };
  const reopenWindows = useCallback(() => {
    const ids = reopenIdsRef.current;
    if (ids.length === 0) return;
    setReopenIds([]);
    const opened: Record<string, Window> = {};
    const blocked: string[] = [];
    for (const id of ids) {
      if (!PANEL_BY_ID.has(id)) continue;
      const win = openAtPanelSize(id);
      if (win) opened[id] = win;
      else blocked.push(id);
    }
    if (blocked.length > 0) {
      slotRef.current.set(x => blocked.reduce((acc, id) => floatPanel(acc, id), x));
    }
    const next = { ...poppedRef.current, ...opened };
    poppedRef.current = next;
    saveReopenPanels(Object.keys(next));
    setPopped(next);
  }, []);
  // The desk going (another view, the page closing) takes its windows with it:
  // a panel window left behind holds controls that no longer drive anything.
  // Keep the saved ids intact across pagehide/unmount so reload offers Reopen.
  useEffect(() => {
    closingAllRef.current = false;
    const closeAll = () => {
      closingAllRef.current = true;
      Object.values(poppedRef.current).forEach(w => { if (!w.closed) w.close(); });
    };
    window.addEventListener('pagehide', closeAll);
    return () => { window.removeEventListener('pagehide', closeAll); closeAll(); };
  }, []);

  const openBrowser = useCallback(() => {
    const r = browserButton.current?.getBoundingClientRect();
    setBrowser(b => (b ? null : { top: (r?.bottom ?? 48) + 6, right: Math.max(8, window.innerWidth - (r?.right ?? window.innerWidth - 8)) }));
  }, []);

  const narrow = windowW < 1024;
  // The plate is measured where it is; the columns moving round it do not resize the window.
  const { onRelayout } = p;
  useEffect(() => {
    const id = requestAnimationFrame(() => onRelayout?.());
    return () => cancelAnimationFrame(id);
  }, [l, p.tab, narrow, stacked, onRelayout]);

  // ── Keys ────────────────────────────────────────────────────────────
  /*
    Read through a ref and listened for once. The handlers come from App,
    which re-renders whenever the sound does, and an effect keyed on them took
    the listener off and put it back nearly every frame.
  */
  const latest = useRef({ tabs: p.tabs, onTab: p.onTab, onStage: p.onStage, openBrowser, set, floats: l.floating.length, bare: !!p.bare });
  latest.current = { tabs: p.tabs, onTab: p.onTab, onStage: p.onStage, openBrowser, set, floats: l.floating.length, bare: !!p.bare };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = latest.current;
      if (k.bare) return;
      const t = e.target as HTMLElement | null;
      const mod = e.metaKey || e.ctrlKey;
      // The ⌘ keys work from a text field, as App's ⌘K and ⌘S do: the panel
      // browser's own search has the focus while it is open, and ⌘P there
      // has to close it, not print the page.
      // ⌘1 to ⌘9: the tabs in the order they are in, whatever they are called.
      if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key) && k.tabs[Number(e.key) - 1]) {
        e.preventDefault();
        k.onTab(k.tabs[Number(e.key) - 1].id);
        return;
      }
      if (matchesShortcut(e, 'panel-browser')) { e.preventDefault(); k.openBrowser(); return; }
      if (matchesShortcut(e, 'stage')) { e.preventDefault(); k.onStage(); return; }
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (matchesShortcut(e, 'deck-fold')) {
        e.preventDefault();
        k.set(x => ({ ...x, deckCollapsed: !x.deckCollapsed }));
      } else if (matchesShortcut(e, 'floats-toggle') && k.floats > 0 && (!t || t === document.body)) {
        e.preventDefault();
        setFloatsHidden(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── Dragging a panel by its grip ────────────────────────────────────
  /*
    Dropped on a column or the deck it docks there, in front of the panel the
    pointer is over; dropped anywhere else (over the plate) it floats there.
    While it is held, every place that takes it shows a dashed edge, and an
    empty column is a strip at the window's edge.
  */
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => setDrag(d => {
      if (!d) return null;
      const moved = d.moved || hypot(e.clientX - d.x0, e.clientY - d.y0) > 4;
      const snappingHome = moved && !!findHomeGhostHit(e.clientX, e.clientY, d.id);
      return { ...d, x: e.clientX, y: e.clientY, moved, snappingHome };
    });
    const up = (e: PointerEvent) => {
      setDrag(d => {
        if (!d || !d.moved) return null;
        const set = latest.current.set;
        if (findHomeGhostHit(e.clientX, e.clientY, d.id)) {
          set(x => snapToPerformHome(x, d.id));
          return null;
        }
        const hits = document.elementsFromPoint(e.clientX, e.clientY);
        const zone = hits.find(h => (h as HTMLElement).dataset?.slot) as HTMLElement | undefined;
        if (zone) {
          const slot = zone.dataset.slot as Slot;
          const across = slot === 'deck';
          const panels = [...zone.querySelectorAll<HTMLElement>(':scope > [data-panel], :scope > [data-panel-wrap]')]
            .filter(el => (el.dataset.panel ?? el.dataset.panelWrap) !== d.id);
          let index = panels.length;
          for (let i = 0; i < panels.length; i++) {
            const r = panels[i].getBoundingClientRect();
            if (across ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2) { index = i; break; }
          }
          set(x => dockPanel(x, d.id, slot, index));
        } else {
          set(x => floatPanel(x, d.id, { x: Math.max(0, e.clientX - 60), y: Math.max(48, e.clientY - 16) }));
        }
        return null;
      });
    };
    // A cancelled pointer (a touch taken by the system, the window losing it)
    // drops the drag where it began rather than leaving the drop zones up.
    const cancel = () => setDrag(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [drag !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const startDrag = (id: string) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setDrag({ id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false });
  };

  /** Move or resize a floating panel by its header or its corner. */
  const startFloatGesture = (id: string, kind: 'move' | 'resize') => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const f = l.floating.find(x => x.id === id);
    if (!f) return;
    set(x => raiseFloating(x, id));
    const sx = e.clientX, sy = e.clientY;
    const from = { id, x: f.x, y: f.y, w: f.w, h: f.h };
    let at = from;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      at = kind === 'move'
        ? { ...from, x: Math.max(0, Math.min(window.innerWidth - 80, f.x + dx)), y: Math.max(48, Math.min(window.innerHeight - 40, f.y + dy)) }
        : { ...from, w: Math.max(220, f.w + dx), h: Math.max(120, f.h + dy) };
      setGesture(at);
    };
    const end = (keep: boolean) => () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      // Written once, where the hand let go.
      if (keep && at !== from) set(x => placeFloating(x, id, { x: at.x, y: at.y, w: at.w, h: at.h }));
      setGesture(null);
    };
    const onUp = end(true), onCancel = end(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  // ── One panel ───────────────────────────────────────────────────────
  const slotRef = useRef({ l, set, dockToDeck, onPanelClosed: p.onPanelClosed, popOut, popIn, startDrag, startFloatGesture, setMenu });
  slotRef.current = { l, set, dockToDeck, onPanelClosed: p.onPanelClosed, popOut, popIn, startDrag, startFloatGesture, setMenu };
  const slotActions = useRef<PanelSlotActions>({
    onFloat: (id) => slotRef.current.set(x => floatPanel(x, id)),
    onDock: (id) => slotRef.current.set(x => slotRef.current.dockToDeck(x, id)),
    onPopOut: (id) => slotRef.current.popOut(id),
    onPopIn: (id) => slotRef.current.popIn(id),
    onCollapse: (id) => slotRef.current.set(x => toggleCollapsed(x, id)),
    onClose: (id, closePop) => {
      const cur = slotRef.current;
      const spec = PANEL_BY_ID.get(id);
      if (!spec) return;
      setReopenIds(ids => (ids.includes(id) ? ids.filter(x => x !== id) : ids));
      const inLayout = whereIs(cur.l, id) !== null;
      const spot = snapshotPanelSpot(cur.l, id);
      if (closePop || id in poppedRef.current) cur.popIn(id, false);
      if (!inLayout) return;
      cur.set(x => closePanel(x, id));
      cur.onPanelClosed?.(spec.name, () => cur.set(x => restoreClosedPanel(x, spot)));
    },
    onGripDown: (id, e) => slotRef.current.startDrag(id)(e),
    onHeaderDown: (id, e) => slotRef.current.startFloatGesture(id, 'move')(e),
    onResizeDown: (id, e) => slotRef.current.startFloatGesture(id, 'resize')(e),
    onTitleMenu: (id, e) => { e.preventDefault(); slotRef.current.setMenu({ id, x: e.clientX, y: e.clientY }); },
  }).current;

  const frame = (id: string, opts: { floating?: boolean; popped?: boolean; className?: string; style?: CSSProperties } = {}): ReactNode => {
    if (!PANEL_BY_ID.has(id)) return null;
    const cls = [opts.className, flashId === id ? 'cg-dock-flash' : ''].filter(Boolean).join(' ') || undefined;
    return (
      <DeskPanelSlot
        key={id}
        id={id}
        p={p}
        narrow={narrow}
        collapsed={l.collapsed.includes(id)}
        floating={opts.floating}
        poppedAway={!!popped[id] && !opts.popped}
        popped={opts.popped}
        dragging={!!(drag?.moved && drag.id === id)}
        className={cls}
        style={opts.style}
        actions={slotActions}
      />
    );
  };

  const dropping = !!drag?.moved;
  const dashed = dropping ? 'outline-dashed outline-1 outline-offset-[-4px] outline-accent-border' : '';
  const snapHome = useCallback((id: string) => set(x => snapToPerformHome(x, id)), [set]);
  const homeGhosts = useMemo<HomeGhostItem[]>(() => {
    if (dropping && drag) {
      const target = homeInsertIndex(l, drag.id);
      return target ? [{ id: drag.id, slot: target.slot, index: target.index }] : [];
    }
    return editMode ? homeGhostsForLayout(l) : [];
  }, [dropping, drag, editMode, l]);
  const ghostsBySlot = useMemo(() => ({
    left: homeGhosts.filter(g => g.slot === 'left'),
    right: homeGhosts.filter(g => g.slot === 'right'),
    deck: homeGhosts.filter(g => g.slot === 'deck'),
  }), [homeGhosts]);
  const dragHome = dropping && drag ? (homeGhosts[0] ?? null) : null;
  const activeGhostId = drag?.snappingHome ? drag.id : null;

  const sideIds = narrow ? [...l.left, ...l.right] : [];

  /*
    Where the deck's row of names stands (55-39, PLAN 19ak-65a). It came in as
    a 36 px row inside the deck, and the deck spans every column, so the 36 px
    came out of the right column: at 1280×800 the Rides under the Bottles lost
    exactly the room their last two rows had, and Macro zoom and Automate
    rate went under the fold (`npm run deskreach`'s rides1280, 35c-6a: 8 of 8
    rides in view before, 6 of 8 after; the rides' scroller ended at y 413
    with Automate rate's row at 424–448). The deck itself has no height to
    give: every panel in it already overflows its 268 px.

    So beside a column the names are a grid row of their own, directly over
    the deck, under the left column and the plate only, and the right column
    runs down beside it to the deck. The rows above keep the height they had
    (row 2 is still 420 px at 1280×800: the names' 36 px row plus the 268 px
    deck is the 304 px deck it was), and the right column gets back the 36 px
    the names row held under it, so it ends at 504 again: the Bottles whole
    and 8 of 8 rides in view. The names keep the deck's top edge, one click
    from each panel, and nine names fit in the 968 px the row has at
    1280×800 with none scrolled away. Stacked (under 768 px) there are no
    side columns to keep, and the row stays inside the deck as it was.
  */
  const namesApart = !stacked && !l.deckCollapsed && l.deck.length > 0;
  const sideSpan: CSSProperties | undefined = namesApart ? { gridRow: '2 / 4', gridColumn: '-2 / -1' } : undefined;
  const sideThere = narrow ? sideIds.length > 0 : l.right.length > 0;
  const sideWidth = (ids: string[]): number =>
    Math.max(
      LEFT_WIDTH,
      Math.min(
        Math.round(windowW * 0.41),
        Math.max(
          ids.some(id => l.right.includes(id)) ? RIDES_WIDTH : LEFT_WIDTH,
          DEFAULT_SIDE_ASK,
        ),
      ),
    );

  const column = (slot: 'left' | 'right') => {
    const ids = l[slot];
    if (ids.length === 0) return null;
    return <DeskColumn key={slot} slot={slot} ids={ids} collapsed={l.collapsed} dashed={dashed} ghosts={ghostsBySlot[slot]} activeGhostId={activeGhostId} onSnapHome={snapHome} renderFrame={frame} style={slot === 'right' ? sideSpan : undefined} />;
  };

  /**
   * Below 1024 px, the desk keeps the plate and its controls by folding the two
   * side columns into one column without changing `p.layout`, so snapping the
   * window back to full width restores every panel to its slot. From 768 to
   * 1023 px it sits beside the plate; below 768 px (`stacked`) it sits beneath
   * the plate so a 360–420 px mouse window keeps both the plate and every
   * panel reachable without horizontal spill.
   */
  const foldedColumn = () => {
    if (sideIds.length === 0) return null;
    const expanded = sideIds.filter(id => !l.collapsed.includes(id));
    const one = expanded.length === 1;
    const sideGhosts: HomeGhostItem[] = [
      ...ghostsBySlot.left,
      ...ghostsBySlot.right.map(g => ({ ...g, index: l.left.length + g.index })),
    ];
    return (
      <aside
        className={`flex min-h-0 flex-col gap-2 overflow-y-auto overflow-x-hidden cg-scroll ${stacked ? 'border-t' : 'border-l'} border-border p-2 ${dashed}`}
        style={sideSpan}
        data-slot="right"
        data-testid="desk-right"
      >
        {interleaveGhosts(sideIds, sideGhosts).map(item => {
          if (item.kind === 'ghost') {
            return <HomeGhost key={`ghost-${item.ghost.id}`} ghost={item.ghost} active={activeGhostId === item.ghost.id} onSnap={snapHome} />;
          }
          const id = item.id;
          const isOne = one && !l.collapsed.includes(id);
          const clampCues = id === 'cues' && !isOne && !l.collapsed.includes(id);
          return frame(id, {
            className: isOne ? 'min-h-0 flex-1' : 'shrink-0',
            style: clampCues ? { maxHeight: '46vh' } : undefined,
          });
        })}
      </aside>
    );
  };

  const rawDeckH = l.deck.length === 0 ? 44 : l.deckCollapsed ? STRIP_H
    : DECK_H + (stacked ? DECK_NAMES_H : 0);
  const deckH = stacked && !l.deckCollapsed && l.deck.length > 0
    ? Math.min(rawDeckH, Math.max(120, Math.round(windowH * 0.28)))
    : rawDeckH;
  // The deck panels' names (55-39): inside the deck when stacked, a grid row
  // of their own over the deck otherwise (`namesApart`).
  const deckNames = () => (
    <div
      className={`flex h-7 shrink-0 items-center gap-1 overflow-x-auto cg-scroll ${namesApart ? 'border-t' : 'border-b'} border-border px-2`}
      style={namesApart ? { gridRow: 3, gridColumn: sideThere ? '1 / -2' : '1 / -1' } : undefined}
      data-testid="deck-names"
    >
      {l.deck.map(id => (
        <button
          key={id}
          type="button"
          onClick={() => scrollDeckPanel(id)}
          className="inline-flex h-6 shrink-0 items-center rounded-md border border-border bg-surface px-2 text-[12px] font-medium text-text-2 transition-colors hover:bg-hover hover:text-text"
          data-testid={`deck-nav-${id}`}
          title={`Jump to ${PANEL_BY_ID.get(id)?.name ?? id}`}
        >
          {PANEL_BY_ID.get(id)?.name ?? id}
        </button>
      ))}
    </div>
  );
  const left = l.left.length > 0, right = l.right.length > 0;
  const live = l.plateMode === 'live';
  // Live, the plate is the wall's look; in Preview, the look being built.
  const plateName = live ? (p.liveName ?? p.lookName ?? '—') : (p.lookName ?? 'Untitled');
  const tabName = p.tabs.find(t => t.id === p.tab)?.name ?? '';
  const nPanels = openPanels(l).length;

  const onPlateMode = useCallback((m: 'live' | 'preview') => set(x => ({ ...x, plateMode: m })), [set]);
  // Setup is Load-in (deskTabs.ts); keep `loadin` for tabs upgraded from Desk v2.
  const loadinBar = p.tab === 'setup' || p.tab === 'loadin';
  const openLiveShow = useCallback(() => {
    set((x) => {
      const next = whereIs(x, 'live') ? x : dockToDeck(x, 'live');
      const uncollapsed = next.collapsed.includes('live')
        ? { ...next, collapsed: next.collapsed.filter(id => id !== 'live') }
        : next;
      const inDeck = whereIs(uncollapsed, 'live') === 'deck';
      const unfolded = inDeck && uncollapsed.deckCollapsed ? { ...uncollapsed, deckCollapsed: false } : uncollapsed;
      return whereIs(unfolded, 'live') === 'float' ? raiseFloating(unfolded, 'live') : unfolded;
    });
    triggerDockFlash('live');
    requestAnimationFrame(() => {
      if (whereIs(slotRef.current.l, 'live') === 'deck') scrollDeckPanel('live');
      else document.querySelector<HTMLElement>('[data-panel="live"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    });
  }, [dockToDeck, scrollDeckPanel, set, triggerDockFlash]);
  const breadcrumb = useMemo(() => (
    <DocMenu
      lookName={p.lookName}
      edited={p.edited}
      liveLookId={p.liveLookId}
      openLookId={p.openLookId}
      savedLooks={p.savedLooks}
      onNew={p.onNew}
      onSave={p.onSave}
      onSaveOver={p.onSaveOver}
      onOpenSaved={p.onOpenSaved}
      onExportSaved={p.onExportSaved}
      onDeleteSaved={p.onDeleteSaved}
      onSendSaved={p.onSendSaved}
    />
  ), [p.lookName, p.edited, p.liveLookId, p.openLookId, p.savedLooks, p.onNew, p.onSave, p.onSaveOver, p.onOpenSaved, p.onExportSaved, p.onDeleteSaved, p.onSendSaved]);
  // Layout-edit control grouped beside the tab pencil in DeskHeader (PLAN 55-40).
  const editAction = useMemo(() => (
    <button
      ref={browserButton}
      onClick={openBrowser}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[13px] font-medium text-text-2 transition-colors hover:bg-hover"
      title="Open any panel (⌘P)"
      aria-label="Open a panel"
      data-testid="panel-browser-button"
    >
      +<span className="hidden xl:inline"> Panel</span>
    </button>
  ), [openBrowser]);
  const headerLeading = useMemo(() => (
    reopenIds.length > 0 ? (
      <button
        type="button"
        onClick={reopenWindows}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-accent-border bg-accent-bg px-2.5 text-[13px] font-medium text-accent-text transition-colors hover:opacity-90"
        title={`Reopen ${reopenIds.map(id => PANEL_BY_ID.get(id)?.name ?? id).join(', ')} in ${reopenIds.length === 1 ? 'its own window' : 'their own windows'}`}
        data-testid="reopen-windows"
      >
        Reopen the windows
      </button>
    ) : undefined
  ), [reopenIds, reopenWindows]);
  const saveLabel = useMemo(() => (
    <span className="relative">
      Save
      <span
        aria-hidden
        data-testid="save-dirty"
        className={`absolute -right-[10px] top-0 leading-none ${p.dirty ? '' : 'invisible'}`}
      >
        •
      </span>
    </span>
  ), [p.dirty]);

  const windows = Object.entries(popped).map(([id, win]) => (
    <PanelWindow key={id} win={win} onGone={() => popIn(id)}>
      {frame(id, { popped: true, className: 'min-h-0 flex-1' })}
    </PanelWindow>
  ));
  const stageStatus = useMemo(() => p.status.stage ?? buildStageStatus({
    liveName: p.liveName ?? p.lookName ?? null,
    blackout: !!p.blackout,
    armedName: p.cuedLook?.name ?? null,
    audioSource: 'none',
    earDeaf: false,
    musicTrackTitle: p.songNow ?? null,
    musicPlaying: false,
    bpm: 0,
    projectorMode: p.dots.wall ? 'auto' : 'off',
    projectorLabel: null,
    wallPreviewHeld: !live && !!p.dots.wall,
    filmCameraLost: false,
    missingCues: countMissingCues(p.cues),
    engineStatus: p.status.engine,
    flashRule: heldRule ?? null,
  }), [p.status.stage, p.liveName, p.lookName, p.blackout, p.cuedLook?.name, p.songNow, p.dots.wall, live, p.cues, p.status.engine, heldRule]);
  const stageOn = isStageMode(p.settings);
  // Clean screen on the laptop: the desk is not drawn, but its panels' own
  // windows stay up on the other display (see `bare` in deskProps).
  if (p.bare) return <>{windows}</>;

  // Dim only the desk chrome for dark rooms; never wraps <LiquidVisualizer>.
  const deskBrightness = Math.max(0.25, Math.min(1, p.settings.deskBrightness ?? 1));
  const chromeFilter = deskBrightness < 0.999 ? `brightness(${deskBrightness})` : undefined;

  return (
    <div
      className="fixed inset-0 z-10 grid bg-bg text-text"
      style={{
        ...(chromeFilter ? { filter: chromeFilter } : {}),
        gridTemplateColumns: stacked
          ? 'minmax(0, 1fr)'
          : narrow
            ? `${sideIds.length > 0 ? `minmax(0, 1fr) ${sideWidth(sideIds)}px` : 'minmax(0, 1fr)'}`
            : `${left ? `${columnWidth('left', windowW)}px ` : ''}minmax(0, 1fr)${right ? ` ${columnWidth('right', windowW)}px` : ''}`,
        gridTemplateRows: stacked
          ? `minmax(48px, auto) ${sideIds.length > 0 ? `${windowH >= 560 ? 'minmax(130px, 30vh)' : 'minmax(0, 1fr)'} minmax(0, 1fr)` : 'minmax(0, 1fr)'} ${deckH}px 28px`
          : namesApart
            ? `48px minmax(0, 1fr) ${DECK_NAMES_H}px ${deckH}px 28px`
            : `48px minmax(0, 1fr) ${deckH}px 28px`,
      }}
      // The tab's id, which a rename never changes: `perform-desk`,
      // `sequence-desk`, `setup-desk`, or a tab of the owner's own.
      data-testid={`${p.tab}-desk`}
      data-desk="v2"
      data-layout={p.tab}
      data-plate-mode={l.plateMode}
      data-narrow={narrow ? 'true' : undefined}
    >
      <DeskHeader
        breadcrumb={breadcrumb}
        tabs={p.tabs}
        tab={p.tab}
        onTab={p.onTab}
        onTabEdit={p.onTabEdit}
        onTabEditingChange={setEditMode}
        onAddPanel={openBrowser}
        editAction={editAction}
        dots={p.dots}
        midiName={p.midiName}
        onSound={p.onSound}
        onVideo={p.onVideo}
        onMidi={p.onMidi}
        onRecord={p.onRecordOptions ?? p.onToggleRecord}
        onLiveShow={openLiveShow}
        onSearch={p.onSearch}
        leading={headerLeading}
      />

      {!narrow && column('left')}

      {/* ── The plate ─────────────────────────────────────────────── */}
      <section className={`flex min-h-0 min-w-0 flex-col ${stacked ? 'px-2 py-1.5' : 'px-2.5 py-1.5'}`}>
        {/*
          The stage status strip (54i-11) heads the plate, not the desk. It
          came in as a 24 px grid row of its own across the whole desk, and
          the columns' and the deck names' places are written as row numbers
          (`sideSpan` 2 / 4, the names in row 3): those numbers then named
          the strip's row and the plate's, so the right column rode up under
          the strip (the bottles under it at 900 px), the deck's names sat in
          the plate's row, and every column lost the 24 px the strip took, so
          rides and the Tip pad fell under the fold (`npm run layout`,
          deskreach, tippad, 19ak-67). Here it takes its height from the
          plate alone, which is where Live and Armed are about.
        */}
        <StageStatusStrip
          status={stageStatus}
          stageMode={stageOn}
          onToggleStageMode={() => p.onSetting({ stageMode: stageOn ? 0 : 1 })}
          className="mb-1.5"
        />
        {/*
          The plate bar. Below 1400 px (such as 1280×800) it uses two
          consistent rows so Perform, Sequence and Setup (whose WallTestBar +
          Identify + Stand by is wider) keep the exact same plate, Save and
          Blackout boxes on every tab (PLAN 55-36, 55-40); at 1400 px and
          wider (1440×900 laptops and up) all three tabs share one compact row
          so the plate canvas keeps maximum vertical room (PLAN 34a-16c).
        */}
        <div className="mb-1.5 flex shrink-0 flex-col gap-1.5 min-[1400px]:flex-row min-[1400px]:items-center min-[1400px]:gap-2">
          <div className="flex min-w-0 items-center gap-1.5 min-[1400px]:flex-1">
            {/*
              Save sits apart at the left, beside the look's name it saves, in the
              default quieter style (PLAN 55-40). The name truncates first so Save
              and Layers stay visible on narrow plates.
            */}
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  aria-hidden
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    live ? 'bg-live' : 'border border-dashed border-accent bg-transparent'
                  }`}
                  data-plate-shape={live ? 'solid' : 'dashed'}
                />
                <span className="truncate text-[15px] font-medium" data-testid="plate-name">{plateName}</span>
                <span className="hidden shrink-0 whitespace-nowrap font-mono text-[12px] text-dim 2xl:inline">
                  {live ? <>wall · <LiveFor since={p.liveSince} /></> : p.dots.wall ? 'preview · ⌘⏎ sends to wall' : 'preview · not on wall'}
                </span>
              </span>
              {/*
                The dirty mark takes no width. It used to be "Save •", 11 px
                wider than "Save", and at 1280 in Build this bar is one row with
                0–1 px to spare: the first change to a look wrapped it to two
                rows, the plate's hole dropped 42 px and the canvas went with it,
                so a hand (or the magnet check's second press, PLAN.md 19v-3)
                aimed at the plate's top landed on the bar. Nothing in this bar
                may change width with state; the dot hangs in the button's own
                padding instead, and is only hidden when the look is clean.
              */}
              <span className="shrink-0 [&_button[data-testid=save-look]]:px-2.5">
                <Button
                  height={32}
                  kbd="⌘S"
                  onClick={p.onSave}
                  testId="save-look"
                  title={p.dirty ? 'The look has changed since it was last saved' : undefined}
                >
                  {saveLabel}
                </Button>
              </span>
            </span>
            <Layers
              layers={p.layers}
              layer={p.layer}
              onLayer={p.onLayer}
              onAddLayer={p.onAddLayer}
              onRemoveLayer={p.onRemoveLayer}
              layerHeld={p.layerHeld}
              layerReport={p.layerReport}
              report={!live}
            />
            <span className="inline-flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) { void document.exitFullscreen?.().catch(() => {}); return; }
                  const target = (
                    document.querySelector('[data-testid="plate-frame-draft"]:not([data-hidden="true"])')
                    ?? document.querySelector('[data-testid="plate-frame"]:not([data-hidden="true"])')
                  ) as (HTMLElement & { requestFullscreen?: (o?: { navigationUI?: 'hide' | 'show' | 'auto' }) => Promise<void> }) | null;
                  void target?.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
                }}
                aria-label="Full screen"
                title="Full screen — fill this display with the plate (Esc to exit)"
                data-testid="plate-fullscreen"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-strong bg-elevated text-text-muted transition-colors hover:bg-white/[0.08] hover:text-text"
              >
                <Maximize2 size={13} />
              </button>
              <button
                type="button"
                onClick={() => { openWallWindow(); }}
                aria-pressed={p.dots.wall}
                aria-label={p.dots.wall ? 'Focus Wall window' : 'Open Wall window'}
                title={p.dots.wall ? 'Wall window is open — click to bring it forward (⌘⏎)' : 'Open Wall / projector window (⌘⏎)'}
                data-testid="open-wall-window"
                // Open, it is lit the way every other switch on the desk is (`LIT`). It was a faint green
                // wash, a tenth of the green over the panel, which is the same light as off (1.00 to 1,
                // `npm run switches`): across a dark room the button said nothing about the wall.
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                  p.dots.wall
                    ? LIT
                    : 'border-border-strong bg-elevated text-text-muted hover:bg-white/[0.08] hover:text-text'
                }`}
              >
                <MonitorUp size={13} />
              </button>
            </span>
          </div>
          {/*
            One show group at the plate bar's right on every tab (PLAN 55-40):
            Wall | Preview (or Load-in's Live | Test pattern + Identify, 8e-2),
            Record, and Blackout (red edge when armed, solid red while on).
            Tighter horizontal padding on Record and Blackout keeps all three
            show actions well inside 400 px at 1280×800 while keeping 32 px
            heights and full labels; ml-auto keeps the group — and Blackout at
            its right end — in the same place on every tab.
          */}
          <span
            className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1 rounded-lg border border-border bg-elevated p-0.5 [&_button[data-testid=blackout-button]]:px-2 [&_button[data-testid=record-button]]:px-2"
            data-testid="plate-show-group"
          >
            {/*
              Wall | Preview: Preview holds the sequencer, a song's show and a
              new song's look off, and with a wall up builds on a copy the wall
              does not see until Send to wall (PLAN.md 8b). Since 2026-12-05
              (PLAN 55-10, reversing 2026-10-29), Preview with a wall up shows
              a live thumbnail of the wall and a labelled "Send to wall ⌘⏎"
              button directly above the plate (`WallPreviewStrip`).
            */}
            {loadinBar ? (
              <WallTestBar />
            ) : (
              <Segmented
                value={l.plateMode}
                options={PLATE_MODE_OPTIONS}
                onChange={onPlateMode}
                height={32}
                testId="plate-mode-segmented"
              />
            )}
            <RecordControls
              videoRecording={p.videoRecording ?? false}
              videoSeconds={p.videoSeconds ?? 0}
              choice={p.recordChoice ?? DEFAULT_RECORD_CHOICE}
              onToggleRecord={p.onToggleRecord ?? NOOP}
              performance={p.performance}
              onOptions={p.onRecordOptions ?? NOOP}
            />
            <Button
              height={32}
              variant="danger"
              kbd="B"
              pressed={!!p.blackout}
              live
              onClick={p.onBlackout}
              midiKey="action:blackout-toggle"
              testId="blackout-button"
              icon={<LensCap capped={!!p.blackout} size={16} />}
            >
              {p.blackout ? 'Blacked out' : 'Blackout'}
            </Button>
          </span>
        </div>
        {!live && !!p.dots.wall && (
          <WallPreviewStrip liveName={p.liveName} onSendToWall={p.onSendToWall} />
        )}
        {/* The hole the plate's canvas is painted over. It is never re-parented.
            `data-plate-hole` is the name the Mac app's clear style goes by (PLAN
            13-native-1h-13, mac/Sources/ChromaGlassNative/PlateUnderPage.swift): there the
            plate is a Metal layer UNDER the page, the canvas over this hole draws nothing,
            and the desk's own background, which lies across the whole window, this hole
            included, painted the plate out (a capture of the laptop read 11, the desk's
            near black, where the plate was lit). The app's style takes the background off
            the desk and paints it again from this hole outward, so the name must stay on
            the box the canvas is laid over; `npm run metalpage` line 8c fails if it moves. */}
        <div ref={setPlateEl} className="min-h-0 flex-1 rounded-lg border border-border" data-testid="desk-preview" data-plate-hole />
      </section>

      {narrow ? foldedColumn() : column('right')}

      {namesApart && deckNames()}

      {/* ── The deck ──────────────────────────────────────────────── */}
      {l.deckCollapsed && l.deck.length > 0 ? (
        <div className="col-[1/-1] flex items-center gap-1.5 overflow-x-auto cg-scroll border-t border-border px-2" data-slot="deck" data-testid="deck-strip">
          {l.deck.map(id => (
            <button
              key={id}
              onClick={() => {
                set(x => ({ ...x, deckCollapsed: false }));
                requestAnimationFrame(() => scrollDeckPanel(id));
              }}
              className="inline-flex h-7 shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-[12px] font-medium text-text-2 hover:bg-hover"
              data-testid={`deck-chip-${id}`}
              data-panel-wrap={id}
            >
              {PANEL_BY_ID.get(id)?.name ?? id}
              {panelMeta(id, p) && <span className="font-mono text-[12px] text-faint">{panelMeta(id, p)}</span>}
            </button>
          ))}
          {ghostsBySlot.deck.map(g => (
            <HomeGhost key={`ghost-${g.id}`} ghost={g} compact active={activeGhostId === g.id} onSnap={snapHome} />
          ))}
          <button
            onClick={() => set(x => ({ ...x, deckCollapsed: false }))}
            className="ml-auto inline-flex h-7 shrink-0 items-center gap-2 rounded-md px-2.5 text-[12px] text-muted hover:bg-hover hover:text-text"
            data-testid="deck-show"
            title="Show the deck (⌥D)"
            aria-keyshortcuts="Alt+D"
          >
            Show deck
          </button>
        </div>
      ) : (
        <div className="relative col-[1/-1] flex min-h-0 flex-col border-t border-border">
          {l.deck.length > 0 && !namesApart && deckNames()}
          <div className="relative flex min-h-0 flex-1 items-stretch">
            {deckScroll.start && (
              <button
                type="button"
                onClick={() => deckScroll.scrollBy(-320)}
                className="flex w-7 shrink-0 items-center justify-center border-r border-border bg-surface text-[16px] text-text-2 transition-colors hover:bg-hover hover:text-text"
                title="More panels to the left"
                aria-label="Scroll deck left"
                data-testid="deck-scroll-left"
              >‹</button>
            )}
            <div className="relative flex min-h-0 min-w-0 flex-1 items-stretch">
              <div
                ref={deckScroll.ref}
                className={`flex min-h-0 min-w-0 flex-1 items-stretch gap-1.5 overflow-x-auto overflow-y-hidden cg-scroll p-1.5 ${dashed}`}
                data-slot="deck"
                data-testid="desk-deck"
              >
                {interleaveGhosts(l.deck, ghostsBySlot.deck).map(item => {
                  if (item.kind === 'ghost') {
                    return <HomeGhost key={`ghost-${item.ghost.id}`} ghost={item.ghost} compact={l.deck.length === 0} active={activeGhostId === item.ghost.id} onSnap={snapHome} />;
                  }
                  const id = item.id;
                  const spec = PANEL_BY_ID.get(id);
                  const folded = l.collapsed.includes(id);
                  const w = stacked
                    ? Math.min(spec?.deckWidth ?? 266, Math.max(220, windowW - 72))
                    : (spec?.deckWidth ?? 266);
                  const growLast = !stacked && !folded && item.idx === l.deck.length - 1;
                  return frame(id, {
                    className: `${growLast ? '' : 'shrink-0'} ${folded ? 'self-start' : ''}`,
                    style: growLast ? { flexGrow: 1, flexShrink: 0, flexBasis: w, minWidth: w, maxWidth: w * 2 } : { width: w },
                  });
                })}
                {editMode && (
                  <button
                    onClick={openBrowser}
                    className="min-w-[180px] flex-1 rounded-lg border border-dashed border-border-strong text-[13px] text-dim transition-colors hover:bg-hover hover:text-text-2"
                    data-testid="deck-add"
                  >
                    + Panel here
                  </button>
                )}
              </div>
              {deckScroll.start && <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-bg/85 to-transparent" aria-hidden />}
              {/*
                `data-more-mark` is the contract `npm run deskreach` (deckmark,
                PLAN 35c-6b) holds every scroller with more past its edge to:
                a mark drawn inside the edge, seen in its pixels, gone at the
                end. The deck's scrollbar is hidden, and on the Mac overlay
                scrollbars show only while something moves, so this fade and
                the › beside it are the only signs that panels lie off the
                screen.
              */}
              {deckScroll.end && (
                <div className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-bg to-transparent pr-1" data-more-mark="right" aria-hidden>
                  <span className="rounded-full border border-border-strong bg-elevated px-1 py-2 font-mono text-[10px] leading-none text-text-2 [writing-mode:vertical-rl]">more →</span>
                </div>
              )}
            </div>
            {deckScroll.end && (
              <button
                type="button"
                onClick={() => deckScroll.scrollBy(320)}
                className="flex w-7 shrink-0 items-center justify-center border-l border-border bg-surface text-[16px] text-text-2 transition-colors hover:bg-hover hover:text-text"
                title="More panels to the right"
                aria-label="Scroll deck right"
                data-testid="deck-scroll-right"
              >›</button>
            )}
            {l.deck.length > 0 && (
              <button
                onClick={() => set(x => ({ ...x, deckCollapsed: true }))}
                className="flex w-7 shrink-0 items-center justify-center border-l border-border bg-surface text-[13px] text-muted transition-colors hover:bg-hover hover:text-text"
                title="Fold the deck to a strip (⌥D): the plate takes its height"
                aria-label="Fold the deck"
                data-testid="deck-fold"
              >⌄</button>
            )}
          </div>
        </div>
      )}

      {/* ── Status ────────────────────────────────────────────────── */}
      <footer className="col-[1/-1] flex items-center justify-between gap-3 border-t border-border px-3 font-mono text-[12px] text-dim">
        <span className="flex min-w-0 items-center gap-3 truncate">
          {p.onOpenAccount && (
            // Signed out, the one place on the desk that lets you back in says so,
            // lit, rather than "Profile" over nothing (the owner, 2026-10-24).
            <button
              type="button"
              data-cg-account-open=""
              data-cg-account-signin={signedOut ? '' : undefined}
              data-cg-tier={getEffectiveTier()}
              onClick={p.onOpenAccount}
              className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-sans text-[12px] font-medium transition-colors ${
                signedOut
                  ? 'bg-primary text-on-primary hover:opacity-90'
                  : 'border border-border-strong bg-elevated text-text-2 hover:bg-hover hover:text-text'
              }`}
              title={signedOut ? 'Sign in' : 'Account, licence and store'}
              aria-label={signedOut ? 'Sign in' : 'Account'}
            >
              {signedOut ? <LogIn size={12} className="shrink-0" /> : <User size={12} className="shrink-0 text-muted" />}
              <span>{signedOut ? 'Sign in' : 'Account'}</span>
              {!signedOut && (
                <span className="rounded-sm bg-accent-bg px-1 py-px font-mono text-[12px] uppercase tracking-wider text-accent-text">
                  {getEffectiveTier()}
                </span>
              )}
            </button>
          )}
          {/*
            The desk's way into every setting, on every tab. It was in the
            Rides panel's pinned footer (and the bench's, without the rides),
            which a tab of the owner's may not have, or may stack under
            another panel in a column that scrolls: on Perform, the first
            tabs measured it 1,201 px down a 900 px window, and on Setup it
            was not there at all (the Mac's `qa`). The status bar is on every
            tab and never scrolls.
          */}
          <button
            type="button"
            onClick={p.onOpenSettings}
            className="inline-flex h-6 shrink-0 items-center rounded-full border border-border-strong bg-elevated px-2.5 font-sans text-[12px] font-medium text-text-2 transition-colors hover:bg-hover hover:text-text"
            title="Every setting, by group (the Settings sheet)"
            data-testid="open-all-settings"
          >
            All settings…
          </button>
          <LaptopRemoteButton />
          {p.onOpenShortcuts && (
            <button
              type="button"
              onClick={p.onOpenShortcuts}
              className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-border-strong bg-elevated px-2.5 font-sans text-[12px] font-medium text-text-2 transition-colors hover:bg-hover hover:text-text"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
              data-testid="shortcuts-button"
            >
              <span className="font-mono text-[12px]">?</span>
              <span className="hidden xl:inline">Shortcuts</span>
            </button>
          )}
          <span className="truncate" data-testid="status-hearing">
            {p.status.audio}
            {p.status.sequence && ` · ${p.status.sequence}`}
            {p.status.song && <span data-testid="status-song">{` · ${p.status.song}`}</span>}
          </span>
          {p.status.midiActivity !== false && <MidiFooterReadout savedLooks={p.savedLooks} />}
        </span>
        <span className="flex min-w-0 items-center gap-3">
          <span className="truncate" data-testid="status-running">
            {`tab ${tabName} · ${nPanels} panel${nPanels === 1 ? '' : 's'}`}
            {l.floating.length > 0 && ` · ${l.floating.length} floating`}
            {p.status.phone > 0 ? ` · ${p.status.phone} phone${p.status.phone === 1 ? '' : 's'} linked` : ''}
            {p.status.rec ? ` · rec ${p.status.rec}` : ''}
            {heldRule ? ` · flash limit holding (${heldRule})` : ''}
            {p.status.engine && (() => {
              const info = readEngineStatus(p.status.engine);
              return <span title={info.tooltip} data-testid="status-engine">{` · ${info.text}`}</span>;
            })()}
          </span>
        </span>
      </footer>

      {/* ── Over the plate ────────────────────────────────────────── */}
      {!floatsHidden && l.floating.length > 0 && createPortal(
        <>
          {l.floating.map((stored, i) => {
            const f = gesture?.id === stored.id ? gesture : stored;
            const w = Math.min(f.w, Math.max(220, windowW - 16));
            const left = Math.max(0, Math.min(f.x, Math.max(0, windowW - w)));
            const top = Math.max(48, Math.min(f.y, Math.max(48, window.innerHeight - 40)));
            return (
            <div
              key={f.id}
              className="fixed"
              style={{ left, top, width: w, height: l.collapsed.includes(f.id) ? undefined : f.h, zIndex: 30 + i, ...(chromeFilter ? { filter: chromeFilter } : {}) }}
              onPointerDown={() => set(x => raiseFloating(x, f.id))}
              data-testid={`floating-${f.id}`}
            >
              {frame(f.id, { floating: true, className: 'h-full' })}
            </div>
            );
          })}
        </>,
        document.body,
      )}
      {editMode && !dropping && !narrow && (!left && ghostsBySlot.left.length > 0 || !right && ghostsBySlot.right.length > 0) && createPortal(
        <>
          {!left && ghostsBySlot.left.length > 0 && (
            <div className="fixed bottom-[64px] left-0 top-12 z-[62] flex w-14 flex-col items-center justify-center gap-2 p-1" data-testid="home-ghost-strip-left">
              {ghostsBySlot.left.map(g => <HomeGhost key={g.id} ghost={g} vertical onSnap={snapHome} />)}
            </div>
          )}
          {!right && ghostsBySlot.right.length > 0 && (
            <div className="fixed bottom-[64px] right-0 top-12 z-[62] flex w-14 flex-col items-center justify-center gap-2 p-1" data-testid="home-ghost-strip-right">
              {ghostsBySlot.right.map(g => <HomeGhost key={g.id} ghost={g} vertical onSnap={snapHome} />)}
            </div>
          )}
        </>,
        document.body,
      )}
      {dropping && drag && createPortal(
        <>
          {/* An empty column, as a strip at the window's edge to drop on. */}
          {!narrow && !left && (
            <div
              className={`fixed bottom-[64px] left-0 top-12 z-[62] flex w-14 items-center justify-center border-2 border-accent-border bg-accent-bg text-[12px] text-accent-text [writing-mode:vertical-rl] ${dragHome?.slot === 'left' && drag.snappingHome ? 'border-solid' : 'border-dashed'}`}
              data-slot="left"
              data-home-ghost={dragHome?.slot === 'left' ? dragHome.id : undefined}
              data-home-slot={dragHome?.slot === 'left' ? 'left' : undefined}
              data-testid={dragHome?.slot === 'left' ? `home-ghost-${dragHome.id}` : undefined}
            >
              {dragHome?.slot === 'left' ? `${PANEL_BY_ID.get(dragHome.id)?.name} · home` : 'Dock left'}
            </div>
          )}
          {(narrow ? sideIds.length === 0 : !right) && (
            <div
              className={`fixed bottom-[64px] right-0 top-12 z-[62] flex w-14 items-center justify-center border-2 border-accent-border bg-accent-bg text-[12px] text-accent-text [writing-mode:vertical-rl] ${dragHome && (narrow ? dragHome.slot !== 'deck' : dragHome.slot === 'right') && drag.snappingHome ? 'border-solid' : 'border-dashed'}`}
              data-slot="right"
              data-home-ghost={dragHome && (narrow ? dragHome.slot !== 'deck' : dragHome.slot === 'right') ? dragHome.id : undefined}
              data-home-slot={dragHome && (narrow ? dragHome.slot !== 'deck' : dragHome.slot === 'right') ? dragHome.slot : undefined}
              data-testid={dragHome && (narrow ? dragHome.slot !== 'deck' : dragHome.slot === 'right') ? `home-ghost-${dragHome.id}` : undefined}
            >
              {dragHome && (narrow ? dragHome.slot !== 'deck' : dragHome.slot === 'right')
                ? `${PANEL_BY_ID.get(dragHome.id)?.name} · home`
                : narrow ? 'Dock column' : 'Dock right'}
            </div>
          )}
          <div
            className="pointer-events-none fixed z-[63] rounded-md border border-border-strong bg-elevated px-2.5 py-1 text-[13px] font-medium text-text shadow-[0_20px_60px_rgba(0,0,0,.6)]"
            style={{ left: drag.x + 12, top: drag.y + 8 }}
          >
            {drag.snappingHome ? `${PANEL_BY_ID.get(drag.id)?.name} → Perform home` : PANEL_BY_ID.get(drag.id)?.name}
          </div>
        </>,
        document.body,
      )}
      {windows}
      {menu && createPortal(
        <PanelMenu
          at={menu}
          layout={l}
          popped={!!popped[menu.id]}
          onPopOut={() => { popOut(menu.id); setMenu(null); }}
          onClose={() => setMenu(null)}
          onDockToDeck={(id) => set(x => dockToDeck(x, id))}
          act={(change) => { set(change); setMenu(null); }}
          onReset={() => { p.onResetLayout(); setMenu(null); }}
        />,
        document.body,
      )}
      {browser && (
        <PanelBrowser
          layout={l}
          at={browser}
          anchorRef={browserButton}
          onDock={(id) => set(x => (whereIs(x, id) ? x : dockToDeck(x, id)))}
          onFloat={(id) => set(x => (whereIs(x, id) ? x : floatPanel(x, id)))}
          onReveal={(id) => {
            set((x) => {
              const inDeck = whereIs(x, id) === 'deck';
              const uncollapsed = x.collapsed.includes(id) ? { ...x, collapsed: x.collapsed.filter(c => c !== id) } : x;
              const unfolded = inDeck && uncollapsed.deckCollapsed ? { ...uncollapsed, deckCollapsed: false } : uncollapsed;
              return whereIs(unfolded, id) === 'float' ? raiseFloating(unfolded, id) : unfolded;
            });
            triggerDockFlash(id);
            requestAnimationFrame(() => {
              if (whereIs(slotRef.current.l, id) === 'deck') scrollDeckPanel(id);
              else document.querySelector(`[data-panel="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            });
          }}
          onStage={p.onStage}
          onClose={() => setBrowser(null)}
        />
      )}
      <DeskPlateHint plateRef={plateBoxRef} />
    </div>
  );
}

interface DeskPanelSlotProps {
  id: string;
  p: DeskProps;
  narrow: boolean;
  collapsed: boolean;
  floating?: boolean;
  poppedAway?: boolean;
  popped?: boolean;
  dragging?: boolean;
  className?: string;
  style?: CSSProperties;
  actions: PanelSlotActions;
  key?: string;
}

/**
 * One docked, floated or popped-out panel slot (PLAN 46h).
 *
 * Bails out before `PanelFrame`, `PanelGuard` or `PanelBody` when none of the
 * panel's own inputs or watched settings changed.
 */
const DeskPanelSlot = memo(function DeskPanelSlot({
  id, p, narrow, collapsed, floating, poppedAway, popped, dragging, className, style, actions,
}: DeskPanelSlotProps) {
  const spec = PANEL_BY_ID.get(id);
  const onFloat = useCallback(() => actions.onFloat(id), [actions, id]);
  const onDock = useCallback(() => actions.onDock(id), [actions, id]);
  const onPopOut = useCallback(() => actions.onPopOut(id), [actions, id]);
  const onPopIn = useCallback(() => actions.onPopIn(id), [actions, id]);
  const onCollapse = useCallback(() => actions.onCollapse(id), [actions, id]);
  const onClose = useCallback(() => actions.onClose(id), [actions, id]);
  const onClosePopped = useCallback(() => actions.onClose(id, true), [actions, id]);
  const onGripDown = useCallback((e: React.PointerEvent) => actions.onGripDown(id, e), [actions, id]);
  const onHeaderDown = useCallback((e: React.PointerEvent) => actions.onHeaderDown(id, e), [actions, id]);
  const onResizeDown = useCallback((e: React.PointerEvent) => actions.onResizeDown(id, e), [actions, id]);
  const onTitleMenu = useCallback((e: React.MouseEvent) => actions.onTitleMenu(id, e), [actions, id]);
  if (!spec) return null;
  if (poppedAway) {
    // Its place on the desk while it is out: what it is, where, and the way back.
    return (
      <PanelFrame
        id={id}
        title={spec.name}
        group={spec.category}
        floating={floating}
        collapsed={false}
        className={className}
        style={style}
        onFloat={onFloat}
        onDock={onDock}
        onClose={onClosePopped}
        onGripDown={onGripDown}
        onHeaderDown={floating ? onHeaderDown : undefined}
        onResizeDown={floating ? onResizeDown : undefined}
        onTitleMenu={onTitleMenu}
      >
        <div className="flex flex-1 flex-col items-start justify-center gap-2 py-2" data-testid={`panel-${id}-away`}>
          <span className="text-[13px] text-muted">In its own window.</span>
          <Button height={32} onClick={onPopIn} testId={`panel-${id}-bring-back`}>Bring it back</Button>
        </div>
      </PanelFrame>
    );
  }
  return (
    <PanelFrame
      id={id}
      title={spec.name}
      group={spec.category}
      meta={panelMeta(id, p)}
      floating={floating}
      collapsed={collapsed}
      className={`${className ?? ''} ${dragging ? 'opacity-40' : ''}`}
      // A screen drawn in a panel brings its own padding and scrolling.
      bodyClassName={SCREENS.has(id) ? 'px-0! pb-0! overflow-hidden!' : ''}
      style={style}
      onFloat={onFloat}
      onDock={onDock}
      onPopOut={onPopOut}
      popped={popped}
      onPopIn={onPopIn}
      onCollapse={onCollapse}
      onClose={onClose}
      onGripDown={onGripDown}
      onHeaderDown={floating ? onHeaderDown : undefined}
      onResizeDown={floating ? onResizeDown : undefined}
      onTitleMenu={popped ? undefined : onTitleMenu}
    >
      {/* Its own guard: one panel that throws is a card in its place, not the end of the desk. */}
      <PanelGuard name={spec.name} inline onClose={popped ? onClosePopped : onClose}>
        <PanelBody id={id} p={p} narrow={narrow} />
      </PanelGuard>
    </PanelFrame>
  );
}, (a, b) =>
  a.id === b.id &&
  a.collapsed === b.collapsed &&
  a.floating === b.floating &&
  a.poppedAway === b.poppedAway &&
  a.popped === b.popped &&
  a.dragging === b.dragging &&
  a.className === b.className &&
  a.style?.width === b.style?.width &&
  a.style?.maxWidth === b.style?.maxWidth &&
  a.style?.flexGrow === b.style?.flexGrow &&
  a.style?.flexBasis === b.style?.flexBasis &&
  a.style?.maxHeight === b.style?.maxHeight &&
  a.actions === b.actions &&
  (a.poppedAway || (
    panelMeta(a.id, a.p) === panelMeta(b.id, b.p) &&
    (a.collapsed || panelBodyEqual(a.id, a.p, b.p, a.narrow === b.narrow))
  )),
);

function DeskColumn({ slot, ids, collapsed, dashed, ghosts, activeGhostId, onSnapHome, renderFrame, style }: {
  slot: 'left' | 'right';
  style?: CSSProperties;
  ids: string[];
  collapsed: string[];
  dashed: string;
  ghosts: HomeGhostItem[];
  activeGhostId: string | null;
  onSnapHome: (id: string) => void;
  renderFrame: (id: string, opts?: { className?: string }) => ReactNode;
}) {
  const scroll = useScrollEdges<HTMLElement>('y', [ids.join('|'), collapsed.join('|'), ghosts.length]);
  const one = ids.length === 1 && !collapsed.includes(ids[0]);
  // Give the last scrollable panel (e.g. Rides under Bottles, Sound under Controller) remaining column height so its footer stays pinned on screen.
  let flexIdx = -1;
  if (one) flexIdx = 0;
  else {
    for (let i = ids.length - 1; i >= 0; i--) {
      if (!collapsed.includes(ids[i]) && FLEX_COLUMN_PANELS.has(ids[i])) { flexIdx = i; break; }
    }
  }
  return (
    <div className={`relative flex min-h-0 flex-col ${slot === 'left' ? 'border-r' : 'border-l'} border-border`} style={style}>
      <aside
        ref={scroll.ref}
        className={`flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden cg-scroll p-2 ${dashed}`}
        data-slot={slot}
        data-testid={`desk-${slot}`}
      >
        {interleaveGhosts(ids, ghosts).map(item => (
          item.kind === 'ghost'
            ? <HomeGhost key={`ghost-${item.ghost.id}`} ghost={item.ghost} active={activeGhostId === item.ghost.id} onSnap={onSnapHome} />
            : renderFrame(item.id, { className: item.idx === flexIdx ? (one ? 'min-h-0 flex-1' : 'min-h-[180px] flex-1') : 'shrink-0' })
        ))}
      </aside>
      {/*
        The fade over the column's last 32 px says it has more below
        (`data-more-mark`, PLAN 35c-6a, `npm run deskreach`'s ridemark): the
        "More panels ↓" button under it sits outside the scroller, so on its
        own it marks the column's edge but not what the edge cuts through.
      */}
      {scroll.end && <div className="pointer-events-none absolute inset-x-0 bottom-6 h-8 bg-gradient-to-t from-bg to-transparent" data-more-mark="below" aria-hidden />}
      {scroll.end && (
        <button
          type="button"
          onClick={() => scroll.scrollBy(220)}
          className="flex h-6 shrink-0 items-center justify-center gap-1 border-t border-border bg-surface/90 text-[12px] font-medium text-text-2 transition-colors hover:bg-hover hover:text-text"
          data-testid={`desk-${slot}-more`}
        >
          More panels ↓
        </button>
      )}
    </div>
  );
}

/** Right-click a panel's title: where it goes, folding them all, and the layout back as it shipped. */
function PanelMenu({ at, layout, popped, onPopOut, onDockToDeck, act, onReset, onClose }: {
  at: { id: string; x: number; y: number };
  layout: DeskLayout;
  popped: boolean;
  onPopOut: () => void;
  onDockToDeck: (id: string) => void;
  act: (change: (l: DeskLayout) => DeskLayout) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  useEscape(onClose);
  // Close on pointerdown outside without mounting an invisible scrim that blocks the header (H3-02).
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [onClose]);

  const id = at.id;
  const where = whereIs(layout, id);
  const allFolded = openPanels(layout).every(x => layout.collapsed.includes(x));
  const rows: [string, () => void, string][] = [
    ...(popped ? [] : [['Open in its own window', onPopOut, 'popout']] as [string, () => void, string][]),
    ...(where === 'float' ? [] : [['Float', () => act(x => floatPanel(x, id)), 'float']] as [string, () => void, string][]),
    ...(where === 'left' ? [] : [['Move to the left column', () => act(x => dockPanel(x, id, 'left')), 'left']] as [string, () => void, string][]),
    ...(where === 'right' ? [] : [['Move to the right column', () => act(x => dockPanel(x, id, 'right')), 'right']] as [string, () => void, string][]),
    ...(where === 'deck' ? [] : [['Move to the deck', () => { onDockToDeck(id); onClose(); }, 'deck']] as [string, () => void, string][]),
    [allFolded ? 'Open all' : 'Fold all', () => act(x => collapseAll(x, !allFolded)), 'fold-all'],
    ['Reset layout', onReset, 'reset'],
  ];
  return (
    <div
      ref={menuRef}
      className="fixed z-[61] w-56 overflow-hidden rounded-md border border-border-strong bg-surface py-1 shadow-2xl"
      style={{ left: Math.max(8, Math.min(at.x, window.innerWidth - 232)), top: Math.max(8, Math.min(at.y, window.innerHeight - 240)) }}
      data-testid="panel-menu"
    >
      {rows.map(([label, run, key]) => (
        <button key={key} onClick={run} className="block h-8 w-full px-3 text-left text-[13px] text-text-2 hover:bg-hover hover:text-text" data-testid={`panel-menu-${key}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * The layer tabs, and the button that adds or takes off the back layer.
 *
 * Each tab says what is on its layer: the dot is the layer's own mean dye and
 * the bar how full it is, from sums the solver already keeps, so switching is
 * not blind. Polled only in Build (App's `layerReport`), where looks are made;
 * the tabs are there in every layout. Two is the most the plate has (the
 * display pass is at WebGPU's sixteen sampled textures, PLAN.md §16d), so the
 * button is a plus on one layer and a minus on two.
 */
const Layers = memo(function Layers({
  layers, layer, onLayer, onAddLayer, onRemoveLayer, layerHeld, layerReport, report,
}: {
  layers: number;
  layer: number;
  onLayer: (n: number) => void;
  onAddLayer: () => void;
  onRemoveLayer?: () => void;
  layerHeld?: string | null;
  layerReport?: { index: number; fill: number; colour: string }[];
  report: boolean;
}) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <div className="inline-flex rounded-md border border-border bg-elevated p-0.5" role="tablist" data-testid="layer-segmented">
        {Array.from({ length: Math.max(1, layers) }, (_, i) => {
          const rep = report ? layerReport?.[i] : undefined;
          return (
            <button
              key={i}
              role="tab"
              aria-selected={layer === i}
              onClick={() => onLayer(i)}
              style={{ height: 28 }}
              data-testid={`layer-segmented-${i}`}
              className={`inline-flex items-center gap-1.5 rounded-sm px-2 text-[13px] font-medium transition-colors duration-[120ms] 2xl:gap-2 2xl:px-3 ${
                layer === i ? 'bg-lit text-on-lit' : 'text-muted hover:bg-hover hover:text-text-2'
              }`}
              title={rep ? `Layer ${i + 1} — ${Math.round(rep.fill * 100)}% full` : `Layer ${i + 1}`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20" style={{ background: rep?.colour ?? '#111111' }} />
              <span><span className="hidden 2xl:inline">Layer </span>{i + 1}</span>
              {report && (
                <span className="hidden h-1 w-6 shrink-0 overflow-hidden rounded-full bg-border 2xl:block" aria-hidden>
                  <span className="block h-full rounded-full bg-text-2" style={{ width: `${Math.round((rep?.fill ?? 0) * 100)}%` }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {layers < 2 ? (
        <button
          onClick={onAddLayer}
          className="h-8 w-8 rounded-md border border-border-strong text-[15px] text-muted transition-colors hover:bg-hover hover:text-text"
          title="Another layer of liquid behind this one"
          aria-label="Add a layer"
          data-testid="add-layer"
        >+</button>
      ) : (
        <button
          onClick={onRemoveLayer}
          disabled={!onRemoveLayer}
          className="h-8 w-8 rounded-md border border-border-strong text-[15px] text-muted transition-colors hover:bg-hover hover:text-text disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-muted"
          title={onRemoveLayer
            ? `Take layer ${layers} off this look`
            : layerHeld
              ? `The back plate is on ${layerHeld}, so it stays until it follows the front again`
              : 'The back plate is fading back to the front, and comes off once it lands'}
          aria-label="Remove a layer"
          data-testid="remove-layer"
        >−</button>
      )}
    </span>
  );
});

/**
 * The one look menu in the header, hung off the look's own name (PLAN 55-27):
 * Looks grid, Save, Save as new, your saved looks, and New at the foot under a rule.
 *
 * Drawn into the body at the name's position, not inside the desk: the plate
 * is painted over its hole from a layer above the desk, so a menu inside the
 * desk that hangs down over the preview went under the picture.
 */
const DocMenu = memo(function DocMenu({
  lookName, edited, liveLookId, openLookId, savedLooks,
  onNew, onSave, onSaveOver, onOpenSaved, onExportSaved, onDeleteSaved, onSendSaved,
}: {
  lookName: string | null;
  edited: boolean;
  liveLookId: string | null;
  openLookId: string | null;
  savedLooks: { id: string; name: string; swatch: string; description?: string; made?: Made }[];
  onNew: () => void;
  onSave: () => void;
  onSaveOver?: () => void;
  onOpenSaved: (id: string) => void;
  onExportSaved?: (id: string) => void;
  onDeleteSaved: (id: string) => void;
  onSendSaved: (id: string) => void;
}) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const [gridOpen, setGridOpen] = useState(false);
  const closeGrid = useCallback(() => setGridOpen(false), []);
  const button = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const toggle = () => {
    if (at) { setAt(null); return; }
    const r = button.current?.getBoundingClientRect();
    if (r) setAt({ top: r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - 232)) });
  };
  // Close on Escape or pointerdown outside without an invisible scrim blocking the header (H3-01).
  useEffect(() => {
    if (!at) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAt(null); };
    const away = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (menuRef.current?.contains(t) || button.current?.contains(t)) return;
      setAt(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', away);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', away);
    };
  }, [at]);
  return (
    <>
      <div className="relative flex min-w-0 items-center gap-2">
        <button
          ref={button}
          onClick={toggle}
          aria-expanded={!!at}
          className="flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-[13px] font-medium text-text transition-colors hover:bg-hover"
          title="Looks grid, Save, and your saved looks"
          data-testid="doc-menu-button"
        >
          <span className="truncate">{lookName ?? 'Untitled'}</span>
          <span className="shrink-0 text-[12px] text-faint" aria-hidden="true">▾</span>
        </button>
        {edited && <Tag>edited</Tag>}
        {at && createPortal((
          <div
            ref={menuRef}
            className="fixed z-[61] w-56 overflow-hidden rounded-md border border-border-strong bg-surface shadow-2xl"
            style={{ top: at.top, left: at.left }}
            data-testid="doc-menu"
          >
              {([
                ['Looks grid', '', () => setGridOpen(true), 'looks-grid-open', 'Browse all looks'],
                ...(onSaveOver ? [['Save', '', onSaveOver, 'doc-save-over', `Save over “${lookName ?? 'Untitled'}”`]] : []),
                ['Save as new', '⌘S', onSave, 'doc-save', 'Save the current plate as a new look'],
              ] as [string, string, () => void, string, string][]).map(([label, kbd, run, id, title]) => (
                <button
                  key={id}
                  onClick={() => { setAt(null); run(); }}
                  title={title}
                  className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-[13px] text-text-2 transition-colors hover:bg-hover hover:text-text"
                  data-testid={id}
                >
                  <span className="truncate">{label}</span>
                  {kbd ? <span className="font-mono text-[12px] text-faint">{kbd}</span> : null}
                </button>
              ))}
              {savedLooks.find(sl => sl.id === openLookId)?.made && (
                <div className="border-t border-border px-2 py-1.5">
                  <MadeCredit made={savedLooks.find(sl => sl.id === openLookId)?.made} testId="doc-open-made" />
                </div>
              )}
              {savedLooks.length > 0 && (
                <div className="border-t border-border py-1" data-testid="doc-saved">
                  <div className="px-3 pb-1 pt-1.5 text-[12px] text-faint">Your saved looks</div>
                  <div className="max-h-[50vh] overflow-y-auto">
                    {savedLooks.map(sl => (
                      <div key={sl.id} className={`group flex items-center ${sl.id === openLookId ? 'bg-active' : 'hover:bg-hover'}`}>
                        <button
                          onClick={() => { setAt(null); onOpenSaved(sl.id); }}
                          className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1.5 text-left text-[13px] text-text-2 hover:text-text"
                          title={`Open ${sl.name}`}
                          data-testid={`doc-saved-${sl.id}`}
                        >
                          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: sl.swatch }} />
                          <span className="truncate">{sl.name}</span>
                        </button>
                        {onExportSaved && (
                          <button
                            onClick={() => { setAt(null); onExportSaved(sl.id); }}
                            className="rounded p-1.5 text-faint hover:bg-hover hover:text-text"
                            title={`Export ${sl.name}`}
                            aria-label={`Export ${sl.name}`}
                            data-testid={`doc-saved-export-${sl.id}`}
                          >
                            <Download size={12} />
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteSaved(sl.id)}
                          className="mr-1 rounded p-1.5 text-faint hover:bg-hover hover:text-text"
                          title={`Remove ${sl.name} from your saved looks`}
                          aria-label={`Remove ${sl.name}`}
                          data-testid={`doc-saved-remove-${sl.id}`}
                        >
                          <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="border-t border-border">
                <button
                  onClick={() => { setAt(null); onNew(); }}
                  title="Clear the plate and start an empty look"
                  className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-[13px] text-text-2 transition-colors hover:bg-hover hover:text-text"
                  data-testid="doc-new"
                >
                  <span className="truncate">New</span>
                </button>
              </div>
            </div>
        ), document.body)}
      </div>
      <LooksGrid open={gridOpen} onClose={closeGrid} activeLookId={liveLookId} onSelectLook={onSendSaved} />
    </>
  );
});
