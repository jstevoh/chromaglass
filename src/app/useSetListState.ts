import { useState, useRef, useCallback, type RefObject } from 'react';
import { type SetList, loadSetList, starterSet, loadSavedSets, storeSavedSets, saveSetList } from '../lib/setList';
import type { AlbumSheet } from '../lib/albumSheet';
import { PRESETS } from '../presets';
import { PALETTE } from '../constants';
import { PRESET_CONTRACTS } from '../presetPlate';
import { isUserPresetId, type UserPreset } from '../lib/userPresets';
import type { Cue } from '../components/desk/deskProps';
import type { ShowSequence } from '../lib/sequencer';
import { DEFAULT_FADE_SECONDS } from '../lib/lookFade';
import type { ShowIntervalHandle } from '../lib/showClock';
import type { VisualizerSettings } from '../types';
import type { ArmedLook } from './shared';

/**
 * The set list and the cue: the working set and the sets kept by name, the
 * armed look and the fade it goes over, how far a Go has got. The actions on
 * them are `useLookFades` (Go, Back, Revert) and `useSetActions` (the set's
 * own edits).
 */
export function useSetListState(userPresetsRef: RefObject<UserPreset[]>) {
  // ── Cue and Go ────────────────────────────────────────────────────
  //
  // `applyPreset` (in App) clears every layer and reseeds, which is what you want
  // while you are building a look and exactly what you do not want at 11pm
  // with the plate on a wall: the clear is a hard cut through near-black in
  // front of a room.
  //
  // So a look can also be *armed* and then faded in. The fade adopts the new
  // preset's dyes without touching the plate and walks the settings across
  // over a few seconds, so nothing is ever wiped. `npm run desk` drives a
  // whole fade and checks the stage never darkens; today's clearing path is
  // the control, and it fails that check by a mile.
  const [cued, setCued] = useState<ArmedLook | null>(null);
  /** The armed look, for the action handlers that are defined above the state they read. */
  const cuedRef = useRef(cued);
  cuedRef.current = cued;
  /*
    The set: the operator's own cue list (lib/setList.ts), and what the desk
    lists, in its order; each row arms its item. A first visit opens on the
    starter set, every look as an item that can be removed. It used to list
    every look whenever the set was empty, and those rows were not the set's,
    so nothing on the desk could be taken off it.
  */
  const [setList, setSetList] = useState<SetList>(() => loadSetList(() => starterSet(PRESETS.map(p => p.id))));
  /** Sets kept by name (the set menu's Save and Open). The working set above is kept on its own. */
  const [savedSets, setSavedSets] = useState<SetList[]>(loadSavedSets);
  const changeSaved = useCallback((f: (prev: SetList[]) => SetList[]) => {
    setSavedSets(prev => { const v = f(prev); storeSavedSets(v); return v; });
  }, []);
  const setListRef = useRef(setList);
  setListRef.current = setList;
  const changeSet = useCallback((next: SetList | ((prev: SetList) => SetList)) => {
    setSetList(prev => {
      const v = typeof next === 'function' ? next(prev) : next;
      saveSetList(v);
      return v;
    });
  }, []);
  /** The set item on stage, so its row reads live even when another row holds the same look. */
  const [liveItemId, setLiveItemId] = useState<string | null>(null);
  /** The desk's list as last drawn, for the keys and pads that step it. */
  const cuesRef = useRef<Cue[]>([]);
  /** The sequencer, from above where it is created (a set item can be a sequence). */
  const sequencerRef = useRef<{ startAt: (id: string, positionSec: number) => void; sequences: ShowSequence[] } | null>(null);
  const [fadeSeconds, setFadeSeconds] = useState<number>(DEFAULT_FADE_SECONDS);
  const [fading, setFading] = useState(0);        // 0..1 while a Go is running
  const [album, setAlbum] = useState<AlbumSheet | null>(null);
  const albumRef = useRef<AlbumSheet | null>(album);
  albumRef.current = album;
  const [albumTrack, setAlbumTrack] = useState<number>(0);
  const albumTrackRef = useRef<number>(albumTrack);
  albumTrackRef.current = albumTrack;

  // On a timer rather than requestAnimationFrame, for the same reason the
  // dimmer is: the laptop's window spends a show behind the projector's, and
  // a hidden tab stops animating. A Go fired from a MIDI pad while the
  // operator is watching the wall would otherwise freeze half-way through the
  // crossfade and stay there. (rAF also runs at the compositor's rate, which
  // on a machine with no GPU worth the name is under a frame a second —
  // the fade would arrive in three steps.)
  const lookFadeRef = useRef<ShowIntervalHandle | null>(null);
  /** The look before the last Go, so one step back is always available. */
  const previousLook = useRef<{ id: string | null; settings: VisualizerSettings } | null>(null);
  const liveItemIdRef = useRef<string | null>(null);
  liveItemIdRef.current = liveItemId;

  /**
   * The cue list: the looks, in order, each carrying two of its own dyes so a
   * row is recognisable without reading it. The live one is what is on the
   * wall; the next one is whatever is armed.
   */
  const swatchOf = useCallback((presetId: string | undefined): string => {
    const contract = !presetId ? null : isUserPresetId(presetId)
      ? userPresetsRef.current.find(u => u.id === presetId)?.contract
      : PRESET_CONTRACTS[presetId];
    const [a, b] = contract && contract.length
      ? [PALETTE[contract[0]]?.hex ?? '#666', PALETTE[contract[1] ?? contract[0]]?.hex ?? '#333']
      : ['#52525B', '#27272A'];
    return `linear-gradient(135deg, ${a}, ${b})`;
  }, [userPresetsRef]);

  return {
    cued, setCued, cuedRef, setList, setSetList, savedSets, setSavedSets, changeSaved, setListRef,
    changeSet, liveItemId, setLiveItemId, liveItemIdRef, cuesRef, sequencerRef, fadeSeconds, setFadeSeconds,
    fading, setFading, lookFadeRef, previousLook, swatchOf,
    album, setAlbum, albumRef, albumTrack, setAlbumTrack, albumTrackRef,
  };
}
