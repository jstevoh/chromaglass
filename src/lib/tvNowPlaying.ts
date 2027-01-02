/**
 * Audiophile Now-Playing, Recording-Specific Sleeve Pressing, Rotating Per-Spin
 * Discovery Snippets, and Click-In Dossier model for `/tv` (`TvDisplay.tsx`),
 * shared with ChromaGlass Lamp CG-L1 so pure analog vinyl (RCA Track ID),
 * Eversolo, Plex, and Music Assistant bridges can display a borderless Google TV
 * broadcast lower-third, match album art to the specific recording/pressing,
 * surface a fresh listening snippet on every spin, and open a full dossier.
 *
 * Pure and zero-dependency so Node checks and browsers share one parser.
 */

export interface TvPressing {
  label: string;
  catalogNumber: string;
  country: string;
  year: string;
  mbReleaseId: string;
  matchKind: string;
  pressingTag: string;
  artworkUrl: string;
  fallbackArtworkUrl: string;
}

export interface TvSnippet {
  angle: string;
  text: string;
  detail: string;
}

export interface TvCraftPerson {
  name: string;
  roles: string[];
  bio: string;
}

export interface TvDossier {
  linerNote: string;
  albumStory: string;
  artistNote: string;
  recordingNotes: string;
  gear: string[];
  craftPeople: TvCraftPerson[];
  members: string[];
}

export interface TvNowPlaying {
  title: string;
  artist: string;
  album: string;
  source: string;
  year: string;
  artworkUrl: string;
  palette: string[];
  playing: boolean;
  tvHook: string;
  snippetAngle: string;
  spinLabel: string;
  playCount: number;
  snippets: TvSnippet[];
  craftCredits: string[];
  pressing: TvPressing | null;
  dossier: TvDossier | null;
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

function cleanStringList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const s = cleanText(item, maxLen);
    if (s) out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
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

function parsePressing(raw: unknown, fallbackYear: string): TvPressing | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;
  const label = cleanText(p.label, 80);
  const catalogNumber = cleanText(p.catalogNumber, 48);
  const country = cleanText(p.country, 12);
  const year = cleanText(p.year, 8) || fallbackYear;
  const mbReleaseId = cleanText(p.mbReleaseId, 64);
  const matchKind = cleanText(p.matchKind, 32);
  const releaseArt = mbReleaseId
    ? `https://coverartarchive.org/release/${encodeURIComponent(mbReleaseId)}/front-500`
    : '';
  const artworkUrl = cleanArtworkUrl(p.artworkUrl) || releaseArt;
  const fallbackArtworkUrl = cleanArtworkUrl(p.fallbackArtworkUrl);
  const labelShort = label.replace(/\s*Records$/i, '').split('/')[0].trim();
  const pressingTag = cleanText(p.pressingTag, 64)
    || [labelShort, catalogNumber].filter(Boolean).join(' ');
  if (!label && !catalogNumber && !mbReleaseId && !artworkUrl && !pressingTag) return null;
  return {
    label,
    catalogNumber,
    country,
    year,
    mbReleaseId,
    matchKind: matchKind || (mbReleaseId ? 'specific-release' : 'album-master'),
    pressingTag,
    artworkUrl,
    fallbackArtworkUrl,
  };
}

function parseSnippets(raw: unknown, fallbackHook: string, fallbackAngle: string): TvSnippet[] {
  const out: TvSnippet[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const text = cleanText(o.text, 220);
      if (!text) continue;
      out.push({
        angle: cleanText(o.angle, 36).toUpperCase() || 'STUDIO CRAFT',
        text,
        detail: cleanText(o.detail, 420),
      });
      if (out.length >= 7) break;
    }
  }
  if (out.length === 0 && fallbackHook) {
    out.push({ angle: fallbackAngle || 'STUDIO CRAFT', text: fallbackHook, detail: fallbackHook });
  }
  return out;
}

function parseDossier(raw: unknown, obj: Record<string, unknown>): TvDossier | null {
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw))
    ? (raw as Record<string, unknown>)
    : obj;
  const linerNote = cleanText(src.linerNote, 480);
  const albumStory = cleanText(src.albumStory, 420);
  const artistNote = cleanText(src.artistNote, 360);
  const recordingNotes = cleanText(src.recordingNotes, 640);
  const gear = cleanStringList(src.gear, 8, 64);
  const members = cleanStringList(src.members, 10, 64);
  const craftPeople: TvCraftPerson[] = [];
  if (Array.isArray(src.craftPeople)) {
    for (const cp of src.craftPeople) {
      if (!cp || typeof cp !== 'object') continue;
      const o = cp as Record<string, unknown>;
      const name = cleanText(o.name, 72);
      if (!name) continue;
      craftPeople.push({
        name,
        roles: cleanStringList(o.roles, 4, 36),
        bio: cleanText(o.bio, 360),
      });
      if (craftPeople.length >= 6) break;
    }
  }
  if (!linerNote && !albumStory && !artistNote && !recordingNotes && gear.length === 0 && craftPeople.length === 0 && members.length === 0) {
    return null;
  }
  return { linerNote, albumStory, artistNote, recordingNotes, gear, craftPeople, members };
}

/** Prefer the specific recording/pressing Cover Art Archive sleeve when matched. */
export function resolveTvSleeveUrl(np: TvNowPlaying | null): string {
  if (!np) return '';
  if (np.pressing?.matchKind === 'specific-release' && np.pressing.artworkUrl) {
    return np.pressing.artworkUrl;
  }
  return np.artworkUrl || np.pressing?.artworkUrl || np.pressing?.fallbackArtworkUrl || '';
}

/** Pick a rotating fresh listening snippet for a track given its current spin count / step offset. */
export function rotateTvSnippet(
  np: TvNowPlaying | null,
  spinCount = 1,
  stepOffset = 0,
): { angle: string; text: string; index: number; total: number; spinLabel: string } | null {
  if (!np) return null;
  const list = np.snippets.length > 0
    ? np.snippets
    : (np.tvHook ? [{ angle: np.snippetAngle || 'STUDIO CRAFT', text: np.tvHook, detail: '' }] : []);
  if (list.length === 0) return null;
  const safeSpin = Math.max(1, Math.floor(spinCount || np.playCount || 1));
  const idx = ((safeSpin - 1 + stepOffset) % list.length + list.length) % list.length;
  const chosen = list[idx];
  return {
    angle: chosen.angle,
    text: chosen.text,
    index: idx,
    total: list.length,
    spinLabel: `SPIN ${safeSpin} · ${chosen.angle}`,
  };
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
  const year = cleanText(obj.year, 8);
  const artworkUrl = cleanArtworkUrl(obj.artworkUrl);
  const palette = normalizeTvPalette(obj.palette);
  const playing = obj.playing !== false;

  const ln = (obj.linerNote && typeof obj.linerNote === 'object' && !Array.isArray(obj.linerNote))
    ? (obj.linerNote as Record<string, unknown>)
    : null;
  const tvHook = cleanText(obj.tvHook ?? ln?.tvHook, 220);
  const snippetAngle = cleanText(obj.snippetAngle ?? ln?.snippetAngle, 36).toUpperCase() || 'STUDIO CRAFT';
  const playCountRaw = Number(obj.playCount ?? ln?.playCount ?? 1);
  const playCount = Number.isFinite(playCountRaw) && playCountRaw >= 1 ? Math.floor(playCountRaw) : 1;
  const spinLabel = cleanText(obj.spinLabel ?? ln?.spinLabel, 64);
  const snippets = parseSnippets(obj.snippets ?? ln?.snippets, tvHook, snippetAngle);
  const craftCredits = cleanStringList(obj.craftCredits ?? ln?.craftCredits, 5, 64);
  const pressing = parsePressing(obj.pressing ?? ln?.pressing, year);
  const dossier = parseDossier(obj.dossier ?? ln, obj);

  return {
    title,
    artist,
    album,
    source,
    year: year || pressing?.year || '',
    artworkUrl: artworkUrl || pressing?.artworkUrl || '',
    palette,
    playing,
    tvHook,
    snippetAngle,
    spinLabel,
    playCount,
    snippets,
    craftCredits,
    pressing,
    dossier,
  };
}

/** Optional URL query seed (`?title=...&artist=...&source=VINYL`) for testing or LAN bridges. */
export function nowPlayingFromSearch(search: string): TvNowPlaying | null {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const title = params.get('title');
    if (!title) return null;
    const paletteRaw = params.get('palette');
    const craftRaw = params.get('craft');
    const releaseId = params.get('releaseId') || '';
    const pressingLabel = params.get('label') || '';
    const catNo = params.get('cat') || '';
    return parseTvNowPlaying({
      title,
      artist: params.get('artist') || '',
      album: params.get('album') || '',
      source: params.get('source') || 'STREAM',
      year: params.get('year') || '',
      artworkUrl: params.get('art') || '',
      palette: paletteRaw ? paletteRaw.split(',') : [],
      tvHook: params.get('hook') || '',
      snippetAngle: params.get('angle') || '',
      craftCredits: craftRaw ? craftRaw.split('|') : [],
      pressing: (releaseId || pressingLabel || catNo)
        ? { mbReleaseId: releaseId, label: pressingLabel, catalogNumber: catNo, year: params.get('year') || '' }
        : null,
      playing: true,
    });
  } catch {
    return null;
  }
}

/**
 * Whether a `message` event on `/tv` is from this show (PLAN 63-rev-tvmsg). The
 * page takes its placard and its night level from `postMessage`, and a review
 * found it took them from any window at all: a page at some other address that
 * opened `/tv` could put its own words and picture on the screen and leave the
 * night level it chose in the TV's storage. The senders that are ours (the app
 * at this address, the page itself, a TV shell that runs a line of script
 * inside the page) all arrive with the page's own origin, so that is the whole
 * rule. An opaque origin is written `null` on both sides, and two of those are
 * not known to be the same place, so it is never ours. Pure, so `npm run tv`
 * puts the rule to the page and to this function alike.
 */
export function tvMessageIsOurs(origin: unknown, own: string): boolean {
  return typeof origin === 'string' && origin !== '' && origin !== 'null' && origin === own;
}
