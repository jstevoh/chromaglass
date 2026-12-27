/**
 * A set list: the looks a show runs through, in order, on the Perform desk.
 *
 * The desk's cue list used to be every look there is, always in the same
 * order. A set is the operator's own: each item is a built-in look, a look
 * they saved, or a stage sequence, and each can carry what it needs on the
 * night — how long its fade is, which song brings it up, and the performance
 * controls it starts on.
 *
 * The file, `*.chromaglass-setlist.json`:
 *
 *   {
 *     "format": "chromaglass-setlist",
 *     "version": 1,
 *     "name": "Friday at the Fillmore",
 *     "items": [
 *       { "look": "classic", "fade": 4 },
 *       { "look": "microscopic-chaos", "song": { "title": "Dark Star", "artist": "Grateful Dead" },
 *         "controls": { "globalSpeed": 0.03, "beatSqueeze": 0.6 },
 *         "rides": ["dimmer", "globalSpeed", "beatSqueeze", "turbulenceScale"] },
 *       { "saved": "user-my-wash-1726000000000", "name": "My wash" },
 *       { "sequence": "seq-sunrise" }
 *     ],
 *     "presets": [ ...the saved looks it uses, as chromaglass-preset objects... ],
 *     "sequences": [ ...the stage sequences it uses... ]
 *   }
 *
 * Each item is one of `look` (a built-in look's id), `saved` (a saved look's
 * id, carried in `presets` so the file travels), or `sequence` (a stage
 * sequence's id, carried in `sequences`). Everything else is optional:
 *
 * - `name`: what the row says (the look's own name by default).
 * - `fade`: seconds to hand over in, 0 for a cut (the desk's Fade by default).
 * - `song`: `{ title, artist, isrc? }`. When that song is identified (and song
 *   detection is on), the item goes live on its own.
 * - `controls`: performance-control values the item starts on, on top of the
 *   look's own: any numeric setting of a look's, by its key (`globalSpeed`,
 *   `turbulenceScale`, `beatSqueeze`, `plateRock`), held to its range. Not the
 *   room's (`dimmer`, the projector, the sound): those are left alone, and said.
 * - `rides`: which controls the desk's strip shows while the item is live.
 *
 * A bare array of items is read too, and a single look, preset file or
 * sequence file becomes one item, so a file written by hand needs no wrapper.
 * Anything unreadable is said, not half-loaded.
 */

import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import type { SongRef } from './songRef';
import { parseSongRef } from './songRef';
import type { UserPreset } from './userPresets';
import { PRESET_FORMAT, SEQUENCE_FORMAT, readCarriedPresets, readPreset, readSequence } from './userPresets';
import type { ShowSequence } from './sequencer';
import { isRoomKey } from './lookFade';
import { sanitizePatch } from './sanitizeSettings.ts';
import { NAME_MOST, Warnings, idIn, listIn, openFile, prose, readMade, said, words, type Made } from './strangerFile.ts';
import { SET_ITEM_ADDONS_MAX, cleanSetItemAddons } from './addonMidi.ts';

export const SETLIST_FORMAT = 'chromaglass-setlist';
export const SETLIST_VERSION = 1;
export const SETLIST_FILE_EXT = '.chromaglass-setlist.json';
export const SETLIST_KEY = 'chromaglass-setlist';

export type SetItemKind = 'look' | 'saved' | 'sequence';

export interface SetItem {
  /** This item's own id: the same look can be in a set twice. */
  id: string;
  kind: SetItemKind;
  /** The look's, saved look's or sequence's id. */
  ref: string;
  name?: string;
  /** Seconds, 0 a cut; absent, the desk's Fade. */
  fade?: number;
  song?: SongRef;
  controls?: Partial<Record<keyof VisualizerSettings, number>>;
  rides?: (keyof VisualizerSettings)[];
  /** Made ids of up to four add-ons this item turns on when it goes up and off when the next item does. */
  addons?: string[];
}

export interface SetList {
  name: string;
  items: SetItem[];
  /** Emptied on purpose ("New empty set"), so it opens empty rather than as the starter set. */
  emptied?: boolean;
  /** Optional maker block (docs/link.md, PLAN 61e-2 / 61b-3); kept apart from the file format `version`. */
  made?: Made;
}

/**
 * What a set list file may say about the room it is played in (PLAN 37x-12e).
 *
 * A look's settings travel with the look; the room's do not (`RIG_KEYS` in
 * lookFade.ts), and that is right for a dimmer or a projector's trim, which
 * belong to the venue. Logo keep is the room's too, but it is also part of how
 * one show is played: the owner's first client show wanted its logo held on a
 * press until the next Go swept it, for every set of that show, and nothing in
 * the show's files could say so. The owner would have had to remember a switch
 * in Settings at the venue. So the file may carry a block of its own, beside
 * the items, with the room's switches a show can ask for, and the app puts
 * what it finds there in the room when the file is imported.
 *
 * It is a short list on purpose, and switches only: a file that could set the
 * dimmer or the grid would be a file that could spoil a rig it knows nothing
 * of. A new key is added here when a show needs one, with its reason.
 */
export interface SetListShow { logoRevealKeep?: boolean }
const SHOW_SWITCHES = ['logoRevealKeep'] as const;

export interface SetListFile {
  list: SetList;
  presets: UserPreset[];
  sequences: ShowSequence[];
  warnings: string[];
  /** What the file says of the room, only when it says something (see `SetListShow`); a file without the block leaves the room alone. */
  show?: SetListShow;
}

let counter = 0;
export const setItemId = (): string => `set-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export const emptySet = (): SetList => ({ name: 'My set', items: [] });

/**
 * What a first visit starts with: every look, in order, as items of a set
 * that can be trimmed. The items take the looks' own ids, so a set built
 * from this one still names its rows the way the desk always has.
 */
export const starterSet = (lookIds: string[]): SetList => ({
  name: 'All presets',
  items: lookIds.map((ref) => ({ id: ref, kind: 'look' as const, ref })),
});

/** The sets kept by name, as the set menu's Save and Open see them. */
export const SAVED_SETS_KEY = 'chromaglass-sets';

export function loadSavedSets(): SetList[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_SETS_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is SetList => isObj(x) && typeof x.name === 'string' && Array.isArray(x.items)) : [];
  } catch { return []; }
}

export function storeSavedSets(sets: SetList[]): void {
  try { localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(sets)); } catch { /* private window: this session only */ }
}

/** `set` kept under its name, replacing a set of the same name. */
export function withSavedSet(sets: SetList[], set: SetList): SetList[] {
  const kept: SetList = { name: set.name, items: set.items.map((i) => ({ ...i })), ...(set.made ? { made: set.made } : {}) };
  const at = sets.findIndex((x) => x.name === set.name);
  return at < 0 ? [...sets, kept] : sets.map((x, i) => (i === at ? kept : x));
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | undefined => words(v, NAME_MOST);
const refIn = (v: unknown): string | undefined => (typeof v === 'string' ? idIn(v.trim()) : undefined);
/** A number, or one written as text, as a file made by hand has it. `Number` alone makes 0 of nothing and 1 of yes, and throws on some blocks. */
const numberIn = (v: unknown): number => (typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN);

/** A setting there is. `known` is the caller's own answer, and the defaults' own keys the last: `in` says yes to `constructor`. */
const isSetting = (k: string, known: (key: string) => boolean): boolean => Object.hasOwn(DEFAULT_SETTINGS, k) && known(k);

/**
 * One item from what a file says, or null with the reason added to `warnings`.
 * `known` says whether a settings key exists, so a misspelt control is named.
 */
export function readItem(raw: unknown, warnings: Warnings, known: (key: string) => boolean, where = 'an item'): SetItem | null {
  if (!isObj(raw)) { warnings.add(`${where} is not an object`); return null; }
  let kind: SetItemKind | null = null, ref: string | undefined;
  if ((ref = refIn(raw.look))) kind = 'look';
  else if ((ref = refIn(raw.saved))) kind = 'saved';
  else if ((ref = refIn(raw.sequence))) kind = 'sequence';
  else if (refIn(raw.ref) && ['look', 'saved', 'sequence'].includes(raw.kind as string)) {
    kind = raw.kind as SetItemKind; ref = refIn(raw.ref);
  }
  if (!kind || !ref) { warnings.add(`${where} names no look, saved look or sequence`); return null; }
  const item: SetItem = { id: refIn(raw.id) ?? setItemId(), kind, ref };
  const name = str(raw.name); if (name) item.name = name;
  if (raw.fade !== undefined) {
    const f = numberIn(raw.fade);
    if (Number.isFinite(f) && f >= 0) item.fade = Math.min(60, f);
    else warnings.add(`${where}: fade ${typeof raw.fade === 'string' ? JSON.stringify(said(raw.fade)) : said(raw.fade)} is not a number of seconds, so the desk's fade is used`);
  }
  if (raw.song !== undefined) {
    const song = parseSongRef(raw.song);
    if (song) item.song = song; else warnings.add(`${where}: the song needs a title and an artist`);
  }
  if (raw.controls !== undefined) {
    if (!isObj(raw.controls)) warnings.add(`${where}: controls is not an object of settings`);
    else {
      const controls: Partial<Record<keyof VisualizerSettings, number>> = {};
      for (const [k, v] of Object.entries(raw.controls)) {
        if (isRoomKey(k)) { warnings.add(`${where}: ${k} belongs to the room, not a look, and is left alone`); continue; }
        if (!isSetting(k, known)) { warnings.add(`${where}: there is no control called ${said(k)}`); continue; }
        // Held to its range by the one table that has them all. A setting that is a switch or a word comes back as no number.
        const n = sanitizePatch({ [k]: numberIn(v) })[k as keyof VisualizerSettings];
        if (typeof n !== 'number') { warnings.add(`${where}: ${k} is not a number`); continue; }
        controls[k as keyof VisualizerSettings] = n;
      }
      if (Object.keys(controls).length) item.controls = controls;
    }
  }
  if (raw.rides !== undefined) {
    if (!Array.isArray(raw.rides)) warnings.add(`${where}: rides is not a list of controls`);
    else {
      const rides = listIn(raw.rides, 'rides').filter((k): k is string => typeof k === 'string' && isSetting(k, known));
      if (rides.length < raw.rides.length) warnings.add(`${where}: ${raw.rides.length - rides.length} of its rides are not controls`);
      if (rides.length) item.rides = rides as (keyof VisualizerSettings)[];
    }
  }
  if (raw.addons !== undefined) {
    if (!Array.isArray(raw.addons)) warnings.add(`${where}: addons is not a list of add-on ids`);
    else {
      const { addons, dropped, over } = cleanSetItemAddons(raw.addons);
      if (dropped > 0) warnings.add(`${where}: ${dropped} of its addons ${dropped === 1 ? 'is' : 'are'} not an add-on id, and ${dropped === 1 ? 'is' : 'are'} left out`);
      if (over > 0) warnings.add(`${where}: a set item keeps at most ${SET_ITEM_ADDONS_MAX} addons, so ${over} ${over === 1 ? 'was' : 'were'} left out`);
      if (addons.length) item.addons = addons;
    }
  }
  return item;
}

/**
 * Read a set list file, or anything that can be made one item: a preset file
 * (a saved look), a sequence file, a bare item or a bare array of them.
 * Throws with a reason when nothing in it can be used.
 */
export function readSetListFile(text: string, known: (key: string) => boolean): SetListFile {
  const raw = openFile(text, () => 'This is not a JSON file.');
  const warnings = new Warnings();
  const presets: UserPreset[] = [];
  const sequences: ShowSequence[] = [];
  let name = 'Imported set';
  let rawItems: unknown[] = [];
  let rawShow: unknown;
  let made: Made | undefined;

  /*
    The saved looks a file carries, then the sequences, through the readers
    their own files go through: until PLAN 61b-1 a set list took both as they
    were written, so a look with every setting at 1e308 went on the shelf. The
    items after them follow any id that had to be a new one.
  */
  const takeLooks = (from: unknown): Map<string, string> => {
    const { presets: read, renamed } = readCarriedPresets(from, () => warnings.add('a saved look in the file has no settings, and is left out'));
    presets.push(...read);
    return renamed;
  };
  const takeSequences = (from: unknown, looks: ReadonlyMap<string, string>): Map<string, string> => {
    const renamed = new Map<string, string>();
    const list = listIn(from, 'sequences');
    list.forEach((q, i) => {
      const seq = readSequence(q, looks, warnings, list.length > 1 ? `sequence ${i + 1}` : undefined);
      if (!seq) { warnings.add('a sequence in the file has no stages, and is left out'); return; }
      const was = (q as { id?: unknown }).id;
      if (typeof was === 'string' && was !== seq.id) renamed.set(was, seq.id);
      sequences.push(seq);
    });
    return renamed;
  };
  let looksNow = new Map<string, string>(), sequencesNow = new Map<string, string>();

  if (Array.isArray(raw)) rawItems = listIn(raw, 'items');
  else if (isObj(raw) && raw.format === PRESET_FORMAT) {
    // A saved look on its own: one item, carrying it.
    if (!str(raw.id) || !isObj(raw.settings)) throw new Error('This preset file has no id or settings.');
    const look = readPreset(raw);
    presets.push(look);
    rawItems = [{ saved: look.id, name: raw.name }];
    name = str(raw.name) ?? name;
  } else if (isObj(raw) && raw.format === SEQUENCE_FORMAT) {
    const seq = raw.sequence;
    if (!isObj(seq) || !str(seq.id) || !Array.isArray(seq.stages)) throw new Error('This sequence file has no sequence in it.');
    takeSequences([seq], takeLooks(raw.presets));
    rawItems = [{ sequence: sequences[0].id, name: seq.name }];
    name = str(seq.name) ?? name;
  } else if (isObj(raw) && (raw.format === SETLIST_FORMAT || Array.isArray(raw.items))) {
    if (raw.format === SETLIST_FORMAT && numberIn(raw.version) > SETLIST_VERSION) {
      warnings.add(`written by a newer version (${said(raw.version)}); what this one knows is read`);
    }
    rawShow = raw.show;
    made = readMade(raw.made);
    name = str(raw.name) ?? name;
    rawItems = listIn(raw.items, 'items');
    looksNow = takeLooks(raw.presets);
    sequencesNow = takeSequences(raw.sequences, looksNow);
  } else if (isObj(raw) && (raw.look || raw.saved || raw.sequence)) {
    rawItems = [raw];
  } else {
    throw new Error('This is not a set list, a saved look or a sequence.');
  }

  const items: SetItem[] = [];
  rawItems.forEach((r, i) => {
    const item = readItem(r, warnings, known, `item ${i + 1}`);
    if (!item) return;
    const now = item.kind === 'saved' ? looksNow.get(item.ref) : item.kind === 'sequence' ? sequencesNow.get(item.ref) : undefined;
    items.push(now ? { ...item, ref: now } : item);
  });
  if (!items.length) throw new Error(warnings.lines[0] ? `Nothing in it could be used: ${warnings.lines[0]}.` : 'There are no items in it.');
  // Read after the items, so a set with nothing usable still names an item as its reason, not the room.
  const show = readShow(rawShow, warnings);
  return { list: { name, items, ...(made ? { made } : {}) }, presets, sequences, warnings: warnings.all(), ...(show ? { show } : {}) };
}

/** The file's show block, held to the switches a set list may carry for the room; each thing left out is named. */
function readShow(raw: unknown, warnings: Warnings): SetListShow | null {
  if (raw === undefined) return null;
  if (!isObj(raw)) { warnings.add('the show block is not a block of settings, and is left out'); return null; }
  const show: SetListShow = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = SHOW_SWITCHES.find((s) => s === k);
    if (!key) warnings.add(`the show block's "${said(k)}" is not a setting a set list carries for the room, and is left out`);
    else if (typeof v !== 'boolean') warnings.add(`the show block's "${said(k)}" is neither on nor off, and is left out`);
    else show[key] = v;
  }
  return Object.keys(show).length ? show : null;
}

/** The file for a set, carrying the saved looks and sequences it uses so it travels. */
export function writeSetListFile(list: SetList, presets: UserPreset[], sequences: ShowSequence[]): string {
  const usedPresets = presets.filter((p) => list.items.some((i) => i.kind === 'saved' && i.ref === p.id));
  const usedSequences = sequences.filter((q) => !q.builtIn && list.items.some((i) => i.kind === 'sequence' && i.ref === q.id));
  const items = list.items.map((i) => {
    const out: Record<string, unknown> = { [i.kind]: i.ref };
    if (i.name) out.name = i.name;
    if (i.fade !== undefined) out.fade = i.fade;
    if (i.song) out.song = i.song;
    if (i.controls && Object.keys(i.controls).length) out.controls = i.controls;
    if (i.rides && i.rides.length) out.rides = i.rides;
    if (i.addons && i.addons.length) out.addons = i.addons;
    return out;
  });
  const made = readMade(list.made);
  return JSON.stringify({
    format: SETLIST_FORMAT, version: SETLIST_VERSION, name: list.name, items,
    ...(made ? { made } : {}),
    ...(usedPresets.length ? { presets: usedPresets } : {}),
    ...(usedSequences.length ? { sequences: usedSequences } : {}),
  }, null, 2);
}

/**
 * The set the desk opens with: the one left there last time, or, on a first
 * visit, `first` (the starter set of every look). A stored set with nothing
 * in it and no mark of having been emptied on purpose is from before there
 * was a starter set, when an empty set meant "all looks": it gets the
 * starter too.
 */
export function loadSetList(first: () => SetList = emptySet): SetList {
  try {
    const raw = localStorage.getItem(SETLIST_KEY);
    if (!raw) return first();
    const parsed = JSON.parse(raw);
    if (isObj(parsed) && Array.isArray(parsed.items)) {
      const items = parsed.items.filter((i: unknown): i is SetItem =>
        isObj(i) && typeof i.id === 'string' && typeof i.ref === 'string' && ['look', 'saved', 'sequence'].includes(i.kind as string));
      if (items.length === 0 && parsed.emptied !== true) return first();
      const made = readMade(parsed.made);
      return { name: str(parsed.name) ?? 'My set', items, ...(parsed.emptied === true ? { emptied: true } : {}), ...(made ? { made } : {}) };
    }
  } catch { /* a broken store is a fresh start */ }
  return first();
}

export function saveSetList(list: SetList): void {
  try { localStorage.setItem(SETLIST_KEY, JSON.stringify(list)); } catch { /* private window: this session only */ }
}

/** Move an item by `by` places, held to the list. */
export function moveItem(list: SetList, id: string, by: number): SetList {
  const i = list.items.findIndex((x) => x.id === id);
  if (i < 0) return list;
  const j = Math.max(0, Math.min(list.items.length - 1, i + by));
  if (i === j) return list;
  const items = [...list.items];
  const [it] = items.splice(i, 1);
  items.splice(j, 0, it);
  return { ...list, items };
}
