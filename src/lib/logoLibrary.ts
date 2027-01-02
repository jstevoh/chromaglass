/**
 * Saved Logo Library: persistent list of logos users can load onto the wall,
 * Logo Stencil, or Logo Reveal with a single click — no OS file picker needed
 * mid-show.
 *
 * Pre-seeded with built-in marks (School of Rock and ChromaGlass). Any image
 * uploaded via "Load a mark" is automatically stored in IndexedDB (with a
 * localStorage fallback when IDB is unavailable) so it stays ready across
 * sessions in both the browser and the native Mac app.
 */
import { MARK_URL } from '../brand';

export const SCHOOL_OF_ROCK_LOGO_URL = new URL('../assets/school-of-rock-logo.png', import.meta.url).href;

export interface SavedLogo {
  id: string;
  name: string;
  /** Asset URL (built-in) or data: URL (user-saved). */
  src: string;
  addedAt: number;
  builtIn?: boolean;
}

export const BUILTIN_LOGOS: readonly SavedLogo[] = [
  { id: 'builtin:school-of-rock', name: 'School of Rock', src: SCHOOL_OF_ROCK_LOGO_URL, addedAt: 0, builtIn: true },
  { id: 'builtin:chromaglass', name: 'ChromaGlass', src: MARK_URL, addedAt: 1, builtIn: true },
];

const DB_NAME = 'chromaglass-logo-library';
const DB_VERSION = 1;
const STORE_NAME = 'logos';
const FALLBACK_KEY = 'chromaglass-saved-logos-v1';
const ACTIVE_KEY = 'chromaglass-active-logo-id-v1';

const listeners = new Set<() => void>();
const fileOrigin = new WeakMap<File, string>();
let activeLogoId: string | null = readStorage(ACTIVE_KEY);

function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, val: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (val === null) localStorage.removeItem(key);
    else localStorage.setItem(key, val);
  } catch {
    // storage quota or private mode
  }
}

function notify(): void {
  for (const fn of listeners) {
    try { fn(); } catch { /* ignore subscriber error */ }
  }
}

export function subscribeLogoLibrary(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function getActiveLogoId(): string | null {
  return activeLogoId;
}

export function setActiveLogoId(id: string | null): void {
  if (activeLogoId === id) return;
  activeLogoId = id;
  writeStorage(ACTIVE_KEY, id);
  notify();
}

export function tagLibraryFile(file: File, id: string): File {
  fileOrigin.set(file, id);
  return file;
}

export function getLibraryFileId(file: File): string | undefined {
  return fileOrigin.get(file);
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function loadFallback(): SavedLogo[] {
  const raw = readStorage(FALLBACK_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is SavedLogo =>
      x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.src === 'string');
  } catch {
    return [];
  }
}

function saveFallback(items: SavedLogo[]): void {
  writeStorage(FALLBACK_KEY, JSON.stringify(items));
}

async function listCustomLogos(): Promise<SavedLogo[]> {
  const db = await openDb();
  if (!db) return loadFallback();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (Array.isArray(req.result) ? req.result : []) as SavedLogo[];
        rows.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
        resolve(rows);
      };
      req.onerror = () => resolve(loadFallback());
    } catch {
      resolve(loadFallback());
    }
  });
}

export async function listSavedLogos(): Promise<SavedLogo[]> {
  const custom = await listCustomLogos();
  return [...BUILTIN_LOGOS, ...custom];
}

export function cleanLogoName(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return base || 'Saved Logo';
}

let nextLogoSeq = 0;

export async function saveLogoDataUrl(rawName: string, dataUrl: string): Promise<SavedLogo> {
  const name = cleanLogoName(rawName);
  const existing = await listCustomLogos();
  const match = existing.find((item) => item.src === dataUrl);
  if (match) {
    setActiveLogoId(match.id);
    return match;
  }
  const now = Date.now();
  const entry: SavedLogo = {
    id: `logo:${now.toString(36)}-${(++nextLogoSeq).toString(36)}`,
    name,
    src: dataUrl,
    addedAt: now,
  };
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } else {
    saveFallback([entry, ...existing]);
  }
  activeLogoId = entry.id;
  writeStorage(ACTIVE_KEY, entry.id);
  notify();
  return entry;
}

export async function deleteSavedLogo(id: string): Promise<void> {
  if (id.startsWith('builtin:')) return;
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } else {
    saveFallback(loadFallback().filter((item) => item.id !== id));
  }
  if (activeLogoId === id) {
    activeLogoId = null;
    writeStorage(ACTIVE_KEY, null);
  }
  notify();
}

export async function savedLogoToFile(logo: SavedLogo): Promise<File> {
  const res = await fetch(logo.src);
  if (!res.ok) throw new Error(`Failed to load saved logo (${res.status})`);
  const blob = await res.blob();
  const mime = blob.type || (logo.src.endsWith('.svg') ? 'image/svg+xml' : 'image/png');
  const ext = mime.includes('svg') ? 'svg' : mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
  const file = new File([blob], `${logo.name}.${ext}`, { type: mime });
  return tagLibraryFile(file, logo.id);
}
