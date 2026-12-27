// IndexedDB persistence for song maps and per-track evolution state.
// Everything is keyed by ISRC (or pseudo-ISRC for manually tagged tracks),
// so repeat listens need no server round-trip.

import { pseudoIsrc } from './evolution';
import { sameSong, type SongRef } from './songRef';
import { SavedPerformance, SongMap, TrackEvolutionState, TrackFingerprint } from './musicTypes';
import { withParsedLanes } from './automationLanes';

const DB_NAME = 'chromaglass-music';
const DB_VERSION = 3;
const SONG_MAPS = 'songMaps';
const TRACKS = 'tracks';
const FINGERPRINTS = 'fingerprints';
const PERFORMANCES = 'performances';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SONG_MAPS)) db.createObjectStore(SONG_MAPS, { keyPath: 'isrc' });
      if (!db.objectStoreNames.contains(TRACKS)) db.createObjectStore(TRACKS, { keyPath: 'isrc' });
      if (!db.objectStoreNames.contains(FINGERPRINTS)) db.createObjectStore(FINGERPRINTS, { keyPath: 'isrc' });
      if (!db.objectStoreNames.contains(PERFORMANCES)) db.createObjectStore(PERFORMANCES, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

/**
 * One request in a transaction of its own. A read answers with the request; a
 * write answers when its transaction has committed, because a browser reports
 * a full disk there: the request succeeds, the commit is then refused, and the
 * record is not kept. Answering at the request said "saved" for a song that
 * was gone (PLAN 54n-2e).
 */
function txRequest<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    if (mode === 'readonly') req.onsuccess = () => resolve(req.result as T);
    else tx.oncomplete = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
    tx.onabort = () => reject(tx.error ?? req.error ?? new Error('the write was not kept'));
  }));
}

export async function getSongMap(isrc: string): Promise<SongMap | undefined> {
  try {
    const map = await txRequest<SongMap | undefined>(SONG_MAPS, 'readonly', s => s.get(isrc));
    // Lanes from a show kit are read as untrusted on the way out (PLAN 34e).
    return map ? withParsedLanes(map) : map;
  }
  catch (e) { console.warn('musicDb.getSongMap failed', e); return undefined; }
}

/** Each `put` answers whether the record is on the disk, and never throws: a restore counts them (54n-2e). */
export async function putSongMap(map: SongMap): Promise<boolean> {
  try { await txRequest(SONG_MAPS, 'readwrite', s => s.put(map)); return true; }
  catch (e) { console.warn('musicDb.putSongMap failed', e); return false; }
}

export async function getTrackState(isrc: string): Promise<TrackEvolutionState | undefined> {
  try { return await txRequest<TrackEvolutionState | undefined>(TRACKS, 'readonly', s => s.get(isrc)); }
  catch (e) { console.warn('musicDb.getTrackState failed', e); return undefined; }
}

export async function putTrackState(state: TrackEvolutionState): Promise<boolean> {
  try { await txRequest(TRACKS, 'readwrite', s => s.put(state)); return true; }
  catch (e) { console.warn('musicDb.putTrackState failed', e); return false; }
}

export async function getAllTrackStates(): Promise<TrackEvolutionState[]> {
  try { return await txRequest<TrackEvolutionState[]>(TRACKS, 'readonly', s => s.getAll()); }
  catch (e) { console.warn('musicDb.getAllTrackStates failed', e); return []; }
}

export async function putFingerprint(fp: TrackFingerprint): Promise<boolean> {
  try { await txRequest(FINGERPRINTS, 'readwrite', s => s.put(fp)); return true; }
  catch (e) { console.warn('musicDb.putFingerprint failed', e); return false; }
}

export async function getAllFingerprints(): Promise<TrackFingerprint[]> {
  try { return await txRequest<TrackFingerprint[]>(FINGERPRINTS, 'readonly', s => s.getAll()); }
  catch (e) { console.warn('musicDb.getAllFingerprints failed', e); return []; }
}

export async function hasFingerprint(isrc: string): Promise<boolean> {
  try { return (await txRequest<number>(FINGERPRINTS, 'readonly', s => s.count(isrc))) > 0; }
  catch { return false; }
}

export async function putPerformance(p: SavedPerformance): Promise<boolean> {
  try { await txRequest(PERFORMANCES, 'readwrite', s => s.put(p)); return true; }
  catch (e) { console.warn('musicDb.putPerformance failed', e); return false; }
}

export async function getAllPerformances(): Promise<SavedPerformance[]> {
  try { return await txRequest<SavedPerformance[]>(PERFORMANCES, 'readonly', s => s.getAll()); }
  catch (e) { console.warn('musicDb.getAllPerformances failed', e); return []; }
}

export async function deletePerformance(id: string): Promise<void> {
  try { await txRequest(PERFORMANCES, 'readwrite', s => s.delete(id)); }
  catch (e) { console.warn('musicDb.deletePerformance failed', e); }
}

export async function getAllSongMaps(): Promise<SongMap[]> {
  try { return await txRequest<SongMap[]>(SONG_MAPS, 'readonly', s => s.getAll()); }
  catch (e) { console.warn('musicDb.getAllSongMaps failed', e); return []; }
}

export async function deleteSongMap(isrc: string): Promise<void> {
  try { await txRequest(SONG_MAPS, 'readwrite', s => s.delete(isrc)); }
  catch (e) { console.warn('musicDb.deleteSongMap failed', e); }
}

export async function deleteFingerprint(isrc: string): Promise<void> {
  try { await txRequest(FINGERPRINTS, 'readwrite', s => s.delete(isrc)); }
  catch (e) { console.warn('musicDb.deleteFingerprint failed', e); }
}

/**
 * Find every stored ISRC (real or `LOCAL-…` pseudo-ISRC) that refers to `song`
 * across any records read from IndexedDB. Matching both `isrc` and normalised
 * title + artist lets "Hear it again" clear a pre-28h-9 map and its
 * fingerprint even when the song show was added by hand with no `isrc`.
 */
export function matchingSongIsrcs(
  song: SongRef,
  records: readonly { isrc: string; title?: string; artist?: string }[],
): string[] {
  const isrcs = new Set<string>();
  if (song.isrc) isrcs.add(song.isrc);
  if (song.title.trim() && song.artist.trim()) isrcs.add(pseudoIsrc(song.artist, song.title));
  for (const r of records) {
    if (!r.isrc || !r.title || !r.artist) continue;
    if (
      sameSong(song, { title: r.title, artist: r.artist, isrc: r.isrc }) ||
      (r.isrc.startsWith('LOCAL-') && sameSong({ title: song.title, artist: song.artist }, { title: r.title, artist: r.artist }))
    ) {
      isrcs.add(r.isrc);
    }
  }
  return [...isrcs];
}

/** Whether IndexedDB currently holds a stored map or fingerprint for `song`. */
export async function hasSongMemory(song: SongRef): Promise<boolean> {
  const [maps, fps, tracks] = await Promise.all([getAllSongMaps(), getAllFingerprints(), getAllTrackStates()]);
  const isrcs = new Set(matchingSongIsrcs(song, [...maps, ...fps, ...tracks]));
  return maps.some(m => isrcs.has(m.isrc)) || fps.some(f => isrcs.has(f.isrc));
}

/**
 * Forget `song`'s stored map and fingerprint so the next play records and maps
 * it afresh (PLAN 28h-11). Returns every matched ISRC cleared; other songs'
 * maps and fingerprints are untouched.
 */
export async function forgetSongMemory(song: SongRef): Promise<string[]> {
  const [maps, fps, tracks] = await Promise.all([getAllSongMaps(), getAllFingerprints(), getAllTrackStates()]);
  const isrcs = matchingSongIsrcs(song, [...maps, ...fps, ...tracks]);
  if (isrcs.length === 0) return [];
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([SONG_MAPS, FINGERPRINTS], 'readwrite');
      const mapStore = tx.objectStore(SONG_MAPS);
      const fpStore = tx.objectStore(FINGERPRINTS);
      for (const isrc of isrcs) {
        mapStore.delete(isrc);
        fpStore.delete(isrc);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return isrcs;
  } catch (e) {
    console.warn('musicDb.forgetSongMemory failed', e);
    return [];
  }
}
