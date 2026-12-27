/**
 * A preset or a sequence made for one song remembers which. Matching is by
 * ISRC when both sides have a real one, else by title and artist with the
 * usual noise stripped — a "(Remastered 2011)" or a stray comma should not
 * keep a look from finding its song.
 */

import type { TrackIdentity } from './musicTypes';
import { SONG_MOST, within, words } from './strangerFile.ts';

export interface SongRef {
  title: string;
  artist: string;
  isrc?: string;
  durationSec?: number;
}

const norm = (s: string): string =>
  s.toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')          // parentheticals: remasters, edits, feat.
    .replace(/\b(feat|ft)\.?\s.*$/, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const songRefFromTrack = (t: TrackIdentity): SongRef => ({
  title: t.title,
  artist: t.artist,
  isrc: t.source === 'manual' ? undefined : t.isrc,
  durationSec: t.durationSec,
});

export const songLabel = (s: SongRef): string => `${s.title} — ${s.artist}`;

export function sameSong(a: SongRef | null | undefined, b: SongRef | null | undefined): boolean {
  if (!a || !b) return false;
  if (a.isrc && b.isrc) return a.isrc === b.isrc;
  return norm(a.title) === norm(b.title) && norm(a.artist) === norm(b.artist) && norm(a.title) !== '';
}

export function parseSongRef(raw: unknown): SongRef | undefined {
  const o = raw as Partial<SongRef> | null;
  if (!o || typeof o !== 'object' || typeof o.title !== 'string' || typeof o.artist !== 'string') return undefined;
  const title = words(o.title, SONG_MOST), artist = words(o.artist, SONG_MOST);
  if (!title || !artist) return undefined;
  return {
    title,
    artist,
    // An ISRC is twelve characters, a few more with its dashes.
    isrc: words(o.isrc, 40),
    // A day: longer than any recording, and short enough to count.
    durationSec: typeof o.durationSec === 'number' && o.durationSec > 0 ? within(o.durationSec, 0, 86_400) : undefined,
  };
}
