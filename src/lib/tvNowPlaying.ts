/**
 * Audiophile Now-Playing & Album-Art Palette model for `/tv` (`TvDisplay.tsx`),
 * shared with ChromaGlass Lamp CG-L1 so pure analog vinyl (RCA Track ID),
 * Eversolo, Plex, and Music Assistant bridges can display a clean lower-third
 * placard and tint the TV's ambient accent rim to the current sleeve.
 *
 * Pure and zero-dependency so Node checks and browsers share one parser.
 */

export interface TvNowPlaying {
  title: string;
  artist: string;
  album: string;
  source: string;
  artworkUrl: string;
  palette: string[];
  playing: boolean;
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]+/g;
const HEX_COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHARS, ' ').trim().slice(0, maxLen);
}

function cleanArtworkUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 512);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export function normalizeTvPalette(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const s = item.trim();
      if (HEX_COLOR.test(s)) out.push(s);
    }
    if (out.length >= 3) break;
  }
  return out;
}

/** Validate an untrusted now-playing payload (postMessage, relay, or query JSON). */
export function parseTvNowPlaying(raw: unknown): TvNowPlaying | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const title = cleanText(obj.title, 120);
  if (!title) return null;
  const artist = cleanText(obj.artist, 120);
  const album = cleanText(obj.album, 120);
  const source = cleanText(obj.source, 24).toUpperCase() || 'STREAM';
  const artworkUrl = cleanArtworkUrl(obj.artworkUrl);
  const palette = normalizeTvPalette(obj.palette);
  const playing = obj.playing !== false;
  return { title, artist, album, source, artworkUrl, palette, playing };
}

/** Optional URL query seed (`?title=...&artist=...&source=VINYL`) for testing or LAN bridges. */
export function nowPlayingFromSearch(search: string): TvNowPlaying | null {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const title = params.get('title');
    if (!title) return null;
    const paletteRaw = params.get('palette');
    return parseTvNowPlaying({
      title,
      artist: params.get('artist') || '',
      album: params.get('album') || '',
      source: params.get('source') || 'STREAM',
      artworkUrl: params.get('art') || '',
      palette: paletteRaw ? paletteRaw.split(',') : [],
      playing: true,
    });
  } catch {
    return null;
  }
}
