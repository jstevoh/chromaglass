/**
 * Presets and sequences as files.
 *
 * The built-in presets live in code. A projectionist's own looks live here:
 * plain JSON, indented, every setting named, so a file can be read, edited
 * by hand, kept in a folder, mailed to a friend. A preset file carries the
 * whole settings block plus the two things the visualizer keeps outside the
 * settings — which dyes the plate may use and how the automation injects.
 * A sequence file carries the sequence and, embedded, any user presets its
 * stages refer to, so it arrives whole.
 */

import { PALETTE } from '../constants';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import { sanitizePatch } from './sanitizeSettings.ts';
import { macroZoomForScale, migrateLegacyScale, plateScaleOf, scaleZoomOf } from './plateScale.ts';
import { withStirCordOnce } from './stir.ts';
import { withAirCordOnce, withBeatHandsOnce, withMusicCordsOnce, withSpinCordOnce, withPalmStrokeOnce } from './musicCords.ts';
import type { ShowSequence, ShowStage, StageSectionTarget } from './sequencer';
import type { SectionKind } from './songShows';
import { parseSongRef, type SongRef } from './songRef';
import { PACE_MOMENTS, type PaceMoment, type StagePace } from './scenePacing';
import { registerSavedPresetOrigin } from './plateAreas.ts';
import { BUBBLE_DIAL_DEFAULTS } from './bubbleDials.ts';
import { isRoomKey } from './lookFade';
import { ID_MOST, Warnings, idIn, idsIn, listIn, openFile, prose, readMade, within, words, type Made } from './strangerFile.ts';

export const PRESET_FORMAT = 'chromaglass-preset';
export const SEQUENCE_FORMAT = 'chromaglass-sequence';
export const PRESET_FILE_EXT = '.chromaglass-preset.json';
export const SEQUENCE_FILE_EXT = '.chromaglass-sequence.json';
export const USER_PRESETS_KEY = 'chromaglass-user-presets';
/*
  The saved look's version: 2 since Thin Gap went on in every look (PLAN
  §18a, the owner's pick of 2026-10-03).

  A saved look keeps every setting, the defaults included (cleanSettings), so
  one saved while Thin Gap was off by default holds `thinGap: 0` that nobody
  chose: the switch had been there a day, off in every look, and saving a
  look wrote it down as it stood. Read back as it was saved, the owner's own
  looks would have stayed on the old plate, whose Press sends the liquid down
  the drain, while every look that ships moved to the thin gap. So a look
  saved before version 2 with Thin Gap off is read with it on; one saved
  from version 2 on keeps whatever it was saved with, off included, since
  off was then a choice.
*/
/*
  And 3 since the music stirs the liquid only through a cord (PLAN 38u-5,
  the owner's pick of 2026-11-13; this is 38u-16).

  Until then the solver's step read the analyser itself and stirred every
  look harder with the band; now each built-in look carries a cord, the
  sound's mids on Turbulence, and the step takes no sound. A look saved
  before has no such cord, so it came back stirring less to the music than
  it had. Read before version 3, a saved look gains the cord its own dials
  call for (lib/stir.ts `withStirCordOnce`); read from version 3 on, it keeps
  the cords it was saved with, none included, since by then a look without
  the cord is one the owner pulled it out of. The version is written as the
  look is read, so the cord is asked for once and not every time.
*/
/*
  And 4 since the music reaches the plate only through cords (PLAN 38v-1; 3 is
  38u-16's, the music's stir). Until then the frame loop played every look
  with hands of its own (a pulse, a press, a bloom on each kick, a stream and
  a swell); now each look carries them as cords, and a look saved before has
  none, so it came back still to the music. Read before version 4, a saved
  look gains the cords its own wiring and Sound Drive call for (lib/musicCords.ts
  `withMusicCordsOnce`); from 4 on it keeps what it was saved with, none
  included, since by then a look without them is one the owner pulled them
  out of.
*/
/*
  And 5 since the music's hands land on the beat (PLAN 57-1). Until then the
  press and the pulse followed their route's level and the stream and swell
  poured at the old block's rate; the reel of 2026-12-09 found the looks
  barely tracked the beat, because a hand that follows a level moves the
  liquid off it (lib/musicCords.ts says why). Read before version 5, a saved
  look's press and pulse become gates on their route's onset, each keeping
  the depth, area and reach it was saved with, and its stream and swell are
  cut to STREAM_SHARE (`withBeatHandsOnce`); from 5 on it keeps what it was
  saved with, a level-following hand included, since by then one is a hand
  the owner chose.
*/
/*
  And 6 since Plate Spin's "Driven by" became a cord (PLAN 38x-2). Until then
  `frame/house.ts` read `audioMappings.rotation` directly with no cord to pull.
  Read before version 6, a saved look with a rotation route and no `spin` cord
  gains one once (`withSpinCordOnce`); from 6 on it keeps what it was saved
  with, a pulled spin cord included.
*/
/*
  And 7 since the kick's palm comes down over three frames and not one (PLAN
  59-57k). A cord carries its own attack, so a look saved before kept the
  0.02 s stroke that made the picture jump on every kick. Read before version
  7, a gated press still at that stroke takes the new one
  (`withPalmStrokeOnce`); from 7 on it keeps what it was saved with, 0.02
  included, since by then it is a stroke the owner set.
*/
/*
  And 8 since a show opens with Bubble Glow at 0.5 and Bubble Tint at 0.7
  (PLAN 38h-16bk). The owner found bubbles too distracting and picked both
  from the film (lib/bubbleDials.ts has the numbers). A look keeps every
  setting, so one saved while the dials opened at 0 says 0 without anyone
  having chosen it, exactly as Thin Gap's did, and the owner's own looks would
  have kept the white discs. It cannot be told by date either: opening the
  library fills in the keys a look lacks and the next save writes them all
  back, so a look from October can carry the 0 too. Read before version 8, a
  dial at 0 or missing takes the new default and one turned up keeps its
  value; from 8 on 0 stays 0, since by then it is a choice.
*/
/*
  And 9 since the kick's bubbles became a cord (PLAN 38x-1). Until then
  stepDish read the kick and Sound Drive outside any cord, so pulling every
  cord still blew bubbles; now every look with a bloom cord carries an air
  cord riding Sound Drive. Read before version 9, a saved look gains that
  cord once if it carries a bloom cord (`withAirCordOnce`); from 9 on it
  keeps what it was saved with, pulled out included.
*/
export const PRESET_VERSION = 9;

export interface UserPreset {
  format: typeof PRESET_FORMAT;
  version: typeof PRESET_VERSION;
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  settings: VisualizerSettings;
  /** Palette indices the plate may use; omitted = any harmony. */
  contract?: number[];
  /** How the automation injects: 'drop' | 'pour' | 'spray' | 'splatter' | 'streak'. */
  injectStyles?: string[];
  /** What is in the dish, as liquid ids. Absent means dye and nothing else — which is every preset saved before liquids existed. */
  liquids?: string[];
  rides?: string[];
  /** The song this look was made for: it is applied when that song is identified. */
  song?: SongRef;
  /** The built-in look this one was saved from (for its dish areas, lib/plateAreas.ts). */
  fromPreset?: string;
  /** Optional maker block (docs/link.md, PLAN 61e-2 / 61b-3); kept apart from the shelf `id` and format `version`. */
  made?: Made;
}

export interface SequenceFile {
  format: typeof SEQUENCE_FORMAT;
  version: 1;
  sequence: ShowSequence;
  /** User presets the stages refer to, so the sequence arrives whole. */
  presets?: UserPreset[];
  /** Room settings dropped from the stages as the file was read, in plain words (PLAN 61b-7); not saved back out. */
  warnings?: string[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'preset';

/*
  A new saved look's id. The name in it is only so a person can tell two ids
  apart, so it is cut short, and the count is for a file that carries several:
  the clock alone gave two looks read in the same millisecond one id, and the
  second took the first one's place.
*/
let madeCount = 0;
const freshPresetId = (name: string): string =>
  `user-${slug(name).slice(0, ID_MOST / 2)}-${Date.now().toString(36)}${madeCount++ ? `-${madeCount.toString(36)}` : ''}`;

export const isUserPresetId = (id: string | null | undefined): boolean => !!id && id.startsWith('user-');

/**
 * What a saved look hands an engine besides its settings (engine/messages.ts
 * PresetExtras): its dyes, pour styles and liquids, and the built-in it came
 * from, which an engine in a worker or the projector window has no file of
 * saved looks to learn from (lib/lookOrigin.ts, PLAN 59-53).
 */
export const extrasOf = (p: UserPreset) => ({
  contract: p.contract ?? null, injectStyles: p.injectStyles ?? null, liquids: p.liquids ?? null, fromPreset: p.fromPreset ?? null,
});

function cleanFromPreset(fromPreset: unknown): string | undefined {
  if (typeof fromPreset !== 'string') return undefined;
  const trimmed = idIn(fromPreset.trim());
  return trimmed && !isUserPresetId(trimmed) ? trimmed : undefined;
}

export function makeUserPreset(
  name: string,
  description: string,
  settings: VisualizerSettings,
  contract: number[] | null,
  injectStyles: string[] | null,
  liquids: string[] | null = null,
  song: SongRef | null = null,
  fromPreset: string | null = null,
): UserPreset {
  const preset: UserPreset = {
    format: PRESET_FORMAT,
    version: PRESET_VERSION,
    id: freshPresetId(name),
    name: name.trim() || 'Untitled preset',
    description: description.trim() || undefined,
    createdAt: new Date().toISOString(),
    /*
      Saved as it is drawn: normalize into the active scale (Regular 1..2,
      Macro 8..16) and keep `macroMode` matched to the resulting zoom (PLAN
      QA-32c, 58-1).
    */
    settings: (() => {
      const plateScale = plateScaleOf(settings);
      const macroZoom = macroZoomForScale(plateScale, scaleZoomOf(settings));
      return cleanSettings({ ...settings, plateScale, macroZoom, macroMode: macroZoom > 1.05 });
    })(),
    contract: contract && contract.length ? [...contract] : undefined,
    injectStyles: injectStyles && injectStyles.length ? [...injectStyles] : undefined,
    liquids: liquids && liquids.length ? [...liquids] : undefined,
    song: song ?? undefined,
    fromPreset: cleanFromPreset(fromPreset),
  };
  registerSavedPresetOrigin(preset.id, preset.fromPreset);
  return preset;
}

/** The Oil Beads every look had by default while they were clear oil (before 38h-16bq). */
const CLEAR_BEADS_WERE = 0.18;

/** Only known settings, in the order the defaults declare them, and never a pinned solver grid. */
export function cleanSettings(raw: Partial<VisualizerSettings>): VisualizerSettings {
  const sanitized = sanitizePatch(raw);
  const out = { ...DEFAULT_SETTINGS, ...sanitized } as Record<string, unknown>;
  out.simResolution = 'auto';
  /*
    Map saved looks into the two scales (PLAN 58-1). A saved look without
    `plateScale` maps by its `macroZoom`: at most 2 loads as Regular at that
    zoom; above 2 loads as Macro at `macroZoom / 8`, held to 1..2.
  */
  const scale = migrateLegacyScale({
    plateScale: sanitized.plateScale,
    macroZoom: sanitized.macroZoom,
    macroMode: sanitized.macroMode,
  });
  out.plateScale = scale.plateScale;
  out.macroZoom = scale.macroZoom;
  out.macroMode = scale.macroMode;
  /*
    A saved look keeps the beads its owner saw. Oil Beads used to be clear oil
    at 0.18 unless the look said otherwise; since 38h-16bq they are dyed, and
    fewer (0.08). A file that never named Drops was made while they were clear,
    so filling the hole with today's default would put coloured drops on it.
    An app save writes every setting, so this is only for a short or old file.
  */
  if (sanitized.beadDrops === undefined) {
    out.beadDrops = 0;
    if (sanitized.beads === undefined) out.beads = CLEAR_BEADS_WERE;
  }
  return out as unknown as VisualizerSettings;
}

export function serializePreset(p: UserPreset): string {
  return JSON.stringify(p, null, 2) + '\n';
}

/**
 * A saved look as this version reads it (PRESET_VERSION says why), for a
 * route that takes a saved look whole rather than through parsePresetFile
 * (a set list's): nothing else about it changes, its id included.
 */
export function upgradeSaved(p: UserPreset): UserPreset {
  const next: UserPreset = { ...p, version: PRESET_VERSION, settings: readAsNow(p.version, p.settings) };
  registerSavedPresetOrigin(next.id, next.fromPreset);
  return next;
}

/**
 * A saved look's settings as this version plays them, from the version it
 * was saved at (PRESET_VERSION says why each step): Thin Gap on if it was
 * off only as the old default, the music's stir cord if it was saved
 * before there was one (3), and the music's other cords likewise (4), moved
 * onto the beat (5), Plate Spin's spin cord if it had a rotation route (6),
 * the kick's palm at its slower stroke (7), Bubble Glow and Bubble Tint on
 * if they were off only as the old default (8), and the kick's air cord (9). A look saved at
 * this version comes back untouched.
 */
function readAsNow(version: unknown, settings: VisualizerSettings): VisualizerSettings {
  // Only a number or its digits: `Number` throws on some of the blocks a file can hold here.
  const v = typeof version === 'number' || typeof version === 'string' ? Number(version) : 0;
  let s = settings;
  if (!(v >= 2) && s?.thinGap === 0) s = { ...s, thinGap: 1 };
  if (!(v >= 3) && s && typeof s === 'object') s = withStirCordOnce(s, DEFAULT_SETTINGS.turbulenceScale, DEFAULT_SETTINGS.audioImpact);
  if (!(v >= 4) && s && typeof s === 'object') s = withMusicCordsOnce(s);
  if (!(v >= 5) && s && typeof s === 'object') s = withBeatHandsOnce(s);
  if (!(v >= 6) && s && typeof s === 'object') s = withSpinCordOnce(s);
  if (!(v >= 7) && s && typeof s === 'object') s = withPalmStrokeOnce(s);
  if (!(v >= 8) && s && typeof s === 'object') {
    s = { ...s, bubbleGlow: s.bubbleGlow || BUBBLE_DIAL_DEFAULTS.bubbleGlow, bubbleTint: s.bubbleTint || BUBBLE_DIAL_DEFAULTS.bubbleTint };
  }
  if (!(v >= 9) && s && typeof s === 'object') s = withAirCordOnce(s);
  return s;
}

const isBlock = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const NOT_JSON = () => 'That is not a JSON file.';

export function parsePresetFile(text: string): UserPreset {
  const raw = openFile(text, NOT_JSON);
  if (!isBlock(raw) || raw.format !== PRESET_FORMAT) throw new Error('That is not a ChromaGlass preset file.');
  return readPreset(raw);
}

/**
 * A saved look out of a file's block, whichever file it came in: its own, or
 * carried in a sequence, a set list or a song show. One reader for all of
 * them, because the set list had its own that took the block as it was, and
 * every range `parsePresetFile` holds could be walked round by putting the
 * look in a set list first (PLAN 61b-1).
 *
 * The id is kept only when it is a saved look's. One named `classic` would
 * otherwise be kept on the shelf under the built-in look's name.
 */
export function readPreset(o: Record<string, unknown>): UserPreset {
  if (!isBlock(o.settings)) throw new Error('The preset file has no settings block.');
  const name = words(o.name) ?? 'Untitled preset';
  const id = idIn(o.id);
  const made = readMade(o.made);
  // Thin Gap off as the old default, and no stir cord or music cords because there were none (PRESET_VERSION says why).
  const settings = readAsNow(o.version, cleanSettings(o.settings as Partial<VisualizerSettings>));
  const preset: UserPreset = {
    format: PRESET_FORMAT,
    version: PRESET_VERSION,
    id: id && isUserPresetId(id) ? id : freshPresetId(name),
    name,
    description: prose(o.description),
    // A date is twenty-four letters; anything longer is not one.
    createdAt: words(o.createdAt, 40) ?? new Date().toISOString(),
    settings,
    contract: Array.isArray(o.contract) ? o.contract.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < PALETTE.length).slice(0, 8) : undefined,
    injectStyles: idsIn(o.injectStyles, 6),
    liquids: idsIn(o.liquids, 8),
    song: parseSongRef(o.song),
    fromPreset: cleanFromPreset(o.fromPreset),
    ...(made ? { made } : {}),
  };
  registerSavedPresetOrigin(preset.id, preset.fromPreset);
  return preset;
}

export function serializeSequence(seq: ShowSequence, presets: UserPreset[]): string {
  const file: SequenceFile = {
    format: SEQUENCE_FORMAT,
    version: 1,
    sequence: { ...seq, builtIn: false },
    presets: presets.length ? presets : undefined,
  };
  return JSON.stringify(file, null, 2) + '\n';
}

/** A stage's scene (lib/scenePacing.ts), from a file: only a boolean ending and the known moments are kept. */
function parseStagePace(raw: unknown): StagePace | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as { endDark?: unknown; moments?: unknown };
  const endDark = typeof o.endDark === 'boolean' ? o.endDark : undefined;
  const moments = Array.isArray(o.moments)
    /*
      In the order the file has them, each once: the first is the stage's own
      opening move (scenePacing.ts). They came back in the app's order before
      PLAN 61b-1, so a saved copy of The Light Show Night opened with a pour
      where the shipped one changes the dyes or presses the dish.
    */
    ? [...new Set(o.moments as unknown[])].filter((m): m is PaceMoment => (PACE_MOMENTS as readonly unknown[]).includes(m))
    : undefined;
  return endDark === undefined && moments === undefined ? undefined : { endDark, moments };
}

/** Parse a stage's named section target from a sequence file, keeping only known section kinds. */
const STAGE_SECTIONS: readonly SectionKind[] = ['intro', 'verse', 'chorus', 'bridge', 'drop', 'outro', 'any'];
function parseAdvanceSection(raw: unknown): StageSectionTarget | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as { section?: unknown; nth?: unknown };
  if (typeof o.section !== 'string' || !STAGE_SECTIONS.includes(o.section as SectionKind)) return undefined;
  const nth = typeof o.nth === 'number' && Number.isInteger(o.nth) && o.nth >= 1 && o.nth <= 99 ? o.nth : undefined;
  return nth !== undefined ? { section: o.section as SectionKind, nth } : { section: o.section as SectionKind };
}

/**
 * The two of the room's settings a stage may still carry: how the set is
 * paced, and whether the plate follows the song. Both are a show being played
 * rather than a rig being set up (`GLIDES` in sequencer.ts is written round
 * them), and a stage that could not ask for them would lose what the built-in
 * sequences do.
 */
const STAGE_ROOM: ReadonlySet<string> = new Set(['pacing', 'songFollow']);

/**
 * A stage's own settings, from a file. They go onto the plate as they are, on
 * top of the look and with none of a look's rules, so a stage was the one
 * place in a file that could put the room dark, move the projector's trim or
 * rebuild the solver's grid, and with any number it liked (PLAN 61b-1: 90 of
 * the 92 room settings tried). Known settings in range, and none of the
 * room's but the two above.
 */
function stageSettings(
  raw: unknown,
  warnings?: Warnings,
  where = 'a stage',
  seenRoom?: Set<string>,
): Partial<VisualizerSettings> | undefined {
  if (!isBlock(raw)) return undefined;
  if (warnings) {
    // Report each room key once per sequence using setList.ts's wording so a
    // file with hundreds of bad stages stays readable, and never name kept keys
    // or stranger-supplied stage names in the warning line (PLAN 61b-7).
    for (const [k, v] of Object.entries(raw)) {
      if (v === undefined || STAGE_ROOM.has(k) || !isRoomKey(k) || seenRoom?.has(k)) continue;
      seenRoom?.add(k);
      warnings.add(`${where}: ${k} belongs to the room, not a look, and is left alone`);
    }
  }
  const kept = Object.entries(sanitizePatch(raw as Partial<VisualizerSettings>)).filter(([k]) => STAGE_ROOM.has(k) || !isRoomKey(k));
  return Object.fromEntries(kept) as Partial<VisualizerSettings>;
}

/**
 * The saved looks a file carries, and what each one's id became: a look whose
 * id was no saved look's got a new one, and what pointed at it must follow.
 * `blocks` is each look as the file has it, beside `presets`, and `left` hears
 * of each that could not be read.
 */
export function readCarriedPresets(raw: unknown, left?: () => void): { presets: UserPreset[]; blocks: unknown[]; renamed: Map<string, string> } {
  const presets: UserPreset[] = [], blocks: unknown[] = [], renamed = new Map<string, string>();
  for (const p of listIn(raw, 'looks')) {
    if (!isBlock(p) || !isBlock(p.settings)) { left?.(); continue; }
    const preset = readPreset(p);
    if (typeof p.id === 'string' && p.id !== preset.id) renamed.set(p.id, preset.id);
    presets.push(preset);
    blocks.push(p);
  }
  return { presets, blocks, renamed };
}

/** A sequence out of a file's block, its own file's or a set list's; null when it has no stages. */
export function readSequence(
  s: unknown,
  renamed: ReadonlyMap<string, string> = new Map(),
  warnings?: Warnings,
  where?: string,
): ShowSequence | null {
  if (!isBlock(s) || !Array.isArray(s.stages)) return null;
  const seenRoom = new Set<string>();
  const stages: ShowStage[] = listIn(s.stages, 'stages').filter(isBlock).map((st, i) => {
    const advance = st.advance === 'section' || st.advance === 'hold' ? st.advance : 'time';
    const advanceSection = advance === 'section' ? parseAdvanceSection(st.advanceSection) : undefined;
    const presetId = idIn(st.presetId);
    return {
      id: idIn(st.id) ?? `st-${Date.now().toString(36)}-${i}`,
      name: words(st.name) ?? `Stage ${i + 1}`,
      // A day at most for a stage, and an hour for a fade: past any show, and short enough to end.
      seconds: within(st.seconds, 1, 86_400) ?? 60,
      advance,
      ...(advanceSection ? { advanceSection } : {}),
      presetId: presetId && (renamed.get(presetId) ?? presetId),
      settings: stageSettings(st.settings, warnings, where ? `${where}, stage ${i + 1}` : `stage ${i + 1}`, seenRoom),
      paletteSize: within(st.paletteSize, 0, PALETTE.length),
      paletteLead: within(st.paletteLead, 0, PALETTE.length),
      macro: typeof st.macro === 'boolean' ? st.macro : undefined,
      transition: within(st.transition, 0, 3600) ?? 8,
      pace: parseStagePace(st.pace),
    };
  });
  const id = idIn(s.id);
  const made = readMade(s.made);
  return {
    // Only a sequence's own id, so a file cannot name itself after a built-in one and stand in its place.
    id: id?.startsWith('seq-') ? id : `seq-${Date.now().toString(36)}-${(madeCount++).toString(36)}`,
    name: words(s.name) ?? 'Untitled sequence',
    description: prose(s.description),
    loop: s.loop !== false,
    stages,
    builtIn: false,
    song: parseSongRef(s.song),
    ...(made ? { made } : {}),
  };
}

export function parseSequenceFile(text: string): SequenceFile {
  const o = openFile(text, NOT_JSON);
  if (!isBlock(o) || o.format !== SEQUENCE_FORMAT) throw new Error('That is not a ChromaGlass sequence file.');
  const warnings = new Warnings();
  const { presets, renamed } = readCarriedPresets(o.presets);
  const sequence = readSequence(o.sequence, renamed, warnings);
  if (!sequence) throw new Error('The sequence file has no stages.');
  return { format: SEQUENCE_FORMAT, version: 1, sequence, presets, warnings: warnings.all() };
}

/** Hand the browser a file to save. */
export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const presetFileName = (p: UserPreset) => `${slug(p.name)}${PRESET_FILE_EXT}`;
export const sequenceFileName = (s: ShowSequence) => `${slug(s.name)}${SEQUENCE_FILE_EXT}`;

export function loadUserPresets(): UserPreset[] {
  try {
    const raw = localStorage.getItem(USER_PRESETS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.flatMap((p) => { try { return [parsePresetFile(JSON.stringify(p))]; } catch { return []; } }) : [];
  } catch {
    return [];
  }
}

export function saveUserPresets(list: UserPreset[]): void {
  for (const p of list) registerSavedPresetOrigin(p.id, p.fromPreset);
  try { localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(list)); } catch { /* storage full or private */ }
}
