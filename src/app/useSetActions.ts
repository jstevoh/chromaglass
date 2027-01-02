import { useState, useCallback, useEffect, useRef, type RefObject, type Dispatch, type SetStateAction } from 'react';
import { type SetItemKind, setItemId, readSetListFile, withSavedSet, loadSavedSets, SETLIST_FILE_EXT, writeSetListFile, starterSet, moveItem, type SetList, type SetListShow } from '../lib/setList';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import type { SetAction, SetItemAction } from '../components/desk/deskProps';
import { downloadText, parseSequenceFile, sequenceFileName, serializeSequence, type UserPreset } from '../lib/userPresets';
import { askItemMadeExport } from '../lib/makerMemory';
import { madeHasVisible, withMade, type Made } from '../lib/strangerFile';
import { backUpShow, pickBackup } from '../lib/showKit';
import { APP_VERSION } from '../lib/appVersion';
import { PRESETS } from '../presets';
import type { ShowSequence } from '../lib/sequencer';
import type { SongRef } from '../lib/songRef';
import { fileText } from '../lib/strangerFile.ts';
import type { useUserPresets } from '../hooks/useUserPresets';
import type { useShowSequencer } from '../hooks/useShowSequencer';
import { setEditDoor } from './editNow';
import { readSetNow } from './setNow';
import { runningAddonIds } from './addonShelf';

/**
 * The set list's own edits: add an item, import a file into the set, the set
 * menu's Save, Open, Export and the show kit, and each item's menu (move,
 * remove, open, bind a sequence to a song).
 */
interface SetActionsDeps {
  changeSet: (next: SetList | ((prev: SetList) => SetList)) => void;
  userPresets: ReturnType<typeof useUserPresets>;
  sequencer: ReturnType<typeof useShowSequencer>;
  changeSaved: (f: (prev: SetList[]) => SetList[]) => void;
  setListRef: RefObject<SetList>;
  setLiveItemId: Dispatch<SetStateAction<string | null>>;
  userPresetsRef: RefObject<UserPreset[]>;
  sequencerRef: RefObject<{ startAt: (id: string, positionSec: number) => void; sequences: ShowSequence[]; } | null>;
  setShowSongs: Dispatch<SetStateAction<boolean>>;
  currentSong: SongRef | null;
  rideKeys: (keyof VisualizerSettings)[];
  settingsRef: RefObject<VisualizerSettings>;
  /** The room's settings, written as the panels write them: a set list file's show block (PLAN 37x-12e) switches the room through this, since no item and no look may carry a rig key. */
  updateSettings: (patch: Partial<VisualizerSettings>) => void;
}

/**
 * The strip as it stands: which ride controls are pinned, and where each one
 * is now (`dimmer` and `night` stay the room's). Shared by the set item menu's capture
 * and the assistant's `set_list_edit capture` (PLAN 44k-16b).
 */
function captureSetItemRides(
  rideKeys: readonly (keyof VisualizerSettings)[],
  settings: VisualizerSettings,
): { controls: Partial<Record<keyof VisualizerSettings, number>>; rides: (keyof VisualizerSettings)[] } {
  const controls: Partial<Record<keyof VisualizerSettings, number>> = {};
  for (const k of rideKeys) {
    const v = settings[k];
    if (typeof v === 'number' && k !== 'dimmer' && k !== 'night') controls[k] = v;
  }
  return { controls, rides: [...rideKeys] };
}

export function useSetActions({
  changeSet, userPresets, sequencer, changeSaved, setListRef, setLiveItemId, userPresetsRef,
  sequencerRef, setShowSongs, currentSong, rideKeys, settingsRef, updateSettings,
}: SetActionsDeps) {
  // ── The set's own edits ─────────────────────────────────────────
  const [addingToSet, setAddingToSet] = useState(false);
  const addToSet = useCallback((kind: SetItemKind, ref: string) => {
    changeSet(prev => ({ ...prev, items: [...prev.items, { id: setItemId(), kind, ref }] }));
  }, [changeSet]);
  /** A file into the set: a whole set list replaces it; a saved look or a sequence is one more item. */
  const importToSet = useCallback(async (file: File): Promise<{ summary: string; warnings: string[]; credits: { label: string; made: Made }[] }> => {
    const known = (k: string) => Object.hasOwn(DEFAULT_SETTINGS, k);
    const read = readSetListFile(await fileText(file), known);
    for (const p of read.presets) userPresets.upsert(p);
    for (const q of read.sequences) sequencer.upsertSequence(q);
    const whole = read.list.items.length > 1 || /setlist/i.test(file.name);
    if (whole) changeSet(read.list);
    else changeSet(prev => ({ ...prev, items: [...prev.items, ...read.list.items] }));
    const credits: { label: string; made: Made }[] = [];
    if (read.list.made && madeHasVisible(read.list.made)) credits.push({ label: read.list.name, made: read.list.made });
    for (const p of read.presets) if (p.made && madeHasVisible(p.made)) credits.push({ label: p.name, made: p.made });
    for (const q of read.sequences) if (q.made && madeHasVisible(q.made)) credits.push({ label: q.name, made: q.made });
    // The file's show block (PLAN 37x-12e): what it asks of the room, which is Logo keep today. It is the room's setting and
    // not the set's, so it goes to the settings and is said in the summary, so nobody finds the switch moved without a word.
    if (read.show) updateSettings(read.show);
    const room = read.show?.logoRevealKeep === undefined ? '' : ` Logo keep is now ${read.show.logoRevealKeep ? 'on' : 'off'} for this room.`;
    const n = read.list.items.length;
    return {
      summary: (whole ? `The set is now “${read.list.name}”: ${n} item${n === 1 ? '' : 's'}.` : `Added ${read.list.items[0].name ?? read.list.items[0].ref}.`) + room,
      warnings: read.warnings,
      credits,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changeSet]);
  const onSetAction = useCallback((a: SetAction, name?: string) => {
    if (a === 'import') setAddingToSet(true);
    else if (a === 'save') changeSaved(prev => withSavedSet(prev, setListRef.current));
    else if (a === 'open' && name) {
      const kept = loadSavedSets().find(x => x.name === name);
      if (kept) { changeSet({ name: kept.name, items: kept.items.map(i => ({ ...i })), ...(kept.made ? { made: kept.made } : {}) }); setLiveItemId(null); }
    } else if (a === 'delete' && name) changeSaved(prev => prev.filter(x => x.name !== name));
    else if (a === 'rename' && name?.trim()) changeSet(prev => ({ ...prev, name: name.trim() }));
    else if (a === 'new') { changeSet({ name: 'New set', items: [], emptied: true }); setLiveItemId(null); }
    else if (a === 'export') {
      const list = setListRef.current;
      const presets = userPresetsRef.current;
      const sequences = sequencerRef.current?.sequences ?? [];
      askItemMadeExport({
        title: 'Export set list',
        item: list,
        name: list.name,
        write: (next) => writeSetListFile(next, presets, sequences),
        download: (next, text) => downloadText(`${next.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'set'}${SETLIST_FILE_EXT}`, text),
        keep: (next) => changeSet(prev => withMade(prev, next.made)),
      });
    }
    // A whole backup needs no box: the file arrives. One short of its songs, or none at all, does (54n-2h).
    else if (a === 'export-show') void backUpShow(APP_VERSION).then(({ text, ok }) => { if (!ok) window.alert(text); });
    // The success needs no box: the page starts again with the show in it.
    else if (a === 'import-show') pickBackup((message, ok) => { if (!ok) window.alert(message); });
    else if (a === 'clear') { changeSet(starterSet(PRESETS.map(p => p.id))); setLiveItemId(null); }
    else if (a === 'song-shows') setShowSongs(true);
  }, [changeSet, changeSaved]);
  const onItemAction = useCallback((id: string, a: SetItemAction) => {
    changeSet(prev => {
      if (a === 'up' || a === 'down') return moveItem(prev, id, a === 'up' ? -1 : 1);
      if (a === 'remove') return { ...prev, items: prev.items.filter(i => i.id !== id) };
      return {
        ...prev,
        items: prev.items.map(i => {
          if (i.id !== id) return i;
          if (a === 'link-song') return currentSong ? { ...i, song: currentSong } : i;
          if (a === 'unlink-song') { const { song: _s, ...rest } = i; void _s; return rest; }
          if (a === 'keep-addons') {
            const running = runningAddonIds();
            if (running.length) return { ...i, addons: running };
            const { addons: _a, ...rest } = i; void _a; return rest;
          }
          return { ...i, ...captureSetItemRides(rideKeys, settingsRef.current) };
        }),
      };
    });
  }, [changeSet, currentSong, rideKeys]);

  const bindSequenceToSong = (seq: ShowSequence, song: SongRef | null) => {
    sequencer.upsertSequence({ ...seq, song: song ?? undefined });
  };

  const exportSequence = (seq: ShowSequence) => {
    const used = userPresetsRef.current.filter(p => seq.stages.some(st => st.presetId === p.id));
    askItemMadeExport({
      title: 'Export sequence',
      item: seq,
      name: seq.name,
      nobody: !!seq.builtIn,
      write: (next) => serializeSequence(next, used),
      download: (next, text) => downloadText(sequenceFileName(next), text),
      keep: seq.builtIn ? undefined : (next) => sequencer.upsertSequence(next),
    });
  };

  const importSequenceFile = async (file: File): Promise<{ sequence: ShowSequence; presets: UserPreset[]; warnings: string[] }> => {
    const parsed = parseSequenceFile(await fileText(file));
    for (const p of parsed.presets ?? []) userPresets.upsert(p);
    sequencer.upsertSequence(parsed.sequence);
    sequencer.setSelectedId(parsed.sequence.id);
    return { sequence: parsed.sequence, presets: parsed.presets ?? [], warnings: parsed.warnings ?? [] };
  };

  /*
    The owner's assistant builds the set and the sequences through the same
    writes as the set menu and the Sequences panel (app/editNow.ts, PLAN
    44k-16a). The door is set once and reads what changes through `live`, so
    a call never edits through the callbacks of a render gone by.
  */
  const live = useRef({ sequencer, userPresets, currentSong, rideKeys });
  live.current = { sequencer, userPresets, currentSong, rideKeys };
  useEffect(() => {
    setEditDoor({
      set: () => setListRef.current,
      changeSet: (next) => { setListRef.current = next; changeSet(next); },
      saved: () => readSetNow().saved,
      changeSaved: (next) => changeSaved(() => next),
      sequences: () => live.current.sequencer.sequences,
      putSequences: (user) => live.current.sequencer.putSequences(user),
      removeSequence: (id) => live.current.sequencer.removeSequence(id),
      select: (id) => live.current.sequencer.setSelectedId(id),
      selected: () => live.current.sequencer.selectedId,
      looks: () => [...PRESETS.map(p => ({ id: p.id, name: p.name, user: false })), ...userPresetsRef.current.map(p => ({ id: p.id, name: p.name, user: true }))],
      presets: () => userPresetsRef.current,
      upsertPreset: (p) => live.current.userPresets.upsert(p),
      song: () => live.current.currentSong,
      setLive: (id) => setLiveItemId(id),
      capture: () => captureSetItemRides(live.current.rideKeys, settingsRef.current),
      room: (show) => updateSettings(show),
      readRoom: () => ({
        base: settingsRef.current,
        show: { logoRevealKeep: settingsRef.current.logoRevealKeep } satisfies Required<SetListShow>,
      }),
    });
    return () => setEditDoor(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    addingToSet, setAddingToSet, addToSet, importToSet, onSetAction, onItemAction,
    bindSequenceToSong, importSequenceFile, exportSequence,
  };
}
