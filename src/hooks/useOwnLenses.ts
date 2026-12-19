import { useCallback, useSyncExternalStore } from 'react';
import { CUSTOM_LENSES_KEY, loadCustomLenses, saveCustomLenses, type OwnLens } from '../lib/lensFile';

/**
 * The shelf of own Lens Types (Pro, PLAN 31f-5), shared by every picker that
 * lists them: the Look panel's designer, the desk's Lens Type menu, the phone's
 * Lens sheet and the remote. One store in localStorage, read through
 * `useSyncExternalStore`, so a lens saved in the designer is in the desk's menu
 * on the same render, and one saved in another window of the same browser (the
 * projector window, the Mac app's second window) arrives by the `storage`
 * event, without any of the four holding a copy that could go stale.
 *
 * Why not state in App() like the custom liquids: the liquids are an input to
 * the solver's setup and App() hands them down; a lens shelf only feeds menus,
 * and the plate draws from `settings.lensOwn`, which carries the chosen lens
 * itself. Holding the shelf in App() would thread a list and a setter through
 * four components that already reach `lib/lensFile.ts` for its functions.
 */
const CHANGED = 'cg-own-lenses-changed';

let cachedText: string | null | undefined;
let cachedShelf: OwnLens[] = [];

function readText(): string | null {
  try { return localStorage.getItem(CUSTOM_LENSES_KEY); } catch { return null; }
}

/** The same array while the stored text is the same, as useSyncExternalStore needs. */
function snapshot(): OwnLens[] {
  const text = readText();
  if (text !== cachedText) {
    cachedText = text;
    cachedShelf = loadCustomLenses();
  }
  return cachedShelf;
}

const EMPTY: OwnLens[] = [];
const serverSnapshot = () => EMPTY;

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => { if (e.key === CUSTOM_LENSES_KEY || e.key === null) onChange(); };
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

/** The shelf, and a setter that stores the new shelf and tells every picker. */
export function useOwnLenses(): [OwnLens[], (next: readonly OwnLens[]) => void] {
  const shelf = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const setShelf = useCallback((next: readonly OwnLens[]) => {
    saveCustomLenses(next);
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [shelf, setShelf];
}
