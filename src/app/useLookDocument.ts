import { useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { useUserPresets } from '../hooks/useUserPresets';
import type { SongRef } from '../lib/songRef';
import { isUserPresetId } from '../lib/userPresets';
import type { VisualizerSettings } from '../types';

export interface LookDocumentDeps {
  visualizerRef: RefObject<LiquidVisualizerHandle | null>;
  getSettings: () => VisualizerSettings;
  userPresets: ReturnType<typeof useUserPresets>;
  currentSong: SongRef | null;
  pinnedPresetId: string | null;
  setPinnedPresetId: Dispatch<SetStateAction<string | null>>;
  setToast: (msg: string) => void;
  openSaveSheet: (on: boolean) => void;
}

/**
 * The open saved look (`docId`, `docDirty`) and the save / overwrite / delete
 * actions shared by the desk's Save sheet and the phone's save forms.
 */
export function useLookDocument({
  visualizerRef,
  getSettings,
  userPresets,
  currentSong,
  pinnedPresetId,
  setPinnedPresetId,
  setToast,
  openSaveSheet,
}: LookDocumentDeps) {
  const [docId, setDocId] = useState<string | null>(null);
  const [docDirty, setDocDirty] = useState(false);

  const originPreset = (): string | null => {
    if (!pinnedPresetId) return null;
    if (!isUserPresetId(pinnedPresetId)) return pinnedPresetId;
    return userPresets.presets.find(p => p.id === pinnedPresetId)?.fromPreset ?? null;
  };

  const saveCurrentPreset = (name: string, description: string, forSong = false) => {
    const plate = visualizerRef.current?.describePlate();
    const p = userPresets.saveCurrent(
      name, description, getSettings(),
      plate?.contract ?? null, plate?.injectStyles ?? null, plate?.liquids ?? null,
      forSong ? currentSong : null,
      null,
      originPreset(),
    );
    setPinnedPresetId(p.id);
    setDocId(p.id);
    setDocDirty(false);
    setToast(`Saved “${p.name}”`);
  };

  const replacePresetById = (id: string): boolean => {
    const plate = visualizerRef.current?.describePlate();
    const saved = userPresets.saveOver(
      id, getSettings(),
      plate?.contract ?? null, plate?.injectStyles ?? null, plate?.liquids ?? null,
      null,
      originPreset(),
    );
    if (!saved) { setToast('That preset is gone; save it under a name'); return false; }
    setPinnedPresetId(saved.id);
    setDocId(saved.id);
    setDocDirty(false);
    setToast(`Saved over “${saved.name}”`);
    return true;
  };

  const replaceLookById = (id: string, name: string, description = '', forSong = false) => {
    if (!replacePresetById(id)) saveCurrentPreset(name, description, forSong);
  };

  const replaceLook = () => {
    if (!docId) { openSaveSheet(true); return; }
    if (!replacePresetById(docId)) { setDocId(null); openSaveSheet(true); }
    else openSaveSheet(false);
  };

  const deleteSavedLook = (id: string) => {
    userPresets.remove(id);
    if (docId === id) setDocId(null);
  };

  return {
    docId, setDocId, docDirty, setDocDirty,
    saveCurrentPreset, replacePresetById, replaceLookById, replaceLook, deleteSavedLook,
  };
}
