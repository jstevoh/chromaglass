import { PALETTE } from '../constants';
import { WORKING_DYES } from '../presetPlate';
import { RIG_KEYS } from './lookFade';
import { type SetItem, type SetList } from './setList';
import type { SongRef } from './songRef';
import { GLIDE_MIN } from './slowEvolve';

/**
 * The album sheet (PLAN.md §37x-3): one palette, one seed, one building
 * quantity, and the tracks in order.
 *
 * A whole album performed as one piece needs its songs to belong to each other
 * without looking the same. The file carries only the album's own palette (four
 * or five `PALETTE` indices); each track's palette is walked from it one dye at
 * a time, keeping at most two dyes off the album's own at once so neighbouring
 * songs sit closer than two random looks while the record still travels.
 *
 * Pure data, no DOM or WebGPU: imported directly by `scripts/album.mjs`.
 */

export const ALBUM_FORMAT = 'chromaglass-album';
export const ALBUM_VERSION = 1;
export const ALBUM_FILE_EXT = '.chromaglass-album.json';

export interface AlbumBuild {
  key: string;
  from: number;
  to: number;
}

export interface AlbumTrack {
  song: SongRef;
  seconds: number;
  licence: string;
  look: string;
  fade?: number;
  opensOnBlack?: boolean;
}

export interface AlbumSheet {
  name: string;
  seed: number;
  palette: number[];
  build?: AlbumBuild;
  tracks: AlbumTrack[];
}

export interface AlbumFile {
  album: AlbumSheet;
  warnings: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** sRGB 0..1 to OKLab [L, a, b] for perceptual distance between `PALETTE` dyes. */
function srgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lr = lin(r), lg = lin(g), lb = lin(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

const PALETTE_LAB = PALETTE.map((c) => srgbToOklab(c.r, c.g, c.b));

function dyeDist(i: number, j: number): number {
  const a = PALETTE_LAB[i], b = PALETTE_LAB[j];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function readSong(raw: unknown): SongRef | null {
  if (!isObj(raw) || typeof raw.title !== 'string' || !raw.title.trim()) return null;
  const artist = typeof raw.artist === 'string' ? raw.artist.trim() : '';
  const isrc = typeof raw.isrc === 'string' && raw.isrc.trim() ? raw.isrc.trim() : undefined;
  return { title: raw.title.trim(), artist, ...(isrc ? { isrc } : {}) };
}

/**
 * Parse a `*.chromaglass-album.json` file.
 *
 * Unknown build settings, out-of-range palette indices, or extra dyes past
 * `WORKING_DYES` are named in `warnings` rather than silently accepted; a file
 * with no valid palette or no tracks throws with a human-readable message.
 */
export function readAlbumFile(text: string, known: (key: string) => boolean): AlbumFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This file is not a JSON file.');
  }
  if (!isObj(raw)) {
    throw new Error('This JSON file is not an album sheet.');
  }
  if (raw.format !== undefined && raw.format !== ALBUM_FORMAT) {
    throw new Error('This JSON file is not an album sheet.');
  }
  if (raw.format === undefined && !Array.isArray(raw.tracks)) {
    throw new Error('This JSON file is not an album sheet.');
  }

  const warnings: string[] = [];
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Untitled album';
  const seed = typeof raw.seed === 'number' && Number.isFinite(raw.seed)
    ? (Math.trunc(raw.seed) >>> 0)
    : 1;
  if (typeof raw.seed !== 'number' || !Number.isFinite(raw.seed)) {
    warnings.push('Album seed was missing or not a number; defaulted to 1.');
  }

  if (!Array.isArray(raw.palette)) {
    throw new Error('This album sheet has no palette.');
  }
  const cleanPalette: number[] = [];
  const seenDyes = new Set<number>();
  for (let i = 0; i < raw.palette.length; i++) {
    const idx = raw.palette[i];
    if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= PALETTE.length) {
      warnings.push(`Palette dye ${i + 1} (${String(idx)}) is not a PALETTE index (0..${PALETTE.length - 1}) and was left out.`);
      continue;
    }
    if (seenDyes.has(idx)) {
      warnings.push(`Palette dye ${PALETTE[idx].name} (${idx}) appeared twice; kept once.`);
      continue;
    }
    seenDyes.add(idx);
    cleanPalette.push(idx);
  }
  if (cleanPalette.length > WORKING_DYES) {
    warnings.push(`Album palette has ${cleanPalette.length} dyes; kept the first ${WORKING_DYES} (a plate holds at most ${WORKING_DYES} working dyes).`);
    cleanPalette.length = WORKING_DYES;
  }
  if (cleanPalette.length < 4) {
    throw new Error(`An album palette needs 4 or ${WORKING_DYES} distinct PALETTE dyes (found ${cleanPalette.length}).`);
  }

  let build: AlbumBuild | undefined;
  if (raw.build !== undefined) {
    if (!isObj(raw.build) || typeof raw.build.key !== 'string' || !raw.build.key.trim()) {
      warnings.push('Album build has no setting key and was ignored.');
    } else {
      const key = raw.build.key.trim();
      const from = raw.build.from;
      const to = raw.build.to;
      if (RIG_KEYS.has(key as never)) {
        warnings.push(`Build setting "${key}" belongs to the room, not a look, and was ignored.`);
      } else if (!known(key)) {
        warnings.push(`Build setting "${key}" is not a known setting and was ignored.`);
      } else if (typeof from !== 'number' || !Number.isFinite(from) || typeof to !== 'number' || !Number.isFinite(to)) {
        warnings.push(`Build "${key}" needs finite numeric from and to values and was ignored.`);
      } else {
        build = { key, from, to };
      }
    }
  }

  if (!Array.isArray(raw.tracks)) {
    throw new Error('This album sheet has no tracks.');
  }
  const tracks: AlbumTrack[] = [];
  raw.tracks.forEach((entry, idx) => {
    const label = `Track ${idx + 1}`;
    if (!isObj(entry)) {
      warnings.push(`${label} is not an object and was skipped.`);
      return;
    }
    const song = readSong(entry.song);
    if (!song) {
      warnings.push(`${label} has no song title and was skipped.`);
      return;
    }
    const seconds = typeof entry.seconds === 'number' && Number.isFinite(entry.seconds) && entry.seconds > 0
      ? entry.seconds
      : 0;
    if (seconds <= 0) {
      warnings.push(`${label} ("${song.title}") has no positive length in seconds and was skipped.`);
      return;
    }
    const licence = typeof entry.licence === 'string' ? entry.licence.trim() : '';
    if (!licence) {
      warnings.push(`${label} ("${song.title}") has no licence and was skipped.`);
      return;
    }
    const look = typeof entry.look === 'string' ? entry.look.trim() : '';
    if (!look) {
      warnings.push(`${label} ("${song.title}") names no look and was skipped.`);
      return;
    }
    if ('palette' in entry && entry.palette !== undefined) {
      warnings.push(`${label} ("${song.title}") named its own palette, which was ignored (tracks derive their palette from the album).`);
    }
    const fade = typeof entry.fade === 'number' && Number.isFinite(entry.fade) && entry.fade >= 0
      ? Math.min(60, entry.fade)
      : undefined;
    const opensOnBlack = typeof entry.opensOnBlack === 'boolean' ? entry.opensOnBlack : undefined;
    tracks.push({
      song,
      seconds,
      licence,
      look,
      ...(fade !== undefined ? { fade } : {}),
      ...(opensOnBlack !== undefined ? { opensOnBlack } : {}),
    });
  });

  if (tracks.length === 0) {
    throw new Error(warnings[0] ?? 'This album sheet has no usable tracks.');
  }

  return {
    album: {
      name,
      seed,
      palette: cleanPalette,
      ...(build ? { build } : {}),
      tracks,
    },
    warnings,
  };
}

/** Serialize an album sheet as a human-editable `*.chromaglass-album.json` file. */
export function writeAlbumFile(album: AlbumSheet): string {
  const doc = {
    format: ALBUM_FORMAT,
    version: ALBUM_VERSION,
    name: album.name,
    seed: album.seed >>> 0,
    palette: album.palette.slice(0, WORKING_DYES),
    ...(album.build ? { build: { key: album.build.key, from: album.build.from, to: album.build.to } } : {}),
    tracks: album.tracks.map((t) => ({
      song: {
        title: t.song.title,
        artist: t.song.artist,
        ...(t.song.isrc ? { isrc: t.song.isrc } : {}),
      },
      seconds: t.seconds,
      licence: t.licence,
      look: t.look,
      ...(t.fade !== undefined ? { fade: t.fade } : {}),
      ...(t.opensOnBlack ? { opensOnBlack: true } : {}),
    })),
  };
  return JSON.stringify(doc, null, 2) + '\n';
}

/**
 * Derive track `i`'s palette (`PALETTE` indices, 4 or 5 of them) from the
 * album's own palette.
 *
 * Track 0 plays the album's palette as written. Each subsequent track steps
 * exactly one dye — either moving a slot from its album dye to its nearest
 * unused `PALETTE` neighbour, or returning an earlier shifted slot back to its
 * album dye — so neighbouring tracks differ in one dye only and at most two
 * dyes are ever off the album's own palette at once.
 */
export function trackPalette(album: Pick<AlbumSheet, 'palette'>, i: number): number[] {
  const base = album.palette.slice(0, WORKING_DYES);
  const n = base.length;
  const trackIdx = Math.max(0, Math.trunc(i));
  if (trackIdx === 0 || n === 0) return [...base];

  const used = new Set<number>(base);
  const alt: number[] = new Array(n);
  const slotDist: number[] = new Array(n);

  // Pick a distinct near neighbour in PALETTE for each slot of the album palette.
  for (let s = 0; s < n; s++) {
    const orig = base[s];
    let best = -1;
    let bestD = Infinity;
    for (let cand = 0; cand < PALETTE.length; cand++) {
      if (used.has(cand)) continue;
      const d = dyeDist(orig, cand);
      // Prefer a neighbour that is perceptibly distinct (>= 0.08 in OKLab) but still near.
      const score = d < 0.08 ? d + 0.5 : d;
      if (score < bestD) {
        bestD = score;
        best = cand;
      }
    }
    alt[s] = best >= 0 ? best : orig;
    slotDist[s] = best >= 0 ? dyeDist(orig, best) : Infinity;
    if (best >= 0) used.add(best);
  }

  // Walk slots in order of their step distance so every single-dye step stays small.
  const order = Array.from({ length: n }, (_, s) => s).sort((a, b) => slotDist[a] - slotDist[b]);

  // Odd step (2k + 1): 1 slot shifted { order[k % n] }.
  // Even step (2k + 2): 2 slots shifted { order[k % n], order[(k + 1) % n] }.
  // Each transition (0 -> 1 -> 2 -> 3 -> 4 -> ...) toggles exactly one slot.
  const k = Math.floor((trackIdx - 1) / 2);
  const shifted = new Set<number>([order[k % n]]);
  if (trackIdx % 2 === 0 && n > 1) {
    shifted.add(order[(k + 1) % n]);
  }

  return base.map((orig, s) => (shifted.has(s) ? alt[s] : orig));
}

/** When track `i` begins on the album's clock, in seconds from the start of track 0. */
export function trackStart(album: Pick<AlbumSheet, 'tracks'>, i: number): number {
  const end = Math.max(0, Math.min(Math.trunc(i), album.tracks.length));
  let sec = 0;
  for (let k = 0; k < end; k++) {
    sec += Math.max(0, Number(album.tracks[k]?.seconds) || 0);
  }
  return sec;
}

/**
 * The album's building setting at second `sec` of the album's clock.
 *
 * Rises monotonically from `build.from` at 0 s along a cosine ease to peak at
 * `build.to` inside the last track (halfway through it, or no faster than
 * `GLIDE_MIN` allows), then holds `build.to` to the end of the record.
 */
export function buildAt(album: Pick<AlbumSheet, 'tracks' | 'build'>, sec: number): number {
  const build = album.build;
  if (!build) return 0;
  const { from, to } = build;
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  const range = to - from;
  if (Math.abs(range) < 1e-12) return to;

  const tracks = album.tracks ?? [];
  const total = tracks.reduce((a, t) => a + Math.max(0, Number(t?.seconds) || 0), 0);
  const lastIdx = Math.max(0, tracks.length - 1);
  const lastStart = trackStart(album, lastIdx);
  const lastLen = Math.max(0, Number(tracks[lastIdx]?.seconds) || 0);
  // Peak halfway through the last track (inside the last track), with enough
  // span that a cosine ease never moves faster than range / GLIDE_MIN per second.
  const minSpan = Math.ceil((GLIDE_MIN * Math.PI) / 2) + 2;
  const targetPeak = lastStart + Math.max(1, Math.floor(lastLen * 0.5));
  const peakSec = Math.max(minSpan, targetPeak, total > 0 ? Math.min(total, targetPeak) : minSpan);

  const t = Math.max(0, Math.min(peakSec, Number.isFinite(sec) ? sec : 0));
  const u = peakSec > 0 ? t / peakSec : 1;
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * u);
  return from + range * eased;
}

function mix32(x: number): number {
  let h = x | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Deterministic `uint32` seed for track `i`, hashed from `album.seed` and the
 * track index `i` only.
 */
export function trackSeed(album: Pick<AlbumSheet, 'seed'>, i: number): number {
  const seed = (Number(album?.seed) || 0) >>> 0;
  const idx = (Math.trunc(i) + 1) | 0;
  const h = mix32(seed ^ Math.imul(idx, 0x9e3779b1));
  const out = mix32(h ^ Math.imul(idx, 0x85ebca6b));
  return (out === 0 ? 1 : out) >>> 0;
}

/**
 * The album as a `SetList` (`src/lib/setList.ts`), so the Perform desk and the
 * phone's Play screen play its tracks in order without forking set list logic.
 */
export function albumSetList(album: AlbumSheet): SetList {
  const items: SetItem[] = album.tracks.map((t, i) => ({
    id: `album-track-${i + 1}`,
    kind: 'look',
    ref: t.look,
    name: t.song.title,
    ...(t.fade !== undefined ? { fade: t.fade } : {}),
    song: {
      title: t.song.title,
      artist: t.song.artist,
      ...(t.song.isrc ? { isrc: t.song.isrc } : {}),
    },
  }));
  return {
    name: album.name,
    items,
  };
}
