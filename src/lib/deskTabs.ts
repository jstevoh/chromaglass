/**
 * The desk's tabs: the chips across the top, each a set of panels.
 *
 * Until 2026-10-27 the chips were fixed: Build, Gig and Load-in (three layouts
 * of the panels) and then Sequence and Sound, two screens of their own. The
 * owner asked for them to be theirs to make: every tab built from the same
 * panels, renamed, reordered, added and taken away, with three that ship as
 * examples. Perform is the show under the hand (pouring, riding the look and
 * going to the next one), Sequence is the set and the changes that take
 * longer than a look (the set list, the song shows, the sequences and a
 * song's score), and Setup is the room (the controller, the sound in, the
 * wall and its mapping). Build and Gig fold into Perform, Load-in and Sound
 * into Setup; and the two screens are panels now (`deskLayout.ts`), so
 * nothing that was behind a chip is left without a way to it.
 *
 * Kept the way `deskPins.ts` keeps the rides, and for the same reason: the
 * list is written to storage only once it differs from the one that ships,
 * and a shipped tab nobody rearranged is stored by its name alone, so a
 * better shipped layout still reaches it.
 *
 * Pure apart from `loadTabs`, `saveTabs` and `loadTabId`, so
 * `npm run desklayout` drives every operation in node.
 */

import {
  LAYOUT_NAMES, LAYOUT_LABEL, OLD_LAYOUT_KEY, SLOTS, dockPanel, emptyLayout, sameLayout, sanitizeLayout, whereIs,
  type DeskLayout, type LayoutName, type Slot,
} from './deskLayout.ts';

export interface DeskTab {
  /** Never shown and never changed, so a rename keeps the tab's place, its key and its checks. */
  id: string;
  name: string;
  layout: DeskLayout;
}

/** A name fits a chip: anything longer is cut, and an empty one is not a name. */
export const TAB_NAME_MAX = 24;
/** Nine, for ⌘1 to ⌘9; past that a strip of chips stops being read at a glance. */
export const TABS_MAX = 9;

const L = (x: Partial<DeskLayout> & Pick<DeskLayout, 'plateMode'>): DeskLayout => ({ ...emptyLayout(x.plateMode), ...x });

/*
  The three that ship.

  Perform is Gig with Build's materials beside it: the set list on the left
  to go to the next look, the bottles and the rides on the right, and the
  show-time panels first in the deck (tools, dyes, and the patch bay for the
  music's hands) followed by the building knobs (recipe, macro, fluid physics,
  squish, camera) and the Video panel (PLAN 55-39). It ships Live, because it
  is the show; building a look in it is the plate bar's Preview, one click,
  which is all Build's Preview ever was.

  Sequence is Live too: a sequence that is played from it has to reach the
  plate, and Preview holds the sequencer off. Score and Sequences fill its
  deck row by default so there is no empty hole (PLAN 55-31).

  Setup is Load-in. It had the Sound screen's player and drone as a panel of
  their own beside Sound; they are the top of Sound now (PLAN 35c-7). Its deck
  opens with the Ready list (PLAN 54r-6b): Setup is where a load-in is worked
  through, and a list found only by looking for it is one that nobody reads
  before the doors.
*/
export const DEFAULT_TABS: readonly DeskTab[] = Object.freeze([
  { id: 'perform', name: 'Perform', layout: L({ left: ['cues'], right: ['bottles', 'rides'], deck: ['tools', 'dyes', 'patches', 'recipe', 'macro', 'physics', 'squish', 'camera', 'film'], plateMode: 'live' }) },
  { id: 'sequence', name: 'Sequence', layout: L({ left: ['cues'], right: ['songs'], deck: ['score', 'sequences'], plateMode: 'live' }) },
  { id: 'setup', name: 'Setup', layout: L({ left: ['midi', 'audio-input'], right: ['projectors', 'mapping'], deck: ['ready', 'simulation', 'phone'], plateMode: 'live' }) },
]);
const DEFAULT_BY_ID = new Map(DEFAULT_TABS.map(t => [t.id, t]));

export const defaultTabs = (): DeskTab[] => structuredClone(DEFAULT_TABS as DeskTab[]);
/** The layout a tab goes back to on Reset layout: the shipped one for a shipped tab, an empty desk for one of the owner's. */
export const baseLayout = (id: string): DeskLayout => structuredClone(DEFAULT_BY_ID.get(id)?.layout ?? emptyLayout());

export const cleanName = (name: unknown, fallback = 'Tab'): string => {
  const s = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, TAB_NAME_MAX).trim() : '';
  return s || fallback;
};

// ── Changing them ────────────────────────────────────────────────────

export function renameTab(tabs: DeskTab[], id: string, name: string): DeskTab[] {
  const t = tabs.find(x => x.id === id);
  if (!t) return tabs;
  const n = cleanName(name, t.name);
  return n === t.name ? tabs : tabs.map(x => (x.id === id ? { ...x, name: n } : x));
}

/** Move a tab by `by` places, clamped to the ends. */
export function moveTab(tabs: DeskTab[], id: string, by: number): DeskTab[] {
  const i = tabs.findIndex(x => x.id === id);
  if (i < 0) return tabs;
  const j = Math.max(0, Math.min(tabs.length - 1, i + by));
  if (j === i) return tabs;
  const out = [...tabs];
  const [t] = out.splice(i, 1);
  out.splice(j, 0, t);
  return out;
}

/** The last tab is never taken away: a desk with no tab has nowhere to put a panel back. */
export function deleteTab(tabs: DeskTab[], id: string): DeskTab[] {
  if (tabs.length <= 1 || !tabs.some(x => x.id === id)) return tabs;
  return tabs.filter(x => x.id !== id);
}

/**
 * A deleted tab put back where it was (the owner's assistant's Undo, PLAN
 * 44k-17): at its old place, or the end if the list has shrunk past it.
 * Nothing changes when a tab of its id is back already or the strip is full,
 * so an Undo that arrives twice cannot make two of one tab; its name is kept
 * free of the others', as an added tab's is.
 */
export function restoreTab(tabs: DeskTab[], tab: DeskTab, at: number): DeskTab[] {
  if (tabs.length >= TABS_MAX || tabs.some(x => x.id === tab.id)) return tabs;
  const out = [...tabs];
  out.splice(Math.max(0, Math.min(at, out.length)), 0, { ...tab, name: freeName(tabs, tab.name) });
  return out;
}

/** A name not on another tab: "New tab", then "New tab 2". */
export function freeName(tabs: DeskTab[], want: string): string {
  const names = new Set(tabs.map(t => t.name.toLowerCase()));
  const base = cleanName(want).slice(0, TAB_NAME_MAX - 3).trim();
  if (!names.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!names.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
}

/** Where a panel sits on Perform. */
export interface HomeSpot {
  slot: Slot;
  /** 0-based index within `slot` on Perform itself. */
  index: number;
}

const defaultPerform = (): DeskLayout => DEFAULT_BY_ID.get('perform')!.layout;

/** Where a panel lives on Perform, or null if Perform does not hold it. */
export function performHome(id: string, perform: DeskLayout = defaultPerform()): HomeSpot | null {
  for (const slot of SLOTS) {
    const index = perform[slot].indexOf(id);
    if (index >= 0) return { slot, index };
  }
  return null;
}

/**
 * The index inside `current[slot]` (with `id` excluded) that preserves
 * Perform's order: after the last panel that precedes `id` on Perform, or
 * else before the first panel that follows it, clamped to the list's length.
 */
export function homeInsertIndex(current: DeskLayout, id: string, perform: DeskLayout = defaultPerform()): HomeSpot | null {
  const home = performHome(id, perform);
  if (!home) return null;
  const order = perform[home.slot];
  const without = current[home.slot].filter(x => x !== id);
  let lastBefore = -1;
  let firstAfter = -1;
  for (let i = 0; i < without.length; i++) {
    const pos = order.indexOf(without[i]);
    if (pos < 0) continue;
    if (pos < home.index) lastBefore = i;
    else if (firstAfter < 0) firstAfter = i;
  }
  if (lastBefore >= 0) return { slot: home.slot, index: lastBefore + 1 };
  if (firstAfter >= 0) return { slot: home.slot, index: firstAfter };
  return { slot: home.slot, index: Math.min(home.index, without.length) };
}

/**
 * True when `id` is out on `current` in a different slot than Perform or out
 * of Perform's relative order with the other Perform panels in that slot.
 */
export function isOffPerformHome(current: DeskLayout, id: string, perform: DeskLayout = defaultPerform()): boolean {
  const home = performHome(id, perform);
  if (!home) return false;
  const where = whereIs(current, id);
  if (!where) return false;
  if (where !== home.slot) return true;
  const order = perform[home.slot];
  const myIdx = current[home.slot].indexOf(id);
  for (let i = 0; i < current[home.slot].length; i++) {
    if (i === myIdx) continue;
    const otherPos = order.indexOf(current[home.slot][i]);
    if (otherPos < 0) continue;
    if (i < myIdx && otherPos > home.index) return true;
    if (i > myIdx && otherPos < home.index) return true;
  }
  return false;
}

/** Dock `id` directly into its Perform home spot on `current`. */
export function snapToPerformHome(current: DeskLayout, id: string, perform: DeskLayout = defaultPerform()): DeskLayout {
  const target = homeInsertIndex(current, id, perform);
  if (!target) return current;
  return dockPanel(current, id, target.slot, target.index);
}

/** Every panel out on `current` that sits away from its Perform home spot, with where it belongs. */
export function homeGhostsForLayout(current: DeskLayout, perform: DeskLayout = defaultPerform()): { id: string; slot: Slot; index: number }[] {
  const out: { id: string; slot: Slot; index: number }[] = [];
  for (const slot of SLOTS) {
    for (const id of perform[slot]) {
      if (!isOffPerformHome(current, id, perform)) continue;
      const target = homeInsertIndex(current, id, perform);
      if (target) out.push({ id, slot: target.slot, index: target.index });
    }
  }
  return out;
}

/**
 * A new tab after `after` (at the end without one): a copy of a tab's
 * panels, or, uncopied, a copy of Perform's places. Its id is new and never
 * reused, so a tab deleted and made again does not inherit anything stored
 * under the old one.
 *
 * Why Perform and not an empty desk (PLAN 55-44): the red team found that a
 * new tab opened bare, so every panel the owner then opened on it landed in
 * the deck wherever it fell, and the hands that know Perform had to hunt.
 * Starting from Perform means a new tab is "Perform, which I will change",
 * and the edit mode's home ghosts (`homeGhostsForLayout`) then show where
 * each moved panel sits on Perform. It is the owner's live Perform tab when
 * there is one (found by id, since it may be renamed or moved), so a desk the
 * owner rearranged is the one copied; with Perform deleted, the shipped one.
 */
export function addTab(tabs: DeskTab[], opts: { name?: string; copyOf?: string; after?: string; id?: string } = {}): { tabs: DeskTab[]; id: string } {
  if (tabs.length >= TABS_MAX) return { tabs, id: '' };
  const src = opts.copyOf ? tabs.find(t => t.id === opts.copyOf) : undefined;
  let id = opts.id ?? `tab-${Date.now().toString(36)}`;
  while (tabs.some(t => t.id === id)) id += 'x';
  const tab: DeskTab = {
    id,
    name: freeName(tabs, opts.name ?? (src ? `${src.name} copy` : 'New tab')),
    layout: structuredClone(src ? src.layout : (tabs.find(t => t.id === 'perform')?.layout ?? defaultPerform())),
  };
  const at = opts.after ? tabs.findIndex(t => t.id === opts.after) + 1 : tabs.length;
  const out = [...tabs];
  out.splice(at > 0 ? at : tabs.length, 0, tab);
  return { tabs: out, id };
}

export function setTabLayout(tabs: DeskTab[], id: string, change: (l: DeskLayout) => DeskLayout): DeskTab[] {
  const t = tabs.find(x => x.id === id);
  if (!t) return tabs;
  const next = change(t.layout);
  return next === t.layout ? tabs : tabs.map(x => (x.id === id ? { ...x, layout: next } : x));
}

// ── Keeping them ─────────────────────────────────────────────────────

export const TABS_KEY = 'chromaglass-desk-tabs';
/** Which tab is up. The old desk mode's key, so an old value is read as the tab it became. */
export const TAB_KEY = 'chromaglass-desk-mode';

interface StoredTab { id: string; name: string; layout?: DeskLayout }

/** Only what differs from what ships: a shipped tab as it shipped is its id and name. */
export function storedForm(tabs: DeskTab[]): StoredTab[] | null {
  const shipped = tabs.length === DEFAULT_TABS.length && tabs.every((t, i) => {
    const d = DEFAULT_TABS[i];
    return t.id === d.id && t.name === d.name && sameLayout(t.layout, d.layout);
  });
  if (shipped) return null;
  return tabs.map(t => {
    const d = DEFAULT_BY_ID.get(t.id);
    return d && sameLayout(t.layout, d.layout) ? { id: t.id, name: t.name } : { id: t.id, name: t.name, layout: t.layout };
  });
}

/**
 * A stored list, made safe: a tab without an id or a list that is not a list
 * is dropped, an id twice keeps the first, a name is cleaned, a layout is
 * sanitised against the tab's own base, and a list with nothing left in it is
 * the shipped one.
 */
export function sanitizeTabs(raw: unknown): DeskTab[] {
  const list = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as { tabs?: unknown }).tabs : raw;
  if (!Array.isArray(list)) return defaultTabs();
  const out: DeskTab[] = [];
  for (const r of list) {
    if (out.length >= TABS_MAX) break;
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || r.id.length > 64 || out.some(t => t.id === r.id)) continue;
    const base = baseLayout(r.id);
    out.push({ id: r.id, name: cleanName(r.name, DEFAULT_BY_ID.get(r.id)?.name ?? 'Tab'), layout: r.layout === undefined ? base : sanitizeLayout(r.layout, base) });
  }
  return out.length ? out : defaultTabs();
}

/**
 * The tabs a desk opens with, from what an older build left behind.
 *
 * An old layout was written only once it was changed, so one in storage is
 * an arrangement somebody made. It is not folded into a shipped tab (which
 * would lose either it or the new tab), but kept beside the three as a tab
 * of its own, under its old name, to be deleted once it is not wanted. Done
 * once: the list is stored and the old keys go, so taking such a tab away
 * does not bring it back on the next load.
 */
export function fromOldLayouts(read: (name: LayoutName) => unknown): DeskTab[] | null {
  const kept: DeskTab[] = [];
  for (const name of LAYOUT_NAMES) {
    const raw = read(name);
    if (raw == null) continue;
    kept.push({ id: name, name: LAYOUT_LABEL[name], layout: sanitizeLayout(raw, emptyLayout()) });
  }
  return kept.length ? [...defaultTabs(), ...kept] : null;
}

/**
 * The tab an old stored desk mode stands for: the old layout's own tab if it
 * was kept, else the shipped tab it folded into. A tab id is itself.
 */
const OLD_MODE: Record<string, LayoutName> = { design: 'build', perform: 'gig', loadin: 'loadin' };

export function tabForStored(tabs: DeskTab[], stored: string | null): string {
  if (stored && tabs.some(t => t.id === stored)) return stored;
  const old = stored ? OLD_MODE[stored] : undefined;
  if (old && tabs.some(t => t.id === old)) return old;
  const into = stored === 'loadin' ? 'setup' : 'perform';
  return tabs.some(t => t.id === into) ? into : tabs[0].id;
}

/** A stored tab that is a shipped tab exactly as it shipped: nobody's arrangement. */
function pristine(r: StoredTab): boolean {
  const d = DEFAULT_BY_ID.get(r.id);
  return !!d && r.name === d.name && (r.layout === undefined || sameLayout(sanitizeLayout(r.layout, d.layout), d.layout));
}

/**
 * Two stored tab lists made into one, for the first time a device meets the
 * account's list (lib/cloudSync.ts `mergeFirst`).
 *
 * Why not newest-wins like every other store: a device that held its own tabs
 * before it ever synced is stamped the oldest there is, so the cloud's list
 * wins, and with the tabs kept whole that was every tab this device had made
 * (the review of #531 measured it, with the laptop and the Mac app each
 * renaming a different tab). The cloud's list is the base and its order stands.
 * A tab only this device has, one it made or a shipped tab it arranged that the
 * cloud's list still holds as shipped, is added to it. A tab arranged on both is
 * the cloud's, and this device's copy is kept beside it under its own id and
 * name, to be deleted once it is not wanted: nothing is lost, and the cost is
 * a tab to delete once. A shipped tab this device never touched and the cloud
 * lacks was deleted there on purpose and stays deleted. Past nine tabs the
 * extras are dropped, last first, since a strip holds no more (TABS_MAX).
 */
export function mergeStoredTabs(localRaw: string, incomingRaw: string): string {
  const list = (raw: string): StoredTab[] | null => {
    try {
      const v = JSON.parse(raw);
      const l = v && typeof v === 'object' && !Array.isArray(v) ? v.tabs : v;
      return Array.isArray(l) ? l.filter((r: unknown): r is StoredTab => !!r && typeof r === 'object' && typeof (r as StoredTab).id === 'string' && !!(r as StoredTab).id) : null;
    } catch { return null; }
  };
  const local = list(localRaw); const incoming = list(incomingRaw);
  if (!local || !incoming) return incomingRaw;
  const out = [...incoming];
  // Every id and name either list holds, so a tab kept as "(here)" never takes the
  // id of a tab of this device's added after it (one kept as "(here)" by an
  // earlier meeting), which loading would drop as a duplicate (the review of #697).
  const taken = new Set([...incoming, ...local].map(r => r.id));
  const names = new Set([...incoming, ...local].map(r => String(r.name).toLowerCase()));
  for (const mine of local) {
    const there = incoming.findIndex(r => r.id === mine.id);
    if (there < 0) {
      if (!pristine(mine) && out.length < TABS_MAX) out.push(mine);
    } else if (!pristine(mine) && JSON.stringify(mine) !== JSON.stringify(incoming[there])) {
      if (pristine(incoming[there])) {
        // Arranged here, still as shipped there: this device's arrangement keeps the
        // tab's place. It adds no tab, so a full strip does not stop it.
        out[there] = mine;
      } else if (out.length < TABS_MAX) {
        let id = `${mine.id}-here`;
        while (taken.has(id)) id += 'x';
        let name = cleanName(`${mine.name} (here)`).slice(0, TAB_NAME_MAX);
        for (let n = 2; names.has(name.toLowerCase()); n++) name = `${cleanName(mine.name).slice(0, TAB_NAME_MAX - 4)} (${n})`;
        taken.add(id); names.add(name.toLowerCase());
        out.push({ ...mine, id, name });
      }
    }
  }
  return JSON.stringify({ v: 1, tabs: out });
}

export function loadTabs(): DeskTab[] {
  try {
    const raw = localStorage.getItem(TABS_KEY);
    if (raw) return sanitizeTabs(JSON.parse(raw));
    const old = fromOldLayouts((name) => {
      const v = localStorage.getItem(OLD_LAYOUT_KEY(name));
      if (!v) return null;
      try { return JSON.parse(v); } catch { return null; }
    });
    if (old) {
      // The desk was left on a layout that is now a tab of its own: open on
      // that, not on the shipped tab its old name would otherwise mean.
      const was = OLD_MODE[localStorage.getItem(TAB_KEY) ?? ''];
      if (was && old.some(t => t.id === was)) localStorage.setItem(TAB_KEY, was);
      saveTabs(old);
      for (const name of LAYOUT_NAMES) localStorage.removeItem(OLD_LAYOUT_KEY(name));
      return old;
    }
  } catch { /* private window, or not JSON */ }
  return defaultTabs();
}

/** Stored only when it is a choice: the shipped tabs, untouched, are not written. */
export function saveTabs(tabs: DeskTab[]): void {
  try {
    const s = storedForm(tabs);
    if (s === null) localStorage.removeItem(TABS_KEY);
    else localStorage.setItem(TABS_KEY, JSON.stringify({ v: 1, tabs: s }));
  } catch { /* private window */ }
}

export function loadTabId(tabs: DeskTab[]): string {
  try { return tabForStored(tabs, localStorage.getItem(TAB_KEY)); } catch { return tabForStored(tabs, null); }
}
