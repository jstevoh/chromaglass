// Shared types for the music intelligence layer.
import type { AutomationLane } from './automationLanes';

export interface TrackIdentity {
  isrc: string;          // canonical key — falls back to a hash of artist+title when unknown
  title: string;
  artist: string;
  album?: string;
  durationSec?: number;
  /** Seconds into the track at the moment identification completed (from the fingerprint match). */
  offsetSec?: number;
  /** performance.now()-style wall clock when offsetSec was sampled — used to extrapolate position. */
  identifiedAtMs?: number;
  /**
   * How the song was named. Only 'manual' is made now: automatic song
   * identification ('fingerprint', the paid lookup; 'local', the matcher over
   * songs heard before) was retired on 2026-11-27 and its code kept in
   * archive/song-id/. The other two stay in the type because tracks stored
   * before then carry them, in IndexedDB and in show kits.
   */
  source: 'fingerprint' | 'manual' | 'local';
}

/**
 * A song's recognition fingerprint, as the local matcher stored it beside
 * the song's map (archive/song-id/src/lib/localFingerprint.ts). Nothing makes
 * or reads one since automatic song identification was retired (2026-11-27),
 * but libraries keep the ones they have and show kits still carry them, so a
 * library survives intact for the day the matcher comes back.
 */
export interface TrackFingerprint {
  isrc: string;
  title?: string;
  artist?: string;
  hashes: Uint32Array;    // packed (f1<<15 | f2<<6 | dt)
  frames: Uint32Array;    // anchor frame index per hash
  durationSec: number;
  createdAt: number;
}

export interface SongSection {
  start: number;   // seconds
  end: number;     // seconds
  label: string;   // 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro' | 'A'…
  energy: number;  // mean normalized energy 0-1 of the section
}

export interface LyricLine {
  time: number;    // seconds
  text: string;
  sentiment?: number; // -1..1 lexicon score
}

export interface SongMap {
  isrc: string;
  title?: string;
  artist?: string;
  durationSec: number;
  sections: SongSection[];
  /** Per-frame estimated pitch in MIDI note numbers (0 = unvoiced). ~4 frames/sec. */
  pitchCurve: number[];
  /** Per-frame RMS energy, normalized 0-1. ~4 frames/sec. */
  energyCurve: number[];
  frameRate: number;   // frames per second of the curves
  /**
   * The recording's harmony, FOLLOW_RATE twelve-note profiles a second
   * (`songFollow.ts` `mapChroma`), flattened: what the song follower matches
   * a live take by (PLAN.md 28g). Absent on maps made before it existed.
   */
  chroma?: number[];
  /** Drawn automation curves per setting, saved with the song map (PLAN 34e). */
  automationLanes?: AutomationLane[];
  lyricLines?: LyricLine[];
  generatedAt: number;
}

/** One manual interaction, anchored to song time. Coordinates are normalized 0-1. */
export interface GestureEvent {
  t: number;      // seconds into the track (or into the performance, on its own clock)
  tool: string;   // dropper | spray | splatter | pour | streak | blow
  x: number;
  y: number;
  dx?: number;    // normalized movement direction (streak)
  dy?: number;
  color?: string; // hex dye color (absent for blow)
  clear?: boolean; // a clear liquid poured with no dye: it laid no colour (lib/liquidColour.ts, laidColour)
}

export interface ListenRecord {
  date: string;          // ISO
  listenNumber: number;
  paramSnapshot: Record<string, number>;
  /** Saved light-show performance — present only if the user chose to keep it. */
  gestures?: GestureEvent[];
}

/**
 * A performance, started and stopped by hand: the gestures painted between.
 *
 * The song is attached when one was running (at the start, or identified
 * by the time it stopped), and then the gestures are timed in the song, so
 * a replay lands them at the same moments in it. Without a song they are
 * timed from the start and replay on their own clock.
 */
export interface SavedPerformance {
  id: string;
  /** When it started, ISO. */
  date: string;
  isrc?: string;
  title?: string;
  artist?: string;
  /** 'song': each gesture's t is seconds into the song; 'wall': seconds since the performance started. */
  clock: 'song' | 'wall';
  durationSec: number;
  gestures: GestureEvent[];
}

export interface TrackEvolutionState {
  isrc: string;
  title?: string;
  artist?: string;
  /** Visualizer preset chosen for this track on first identification. */
  presetId?: string;
  listenCount: number;
  currentParams: {
    complexity: number;       // 0-1, ramps turbulenceDetail/scale over listens
    paletteDrift: number;     // accumulated hue-base drift (harmony index rotation)
    unlockedLayers: string[]; // lyric-trigger themes unlocked after N listens
  };
  listens: ListenRecord[];
}

/** Themes a lyric keyword can trigger. */
export type LyricTheme = 'fire' | 'water' | 'sky' | 'earth' | 'love' | 'dark' | 'light' | 'motion';

export interface LyricTrigger {
  time: number;
  word: string;
  theme: LyricTheme;
}

/** Settings for the music intelligence layer (persisted in localStorage, separate from visual presets). */
export interface MusicSettings {
  enabled: boolean;
  autoPreset: boolean;    // (kept for stored settings; the built-in per-track look no longer applies, only presets and sequences made for a song)
  lyricTriggers: boolean;
  sentimentArc: boolean;
  lyricsOverlay: boolean;
  evolutionSpeed: number; // 0-1, how fast per-listen evolution ramps
}

export const DEFAULT_MUSIC_SETTINGS: MusicSettings = {
  enabled: true,
  autoPreset: false,
  lyricTriggers: true,
  sentimentArc: true,
  lyricsOverlay: false,
  evolutionSpeed: 0.5,
};
