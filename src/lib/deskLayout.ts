/**
 * The desk's layouts: which panels are out, where, and how.
 *
 * There used to be two desks, Perform and Design, each a hard-coded screen of
 * three columns. Everything a show is played with was on one or the other,
 * and anything else was in the Settings sheet, one section at a time, with
 * the plate hidden behind it. The owner's Desk v2 design (2026-10-10) makes
 * it one desk whose cells are filled from a *layout*: every settings section
 * is a panel with the section's own id, and a panel can sit in the left
 * column, the right column or the deck under the plate, float over the plate,
 * fold to its header, or go away. The owner's tabs (lib/deskTabs.ts) are
 * layouts of the same panels, and switching between them never changes a
 * value: what changes is what is on the screen.
 *
 * Built the way `deskPins.ts` keeps the rides: a layout is written to storage
 * only once it differs from the one that shipped. That is the lesson of the
 * rides, which were saved the first time a desk opened, so everyone who had
 * opened it once kept that day's strip and never saw a new one. Here a layout
 * nobody has touched is the shipped one, read from this file each time, and
 * "Reset layout" is removing the stored copy.
 *
 * Pure apart from `loadLayout` and `saveLayout`, so `npm run desklayout`
 * drives every operation in node.
 */

import { SETTINGS_SECTIONS, SECTION_BY_ID, sectionSearchText, resolveSection } from './settingsMap.ts';
import { PINNABLE } from './deskPins.ts';

/**
 * The three layouts that shipped before the tabs were the owner's to make
 * (Desk v2, 2026-10). Only `deskTabs.ts` reads them now: a desk that had
 * rearranged one keeps it as a tab of its own, under its old name.
 */
export type LayoutName = 'build' | 'gig' | 'loadin';
export const LAYOUT_NAMES: LayoutName[] = ['build', 'gig', 'loadin'];
export const LAYOUT_LABEL: Record<LayoutName, string> = { build: 'Build', gig: 'Gig', loadin: 'Load-in' };

/**
 * Where a docked panel can sit. `left` and `right` are the columns either side
 * of the plate; `deck` is the row of panels under it.
 */
export type Slot = 'left' | 'right' | 'deck';
export const SLOTS: Slot[] = ['left', 'right', 'deck'];

export interface FloatingPanel { id: string; x: number; y: number; w: number; h: number }

/**
 * What the plate is doing while this layout is up.
 *
 * `live` is the show: the sequencer, a song's show and a new song's look all
 * get to change the settings. `preview` is building: they hold off, so a look
 * is not rewritten under the hand building it. That hold is what the Design
 * desk was for (`suspended: designing` in App), and Preview is where it lives
 * now. With a wall up, Preview also builds on a copy of the plate, a second
 * engine in the desk's preview, while the wall keeps its look until Send to
 * wall (PLAN.md 8b; `drafting` in App).
 */
export type PlateMode = 'live' | 'preview';

export interface DeskLayout {
  left: string[];
  right: string[];
  deck: string[];
  floating: FloatingPanel[];
  /** Panels folded to their header, wherever they are. */
  collapsed: string[];
  /** The deck down to a strip of chips, so the plate takes its height. */
  deckCollapsed: boolean;
  plateMode: PlateMode;
}

// ── The panels ───────────────────────────────────────────────────────

/**
 * How a panel's body is drawn.
 *
 *  - `own`: one of the desk's own panels (the cue list, the rides, the bottles).
 *  - `knobs`: a settings section drawn as its controls: a knob for each, or a
 *    slider for the ones learned to a fader. The rest of the section (its
 *    switches and pickers) is one click away in the sheet.
 *  - `section`: the settings section itself, as the sheet draws it. For the
 *    sections whose point is not a number: the corner pin, the controller's
 *    map, the input picker, the patch bay.
 *  - `mixer`: the Mixer, which has its own panel component.
 */
export type PanelKind = 'own' | 'knobs' | 'section' | 'mixer';

export interface PanelSpec {
  id: string;
  name: string;
  /** The panel browser's group: one of `SETTINGS_CATEGORIES`, the desk's own panels included. */
  category: string;
  kind: PanelKind;
  /** Its width in the deck. Four knobs fit 266. */
  deckWidth: number;
  /**
   * The width it asks for in a side column, for the panels that were whole
   * screens (the song shows, the sequences, the music player). `Desk` sizes
   * each column once for a window width from the widest ask on a default tab
   * (PLAN 55-36), so every tab shares one column width and panels fit it.
   */
  columnWidth?: number;
  /** Aliases and search terms for panels not backed by a Settings section (`⌘K` and `⌘P`). */
  terms?: string;
}

/**
 * The desk's own panels: the halves of the two old desks that were not a
 * settings section. Their ids are not section ids, so they cannot collide.
 */
const OWN: PanelSpec[] = [
  { id: 'cues',    name: 'Cues',    category: 'play',  kind: 'own', deckWidth: 304, terms: 'set list setlist go fade cue back saved looks' },
  { id: 'rides',   name: 'Rides',   category: 'play',  kind: 'own', deckWidth: 312, terms: 'faders sliders perform strip choose mixer drain' },
  { id: 'recipe',  name: 'Recipe',  category: 'play',  kind: 'own', deckWidth: 352, terms: 'knobs controls design bench randomise' },
  // The song as a timeline, its show's cues and the nudge (PLAN 28h): the deck's widest, because a lane of sections is read across.
  { id: 'score',   name: 'Score',   category: 'play',  kind: 'own', deckWidth: 400, terms: 'song timeline sections nudge cues' },
  { id: 'bottles', name: 'Bottles', category: 'pour', kind: 'own', deckWidth: 312, terms: 'liquids pour drop viscosity' },
  { id: 'dyes',    name: 'Dyes',    category: 'pour', kind: 'own', deckWidth: 360, terms: 'palette colour color swatches image video pour' },
  { id: 'tools',   name: 'Tools',   category: 'pour', kind: 'own', deckWidth: 340, terms: 'dropper spray splatter pour streak blow press finger magnet spin tip slosh amount' },
  // Side-by-side QR code and full "Phone · iPad / not linked" header need 400 px.
  { id: 'phone',   name: 'Phone · iPad', category: 'stage', kind: 'own', deckWidth: 400, terms: 'ipad remote qr pair link mobile controller' },
  /*
    The Mac app's stream to YouTube, Twitch and the rest (PLAN 37x-4d). In
    Play because it is run during the show, beside the cues, not set up once
    with the room. Listed only where it can stream (`PanelBrowser`, lib/liveShow's
    `liveAvailable`); on the website a tab that has it says so in its body.
  */
  { id: 'live',    name: 'Live Show', category: 'play', kind: 'own', deckWidth: 340, columnWidth: 340, terms: 'stream youtube twitch rtmps broadcast live' },
  /*
    "Ready for the show" (PLAN 54r-6): 14k's pre-show panel with R4-card, the
    load-in card, folded in. One list of what a show needs before the doors
    (sound, projector, wall, awake, offline copy, MIDI, plate), each with what
    to do when it is wrong, and under it the wall's Live | Test pattern switch
    and Identify. In Stage because it is read at load-in with the room's own
    panels (Wall, Sound, Phone), not during the set.
  */
  { id: 'ready',   name: 'Ready', category: 'stage', kind: 'own', deckWidth: 340, columnWidth: 340, terms: 'ready show check pre-show preshow load-in loadin doors checklist test pattern identify' },
  /*
    The three that were screens of their own, behind the Sequence and Sound
    chips, before every tab was a set of panels (2026-10-27): a tab can only
    be built from panels, so a screen that was not one could not be put on a
    tab, and taking its chip away would have lost it. Each is the screen's own
    component drawn in a panel (`Sheet embed`), so nothing in it was rewritten.
  */
  { id: 'songs',     name: 'Songs',         category: 'play', kind: 'own', deckWidth: 400, columnWidth: 420, terms: 'song tracks music setlist shows listen' },
  { id: 'sequences', name: 'Sequences',     category: 'play', kind: 'own', deckWidth: 400, columnWidth: 360, terms: 'sequencer sequence cues stages show timeline' },
  { id: 'addons',     name: 'Add-ons',       category: 'play', kind: 'own', deckWidth: 340, columnWidth: 340, terms: 'add-on addon add-ons addons script plugin dials' },
  { id: 'cartridges', name: 'Cartridges',    category: 'play', kind: 'own', deckWidth: 360, columnWidth: 360, terms: 'cartridge cartridges visual shader glsl milkdrop homebrew lamp controls' },
];

/**
 * Sections drawn whole rather than as knobs: there is nothing, or nearly
 * nothing, in them that is a number, or the numbers are not the point.
 */
const WHOLE = new Set(['audio-input', 'room', 'film', 'patches', 'midi', 'liquids', 'projectors', 'mapping', 'mark', 'simulation']);

/** Wider in the deck: the patch bay's rows, the Wall's corner pin and the closeup's thirteen dials seven to a row (PLAN 35c-6b, 55-13) need the room. */
const WIDE: Record<string, number> = { macro: 400, patches: 340, projectors: 340, mapping: 312, midi: 312, 'audio-input': 340, simulation: 304, mixer: 312 };

const FROM_SECTIONS: PanelSpec[] = SETTINGS_SECTIONS.map(s => {
  const kind: PanelKind = s.id === 'mixer' ? 'mixer' : WHOLE.has(s.id) || !PINNABLE.some(p => p.section === s.id) ? 'section' : 'knobs';
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    kind,
    // Knobs panels hold four columns; 352 px gives each cell ~78 px so knob names wrap at word breaks instead of breaking mid-word (PLAN 55-13).
    deckWidth: WIDE[s.id] ?? (kind === 'knobs' ? 352 : 266),
    // Sound holds the player and the drone since PLAN 35c-7: the column they had as Music & Drone.
    ...(s.id === 'audio-input' && { columnWidth: 340 }),
  };
});

export const PANELS: PanelSpec[] = [...OWN, ...FROM_SECTIONS];
export const PANEL_BY_ID = new Map(PANELS.map(p => [p.id, p]));

/**
 * The Stage sections are the room and the machine, not the look. They used
 * to be panels only in Load-in, and in the Stage sheet (⌘,) everywhere else.
 * With the tabs the owner's to make, a Stage panel goes on any tab it is put
 * on: Setup ships with them, and the Stage sheet is still there for the rest.
 */
export const isStagePanel = (id: string): boolean => PANEL_BY_ID.get(id)?.category === 'stage';

// ── The layouts that shipped before the tabs ─────────────────────────

/** A layout with nothing out: a new tab's, before panels are put on it. */
export const emptyLayout = (plateMode: PlateMode = 'live'): DeskLayout => ({ ...empty(), plateMode });

const empty = (): Omit<DeskLayout, 'plateMode'> => ({ left: [], right: [], deck: [], floating: [], collapsed: [], deckCollapsed: false });

/*
  Build is the old Design desk's job: the materials on the right, the look's
  controls in the deck. The recipe leads the deck because it is the strip the
  owner chose (the controls a look is built from, `DEFAULT_RECIPE`), then the
  four sections the design puts there, then the patch bay.

  It ships on Preview, not Live as the design drew it: Build is where today's
  Design desk is, and that desk holds the sequencer and the song shows off so
  a look is not rewritten while it is being made. Live is one click away on
  the plate bar, and stays chosen for Build once picked.

  Sound sits where Sound Mappings did, which is in it now (`MERGED_SECTIONS`):
  Sound Drive at its top, the knob this deck had, with the rest of the sound
  under it rather than one click away.

  Gig is the old Perform desk: the set on the left, the rides on the right,
  the dyes, tools and patches under the plate. Load-in is new: the controller
  and the sound on the left, the wall and its mapping on the right, the
  machine and the phone link in the deck.

  Kept, as they were, for the desks that had changed one: `deskTabs.ts` turns
  such a layout into a tab of its own. The tabs that ship now are there.
*/
export const SHIPPED: Record<LayoutName, DeskLayout> = {
  build: { ...empty(), right: ['bottles', 'dyes', 'tools'], deck: ['recipe', 'physics', 'squish', 'camera', 'audio-input', 'macro', 'patches'], plateMode: 'preview' },
  gig: { ...empty(), left: ['cues'], right: ['rides'], deck: ['dyes', 'tools', 'patches'], plateMode: 'live' },
  loadin: { ...empty(), left: ['midi', 'audio-input'], right: ['projectors', 'mapping'], deck: ['simulation', 'phone'], plateMode: 'live' },
};

export const shippedLayout = (name: LayoutName): DeskLayout => structuredClone(SHIPPED[name]);

// ── Asking where a panel is ──────────────────────────────────────────

export type Where = Slot | 'float' | null;

export function whereIs(l: DeskLayout, id: string): Where {
  for (const s of SLOTS) if (l[s].includes(id)) return s;
  return l.floating.some(f => f.id === id) ? 'float' : null;
}

/** Every panel that is out, docked or floating, in reading order. */
export const openPanels = (l: DeskLayout): string[] => [...l.left, ...l.right, ...l.deck, ...l.floating.map(f => f.id)];

/*
  One control, one place on a tab.

  The owner (2026-10-29): "why are there repeated controls in the rides and
  the recipe groups?" On the Perform tab that ships, Speed, Turbulence, Soap
  Bursts, Beat Press and Evolve Speed were each drawn twice, once on the
  Rides and once on the Recipe, Zoom three times (the Macro panel too), and
  Swirl twice (the Recipe and Fluid Physics). Each strip was right on the
  desk it was made for: the Rides were Gig's and the Recipe Build's, and the
  two never met until a tab could hold both. The Recipe already left Random
  evolve and All settings to the Rides for the same reason (`RecipeBody`);
  this is that rule carried to every control.

  Which copy stays, in order:
    1. The Rides keep all of theirs. They are the strip chosen for the hand
       mid-set, faders in every case, and the one a controller's faders are
       learned to; a ride that went because a panel opened somewhere else
       would be a fader on the controller moving nothing anyone can see.
    2. The Recipe keeps the rest of its own. It is chosen too, control by
       control, and a control picked onto it with Choose has to appear there:
       giving it up to a section panel would answer a pick with a gap.
    3. A section's knobs panel (Fluid Physics, Macro) draws what neither
       strip has. It is the whole section, so it is the one that can lose a
       knob and still say plainly what it is.
  Nothing is taken off a strip: the stored lists are untouched, and closing
  the panel that holds a control brings it back to the one that gave it up.
  A folded panel still counts as out, as the Recipe's Random evolve already
  did, so folding one never makes another reflow under the hand; the line
  under the panel that gave a control up says which panel to open.

  It returns each of `keys` that panel `id` leaves out, with the panel that
  draws it instead.
*/
export function drawnElsewhere(
  l: DeskLayout,
  id: string,
  keys: readonly string[],
  rideKeys: readonly string[],
  recipeKeys: readonly string[],
): Map<string, string> {
  const held = new Map<string, string>();
  if (id === 'rides') return held;
  const out = new Set(openPanels(l));
  const rides = out.has('rides') ? new Set(rideKeys) : new Set<string>();
  const recipe = id !== 'recipe' && out.has('recipe') ? new Set(recipeKeys) : new Set<string>();
  for (const k of keys) {
    if (rides.has(k)) held.set(k, 'rides');
    else if (recipe.has(k)) held.set(k, 'recipe');
  }
  return held;
}

// ── Changing one ─────────────────────────────────────────────────────

/** Take a panel out of wherever it is. Its collapsed state goes with it. */
function lift(l: DeskLayout, id: string): DeskLayout {
  return {
    ...l,
    left: l.left.filter(x => x !== id),
    right: l.right.filter(x => x !== id),
    deck: l.deck.filter(x => x !== id),
    floating: l.floating.filter(f => f.id !== id),
  };
}

/** Dock a panel in a slot, at an index (the end by default). Moves it if it was elsewhere. */
export function dockPanel(l: DeskLayout, id: string, slot: Slot, index?: number): DeskLayout {
  if (!PANEL_BY_ID.has(id)) return l;
  const out = lift(l, id);
  const list = [...out[slot]];
  const at = index === undefined ? list.length : Math.max(0, Math.min(list.length, index));
  list.splice(at, 0, id);
  return { ...out, [slot]: list };
}

/** The size a panel floats at when nothing says otherwise. */
export const FLOAT_SIZE = { w: 312, h: 360 };

/** Float a panel at a rectangle. Moves it out of its slot if it was docked. */
export function floatPanel(l: DeskLayout, id: string, rect?: Partial<Omit<FloatingPanel, 'id'>>): DeskLayout {
  if (!PANEL_BY_ID.has(id)) return l;
  const was = l.floating.find(f => f.id === id);
  const out = lift(l, id);
  const f: FloatingPanel = {
    id,
    x: rect?.x ?? was?.x ?? 120,
    y: rect?.y ?? was?.y ?? 120,
    w: rect?.w ?? was?.w ?? FLOAT_SIZE.w,
    h: rect?.h ?? was?.h ?? FLOAT_SIZE.h,
  };
  return { ...out, floating: [...out.floating, f] };
}

/** Move or resize a floating panel without changing its stacking. */
export function placeFloating(l: DeskLayout, id: string, rect: Partial<Omit<FloatingPanel, 'id'>>): DeskLayout {
  return { ...l, floating: l.floating.map(f => (f.id === id ? { ...f, ...rect } : f)) };
}

/** Bring a floating panel to the front: the last one is drawn on top. */
export function raiseFloating(l: DeskLayout, id: string): DeskLayout {
  const f = l.floating.find(x => x.id === id);
  if (!f || l.floating[l.floating.length - 1] === f) return l;
  return { ...l, floating: [...l.floating.filter(x => x !== f), f] };
}

export function closePanel(l: DeskLayout, id: string): DeskLayout {
  const out = lift(l, id);
  return { ...out, collapsed: out.collapsed.filter(x => x !== id) };
}

export interface ClosedPanelSpot {
  id: string;
  where: Slot | 'float';
  index: number;
  collapsed: boolean;
  float?: FloatingPanel;
}

/** Remember where a panel sat before closing so Undo puts it back in the same place. */
export function snapshotPanelSpot(l: DeskLayout, id: string): ClosedPanelSpot {
  const collapsed = l.collapsed.includes(id);
  const f = l.floating.find(p => p.id === id);
  if (f) return { id, where: 'float', index: 0, collapsed, float: { ...f } };
  for (const s of SLOTS) {
    const idx = l[s].indexOf(id);
    if (idx >= 0) return { id, where: s, index: idx, collapsed };
  }
  return { id, where: 'deck', index: l.deck.length, collapsed };
}

/** Put a closed panel back where `snapshotPanelSpot` saw it unless it was already reopened. */
export function restoreClosedPanel(l: DeskLayout, spot: ClosedPanelSpot): DeskLayout {
  if (whereIs(l, spot.id)) return l;
  const collapsed = spot.collapsed && !l.collapsed.includes(spot.id)
    ? [...l.collapsed, spot.id]
    : l.collapsed;
  if (spot.where === 'float') {
    const f = spot.float ? { ...spot.float } : { id: spot.id, x: 0.35, y: 0.25, w: 320, h: 360 };
    return { ...l, floating: [...l.floating, f], collapsed };
  }
  const slot = spot.where;
  const next = [...l[slot]];
  next.splice(Math.min(spot.index, next.length), 0, spot.id);
  return { ...l, [slot]: next, collapsed };
}

/** Open a panel that is not out, where it goes by default; a panel already out is left where it is. */
export function openPanel(l: DeskLayout, id: string, where: Slot | 'float' = 'deck'): DeskLayout {
  if (whereIs(l, id)) return l;
  return where === 'float' ? floatPanel(l, id) : dockPanel(l, id, where);
}

export function toggleCollapsed(l: DeskLayout, id: string): DeskLayout {
  const on = l.collapsed.includes(id);
  return { ...l, collapsed: on ? l.collapsed.filter(x => x !== id) : [...l.collapsed, id] };
}

export function collapseAll(l: DeskLayout, on: boolean): DeskLayout {
  return { ...l, collapsed: on ? openPanels(l) : [] };
}

// ── Keeping it ───────────────────────────────────────────────────────


/** The same panels in the same places, which is all "unchanged" means. */
export function sameLayout(a: DeskLayout, b: DeskLayout): boolean {
  const list = (x: string[]) => x.join('|');
  const fl = (x: FloatingPanel[]) => x.map(f => `${f.id}@${Math.round(f.x)},${Math.round(f.y)},${Math.round(f.w)},${Math.round(f.h)}`).join('|');
  return list(a.left) === list(b.left) && list(a.right) === list(b.right) && list(a.deck) === list(b.deck)
    && fl(a.floating) === fl(b.floating) && [...a.collapsed].sort().join('|') === [...b.collapsed].sort().join('|')
    && a.deckCollapsed === b.deckCollapsed && a.plateMode === b.plateMode;
}

/**
 * A stored layout, made safe to lay out.
 *
 * Read from storage, so it may come from an older build or a hand edit: a
 * panel id this build does not have is dropped, a panel in two places keeps
 * the first, a floating rectangle is clamped to something that can be
 * grabbed, and anything that is not a layout at all is `base`, the layout the
 * tab ships with. A panel whose section was folded into another (Sound
 * Mappings, Heat Slide) is the panel it was folded into, in its place, unless
 * that one is out already.
 */
export function sanitizeLayout(raw: unknown, base: DeskLayout): DeskLayout {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return structuredClone(base);
  const r = raw as Partial<Record<keyof DeskLayout, unknown>>;
  const seen = new Set<string>();
  // One pass, so a panel twice in the same list keeps its first place too.
  const ids = (v: unknown): string[] => {
    const out: string[] = [];
    for (const was of Array.isArray(v) ? v : []) {
      const id = typeof was === 'string' ? resolveSection(was) : was;
      if (typeof id !== 'string' || !PANEL_BY_ID.has(id) || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  };
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
  const left = ids(r.left), right = ids(r.right), deck = ids(r.deck);
  const floating: FloatingPanel[] = [];
  for (const f of Array.isArray(r.floating) ? r.floating : []) {
    if (!f || typeof f !== 'object' || typeof f.id !== 'string') continue;
    const id = resolveSection(f.id);
    if (!PANEL_BY_ID.has(id) || seen.has(id)) continue;
    seen.add(id);
    floating.push({ id, x: num(f.x, 0, 4000, 120), y: num(f.y, 0, 3000, 120), w: num(f.w, 220, 1200, FLOAT_SIZE.w), h: num(f.h, 120, 1200, FLOAT_SIZE.h) });
  }
  const collapsed = [...new Set((Array.isArray(r.collapsed) ? r.collapsed : [])
    .filter((id): id is string => typeof id === 'string').map(resolveSection).filter(id => seen.has(id)))];
  return {
    left, right, deck, floating, collapsed,
    deckCollapsed: r.deckCollapsed === true,
    plateMode: r.plateMode === 'live' || r.plateMode === 'preview' ? r.plateMode : base.plateMode,
  };
}

/** Where the old layouts were kept: one key each, written only once changed. */
export const OLD_LAYOUT_KEY = (name: LayoutName) => `chromaglass-desk-layout:${name}`;

/** For the browser: is this section one of the settings sections? (The desk's own panels are not.) */
export const isSectionPanel = (id: string): boolean => SECTION_BY_ID.has(id);

/** Everything a search (`⌘K`, `⌘P`) can match for any panel in `PANELS`. */
export function panelSearchText(p: PanelSpec): string {
  const sec = SECTION_BY_ID.get(p.id);
  const base = sec ? sectionSearchText(sec) : `${p.name} ${p.terms ?? ''} ${p.category}`;
  return `${base} ${p.name} ${p.terms ?? ''}`.toLowerCase();
}
