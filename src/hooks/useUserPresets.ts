import { useCallback, useState } from 'react';
import type { VisualizerSettings } from '../types';
import type { Preset } from '../presets';
import type { SongRef } from '../lib/songRef';
import { fileText, madeFromInput, withMade } from '../lib/strangerFile.ts';
import { askMadeExport } from '../lib/madeExport.ts';
import {
  UserPreset, downloadText, loadUserPresets, makeUserPreset, parsePresetFile, presetFileName,
  saveUserPresets, serializePreset, isUserPresetId, USER_PRESETS_KEY,
} from '../lib/userPresets';
import { registerSavedPresetOrigin } from '../lib/plateAreas';
import { useCloudSyncReload } from '../lib/cloudSyncApp';
import { forgetThumb } from '../lib/lookThumbs';

/**
 * The projectionist's own presets: kept in the browser so they are there next
 * time, saved to files so they can be kept and shared, loaded from files
 * others made. Separate from the built-ins in every way but the menu.
 */
export function useUserPresets() {
  const [presets, setPresets] = useState<UserPreset[]>(() => loadUserPresets());
  useCloudSyncReload({ [USER_PRESETS_KEY]: () => setPresets(loadUserPresets()) });

  const persist = useCallback((next: UserPreset[]) => {
    setPresets(next);
    saveUserPresets(next);
  }, []);

  const upsert = useCallback((p: UserPreset) => {
    registerSavedPresetOrigin(p.id, p.fromPreset);
    setPresets((prev) => {
      const next = prev.some((q) => q.id === p.id) ? prev.map((q) => (q.id === p.id ? p : q)) : [...prev, p];
      saveUserPresets(next);
      return next;
    });
  }, []);

  /**
   * Snapshot the current look as a **new** saved look. Save as, in other words.
   *
   * No longer hands a file over as a side effect. Saving and exporting are two
   * different intentions — one keeps your work where you can get back to it,
   * the other produces something to send someone — and doing both on one
   * button meant every save put a file in Downloads whether or not anybody
   * wanted one, while there was no way at all to save over the look you were
   * already working on. `exportPreset` is the file.
   */
  const saveCurrent = useCallback((name: string, description: string, settings: VisualizerSettings, contract: number[] | null, injectStyles: string[] | null, liquids: string[] | null = null, song: SongRef | null = null, _rides: string[] | null = null, fromPreset: string | null = null): UserPreset => {
    const p = makeUserPreset(name, description, settings, contract, injectStyles, liquids, song, fromPreset);
    upsert(p);
    return p;
  }, [upsert]);

  /** Save over a look that already exists, keeping its id, name and song. */
  const saveOver = useCallback((id: string, settings: VisualizerSettings, contract: number[] | null, injectStyles: string[] | null, liquids: string[] | null = null, _rides: string[] | null = null, fromPreset?: string | null): UserPreset | null => {
    const existing = loadUserPresets().find(p => p.id === id);
    if (!existing) return null;
    // `null` is how the caller says "none"; the stored shape says `undefined`
    // for the same thing, and a saved look read back does `?? null` anyway.
    // Writing null under an optional field meant two spellings of absent in
    // the same file, which strict mode is what finally said out loud.
    const nextFrom = fromPreset !== undefined
      ? (typeof fromPreset === 'string' && fromPreset.trim() && !isUserPresetId(fromPreset.trim()) ? fromPreset.trim() : undefined)
      : existing.fromPreset;
    const p: UserPreset = {
      ...existing, settings,
      contract: contract ?? undefined,
      injectStyles: injectStyles ?? undefined,
      liquids: liquids ?? undefined,
      fromPreset: nextFrom,
    };
    upsert(p);
    // Saved over, it looks different: photograph it again (lib/lookThumbs.ts).
    forgetThumb(id);
    return p;
  }, [upsert]);

  const exportPreset = useCallback((p: UserPreset) => {
    askMadeExport({
      title: 'Export look',
      initial: p.made,
      onExport: (draft) => {
        const next = withMade(p, madeFromInput(draft, p.made));
        downloadText(presetFileName(next), serializePreset(next));
      },
    });
  }, []);

  const importFile = useCallback(async (file: File): Promise<UserPreset> => {
    const p = parsePresetFile(await fileText(file));
    upsert(p);
    return p;
  }, [upsert]);

  const remove = useCallback((id: string) => {
    registerSavedPresetOrigin(id, null);
    setPresets((prev) => { const next = prev.filter((p) => p.id !== id); saveUserPresets(next); return next; });
    forgetThumb(id);
  }, []);

  return { presets, upsert, saveCurrent, saveOver, exportPreset, importFile, remove, persist };
}

/** A user preset in the shape the menus and the sequencer already understand. */
export const asPreset = (p: UserPreset): Preset => ({
  id: p.id,
  name: p.name,
  description: p.description ?? 'A saved preset',
  settings: p.settings,
});
