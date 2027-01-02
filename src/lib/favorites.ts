/**
 * The looks a person has starred (PLAN 14z-7).
 *
 * The owner asked (2027-01-01) for what Synesthesia and MilkDrop both have:
 * star the looks you love, then let the app move through them by itself. The
 * second half is lib/shuffle.ts; this is the first, the list of stars.
 *
 * It is a list of look ids, shipped and saved alike, newest last, kept on this
 * device under one storage key. It is not a setting: a look does not carry it,
 * a set does not carry it and a fade does not touch it, for the reason the
 * saved looks themselves are not settings. It is the person's, not the show's.
 *
 * Why a store here and not state in `App()`. Three places draw a star (the
 * desk's Looks grid, the phone's Looks sheet, the Sound sheet's count) and one
 * reads the list (the shuffle), and between them and `App()` lie the desk's and
 * the phone's props, through two files that are at their size ceilings
 * (`npm run sizes`: App.tsx and PhoneStage.tsx may not grow). A prop threaded
 * through both is bytes neither can take, so the list is held here, once, and
 * whoever draws it subscribes (`hooks/useFavorites.ts`). lib/padPicture.ts and
 * app/songCue.ts hold theirs for the same reason. There is still one owner:
 * nothing else keeps a copy.
 *
 * An id that no longer names a look (a saved look deleted, a pack this copy
 * lost) stays in the list and is simply not picked: `favoritePool` keeps only
 * what is in the pool it is handed, so a star comes back with its look.
 */
export const FAVORITES_KEY = 'chromaglass-favorites';
/** A list is a person's, not a library's: more than this and a stored value is someone else's file. */
export const FAVORITES_MAX = 500;

let ids: readonly string[] | null = null;
const heard = new Set<() => void>();

const clean = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v !== 'string' || !v || v.length > 120 || out.includes(v)) continue;
    out.push(v);
    if (out.length >= FAVORITES_MAX) break;
  }
  return out;
};

function load(): readonly string[] {
  try { return clean(JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]')); } catch { return []; }
}

/** The starred look ids, newest last. The same array until the list changes, so a subscriber can compare it. */
export function favorites(): readonly string[] { return (ids ??= load()); }

export const isFavorite = (id: string): boolean => favorites().includes(id);

function set(next: readonly string[]): void {
  ids = next;
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(next)); } catch { /* storage unavailable: kept for this visit */ }
  for (const fn of heard) fn();
}

/** Star a look, or take its star off. Answers whether it is starred now. */
export function toggleFavorite(id: string): boolean {
  const now = favorites();
  if (now.includes(id)) { set(now.filter(v => v !== id)); return false; }
  if (!id || now.length >= FAVORITES_MAX) return false;
  set([...now, id]);
  return true;
}

/** Hear every change to the list; the answer stops hearing. */
export function onFavorites(fn: () => void): () => void {
  heard.add(fn);
  return () => { heard.delete(fn); };
}

/**
 * Another window of the app changed the list (the desk on the laptop and the
 * wall's window share one storage): read it again. Called from the `storage`
 * event by the hook, and by the checks after they write the key themselves.
 */
export function reloadFavorites(): void {
  const next = load();
  const now = favorites();
  if (next.length === now.length && next.every((v, i) => v === now[i])) return;
  ids = next;
  for (const fn of heard) fn();
}

/** The looks of `pool` that are starred, in the pool's own order. */
export function favoritePool<T extends { id: string }>(pool: readonly T[], starred: readonly string[] = favorites()): T[] {
  if (!starred.length) return [];
  const on = new Set(starred);
  return pool.filter(p => on.has(p.id));
}
