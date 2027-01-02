/**
 * The show, song by song.
 *
 * Each song gets a look and a list of things that happen while it plays. The
 * look is a built-in or one of your saved looks, applied whole (looks never
 * inherit, see lookFade.ts). The things that happen are actions: a *when*
 * (the first note, a time, a section, every few kicks, some seconds before the
 * end) and a *what* (drain, burst, zoom in, a kaleidoscope, new dyes, another
 * look, fade to black, pour the title).
 *
 * Common actions come from a menu (COMMON_ACTIONS) so a song can be set up in a
 * few clicks. A set of actions that works for one song can be saved as an
 * action set and laid on the next, and both songs and sets travel as files.
 *
 * This replaces the stage sequencer as the way a set is planned: a sequence was
 * a script of glides that the song had to be fitted into, where this starts
 * from the song. The runtime lives in useSongShows; this module is pure (data,
 * storage, and the scheduler that decides what is due), so `npm run songs` can
 * drive a whole song through it with no browser.
 */

import type { VisualizerSettings } from '../types';
import { sameSong, parseSongRef, songLabel, type SongRef } from './songRef';
import { KALEIDO_MAX_FOLDS } from './kaleido.ts';
import { isRoomKey } from './lookFade';
import { sanitizePatch } from './sanitizeSettings.ts';
import { Warnings, idIn, listIn, openFile, prose, readMade, words, type Made } from './strangerFile.ts';
import { readCarriedPresets, type UserPreset } from './userPresets';

// ── The model ─────────────────────────────────────────────────────────

/** A look: one of the built-ins, or one of the looks you saved. */
export interface SongLook {
  kind: 'preset' | 'saved';
  id: string;
  /** What it was called when it was picked, for a look that has since gone. */
  name?: string;
}

/** Where a song's sections come from, when the song map knows them. */
export type SectionKind = 'intro' | 'verse' | 'chorus' | 'bridge' | 'drop' | 'outro' | 'any';

export type ActionWhen =
  | { at: 'start' }                                   // the first note
  | { at: 'time'; sec: number }                       // this far into the song
  | { at: 'section'; section: SectionKind; nth?: number; beatsAhead?: number } // entering a section (the nth one, or every one), optionally N beats ahead
  | { at: 'kick'; every: number }                     // every Nth kick
  | { at: 'before-end'; sec: number }                 // this long before the end
  | { at: 'last-beat'; beatsAhead?: number };         // the song's last beat, or N beats before it (needs ahead)

export type ActionWhat =
  | { do: 'look'; look: SongLook; fade: number }      // another look, faded in over `fade` seconds
  | { do: 'drain' }                                   // swirl the dye away
  | { do: 'clear' }                                   // wipe the plate at once
  | { do: 'seed' }                                    // lay the look's pattern again
  | { do: 'burst' }                                   // a press on the plate
  | { do: 'zoom'; zoom: number; over: number }        // 1 is the whole plate; 2–16 is the closeup
  | { do: 'kaleidoscope'; folds: number }             // 0 is off
  | { do: 'dyes' }                                    // the next dyes of the look's palette
  | { do: 'blackout'; over: number }                  // fade to black
  | { do: 'lights-up'; over: number }                 // and back
  | { do: 'set'; key: keyof VisualizerSettings; value: number; over: number } // any setting, glided
  | { do: 'title' }                                   // pour the song's title into the plate
  | { do: 'signoff' }                                 // ChromaGlass in the corner caption (poured as ink until 37x-10m)
  | { do: 'logo'; beats: number }                     // the loaded logo poured as ink, held `beats` beats, let go on a kick (PLAN 37x-12)
  | { do: 'pour'; color: string; amount: number; x?: number; y?: number; wall?: true }; // a drop of this dye, at a point (the middle if none; `wall`: the point is the wall's, as the picture shows it)

export interface SongAction {
  id: string;
  when: ActionWhen;
  what: ActionWhat;
}

export interface SongShow {
  id: string;
  song: SongRef;
  look: SongLook;
  actions: SongAction[];
  notes?: string;
  /** Optional maker block (docs/link.md, PLAN 61e-2 / 61b-3). */
  made?: Made;
}

export interface ActionSet {
  id: string;
  name: string;
  description?: string;
  actions: SongAction[];
  builtIn?: boolean;
}

let counter = 0;
export const newId = (prefix: string): string => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

// ── Words for people ──────────────────────────────────────────────────

const mmss = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const ordinal = (n: number): string => (n === 1 ? 'first' : n === 2 ? 'second' : n === 3 ? 'third' : `${n}th`);

export function describeWhen(w: ActionWhen): string {
  switch (w.at) {
    case 'start': return 'On the first note';
    case 'time': return `At ${mmss(w.sec)}`;
    case 'section': {
      const target = w.section === 'any'
        ? (w.nth ? `the ${ordinal(w.nth)} new section` : 'every new section')
        : (w.nth ? `the ${ordinal(w.nth)} ${w.section}` : `every ${w.section}`);
      if (w.beatsAhead && w.beatsAhead > 0) {
        const n = Math.round(w.beatsAhead);
        return `${n} ${n === 1 ? 'beat' : 'beats'} before ${target}`;
      }
      return `At ${target}`;
    }
    case 'kick': return w.every <= 1 ? 'On every kick' : `On every ${ordinal(w.every)} kick`;
    case 'before-end': return `${w.sec} s before the end`;
    case 'last-beat': {
      if (w.beatsAhead && w.beatsAhead > 0) {
        const n = Math.round(w.beatsAhead);
        return `${n} ${n === 1 ? 'beat' : 'beats'} before the last beat`;
      }
      return 'On the last beat';
    }
  }
}

export function describeWhat(a: ActionWhat, lookName: (l: SongLook) => string = (l) => l.name ?? l.id): string {
  switch (a.do) {
    case 'look': return `Switch to ${lookName(a.look)}${a.fade > 0 ? ` over ${a.fade} s` : ''}`;
    case 'drain': return 'Drain the plate';
    case 'clear': return 'Clear the plate';
    case 'seed': return 'Lay the look again';
    case 'burst': return 'Burst';
    case 'zoom': return a.zoom <= 1.001 ? `Back to the whole plate over ${a.over} s` : `Zoom in to ${a.zoom}× over ${a.over} s`;
    case 'kaleidoscope': return a.folds < 2 ? 'Kaleidoscope off' : `Kaleidoscope, ${a.folds} folds`;
    case 'dyes': return 'Next dyes';
    case 'blackout': return `Fade to black over ${a.over} s`;
    case 'lights-up': return `Lights up over ${a.over} s`;
    case 'set': return `${String(a.key)} → ${a.value}${a.over > 0 ? ` over ${a.over} s` : ''}`;
    case 'title': return 'Pour the title';
    case 'signoff': return 'Show the ChromaGlass name';
    case 'logo': return `Reveal the logo, held ${a.beats} ${a.beats === 1 ? 'beat' : 'beats'}`;
    case 'pour': return `Pour ${a.color}${a.x !== undefined && a.y !== undefined ? ` at ${Math.round(a.x * 100)}%, ${Math.round(a.y * 100)}%` : ''}`;
  }
}

// ── The menu of common actions ────────────────────────────────────────

export interface CommonAction { label: string; when: ActionWhen; what: ActionWhat }

/**
 * What most songs want, one click each. A song's list starts from these and
 * can then be edited: the time, the section, how many kicks, how far in.
 */
export const COMMON_ACTIONS: CommonAction[] = [
  { label: 'Pour the title on the first note', when: { at: 'start' }, what: { do: 'title' } },
  { label: 'Burst on the first note', when: { at: 'start' }, what: { do: 'burst' } },
  { label: 'Burst on every 4th kick', when: { at: 'kick', every: 4 }, what: { do: 'burst' } },
  { label: 'Zoom in on every chorus', when: { at: 'section', section: 'chorus' }, what: { do: 'zoom', zoom: 4, over: 3 } },
  { label: 'Back to the plate on every verse', when: { at: 'section', section: 'verse' }, what: { do: 'zoom', zoom: 1, over: 3 } },
  { label: 'Kaleidoscope on every chorus', when: { at: 'section', section: 'chorus' }, what: { do: 'kaleidoscope', folds: 6 } },
  { label: 'Kaleidoscope off on every verse', when: { at: 'section', section: 'verse' }, what: { do: 'kaleidoscope', folds: 0 } },
  { label: 'New dyes at every section', when: { at: 'section', section: 'any' }, what: { do: 'dyes' } },
  { label: 'Drain at the bridge', when: { at: 'section', section: 'bridge' }, what: { do: 'drain' } },
  { label: 'Switch look at the bridge', when: { at: 'section', section: 'bridge' }, what: { do: 'look', look: { kind: 'preset', id: 'spiral-galaxy', name: 'Galaxy' }, fade: 4 } },
  { label: 'Switch look at 1:00', when: { at: 'time', sec: 60 }, what: { do: 'look', look: { kind: 'preset', id: 'classic', name: 'Lava Pop' }, fade: 4 } },
  { label: 'Drain 8 s before the end', when: { at: 'before-end', sec: 8 }, what: { do: 'drain' } },
  { label: 'Show the name 6 s before the end', when: { at: 'before-end', sec: 6 }, what: { do: 'signoff' } },
  { label: 'Fade to black 4 s before the end', when: { at: 'before-end', sec: 4 }, what: { do: 'blackout', over: 4 } },
  // Appended after the built-in sets' indices so BUILT_IN_SETS keeps picking the same entries.
  { label: 'Pour dye on every drop', when: { at: 'section', section: 'drop' }, what: { do: 'pour', color: '#4da3ff', amount: 0.6 } },
];

export const actionFrom = (c: { when: ActionWhen; what: ActionWhat }): SongAction => ({
  id: newId('act'),
  when: structuredClone(c.when),
  what: structuredClone(c.what),
});

const set = (id: string, name: string, description: string, picks: number[]): ActionSet => ({
  id, name, description, builtIn: true,
  actions: picks.map((i) => ({ id: `${id}-${i}`, when: COMMON_ACTIONS[i].when, what: COMMON_ACTIONS[i].what })),
});

/** Starting points. Loading one copies its actions into the song, where they can be changed. */
export const BUILT_IN_SETS: ActionSet[] = [
  set('set-clean', 'Clean start and finish', 'The title on the first note, the name at the end, and dark in between the songs.', [0, 11, 12]),
  set('set-build-drop', 'Build and drop', 'In close for the chorus, back out for the verse, a burst every four kicks.', [3, 4, 2, 5, 6]),
  set('set-slow-burn', 'Slow burn', 'New dyes each section and a slow fade to black at the end.', [7, 13]),
  set('set-video', 'For a video', 'Everything a clip wants: the title, a burst on the first note, the name, and black at the very end.', [0, 1, 12, 13]),
];

// ── Matching and storage ──────────────────────────────────────────────

/** The show made for this song, if there is one. */
export function showFor(shows: SongShow[], song: SongRef | null | undefined): SongShow | null {
  if (!song) return null;
  return shows.find((s) => sameSong(s.song, song)) ?? null;
}

export const SHOWS_KEY = 'chromaglass-song-shows';
export const SETS_KEY = 'chromaglass-action-sets';

export function loadShows(): SongShow[] {
  try { return parseShows(JSON.parse(localStorage.getItem(SHOWS_KEY) ?? '[]')); } catch { return []; }
}
export function saveShows(shows: SongShow[]): void {
  try { localStorage.setItem(SHOWS_KEY, JSON.stringify(shows)); } catch { /* private window: this session only */ }
}
export function loadSets(): ActionSet[] {
  try { return parseSets(JSON.parse(localStorage.getItem(SETS_KEY) ?? '[]')); } catch { return []; }
}
export function saveSets(sets: ActionSet[]): void {
  try { localStorage.setItem(SETS_KEY, JSON.stringify(sets.filter((s) => !s.builtIn))); } catch { /* as above */ }
}

// ── Files ─────────────────────────────────────────────────────────────

export const SHOWS_FILE_KIND = 'chromaglass-song-shows';
export const SET_FILE_KIND = 'chromaglass-action-set';

/** A file of songs, with the saved looks they use, so it opens whole on another machine. */
export const showsFile = (shows: SongShow[], looks: unknown[] = []): string =>
  JSON.stringify({ kind: SHOWS_FILE_KIND, version: 1, shows, ...(looks.length ? { looks } : {}) }, null, 2);

/** The saved looks (ids) a list of songs uses, as its own look or as a look it switches to. */
export function savedLooksUsed(shows: SongShow[]): Set<string> {
  const ids = new Set<string>();
  for (const s of shows) {
    if (s.look.kind === 'saved') ids.add(s.look.id);
    for (const a of s.actions) if (a.what.do === 'look' && a.what.look.kind === 'saved') ids.add(a.what.look.id);
  }
  return ids;
}
export const setFile = (s: ActionSet): string =>
  JSON.stringify({ kind: SET_FILE_KIND, version: 1, set: { ...s, builtIn: undefined } }, null, 2);

/**
 * A list of actions from a file, without the ones that set something of the
 * room's: a song show that put the dimmer at nothing on the first note would
 * leave a stranger's room dark with no button lit to say why (PLAN 61b-1).
 * What was left out goes in `left`, by song. Only at a file's door: an action
 * the owner made here, or asked their assistant for, sets what they said, and
 * Fade to black is an action of its own that a file may carry.
 */
function withoutTheRoom(actions: SongAction[], whose: string, left: Warnings): SongAction[] {
  return actions.filter((a) => {
    if (a.what.do !== 'set' || !isRoomKey(a.what.key)) return true;
    left.add(`${words(whose, 80)}: ${a.what.key} belongs to the room, so the step that sets it is left out`);
    return false;
  });
}

/** The actions a file gives one song or set, counted before any is read. */
const countActions = (o: unknown): unknown => { listIn((o as { actions?: unknown } | null)?.actions, 'actions', 'actions for one song'); return o; };

/**
 * A file of songs, or a single action set; what it was is in `kind`. Throws
 * with a sentence a person can act on; `leftOut` is what was taken out of a
 * file that could be read. `looks` are read here, by the reader a look's own
 * file goes through, and a song that plays one follows it to a new id: when
 * the panel's caller read them instead, a look that had to be renamed was
 * kept under a name no song in the file asked for.
 */
export function parseFile(text: string): { shows?: SongShow[]; set?: ActionSet; looks?: UserPreset[]; leftOut: string[] } {
  const f = openFile(text, () => 'That file is not JSON.') as { kind?: unknown; shows?: unknown; set?: unknown; looks?: unknown } | null;
  const left = new Warnings();
  if (f?.kind === SHOWS_FILE_KIND) {
    const { presets: looks, renamed } = readCarriedPresets(f.looks, () => left.add('a saved look in the file has no settings, and is left out'));
    const now = (l: SongLook): SongLook => (l.kind === 'saved' && renamed.has(l.id) ? { ...l, id: renamed.get(l.id)! } : l);
    const shows = parseShows(listIn(f.shows, 'shows', 'songs').map(countActions)).map((s) => ({
      ...s, look: now(s.look),
      actions: withoutTheRoom(s.actions, songLabel(s.song), left).map((a) => (a.what.do === 'look' ? { ...a, what: { ...a.what, look: now(a.what.look) } } : a)),
    }));
    return { shows, looks, leftOut: left.all() };
  }
  if (f?.kind === SET_FILE_KIND) {
    const set = parseSets([countActions(f.set)])[0];
    if (!set) throw new Error('That action set has no actions ChromaGlass knows.');
    const actions = withoutTheRoom(set.actions, set.name, left);
    if (!actions.length) throw new Error('Everything in that action set belongs to the room (the dimmer, the projector, the sound), so there is nothing to add.');
    return { set: { ...set, id: newId('set'), actions }, leftOut: left.all() };
  }
  throw new Error('That is not a ChromaGlass song or action-set file.');
}

const SECTIONS: SectionKind[] = ['intro', 'verse', 'chorus', 'bridge', 'drop', 'outro', 'any'];
const num = (v: unknown, lo: number, hi: number, dflt: number): number =>
  (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);

function parseLook(raw: unknown): SongLook | null {
  const l = raw as Partial<SongLook> | null;
  if (!l || (l.kind !== 'preset' && l.kind !== 'saved') ) return null;
  const id = idIn(l.id);
  return id ? { kind: l.kind, id, name: words(l.name) } : null;
}

const beats = (v: unknown): number | undefined =>
  (typeof v === 'number' && Number.isFinite(v) ? Math.round(num(v, 1, 64, 1)) : undefined);

function parseWhen(raw: unknown): ActionWhen | null {
  const w = raw as Record<string, unknown> | null;
  switch (w?.at) {
    case 'start': return { at: 'start' };
    case 'time': return { at: 'time', sec: num(w.sec, 0, 3600, 0) };
    case 'section': {
      if (!SECTIONS.includes(w.section as SectionKind)) return null;
      const nth = w.nth === undefined ? undefined : num(w.nth, 1, 99, 1);
      const beatsAhead = beats(w.beatsAhead);
      return {
        at: 'section',
        section: w.section as SectionKind,
        ...(nth !== undefined ? { nth } : {}),
        ...(beatsAhead !== undefined ? { beatsAhead } : {}),
      };
    }
    case 'kick': return { at: 'kick', every: Math.round(num(w.every, 1, 64, 4)) };
    case 'before-end': return { at: 'before-end', sec: num(w.sec, 0, 600, 8) };
    case 'last-beat': {
      const beatsAhead = beats(w.beatsAhead);
      return beatsAhead !== undefined ? { at: 'last-beat', beatsAhead } : { at: 'last-beat' };
    }
    default: return null;
  }
}

function parseWhat(raw: unknown): ActionWhat | null {
  const a = raw as Record<string, unknown> | null;
  switch (a?.do) {
    case 'look': { const look = parseLook(a.look); return look ? { do: 'look', look, fade: num(a.fade, 0, 60, 4) } : null; }
    case 'drain': case 'clear': case 'seed': case 'burst': case 'dyes': case 'title': case 'signoff':
      return { do: a.do } as ActionWhat;
    case 'zoom': return { do: 'zoom', zoom: num(a.zoom, 1, 16, 4), over: num(a.over, 0, 30, 3) };
    case 'kaleidoscope': return { do: 'kaleidoscope', folds: Math.round(num(a.folds, 0, KALEIDO_MAX_FOLDS, 6)) };
    case 'blackout': return { do: 'blackout', over: num(a.over, 0, 30, 4) };
    case 'logo': return { do: 'logo', beats: Math.round(num(a.beats, 1, 32, 8)) };
    case 'lights-up': return { do: 'lights-up', over: num(a.over, 0, 30, 2) };
    case 'set': {
      // The value held to the setting's own range by the table that has them all; a key that is no numeric setting comes back as nothing.
      if (typeof a.key !== 'string' || typeof a.value !== 'number') return null;
      const key = a.key as keyof VisualizerSettings, value = sanitizePatch({ [key]: a.value })[key];
      return typeof value === 'number' ? { do: 'set', key, value, over: num(a.over, 0, 60, 0) } : null;
    }
    case 'pour': {
      if (typeof a.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(a.color)) return null;
      const at = typeof a.x === 'number' && typeof a.y === 'number' ? { x: num(a.x, 0, 1, 0.5), y: num(a.y, 0, 1, 0.5), ...(a.wall === true ? { wall: true as const } : {}) } : {};
      return { do: 'pour', color: a.color.toLowerCase(), amount: num(a.amount, 0.05, 1, 0.6), ...at };
    }
    default: return null;
  }
}

/**
 * One action from outside the app (the owner's assistant, PLAN 44f), read
 * with the same rules as an action in a file: a *when* or a *what* this build
 * does not know is refused, not guessed, and every number is held to its range.
 */
export function parseSongAction(raw: { when?: unknown; what?: unknown }): SongAction | null {
  const when = parseWhen(raw?.when);
  const what = parseWhat(raw?.what);
  return when && what ? { id: newId('act'), when, what } : null;
}

/**
 * A pour action as the plate's hand makes it: a drop of the dye at the point,
 * on the wall's own coordinates, through `applyGesture` as a pad's Drop
 * goes. Here, pure, so `npm run songs` can check what the runner lays.
 *
 * A drop and not a dye change plus a press (the first way 44f was written):
 * a pour is dye arriving in the oil, and the plate's drop is where that is
 * simulated, the dye spreading by the plate's own flow and diffusion. The
 * colour is laid as it comes, as a take's recorded pour is: "blue on the
 * drop" is blue, whatever bottle the performer has in hand.
 */
export function pourGesture(
  a: Extract<ActionWhat, { do: 'pour' }>,
  wallToPlate?: (x: number, y: number) => { x: number; y: number },
): { tool: 'drop'; x: number; y: number; layer: number; amount: number; color: string } {
  // A wall point is turned onto the plate when it fires, not when it was
  // added: the plate may have turned, or the closeup moved, since.
  const p = a.x === undefined || a.y === undefined ? { x: 0.5, y: 0.5 }
    : a.wall && wallToPlate ? wallToPlate(a.x, a.y) : { x: a.x, y: a.y };
  return { tool: 'drop', x: p.x, y: p.y, layer: 0, amount: a.amount, color: a.color };
}

function parseActions(raw: unknown): SongAction[] {
  if (!Array.isArray(raw)) return [];
  const out: SongAction[] = [];
  for (const r of raw) {
    const when = parseWhen((r as { when?: unknown })?.when);
    const what = parseWhat((r as { what?: unknown })?.what);
    if (when && what) out.push({ id: idIn((r as { id?: unknown }).id) ?? newId('act'), when, what });
  }
  return out;
}

export function parseShows(raw: unknown): SongShow[] {
  if (!Array.isArray(raw)) return [];
  const out: SongShow[] = [];
  for (const r of raw) {
    const o = r as Partial<SongShow> | null;
    const song = parseSongRef(o?.song);
    const look = parseLook(o?.look);
    if (!song || !look) continue;
    const made = readMade((o as { made?: unknown } | null)?.made);
    out.push({ id: idIn(o?.id) ?? newId('song'), song, look, actions: parseActions(o?.actions), notes: prose(o?.notes), ...(made ? { made } : {}) });
  }
  return out;
}

export function parseSets(raw: unknown): ActionSet[] {
  if (!Array.isArray(raw)) return [];
  const out: ActionSet[] = [];
  for (const r of raw) {
    const o = r as Partial<ActionSet> | null;
    const name = words(o?.name);
    if (!o || !name) continue;
    const actions = parseActions(o.actions);
    if (!actions.length) continue;
    out.push({ id: idIn(o.id) ?? newId('set'), name, description: prose(o.description), actions });
  }
  return out;
}

// ── The scheduler ─────────────────────────────────────────────────────

/**
 * How often a running show (hooks/useSongShows.ts) asks what is due: once a
 * frame, reading the song's position at the tick, so a section's action fires
 * on the frame the section starts (PLAN 44f; `npm run songs` plays a drop
 * through it at this tick).
 */
export const SONG_SHOW_TICK_MS = 1000 / 60;

/**
 * Where the running show is in its song, in seconds, at a tick: a show
 * started by hand on its own clock, a followed one on the song's position
 * read at the tick (`positionNow`), and only where nothing can read it on
 * the position the music hook last set (every 500 ms; up to 558 ms late on a
 * section's action, PLAN 44f). Here, pure, so `npm run songs` plays the
 * runtime's own reading.
 */
export function songShowTime(run: { manual: boolean; startedAt: number }, nowMs: number, positionSec: number, positionNow?: () => number): number {
  return run.manual ? (nowMs - run.startedAt) / 1000 : Math.max(0, positionNow?.() ?? positionSec);
}

/** Beat grid and sections known ahead of playback (from `hearAhead.ts`), when the song was analysed. */
export interface SongAheadSchedule {
  grid: readonly number[];
  sections: readonly { start: number; end: number; label: string }[];
}

/** Where the song is, as the runtime knows it. */
export interface SongClock {
  /** Seconds since the first note. */
  t: number;
  /** How long the song is, if known. */
  duration: number | null;
  /** The label of the section the song is in now, and how many sections of each kind have begun (this one included). */
  section: { label: string; index: number } | null;
  sectionCounts: Record<string, number>;
  /** Kicks heard since the first note. */
  kicks: number;
  /** Ahead schedule when the song was analysed from its file; null or omitted on a live listen. */
  ahead?: SongAheadSchedule | null;
  /**
   * Whether the song follower is sure of the place (`FollowedPlace`).
   * Omitted or true when there is no follower (manual clock, pre-28g-1 map,
   * score preview); false while a followed map is unsure.
   */
  sure?: boolean;
}

/** What has fired, so an action fires once (or once per section, or once per kick count). */
export type FiredState = Map<string, number>;

export const sectionKind = (label: string): SectionKind | null => {
  const l = label.toLowerCase();
  for (const k of SECTIONS) if (k !== 'any' && l.startsWith(k)) return k;
  return null;
};

/**
 * Which section the song is in at `t`, and how many of each kind have begun
 * (this one included), from a song map's sections.
 *
 * Here rather than in the hook that runs a show, because the score
 * (`songScore.ts`) has to place a cue exactly where the runtime will fire it,
 * and two copies of this count are two answers to "which chorus is the
 * second one" the day one of them changes.
 */
export function sectionsAt(sections: readonly { start: number; end: number; label: string }[] | null | undefined, t: number): Pick<SongClock, 'section' | 'sectionCounts'> {
  if (!sections?.length) return { section: null, sectionCounts: {} };
  const index = sections.findIndex((s) => t >= s.start && t < s.end);
  if (index < 0) return { section: null, sectionCounts: {} };
  const counts: Record<string, number> = {};
  for (let i = 0; i <= index; i++) {
    const kind = sections[i].label.toLowerCase().replace(/[^a-z].*$/, '');
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return { section: { label: sections[index].label, index }, sectionCounts: counts };
}

export interface AheadMoment {
  at: number;
  /** Target section index in `ahead.sections` (for section leads), or 0 (for `last-beat`). */
  sectionIndex: number;
  /** End time of the target section (for section leads), or Infinity (for `last-beat`). */
  until: number;
}

/**
 * Target trigger moments for an `ActionWhen` that uses a song's ahead beat
 * grid (`section` with `beatsAhead`, or `last-beat`).
 *
 * Shared by `dueActions` (the runtime) and `scoreOf` in `songScore.ts` (the
 * timeline) so a lead cue on the score is always drawn on the exact beat the
 * runtime fires it, never a second copy of the beat-counting arithmetic.
 */
export function aheadMoments(when: ActionWhen, ahead: SongAheadSchedule | null | undefined): AheadMoment[] {
  const grid = ahead?.grid;
  if (!grid?.length) return [];

  if (when.at === 'last-beat') {
    const lead = when.beatsAhead && when.beatsAhead > 0 ? Math.round(when.beatsAhead) : 0;
    const idx = Math.max(0, grid.length - 1 - lead);
    return [{ at: grid[idx], sectionIndex: 0, until: Infinity }];
  }

  if (when.at === 'section' && when.beatsAhead && when.beatsAhead > 0) {
    const sections = ahead?.sections;
    if (!sections?.length) return [];
    const lead = Math.round(when.beatsAhead);
    const counts: Record<string, number> = {};
    const out: AheadMoment[] = [];
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      const countKey = s.label.toLowerCase().replace(/[^a-z].*$/, '');
      counts[countKey] = (counts[countKey] ?? 0) + 1;
      const kind = sectionKind(s.label);
      const matches = when.section === 'any' || kind === when.section;
      if (!matches) continue;
      const count = when.section === 'any' ? i + 1 : (counts[when.section] ?? 0);
      if (when.nth !== undefined && count !== when.nth) continue;
      const beatIdx = grid.findIndex((g) => g >= s.start - 1e-6);
      const at = beatIdx >= 0 ? grid[Math.max(0, beatIdx - lead)] : s.start;
      out.push({ at, sectionIndex: i, until: s.end });
    }
    return out;
  }

  return [];
}

/**
 * The actions that are due now, given where the song is and what has fired.
 * Updates `fired`. Pure apart from that, so a harness can run a whole song.
 */
export function dueActions(show: SongShow, clock: SongClock, fired: FiredState): SongAction[] {
  const due: SongAction[] = [];
  for (const a of show.actions) {
    const last = fired.get(a.id);
    const w = a.when;
    switch (w.at) {
      case 'start':
        if (last === undefined) { fired.set(a.id, 0); due.push(a); }
        break;
      case 'time':
        if (last === undefined && clock.t >= w.sec) { fired.set(a.id, clock.t); due.push(a); }
        break;
      case 'before-end':
        if (last === undefined && clock.duration !== null && clock.t >= clock.duration - w.sec) { fired.set(a.id, clock.t); due.push(a); }
        break;
      case 'section': {
        /*
          While the follower is unsure (`FollowedPlace`), `clock.t` is the guess
          clock running on from the last sure place (PLAN 28g-7). Holding here
          without writing `fired` keeps the action ready: if the follower is
          sure again while that section is still the current one, it fires
          once; if that section has passed by the time it is sure, the cue is
          dropped rather than fired late in the wrong section.
        */
        if (clock.sure === false) break;
        if (w.beatsAhead && w.beatsAhead > 0 && clock.ahead?.grid?.length) {
          for (const m of aheadMoments(w, clock.ahead)) {
            if (clock.t >= m.at && clock.t < m.until && (last === undefined || m.sectionIndex > last)) {
              fired.set(a.id, m.sectionIndex);
              due.push(a);
            }
          }
          break;
        }
        if (!clock.section) break;
        const kind = sectionKind(clock.section.label);
        const matches = w.section === 'any' || kind === w.section;
        if (!matches) break;
        const count = w.section === 'any' ? clock.section.index + 1 : (clock.sectionCounts[w.section] ?? 0);
        if (w.nth !== undefined && count !== w.nth) break;
        // Once per section it matches, and never again when the position steps
        // back across an edge (a follower's resync, a nudge or jitter at 60 Hz):
        // only a section further into the song than the last one that fired,
        // matching the beats-ahead branch above.
        if (last === undefined || clock.section.index > last) { fired.set(a.id, clock.section.index); due.push(a); }
        break;
      }
      case 'last-beat': {
        const moments = aheadMoments(w, clock.ahead);
        if (moments.length && last === undefined && clock.t >= moments[0].at) {
          fired.set(a.id, moments[0].at);
          due.push(a);
        }
        break;
      }
      case 'kick': {
        const every = Math.max(1, w.every);
        const n = Math.floor(clock.kicks / every);
        if (n > 0 && (last ?? 0) < n) { fired.set(a.id, n); due.push(a); }
        break;
      }
    }
  }
  return due;
}

export const songTitleFor = (s: SongShow): string => songLabel(s.song);

// ── Cards ─────────────────────────────────────────────────────────────

/**
 * Split a title into at most `max` lines, trying every split (a title is a
 * handful of words) and keeping the one whose longest line is shortest, since
 * that line decides how big the letters can be poured.
 */
export function wrapTitle(text: string, max: number, linePenalty = 2): string[] {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (words.length <= 1 || max <= 1) return [words.join(' ')];
  let best = [words.join(' ')];
  let bestScore = best[0].length + linePenalty;
  const splits = (from: number, left: number): string[][] => {
    if (left === 1) return [[words.slice(from).join(' ')]];
    const out: string[][] = [];
    for (let i = from + 1; i <= words.length - left + 1; i++) {
      for (const rest of splits(i, left - 1)) out.push([words.slice(from, i).join(' '), ...rest]);
    }
    return out;
  };
  for (let n = 2; n <= Math.min(max, words.length); n++) {
    for (const lines of splits(0, n)) {
      const score = Math.max(...lines.map((l) => l.length)) + n * linePenalty;
      if (score < bestScore) { bestScore = score; best = lines; }
    }
  }
  return best;
}

/** Drop "(Remastered 2011)", "- Live", "feat. …": a card has room for the song's name. */
export function cleanTitle(t: string): string {
  return String(t ?? '')
    .replace(/\s*[([][^)\]]*(remaster|version|edit|mix|mono|stereo|live|deluxe|feat|ft\.|with |bonus|demo|take)[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+(\d{4}\s+)?(remaster(ed)?|live|single version|radio edit|mono|stereo)\b.*$/i, '')
    .replace(/\s+(feat\.?|ft\.?)\s.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** The rows of a song's title card: the name in capitals on one or two lines, the artist under it. */
export function titleRows(song: SongRef): { text: string; weight: number }[] {
  const rows = wrapTitle(cleanTitle(song.title), 2).map((t) => ({ text: t.toUpperCase(), weight: 1.25 }));
  if (song.artist) rows.push({ text: song.artist, weight: 0.75 });
  return rows;
}
