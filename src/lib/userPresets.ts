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
import { withStirCordOnce } from './stir.ts';
import { withBeatHandsOnce, withMusicCordsOnce } from './musicCords.ts';
import type { ShowSequence, ShowStage, StageSectionTarget } from './sequencer';
import type { SectionKind } from './songShows';
import { parseSongRef, type SongRef } from './songRef';
import { PACE_MOMENTS, type PaceMoment, type StagePace } from './scenePacing';
import { registerSavedPresetOrigin } from './plateAreas.ts';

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
export const PRESET_VERSION = 5;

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
}

export interface SequenceFile {
  format: typeof SEQUENCE_FORMAT;
  version: 1;
  sequence: ShowSequence;
  /** User presets the stages refer to, so the sequence arrives whole. */
  presets?: UserPreset[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'preset';

export const isUserPresetId = (id: string | null | undefined): boolean => !!id && id.startsWith('user-');

function cleanFromPreset(fromPreset: unknown): string | undefined {
  if (typeof fromPreset !== 'string') return undefined;
  const trimmed = fromPreset.trim();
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
    id: `user-${slug(name)}-${Date.now().toString(36)}`,
    name: name.trim() || 'Untitled preset',
    description: description.trim() || undefined,
    createdAt: new Date().toISOString(),
    /*
      Saved as it is drawn: the frame reads the Macro Zoom alone (PLAN QA-32c),
      and a zoom set from the remote or a fader arrives without the flag, so
      the flag is written from the zoom here. Left as it stood, cleanSettings'
      rule for looks saved before the zoom was the control (flag off, zoom
      back to 1) put a closeup saved at 3x back at the plate.
    */
    settings: cleanSettings({ ...settings, macroMode: (settings.macroZoom ?? 1) > 1.05 }),
    contract: contract && contract.length ? [...contract] : undefined,
    injectStyles: injectStyles && injectStyles.length ? [...injectStyles] : undefined,
    liquids: liquids && liquids.length ? [...liquids] : undefined,
    song: song ?? undefined,
    fromPreset: cleanFromPreset(fromPreset),
  };
  registerSavedPresetOrigin(preset.id, preset.fromPreset);
  return preset;
}

/** Only known settings, in the order the defaults declare them, and never a pinned solver grid. */
export function cleanSettings(raw: Partial<VisualizerSettings>): VisualizerSettings {
  const sanitized = sanitizePatch(raw);
  const out = { ...DEFAULT_SETTINGS, ...sanitized } as Record<string, unknown>;
  out.simResolution = 'auto';
  /*
    The macro zoom used to be inert unless `macroMode` was on.

    It is the control now — a look is at the plate at 1x and travels into the
    closeup as it rises — which means a look saved back when the zoom did
    nothing would come back magnified by whatever the slider happened to be
    left at. Under the old rules that look rendered plate-wide, so that is what
    it is restored as. A look that had the camera on keeps its zoom, and one
    saved with the camera on but no zoom of its own gets the framing that
    always meant.
  */
  if (out.macroMode !== true) out.macroZoom = 1;
  else if (typeof out.macroZoom !== 'number' || out.macroZoom <= 1) out.macroZoom = 4;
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
 * onto the beat (5). A
 * look saved at this version comes back untouched.
 */
function readAsNow(version: unknown, settings: VisualizerSettings): VisualizerSettings {
  const v = Number(version);
  let s = settings;
  if (!(v >= 2) && s?.thinGap === 0) s = { ...s, thinGap: 1 };
  if (!(v >= 3) && s && typeof s === 'object') s = withStirCordOnce(s, DEFAULT_SETTINGS.turbulenceScale, DEFAULT_SETTINGS.audioImpact);
  if (!(v >= 4) && s && typeof s === 'object') s = withMusicCordsOnce(s);
  if (!(v >= 5) && s && typeof s === 'object') s = withBeatHandsOnce(s);
  return s;
}

export function parsePresetFile(text: string): UserPreset {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('That is not a JSON file.'); }
  const o = raw as Partial<UserPreset>;
  if (!o || typeof o !== 'object' || o.format !== PRESET_FORMAT) throw new Error('That is not a ChromaGlass preset file.');
  if (!o.settings || typeof o.settings !== 'object') throw new Error('The preset file has no settings block.');
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim() : 'Untitled preset';
  // Thin Gap off as the old default, and no stir cord or music cords because there were none (PRESET_VERSION says why).
  const settings = readAsNow(o.version, cleanSettings(o.settings));
  const preset: UserPreset = {
    format: PRESET_FORMAT,
    version: PRESET_VERSION,
    id: typeof o.id === 'string' && isUserPresetId(o.id) ? o.id : `user-${slug(name)}-${Date.now().toString(36)}`,
    name,
    description: typeof o.description === 'string' ? o.description : undefined,
    createdAt: typeof o.createdAt === 'string' ? o.createdAt : new Date().toISOString(),
    settings,
    contract: Array.isArray(o.contract) ? o.contract.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < PALETTE.length).slice(0, 8) : undefined,
    injectStyles: Array.isArray(o.injectStyles) ? o.injectStyles.filter((s): s is string => typeof s === 'string').slice(0, 6) : undefined,
    liquids: Array.isArray(o.liquids) ? o.liquids.filter((s): s is string => typeof s === 'string').slice(0, 8) : undefined,
    song: parseSongRef(o.song),
    fromPreset: cleanFromPreset(o.fromPreset),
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
    ? o.moments.filter((m): m is PaceMoment => PACE_MOMENTS.includes(m as PaceMoment))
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

export function parseSequenceFile(text: string): SequenceFile {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('That is not a JSON file.'); }
  const o = raw as Partial<SequenceFile>;
  if (!o || typeof o !== 'object' || o.format !== SEQUENCE_FORMAT) throw new Error('That is not a ChromaGlass sequence file.');
  const s = o.sequence as Partial<ShowSequence> | undefined;
  if (!s || !Array.isArray(s.stages)) throw new Error('The sequence file has no stages.');
  const stages: ShowStage[] = s.stages
    .filter((st): st is ShowStage => !!st && typeof st === 'object')
    .map((st, i) => {
      const advance = st.advance === 'section' || st.advance === 'hold' ? st.advance : 'time';
      const advanceSection = advance === 'section' ? parseAdvanceSection(st.advanceSection) : undefined;
      return {
        id: typeof st.id === 'string' ? st.id : `st-${Date.now().toString(36)}-${i}`,
        name: typeof st.name === 'string' ? st.name : `Stage ${i + 1}`,
        seconds: Number.isFinite(st.seconds) ? Math.max(1, st.seconds) : 60,
        advance,
        ...(advanceSection ? { advanceSection } : {}),
        presetId: typeof st.presetId === 'string' ? st.presetId : undefined,
        settings: st.settings && typeof st.settings === 'object' ? st.settings : undefined,
        paletteSize: Number.isFinite(st.paletteSize) ? st.paletteSize : undefined,
        paletteLead: Number.isFinite(st.paletteLead) ? st.paletteLead : undefined,
        macro: typeof st.macro === 'boolean' ? st.macro : undefined,
        transition: Number.isFinite(st.transition) ? Math.max(0, st.transition!) : 8,
        pace: parseStagePace(st.pace),
      };
    });
  const name = typeof s.name === 'string' && s.name.trim() ? s.name.trim() : 'Untitled sequence';
  const presets = Array.isArray(o.presets)
    ? o.presets.flatMap((p) => { try { return [parsePresetFile(JSON.stringify(p))]; } catch { return []; } })
    : [];
  return {
    format: SEQUENCE_FORMAT,
    version: 1,
    sequence: {
      id: typeof s.id === 'string' && s.id.startsWith('seq-') ? s.id : `seq-${Date.now().toString(36)}`,
      name,
      description: typeof s.description === 'string' ? s.description : undefined,
      loop: s.loop !== false,
      stages,
      builtIn: false,
      song: parseSongRef(s.song),
    },
    presets,
  };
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
