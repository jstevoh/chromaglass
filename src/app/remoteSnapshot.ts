import {
  diffRemoteState,
  type RemoteMessage,
  type RemoteState,
} from '../lib/remoteProtocol';
import { onAir, readLiveSetup, subscribeLiveSetup, useLiveShow } from '../lib/liveShow';
import { readStandby, subscribeStandby } from '../lib/liveStandby';
import { isUserPresetId } from '../lib/userPresets';
import { songLabel } from '../lib/songRef';
import { livePresetId, type Preset } from '../presets';
import type { LiquidType, VisualizerSettings } from '../types';
import type { MixSource } from '../lib/mixer';
import type { FadeWay } from '../lib/mixFade';
import type { useShowSequencer } from '../hooks/useShowSequencer';
import { readSound, subscribeSound } from './soundNow';
import { readPlayer, subscribePlayer } from './musicNow';
import { readEar, subscribeEar } from './earNow';
import { readRecord, subscribeRecord } from './recordNow';
import { readMedia, subscribeMedia } from './mediaNow';
import { readOutputs, subscribeOutputs } from './outputsNow';
import { readProjector, subscribeProjector } from './projectorNow';
import { readDesk, subscribeDesk } from './deskNow';
import { readTempo, subscribeTempo } from './tempoNow';
import { readSetNow, subscribeSet } from './setNow';
import { readScore, readScorePosition, readSongs, subscribeSongs } from './songShowNow';
import { readHelperLost, subscribeHelperLost } from '../components/plateMac';
import { readReadyReport, subscribeReadyReport } from './readyReport';

type LiveState = ReturnType<typeof useLiveShow>;

export interface RemoteSnapshotDeps {
  settings: VisualizerSettings;
  activePresetId: string | null;
  pinnedPresetId: string | null;
  isActive: boolean;
  isAutomated: boolean;
  overlaysVisible: boolean;
  trackName: string | null;
  seqStatus: ReturnType<typeof useShowSequencer>['status'];
  seqSequences: ReturnType<typeof useShowSequencer>['sequences'];
  seqSelectedId: string | null;
  allPresets: Preset[];
  blackout: boolean;
  recording: number | null;
  cuedPresetId: string | null;
  cuedName: string | null;
  fadeSeconds: number;
  undo: RemoteState['undo'];
  filmLoaded: boolean;
  markLoaded: boolean;
  rowFading: Partial<Record<MixSource, FadeWay>>;
  liveShow: LiveState;
  liquidTypes: LiquidType[];
  selectedLiquidId: string;
}

/**
 * Subscribe to every `*Now` and live store that feeds `RemoteState` outside
 * React's render inputs. Called only while a peer that reads full state (a
 * phone or the assistant) is connected, so idle shows pay zero subscriptions
 * and zero App re-renders.
 */
export function subscribeRemoteStores(listener: () => void): () => void {
  const unsubs = [
    subscribeLiveSetup(listener),
    subscribeStandby(listener),
    subscribeSound(listener),
    subscribePlayer(listener),
    subscribeEar(listener),
    subscribeRecord(listener),
    subscribeMedia(listener),
    subscribeOutputs(listener),
    subscribeProjector(listener),
    subscribeDesk(listener),
    subscribeTempo(listener),
    subscribeSet(listener),
    subscribeSongs(listener),
    subscribeHelperLost(listener),
    subscribeReadyReport(listener),
  ];
  return () => { for (const unsub of unsubs) unsub(); };
}

function sameRecord(
  a: Record<string, unknown> | null | undefined,
  b: Record<string, unknown> | null | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

/**
 * Stateful builder for the display's `RemoteState` snapshots and deltas.
 *
 * Caches derived lists (`presets`, `set`, `setList`, `songs`, `bench`,
 * `sequencer`, `live`) by their input references and shallow contents so a
 * settings glide or fader move never re-maps presets or set items, and keeps
 * a monotonic version number so late-connecting phones receive one full
 * snapshot and follow-ups carry only what changed.
 */
export function createRemoteSnapshotBuilder() {
  let version = 0;
  let lastSent: RemoteState | null = null;
  let lastV: number | null = null;

  let prevAllPresets: Preset[] | null = null;
  let cachedPresets: NonNullable<RemoteState['presets']> = [];

  let prevLiquidTypes: LiquidType[] | null = null;
  let prevLiquidId: string | null = null;
  let cachedBench: RemoteState['bench'] | undefined;

  let prevSeqRaw: RemoteSnapshotDeps['seqSequences'] | null = null;
  let cachedSeqList: NonNullable<NonNullable<RemoteState['sequencer']>['sequences']> = [];
  let prevSeqStagesRaw: RemoteSnapshotDeps['seqStatus']['stages'] | null = null;
  let cachedStages: NonNullable<RemoteState['sequencer']>['stages'] = [];
  let cachedSequencer: RemoteState['sequencer'] | undefined;

  let prevSetNow: ReturnType<typeof readSetNow> | null = null;
  let prevSetSeqs: RemoteSnapshotDeps['seqSequences'] | null = null;
  let prevSetPresets: Preset[] | null = null;
  let prevSetItemsRaw: ReturnType<typeof readSetNow>['list']['items'] | null = null;
  let cachedSetItems: NonNullable<RemoteState['set']>['items'] = [];
  let cachedSavedSets: NonNullable<NonNullable<RemoteState['set']>['saved']> = [];
  let prevSavedRaw: ReturnType<typeof readSetNow>['saved'] | null = null;
  let cachedSet: RemoteState['set'] | undefined;
  let prevSetListItemsRaw: ReturnType<typeof readSetNow>['list']['items'] | null = null;
  let cachedSetListItems: NonNullable<RemoteState['setList']>['items'] = [];
  let cachedSetList: RemoteState['setList'] | undefined;

  let prevSongsNow: ReturnType<typeof readSongs> | null = null;
  let cachedSongList: RemoteState['songs'] | undefined;

  let prevLiveShow: LiveState | null = null;
  let prevStandbyOn: boolean | null = null;
  let prevLiveKey = '';
  let cachedLive: RemoteState['live'] = null;

  let cachedUndo: RemoteState['undo'] = null;
  let cachedRowFading: Partial<Record<MixSource, FadeWay>> = {};

  function getPresets(allPresets: Preset[]): NonNullable<RemoteState['presets']> {
    if (allPresets !== prevAllPresets) {
      prevAllPresets = allPresets;
      const next = allPresets.map(p => ({ id: p.id, name: p.name, macro: !!p.settings.macroMode, user: isUserPresetId(p.id) }));
      const same = next.length === cachedPresets.length && next.every((p, i) => {
        const q = cachedPresets[i];
        return p.id === q.id && p.name === q.name && p.macro === q.macro && p.user === q.user;
      });
      if (!same) cachedPresets = next;
    }
    return cachedPresets;
  }

  function getBench(liquidTypes: LiquidType[], selectedLiquidId: string): RemoteState['bench'] {
    if (!cachedBench || liquidTypes !== prevLiquidTypes || selectedLiquidId !== prevLiquidId) {
      prevLiquidTypes = liquidTypes;
      prevLiquidId = selectedLiquidId;
      const nextBottles = liquidTypes.map(l => ({ id: l.id, name: l.name, color: l.color }));
      const sameBottles = cachedBench && nextBottles.length === cachedBench.bottles.length && nextBottles.every((b, i) => {
        const q = cachedBench!.bottles[i];
        return b.id === q.id && b.name === q.name && b.color === q.color;
      });
      if (!cachedBench || !sameBottles || cachedBench.inHand !== selectedLiquidId) {
        cachedBench = {
          bottles: sameBottles && cachedBench ? cachedBench.bottles : nextBottles,
          inHand: selectedLiquidId,
        };
      }
    }
    return cachedBench;
  }

  function getSequencer(
    status: RemoteSnapshotDeps['seqStatus'],
    sequences: RemoteSnapshotDeps['seqSequences'],
    selectedId: string | null,
  ): RemoteState['sequencer'] {
    if (sequences !== prevSeqRaw) {
      prevSeqRaw = sequences;
      const nextSeqs = sequences.map(q => ({
        id: q.id,
        name: q.name,
        stages: q.stages.length,
        builtIn: !!q.builtIn,
        loop: q.loop,
        song: q.song ? songLabel(q.song) : null,
      }));
      const same = nextSeqs.length === cachedSeqList.length && nextSeqs.every((q, i) => {
        const p = cachedSeqList[i];
        return q.id === p.id && q.name === p.name && q.stages === p.stages
          && q.builtIn === p.builtIn && q.loop === p.loop && q.song === p.song;
      });
      if (!same) cachedSeqList = nextSeqs;
    }
    if (status.stages !== prevSeqStagesRaw) {
      prevSeqStagesRaw = status.stages;
      const same = status.stages.length === cachedStages.length && status.stages.every((st, i) =>
        st.name === cachedStages[i].name && st.seconds === cachedStages[i].seconds);
      if (!same) cachedStages = status.stages.map(st => ({ name: st.name, seconds: st.seconds }));
    }
    const progress = Math.round(status.progress * 100) / 100;
    const prev = cachedSequencer;
    if (
      prev
      && prev.name === status.name
      && prev.running === status.running
      && prev.stageIndex === status.stageIndex
      && prev.stageName === status.stageName
      && prev.progress === progress
      && prev.stages === cachedStages
      && prev.sequences === cachedSeqList
      && prev.selectedId === selectedId
    ) {
      return prev;
    }
    cachedSequencer = {
      name: status.name,
      running: status.running,
      stageIndex: status.stageIndex,
      stageName: status.stageName,
      progress,
      stages: cachedStages,
      sequences: cachedSeqList,
      selectedId,
    };
    return cachedSequencer;
  }

  function getSetAndList(
    seqSequences: RemoteSnapshotDeps['seqSequences'],
    allPresets: Preset[],
  ): { set: RemoteState['set']; setList: RemoteState['setList'] } {
    const setNow = readSetNow();
    if (
      cachedSet && cachedSetList
      && setNow === prevSetNow
      && seqSequences === prevSetSeqs
      && allPresets === prevSetPresets
    ) {
      return { set: cachedSet, setList: cachedSetList };
    }
    let itemsChanged = false;
    if (
      !cachedSet
      || setNow.list.items !== prevSetItemsRaw
      || seqSequences !== prevSetSeqs
      || allPresets !== prevSetPresets
    ) {
      prevSetItemsRaw = setNow.list.items;
      const nextItems = setNow.list.items.map((item, i) => {
        const seq = item.kind === 'sequence' ? seqSequences.find(q => q.id === item.ref) : undefined;
        const look = item.kind === 'sequence' ? undefined : allPresets.find(p => p.id === (isUserPresetId(item.ref) ? item.ref : livePresetId(item.ref)));
        return {
          n: i + 1,
          name: item.name ?? look?.name ?? seq?.name ?? item.ref,
          kind: item.kind,
          look: look?.id ?? null,
          fade: item.fade ?? null,
          missing: item.kind === 'sequence' ? !seq : !look,
          song: item.song ? songLabel(item.song) : null,
        };
      });
      const sameItems = !!cachedSet && nextItems.length === cachedSetItems.length && nextItems.every((x, i) => {
        const y = cachedSetItems[i];
        return x.n === y.n && x.name === y.name && x.kind === y.kind
          && x.look === y.look && x.fade === y.fade && x.missing === y.missing && x.song === y.song;
      });
      if (!sameItems) {
        cachedSetItems = nextItems;
        itemsChanged = true;
      }
    }
    const armedIdx = setNow.armedItem ? setNow.list.items.findIndex(i => i.id === setNow.armedItem) : -1;
    const armed = armedIdx >= 0 ? armedIdx + 1 : null;
    if (!cachedSet || setNow.saved !== prevSavedRaw) {
      prevSavedRaw = setNow.saved;
      const nextSaved = setNow.saved.map(x => ({ name: x.name, items: x.items.length }));
      const sameSaved = !!cachedSet && nextSaved.length === cachedSavedSets.length && nextSaved.every((x, i) => {
        const y = cachedSavedSets[i];
        return x.name === y.name && x.items === y.items;
      });
      if (!sameSaved) cachedSavedSets = nextSaved;
    }
    if (
      !cachedSet
      || cachedSet.name !== setNow.list.name
      || cachedSet.items !== cachedSetItems
      || cachedSet.armed !== armed
      || cachedSet.fadeSeconds !== setNow.fadeSeconds
      || cachedSet.saved !== cachedSavedSets
    ) {
      cachedSet = {
        name: setNow.list.name,
        items: cachedSetItems,
        armed,
        fadeSeconds: setNow.fadeSeconds,
        saved: cachedSavedSets,
      };
    }

    if (!cachedSetList || itemsChanged || setNow.list.items !== prevSetListItemsRaw) {
      prevSetListItemsRaw = setNow.list.items;
      const nextListItems = setNow.list.items.map((item, i) => ({ id: item.id, name: cachedSetItems[i]?.name ?? item.ref }));
      const sameListItems = !!cachedSetList && nextListItems.length === cachedSetListItems.length && nextListItems.every((x, i) => {
        const y = cachedSetListItems[i];
        return x.id === y.id && x.name === y.name;
      });
      if (!sameListItems) cachedSetListItems = nextListItems;
    }

    if (
      !cachedSetList
      || cachedSetList.name !== setNow.list.name
      || cachedSetList.items !== cachedSetListItems
      || cachedSetList.liveId !== setNow.liveItem
      || cachedSetList.cuedId !== setNow.armedItem
    ) {
      cachedSetList = {
        name: setNow.list.name,
        items: cachedSetListItems,
        liveId: setNow.liveItem,
        cuedId: setNow.armedItem,
      };
    }
    prevSetNow = setNow;
    prevSetSeqs = seqSequences;
    prevSetPresets = allPresets;
    return { set: cachedSet, setList: cachedSetList };
  }

  function getSongs(): { songShows: RemoteState['songShows']; songs: RemoteState['songs'] } {
    const songShows = readSongs();
    if (!cachedSongList || songShows !== prevSongsNow) {
      prevSongsNow = songShows;
      const nextShows = songShows.shows.map(s => ({ id: s.id, title: s.title }));
      const nextRunningId = songShows.running?.showId ?? null;
      const sameShows = !!cachedSongList && nextShows.length === cachedSongList.shows.length && nextShows.every((s, i) => {
        const p = cachedSongList!.shows[i];
        return s.id === p.id && s.title === p.title;
      });
      if (!cachedSongList || !sameShows || cachedSongList.runningId !== nextRunningId || cachedSongList.follow !== songShows.follow) {
        cachedSongList = {
          shows: sameShows && cachedSongList ? cachedSongList.shows : nextShows,
          runningId: nextRunningId,
          follow: songShows.follow,
        };
      }
    }
    return { songShows, songs: cachedSongList };
  }

  function getLive(liveShow: LiveState): RemoteState['live'] {
    const standbyOn = readStandby().on;
    if (liveShow !== prevLiveShow || standbyOn !== prevStandbyOn) {
      prevLiveShow = liveShow;
      prevStandbyOn = standbyOn;
      const liveKey = onAir(liveShow)
        ? JSON.stringify({
          test: liveShow.test,
          seconds: liveShow.seconds,
          names: liveShow.names,
          trouble: liveShow.destinations.some(d => d.dropping || d.phase !== 'live') || !!liveShow.soundError,
          silent: liveShow.soundError,
          destinations: liveShow.destinations.map(d => ({
            name: d.name,
            phase: d.phase,
            kbps: Math.round(d.kbps),
            secondsBehind: Math.round(d.secondsBehind * 10) / 10,
            dropping: d.dropping,
            reconnects: d.reconnects,
            error: d.error,
          })),
          skipped: liveShow.skipped,
          standby: standbyOn,
        })
        : '';
      if (liveKey !== prevLiveKey) {
        prevLiveKey = liveKey;
        cachedLive = liveKey ? (JSON.parse(liveKey) as RemoteState['live']) : null;
      }
    }
    return cachedLive;
  }

  function assemble(deps: RemoteSnapshotDeps): RemoteState {
    const { set, setList } = getSetAndList(deps.seqSequences, deps.allPresets);
    const { songShows, songs } = getSongs();
    const nextUndo = deps.undo ?? null;
    if ((nextUndo?.id ?? null) !== (cachedUndo?.id ?? null) || (nextUndo?.title ?? null) !== (cachedUndo?.title ?? null)) {
      cachedUndo = nextUndo;
    }
    if (!sameRecord(deps.rowFading, cachedRowFading)) {
      cachedRowFading = { ...deps.rowFading };
    }
    return {
      settings: deps.settings,
      activePresetId: deps.activePresetId,
      plateLookId: deps.pinnedPresetId ?? deps.activePresetId,
      isActive: deps.isActive,
      isAutomated: deps.isAutomated,
      overlaysVisible: deps.overlaysVisible,
      trackName: deps.trackName,
      sequencer: getSequencer(deps.seqStatus, deps.seqSequences, deps.seqSelectedId),
      presets: getPresets(deps.allPresets),
      blackout: deps.blackout,
      recording: deps.recording,
      cuedPresetId: deps.cuedPresetId,
      cuedName: deps.cuedName,
      fadeSeconds: deps.fadeSeconds,
      undo: cachedUndo,
      filmLoaded: deps.filmLoaded,
      markLoaded: deps.markLoaded,
      rowFading: cachedRowFading,
      live: getLive(deps.liveShow),
      standby: readStandby().on,
      liveSetup: readLiveSetup(),
      sound: readSound(),
      bench: getBench(deps.liquidTypes, deps.selectedLiquidId),
      tempo: readTempo(),
      set,
      setList,
      songs,
      songShows,
      player: readPlayer(),
      ear: readEar(),
      record: readRecord(),
      media: readMedia(),
      outputs: readOutputs(),
      projector: readProjector(),
      desk: readDesk(),
      score: readScore(),
      scorePosition: readScorePosition(),
      // The page's own word that the Mac app lost its Metal helper
      // (13-native-6b-14j): null, or the one object it was set to.
      plateLost: readHelperLost(),
      ready: readReadyReport(),
    };
  }

  return {
    /** True once at least one snapshot has been built and sent in this listening spell. */
    hasSent: () => lastSent !== null,
    /** Clear the sent baseline when every peer disconnects so the next peer starts fresh. */
    reset() {
      lastSent = null;
      lastV = null;
    },
    /** Build either a full snapshot (`full = true` or no baseline yet) or a minimal delta; null if nothing changed. */
    buildMessage(deps: RemoteSnapshotDeps, full: boolean): Extract<RemoteMessage, { type: 'state' }> | null {
      const next = assemble(deps);
      if (full || !lastSent || lastV === null) {
        const v = ++version;
        lastSent = next;
        lastV = v;
        return { type: 'state', state: next, v };
      }
      const delta = diffRemoteState(lastSent, next);
      if (!delta) return null;
      if (delta === 'full') {
        // A key went away: a delta can only add, so the whole snapshot goes.
        const v = ++version;
        lastSent = next;
        lastV = v;
        return { type: 'state', state: next, v };
      }
      const base = lastV;
      const v = ++version;
      lastSent = next;
      lastV = v;
      return { type: 'state', state: delta, v, base };
    },
  };
}
