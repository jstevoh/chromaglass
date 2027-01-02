import { useEffect, useSyncExternalStore } from 'react';
import { favorites, onFavorites, reloadFavorites, FAVORITES_KEY } from '../lib/favorites';

/**
 * The starred look ids (lib/favorites.ts), for whatever draws a star: the
 * component draws again when one is put on or taken off, here or in another
 * window of the app. The list is the store's own array, the same one until it
 * changes, which is what `useSyncExternalStore` asks of a snapshot.
 */
export function useFavorites(): readonly string[] {
  useEffect(() => {
    const heard = (e: StorageEvent) => { if (e.key === FAVORITES_KEY || e.key === null) reloadFavorites(); };
    window.addEventListener('storage', heard);
    return () => window.removeEventListener('storage', heard);
  }, []);
  return useSyncExternalStore(onFavorites, favorites, favorites);
}
