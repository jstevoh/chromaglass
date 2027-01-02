/**
 * The whole show in one file (PLAN 54n-2): every saved look, the set and the
 * saved sets, the sequences, the song shows, the MIDI map, the room (the
 * projector's layout, the wall, the palette lock), the desk's tabs and pins, the
 * stream's destinations and the song memory, written out from one machine and
 * read back on another so the show opens there as it was left.
 *
 * ## Why it copies the stores' own strings, not their meaning
 *
 * The first show kit (13-native-1, #1114) asked each module for its value and
 * handed it back through each module's own save: the set list file, the MIDI
 * map, the output config, the liquids. It was missing every store nobody had
 * thought of on the day (the saved sets, the song shows, the action sets, the
 * desk's tabs and pins, the tool amounts, the music settings, the palette lock,
 * the stream's destinations), and a round trip through parse and save is not a
 * copy: a look saved under PRESET_VERSION 3 came back upgraded, a set item the
 * set-list reader did not know came back dropped with a warning. The owner's
 * ask for the 12-06 cut is narrower and stricter than "a file with the show in
 * it": export on the old Mac, import on the new one, and the app is the same.
 *
 * So this file copies localStorage's own strings for a fixed list of keys,
 * byte for byte, and restores them the same way: the key holds after the
 * import exactly what it held before the export. Each module goes on reading
 * its own key with its own loader after the reload that follows, which is the
 * one place every upgrade and every guard already lives. Nothing here parses a
 * look or a set, so nothing here can drift from the modules that do.
 *
 * ## Why a list, and why it is checked
 *
 * A key the list does not name is a store a new Mac silently does not get, and
 * the restore would look whole until the night it is needed. `npm run showkit`
 * reads every `chromaglass-…`, `chromaglass.…` and `chromaglass:…` string in `src/` and fails on
 * any that is neither in BACKUP_KEYS, in LEFT_OUT with its reason, nor one of
 * the file formats and channel names it knows are not stores; and it fails on a
 * key here that no other file uses, so a rename cannot leave the list stale.
 *
 * ## What it leaves out, and why (LEFT_OUT)
 *
 * What belongs to the machine or the person, not the show: the licence and the
 * sign-in (a key travels by signing in, never in a file someone might post),
 * the TV pairing secret, a camera's or a microphone's device id (a random id per
 * browser profile, meaningless on another Mac), the crash log, the hints. The
 * stream keys themselves are never in localStorage at all: they are in that
 * Mac's Keychain (desktop/keys.js), so a restored destination arrives with its
 * name and server and asks for its key again. The show key and the OSC choice
 * are the Mac app's own file (userData/show.json), not the page's, so the
 * phone pairs again on a new Mac; the bring-up card says so.
 *
 * ## The song memory
 *
 * IndexedDB's `chromaglass-music` (song maps, the tracks' evolution, recorded
 * performances, fingerprints) goes in whole and is merged back by its own keys:
 * a song the new Mac has already learnt and the file also has is the file's,
 * and one only the new Mac knows is kept. It is learnt per song over many
 * plays, so a restore from an older file must not erase what was learnt since.
 */
import { readSetListFile } from './setList';
import { downloadText } from './userPresets';
import { isCustomLiquid, liquidToSpec } from './liquidFile';
import type { LiquidType } from '../types';
import {
  readSongMemory, putSongMap, putTrackState, putPerformance, putFingerprint, type SongMemory
} from './musicDb';
import { NAME_MOST, fileText, openFile, words } from './strangerFile';

export const SHOW_KIT_FORMAT = 'chromaglass-show';
/** 2: the stores' own strings (54n-2). 1 (#1114) is still read, and merged. */
export const SHOW_KIT_VERSION = 2;
export const SHOW_KIT_EXT = '.chromaglass-show.json';
/**
 * The biggest whole-show backup opened, in letters. A shared file stops at
 * eight million, which would turn away a real show, because a backup carries
 * the map of every song the show has heard and nothing ever takes one out.
 *
 * The number comes from the file as `exportShowKit` writes it, a number to a
 * line: a four-minute song is about 186,000 letters that way, not the hundred
 * thousand it is with the spaces out. Eighty million, the first limit here,
 * was 430 such songs, a few months of long nights, and the backup made after
 * that would have saved without a word and then been refused on the day it was
 * needed. This is about 1,300, and still well under the half a gigabyte a
 * browser can hold as one text. Past it, `backUpShow` says so while the show
 * is still here to be asked about.
 */
const BACKUP_MOST = 250_000_000;

/** Each store the backup carries, with what it is in a sentence the summary can say. */
export const BACKUP_KEYS: readonly { key: string; what: string }[] = [
  { key: 'chromaglass-user-presets', what: 'saved looks' },
  { key: 'chromaglass-look-thumbs', what: 'the saved looks\' pictures' },
  { key: 'chromaglass-setlist', what: 'the set' },
  { key: 'chromaglass-sets', what: 'saved sets' },
  { key: 'chromaglass-sequences', what: 'sequences' },
  // The starred looks (14z-7, lib/favorites.ts): what Shuffle moves through is part of the show.
  { key: 'chromaglass-favorites', what: 'starred looks' },
  { key: 'chromaglass-song-shows', what: 'song shows' },
  { key: 'chromaglass-action-sets', what: 'action sets' },
  { key: 'chromaglass-follow-songs', what: 'Follow songs' },
  { key: 'chromaglass-custom-liquids', what: 'your liquids' },
  // Own Lens Types (31f-5): the same specs a .lenses.json carries (lensFile.ts saveCustomLenses).
  { key: 'chromaglass-custom-lenses', what: 'your lenses' },
  { key: 'chromaglass-tool-amounts', what: 'each tool\'s amount' },
  { key: 'chromaglass-music-settings', what: 'the music settings' },
  { key: 'chromaglass-midi-map', what: 'the MIDI map' },
  { key: 'chromaglass-midi-enabled', what: 'MIDI on' },
  { key: 'chromaglass-midi-auto-setup', what: 'MIDI set up by itself' },
  // Port names, not ids: the same controller on another Mac has the same name.
  { key: 'chromaglass-midi-ports', what: 'the MIDI ports' },
  { key: 'chromaglass-midi-activity', what: 'the MIDI overlay' },
  { key: 'chromaglass-output', what: 'the projector\'s layout' },
  { key: 'chromaglass-projector-mode', what: 'the projector mode' },
  { key: 'chromaglass-palette-lock', what: 'the palette lock' },
  { key: 'chromaglass-picture-palette', what: 'the picture palette' },
  { key: 'chromaglass-desk-tabs', what: 'the desk\'s tabs' },
  { key: 'chromaglass-desk-mode', what: 'the tab that was up' },
  { key: 'chromaglass-ride-keys', what: 'Perform\'s pinned faders' },
  { key: 'chromaglass-recipe-keys', what: 'Design\'s pinned dials' },
  { key: 'chromaglass-cues-saved-open', what: 'whether saved looks in Cues are open' },
  { key: 'chromaglass-panel-windows', what: 'panels open in their own windows' },
  { key: 'chromaglass-audio-source', what: 'the sound source' },
  { key: 'chromaglass-mac-system-audio', what: 'the Mac\'s sound' },
  { key: 'chromaglass.link', what: 'Link' },
  { key: 'chromaglass.linkTransport', what: 'Link\'s start and stop' },
  { key: 'chromaglass.oscOut', what: 'OSC out' },
  { key: 'chromaglass.live.destinations', what: 'the stream\'s destinations (their keys stay in the Keychain)' },
  { key: 'chromaglass.live.format', what: 'the stream\'s format' },
  { key: 'chromaglass-recorder-options', what: 'the recorder\'s options' },
  { key: 'chromaglass-record-choice', what: 'what Record makes' },
];

/** Every other store in `src/`, and why it stays on its machine. `npm run showkit` holds the two lists to the source. */
export const LEFT_OUT: Readonly<Record<string, string>> = {
  'chromaglass:license-key': 'the licence travels by signing in, never in a file someone might post',
  'chromaglass-signed-in': 'the sign-in is the person, not the show',
  'chromaglass-auth-email': 'the sign-in is the person, not the show',
  'chromaglass-pending-email': 'the sign-in is the person, not the show',
  'chromaglass-marketing-optin': 'the person\'s choice, on their account',
  'chromaglass-marketing-optin-at': 'the person\'s choice, on their account',
  'chromaglass-account-show-id': 'the account\'s running show, per machine',
  'chromaglass-account-keys-declined': 'the account\'s prompts, per machine',
  'chromaglass-cloud-sync': 'cloud sync\'s own stamps; a restore is an edit it sends',
  'chromaglass-cloud-sync-off': 'cloud sync is set per machine',
  'chromaglass-logo-library': 'uploaded logo binaries live in IndexedDB on this machine rather than inside JSON show backups',
  'chromaglass-saved-logos-v1': 'localStorage fallback for uploaded logo binaries on this machine',
  'chromaglass-active-logo-id-v1': 'last picked local logo id for this machine\'s logo shelf',
  'chromaglass.tvKey': 'the TV pairing secret: never in a file',
  'chromaglass-laptop': 'the phone\'s link to its laptop, per phone',
  'chromaglass-audio-input': 'a microphone\'s device id, random per browser profile',
  // Its fellow, the Mac's sound, is carried: that one is the same switch on every Mac. This one names a device
  // by an id only this Mac knows, so on another it would open every launch on "Input lost" (PLAN 14g-1).
  'chromaglass-mac-microphone': 'the audio input this Mac closed on, by an id only it knows',
  'chromaglass-scene-device': 'a camera\'s device id, random per browser profile',
  'chromaglass-film-camera': 'a camera\'s device id, random per browser profile',
  'chromaglass-scene-on': 'the room camera asks for its grant again on a new machine',
  'chromaglass.live.upload': 'the last stream\'s numbers on this network',
  'chromaglass.lightsOut': 'the lighting node address and venue rig patch for this room machine (exported separately as .chromaglass-rig.json, PLAN 63-3)',
  'chromaglass-phone-screen': 'the phone\'s own screen',
  'chromaglass-phone-off': 'the phone\'s own screen',
  'chromaglass-remote-view': 'the phone remote\'s own view',
  'chromaglass-play-hints': 'how many hints this machine has shown',
  'chromaglass-desk-intro': 'whether the desk has shown its first-visit plate hint',
  'chromaglass-run-locally-dismissed': 'a card this machine dismissed',
  'chromaglass-redirect-pending': 'a sign-in in flight',
  'chromaglass-one-tab-sign-in': 'a sign-in in flight, with the key that opens its answer; gone with the tab',
  'chromaglass-hosted-sign-in-sent': 'a sign-in in flight: whether this tab has been to Google or Apple yet',
  'chromaglass-crashlog': 'this machine\'s crashes',
  'chromaglass-crash-seen': 'this machine\'s crashes',
  'chromaglass-governor-steps': 'measured GPU step costs per machine and solver build',
  'chromaglass-maker': 'who made things on this device, never carried in a backup another person might open',
  'chromaglass-addons': 'third-party add-on scripts stay on the machine they were added to, and are never carried inside a show backup file',
  'chromaglass-cartridges': 'which cartridge this machine has on and where its dials stand; a show backup carries looks, and a cartridge\'s dials are not yet part of a look (34a-10e)',
  'chromaglass:tv-ear-calib:v1': 'the phone TV Ear room calibration, measured per room and microphone',
  'chromaglass:tv-night:v1': 'the TV receiver\'s late-night warm gel level, per living room',
};

export interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type MusicDump = SongMemory;

export interface ShowBackup {
  format: typeof SHOW_KIT_FORMAT;
  version: number;
  /** When and from which build: what the bring-up card checks before trusting it. */
  made?: string;
  app?: string;
  /** Each carried key's own string. A key absent here was empty on the machine it came from. */
  keys: Record<string, string>;
  musicDb?: MusicDump;
}

/** The file's contents, from a store and the song memory. Pure, so the check runs it in Node. */
export function backupOf(store: KeyStore, music: MusicDump | null, made: Date, app: string): ShowBackup {
  const keys: Record<string, string> = {};
  for (const { key } of BACKUP_KEYS) {
    const v = store.getItem(key);
    if (v !== null) keys[key] = v;
  }
  return { format: SHOW_KIT_FORMAT, version: SHOW_KIT_VERSION, made: made.toISOString(), app, keys, ...(music ? { musicDb: music } : {}) };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const CARRIED = new Set(BACKUP_KEYS.map(k => k.key));

/**
 * The file, read and checked, before anything is written: a file that is not
 * a show, or a key the list does not carry (a hand-edited file, or one from a
 * build whose list has since lost it), is refused or dropped here rather than
 * half-restored.
 */
export function readBackup(text: string, most: number = BACKUP_MOST): ShowBackup {
  const raw = openFile(text, () => 'This is not a ChromaGlass backup: it is not JSON.', most);
  if (!isObj(raw) || raw.format !== SHOW_KIT_FORMAT) throw new Error('This is not a ChromaGlass backup.');
  if (typeof raw.version === 'number' && !Number.isFinite(raw.version)) throw new Error('This is not a ChromaGlass backup.');
  const version = typeof raw.version === 'number' ? raw.version : 1;
  if (version > SHOW_KIT_VERSION) throw new Error('This backup is from a newer ChromaGlass. Update the app, then import it.');
  const music = isObj(raw.musicDb) ? musicOf(raw.musicDb) : undefined;
  if (version < 2) return { format: SHOW_KIT_FORMAT, version, keys: keysOfV1(raw), ...(music ? { musicDb: music } : {}) };
  const keys: Record<string, string> = {};
  if (isObj(raw.keys)) for (const [k, v] of Object.entries(raw.keys)) if (CARRIED.has(k) && typeof v === 'string') keys[k] = v;
  return {
    format: SHOW_KIT_FORMAT, version,
    // Header strings end up in the confirm box, so they are bounded to one clean line;
    // the stores inside `keys` and `musicDb` stay untouched byte for byte.
    made: words(raw.made, 40),
    app: words(raw.app, NAME_MOST),
    keys, ...(music ? { musicDb: music } : {}),
  };
}

const listOf = <T>(v: unknown): T[] => Array.isArray(v) ? v.filter(isObj) as T[] : [];
function musicOf(m: Record<string, unknown>): MusicDump {
  return { songMaps: listOf(m.songMaps), tracks: listOf(m.tracks), performances: listOf(m.performances), fingerprints: listOf(m.fingerprints) };
}

/**
 * A first show kit (#1114) as keys. It held values, not strings, so they are
 * written back in each store's own form; and it was always a merge, so
 * restoreInto merges it rather than replacing the set (MERGE_BY_ID).
 */
function keysOfV1(raw: Record<string, unknown>): Record<string, string> {
  const keys: Record<string, string> = {};
  if (raw.setList) {
    const read = readSetListFile(JSON.stringify(raw.setList), () => true);
    keys['chromaglass-setlist'] = JSON.stringify(read.list);
    if (read.presets.length) keys['chromaglass-user-presets'] = JSON.stringify(read.presets);
    if (read.sequences.length) keys['chromaglass-sequences'] = JSON.stringify(read.sequences);
  }
  if (isObj(raw.midiMap)) keys['chromaglass-midi-map'] = JSON.stringify(raw.midiMap, null, 2) + '\n';
  // As written, stamp and all: loadOutput's outputFromStore reads a kit made before
  // 2026-11-29 (no `v`) with its Flash Limit off, the same as any stored config (14r-7).
  if (isObj(raw.outputConfig)) keys['chromaglass-output'] = JSON.stringify(raw.outputConfig);
  // v1 wrote LiquidType objects; the store keeps each one's file spec (liquidFile.ts saveCustomLiquids).
  const liquids = listOf<LiquidType>(raw.liquids).filter(l => typeof l.id === 'string' && isCustomLiquid(l));
  if (liquids.length) keys['chromaglass-custom-liquids'] = JSON.stringify(liquids.map(liquidToSpec));
  return keys;
}

/** The two stores a first kit added to rather than replaced, joined by id with the file's copy winning. */
const MERGE_BY_ID = ['chromaglass-user-presets', 'chromaglass-sequences'];
function mergedById(now: string | null, incoming: string): string {
  let had: unknown[] = [];
  try { const p = JSON.parse(now ?? '[]'); if (Array.isArray(p)) had = p; } catch { /* unreadable: the file's alone */ }
  const add = JSON.parse(incoming) as { id?: unknown }[];
  const ids = new Set(add.map(x => x.id));
  return JSON.stringify([...had.filter(x => !(isObj(x) && ids.has(x.id))), ...add]);
}

export interface RestoreResult {
  /** Keys written, and keys the file had empty and so were cleared here. */
  written: string[];
  cleared: string[];
}

/**
 * Set or clear a group of stores without ever holding more than the larger of
 * what was there and what is going in. The page's storage has a ceiling (about
 * 5 MB in WebKit, which the Mac app is), and in the list's own order a big new
 * store is written while a big old one further down is still there: a show that
 * fits by itself was refused for want of room its own arrival was about to
 * make. So what goes is cleared first, then what shrinks, then what grows.
 */
function writeStores(want: ReadonlyMap<string, string | null>, store: KeyStore): void {
  const grows = [...want].map(([key, v]) => ({ key, v, by: (v?.length ?? -1) - (store.getItem(key)?.length ?? -1) }));
  for (const { key, v } of grows.sort((x, y) => (x.v === null ? 0 : 1) - (y.v === null ? 0 : 1) || x.by - y.by)) {
    if (v === null) store.removeItem(key); else store.setItem(key, v);
  }
}

/**
 * The file into a store. A version 2 file is the show as it was: every
 * carried key is set to the file's string, and one the file did not have is
 * removed, so a store the old Mac had empty is empty here too rather than
 * keeping this Mac's. A first kit only adds.
 *
 * All of it or none. A write the storage refuses (it is full) used to stop the
 * loop where it stood: the message said the file did not restore, and the
 * machine was left with some of its stores the file's and the rest its own, a
 * show nobody had made, on the backup Mac minutes before it was needed. So
 * every value is worked out before the first write, and a refusal puts back
 * what was here. That fits, because it did a moment ago.
 */
export function restoreInto(b: ShowBackup, store: KeyStore): RestoreResult {
  const written: string[] = [];
  const cleared: string[] = [];
  const want = new Map<string, string | null>();
  const was = new Map<string, string | null>();
  for (const { key } of BACKUP_KEYS) {
    const v = b.keys[key];
    const here = store.getItem(key);
    if (v !== undefined) {
      want.set(key, b.version < 2 && MERGE_BY_ID.includes(key) ? mergedById(here, v) : v);
      written.push(key);
    } else if (b.version >= 2 && here !== null) {
      want.set(key, null);
      cleared.push(key);
    } else continue;
    was.set(key, here);
  }
  try {
    writeStores(want, store);
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    try { writeStores(was, store); } catch {
      throw new Error(`this machine's storage refused it part way (${why}), and refused its own show back too. Restore a backup of this machine before playing it.`);
    }
    throw new Error(`this machine's storage would not take it (${why}). The show that was here is untouched.`);
  }
  return { written, cleared };
}

const count = (raw: string | undefined): number => {
  try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.length : 0; } catch { return 0; }
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * What a file's song memory lost on its way into this machine (PLAN 54n-2e).
 * A song is `lost` when its map did not go in (or, for one the file has no map
 * of, its fingerprint). `part` counts the songs that are here without
 * everything the file had on them: the fingerprint, or how the look had grown
 * with the listens. The names are the titles the file has for them, which may
 * be fewer: a song learnt by ear alone can have none.
 */
export interface MusicLost { songs: number; part: number; performances: number; songNames?: string[]; partNames?: string[] }

const isrcOf = (r: unknown): unknown => (r as { isrc?: string }).isrc;
/** The songs a file remembers, each once, by map or by fingerprint. */
const songsIn = (m: MusicDump): Set<unknown> => new Set([...m.songMaps, ...m.fingerprints].map(isrcOf));

/** The titles a file has for these songs. They come out of a file, so one that is a page long, or has line breaks in it, is cut to a name's size. */
function namesOf(ids: Iterable<unknown>, rows: readonly { isrc?: string; title?: string; artist?: string }[]): string[] {
  const tidy = (s: unknown) => { const t = typeof s === 'string' ? s.slice(0, 200).replace(/\s+/g, ' ').trim() : ''; return t.length > 60 ? `${t.slice(0, 59)}…` : t; };
  const names = new Map<unknown, string>();
  for (const r of rows) {
    const title = names.has(r.isrc) ? '' : tidy(r.title), by = tidy(r.artist);
    if (title) names.set(r.isrc, by ? `${title} by ${by}` : title);
  }
  return [...ids].flatMap(id => names.get(id) ?? []);
}
const NAMES_SHOWN = 6;
/** "A, B and 3 more" for `total` songs of which these have names; nothing when none has. */
const listed = (names: readonly string[] | undefined, total: number): string => {
  if (!names?.length) return '';
  const shown = names.slice(0, NAMES_SHOWN), more = total - shown.length;
  return `${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
};
const everyRow = (m: MusicDump) => [...m.songMaps, ...m.fingerprints, ...m.tracks];

/** Counts it from the records the database would not keep. */
export function musicLost(m: MusicDump, refused: ReadonlySet<unknown>): MusicLost {
  const gone = (rows: readonly unknown[]) => new Set(rows.filter(r => refused.has(r)).map(isrcOf));
  const mapped = new Set(m.songMaps.map(isrcOf));
  const lost = gone([...m.songMaps, ...m.fingerprints.filter(f => !mapped.has(isrcOf(f)))]);
  const part = [...gone([...m.fingerprints, ...m.tracks])].filter(id => !lost.has(id));
  return {
    songs: lost.size, part: part.length, performances: m.performances.filter(p => refused.has(p)).length,
    songNames: namesOf(lost, everyRow(m)), partNames: namesOf(part, everyRow(m)),
  };
}

/** The loss in words, or null where there was none. */
export function lostWords(l: MusicLost): string | null {
  const parts = [
    l.songs ? plural(l.songs, 'song') : '',
    l.part ? `part of what was learnt about ${plural(l.part, l.songs ? 'other song' : 'song')}` : '',
    l.performances ? plural(l.performances, 'saved take') : '',
  ].filter(Boolean);
  if (!parts.length) return null;
  const part = listed(l.partNames, l.part);
  const names = [listed(l.songNames, l.songs), part && l.songs ? `in part: ${part}` : part].filter(Boolean).join('; ');
  return `${parts.join(' and ')} could not be saved on this machine${names ? ` (${names})` : ''}`;
}

/**
 * What a backup is without, because this machine's song memory would not be
 * read, in words with what to do about it; null when all of it was
 * (PLAN 54n-2h). The songs are named where another of the four stores still
 * has their titles, and not counted: those stores need not know them all.
 * Where none has a title, nobody can say whether there were any, and it says
 * "any songs".
 */
export function unreadWords(m: MusicDump, unread: readonly (keyof MusicDump)[]): string | null {
  if (!unread.length) return null;
  const parts: string[] = [];
  let names = '', many = true;
  if (unread.includes('songMaps')) {
    const known = new Set(everyRow(m).map(isrcOf));
    parts.push(known.size ? 'what this show has learnt of its songs' : 'any songs this show has learnt');
    many = !known.size;
    const found = namesOf(known, everyRow(m));
    names = found.length ? `among them ${listed(found, found.length)}` : '';
  } else {
    if (unread.includes('fingerprints')) parts.push('the fingerprints it knows its songs by');
    if (unread.includes('tracks')) { parts.push('how the look has grown with each of its songs'); many = false; }
  }
  if (unread.includes('performances')) parts.push('any takes saved from your performances');
  const what = parts.join(' and ');
  return `${what[0].toUpperCase()}${what.slice(1)} could not be read, so ${many || parts.length > 1 ? 'they were' : 'it was'} left out of this file${names ? ` (${names})` : ''}. `
    + 'The rest of the show is in it. Back up again. If it says this again, close ChromaGlass, open it and back up once more, before you rely on the file.';
}

/** What a file holds, in the words the desk and the phone show before and after an import; after one, `lost` is the songs that did not go in. */
export function backupSummary(b: ShowBackup, lost = 0): string {
  const k = b.keys;
  const parts = [
    plural(count(k['chromaglass-user-presets']), 'saved look'),
    plural(count(k['chromaglass-sets']), 'saved set'),
    plural(count(k['chromaglass-sequences']), 'sequence'),
    plural(count(k['chromaglass-song-shows']), 'song show'),
  ];
  if (k['chromaglass-midi-map']) parts.push('the MIDI map');
  if (k['chromaglass-output']) parts.push('the projector\'s layout');
  const songs = b.musicDb ? songsIn(b.musicDb).size : 0;
  if (songs) parts.push(`${lost ? `${songs - lost} of ` : ''}${plural(songs, 'song')} remembered`);
  return parts.join(', ');
}

export const backupFileName = (made: Date): string => `chromaglass-backup-${made.toISOString().slice(0, 10)}${SHOW_KIT_EXT}`;

// ── In the app: localStorage and IndexedDB ─────────────────────────

/**
 * The show as one file's text, from this machine. A private window or a
 * refused database costs it the song memory and nothing else, and `missed`
 * then says so (54n-2h); it is null when all of it was read.
 */
export async function exportShowKit(app: string): Promise<{ text: string; name: string; summary: string; missed: string | null }> {
  const made = new Date();
  const { music, unread } = await readSongMemory();
  const b = backupOf(localStorage, music, made, app);
  // With their maps unread the file remembers no songs, and how many there were is not known: `missed` says it, and no count does.
  const counted = unread.includes('songMaps') ? { ...b, musicDb: undefined } : b;
  return { text: JSON.stringify(b, null, 1), name: backupFileName(made), summary: backupSummary(counted), missed: unreadWords(music, unread) };
}

/**
 * A file into this machine. The caller reloads the page after: every module
 * holds its store in React state from the first render, and only a fresh
 * start reads them all again from what was just written.
 *
 * The song memory goes in after the stores, a record at a time and as many as
 * will fit: the looks and the set are the show, and three songs of five are
 * better than none. So `missed` says in words what did not go in, and is null
 * when everything did. It was the file's count that was said before, and a
 * full disk read "5 songs remembered" over a machine that had three (54n-2e).
 *
 * No size is asked here. `pickBackup` has asked it of a file somebody chose;
 * the other caller is the hand-over from the older Mac app, whose kit this app
 * wrote itself a moment ago, and refusing that one for its size would open the
 * new app with none of the show and only a line in the console to say why.
 */
export async function importShowKit(text: string): Promise<{ summary: string; missed: string | null; result: RestoreResult }> {
  const b = readBackup(text, Infinity);
  const result = restoreInto(b, localStorage);
  if (!b.musicDb) return { summary: backupSummary(b), missed: null, result };
  const refused = new Set<unknown>();
  const keep = async <T>(rows: readonly T[], put: (row: T) => Promise<boolean>) => {
    for (const row of rows) if (!await put(row)) refused.add(row);
  };
  await keep(b.musicDb.songMaps, putSongMap);
  await keep(b.musicDb.tracks, putTrackState);
  await keep(b.musicDb.performances, putPerformance);
  await keep(b.musicDb.fingerprints, putFingerprint);
  const lost = musicLost(b.musicDb, refused);
  return { summary: backupSummary(b, lost.songs), missed: lostWords(lost), result };
}

/**
 * Back Up Everything: the file handed to the browser (the Mac apps put it in
 * Downloads), and the outcome in words. `ok` is false when the file is short of
 * some of the song memory: the words then open with that, and whoever shows
 * them has to see that they are read, since a file short of its songs looks
 * like any other until it is opened on another machine (54n-2h). It is false
 * too when the file is bigger than a restore opens (61b-6). A file that
 * could not be made is said the same way and never thrown, so the desk and
 * the phone cannot word it differently or forget to.
 */
export async function backUpShow(app: string): Promise<{ text: string; ok: boolean }> {
  try {
    const { text, name, summary, missed } = await exportShowKit(app);
    downloadText(name, text);
    // The file is still handed over: what is in it is right, and a later ChromaGlass may open more.
    const tooBig = text.length > BACKUP_MOST ? 'This backup is too big for ChromaGlass to restore: the show has learnt more songs than one file may carry. Keep this machine\'s show as it is, and do not rely on the file.' : null;
    const wrong = [tooBig, missed].filter(Boolean).join('\n\n');
    return { text: `${wrong ? `${wrong}\n\n` : ''}${name}: ${summary}.`, ok: !wrong };
  } catch (err) {
    return { text: `The backup was not made: ${err instanceof Error ? err.message : String(err)}`, ok: false };
  }
}

/**
 * Restore From Backup: pick a file, say what it holds and that it replaces
 * this machine's show, then write it and start the page again. One function
 * for the desk's Set menu and the phone's More sheet, so the two cannot
 * restore differently. `ask` is window.confirm on both (the Mac app's WebKit
 * answers it, ShowWindow.swift); `report` hears the outcome in words, with
 * `ok` false for anything the person has to act on. A restore that went in
 * short of some songs is one of those, and the page still starts again after
 * it, so it comes with `again` true: whoever shows it has to hold the page
 * until it is read, since the words go with the page (54n-2e).
 */
export function pickBackup(
  report: (message: string, ok: boolean, again: boolean) => void,
  ask: (question: string) => boolean = (q) => window.confirm(q),
  reload: () => void = () => window.location.reload(),
): void {
  const el = document.createElement('input');
  el.type = 'file';
  el.accept = `.json,${SHOW_KIT_EXT}`;
  el.onchange = async () => {
    const file = el.files?.[0];
    if (!file) return;
    try {
      const text = await fileText(file, BACKUP_MOST);
      const b = readBackup(text);
      const name = words(file.name, NAME_MOST) ?? 'this file';
      const from = b.made ? ` made ${b.made.slice(0, 16).replace('T', ' ')} UTC${b.app ? ` by ${b.app}` : ''}` : '';
      if (!ask(`Replace this machine's show with ${name}${from}?\n\n${backupSummary(b)}.`)) return;
      const { summary, missed } = await importShowKit(text);
      report(missed
        ? `Restored ${summary}. ${missed[0].toUpperCase()}${missed.slice(1)}: its storage may be full. Make room, then restore this file again. Starting again…`
        : `Restored ${summary}. Starting again…`, !missed, true);
      setTimeout(reload, 700);
    } catch (err) {
      report(`That file did not restore: ${err instanceof Error ? err.message : String(err)}`, false, false);
    }
  };
  el.click();
}
